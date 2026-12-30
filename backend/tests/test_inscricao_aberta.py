"""Inscrição sem conta, isolamento da sessão e reenvio do formulário."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from threading import Barrier
from urllib.parse import parse_qs, urlsplit

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app import marca
from app.config import config
from app.db import SessionLocal
from app.evento_atual import no_evento
from app.main import app
from app.modelos import AcessoInscricao, Evento, Participacao, Pessoa
from app.seguranca import hash_token
from conftest import entrar
from test_eventos import atividade, criar

BASE = '/e/feira/api'
ABERTA = BASE + '/inscricao/aberta'
ORG = BASE + '/org'
METODOS = dict.fromkeys(marca.PADRAO_METODOS, False)
CAMPOS = dict(email=False, matricula=False, curso=False, instituicao=False, telefone=False)


def _desligar(c, base):
    r = c.put(base + '/org/configuracoes', json={'login': {'metodos': METODOS}})
    assert r.status_code == 200 and r.json()['emUso']['login']['metodos'] == METODOS


@pytest.fixture
def feira(app_cliente, monkeypatch):
    monkeypatch.setattr(config(), 'organizacao', 'dona,dora@example.com')
    entrar(app_cliente, 'Dora', matricula='dona')
    criar(app_cliente, 'feira')
    _desligar(app_cliente, BASE)
    return app_cliente


def test_so_publicado_no_app_sem_nenhum_metodo(feira):
    c, p = feira, TestClient(app)
    for metodo in METODOS:
        c.put(ORG + '/configuracoes', json={'login': {'metodos': {**METODOS, metodo: True}}})
        assert p.get(BASE + '/pagina').json()['inscricao']['semLogin'] is False
        assert p.post(ABERTA, json={'nome': 'Bia'}).status_code == 409
    _desligar(c, BASE)
    assert p.get(BASE + '/pagina').json()['inscricao']['semLogin'] is True
    for modo in ('livre', 'externa'):
        c.put(ORG + '/inscricao', json={'modo': modo, 'link': 'https://escola.org'})
        assert p.post(ABERTA, json={'nome': 'Bia'}).status_code == 409
    c.put(ORG + '/inscricao', json={})
    c.post('/api/eventos/feira/encerrar')
    assert p.post(ABERTA, json={'nome': 'Bia'}).status_code == 409
    c.post('/api/eventos/feira/reabrir')
    c.post('/api/eventos/feira/despublicar')
    assert p.post(ABERTA, json={'nome': 'Bia'}).status_code == 404
    assert c.post(ABERTA, json={'nome': 'Bia'}).status_code == 409
    assert c.get(ORG + '/inscritos').json()['total'] == 0


def test_formulario_junto_com_login(feira):
    c, p = feira, TestClient(app)
    ligar = lambda **m: c.put(ORG + '/configuracoes', json={'login': {'metodos': {**METODOS, **m}}})
    assert ligar(instituicao=True, formulario=True).json()['emUso']['login']['metodos']['formulario'] is True
    i = p.get(BASE + '/pagina').json()['inscricao']
    assert (i['semLogin'], i['comConta']) == (True, True)
    assert p.get(BASE + '/auth/metodos').json()['formulario'] is True
    assert p.post(ABERTA, json={'nome': 'Bia'}).status_code == 200
    ligar(instituicao=True, formulario=False)
    assert TestClient(app).post(ABERTA, json={'nome': 'Caio'}).status_code == 409
    assert p.get(BASE + '/auth/metodos').json()['formulario'] is False
    ligar(formulario=False)
    i = p.get(BASE + '/pagina').json()['inscricao']
    assert (i['semLogin'], i['comConta']) == (True, False)


def test_identidade_nao_se_liga_a_equipe_nem_a_conta_existente(feira):
    c, p = feira, TestClient(app)
    outra = criar(c, 'outra')
    _desligar(c, outra)
    with SessionLocal() as db:
        dona = db.scalar(select(Pessoa).where(Pessoa.matricula == 'dona'))
        dona.email, dona.email_confirmado = 'dora@example.com', True
        db.commit()
        eid = db.scalar(select(Evento.id).where(Evento.slug == 'outra'))
    for base in (BASE, outra):
        c.post(base + '/org/equipe', json=dict(identificador=dona.email, papel='organizacao'))
    c.put(ORG + '/inscricao', json={'campos': dict(CAMPOS, email=True, matricula=True)})
    dados = dict(matricula='dona', email=dona.email, telefone='99999999')
    r = p.post(ABERTA, json={'nome': 'Outra Dora', 'dados': dados})
    assert r.status_code == 200 and r.json()['situacao'] == 'confirmada'
    assert 'HttpOnly' in r.headers['set-cookie'] and 'etal_sessao=' not in r.headers['set-cookie']
    assert r.headers['cache-control'] == 'no-store'
    eu = p.get(BASE + '/eu').json()
    pid = eu['person']['id']
    assert eu['qrPresenca'] and pid != dona.id and not eu['person']['matricula']
    assert not eu['person']['org'] and eu['person']['papel'] == 'participante'
    assert p.get(BASE + '/pagina').json()['minhaInscricao']['situacao'] == 'confirmada'
    assert p.get('/api/plataforma').json()['pessoa'] is None
    assert p.get(BASE + '/plataforma').json()['pessoa'] is None
    assert p.get('/api/eventos').status_code == 401
    assert p.get(ORG + '/equipe').status_code == 401
    assert p.get(outra + '/eu').status_code == p.get('/api/eu').status_code == 401
    assert p.get(outra + '/pagina').json()['minhaInscricao'] is None
    link = r.json()['linkVolta']
    token = parse_qs(urlsplit(link).query)['t'][0]
    assert len(token) >= 40
    with SessionLocal() as db, no_evento(db.scalar(select(Evento).where(Evento.slug == 'feira'))):
        pessoa = db.get(Pessoa, pid)
        assert not pessoa.email and not pessoa.matricula and not pessoa.email_confirmado
        assert db.get(Pessoa, dona.id).nome == 'Dora'
        assert db.get(Participacao, pid).dados == dict(email=dona.email, matricula='dona')
        acesso = db.get(AcessoInscricao, pid)
        assert acesso.token_hash == hash_token(token) and token not in str(vars(acesso))
        assert db.connection().scalars(select(Participacao.evento_id).where(Participacao.pessoa_id == pid)).all() == [
            acesso.evento_id]
    assert token not in c.get(ORG + '/inscritos').text
    assert token not in c.get(ORG + '/inscritos.csv').text
    outro = TestClient(app, follow_redirects=False)
    assert outro.get(link.replace('feira', 'outra')).status_code == 404
    assert outro.get(link.replace(token, 'a'*43)).status_code == 404
    assert outro.get(outra + '/eu', headers={'cookie': f'etal_inscricao_{eid}={token}'}).status_code == 401
    r = outro.get(link)
    assert r.status_code == 302 and r.headers['location'] == '/e/feira/inscricao?login=ok'
    assert r.headers['referrer-policy'] == 'no-referrer' and r.headers['cache-control'] == 'no-store'
    assert outro.get(BASE + '/eu').json()['person']['id'] == pid
    assert outro.post(BASE + '/auth/sair').status_code == 200
    assert outro.get(BASE + '/eu').status_code == 401
    with SessionLocal() as db, no_evento(db.scalar(select(Evento).where(Evento.slug == 'feira'))):
        db.get(AcessoInscricao, pid).expira_em = datetime(2000, 1, 1)
        db.commit()
    assert outro.get(link).status_code == 404
    assert p.get(BASE + '/eu').status_code == 401


def test_nome_campos_e_sessoes_independentes(feira):
    c, p = feira, TestClient(app)
    for invalido in ({}, {'nome': '  '}, {'nome': 'B'*201}, {'nome': 'Bia', 'papel': 'dono'},
                     {'nome': 'Bia', 'evento_id': 1}, {'nome': 'Bia', 'idempotencia': 'a'*129}):
        assert p.post(ABERTA, json=invalido).status_code == 422
    assert p.post(ABERTA, json={'nome': 'Bia'}).status_code == 200  # legado, sem campos definidos
    outro = criar(c, 'outra')
    _desligar(c, outro)
    c.put(outro + '/org/inscricao', json={'campos': dict(CAMPOS, telefone=True)})
    url = outro + '/inscricao/aberta'
    r = p.post(url, json={'nome': 'Lia'})
    assert r.status_code == 422 and r.json()['detail'] == 'Falta informar: telefone'
    assert p.post(url, json=dict(nome='Lia', dados={'telefone': '9'*25})).status_code == 422
    assert p.post(url, json=dict(nome='Lia', dados={'telefone': '99999999'})).status_code == 200
    assert p.get(BASE + '/eu').json()['person']['name'] == 'Bia'
    assert p.get(outro + '/eu').json()['person']['name'] == 'Lia'
    c.put(ORG + '/inscricao', json={'campos': dict(CAMPOS, email=True)})
    r = p.post(ABERTA, json={'nome': 'Lia'})
    assert r.status_code == 422 and r.json()['detail'] == 'Falta informar: e-mail'
    assert p.post(ABERTA, json=dict(nome='Lia', dados=dict(email='inválido'))).status_code == 422


def test_mesma_reserva_prazos_perguntas_conflitos_e_rollback(feira):
    c, p = feira, TestClient(app)
    a, b = atividade(c, BASE), atividade(c, BASE, 'Curso')
    pergunta = dict(id='bairro', rotulo='Bairro', tipo='texto', obrigatoria=True)
    for prazo in ({'abre': '2099-01-01'}, {'fecha': '2001-01-01'}):
        c.put(ORG + '/inscricao', json=prazo)
        assert p.post(ABERTA, json={'nome': 'Bia'}).status_code == 409
    c.put(ORG + '/inscricao', json={'perguntas': [pergunta], 'campos': CAMPOS})
    assert p.post(ABERTA, json={'nome': 'Bia'}).status_code == 422
    for aid in (a, b):
        assert c.put(ORG + f'/atividades/{aid}/inscricao', json={'grupo': 'mesmo'}).status_code == 200
    pedido = dict(nome='Ana', respostas={'bairro': 'Centro'}, atividades=[a, b], idempotencia='pedido1')
    assert p.post(ABERTA, json=pedido).status_code == 422
    c.put(ORG + f'/atividades/{b}/inscricao', json={'grupo': 'outro', 'perguntas': [pergunta], 'vagas': 1})
    assert p.post(ABERTA, json=pedido).status_code == 422
    assert p.post(ABERTA, json=dict(pedido, atividades=[a, 'inexistente'])).status_code == 404
    assert p.get(BASE + '/eu').status_code == 401
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(Pessoa).where(Pessoa.tipo == 'avulsa')) == 0
    pedido['formularios'] = {b: {'respostas': {'bairro': 'Lagoa'}}}
    r = p.post(ABERTA, json=pedido)
    assert r.status_code == 200 and set(r.json()['conflitos'][0]) == {a, b}
    assert p.get(BASE + '/pagina').json()['minhaInscricao']['respostas'] == pedido['respostas']
    assert TestClient(app).post(ABERTA, json=dict(pedido, idempotencia='pedido2')).status_code == 409
    assert c.get(ORG + '/inscritos').json()['total'] == 1


def test_fila_aprovacao_cancelamento_e_limite_de_vagas(feira):
    c = feira
    a, b = TestClient(app), TestClient(app)
    c.put(ORG + '/inscricao', json={'vagas': 1})
    primeira = a.post(ABERTA, json={'nome': 'Ana'}).json()
    assert primeira['situacao'] == 'confirmada'
    assert b.post(ABERTA, json={'nome': 'Bia'}).status_code == 409
    c.put(ORG + '/inscricao', json={'vagas': 1, 'espera': True})
    assert b.post(ABERTA, json={'nome': 'Bia'}).json()['situacao'] == 'espera'
    assert a.delete(BASE + '/eu/inscricao').json()['situacao'] == 'cancelada'
    assert a.get(primeira['linkVolta'], follow_redirects=False).status_code == 404
    assert b.get(BASE + '/pagina').json()['minhaInscricao']['situacao'] == 'confirmada'
    c.put(ORG + '/inscricao', json={'aprovacao': True})
    assert a.post(ABERTA, json={'nome': 'Caio'}).json()['situacao'] == 'espera'


def test_reenvio_nao_vira_login_e_nao_atravessa_eventos(feira):
    c, p = feira, TestClient(app)
    pedido = dict(nome='Ana', chaveIdempotencia='chave-de-envio')
    r = p.post(ABERTA, json=pedido)
    assert r.status_code == 200
    assert p.post(ABERTA, json=pedido).json() == r.json()
    assert p.post(ABERTA, json=dict(pedido, nome='Bia')).status_code == 409
    invasor = TestClient(app)
    repetida = invasor.post(ABERTA, json=pedido)
    assert repetida.status_code == 409 and 'set-cookie' not in repetida.headers
    assert r.json()['linkVolta'] not in repetida.text
    assert invasor.get(BASE + '/eu').status_code == 401
    outra = criar(c, 'outra')
    _desligar(c, outra)
    r2 = invasor.post(outra + '/inscricao/aberta', json=pedido)
    assert r2.status_code == 200 and r2.json()['linkVolta'] != r.json()['linkVolta']
    assert c.get(ORG + '/inscritos').json()['total'] == 1


def test_reenvios_concorrentes(feira):
    barreira = Barrier(3)

    def enviar(_):
        p = TestClient(app)
        barreira.wait(timeout=15)
        return p.post(ABERTA, json=dict(nome='Bia', idempotencia='mesmo-pedido')).status_code

    with ThreadPoolExecutor(max_workers=3) as fila:
        assert sorted(fila.map(enviar, range(3))) == [200, 409, 409]
    assert feira.get(ORG + '/inscritos').json()['total'] == 1


def test_limite_por_evento_e_por_rede(feira):
    outra = criar(feira, 'outra')
    _desligar(feira, outra)
    p = TestClient(app)
    for i in range(60):
        assert p.post(ABERTA, json={'nome': f'Aluno {i}'}).status_code == 200
    r = p.post(ABERTA, json={'nome': 'Bia'})
    assert r.status_code == 429 and int(r.headers['retry-after']) > 3500
    assert p.post(outra + '/inscricao/aberta', json={'nome': 'Bia'}).status_code == 200
    assert p.post(ABERTA, json={'nome': 'Bia'}, headers={'x-forwarded-for': '192.0.2.2'}).status_code == 200


def test_equipe_entra_pela_plataforma_ate_com_evento_padrao_sem_login(feira, monkeypatch):
    from app.rotas import auth
    c = feira
    enviados = []
    monkeypatch.setattr(config(), 'smtp_host', 'local')
    monkeypatch.setattr(auth, '_enviar_link', lambda email, nome, url: enviados.append(url))
    c.post(ORG + '/equipe', json={'identificador': 'dora@example.com'})
    try:
        _desligar(c, '/api')
        p = TestClient(app, follow_redirects=False)
        corpo = dict(nome='Dora', email='dora@example.com')
        assert p.post(BASE + '/auth/visitante', json=corpo).status_code == 403
        assert p.post('/e/etal/api/auth/visitante', json=corpo).status_code == 403
        assert not p.get('/e/etal/api/auth/metodos').json()['email']
        assert p.get('/api/auth/metodos').json()['email']
        assert p.post('/api/auth/visitante', json=corpo).status_code == 202
        assert p.get(enviados[0]).status_code == 302
        assert p.get(ORG + '/configuracoes').status_code == 200
        assert p.post(ABERTA, json={'nome': 'Avulsa'}).status_code == 200
        assert p.get(BASE + '/eu').json()['person']['name'] == 'Avulsa'
        assert p.get(ORG + '/configuracoes').status_code == 200
        assert p.get('/api/plataforma').json()['pessoa']['email'] == corpo['email']
    finally:
        c.put('/api/org/configuracoes', json={})
