"""QR aberto pela câmera do celular: o login não faz a leitura vencer, e a organização escolhe como a presença funciona."""
from datetime import timedelta

import pytest

from conftest import entrar
from test_qr_que_muda import _aid, muda  # noqa: F401


@pytest.fixture()
def relogio(monkeypatch):
    """Adianta o relógio do servidor, sem mexer no resto."""
    from app import main, seguranca
    from app.rotas import eu
    real, passou = seguranca.agora, [timedelta(0)]
    for m in (seguranca, main, eu):
        monkeypatch.setattr(m, 'agora', lambda: real() + passou[0])
    return lambda **d: passou.__setitem__(0, timedelta(**d))


def _abrir(c, token):
    r = c.get(f'/q/{token}', follow_redirects=False)
    assert r.status_code == 302
    return r.headers['location'].split('?qr=')[1]


def test_quem_escaneou_tem_a_carencia_para_entrar(muda, relogio):
    from app.seguranca import qr_agora
    aid = _aid(muda)
    qr = qr_agora(aid)
    assert _abrir(muda, qr) == qr
    relogio(minutes=4)
    entrar(muda, 'Ana')
    r = muda.post('/api/presenca', json={'qr': qr})
    assert r.status_code == 200, r.text
    assert r.json()['activity'] == aid


def test_depois_da_carencia_precisa_escanear_de_novo(muda, relogio):
    from app.seguranca import qr_agora
    qr = qr_agora(_aid(muda))
    _abrir(muda, qr)
    relogio(minutes=6)
    entrar(muda, 'Ana')
    r = muda.post('/api/presenca', json={'qr': qr})
    assert (r.status_code, r.json()['detail']) == (409, 'QR Code inválido, escaneie novamente.')


def test_a_carencia_nao_passa_para_outro_aparelho_nem_para_outro_qr(muda, relogio):
    from app.seguranca import qr_agora
    aid = _aid(muda)
    qr, outro = qr_agora(aid), qr_agora(None)
    _abrir(muda, qr)
    relogio(minutes=2)
    entrar(muda, 'Ana')
    assert muda.post('/api/presenca', json={'qr': outro}).status_code == 409
    muda.cookies.delete('etal_qr_aberto')
    assert muda.post('/api/presenca', json={'qr': qr}).status_code == 409


def test_qr_vencido_ou_estranho_avisa_antes_do_login(muda, relogio):
    from app.seguranca import qr_agora
    qr = qr_agora(None)
    assert _abrir(muda, 'inventado') == 'invalido'
    relogio(minutes=2)
    assert _abrir(muda, qr) == 'invalido'


def test_a_organizacao_escolhe_como_a_presenca_funciona(muda):
    from app.seguranca import qr_agora
    aid = _aid(muda)
    entrar(muda, 'Ana')
    cracha = muda.get('/api/eu').json()['qrPresenca']
    assert muda.put('/api/org/configuracoes/presenca', json={'qr': 'fixo'}).status_code == 403
    entrar(muda, 'Org', org=True)
    try:
        assert muda.put('/api/org/configuracoes/presenca', json={'qr': 'fixo', 'passo': 30, 'carencia': 10}).status_code == 200
        t = muda.get('/api/sala/telao', params={'atividade': aid}).json()
        assert t['modo'] == 'fixo' and len(t['qrs']) == 1
        entrar(muda, 'Ana')
        assert muda.post('/api/presenca', json={'qr': t['qrs'][0]['url']}).status_code == 200
        # Salvar os outros ajustes não apaga esta escolha.
        entrar(muda, 'Org', org=True)
        muda.put('/api/org/configuracoes', json={})
        s = muda.get('/api/sala').json()
        assert s['regras'] == {'qr': 'fixo', 'passo': 30, 'carencia': 10} and s['podeMudar']
        assert 'presenca' not in muda.get('/api/org/configuracoes').json()['ajustes']
        # A equipe lê o crachá: o QR da tela deixa de existir.
        muda.put('/api/org/configuracoes/presenca', json={'qr': 'cracha'})
        assert muda.get('/api/sala/telao').json()['qrs'] == []
        r = muda.post('/api/presenca', json={'qr': qr_agora(None)})
        assert r.status_code == 409 and 'crachá' in r.json()['detail']
        r = muda.post('/api/org/presenca-lida', json={'qr': cracha, 'atividade': aid})
        assert r.status_code == 200, r.text
    finally:
        from app.db import SessionLocal
        from app.modelos import Evento
        from app import marca
        with SessionLocal() as db:
            for e in db.query(Evento):
                e.ajustes = {k: v for k, v in e.ajustes.items() if k != 'presenca'}
            db.commit()
        marca.usar_ajustes({})
