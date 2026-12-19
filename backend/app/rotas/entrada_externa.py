"""Outras formas de entrar, ligadas por evento (marca.json, login.metodos e login.provedores):

- microsoft: conta Microsoft (pessoal, escolar ou do trabalho), pelo Microsoft Entra (OpenID Connect).
- sigaa: o SIGAA da instituição (na UFRN, a API em api.info.ufrn.br, com OAuth2 e a chave x-api-key).
- cafe: a federação CAFe da RNP, que é SAML. O app fala OpenID Connect com um proxy da federação (SATOSA ou o
  serviço da RNP), que traduz o SAML; os endereços do proxy vão em login.provedores.cafe.

Todas seguem o mesmo fluxo: /api/auth/externo/<nome> manda para a página de login e /api/auth/externo/<nome>/retorno
troca o código pelo perfil. Quem entra assim fica como visitante (tipo), com o vínculo (aluno ou servidor) vindo do
domínio do e-mail (login.vinculos) ou da federação, e a matrícula, quando há, com a sigla na frente (UFRN-2023…).
Cada uma só aparece no app quando está ligada na marca e tem as credenciais no servidor (ETAL_<NOME>_CLIENT_ID)."""
import secrets
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, Depends, Query, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import RedirectResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import marca
from ..config import config
from ..db import sessao
from ..modelos import Pessoa
from ..seguranca import abrir_sessao, eh_organizacao, publica

rota = APIRouter(prefix='/api/auth/externo', tags=['entrada'])
ESTADO = 'etal_externo_estado'

# Endereços padrão de cada provedor. login.provedores.<nome> na marca troca qualquer um deles.
PADROES = {
    'microsoft': {
        'nome': 'Microsoft', 'tenant': 'common', 'escopo': 'openid email profile',
        'autorizar': 'https://login.microsoftonline.com/{tenant}/oauth2/v2.0/authorize',
        'token': 'https://login.microsoftonline.com/{tenant}/oauth2/v2.0/token',
        'perfil': 'https://graph.microsoft.com/oidc/userinfo',
    },
    'sigaa': {
        'nome': 'SIGAA', 'sigla': 'UFRN', 'escopo': '',
        'autorizar': 'https://autenticacao.info.ufrn.br/authz-server/oauth/authorize',
        'token': 'https://autenticacao.info.ufrn.br/authz-server/oauth/token',
        'perfil': 'https://api.info.ufrn.br/usuario/v1/usuarios/info',
    },
    'cafe': {'nome': 'CAFe', 'escopo': 'openid email profile', 'autorizar': '', 'token': '', 'perfil': ''},
}
# eduPersonAffiliation da federação → vínculo no app
AFILIACOES = {'student': 'aluno', 'faculty': 'servidor', 'staff': 'servidor', 'employee': 'servidor'}


def provedor(nome: str) -> dict | None:
    """Configuração do provedor com as credenciais do servidor, ou None se não existe."""
    if nome not in PADROES:
        return None
    p = PADROES[nome] | (marca.marca()['login'].get('provedores', {}).get(nome) or {})
    c = config()
    p = {k: v.format(tenant=p.get('tenant', 'common')) if isinstance(v, str) else v for k, v in p.items()}
    p['client_id'] = getattr(c, f'{nome}_client_id', '')
    p['client_secret'] = getattr(c, f'{nome}_client_secret', '')
    return p


def disponivel(nome: str) -> bool:
    """Ligado na marca e com tudo que precisa no servidor (credenciais e endereços)."""
    p = provedor(nome)
    return bool(p and marca.metodos().get(nome) and p['client_id'] and p['autorizar'] and p['token'] and p['perfil']
                and (nome != 'sigaa' or config().sigaa_api_key))


def _volta(request: Request, motivo: str) -> RedirectResponse:
    return RedirectResponse(f'{publica(request)}/?login={motivo}', 302)


@rota.get('/{nome}', summary='Entrar com Microsoft, SIGAA ou CAFe')
def inicio(nome: str, request: Request):
    """Abre a página de login do provedor. Sem o provedor ligado ou configurado, volta ao app com
    ?login=<nome>-indisponivel."""
    if not disponivel(nome):
        return _volta(request, f'{nome}-indisponivel' if nome in PADROES else 'erro')
    p, c = provedor(nome), config()
    estado = secrets.token_urlsafe(24)
    q = {'response_type': 'code', 'client_id': p['client_id'], 'state': estado,
         'redirect_uri': f'{publica(request)}/api/auth/externo/{nome}/retorno'}
    if p.get('escopo'):
        q['scope'] = p['escopo']
    if nome == 'microsoft':
        q['prompt'] = 'select_account'
    resp = RedirectResponse(f"{p['autorizar']}?{urlencode(q)}", 302)
    resp.set_cookie(ESTADO, f'{nome}:{estado}', max_age=600, httponly=True, secure=c.cookie_seguro, samesite='lax',
                    path='/api/auth/externo')
    return resp


def dados_do_perfil(nome: str, d: dict) -> dict:
    """Perfil do provedor → email, nome, matrícula (com a sigla na frente) e vínculo."""
    p = provedor(nome) or {}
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
                   instituicao=(provedor(nome) or {}).get('sigla'))
        db.add(p)
    p.vinculo = x['vinculo'] or p.vinculo
    p.foto_url = p.foto_url or x['foto']
    p.papel = 'organizacao' if eh_organizacao(p.matricula, p.email, db) else 'participante'
    db.commit()
    return p


@rota.get('/{nome}/retorno', summary='Volta do provedor de entrada')
async def retorno(nome: str, request: Request, code: str = Query('', description='Código do provedor. Não preencher manualmente.'),
                  state: str = Query('', description='Estado do início do fluxo.'), db: Session = Depends(sessao)):
    """Troca o código pelo perfil, confere o estado e abre a sessão."""
    if not code or not state or request.cookies.get(ESTADO) != f'{nome}:{state}' or not disponivel(nome):
        return _volta(request, 'erro')
    p, c = provedor(nome), config()
    try:
        async with httpx.AsyncClient(timeout=15) as h:
            tok = await h.post(p['token'], data={'grant_type': 'authorization_code', 'code': code,
                                                 'redirect_uri': f'{publica(request)}/api/auth/externo/{nome}/retorno',
                                                 'client_id': p['client_id'], 'client_secret': p['client_secret']})
            tok.raise_for_status()
            cab = {'Authorization': f'Bearer {tok.json()["access_token"]}'}
            if nome == 'sigaa':
                cab['x-api-key'] = c.sigaa_api_key
            eu = await h.get(p['perfil'], headers=cab)
            eu.raise_for_status()
            d = eu.json()
    except (httpx.HTTPError, KeyError, ValueError) as erro:
        print(f'login {nome} falhou: {erro!r}', flush=True)
        return _volta(request, f'{nome}-indisponivel')
    pessoa = await run_in_threadpool(pessoa_externa, nome, d, db)
    if not pessoa:
        return _volta(request, f'{nome}-recusado')
    resp = RedirectResponse(f'{publica(request)}/?login=ok', 302)
    resp.delete_cookie(ESTADO, path='/api/auth/externo')
    abrir_sessao(resp, pessoa)
    return resp
