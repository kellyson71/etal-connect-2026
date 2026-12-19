"""Entrada: SUAP (OAuth2), visitante (link no e-mail, ou direto sem SMTP) e, só em desenvolvimento, entrada sem senha."""
import secrets
import smtplib
from datetime import timedelta
from email.message import EmailMessage
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, Response, Query
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import marca, professor, suap_portal
from ..config import config
from ..db import sessao
from ..limite import anotar, barrar_se_passou, contar, ip_de, limitar
from ..suap_fila import vez_no_suap
from ..modelos import LinkAcesso, Pessoa
from ..seguranca import abrir_sessao, agora, eh_organizacao, fechar_sessao, hash_token, novo_token, pessoa_atual, publica

rota = APIRouter(prefix='/api/auth', tags=['entrada'])
ESTADO = 'etal_oauth_estado'
VOLTA = 'etal_oauth_volta'  # para onde voltar depois do SUAP: o app ou o painel do professor
VOLTAS = {'professor': '/professor.html'}
LIGAR = 'etal_oauth_ligar'  # quem entrou por Google, e-mail ou outra forma está ligando a conta do SUAP


def _ligado(metodo: str) -> None:
    """Barra uma forma de entrar que a instituição desligou (marca.json, login.metodos)."""
    if not marca.metodos().get(metodo):
        raise HTTPException(403, 'Esta forma de entrar está desligada neste evento.')


def _papel(matricula, email, db) -> str:
    return 'organizacao' if eh_organizacao(matricula, email, db) else 'participante'


@rota.get('/suap')
def suap_inicio(request: Request, volta: str = Query('', description='Opcional: "professor" volta ao painel do professor.'),
                ligar: bool = Query(False, description='Liga a conta do SUAP à conta de quem já entrou (Google, e-mail ou outra).')):
    c = config()
    if not c.suap_client_id or not marca.metodos()['instituicao']:
        return RedirectResponse(f'{publica(request)}/?login=suap-indisponivel', 302)
    estado = secrets.token_urlsafe(24)
    q = urlencode({'response_type': 'code', 'client_id': c.suap_client_id, 'scope': c.suap_escopo,
                   'redirect_uri': f'{publica(request)}/api/auth/suap/retorno', 'state': estado})
    resp = RedirectResponse(f'{c.suap_authorize_url}?{q}', 302)
    resp.set_cookie(ESTADO, estado, max_age=600, httponly=True, secure=c.cookie_seguro, samesite='lax', path='/api/auth')
    if volta in VOLTAS:
        resp.set_cookie(VOLTA, volta, max_age=600, httponly=True, secure=c.cookie_seguro, samesite='lax', path='/api/auth')
    if ligar:
        resp.set_cookie(LIGAR, '1', max_age=600, httponly=True, secure=c.cookie_seguro, samesite='lax', path='/api/auth')
    return resp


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
        if p and p.id != alvo.id:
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
    p.papel = _papel(matricula, email, db)
    db.commit()
    return p


@rota.get('/suap/retorno')
async def suap_retorno(request: Request, code: str = Query('', description='Código fornecido pelo SUAP após autorizar. Não preencher manualmente.'), state: str = Query('', description='Estado fornecido pelo SUAP; precisa coincidir com o cookie temporário do início do fluxo.'), db: Session = Depends(sessao)):
    c = config()
    if not code or not state or state != request.cookies.get(ESTADO):
        return RedirectResponse(f'{publica(request)}/?login=erro', 302)
    try:
        async with vez_no_suap(), httpx.AsyncClient(timeout=15) as h:
            tok = await h.post(c.suap_token_url, data={'grant_type': 'authorization_code', 'code': code,
                                                 'redirect_uri': f'{publica(request)}/api/auth/suap/retorno',
                                                 'client_id': c.suap_client_id, 'client_secret': c.suap_client_secret})
            tok.raise_for_status()
            token = tok.json()["access_token"]
            cab = {'Authorization': f'Bearer {token}'}
            eu = await h.get(c.suap_userinfo_url, headers=cab)
            if eu.status_code == 404:  # versões novas do SUAP: /api/rh/eu/
                eu = await h.get(f'{c.suap_api_url.rstrip("/")}/api/rh/eu/', headers=cab)
            eu.raise_for_status()
            d = eu.json()
    except HTTPException:  # fila do SUAP cheia
        return RedirectResponse(f'{publica(request)}/?login=suap-ocupado', 302)
    except (httpx.HTTPError, KeyError, ValueError) as erro:
        print(f'login SUAP falhou: {erro!r}', flush=True)  # aparece nos logs da hospedagem
        return RedirectResponse(f'{publica(request)}/?login=suap-indisponivel', 302)
    alvo = None
    if request.cookies.get(LIGAR):
        try:
            alvo = pessoa_atual(request, db, None)
        except HTTPException:
            return RedirectResponse(f'{publica(request)}/?login=erro', 302)
    try:
        p = await run_in_threadpool(_pessoa_suap, d, db, None, alvo)
    except ContaJaLigada:
        return RedirectResponse(f'{publica(request)}/?login=suap-ja-ligado', 302)
    if not p:
        return RedirectResponse(f'{publica(request)}/?login=erro', 302)
    async with httpx.AsyncClient(timeout=15) as h:
        await professor.atualizar_no_login(h, c.suap_api_url, token, d, p.id, sem_tipo_tenta=True)
    destino = VOLTAS.get(request.cookies.get(VOLTA, ''), '/')
    resp = RedirectResponse(f'{publica(request)}{destino}?login=ok', 302)
    resp.delete_cookie(ESTADO, path='/api/auth')
    resp.delete_cookie(VOLTA, path='/api/auth')
    resp.delete_cookie(LIGAR, path='/api/auth')
    abrir_sessao(resp, p)
    return resp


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
    outra = None
    if l.instituicao and l.instituicao != marca.instituicao():
        outra = next((o for o in marca.outras() if o['sigla'].lower() == l.instituicao.lower()), None)
        if not outra:
            raise HTTPException(400, 'Instituição não atendida neste evento.')
    matricula = l.matricula.strip()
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
    except (httpx.HTTPError, KeyError, ValueError) as erro:
        print(f'login SUAP (senha) falhou: {erro!r}', flush=True)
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


def _enviar_link(email: str, nome: str, url: str) -> bool:
    c = config()
    if not c.smtp_host:
        return False
    msg = EmailMessage()
    msg['Subject'] = f'Seu acesso ao {marca.app()}'
    msg['From'] = c.smtp_remetente or c.smtp_usuario
    msg['To'] = email
    msg.set_content(f'Olá, {nome.split()[0]}!\n\nToque no link para entrar no {marca.app()} (vale por 30 minutos):\n{url}\n\nSe não foi você, ignore este e-mail.')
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
    email = v.email.lower()
    smtp = bool(config().smtp_host)
    if smtp:
        contar('visitante', email, 3, janela=600, msg='Já mandamos o link para este e-mail. Confira a caixa de entrada e o spam.')
    p = db.scalar(select(Pessoa).where(Pessoa.email == email))
    if not smtp and p and p.tipo != 'visitante':
        raise HTTPException(409, f'Este e-mail é de uma conta do {marca.instituicao()}. Entre pelo {marca.login()}.')
    if not smtp and p and p.papel == 'organizacao':
        raise HTTPException(403, 'Esta conta é da organização e não entra por aqui.')
    if not p:
        papel = _papel(None, email, db) if smtp else 'participante'
        p = Pessoa(tipo='visitante', email=email, nome=v.nome.strip(), instituicao=v.instituicao, cidade=v.cidade, papel=papel)
        db.add(p)
        db.flush()
    if not smtp:
        db.commit()
        abrir_sessao(response, p)
        return {'enviado': False, 'entrou': True}
    t, h = novo_token()
    db.add(LinkAcesso(pessoa_id=p.id, token_hash=h, expira_em=agora() + timedelta(minutes=30)))
    db.commit()
    url = f'{publica(request)}/api/auth/link?t={t}'
    _enviar_link(email, p.nome, url)
    return {'enviado': True}


@rota.get('/link')
def link(request: Request, t: str = Query('', description='Token do link enviado por e-mail. Uso único, válido por 30 minutos.'), db: Session = Depends(sessao)):
    c = config()
    la = db.scalar(select(LinkAcesso).where(LinkAcesso.token_hash == hash_token(t))) if t else None
    if not la or la.usado_em or la.expira_em < agora():
        return RedirectResponse(f'{publica(request)}/?login=link-expirado', 302)
    la.usado_em = agora()
    db.commit()
    resp = RedirectResponse(f'{publica(request)}/?login=ok', 302)
    abrir_sessao(resp, db.get(Pessoa, la.pessoa_id))
    return resp


GOOGLE_AUTORIZAR = 'https://accounts.google.com/o/oauth2/v2/auth'
GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token'
GOOGLE_EU = 'https://openidconnect.googleapis.com/v1/userinfo'


@rota.get('/google')
def google_inicio(request: Request):
    """Entrada com a conta Google (marca.json, login.metodos.google). Só aceita e-mail confirmado pelo Google."""
    c = config()
    if not c.google_client_id or not marca.metodos()['google']:
        return RedirectResponse(f'{publica(request)}/?login=google-indisponivel', 302)
    estado = secrets.token_urlsafe(24)
    q = {'response_type': 'code', 'client_id': c.google_client_id, 'scope': 'openid email profile', 'state': estado,
         'redirect_uri': f'{publica(request)}/api/auth/google/retorno', 'prompt': 'select_account'}
    dominios = marca.marca()['login'].get('google', {}).get('dominios') or []
    if len(dominios) == 1:
        q['hd'] = dominios[0]  # só sugere a conta do domínio; quem decide é o retorno
    resp = RedirectResponse(f'{GOOGLE_AUTORIZAR}?{urlencode(q)}', 302)
    resp.set_cookie(ESTADO, estado, max_age=600, httponly=True, secure=c.cookie_seguro, samesite='lax', path='/api/auth')
    return resp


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
        p = Pessoa(tipo='visitante', email=email, nome=_nome_bonito(d.get('name') or email.split('@')[0]),
                   papel=_papel(None, email, db))
        db.add(p)
    # aluno ou servidor pelo domínio (login.vinculos); conta comum do Gmail fica como visitante
    p.vinculo = marca.vinculo_do_email(email) or p.vinculo
    p.foto_url = p.foto_url or d.get('picture') or None
    db.commit()
    return p


@rota.get('/google/retorno')
async def google_retorno(request: Request, code: str = Query('', description='Código do Google. Não preencher manualmente.'),
                         state: str = Query('', description='Estado do início do fluxo.'), db: Session = Depends(sessao)):
    """Volta do Google: troca o código pelo perfil, confere o e-mail confirmado e o domínio, e abre a sessão."""
    c = config()
    if not code or not state or state != request.cookies.get(ESTADO) or not marca.metodos()['google']:
        return RedirectResponse(f'{publica(request)}/?login=erro', 302)
    try:
        async with httpx.AsyncClient(timeout=15) as h:
            tok = await h.post(GOOGLE_TOKEN, data={'grant_type': 'authorization_code', 'code': code,
                                                   'redirect_uri': f'{publica(request)}/api/auth/google/retorno',
                                                   'client_id': c.google_client_id, 'client_secret': c.google_client_secret})
            tok.raise_for_status()
            eu = await h.get(GOOGLE_EU, headers={'Authorization': f'Bearer {tok.json()["access_token"]}'})
            eu.raise_for_status()
            d = eu.json()
    except (httpx.HTTPError, KeyError, ValueError) as erro:
        print(f'login Google falhou: {erro!r}', flush=True)
        return RedirectResponse(f'{publica(request)}/?login=google-indisponivel', 302)
    p = await run_in_threadpool(_pessoa_google, d, db)
    if not p:
        return RedirectResponse(f'{publica(request)}/?login=google-recusado', 302)
    resp = RedirectResponse(f'{publica(request)}/?login=ok', 302)
    resp.delete_cookie(ESTADO, path='/api/auth')
    abrir_sessao(resp, p)
    return resp


@rota.get('/metodos')
def metodos():
    """Formas de entrar ligadas neste evento, para o app montar a tela de entrada."""
    from .entrada_externa import disponivel, provedor
    c = config()
    m = marca.metodos()
    return {'instituicao': m['instituicao'], 'pagina': m['instituicao'] and bool(c.suap_client_id), 'email': m['email'],
            'google': m['google'] and bool(c.google_client_id),
            **{n: disponivel(n) for n in ('microsoft', 'sigaa', 'cafe')},
            'nomes': {n: provedor(n)['nome'] for n in ('microsoft', 'sigaa', 'cafe')},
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
    p.papel = 'organizacao' if d.organizacao else 'participante'
    db.add(p)
    db.commit()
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
