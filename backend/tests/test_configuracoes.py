"""Configurações do evento no painel: a organização troca nome, logo, cor, formas de entrar e módulos, e vale na hora
para a API e para o app (que lê /api/marca ao abrir)."""
import base64
import io

import pytest

from conftest import entrar


@pytest.fixture(autouse=True)
def limpa_ajustes():
    from app import marca
    yield
    marca.usar_ajustes({})


def _png(cor=(92, 54, 189)):
    from PIL import Image
    b = io.BytesIO()
    Image.new('RGB', (40, 40), cor).save(b, 'PNG')
    return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()


def test_so_a_organizacao_mexe(app_cliente):
    entrar(app_cliente, 'Bia')
    assert app_cliente.get('/api/org/configuracoes').status_code == 403
    assert app_cliente.put('/api/org/configuracoes', json={}).status_code == 403


def test_salvar_vale_na_hora_para_a_api_e_para_o_app(app_cliente):
    from app import marca
    entrar(app_cliente, 'Org', org=True)
    r = app_cliente.put('/api/org/configuracoes', json={
        'app': {'nome': 'Evento  Teste', 'curto': 'Teste', 'palavra': 'teste', 'complemento': '', 'cor': '#5c36bd'},
        'login': {'metodos': {'instituicao': False, 'google': True}},
        'modulos': {'mapa': False, 'campeonatos': False}})
    assert r.status_code == 200, r.text
    j = r.json()
    assert j['emUso']['app']['nome'] == 'Evento Teste' and j['emUso']['app']['cor'] == '#5c36bd'
    assert j['emUso']['login']['metodos']['instituicao'] is False
    assert j['emUso']['modulos']['mapa'] is False and j['emUso']['modulos']['publicacoes'] is True
    assert j['arquivo']['app']['nome'] == 'ETAL Connect'
    # a API passa a usar na hora
    assert marca.app() == 'Evento Teste' and marca.metodos()['instituicao'] is False
    assert app_cliente.post('/api/auth/suap/senha', json={'matricula': '2023', 'senha': 'x'}).status_code == 403
    # o app lê os ajustes sem precisar entrar
    app_cliente.post('/api/auth/sair')
    pub = app_cliente.get('/api/marca').json()
    assert pub['ajustes']['app']['cor'] == '#5c36bd' and pub['atualizadoEm']


def test_salvar_vazio_volta_ao_arquivo(app_cliente):
    from app import marca
    entrar(app_cliente, 'Org', org=True)
    app_cliente.put('/api/org/configuracoes', json={'app': {'nome': 'Outro'}})
    assert marca.app() == 'Outro'
    app_cliente.put('/api/org/configuracoes', json={})
    assert marca.app() == 'ETAL Connect'


@pytest.mark.parametrize('corpo', [
    {'app': {'cor': 'roxo'}},
    {'app': {'cor2': 'roxo'}},
    {'app': {'icone': 'javascript:alert(1)'}},
    {'app': {'icone': 'http://sem-https.exemplo/logo.png'}},
    {'login': {'metodos': {'senha': True}}},
    {'grupo': {'sigla': 'X'}},
])
def test_campos_fora_da_lista_ou_invalidos_sao_recusados(app_cliente, corpo):
    entrar(app_cliente, 'Org', org=True)
    assert app_cliente.put('/api/org/configuracoes', json=corpo).status_code == 422


def test_logo_enviada_vira_png_e_abre_sem_entrar(app_cliente):
    entrar(app_cliente, 'Org', org=True)
    r = app_cliente.post('/api/org/configuracoes/logo', json={'dados': _png()})
    assert r.status_code == 200, r.text
    url = r.json()['url']
    assert url.startswith('/api/marca/logo/')
    assert app_cliente.put('/api/org/configuracoes', json={'app': {'icone': url}}).status_code == 200
    app_cliente.post('/api/auth/sair')
    img = app_cliente.get(url)
    assert img.status_code == 200 and img.headers['content-type'] == 'image/png' and img.content[:4] == b'\x89PNG'


def test_logo_que_nao_e_imagem_e_recusada(app_cliente):
    entrar(app_cliente, 'Org', org=True)
    falso = 'data:image/png;base64,' + base64.b64encode(b'<svg onload=alert(1)>').decode()
    assert app_cliente.post('/api/org/configuracoes/logo', json={'dados': falso}).status_code == 400


def test_ajustes_salvos_voltam_quando_a_api_sobe_de_novo(app_cliente):
    from app import marca
    from app.db import SessionLocal
    from app.rotas.configuracoes import carregar
    entrar(app_cliente, 'Org', org=True)
    app_cliente.put('/api/org/configuracoes', json={'app': {'nome': 'Guardado'}})
    marca.usar_ajustes({})
    with SessionLocal() as db:
        carregar(db)
    assert marca.app() == 'Guardado'


def test_foto_do_evento_vira_jpg_e_abre_sem_login(app_cliente):
    import base64
    import io

    from PIL import Image
    entrar(app_cliente, 'Org', org=True)
    b = io.BytesIO()
    Image.new('RGBA', (2400, 1200), (10, 90, 200, 0)).save(b, 'PNG')
    r = app_cliente.post('/api/org/configuracoes/imagem', json={'dados': 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()})
    assert r.status_code == 200, r.text
    foto = app_cliente.get(r.json()['url'])
    assert foto.headers['content-type'] == 'image/jpeg'
    assert Image.open(io.BytesIO(foto.content)).size == (1600, 800)
    assert app_cliente.post('/api/org/configuracoes/imagem', json={'dados': 'data:text/plain;base64,YQ=='}).status_code == 400


def test_cor_secundaria_escolhida_ou_igual_a_principal(app_cliente):
    entrar(app_cliente, 'Org', org=True)
    for cor2 in ('#8a3b12', ''):
        r = app_cliente.put('/api/org/configuracoes', json={'app': {'cor': '#444a5a', 'cor2': cor2}})
        assert r.status_code == 200, r.text
        assert r.json()['emUso']['app']['cor2'] == cor2
        assert app_cliente.get('/api/marca').json()['ajustes']['app']['cor2'] == cor2
