"""Regras do servidor local sem abrir portas nem fazer conexões."""
import importlib.util
import io
from pathlib import Path
from types import SimpleNamespace

import pytest

RAIZ = Path(__file__).resolve().parents[2]


@pytest.fixture
def local(monkeypatch, tmp_path):
    spec = importlib.util.spec_from_file_location('servidor', RAIZ / 'prototipo/server.py')
    servidor = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(servidor)
    for nome in ('index', 'inscricao', 'apresentacao', 'painel'):
        (tmp_path / (nome + '.html')).write_text(nome)
    monkeypatch.setattr(servidor, 'PLATAFORMA', 'localhost')
    monkeypatch.setattr(servidor, 'ROOT', tmp_path)
    monkeypatch.setattr(servidor, 'DIST', tmp_path / 'dist')
    monkeypatch.setattr(servidor, 'API', 'http://127.0.0.1:8011')

    def pedir(path, metodo='GET', origem='localhost', corpo=b''):
        h = object.__new__(servidor.Handler)
        h.headers = {'Host': f'{origem}:{servidor.PORT}', 'Content-Length': str(len(corpo)), 'X-Forwarded-For': 'falso'}
        h.client_address = ('127.0.0.1', 9999)
        h.command, h.path = metodo, path
        h.rfile, h.wfile = io.BytesIO(corpo), io.BytesIO()
        resposta = SimpleNamespace(cab=[])
        h.send_response = lambda codigo: setattr(resposta, 'codigo', codigo)
        h.send_header = lambda k, v: resposta.cab.append((k, v))
        h.end_headers = lambda: None
        getattr(h, 'do_' + metodo)()
        resposta.corpo = h.wfile.getvalue()
        return resposta

    return servidor, pedir


def test_arquivos_do_evento_e_da_plataforma(local, monkeypatch):
    servidor, pedir = local
    assert pedir('/').corpo == b'apresentacao'
    assert pedir('/', origem='127.0.0.1').corpo == b'index'
    assert pedir('/e/feira/').corpo == b'index'
    assert pedir('/painel').corpo == b'painel'
    assert pedir('/inscricao').corpo == pedir('/e/feira/inscricao?x=2').corpo == b'inscricao'
    r = pedir('/e/feira?x=2')
    assert r.codigo == 308 and ('Location', '/e/feira/?x=2') in r.cab
    assert b'api: "/e/feira"' in pedir('/e/feira/config.js').corpo
    monkeypatch.setattr(servidor, 'PLATAFORMA', '')
    assert pedir('/', origem='127.0.0.1').corpo == b'apresentacao'
    assert pedir('/e/feira/../server.py').codigo == 404
    assert pedir('/e/feira/api/eu', origem='estranho.org').codigo == 403


def test_paginas_e_recursos_da_web(local):
    servidor, pedir = local
    dist = servidor.DIST
    (dist / 'web').mkdir(parents=True)
    for nome in ('painel', 'inscricao', 'apresentacao'):
        (dist / (nome + '.html')).write_text('web ' + nome)
        assert pedir('/e/feira/' + nome).corpo == ('web ' + nome).encode()
    (dist / 'web/app.js').write_text('ok')
    assert pedir('/').corpo == b'web apresentacao'
    assert pedir('/e/feira/').corpo == b'index'
    assert pedir('/e/feira/web/app.js?v=1').corpo == pedir('/web/app.js').corpo == b'ok'
    assert pedir('/web/../../index.html').codigo == 404


def test_proxy_conserva_cookie_prefixo_e_avisos(local, monkeypatch):
    servidor, pedir = local
    chamadas = []

    class Conexao:
        status = 200

        def __init__(self, host, porta, timeout):
            assert (host, porta) == ('127.0.0.1', 8011)
            self.avisos = iter([b'data: 1\n\n', b'data: 2\n\n', b''])

        def request(self, metodo, caminho, body, headers):
            assert headers['X-Forwarded-For'] == '127.0.0.1'
            chamadas.append((metodo, caminho, body))

        def getresponse(self):
            return self

        def getheaders(self):
            return [('Set-Cookie', 'um'), ('Set-Cookie', 'dois'), ('Transfer-Encoding', 'chunked')]

        def read1(self, tamanho):
            return next(self.avisos)

        def close(self):
            pass

    monkeypatch.setattr(servidor.http.client, 'HTTPConnection', Conexao)
    r = pedir('/e/feira/api/avisos?v=2')
    assert r.corpo == b'data: 1\n\ndata: 2\n\n'
    assert r.cab == [('Set-Cookie', 'um'), ('Set-Cookie', 'dois')]
    pedir('/e/feira/q/token')
    pedir('/api/org/dominio', 'PUT', corpo=b'{}')
    assert chamadas == [('GET', '/e/feira/api/avisos?v=2', None), ('GET', '/e/feira/q/token', None),
                        ('PUT', '/api/org/dominio', b'{}')]
