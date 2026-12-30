"""Entrada por dois endereços, com os provedores simulados."""
import base64
import hashlib
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from urllib.parse import parse_qs, urlsplit

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import select

from app import marca, passe, professor
from app.config import config
from app.db import Base, engine, SessionLocal
from app.evento_atual import ResolverEvento
from app.modelos import Participacao, Pessoa
from app.modelos_passe import Passe
from app.rotas import auth, entrada_externa, passe as rotas
from app.seguranca import hash_token
from conftest import EventoNoBanco

SEDE = 'https://eventos.escola.edu.br'
HOST = 'semana.campus.edu.br'
LOCAL = 'https://' + HOST


@pytest.fixture
def fluxo(monkeypatch):
    Base.metadata.create_all(engine)
    for chave in ('google', 'suap', 'microsoft'):
        monkeypatch.setattr(config(), chave + '_client_id', 'cliente')
        monkeypatch.setattr(config(), chave + '_client_secret', 'segredo')
    monkeypatch.setattr(config(), 'cookie_seguro', True)
    monkeypatch.setattr(config(), 'url_publica', SEDE)
    monkeypatch.setitem(marca.marca()['login'], 'metodos', {'google': True, 'instituicao': True, 'microsoft': True})
    monkeypatch.setitem(marca.marca()['login'], 'google', {'dominios': []})
    EventoNoBanco(id=1, slug='etal', padrao=True)
    evento = EventoNoBanco(slug='feira', dominio=HOST, dominio_situacao='conferido')
    app = FastAPI()
    app.add_middleware(ResolverEvento)
    app.include_router(auth.rota)
    app.include_router(entrada_externa.rota)
    app.include_router(rotas.rota)
    chamadas = []

    async def trocar(self, url, data):
        chamadas.append((url, data))
        return httpx.Response(200, json={'access_token': 'autorizado'}, request=httpx.Request('POST', url))

    async def perfil(self, url, headers):
        assert headers['Authorization'] == 'Bearer autorizado'
        return httpx.Response(200, request=httpx.Request('GET', url), json={
            'email': 'ana@escola.com', 'email_verified': True, 'name': 'Ana', 'identificacao': '2026001'})

    async def atualizar(*args, **kwargs):
        assert args[2] == 'autorizado'

    monkeypatch.setattr(httpx.AsyncClient, 'post', trocar)
    monkeypatch.setattr(httpx.AsyncClient, 'get', perfil)
    monkeypatch.setattr(professor, 'atualizar_no_login', atualizar)
    with TestClient(app, base_url=SEDE, follow_redirects=False) as c:
        yield c, evento, chamadas
    Base.metadata.drop_all(engine)


def parametros(url):
    return {k: v[0] for k, v in parse_qs(urlsplit(url).query).items()}


def iniciar(c, nome='google', origem=LOCAL, extra=''):
    caminho = '/api/auth/' + nome
    r = c.get(origem + caminho + extra)
    assert r.status_code == 302
    if origem != SEDE:
        ponte = r.headers['location']
        assert ponte.startswith(SEDE + '/api/auth/passe/iniciar?t=')
        assert 'HttpOnly' in r.headers['set-cookie'] and 'Secure' in r.headers['set-cookie']
        r = c.get(ponte)
        assert c.get(ponte).status_code == 403
    q = parametros(r.headers['location'])
    assert q['redirect_uri'] == SEDE + caminho + '/retorno'
    assert q['code_challenge_method'] == 'S256'
    assert q['state'] not in r.headers['set-cookie'] and 'code_verifier' not in q
    return q


def voltar(c, q):
    return c.get(q['redirect_uri'], params={'code': 'codigo-do-provedor', 'state': q['state']})


def emitir(c):
    r = voltar(c, iniciar(c))
    assert 'etal_sessao' not in r.headers['set-cookie']
    url = r.headers['location']
    assert url.startswith(LOCAL + '/api/auth/passe?t=') and 'codigo-do-provedor' not in url
    return url


def test_passe_nao_forca_login_nem_aceita_outro_host_ou_reuso(fluxo):
    c, _, chamadas = fluxo
    url = emitir(c)
    t = parametros(url)['t']
    with SessionLocal() as db:
        p = db.scalars(select(Passe)).one()
        assert p.token_hash == hash_token(t) and t not in str(p.dados)
        assert p.cookie_hash == hash_token(c.cookies.get('__Host-etal_passe'))
    with TestClient(c.app, follow_redirects=False) as outro:
        assert outro.get(url).status_code == 403
        assert 'etal_sessao' not in outro.cookies
    cab = {'cookie': '__Host-etal_passe=' + c.cookies.get('__Host-etal_passe')}
    assert c.get(url.replace(LOCAL, SEDE), headers=cab).status_code == 403
    assert not chamadas
    r = c.get(url)
    assert r.status_code == 302 and r.headers['location'] == '/?login=ok'
    assert 'etal_sessao=' in r.headers['set-cookie']
    assert c.get(url, headers=cab).status_code == 403 and len(chamadas) == 1


def test_um_so_consumo_em_duas_transacoes(fluxo):
    c, _, chamadas = fluxo
    url = emitir(c)
    cab = {'cookie': '__Host-etal_passe=' + c.cookies.get('__Host-etal_passe')}

    def usar(_):
        with TestClient(c.app, follow_redirects=False) as navegador:
            return navegador.get(url, headers=cab).status_code

    with ThreadPoolExecutor(2) as fila:
        assert sorted(fila.map(usar, range(2))) == [302, 403]
    assert len(chamadas) == 1


def test_expira_aos_60_segundos_e_confere_dominio_de_novo(fluxo, monkeypatch):
    c, evento, chamadas = fluxo
    inicio = passe.agora()
    monkeypatch.setattr(passe, 'agora', lambda: inicio)
    url = emitir(c)
    with SessionLocal() as db:
        assert db.scalar(select(Passe.expira_em)) == inicio + timedelta(seconds=60)
    monkeypatch.setattr(passe, 'agora', lambda: inicio + timedelta(seconds=60))
    assert c.get(url).status_code == 403
    url = emitir(c)
    evento.dominio_situacao = 'pendente'
    assert c.get(url).status_code == c.get(LOCAL + '/api/auth/google').status_code == 403
    assert c.get('https://invasor.org/api/auth/google?destino=' + LOCAL).status_code == 403
    assert not chamadas


@pytest.mark.parametrize('nome', ['google', 'externo/microsoft', 'suap'])
def test_verificador_pkce_so_no_servidor_e_estado_de_uso_unico(fluxo, nome):
    c, _, chamadas = fluxo
    q = iniciar(c, nome, SEDE, '?volta=professor' if nome == 'suap' else '?volta=https://invasor.org')
    assert 'login=erro' in voltar(c, q | {'state': 'forjado'}).headers['location']
    with TestClient(c.app, follow_redirects=False) as outro:
        assert 'login=erro' in voltar(outro, q).headers['location']
    assert not chamadas
    r = voltar(c, q)
    assert r.headers['location'] == ('/professor.html?login=ok' if nome == 'suap' else '/?login=ok')
    assert 'login=erro' in voltar(c, q).headers['location']
    assert len(chamadas) == 1
    corpo = chamadas[0][1]
    assert corpo['redirect_uri'] == q['redirect_uri']
    digest = hashlib.sha256(corpo['code_verifier'].encode()).digest()
    assert base64.urlsafe_b64encode(digest).decode().rstrip('=') == q['code_challenge']


def test_suap_personalizado_liga_a_conta_do_evento(fluxo, monkeypatch):
    c, _, chamadas = fluxo
    monkeypatch.setattr(config(), 'suap_authorize_url', 'https://servico.escola.br/entrar')
    monkeypatch.setattr(config(), 'suap_token_url', 'https://servico.escola.br/trocar')
    pessoa = c.post(LOCAL + '/api/auth/dev', json={}).json()['id']
    with SessionLocal() as db:
        db.get(Pessoa, pessoa).email_confirmado = True
        db.commit()
    q = iniciar(c, 'suap', LOCAL, '?volta=professor&ligar=true')
    url = voltar(c, q).headers['location']
    assert c.get(url).headers['location'] == '/professor.html?login=ok'
    assert chamadas[0][0] == config().suap_token_url and chamadas[0][1]['code_verifier']
    with SessionLocal() as db:
        assert db.get(Pessoa, pessoa).matricula == '2026001'


def test_troca_de_conta_interrompe_vinculo(fluxo):
    c, _, chamadas = fluxo
    c.post(LOCAL + '/api/auth/dev', json={})
    q = iniciar(c, 'suap', LOCAL, '?ligar=true')
    c.post(LOCAL + '/api/auth/dev', json={})
    url = voltar(c, q).headers['location']
    assert 'login=erro' in c.get(url).headers['location'] and not chamadas


def test_estado_expira_e_nao_serve_em_outro_provedor(fluxo, monkeypatch):
    c, _, chamadas = fluxo
    agora = passe.agora()
    monkeypatch.setattr(passe, 'agora', lambda: agora)
    q = iniciar(c, 'google', SEDE)
    trocado = q | {'redirect_uri': SEDE + '/api/auth/suap/retorno'}
    assert 'login=erro' in voltar(c, trocado).headers['location']
    monkeypatch.setattr(passe, 'agora', lambda: agora + timedelta(minutes=10))
    assert 'login=erro' in voltar(c, q).headers['location']
    assert not chamadas


def test_entrada_pelo_caminho_do_evento_volta_para_a_tela_e_vale_so_nele(fluxo):
    c, _, _ = fluxo
    casos = {'inscricao': '/e/feira/inscricao?login=ok', 'painel.html#/feira/pessoas': '/e/feira/painel.html?login=ok#/feira/pessoas',
             'painel/feira/pessoas?q=ana': '/e/feira/painel/feira/pessoas?q=ana&login=ok', 'painel/novo': '/e/feira/painel/novo?login=ok',
             'painel/../../invasor': '/e/feira/?login=ok', 'painel//invasor.org': '/e/feira/?login=ok',
             'https://invasor.org': '/e/feira/?login=ok', '//invasor.org': '/e/feira/?login=ok', 'painel.html@invasor.org': '/e/feira/?login=ok'}
    for volta, destino in casos.items():
        r = c.get(SEDE + '/e/feira/api/auth/google', params={'volta': volta})
        assert voltar(c, parametros(r.headers['location'])).headers['location'] == destino
    with SessionLocal() as db:
        # o retorno do provedor chega no endereço principal, mas a entrada é do evento de origem
        assert db.connection().scalars(select(Participacao.evento_id)).all() == [2]
