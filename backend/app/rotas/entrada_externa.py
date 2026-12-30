"""Entrada por Microsoft, SIGAA e CAFe."""
import httpx
from fastapi import APIRouter, Depends, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import RedirectResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import credenciais, marca, passe
from ._ligacao import Buscar, eventos
from ..db import sessao
from ..modelos import Pessoa
from ..evento_atual import evento_id, prefixo
from ..seguranca import hash_token, registrar_entrada

rota = APIRouter(prefix='/api/auth/externo', tags=['entrada'])

# eduPersonAffiliation da federação → vínculo no app
AFILIACOES = {'student': 'aluno', 'faculty': 'servidor', 'staff': 'servidor', 'employee': 'servidor'}


def _volta(motivo: str) -> RedirectResponse:
    return RedirectResponse(f'{prefixo()}/?login={motivo}', 302)


@rota.get('/{nome}', summary='Entrar com Microsoft, SIGAA ou CAFe')
def inicio(nome: str, request: Request, volta: str = '', db: Session = Depends(sessao), buscar: Buscar = Depends(eventos)):
    """Abre a página de login do provedor. Sem o provedor ligado ou configurado, volta ao app com
    ?login=<nome>-indisponivel."""
    if nome not in credenciais.PADROES:
        return _volta('erro')
    p = credenciais.obter(db, nome)
    if not p['ligada'] or not p['pronta']:
        return _volta(f'{nome}-indisponivel')
    q = {}
    if p.get('escopo'):
        q['scope'] = p['escopo']
    if nome == 'microsoft':
        q['prompt'] = 'select_account'
    return passe.iniciar(request, db, buscar, nome, p, q, volta)


def dados_do_perfil(nome: str, d: dict) -> dict:
    """Perfil do provedor → email, nome, matrícula (com a sigla na frente) e vínculo."""
    p = credenciais.provedor(nome) or {}
    email = str(d.get('email') or d.get('mail') or d.get('eduPersonPrincipalName') or '').strip().lower() or None
    nome_p = d.get('name') or d.get('nome-pessoa') or d.get('nome') or d.get('displayName') or ''
    matricula = None
    if nome == 'sigaa' and d.get('login'):
        matricula = f"{p.get('sigla', 'SIGAA')}-{d['login']}"
    vinculo = marca.vinculo_do_email(email)
    afiliacoes = d.get('eduPersonAffiliation') or d.get('affiliation') or []
    for a in [afiliacoes] if isinstance(afiliacoes, str) else afiliacoes:
        vinculo = AFILIACOES.get(str(a).split('@')[0].lower()) or vinculo
    return {'email': email, 'nome': ' '.join(str(nome_p).split()) or (email or '').split('@')[0], 'matricula': matricula,
            'vinculo': vinculo, 'foto': d.get('picture') or d.get('url-foto') or None,
            'confirmado': d.get('email_verified') is not False}


def pessoa_externa(nome: str, d: dict, db: Session) -> Pessoa | None:
    """Entra na conta com a mesma matrícula ou o mesmo e-mail, ou cria uma de visitante."""
    x = dados_do_perfil(nome, d)
    if not x['matricula'] and not (x['email'] and x['confirmado']):
        return None
    p = db.scalar(select(Pessoa).where(Pessoa.matricula == x['matricula'])) if x['matricula'] else None
    if not p and x['email'] and x['confirmado']:
        p = db.scalar(select(Pessoa).where(Pessoa.email == x['email']))
    if not p:
        email_livre = x['email'] if x['email'] and not db.scalar(select(Pessoa.id).where(Pessoa.email == x['email'])) else None
        p = Pessoa(tipo='visitante', matricula=x['matricula'], email=email_livre, nome=x['nome'] or 'Participante',
                   instituicao=(credenciais.provedor(nome) or {}).get('sigla'))
        db.add(p)
    if x['confirmado']:
        p.vinculo = x['vinculo'] or p.vinculo
    p.foto_url = p.foto_url or x['foto']
    registrar_entrada(db, p, x['email'] if x['confirmado'] else None)
    return p


def _pessoa_cafe(db, provedor, d):
    """Um proxy escolhido pelo evento não pode confirmar e-mails ou vínculos na plataforma."""
    sujeito = d.get('sub') or d.get('eduPersonPrincipalName') or d.get('email')
    if not isinstance(sujeito, str) or not sujeito.strip():
        return None
    origem = hash_token(str((evento_id(), provedor['perfil'], provedor['client_id'], sujeito)))
    p = db.scalar(select(Pessoa).where(Pessoa.origem_cafe == origem))
    if not p:
        nome = str(d.get('name') or d.get('displayName') or 'Participante').strip()
        p = Pessoa(tipo='visitante', origem_cafe=origem, nome=nome[:200] or 'Participante')
        db.add(p)
    registrar_entrada(db, p)
    return p


@rota.get('/{nome}/retorno', summary='Volta do provedor de entrada')
async def retorno(nome: str, request: Request, code: str = '', state: str = '', db: Session = Depends(sessao),
                  buscar: Buscar = Depends(eventos)):
    """Troca o código pelo perfil, confere o estado e abre a sessão."""
    if nome not in credenciais.PADROES:
        return _volta('erro')
    dados = passe.retorno(request, db, buscar, nome, code, state)
    if isinstance(dados, RedirectResponse):
        return dados
    with passe.no_evento_do_pedido(db, dados):
        return await concluir(request, db, dados)


async def concluir(request, db, dados):
    nome = dados['nome']
    p = credenciais.conferir(db, dados)
    personalizado = nome == 'cafe' and p['versao']
    corpo = {'grant_type': 'authorization_code', 'code': dados['codigo'], 'redirect_uri': dados['uri'],
             'client_id': p['client_id'], 'client_secret': p['client_secret']}
    if nome == 'microsoft':
        corpo['code_verifier'] = dados['verificador']
    try:
        async with httpx.AsyncClient(timeout=15, trust_env=False, follow_redirects=False,
                                     limits=httpx.Limits(max_keepalive_connections=0)) as h:
            if personalizado:
                destino = await run_in_threadpool(credenciais.destino, p['token'])
                tok = await h.post(**destino, data=corpo)
            else:
                tok = await h.post(p['token'], data=corpo)
            tok.raise_for_status()
            cab = {'Authorization': f'Bearer {tok.json()["access_token"]}'}
            if nome == 'sigaa':
                cab['x-api-key'] = p['api_key']
            if personalizado:
                destino = await run_in_threadpool(credenciais.destino, p['perfil'])
                destino['headers'].update(cab)
                eu = await h.get(**destino)
            else:
                eu = await h.get(p['perfil'], headers=cab)
            eu.raise_for_status()
            d = eu.json()
    except (httpx.HTTPError, KeyError, ValueError, TypeError):
        return _volta(f'{nome}-indisponivel')
    if not isinstance(d, dict):
        return _volta('erro')
    if personalizado:
        pessoa = await run_in_threadpool(_pessoa_cafe, db, p, d)
    else:
        pessoa = await run_in_threadpool(pessoa_externa, nome, d, db)
    if not pessoa:
        return _volta(f'{nome}-recusado')
    return passe.concluir(dados, pessoa)
