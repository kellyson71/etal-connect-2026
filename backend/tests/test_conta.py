"""Perfil da conta e posições do crachá."""
import base64
import io

import pytest
from PIL import Image

from app import marca
from conftest import entrar

CONTA = '/api/plataforma/conta'
ARTE = '/api/marca/logo/' + 'b' * 32


def imagem():
    b = io.BytesIO()
    Image.new('RGB', (40, 40), '#205080').save(b, 'PNG')
    return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()


def test_perfil_da_conta_com_foto(app_cliente):
    c = app_cliente
    assert c.get(CONTA).status_code == 401
    entrar(c, 'Lia Souza', matricula='lia')
    dados = dict(nome='Lia S.', curso='Informática', instituicao='IFRN', cidade='Pau dos Ferros')
    r = c.put(CONTA, json=dados | {'foto': imagem()})
    assert r.status_code == 200, r.text
    foto = r.json()['foto']
    assert c.get(foto).headers['content-type'] == 'image/jpeg'
    assert c.put(CONTA, json=dados).json()['foto'] == foto
    pessoa = c.get('/api/plataforma').json()['pessoa']
    assert (pessoa['nome'], pessoa['curso'], pessoa['foto']) == ('Lia S.', 'Informática', foto)
    assert c.put(CONTA, json=dados | {'cor': '#A3155F'}).json()['cor'] == '#a3155f'
    assert c.put(CONTA, json=dados).json()['cor'] == '#a3155f'
    assert c.put(CONTA, json=dados | {'cor': 'azul'}).status_code == 422
    assert c.put(CONTA, json=dados | {'foto': ''}).json()['foto'] is None
    assert c.get(foto).status_code == 404


@pytest.fixture
def org(app_cliente):
    entrar(app_cliente, 'Org', org=True)
    yield app_cliente
    marca.usar_ajustes({})


def test_modelo_e_posicoes(org):
    url = '/api/org/configuracoes'
    pos = {'foto': {'x': 512, 'y': 400, 'l': 300, 'forma': 'quadrada'},
           'nome': {'x': 512, 'y': 700, 'l': 800, 'a': 130, 'cor': '#ffffff', 'lado': 'esquerda'}}
    r = org.put(url, json={'cracha': {'modelo': 'proprio', 'arte': ARTE, 'posicoes': pos,
                                      'minha': {'arte': ARTE, 'posicoes': pos}}})
    assert r.status_code == 200, r.text
    assert org.get('/api/marca').json()['ajustes']['cracha']['posicoes'] == pos
    for ruim in ({'modelo': 'outro'}, {'posicoes': {'qr': {'x': 2000, 'y': 1, 'l': 100}}},
                 {'posicoes': {'nome': pos['nome'] | {'cor': 'url(x)'}}}):
        assert org.put(url, json={'cracha': ruim}).status_code == 422
