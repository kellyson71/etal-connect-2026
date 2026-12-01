"""Inscrição nas competições pelo app: CTF e competição de programação (dois turnos, uma inscrição por pessoa)."""
from datetime import datetime
from pathlib import Path

import pytest

from conftest import entrar

SEED = str(Path(__file__).resolve().parents[1] / 'seed/programacao-2026.json')
CTF = 'capture-the-flag'
MANHA, TARDE = 'desafio-de-programacao-1', 'desafio-de-programacao-2'


@pytest.fixture()
def cliente(app_cliente, monkeypatch):
    from app import importar

    importar.programacao(SEED)
    monkeypatch.setattr('app.rotas.inscricoes.agora', lambda: datetime(2026, 12, 1, 9, 0))
    return app_cliente


def com_equipes(*ids):
    """A programação de 2026 é individual; as equipes continuam disponíveis para atividades que pedirem."""
    from sqlalchemy.orm.attributes import flag_modified

    from app.db import SessionLocal
    from app.modelos import Atividade

    with SessionLocal() as db:
        for i in ids:
            a = db.get(Atividade, i)
            a.extra['inscricao']['campos'] = ['modalidade', 'equipe', 'integrantes', 'contato']
            flag_modified(a, 'extra')
        db.commit()


def test_links_ficam_fora_da_programacao_publica(cliente):
    s = {x['id']: x for x in cliente.get('/api/programacao').json()['sessions']}
    assert s[MANHA]['inscricao']['grupo'] == 'competicao-de-programacao'
    assert 'links' not in s[MANHA]['inscricao'] and 'depois' not in s[MANHA]['inscricao']


def test_inscricao_no_ctf(cliente):
    entrar(cliente, 'Bia Teste', matricula='2026001')
    assert cliente.put(f'/api/eu/inscricoes/{CTF}', json={'curso': 'ADS', 'turno': 'Noturno'}).status_code == 422  # sem aceite
    assert cliente.put(f'/api/eu/inscricoes/{CTF}', json={'curso': 'Física', 'turno': 'Noturno', 'aceite': True}).status_code == 422
    r = cliente.put(f'/api/eu/inscricoes/{CTF}', json={'curso': 'ADS', 'turno': 'Noturno', 'aceite': True, 'contato': 'ignorado'})
    assert r.status_code == 200
    assert r.json()['data'] == {'curso': 'ADS', 'turno': 'Noturno'}
    eu = cliente.get('/api/eu').json()
    assert CTF in eu['saved']
    assert [i['activity'] for i in cliente.get('/api/eu/inscricoes').json()['inscricoes']] == [CTF]
    assert cliente.delete(f'/api/eu/inscricoes/{CTF}').json()['ok']
    assert cliente.get('/api/eu/inscricoes').json()['inscricoes'] == []
    assert CTF not in cliente.get('/api/eu').json()['saved']


def test_programacao_e_individual(cliente):
    entrar(cliente, 'Rui Teste', matricula='2026030')
    r = cliente.put(f'/api/eu/inscricoes/{MANHA}', json={'modalidade': 'equipe', 'equipe': 'X', 'contato': 'rui@exemplo.com', 'aceite': True,
                                                      'integrantes': [{'nome': 'Sol Teste', 'matricula': '2026031'}]})
    assert r.status_code == 200 and r.json()['data'] == {'contato': 'rui@exemplo.com'}  # equipe é ignorada
    assert r.json()['links'][0]['url'].startswith('https://www.hackerrank.com/')
    entrar(cliente, 'Sol Teste', matricula='2026031')
    assert cliente.get('/api/eu/inscricoes').json()['inscricoes'] == []


def test_programacao_um_turno_e_equipe(cliente):
    com_equipes(MANHA, TARDE)
    entrar(cliente, 'Caio Teste', matricula='2026002')
    equipe = {'modalidade': 'equipe', 'equipe': 'Os Recursivos', 'integrantes': [{'nome': 'Duda Teste', 'matricula': '2026003'}],
              'contato': '84 99999-0000', 'aceite': True}
    assert cliente.put(f'/api/eu/inscricoes/{MANHA}', json={**equipe, 'integrantes': []}).status_code == 422
    r = cliente.put(f'/api/eu/inscricoes/{MANHA}', json=equipe)
    assert r.status_code == 200
    assert r.json()['links'][0]['url'].startswith('https://www.hackerrank.com/')
    # trocar de turno move a inscrição: continua uma só
    assert cliente.put(f'/api/eu/inscricoes/{TARDE}', json=equipe).status_code == 200
    minhas = cliente.get('/api/eu/inscricoes').json()['inscricoes']
    assert [i['activity'] for i in minhas] == [TARDE]
    saved = cliente.get('/api/eu').json()['saved']
    assert TARDE in saved and MANHA not in saved
    # a integrante vê a equipe e não consegue fazer outra inscrição
    entrar(cliente, 'Duda Teste', matricula='2026003')
    dela = cliente.get('/api/eu/inscricoes').json()['inscricoes']
    assert dela[0]['role'] == 'integrante' and dela[0]['by'] == 'Caio Teste' and dela[0]['links']
    sozinha = {'modalidade': 'individual', 'contato': 'duda@exemplo.com', 'aceite': True}
    assert cliente.put(f'/api/eu/inscricoes/{MANHA}', json=sozinha).status_code == 409
    # organização baixa a lista
    entrar(cliente, 'Org', org=True)
    assert cliente.get('/api/org/inscricoes').json() == [{'activity': TARDE, 'inscricoes': 1, 'pessoas': 2}]
    csv = cliente.get(f'/api/org/inscricoes.csv?atividade={TARDE}').text
    assert 'Os Recursivos' in csv and 'Duda Teste (2026003)' in csv


def test_inscricao_fecha_quando_comeca(cliente, monkeypatch):
    monkeypatch.setattr('app.rotas.inscricoes.agora', lambda: datetime(2026, 12, 3, 7, 30))
    entrar(cliente, 'Eva Teste', matricula='2026004')
    r = cliente.put(f'/api/eu/inscricoes/{CTF}', json={'curso': 'ADS', 'turno': 'Noturno', 'aceite': True})
    assert r.status_code == 409


def test_atividade_sem_inscricao(cliente):
    entrar(cliente)
    assert cliente.put('/api/eu/inscricoes/abertura', json={'aceite': True}).status_code == 404


def test_importar_respostas_do_formulario(cliente):
    respostas = ('Carimbo de data/hora,Nome completo,Matrícula,Curso,Turno\n'
                 '30/11/2026 10:00:00,Fábio Teste,2026010,ADS,Noturno\n'
                 '30/11/2026 10:05:00,Gabi Teste,2026011,Informática,Matutino\n'
                 '30/11/2026 10:06:00,,,ADS,Noturno\n')
    entrar(cliente, 'Gabi Teste', matricula='2026011')
    assert cliente.put(f'/api/eu/inscricoes/{CTF}', json={'curso': 'ADS', 'turno': 'Vespertino', 'aceite': True}).status_code == 200
    entrar(cliente, 'Org', org=True)
    r = cliente.post(f'/api/org/inscricoes/{CTF}/importar', content=respostas.encode(), headers={'Content-Type': 'text/csv'})
    assert r.json() == {'pessoas': 1, 'inscricoes': 1}  # Gabi já tinha se inscrito no app: fica como está
    assert cliente.post(f'/api/org/inscricoes/{CTF}/importar', content=respostas.encode()).json() == {'pessoas': 0, 'inscricoes': 0}
    csv = cliente.get(f'/api/org/inscricoes.csv?atividade={CTF}').text
    assert 'Fábio Teste;2026010;;ADS;Noturno' in csv and 'formulário' in csv
    # no primeiro login, Fábio acha a inscrição
    entrar(cliente, 'Fábio Teste', matricula='2026010')
    minhas = cliente.get('/api/eu/inscricoes').json()['inscricoes']
    assert minhas[0]['activity'] == CTF and minhas[0]['data']['curso'] == 'ADS'
    assert CTF in cliente.get('/api/eu').json()['saved']


def test_vagas_contam_integrantes(cliente):
    from sqlalchemy.orm.attributes import flag_modified

    from app.db import SessionLocal
    from app.modelos import Atividade

    com_equipes(MANHA)
    with SessionLocal() as db:
        a = db.get(Atividade, MANHA)
        a.extra['inscricao']['vagas'] = 3
        flag_modified(a, 'extra')
        db.commit()
    trio = {'modalidade': 'equipe', 'equipe': 'Trio', 'contato': '84 90000-0000', 'aceite': True,
            'integrantes': [{'nome': 'Ivo Teste', 'matricula': '2026021'}, {'nome': 'Jade Teste', 'matricula': '2026022'}]}
    entrar(cliente, 'Hugo Teste', matricula='2026020')
    assert cliente.put(f'/api/eu/inscricoes/{MANHA}', json=trio).status_code == 200
    s = {x['id']: x for x in cliente.get('/api/programacao').json()['sessions']}
    assert s[MANHA]['inscricao']['ocupadas'] == 3 and s[MANHA]['inscricao']['vagas'] == 3
    assert cliente.put(f'/api/eu/inscricoes/{MANHA}', json=trio).status_code == 200  # editar a própria não conta duas vezes
    entrar(cliente, 'Lia Teste', matricula='2026023')
    r = cliente.put(f'/api/eu/inscricoes/{MANHA}', json={'modalidade': 'individual', 'contato': 'lia@exemplo.com', 'aceite': True})
    assert r.status_code == 409 and 'esgotadas' in r.json()['detail']
    assert cliente.put(f'/api/eu/inscricoes/{TARDE}', json={'modalidade': 'individual', 'contato': 'lia@exemplo.com', 'aceite': True}).status_code == 200
