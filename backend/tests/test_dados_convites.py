"""Dados locais da participação e limites dos convites de equipe."""
import re
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.config import config
from app.db import SessionLocal
from app.evento_atual import no_evento
from app.main import app
from app.modelos import Convite, Evento, Participacao, Pessoa
from app.rotas import convites
from app.seguranca import hash_token
from conftest import entrar
from test_eventos import criar, INICIO


@pytest.fixture
def feira(app_cliente, monkeypatch):
    monkeypatch.setattr(config(), 'organizacao', 'dona')
    entrar(app_cliente, 'Dora', matricula='dona')
    return app_cliente, criar(app_cliente, 'feira')


def test_campos_legados_e_dados_do_evento(feira):
    c, base = feira
    outra = criar(c, 'outra')
    p = TestClient(app)
    padrao = dict(email=True, matricula=True, curso=True, instituicao=True, telefone=False, idade=False,
                  nascimento=False, nacionalidade=False, cidade=False, genero=False, escolaridade=False)
    assert c.get(base + '/org/inscricao').json()['campos'] == padrao
    assert c.put(outra + '/org/inscricao', json={'modo': 'app'}).json()['campos'] == padrao
    assert p.get(base + '/pagina').json()['meusDados'] is None
    entrar(p, 'Bia', matricula='2023001')
    assert p.post(outra + '/eu/inscricao', json={}).status_code == 200
    campos = dict(padrao, telefone=True)
    assert c.put(base + '/org/inscricao', json={'campos': campos}).json()['campos'] == campos
    pagina = p.get(base + '/pagina').json()
    assert pagina['inscricao']['campos'] == campos
    assert pagina['meusDados']['matricula'] == '2023001' and pagina['meusDados']['nome'] == 'Bia'
    url = base + '/eu/inscricao'
    r = p.post(url, json={})
    assert r.status_code == 422 and r.json()['detail'] == 'Falta informar: e-mail, curso, instituição, telefone'
    dados = dict(matricula='dona', email='dona@example.com', curso='ADS', instituicao='IFRN', telefone='+55 84 99999-9999')
    c.post(base + '/org/equipe', json={'identificador': dados['email']})
    for k, v in [('email', 'ruim'), ('curso', ' '), ('curso', 'x'*201), ('instituicao', 'x'*201),
                 ('telefone', '9'*25), ('matricula', '1'*41), ('papel', 'dono')]:
        assert p.post(url, json={'dados': {**dados, k: v}}).status_code == 422
    assert p.post(url, json={'dados': dados}).status_code == 200
    assert p.get(base + '/org/inscritos').status_code == 403
    assert p.get(outra + '/pagina').json()['meusDados'] == pagina['meusDados']
    item, = c.get(base + '/org/inscritos?q=dona').json()['itens']
    pid = item['pessoa']['id']
    assert item['pessoa'] == dict(dados, id=pid, nome='Bia', matricula='2023001')
    detalhe = base + f'/org/inscritos/{pid}'
    assert c.get(detalhe).json()['pessoa'] == item['pessoa']
    assert dados['telefone'] in c.get(base + '/org/inscritos.csv').text
    assert dados['email'] not in c.get(outra + '/org/inscritos').text
    with SessionLocal() as db, no_evento(db.scalar(select(Evento).where(Evento.slug == 'feira'))):
        assert not db.get(Pessoa, pid).email
        assert db.get(Participacao, pid).dados == {k: v for k, v in dados.items() if k != 'matricula'}
    m = TestClient(app)
    entrar(m, matricula='monitor')
    c.post(base + '/org/equipe', json=dict(identificador='monitor', papel='monitor'))
    assert m.get(detalhe).status_code == 403
    assert m.get(base + '/org/inscritos?q=dona').json()['total'] == 0
    monitor = m.get(base + '/org/inscritos?q=Bia').json()['itens'][0]['pessoa']
    assert not monitor['email'] and not monitor['telefone']
    assert c.put(base + '/org/inscricao', json={'campos': dict.fromkeys(campos, False)}).status_code == 200
    assert c.get(base + '/org/inscritos?q=2023001').json()['total'] == 0
    assert c.get(detalhe).json()['pessoa'] == {'id': pid, 'nome': 'Bia'}
    for caminho in ('inscritos', 'participantes', 'inscritos.csv', 'presencas.csv', 'inscricoes.csv', 'credenciados.csv'):
        resposta = c.get(base + '/org/' + caminho)
        assert resposta.status_code == 200
        for valor in ('2023001', 'dona@example.com', '99999', 'matricula', 'email', 'curso', 'telefone'):
            assert valor not in resposta.text


def test_matricula_digitada_nao_da_acesso(feira):
    c, base = feira
    p = TestClient(app)
    assert p.post('/api/auth/visitante', json=dict(nome='Ana', email='ana@example.com')).status_code == 202
    c.put(base + '/org/inscricao', json={'campos': dict(curso=False, instituicao=False)})
    c.post(base + '/org/equipe', json=dict(identificador='123456'))
    assert p.post(base + '/eu/inscricao', json={'dados': {'matricula': '123456'}}).status_code == 200
    assert c.get(base + '/org/inscritos?q=123456').json()['total'] == 1
    assert p.get(base + '/eu').json()['person']['matricula'] is None
    assert p.get(base + '/org/equipe').status_code == 403
    assert not p.get('/api/plataforma').json()['podeCriar']


def test_convite_multiuso_sem_rebaixar_e_revogacao(feira):
    c, base = feira
    outro = criar(c, 'outro')
    org = base + '/org/convites'
    assert c.post(org, json={'papel': 'dono'}).status_code == 422
    r = c.post(org, json={'papel': 'monitor'})
    assert r.status_code == 201
    convite = r.json()
    token = convite.pop('url').removeprefix('http://testserver/painel/convite/')
    assert re.fullmatch('[a-z0-9-]{40,}', token)
    url = '/api/convites/' + token
    aceitar = url + '/aceitar'
    assert c.get(org).json() == [convite]
    assert c.get(outro + '/org/convites').json() == []
    assert c.delete(outro + '/org/convites/' + str(convite['id'])).status_code == 404
    assert c.post('/e/outro' + aceitar).status_code == 404
    with SessionLocal() as db, no_evento(db.scalar(select(Evento).where(Evento.slug == 'feira'))):
        linha = db.get(Convite, convite['id'])
        assert linha.token_hash == hash_token(token) and token not in str(vars(linha))
        assert timedelta(days=6, hours=23) < linha.expira_em - convites._agora() <= timedelta(days=7)
    a, b = TestClient(app), TestClient(app)
    assert a.get(url).json() == dict(evento=dict(nome='Feira feira', slug='feira', cor='#8855ff', logo=''),
                                    papel='monitor', quem='Dora')
    assert a.post(aceitar).status_code == 401
    a.post('/api/auth/visitante', json={'nome': 'Teste', 'email': 'teste@example.com'})
    assert a.post(aceitar).status_code == 403
    entrar(a, matricula='1111')
    entrar(b, matricula='2222')
    for cliente in (a, b):
        assert cliente.post(aceitar).json()['papel'] == 'monitor'
        assert cliente.get(org).status_code == 403
        assert cliente.post(org, json={'papel': 'organizacao'}).status_code == 403
        assert cliente.delete(org + '/' + str(convite['id'])).status_code == 403
    assert c.post(aceitar).json()['papel'] == 'dono'
    equipe = c.post(org, json={'papel': 'organizacao'}).json()['url'].split('/')[-1]
    assert a.post('/api/convites/' + equipe + '/aceitar').json()['papel'] == 'organizacao'
    assert a.post(aceitar).json()['papel'] == 'organizacao'
    assert a.post(org, json={'papel': 'organizacao'}).status_code == 201
    assert c.delete(org + '/' + str(convite['id'])).status_code == 204
    assert b.get(url).status_code == b.post(aceitar).status_code == 404
    assert b.get('/api/eventos/feira').json()['papel'] == 'monitor'
    assert c.delete(base + '/org/equipe/2222').status_code == 200
    assert b.get('/api/eventos/feira').status_code == 403


def test_convite_de_rascunho_expira_e_limita_por_ip(feira, monkeypatch):
    c, _ = feira
    org = criar(c, 'rascunho', publicar=False) + '/org/convites'
    token = c.post(org, json={'papel': 'monitor'}).json()['url'].split('/')[-1]
    url = '/api/convites/' + token
    p = TestClient(app)
    assert p.get(url).status_code == 200
    entrar(p)
    fim = convites._agora() + timedelta(days=7)
    monkeypatch.setattr(convites, '_agora', lambda: fim)
    assert c.get(org).json() == []
    assert p.get(url).status_code == p.post(url + '/aceitar').status_code == 404
    for _ in range(57):
        assert p.get(url).status_code == 404
    assert p.get(url).status_code == 429
    assert p.get(url, headers={'x-forwarded-for': '192.0.2.1'}).status_code == 404


def test_enderecos_reservados(feira):
    c, _ = feira
    for slug in ('novo', 'convite'):
        info = c.get('/api/eventos/endereco?slug=' + slug).json()
        assert not info['livre'] and info['sugestao'] != slug
        dados = dict(slug=slug, nome=slug, inicio=INICIO)
        assert c.post('/api/eventos', json=dict(dados, fim=INICIO)).status_code == 422
        assert c.post('/api/eventos/feira/duplicar', json=dados).status_code == 422
