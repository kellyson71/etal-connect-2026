"""QR que muda na tela: vale só na janela de agora, e a foto enviada a quem está fora chega vencida."""
from datetime import datetime, timedelta

import pytest

from conftest import entrar


@pytest.fixture()
def muda(app_cliente, monkeypatch):
    from app.config import config
    monkeypatch.setattr(config(), 'qr_modo', 'muda')
    monkeypatch.setattr(config(), 'qr_passo', 15)
    return app_cliente


def _aid(c):
    entrar(c, 'Org', org=True)
    itens = c.get('/api/org/qrs/lista').json()
    return next(i['id'] for i in itens if i['id'])


def test_telao_entrega_qrs_dos_proximos_minutos(muda):
    aid = _aid(muda)
    r = muda.get('/api/org/telao', params={'atividade': aid})
    assert r.status_code == 200
    j = r.json()
    assert j['activity'] == aid and j['passo'] == 15 and j['modo'] == 'muda'
    assert len(j['qrs']) == 10 * 60 // 15 + 1
    assert all('/q/' in q['url'] for q in j['qrs'])
    assert [q['janela'] for q in j['qrs']] == list(range(j['qrs'][0]['janela'], j['qrs'][0]['janela'] + len(j['qrs'])))


def test_telao_so_para_a_organizacao(muda):
    entrar(muda, 'Ana')
    assert muda.get('/api/org/telao').status_code == 403


def test_qr_da_janela_de_agora_registra_presenca(muda):
    from app.seguranca import agora, janela_qr, token_qr
    aid = _aid(muda)
    entrar(muda, 'Ana')
    r = muda.post('/api/presenca', json={'qr': token_qr(aid, janela_qr(agora()))})
    assert r.status_code == 200, r.text
    assert r.json()['activity'] == aid


def test_foto_do_qr_chega_vencida(muda):
    from app.seguranca import agora, janela_qr, token_qr
    aid = _aid(muda)
    entrar(muda, 'Ana')
    velho = token_qr(aid, janela_qr(agora() - timedelta(minutes=2)))
    r = muda.post('/api/presenca', json={'qr': velho})
    assert r.status_code == 409
    assert r.json()['detail'] == 'QR Code inválido, escaneie novamente.'


def test_qr_fixo_nao_vale_quando_o_qr_muda(muda):
    from app.seguranca import token_qr
    aid = _aid(muda)
    entrar(muda, 'Ana')
    r = muda.post('/api/presenca', json={'qr': token_qr(aid)})
    assert r.status_code == 409


def test_qr_fixo_continua_valendo_no_modo_fixo(app_cliente, monkeypatch):
    from app.config import config
    from app.seguranca import token_qr
    monkeypatch.setattr(config(), 'qr_modo', 'fixo')
    aid = _aid(app_cliente)
    entrar(app_cliente, 'Ana')
    assert app_cliente.post('/api/presenca', json={'qr': token_qr(aid)}).status_code == 200


def test_janela_vizinha_tem_folga_de_relogio(muda):
    from app.seguranca import agora, janela_qr, token_qr
    aid = _aid(muda)
    entrar(muda, 'Ana')
    r = muda.post('/api/presenca', json={'qr': token_qr(aid, janela_qr(agora()) - 1)})
    assert r.status_code == 200


def test_sem_internet_conta_e_vai_para_revisar_quando_o_evento_escolhe(muda, monkeypatch):
    from types import SimpleNamespace

    from app.confianca import classificar
    from app.config import config
    monkeypatch.setattr(config(), 'sem_internet', 'revisar')
    a = SimpleNamespace(id='x', data=datetime(2027, 12, 3).date(), inicio='09:00', fim='10:00', tipo='palestra', sala='A1', curto='X')
    pr = SimpleNamespace(em=datetime(2027, 12, 3, 9, 5), saida_em=None, via='qr-adiado')
    saida, _ = classificar([(pr, a)])
    assert saida['x']['classe'] == 'revisar'
    assert any(s['tipo'] == 'sem-internet' for s in saida['x']['sinais'])


def test_sem_internet_recusada_quando_a_instituicao_escolhe(muda, monkeypatch):
    from app.config import config
    from app.seguranca import agora, janela_qr, token_qr
    monkeypatch.setattr(config(), 'sem_internet', 'recusar')
    aid = _aid(muda)
    entrar(muda, 'Ana')
    t = agora()
    r = muda.post('/api/presenca', json={'qr': token_qr(aid, janela_qr(t)), 'lidoEm': t.isoformat()})
    assert r.status_code == 409


def test_pagina_de_imprimir_avisa_que_o_qr_muda(muda):
    _aid(muda)
    r = muda.get('/api/org/qrs')
    assert 'QR impresso não registra presença' in r.text
