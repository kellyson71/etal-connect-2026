"""Inscrições simultâneas, fila, respostas e reservas de atividades."""
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

import pytest
from fastapi.testclient import TestClient

from app.config import config
from app.main import app
from conftest import entrar
from test_eventos import atividade, criar


@pytest.fixture()
def feira(app_cliente, monkeypatch):
    monkeypatch.setattr(config(), 'organizacao', 'dona')
    entrar(app_cliente, matricula='dona')
    return app_cliente, criar(app_cliente, 'feira')


def test_ultima_vaga_sem_corrida(feira):
    c, base = feira
    assert c.put(base + '/org/inscricao', json={'vagas': 1}).status_code == 200
    largada = Barrier(6)

    def disputar(n):
        pessoa = TestClient(app)
        entrar(pessoa, matricula=f'convidado-{n}')
        largada.wait(timeout=15)
        return pessoa.post(base + '/eu/inscricao', json={}).status_code

    with ThreadPoolExecutor(max_workers=6) as fila:
        assert sorted(fila.map(disputar, range(6))) == [200, 409, 409, 409, 409, 409]
    assert c.get(base + '/org/inscritos').json()['total'] == 1


def test_atividade_sem_corrida(feira):
    c, base = feira
    aid = atividade(c, base)
    assert c.put(base + f'/org/atividades/{aid}/inscricao', json={'vagas': 1}).status_code == 200
    largada = Barrier(2)

    def disputar(n):
        pessoa = TestClient(app)
        entrar(pessoa, matricula=f'convidado-{n}')
        largada.wait(timeout=15)
        if n:
            return pessoa.put(base + f'/eu/inscricoes/{aid}', json={}).status_code
        return pessoa.post(base + '/eu/inscricao', json={'atividades': [aid]}).status_code

    with ThreadPoolExecutor(max_workers=2) as fila:
        assert sorted(fila.map(disputar, range(2))) == [200, 409]
    assert c.get(base + '/pagina').json()['atividades'][0]['taken'] == 1


def test_ordem_da_espera_e_aprovacao_manual(feira):
    c, base = feira
    c.put(base + '/org/inscricao', json={'vagas': 1, 'espera': True})
    clientes = [TestClient(app) for _ in range(3)]
    ids = [entrar(p, nome=f'Aluna {i}', matricula=f'aluna-{i}').json()['id'] for i, p in enumerate(clientes)]
    for i in (0, 2, 1):
        r = clientes[i].post(base + '/eu/inscricao', json={})
        assert r.json()['situacao'] == ('espera' if i else 'confirmada')
    assert c.patch(base + f'/org/inscritos/{ids[1]}', json={'situacao': 'confirmada'}).status_code == 409
    assert clientes[0].delete(base + '/eu/inscricao').json()['situacao'] == 'cancelada'
    assert clientes[2].get(base + '/pagina').json()['minhaInscricao']['situacao'] == 'confirmada'
    assert c.get(base + '/org/inscritos?situacao=espera').json()['itens'][0]['pessoa']['id'] == ids[1]
    assert c.patch(base + f'/org/inscritos/{ids[2]}', json={'situacao': 'cancelada'}).status_code == 200
    assert clientes[1].get(base + '/pagina').json()['minhaInscricao']['situacao'] == 'confirmada'
    assert c.put(base + '/org/inscricao', json={'aprovacao': True}).status_code == 200
    assert clientes[0].post(base + '/eu/inscricao', json={}).json()['situacao'] == 'espera'
    clientes[1].delete(base + '/eu/inscricao')
    assert clientes[0].get(base + '/pagina').json()['minhaInscricao']['situacao'] == 'espera'
    assert c.patch(base + f'/org/inscritos/{ids[0]}', json={'situacao': 'confirmada'}).status_code == 200


def test_prazos_grupo_conflito_e_transacao(feira):
    c, base = feira
    a, b = atividade(c, base), atividade(c, base, 'Curso')
    p = TestClient(app)
    entrar(p, matricula='ouvinte')
    url = base + '/eu/inscricao'
    for corpo in ({'modo': 'livre'}, {'modo': 'externa', 'link': 'https://exemplo.com'},
                  {'abre': '2099-01-02T09:00'}, {'fecha': '2000-01-01T15:00Z'}):
        assert c.put(base + '/org/inscricao', json=corpo).status_code == 200
        assert p.post(url, json={}).status_code == 409
    for corpo in ({'modo': 'externa', 'link': 'javascript:alert(1)'}, {'vagas': 0},
                  {'abre': '2032-01-02', 'fecha': '2032-01-01'}):
        assert c.put(base + '/org/inscricao', json=corpo).status_code == 422
    assert c.put(base + '/org/inscricao', json={}).status_code == 200
    assert p.post(url, json={'atividades': [a, 'game-maker']}).status_code == 404
    assert p.get(base + '/eu').json()['saved'] == []
    for aid in (a, b):
        assert c.put(base + f'/org/atividades/{aid}/inscricao', json={'grupo': 'turno'}).status_code == 200
    assert p.post(url, json={'atividades': [a, b]}).status_code == 422
    assert p.get(base + '/pagina').json()['minhaInscricao'] is None
    assert c.put(base + f'/org/atividades/{b}/inscricao', json={'grupo': '', 'aberta': False}).status_code == 200
    assert p.post(url, json={'atividades': [a, b]}).status_code == 409
    assert c.put(base + f'/org/atividades/{b}/inscricao', json={'aberta': True}).status_code == 200
    r = p.post(url, json={'atividades': [a, b]})
    assert set(r.json()['conflitos'][0]) == {a, b}
    assert c.get(base + '/org/inscritos', params={'atividade': b, 'q': 'ouvinte'}).json()['total'] == 1
    p.delete(url)
    assert p.get(base + '/eu').json()['saved'] == []


def test_formulario_tipos_e_csv(feira):
    c, base = feira
    perguntas = [dict(id=tipo, tipo=tipo, rotulo=tipo, obrigatoria=True,
                      opcoes=['Um', 'Dois'] if tipo in ('escolha', 'varias') else [])
                 for tipo in ('texto', 'longo', 'escolha', 'varias', 'sim_nao', 'numero', 'telefone')]
    for invalidas in ([dict(perguntas[0], id='curso')], [dict(perguntas[0], rotulo='Matrícula')],
                      [perguntas[0]] * 2, [dict(perguntas[2], opcoes=['Um', 'Um'])]):
        assert c.put(base + '/org/inscricao', json={'perguntas': invalidas}).status_code == 422
    assert c.put(base + '/org/inscricao', json={'perguntas': perguntas}).status_code == 200
    p = TestClient(app)
    entrar(p, nome='=1+1', matricula='@planilha')
    certos = dict(texto='+10', longo='-20', escolha='Um', varias=['Dois'], sim_nao=False, numero=0, telefone='+55 84 99999-0000')
    for k, v in dict(texto='   ', longo={}, escolha='Três', varias=['Um', 'Um'], sim_nao=0,
                     numero=True, telefone='abc', fora='x').items():
        assert p.post(base + '/eu/inscricao', json={'respostas': {**certos, k: v}}).status_code == 422
    assert p.post(base + '/eu/inscricao', json={'respostas': certos}).json()['respostas'] == certos
    csv = c.get(base + '/org/inscritos.csv').text
    for valor in ('=1+1', '@planilha', '+10', '-20', '+55'):
        assert "'" + valor in csv


def test_perguntas_junto_aos_campos_da_competicao(app_cliente):
    from app.db import SessionLocal
    from app.modelos import Atividade
    from datetime import date
    with SessionLocal() as db:
        a = db.get(Atividade, 'game-maker')
        a.data = date(2035, 1, 1)
        a.extra = {'inscricao': {'campos': ['curso'], 'cursos': ['ADS'], 'links': [{'url': 'privado'}]}}
        db.commit()
    entrar(app_cliente, org=True)
    pergunta = {'id': 'idade', 'rotulo': 'Idade', 'tipo': 'numero', 'obrigatoria': True}
    r = app_cliente.put('/api/org/atividades/game-maker/inscricao', json={'perguntas': [pergunta]})
    assert r.status_code == 200
    assert 'privado' not in app_cliente.get('/api/pagina').text
    dados = {'aceite': True, 'curso': 'ADS'}
    assert app_cliente.put('/api/eu/inscricoes/game-maker', json=dados).status_code == 422
    dados['respostas'] = {'idade': 19}
    r = app_cliente.put('/api/eu/inscricoes/game-maker', json=dados)
    assert r.json()['data'] == {'curso': 'ADS', 'respostas': {'idade': 19}}
    assert r.json()['links'] == [{'url': 'privado'}]


def test_recepcao_acha_quem_so_entrou_e_protege_as_respostas(feira):
    c, base = feira
    p, m = TestClient(app), TestClient(app)
    pid = entrar(p, nome='Lia Visitante', matricula='lia-1').json()['id']
    entrar(m, nome='Caio Monitor', matricula='caio-1')
    assert p.get(base + '/eu').status_code == 200  # abriu o app do evento sem se inscrever
    assert c.get(base + '/org/inscritos').json()['total'] == 0
    assert m.get(base + '/org/inscritos?q=lia').status_code == 403
    assert c.post(base + '/org/equipe', json={'identificador': 'caio-1', 'papel': 'monitor'}).status_code == 200
    assert m.get(base + '/org/inscritos?todos=1').status_code == 403
    slug = base.split('/')[2]
    assert m.get(f'/api/eventos/{slug}').json()['papel'] == 'monitor'
    assert m.patch(f'/api/eventos/{slug}', json={'nome': 'Outro nome'}).status_code == 403
    item = m.get(base + '/org/inscritos?todos=1&q=lia').json()['itens'][0]
    assert item['pessoa']['nome'] == 'Lia Visitante' and item['pessoa']['email'] is None and item['respostas'] == {}
    assert m.post(base + f'/org/credenciar/{pid}').status_code == 200
    assert [x['pessoa']['id'] for x in c.get(base + '/org/inscritos?todos=1&situacao=credenciada').json()['itens']] == [pid]
    assert [x['papel'] for x in c.get(base + '/org/equipe').json()['membros']] == ['dono', 'monitor']
    p.post(base + '/eu/inscricao', json={})
    assert [x['n'] for x in c.get(base + '/org/inscritos/por-dia').json()] == [1]
