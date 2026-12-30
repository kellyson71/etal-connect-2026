"""Formas de entrar por instituição: SUAP, e-mail e Google, cada uma ligada ou desligada no arquivo de marca."""
import pytest


@pytest.fixture()
def login(monkeypatch):
    from app import marca
    L = marca.marca()['login']
    monkeypatch.setitem(L, 'metodos', {'instituicao': True, 'email': True, 'google': True})
    monkeypatch.setitem(L, 'google', {'dominios': []})
    monkeypatch.setitem(L, 'outras', [{'sigla': 'IFPB', 'nome': 'IFPB', 'url': 'https://suap.ifpb.edu.br'}])
    return L


def test_metodos_mostra_o_que_esta_ligado(app_cliente, login, monkeypatch):
    from app.config import config
    monkeypatch.setattr(config(), 'google_client_id', 'id-de-teste')
    j = app_cliente.get('/api/auth/metodos').json()
    assert j['instituicao'] and j['email'] and j['google']
    assert j['outras'] == [{'sigla': 'IFPB', 'nome': 'IFPB'}]


def test_google_sem_credencial_nao_aparece(app_cliente, login):
    assert app_cliente.get('/api/auth/metodos').json()['google'] is False
    r = app_cliente.get('/api/auth/google', follow_redirects=False)
    assert 'google-indisponivel' in r.headers['location']


def test_google_leva_para_a_conta_do_google(app_cliente, login, monkeypatch):
    from app.config import config
    monkeypatch.setattr(config(), 'google_client_id', 'id-de-teste')
    r = app_cliente.get('/api/auth/google', follow_redirects=False)
    assert r.headers['location'].startswith('https://accounts.google.com/')
    assert 'client_id=id-de-teste' in r.headers['location']


def test_email_desligado_barra_visitante(app_cliente, login, monkeypatch):
    monkeypatch.setitem(login, 'metodos', {'instituicao': True, 'email': False, 'google': False})
    r = app_cliente.post('/api/auth/visitante', json={'nome': 'Bia', 'email': 'bia@example.com'})
    assert r.status_code == 403


def test_suap_desligado_barra_senha(app_cliente, login, monkeypatch):
    monkeypatch.setitem(login, 'metodos', {'instituicao': False, 'email': True, 'google': False})
    r = app_cliente.post('/api/auth/suap/senha', json={'matricula': '20231', 'senha': 'x'})
    assert r.status_code == 403


def test_outra_instituicao_desconhecida(app_cliente, login):
    r = app_cliente.post('/api/auth/suap/senha', json={'matricula': '20231', 'senha': 'x', 'instituicao': 'IFXX'})
    assert r.status_code == 400


def test_matricula_de_outra_instituicao_ganha_a_sigla(app_cliente, login):
    from app.db import SessionLocal
    from app.rotas.auth import _pessoa_suap
    with SessionLocal() as db:
        p = _pessoa_suap({'identificacao': '2023001', 'nome_usual': 'caio Lima'}, db, login['outras'][0])
        assert p.matricula == 'IFPB-2023001' and p.instituicao == 'IFPB' and p.nome == 'Caio Lima'


def test_google_exige_email_confirmado_e_dominio(app_cliente, login, monkeypatch):
    from app.db import SessionLocal
    from app.rotas.auth import _pessoa_google
    with SessionLocal() as db:
        assert _pessoa_google({'email': 'a@gmail.com', 'email_verified': False}, db) is None
        p = _pessoa_google({'email': 'A@gmail.com', 'email_verified': True, 'name': 'ana souza'}, db)
        assert p.tipo == 'visitante' and p.email == 'a@gmail.com' and p.nome == 'Ana Souza'
        assert _pessoa_google({'email': 'a@gmail.com', 'email_verified': True}, db).id == p.id
        monkeypatch.setitem(login, 'google', {'dominios': ['escolar.ifrn.edu.br']})
        assert _pessoa_google({'email': 'b@gmail.com', 'email_verified': True}, db) is None
        assert _pessoa_google({'email': 'b@escolar.ifrn.edu.br', 'email_verified': True}, db) is not None
