"""Entrada: SUAP (OAuth2), visitante (link no e-mail, ou direto sem SMTP) e, só em desenvolvimento, entrada sem senha."""
import secrets
import smtplib
from datetime import timedelta
from email.message import EmailMessage

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, Response, Query
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import credenciais, marca, passe, professor, senhas, simulacao, suap_portal
from ._ligacao import Buscar, eventos
from ..config import config
from ..db import sessao
from ..evento_atual import atual, prefixo
from ..limite import anotar, barrar_se_passou, contar, ip_de, limitar
from ..suap_fila import vez_no_suap
from ..modelos import LinkAcesso, Pessoa
from ..seguranca import abrir_sessao, agora, registrar_entrada, fechar_inscricao, fechar_sessao, hash_token, novo_token, pessoa_atual, publica

rota = APIRouter(prefix='/api/auth', tags=['entrada'])
rota.include_router(simulacao.rota)


def _ligado(metodo: str) -> None:
    """Barra uma forma de entrar que a instituição desligou (marca.json, login.metodos)."""
    if not marca.metodos_de_entrada().get(metodo):
        raise HTTPException(403, 'Esta forma de entrar está desligada neste evento.')


@rota.get('/suap')
def suap_inicio(request: Request, volta: str = Query('', description='Opcional: "professor" volta ao painel do professor.'),
                ligar: bool = Query(False, description='Liga a conta do SUAP à conta de quem já entrou (Google, e-mail ou outra).'),
                db: Session = Depends(sessao), buscar: Buscar = Depends(eventos)):
    c = credenciais.obter(db, 'suap')
    if not c['ligada'] or not c['pronta']:
        return RedirectResponse(f'{prefixo()}/?login=suap-indisponivel', 302)
    return passe.iniciar(request, db, buscar, 'suap', c, {'scope': c['escopo']}, volta, ligar)


_MINUSCULAS = {'de', 'da', 'do', 'das', 'dos', 'e'}


def _nome_bonito(nome: str) -> str:
    """O SUAP às vezes devolve o nome usual em minúsculas ("kellyson Silva"): sobe a primeira letra de cada parte."""
    return ' '.join(w if w in _MINUSCULAS or not w[:1].islower() else w[:1].upper() + w[1:] for w in str(nome).split())


class ContaJaLigada(Exception):
    """A matrícula do SUAP já é de outra conta do app."""


def _pessoa_suap(d: dict, db: Session, outra: dict | None = None, alvo: Pessoa | None = None) -> Pessoa | None:
    """Cria ou atualiza a pessoa a partir dos dados do SUAP (OAuth2 /api/eu/ ou /api/rh/eu/ do JWT).
    outra: instituição de login.outras; a matrícula ganha a sigla na frente ("IFPB-2023...") para não colidir.
    alvo: conta de quem entrou por Google, e-mail ou outra forma e agora liga o SUAP a ela."""
    matricula = str(d.get('identificacao') or d.get('matricula') or '').strip()
    if not matricula:
        return None
    if outra:
        matricula = f"{outra['sigla']}-{matricula}"
    email = (d.get('email') or d.get('email_academico') or d.get('email_preferencial') or '').lower() or None
    p = db.scalar(select(Pessoa).where(Pessoa.matricula == matricula))
    if alvo is not None:
        if not alvo.email_confirmado or (p and p.id != alvo.id):
            raise ContaJaLigada()
        p = alvo
        p.tipo, p.matricula = 'suap', matricula
    if not p:
        p = Pessoa(tipo='suap', matricula=matricula)
        db.add(p)
    p.nome = _nome_bonito(d.get('nome_usual') or d.get('nome') or matricula)
    p.nome_completo = d.get('nome_social') or d.get('nome_registro') or d.get('nome') or p.nome_completo
    p.email = p.email or (email if email and not db.scalar(select(Pessoa).where(Pessoa.email == email, Pessoa.id != p.id)) else None)
    p.campus = d.get('campus') or p.campus
    if outra:
        p.instituicao = outra.get('nome') or outra['sigla']
    foto = d.get('foto') or d.get('url_foto_150x200') or ''
    if foto.startswith('/'):
        foto = (outra['url'] if outra else config().suap_api_url).rstrip('/') + foto
    p.foto_url = foto or p.foto_url
    if p.email == email:
        p.vinculo = marca.vinculo_do_email(email) or p.vinculo
    registrar_entrada(db, p, email)
    return p


@rota.get('/suap/retorno')
async def suap_retorno(request: Request, code: str = '', state: str = '', db: Session = Depends(sessao),
                       buscar: Buscar = Depends(eventos)):
    """Confere a autorização antes de entrar ou ligar a conta do SUAP."""
    dados = passe.retorno(request, db, buscar, 'suap', code, state)
    if isinstance(dados, RedirectResponse):
        return dados
    with passe.no_evento_do_pedido(db, dados):
        return await concluir_suap(request, db, dados)


async def concluir_suap(request, db, dados):
    c = credenciais.conferir(db, dados)
    alvo = None
    if dados['ligar']:
        try:
            alvo = pessoa_atual(request, db, None)
        except HTTPException:
            return RedirectResponse(f'{prefixo()}/?login=erro', 302)
        if alvo.id != dados['pessoa']:
            return RedirectResponse(f'{prefixo()}/?login=erro', 302)
    # A suapy fixa os caminhos e devolve só o perfil. O painel do professor também precisa do token.
    try:
        async with vez_no_suap(), httpx.AsyncClient(timeout=15) as h:
            corpo = {'grant_type': 'authorization_code', 'code': dados['codigo'], 'redirect_uri': dados['uri'],
                     'code_verifier': dados['verificador'], 'client_id': c['client_id'], 'client_secret': c['client_secret']}
            tok = await h.post(c['token'], data=corpo)
            tok.raise_for_status()
            token = tok.json()["access_token"]
            cab = {'Authorization': f'Bearer {token}'}
            eu = await h.get(c['perfil'], headers=cab)
            if eu.status_code == 404:  # versões novas do SUAP: /api/rh/eu/
                eu = await h.get(c['base'].rstrip('/') + '/api/rh/eu/', headers=cab)
            eu.raise_for_status()
            d = eu.json()
    except HTTPException:  # fila do SUAP cheia
        return RedirectResponse(f'{prefixo()}/?login=suap-ocupado', 302)
    except (httpx.HTTPError, KeyError, ValueError, TypeError):
        return RedirectResponse(f'{prefixo()}/?login=suap-indisponivel', 302)
    try:
        p = await run_in_threadpool(_pessoa_suap, d, db, c['outra'], alvo)
    except ContaJaLigada:
        return RedirectResponse(f'{prefixo()}/?login=suap-ja-ligado', 302)
    if not p:
        return RedirectResponse(f'{prefixo()}/?login=erro', 302)
    if not c['outra']:
        async with httpx.AsyncClient(timeout=15) as h:
            await professor.atualizar_no_login(h, c['base'], token, d, p.id, sem_tipo_tenta=True)
    return passe.concluir(dados, p)


class LoginSuap(BaseModel):
    matricula: str = Field(min_length=3, max_length=40, description='Sua matrícula do SUAP. Substitua o exemplo antes de executar.', examples=['SUA_MATRICULA'])
    senha: str = Field(min_length=1, max_length=200, description='Senha atual do SUAP. Usada apenas durante a autenticação; não é gravada no banco.', examples=['SUA_SENHA'], json_schema_extra={'format':'password'})
    instituicao: str | None = Field(default=None, max_length=20, description='Sigla de outra instituição com SUAP (marca.json, login.outras). Vazio: a instituição do evento.')


@rota.post('/suap/senha', dependencies=[Depends(limitar('suap-senha-ip'))])
async def suap_senha(l: LoginSuap, request: Request, response: Response, db: Session = Depends(sessao)):
    """Entrada direta com matrícula e senha: pede o token JWT à API do SUAP e lê o perfil.
    A senha e os tokens só passam por aqui; nada é guardado. Limite de tentativas por matrícula; as chamadas ao SUAP
    esperam a vez numa fila curta (app/suap_fila.py). Os limites contam as senhas erradas: 6 por matrícula e
    ETAL_TETO_REDE_SENHA_ERRADA por rede, por minuto; quem esperou na fila e tenta de novo não gasta tentativa."""
    _ligado('instituicao')
    outra = credenciais.obter(db, 'suap')['outra']
    if l.instituicao and l.instituicao != (outra['sigla'] if outra else marca.instituicao()):
        outra = next((o for o in marca.outras() if o['sigla'].lower() == l.instituicao.lower()), None)
        if not outra:
            raise HTTPException(400, 'Instituição não atendida neste evento.')
    matricula = l.matricula.strip()
    if teste := simulacao.senha_de_teste(db, matricula, l.senha):
        registrar_entrada(db, teste)
        abrir_sessao(response, teste)
        return {'ok': True}
    ip = ip_de(request)
    barrar_se_passou('suap-senha', matricula.lower(), 6, msg='Muitas tentativas com esta matrícula. Espere um minuto.')
    barrar_se_passou('suap-senha-errada-ip', ip, config().teto_rede_senha_errada,
                     msg='Muitas senhas erradas a partir desta rede. Espere um minuto.')
    base = (outra['url'] if outra else config().suap_api_url).rstrip('/')
    try:
        async with vez_no_suap(), httpx.AsyncClient(timeout=20) as h:
            tok = await h.post(f'{base}/api/token/pair', json={'username': matricula, 'password': l.senha})
            if tok.status_code in (400, 401, 403):
                anotar('suap-senha', matricula.lower())
                anotar('suap-senha-errada-ip', ip)
                raise HTTPException(401, 'Matrícula ou senha incorreta.')
            tok.raise_for_status()
            token = tok.json()["access"]
            eu = await h.get(f'{base}/api/rh/eu/', headers={'Authorization': f'Bearer {token}'})
            eu.raise_for_status()
            d = eu.json()
    except HTTPException:
        raise
    except (httpx.HTTPError, KeyError, ValueError, TypeError):
        raise HTTPException(503, 'O SUAP não respondeu. Tente de novo em instantes.') from None
    p = await run_in_threadpool(_pessoa_suap, d, db, outra)
    if not p:
        raise HTTPException(502, 'O SUAP não informou a matrícula.')
    if not outra:
        async with httpx.AsyncClient(timeout=15) as h:
            await professor.atualizar_no_login(h, base, token, d, p.id)
    abrir_sessao(response, p)
    if config().suap_portal and not outra:
        portal_token = secrets.token_urlsafe(32)
        try:
            async with vez_no_suap():
                ok = await run_in_threadpool(suap_portal.connect, f'{p.id}:{portal_token}', base, matricula, l.senha)
        except HTTPException:
            ok = False  # fila cheia: o login vale; só o portal fica para depois
        if ok:
            response.set_cookie('etal_suap_portal', portal_token, max_age=1200, httponly=True, secure=config().cookie_seguro, samesite='lax', path='/api')
    return {'ok': True}


class Visitante(BaseModel):
    nome: str = Field(min_length=2, max_length=200, description='Nome que será usado no cadastro de visitante.', examples=['Pessoa Visitante'])
    email: EmailStr = Field(description='Endereço para receber o link de entrada.', examples=['visitante@example.com'])
    instituicao: str | None = Field(default=None, max_length=200)
    cidade: str | None = Field(default=None, max_length=120)
    senha: str | None = senhas.campo(None)


def _enviar_link(email: str, nome: str, url: str, para: str = '') -> bool:
    c = config()
    if not c.smtp_host:
        return False
    msg = EmailMessage()
    msg['Subject'] = f'Seu acesso ao {marca.app()}'
    msg['From'] = c.smtp_remetente or c.smtp_usuario
    msg['To'] = email
    msg.set_content(f'Olá, {nome.split()[0]}!\n\nToque no link para {para or 'entrar'} no {marca.app()} (vale por 30 minutos):\n{url}\n\nSe não foi você, ignore este e-mail.')
    with smtplib.SMTP(c.smtp_host, c.smtp_porta, timeout=20) as s:
        s.starttls()
        if c.smtp_usuario:
            s.login(c.smtp_usuario, c.smtp_senha)
        s.send_message(msg)
    return True


@rota.post('/visitante', status_code=202, dependencies=[Depends(limitar('visitante-ip', 300))])
def visitante(v: Visitante, request: Request, response: Response, db: Session = Depends(sessao)):
    """Com SMTP, manda um link de entrada para o e-mail. Sem SMTP, o visitante entra direto, sem confirmar o e-mail:
    por isso essa entrada nunca dá acesso à organização nem a uma conta do SUAP com o mesmo e-mail."""
    _ligado('email')
    if v.senha:
        contar('conta-nova', ip_de(request), 60, janela=3600, msg='Muitas contas novas nesta rede. Tente mais tarde.')
        p = senhas.criar_ou_entrar(db, request, v.nome, v.email, v.senha, instituicao=v.instituicao, cidade=v.cidade)
        db.add(p)
        _entrou(db, response, p)
        return {'enviado': False, 'entrou': True}
    if simulacao.ativa():
        return simulacao.email(db, v, response)
    email = v.email.lower()
    smtp = bool(config().smtp_host)
    if smtp:
        contar('visitante', email, 3, janela=600, msg='Já mandamos o link para este e-mail. Confira a caixa de entrada e o spam.')
    p = db.scalar(select(Pessoa).where(Pessoa.email == email))
    if not smtp and p:
        raise HTTPException(409, 'Este e-mail já está cadastrado. Entre por um método que confirme sua identidade.')
    if not p:
        p = Pessoa(tipo='visitante', email=email, nome=v.nome.strip(), instituicao=v.instituicao, cidade=v.cidade)
        db.add(p)
        db.flush()
    if not smtp:
        registrar_entrada(db, p)
        abrir_sessao(response, p)
        return {'enviado': False, 'entrou': True}
    t, h = novo_token()
    db.add(LinkAcesso(pessoa_id=p.id, token_hash=h, expira_em=agora() + timedelta(minutes=30)))
    db.commit()
    url = f'{publica(request)}/api/auth/link?t={t}'
    _enviar_link(email, p.nome, url)
    return {'enviado': True}


def _entrou(db: Session, response: Response, p: Pessoa) -> None:
    """Entra no lugar da inscrição sem conta que estivesse aberta neste aparelho."""
    registrar_entrada(db, p)
    fechar_inscricao(response)
    abrir_sessao(response, p)


class EntradaComSenha(BaseModel):
    email: EmailStr = Field(description='E-mail usado no cadastro.', examples=['visitante@example.com'])
    senha: str = Field(min_length=1, max_length=200, description='Senha criada no cadastro.', json_schema_extra={'format': 'password'})


@rota.post('/senha', dependencies=[Depends(limitar('senha-ip'))])
def entrar_com_senha(c: EntradaComSenha, request: Request, response: Response, db: Session = Depends(sessao)):
    """Entrada com o e-mail e a senha criados no cadastro. A conta vale em todos os eventos da plataforma."""
    if not marca.aceita_senha():
        raise HTTPException(403, 'Esta forma de entrar está desligada neste evento.')
    p = senhas.conferir(db, request, c.email, c.senha)
    if not p:
        raise HTTPException(401, 'E-mail ou senha incorreta.')
    _entrou(db, response, p)
    return {'ok': True}


class EsqueciSenha(BaseModel):
    email: EmailStr = Field(description='E-mail da conta.', examples=['visitante@example.com'])


@rota.post('/senha/esqueci', status_code=202, dependencies=[Depends(limitar('senha-ip'))])
def esqueci_senha(c: EsqueciSenha, request: Request, db: Session = Depends(sessao)):
    """Manda o link para criar outra senha. A resposta é a mesma quando o e-mail não tem conta."""
    if not config().smtp_host:
        raise HTTPException(409, 'Fale com a organização do evento. Ela manda um link para você criar outra senha.')
    email = c.email.lower()
    contar('visitante', email, 3, janela=600, msg='Já mandamos o link para este e-mail. Confira a caixa de entrada e o spam.')
    p = senhas.por_email(db, email)
    if p and (p.tipo == 'visitante' or p.senha_hash):
        _enviar_link(email, p.nome, f'{publica(request)}/inscricao?senha={senhas.link(p, 30, True)}', 'criar outra senha')
    return {'enviado': True}


class NovaSenha(BaseModel):
    t: str = Field(min_length=1, max_length=600, description='Código do link recebido.')
    senha: str = senhas.campo()


@rota.post('/senha/nova', dependencies=[Depends(limitar('senha-ip'))])
def nova_senha(n: NovaSenha, response: Response, db: Session = Depends(sessao)):
    """Troca a senha com o link, fecha as sessões antigas e entra."""
    p, comprova = senhas.abrir_link(db, n.t)
    registrar_entrada(db, p, p.email if comprova else None)
    p.senha_hash = senhas.gerar(n.senha)
    db.commit()
    fechar_inscricao(response)
    abrir_sessao(response, p)
    return {'ok': True}


@rota.get('/link')
def link(request: Request, t: str = Query('', description='Token do link enviado por e-mail. Uso único, válido por 30 minutos.'), db: Session = Depends(sessao)):
    la = db.scalar(select(LinkAcesso).where(LinkAcesso.token_hash == hash_token(t))) if t else None
    if not la or la.usado_em or la.expira_em < agora():
        return RedirectResponse(f'{publica(request)}/?login=link-expirado', 302)
    la.usado_em = agora()
    p = db.get(Pessoa, la.pessoa_id)
    registrar_entrada(db, p, p.email)
    resp = RedirectResponse(f'{publica(request)}/?login=ok', 302)
    abrir_sessao(resp, p)
    return resp


@rota.get('/google')
def google_inicio(request: Request, volta: str = '', db: Session = Depends(sessao), buscar: Buscar = Depends(eventos)):
    """Entrada com a conta Google (marca.json, login.metodos.google). Só aceita e-mail confirmado pelo Google."""
    c = credenciais.obter(db, 'google')
    if not c['ligada'] or not c['pronta']:
        return RedirectResponse(f'{prefixo()}/?login=google-indisponivel', 302)
    q = {'scope': 'openid email profile', 'prompt': 'select_account'}
    dominios = marca.marca()['login'].get('google', {}).get('dominios') or []
    if len(dominios) == 1:
        q['hd'] = dominios[0]  # só sugere a conta do domínio; quem decide é o retorno
    return passe.iniciar(request, db, buscar, 'google', c, q, volta)


def _pessoa_google(d: dict, db: Session) -> Pessoa | None:
    """E-mail confirmado pelo Google: entra na conta com esse e-mail, ou cria uma de visitante."""
    email = str(d.get('email') or '').lower()
    if not email or d.get('email_verified') is not True:
        return None
    dominios = [x.lower() for x in marca.marca()['login'].get('google', {}).get('dominios') or []]
    if dominios and email.rsplit('@', 1)[-1] not in dominios:
        return None
    p = db.scalar(select(Pessoa).where(Pessoa.email == email))
    if not p:
        p = Pessoa(tipo='visitante', email=email, nome=_nome_bonito(d.get('name') or email.split('@')[0]))
        db.add(p)
    # aluno ou servidor pelo domínio (login.vinculos); conta comum do Gmail fica como visitante
    p.vinculo = marca.vinculo_do_email(email) or p.vinculo
    p.foto_url = p.foto_url or d.get('picture') or None
    registrar_entrada(db, p, email)
    return p


@rota.get('/google/retorno')
async def google_retorno(request: Request, code: str = '', state: str = '', db: Session = Depends(sessao),
                         buscar: Buscar = Depends(eventos)):
    """Volta do Google com o código para conferir o e-mail e abrir a sessão."""
    dados = passe.retorno(request, db, buscar, 'google', code, state)
    if isinstance(dados, RedirectResponse):
        return dados
    with passe.no_evento_do_pedido(db, dados):
        return await concluir_google(request, db, dados)


async def concluir_google(request, db, dados):
    c = credenciais.conferir(db, dados)
    try:
        async with httpx.AsyncClient(timeout=15) as h:
            corpo = {'grant_type': 'authorization_code', 'code': dados['codigo'], 'redirect_uri': dados['uri'],
                     'code_verifier': dados['verificador'], 'client_id': c['client_id'], 'client_secret': c['client_secret']}
            tok = await h.post(c['token'], data=corpo)
            tok.raise_for_status()
            eu = await h.get(c['perfil'], headers={'Authorization': f'Bearer {tok.json()["access_token"]}'})
            eu.raise_for_status()
            d = eu.json()
    except (httpx.HTTPError, KeyError, ValueError, TypeError):
        return RedirectResponse(f'{prefixo()}/?login=google-indisponivel', 302)
    p = await run_in_threadpool(_pessoa_google, d, db)
    if not p:
        return RedirectResponse(f'{prefixo()}/?login=google-recusado', 302)
    return passe.concluir(dados, p)


@rota.get('/metodos')
def metodos(db: Session = Depends(sessao)):
    """Formas de entrar ligadas neste evento."""
    m = marca.metodos_de_entrada()
    entradas = credenciais.todas(db)
    prontas = {n: p['ligada'] and p['pronta'] for n, p in entradas.items()}
    # Na apresentação, o SUAP segue pedindo matrícula e senha (simulacao.senha_de_teste).
    pagina = prontas.pop('suap') and not entradas['suap']['simulada']
    e = atual.get()
    formulario = bool(e and e.situacao == 'publicado' and marca.inscreve_aqui(e) and marca.aceita_formulario(e))
    return {'instituicao': m['instituicao'], 'pagina': pagina, 'formulario': formulario, 'senha': marca.aceita_senha(),
            'suap': (entradas['suap']['outra'] or {}).get('sigla'), 'email': m['email'], **prontas,
            'nomes': {n: entradas[n]['nome'] for n in ('microsoft', 'sigaa', 'cafe')},
            'outras': [{'sigla': o['sigla'], 'nome': o.get('nome') or o['sigla']} for o in marca.outras()]}


class Dev(BaseModel):
    nome: str = Field(default='Pessoa de Teste', description='Nome fictício para o ambiente de teste.')
    matricula: str | None = Field(default=None, description='Identificador opcional do cadastro de teste. Não autentica no SUAP.')
    organizacao: bool = Field(default=False, description='Concede acesso de organização no ambiente de teste.')
    codigo: str = Field(default='', description='Código ETAL_SENHA_HOMOLOGACAO, caso configurado pelo responsável.')
    professor: bool = Field(default=False, description='Teste do painel do professor: turmas com as pessoas já cadastradas.')


@rota.post('/dev')
def dev(d: Dev, request: Request, response: Response, db: Session = Depends(sessao)):
    """Só com ETAL_LOGIN_DEV=1: entra sem SUAP, para testar."""
    if not config().login_dev:
        raise HTTPException(404)
    senha = config().senha_homologacao
    if senha and not secrets.compare_digest(d.codigo.strip(), senha):
        raise HTTPException(403, 'Código de homologação errado.')
    matricula = d.matricula or f'dev-{secrets.token_hex(3)}'
    p = db.scalar(select(Pessoa).where(Pessoa.matricula == matricula)) or Pessoa(tipo='dev', matricula=matricula, nome=d.nome)
    db.add(p)
    registrar_entrada(db, p, organizador=d.organizacao)
    if d.professor:
        professor.guardar_turmas(db, p, professor.turmas_de_teste(db, p))
    abrir_sessao(response, p)
    return {'ok': True, 'id': p.id}


@rota.post('/sair')
def sair(response: Response, request: Request, db: Session = Depends(sessao)):
    from ..seguranca import pessoa_atual
    try: suap_portal.discard(f"{pessoa_atual(request, db).id}:{request.cookies.get('etal_suap_portal', '')}")
    except HTTPException: pass
    response.delete_cookie('etal_suap_portal', path='/api')
    fechar_sessao(response)
    return {'ok': True}
