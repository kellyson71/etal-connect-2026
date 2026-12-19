"""Marca (app/marca.json): a API e o app tiram dela os nomes do evento e da instituição e o endereço do SUAP."""
import json

from app import marca
from app.config import Config


def test_marca_padrao_e_a_do_etal():
    m = marca.marca()
    assert marca.app() == 'ETAL Connect' and marca.evento() == 'ETAL' and marca.instituicao() == 'IFRN'
    assert m['login']['url'] == 'https://suap.ifrn.edu.br' and m['login']['modo'] in ('pagina_e_reserva', 'senha_e_pagina', 'pagina', 'senha')
    for chave in ('app', 'evento', 'instituicao', 'login'):
        assert m[chave], chave


def test_oauth_do_suap_sai_do_endereco_do_suap(monkeypatch):
    monkeypatch.setenv('ETAL_SUAP_API_URL', 'https://suap.ifpb.edu.br/')
    c = Config()
    assert c.suap_authorize_url == 'https://suap.ifpb.edu.br/o/authorize/'
    assert c.suap_token_url == 'https://suap.ifpb.edu.br/o/token/'
    assert c.suap_userinfo_url == 'https://suap.ifpb.edu.br/api/eu/'


def test_endereco_definido_a_mao_continua_valendo(monkeypatch):
    monkeypatch.setenv('ETAL_SUAP_AUTHORIZE_URL', 'https://sso.exemplo.edu.br/autorizar/')
    assert Config().suap_authorize_url == 'https://sso.exemplo.edu.br/autorizar/'
    assert Config().suap_token_url == 'https://suap.ifrn.edu.br/o/token/'


def test_outra_marca_por_variavel(tmp_path, monkeypatch):
    outra = json.loads(marca.PADRAO.read_text(encoding='utf-8'))
    outra['app']['nome'] = 'Semana Connect'
    outra['evento']['sigla'] = 'SECITEC'
    outra['instituicao']['sigla'] = 'IFPB'
    arq = tmp_path / 'marca.json'
    arq.write_text(json.dumps(outra), encoding='utf-8')
    monkeypatch.setenv('ETAL_MARCA', str(arq))
    marca.marca.cache_clear()
    try:
        assert (marca.app(), marca.evento(), marca.instituicao()) == ('Semana Connect', 'SECITEC', 'IFPB')
    finally:
        monkeypatch.delenv('ETAL_MARCA')
        marca.marca.cache_clear()
