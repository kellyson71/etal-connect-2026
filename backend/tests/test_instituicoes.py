"""Instituição escolhida ao criar o evento, ponto no mapa e o que o servidor oferece de entrada."""
from conftest import entrar


def test_lista_diz_o_que_funciona_hoje(app_cliente):
    r = app_cliente.get('/api/plataforma/entradas').json()
    por = {i['sigla']: i for i in r['instituicoes']}
    assert por['IFRN']['pronta'] and por['IFRN']['padrao'] and not por['IFAL']['padrao']
    assert por['UFRN']['pronta'] is False  # sem a chave da SINFO no servidor
    assert 'url' not in por['IFAL']


def test_suap_de_outra_instituicao(app_cliente, monkeypatch):
    from app import marca
    from app.config import config
    entrar(app_cliente, 'Org', org=True)
    assert app_cliente.put('/api/org/configuracoes', json={'login': {'instituicao': 'https://malicioso.test'}}).status_code == 422
    monkeypatch.setattr(config(), 'suap_client_id', 'x')
    assert app_cliente.get('/api/auth/metodos').json()['pagina'] is True
    try:
        assert app_cliente.put('/api/org/configuracoes', json={'login': {'instituicao': 'IFAL'}}).status_code == 200
        m = app_cliente.get('/api/auth/metodos').json()
        # a página do SUAP é a do IFRN; no de outra instituição só vale matrícula e senha
        assert m['pagina'] is False and m['suap'] == 'IFAL' and m['instituicao'] is True
        assert marca.suap_escolhido()['url'] == 'https://suap.ifal.edu.br'
        assert 'suap-indisponivel' in app_cliente.get('/api/auth/suap', follow_redirects=False).headers['location']
    finally:
        app_cliente.put('/api/org/configuracoes', json={})


def test_ponto_no_mapa_sobrevive_as_configuracoes(app_cliente):
    entrar(app_cliente, 'Org', org=True)
    r = app_cliente.patch('/api/eventos/etal', json={'lugar': {'lat': -6.14, 'lon': -38.2}})
    assert r.status_code == 200 and r.json()['lugar'] == {'lat': -6.14, 'lon': -38.2}
    app_cliente.put('/api/org/configuracoes', json={'app': {'cor': '#5c36bd'}})
    assert app_cliente.get('/api/eventos/etal').json()['lugar']['lat'] == -6.14
    assert app_cliente.patch('/api/eventos/etal', json={'lugar': {'lat': 200, 'lon': 0}}).status_code == 422
    assert app_cliente.patch('/api/eventos/etal', json={'lugar': None}).json()['lugar'] is None
    app_cliente.put('/api/org/configuracoes', json={})
