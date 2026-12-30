"""Conta criada no cadastro do evento, com e-mail e senha."""
from urllib.parse import parse_qs, urlsplit

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app import limite, senhas
from app.config import config
from app.db import SessionLocal
from app.main import app
from app.modelos import Pessoa
from app.rotas import auth
from app.seguranca import registrar_entrada
from conftest import entrar
from test_eventos import criar
from test_inscricao_aberta import ABERTA, BASE, CAMPOS, ORG, _desligar

BIA = dict(nome='Bia Lima', senha='segredo-da-bia', dados={'email': 'Bia@Exemplo.com'})
LOGIN = dict(email='bia@exemplo.com', senha='segredo-da-bia')


@pytest.fixture
def feira(app_cliente, monkeypatch):
    limite._hist.clear()
    monkeypatch.setattr(config(), 'smtp_host', '')
    monkeypatch.setattr(config(), 'organizacao', 'dona')
    entrar(app_cliente, 'Dora', matricula='dona')
    criar(app_cliente, 'feira')
    _desligar(app_cliente, BASE)
    app_cliente.put(ORG + '/inscricao', json={'campos': dict(CAMPOS, telefone=True)})
    BIA['dados']['telefone'] = '84999990000'
    return app_cliente


def _pessoa(email='bia@exemplo.com'):
    with SessionLocal() as db:
        return db.scalar(select(Pessoa).where(Pessoa.email == email))


def test_cria_a_conta_e_entra_de_novo_em_outro_aparelho(feira):
    p = TestClient(app)
    assert p.get(BASE + '/auth/metodos').json()['senha'] is True
    assert p.post(ABERTA, json=dict(BIA, senha='curta')).status_code == 422
    assert p.post(ABERTA, json=dict(BIA, dados={'telefone': '84999990000'})).json()['detail'] == 'Falta informar: e-mail'
    r = p.post(ABERTA, json=BIA)
    assert r.status_code == 200 and r.json()['situacao'] == 'confirmada' and 'linkVolta' not in r.json()
    eu = p.get(BASE + '/eu').json()['person']
    assert eu['name'] == 'Bia Lima' and eu['papel'] == 'participante' and not eu['org']
    guardada = _pessoa().senha_hash
    assert BIA['senha'] not in guardada and senhas.confere(BIA['senha'], guardada)
    assert guardada not in feira.get(ORG + '/inscritos').text and 'scrypt' not in p.get(BASE + '/eu').text

    outro = TestClient(app)
    assert outro.post(BASE + '/auth/senha', json=dict(LOGIN, senha='outra-senha')).status_code == 401
    assert outro.post(BASE + '/auth/senha', json=dict(LOGIN, email='ninguem@exemplo.com')).json()['detail'] == 'E-mail ou senha incorreta.'
    assert outro.post(BASE + '/auth/senha', json=LOGIN).status_code == 200
    assert outro.get(BASE + '/eu').json()['person']['id'] == eu['id']
    assert outro.get(ORG + '/inscritos').status_code == 403


def test_reenviar_so_entra_e_a_conta_vale_em_outro_evento(feira):
    p = TestClient(app)
    p.post(ABERTA, json=BIA)
    pid = _pessoa().id
    de_novo = TestClient(app)
    assert de_novo.post(ABERTA, json=BIA).json()['situacao'] == 'confirmada'
    r = TestClient(app).post(ABERTA, json=dict(BIA, senha='chute-errado'))
    assert r.status_code == 409 and r.json()['detail'] == senhas.JA_TEM and 'etal_sessao' not in r.headers.get('set-cookie', '')
    assert feira.get(ORG + '/inscritos').json()['total'] == 1
    outra = criar(feira, 'outra')
    _desligar(feira, outra)
    feira.put(outra + '/org/inscricao', json={'modo': 'agenda', 'campos': dict(CAMPOS, telefone=True)})
    assert p.post(outra + '/inscricao/aberta', json=dict(BIA, dados={'email': LOGIN['email']})).status_code == 422
    assert p.post(outra + '/inscricao/aberta', json=BIA).status_code == 200
    assert p.get(outra + '/eu').json()['person']['id'] == pid
    # quem já usa a conta em dois eventos não tem a senha trocada pela organização de um deles
    assert feira.post(ORG + f'/inscritos/{pid}/senha').status_code == 409


def test_erros_seguidos_travam_so_aquele_email(feira):
    TestClient(app).post(ABERTA, json=BIA)
    p = TestClient(app)
    for _ in range(8):
        assert p.post(BASE + '/auth/senha', json=dict(LOGIN, senha='chute-errado')).status_code == 401
    assert p.post(BASE + '/auth/senha', json=LOGIN).status_code == 429
    assert p.post('/api/auth/senha', json=LOGIN).status_code == 429  # trocar de evento não dá tentativas novas
    assert p.post(BASE + '/auth/senha', json=dict(LOGIN, email='outra@exemplo.com')).status_code == 401


def test_organizacao_manda_o_link_e_a_senha_antiga_cai(feira):
    p = TestClient(app)
    p.post(ABERTA, json=BIA)
    pid = _pessoa().id
    assert p.post(BASE + '/auth/senha/esqueci', json={'email': LOGIN['email']}).status_code == 409
    assert p.post(ORG + f'/inscritos/{pid}/senha').status_code == 403
    url = feira.post(ORG + f'/inscritos/{pid}/senha').json()['url']
    t = parse_qs(urlsplit(url).query)['senha'][0]
    assert '/e/feira/inscricao' in url
    novo = TestClient(app)
    assert novo.post(BASE + '/auth/senha/nova', json={'t': t + 'x', 'senha': 'senha-nova-da-bia'}).status_code == 410
    assert novo.post(BASE + '/auth/senha/nova', json={'t': t, 'senha': 'senha-nova-da-bia'}).status_code == 200
    assert novo.get(BASE + '/eu').json()['person']['id'] == pid
    assert novo.post(BASE + '/auth/senha/nova', json={'t': t, 'senha': 'de-novo-de-novo'}).status_code == 410
    assert p.get(BASE + '/eu').status_code == 401
    assert p.post(BASE + '/auth/senha', json=LOGIN).status_code == 401
    assert p.post(BASE + '/auth/senha', json=dict(LOGIN, senha='senha-nova-da-bia')).status_code == 200
    assert not _pessoa().email_confirmado  # o link veio da organização, não da caixa de entrada


def test_link_no_email_confirma_o_endereco(feira, monkeypatch):
    TestClient(app).post(ABERTA, json=BIA)
    enviados = []
    monkeypatch.setattr(config(), 'smtp_host', 'local')
    monkeypatch.setattr(auth, '_enviar_link', lambda email, nome, url, para='': enviados.append((email, url)))
    p = TestClient(app)
    assert p.post(BASE + '/auth/senha/esqueci', json={'email': 'ninguem@exemplo.com'}).json() == {'enviado': True} and not enviados
    assert p.post(BASE + '/auth/senha/esqueci', json={'email': LOGIN['email']}).json() == {'enviado': True}
    t = parse_qs(urlsplit(enviados[0][1]).query)['senha'][0]
    assert p.post(BASE + '/auth/senha/nova', json={'t': t, 'senha': 'senha-nova-da-bia'}).status_code == 200
    assert _pessoa().email_confirmado
    assert p.post(BASE + '/auth/senha', json=dict(LOGIN, senha='senha-nova-da-bia')).status_code == 200


def test_dono_do_email_derruba_a_senha_de_quem_usou_o_endereco_dele(feira):
    invasor = TestClient(app)
    invasor.post(ABERTA, json=BIA)
    feira.post(ORG + '/equipe', json=dict(identificador=LOGIN['email'], papel='organizacao'))
    assert invasor.post(BASE + '/auth/senha', json=LOGIN).status_code == 200
    assert invasor.get(ORG + '/inscritos').status_code == 403  # sem comprovar o e-mail, não recebe o convite da equipe
    with SessionLocal() as db:
        registrar_entrada(db, db.get(Pessoa, _pessoa().id), LOGIN['email'])  # como faz a volta do Google
    assert _pessoa().email_confirmado and not _pessoa().senha_hash
    assert invasor.get(BASE + '/eu').status_code == 401
    assert invasor.post(BASE + '/auth/senha', json=LOGIN).status_code == 401


def test_conta_por_email_sem_formulario(feira):
    feira.put(ORG + '/configuracoes', json={'login': {'metodos': {'instituicao': True, 'email': False}}})
    assert TestClient(app).post(BASE + '/auth/senha', json=LOGIN).status_code == 403
    feira.put(ORG + '/configuracoes', json={'login': {'metodos': {'instituicao': True, 'email': True}}})
    p, corpo = TestClient(app), dict(nome='Bia', email=LOGIN['email'], senha=LOGIN['senha'])
    assert p.post(BASE + '/auth/visitante', json=corpo).json()['entrou'] is True
    assert TestClient(app).post(BASE + '/auth/visitante', json=dict(corpo, senha='chute-errado')).status_code == 409
    assert TestClient(app).post(BASE + '/auth/senha', json=LOGIN).status_code == 200
