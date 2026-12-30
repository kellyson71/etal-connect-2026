"""Entrada por OAuth no endereço principal e conclusão no navegador que pediu a entrada."""
import re
from contextlib import nullcontext
from datetime import timedelta
from urllib.parse import urlencode, urlsplit

from fastapi import HTTPException, Request
from fastapi.responses import RedirectResponse
from sqlalchemy import delete, select
from sqlalchemy.orm import Session
from suapy import gerar_pkce
from suapy.web import OAuthWeb

from . import credenciais, dominios
from .config import config
from .evento_atual import atual, no_evento, prefixo
from .modelos import Evento
from .modelos_passe import Passe
from .seguranca import abrir_sessao, agora, hash_token, novo_token, pessoa_atual

ESTADO = 'etal_oauth_estado'
EXTERNO = 'etal_externo_estado'
ORIGEM = 'etal_passe'
LIGAR = 'etal_oauth_ligar'
CONVITE = 'etal_convite'
CABECALHOS = {'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer'}


def _cookie(nome: str) -> str:
    return ('__Host-' if config().cookie_seguro else '') + nome


def _gravar_cookie(resp, nome, valor):
    resp.set_cookie(_cookie(nome), valor, max_age=600, httponly=True, secure=config().cookie_seguro,
                    samesite='lax', path='/')


def _apagar(resp, nome):
    resp.delete_cookie(_cookie(nome), secure=config().cookie_seguro, path='/')


def _host(request: Request) -> str:
    host = request.headers.get('host', '').lower()
    if not re.fullmatch(r'[a-z0-9.-]+(:[0-9]{1,5})?', host):
        raise HTTPException(400, 'Endereço inválido.')
    return host


def principal(request: Request) -> str:
    return config().url_publica.rstrip('/') or f'{request.url.scheme}://{_host(request)}'


def _principal(request: Request) -> bool:
    return _host(request) == urlsplit(principal(request)).netloc.lower()


def _evento(host, buscar):
    try:
        nome = dominios.nome_dns(host)
    except ValueError:
        return None
    if nome != host or nome == dominios.plataforma():
        return None
    evento = buscar(nome)
    return evento if dominios.autorizado(nome, evento) else None


def _guardar(db, finalidade, host, cookie_hash, dados, segundos, token=None):
    if not token:
        token, _ = novo_token()
    db.execute(delete(Passe).where(Passe.expira_em <= agora()))
    db.add(Passe(token_hash=hash_token(token), finalidade=finalidade, host=host, cookie_hash=cookie_hash,
                 dados=dados, expira_em=agora() + timedelta(seconds=segundos)))
    db.commit()
    return token


def _retirar(db, token, finalidade, host, cookie):
    """A validação e o consumo são uma única operação, inclusive com várias instâncias da API."""
    if not token or (finalidade != 'inicio' and not cookie):
        return None
    dados = db.scalar(delete(Passe).where(
        Passe.token_hash == hash_token(token), Passe.finalidade == finalidade, Passe.host == host,
        Passe.cookie_hash == (hash_token(cookie) if cookie else None), Passe.expira_em > agora()).returning(Passe.dados))
    db.commit()
    return dados


def _estado(nome):
    return ESTADO if nome in ('suap', 'google') else EXTERNO


def _autorizar(request, db, dados):
    """Cria o estado no servidor e entrega ao navegador apenas um identificador independente."""
    from . import simulacao
    nome = dados['nome']
    p = credenciais.conferir(db, dados)
    q = dados.pop('parametros')
    if p['simulada']:
        return simulacao.iniciar(request, db, dados)
    url = p['autorizar']
    if nome == 'cafe' and p['versao']:
        credenciais.destino(url)
    q['client_id'] = p['client_id']
    if (nome == 'suap' and p['client_secret'] and url == p['base'].rstrip('/') + '/o/authorize/'
            and url.startswith('https://') and dados['uri'].startswith('https://')):
        sessao = {}
        web = OAuthWeb(p['client_id'], p['client_secret'], dados['uri'], p['base'], p['escopo'])
        endereco = web.iniciar(sessao)
        estado = sessao['suapy_oauth']['state']
        dados['verificador'] = sessao['suapy_oauth']['verifier']
    else:
        estado, _ = novo_token()
        q.update(response_type='code', state=estado, redirect_uri=dados['uri'])
        if nome in ('google', 'microsoft', 'suap'):
            dados['verificador'], q['code_challenge'] = gerar_pkce()
            q['code_challenge_method'] = 'S256'
        endereco = url + ('&' if '?' in url else '?') + urlencode(q)
    cookie, resumo = novo_token()
    _guardar(db, 'oauth-' + nome, _host(request), resumo, dados, 600, estado)
    resp = RedirectResponse(endereco, 302, headers=CABECALHOS)
    _gravar_cookie(resp, _estado(nome), cookie)
    if dados.get('ligar'):
        _gravar_cookie(resp, LIGAR, '1')
    return resp


# Só páginas nossas: volta aberta serviria para levar a pessoa a outro site depois de entrar.
PAINEL = re.compile(r'painel(\.html(#/[A-Za-z0-9/?=&%._~!\'()*+-]*)?|(/[a-z0-9-]+){0,2}(\?[A-Za-z0-9=&%._~!\'()*+-]*)?)')


def _volta(pedida: str) -> str:
    if pedida == 'professor':
        return '/professor.html'
    if pedida == 'inscricao':
        return '/inscricao'
    return '/' + pedida if PAINEL.fullmatch(pedida) else '/'


def no_evento_do_pedido(db, dados):
    """O provedor volta sempre ao endereço principal. A entrada vale no evento em que a pessoa começou."""
    evento = db.scalar(select(Evento).where(Evento.slug == dados['evento'])) if dados.get('evento') else None
    veio = re.match(r'/e/[a-z0-9-]+(?=/)', dados.get('volta', ''))
    if dados.get('evento') and (not evento or evento.id != dados.get('evento_id')):
        raise HTTPException(403, 'O evento de origem não está mais disponível.')
    return no_evento(evento, veio.group() if veio else '') if evento else nullcontext()


def uri_retorno(request, nome):
    caminho = nome if nome in ('google', 'suap') else 'externo/' + nome
    return f'{principal(request)}/api/auth/{caminho}/retorno'


def iniciar(request: Request, db: Session, buscar, nome: str, provedor: dict, parametros: dict, volta='', ligar=False):
    dados = {'nome': nome, 'versao': provedor['versao'], 'parametros': parametros, 'ligar': ligar,
             'uri': uri_retorno(request, nome),
             'volta': prefixo() + _volta(volta)}
    if atual.get():
        dados.update(evento=atual.get().slug, evento_id=atual.get().id)
    if ligar:
        try:
            dados['pessoa'] = pessoa_atual(request, db, None).id
        except HTTPException:
            dados['pessoa'] = None
    # Até nas etapas temporárias do login, o banco só recebe o hash do convite.
    if volta.startswith('painel/convite/') and PAINEL.fullmatch(volta):
        convite = volta.removeprefix('painel/convite/')
        dados.update(convite=hash_token(convite), volta=prefixo() + '/painel/convite/')
    resp = _autorizar(request, db, dados) if _principal(request) else _ponte(request, db, buscar, dados)
    if 'convite' in dados:
        _gravar_cookie(resp, CONVITE, convite)
    return resp


def _ponte(request, db, buscar, dados):
    host = _host(request)
    evento = _evento(host, buscar)
    if not evento or evento.id != dados.get('evento_id'):
        raise HTTPException(403, 'Endereço de retorno não autorizado.')
    cookie, resumo = novo_token()
    dados.update(destino=host, evento=evento.slug, origem=resumo)
    chave = _guardar(db, 'inicio', urlsplit(principal(request)).netloc.lower(), None, dados, 600)
    resp = RedirectResponse(f'{principal(request)}/api/auth/passe/iniciar?t={chave}', 302, headers=CABECALHOS)
    _gravar_cookie(resp, ORIGEM, cookie)
    return resp


def continuar(request, db, buscar, t):
    if not _principal(request):
        raise HTTPException(403)
    dados = _retirar(db, t, 'inicio', _host(request), None)
    if not dados or not _confere(dados, buscar):
        raise HTTPException(403, 'Pedido de entrada inválido ou vencido.')
    with no_evento_do_pedido(db, dados):
        return _autorizar(request, db, dados)


def _confere(dados, buscar):
    evento = _evento(dados['destino'], buscar)
    return evento and evento.slug == dados['evento'] and evento.id == dados.get('evento_id')


def _restaurar_volta(request, dados):
    if 'convite' in dados:
        token = request.cookies.get(_cookie(CONVITE), '')
        if hash_token(token) != dados['convite']:
            raise HTTPException(403, 'Convite inválido. Abra o link novamente.')
        dados['volta'] += token
    return dados


def retorno(request, db, buscar, nome, code, state):
    """O código do provedor fica no servidor. Só o domínio de origem pode concluir a entrada."""
    erro = RedirectResponse('/?login=erro', 302, headers=CABECALHOS)
    if not _principal(request) or not state or not code or 'error' in request.query_params:
        return erro
    cookie = request.cookies.get(_cookie(_estado(nome)))
    dados = _retirar(db, state, 'oauth-' + nome, _host(request), cookie)
    if not dados:
        return erro
    if not dados['uri'].startswith(principal(request) + '/api/auth/'):
        return erro
    dados['codigo'] = code
    if 'destino' not in dados:
        return _restaurar_volta(request, dados)
    if not _confere(dados, buscar):
        return erro
    host = dados['destino']
    token = _guardar(db, 'passe', host, dados.pop('origem'), dados, 60)
    resp = RedirectResponse(f'https://{host}/api/auth/passe?t={token}', 302, headers=CABECALHOS)
    _apagar(resp, _estado(nome))
    _apagar(resp, LIGAR)
    return resp


def consumir(request, db, buscar, t):
    dados = _retirar(db, t, 'passe', _host(request), request.cookies.get(_cookie(ORIGEM)))
    if not dados or not _confere(dados, buscar) or dados['evento_id'] != atual.get().id:
        raise HTTPException(403, 'Passe inválido ou vencido. Entre de novo.')
    return _restaurar_volta(request, dados)


def concluir(dados, pessoa):
    caminho, cerquilha, tela = dados['volta'].partition('#')
    junta = '&' if '?' in caminho else '?'
    resp = RedirectResponse(f'{caminho}{junta}login=ok{cerquilha}{tela}', 302, headers=CABECALHOS)
    _apagar(resp, ORIGEM if 'destino' in dados else _estado(dados['nome']))
    _apagar(resp, LIGAR)
    if 'convite' in dados:
        _apagar(resp, CONVITE)
    abrir_sessao(resp, pessoa)
    return resp
