"""Presença configurável por evento: leitura sem internet que conta direto, QR do crachá lido pelo monitor e a tela do
QR da sala aberta também para professores."""
from datetime import datetime, timedelta
from types import SimpleNamespace

import pytest

from conftest import entrar


def _atividade():
    return SimpleNamespace(id='x', data=datetime(2027, 12, 3).date(), inicio='09:00', fim='10:00', tipo='palestra',
                           sala='A1', curto='X')


@pytest.mark.parametrize('via,revisa', [('qr-adiado', False), ('qr-tarde', True), ('qr', False)])
def test_sem_internet_conta_direto_e_so_revisa_quando_chega_muito_tarde(app_cliente, monkeypatch, via, revisa):
    from app.confianca import classificar
    from app.config import config
    monkeypatch.setattr(config(), 'qr_modo', 'muda')
    monkeypatch.setattr(config(), 'sem_internet', 'contar')
    pr = SimpleNamespace(em=datetime(2027, 12, 3, 9, 5), saida_em=None, via=via)
    saida, _ = classificar([(pr, _atividade())])
    assert any(s['tipo'] == 'sem-internet' for s in saida['x']['sinais']) is revisa


def _uma_atividade():
    from app.db import SessionLocal
    from app.modelos import Atividade
    with SessionLocal() as db:
        a = db.query(Atividade).filter(Atividade.id != 'credenciamento').first()
        return a.id, datetime.combine(a.data, datetime.strptime(a.inicio, '%H:%M').time())


def test_leitura_que_chega_muito_depois_fica_marcada(app_cliente, monkeypatch):
    from app.config import config
    from app.db import SessionLocal
    from app.modelos import Presenca
    from app.seguranca import token_qr
    monkeypatch.setattr(config(), 'qr_modo', 'fixo')
    monkeypatch.setattr(config(), 'atraso_revisar_min', 60)
    aid, ini = _uma_atividade()
    monkeypatch.setattr('app.rotas.eu.agora', lambda: ini + timedelta(hours=3))
    entrar(app_cliente, 'Bia')
    r = app_cliente.post('/api/presenca', json={'qr': token_qr(aid), 'lidoEm': (ini + timedelta(minutes=5)).isoformat()})
    assert r.status_code == 200, r.text
    with SessionLocal() as db:
        assert db.query(Presenca).one().via == 'qr-tarde'


def test_monitor_le_o_qr_do_cracha(app_cliente):
    aid, _ = _uma_atividade()
    entrar(app_cliente, 'Bia')
    eu = app_cliente.get('/api/eu').json()
    assert eu['qrPresenca']
    link = f'https://app.exemplo/?perfil={eu["person"]["id"]}&c={eu["qrPresenca"]}'
    entrar(app_cliente, 'Monitor', org=True)
    r = app_cliente.post('/api/org/presenca-lida', json={'qr': link, 'atividade': aid})
    assert r.status_code == 200, r.text
    assert r.json()['nome'].startswith('Bia') and r.json()['nova'] is True
    from app.db import SessionLocal
    from app.modelos import Presenca
    with SessionLocal() as db:
        assert db.query(Presenca).one().via == 'monitor'
    # ler de novo não duplica
    assert app_cliente.post('/api/org/presenca-lida', json={'qr': link, 'atividade': aid}).json()['nova'] is False


def test_qr_de_cracha_falso_nao_vale(app_cliente):
    entrar(app_cliente, 'Monitor', org=True)
    r = app_cliente.post('/api/org/presenca-lida', json={'qr': 'https://app.exemplo/?perfil=1&c=inventado'})
    assert r.status_code == 400


def test_participante_nao_registra_presenca_de_outro(app_cliente):
    entrar(app_cliente, 'Bia')
    eu = app_cliente.get('/api/eu').json()
    entrar(app_cliente, 'Caio')
    assert app_cliente.post('/api/org/presenca-lida', json={'qr': eu['qrPresenca']}).status_code == 403


def test_evento_pode_desligar_a_leitura_pelo_monitor(app_cliente, monkeypatch):
    from app.config import config
    monkeypatch.setattr(config(), 'monitor_le', False)
    entrar(app_cliente, 'Bia')
    assert app_cliente.get('/api/eu').json()['qrPresenca'] is None
    entrar(app_cliente, 'Monitor', org=True)
    assert app_cliente.post('/api/org/presenca-lida', json={'qr': 'x' * 20}).status_code == 409


def test_professor_abre_a_tela_do_qr_da_sala(app_cliente):
    r = app_cliente.post('/api/auth/dev', json={'nome': 'Prof', 'professor': True})
    assert r.status_code == 200
    itens = app_cliente.get('/api/sala/atividades')
    assert itens.status_code == 200 and itens.json()[0]['id'] is None
    assert all('token' not in i for i in itens.json())
    aid = next(i['id'] for i in itens.json() if i['id'])
    assert app_cliente.get('/api/sala/telao', params={'atividade': aid}).json()['activity'] == aid
    # o professor não ganha o painel da organização
    assert app_cliente.get('/api/org/telao').status_code == 403


def test_participante_nao_abre_a_tela_do_qr_da_sala(app_cliente):
    entrar(app_cliente, 'Bia')
    assert app_cliente.get('/api/sala/telao').status_code == 403


def test_servidor_pelo_dominio_abre_a_tela_do_qr(app_cliente):
    from app.db import SessionLocal
    from app.modelos import Pessoa
    entrar(app_cliente, 'Prof sem SUAP')
    with SessionLocal() as db:
        p = db.query(Pessoa).filter(Pessoa.nome.like('Prof sem SUAP%')).one()
        p.vinculo = 'servidor'
        db.commit()
    assert app_cliente.get('/api/sala/atividades').status_code == 200
