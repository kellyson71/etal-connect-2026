import pytest

from app import marca
from conftest import entrar

URL = '/api/org/configuracoes'
ARTE = '/api/marca/logo/' + 'a' * 32
ETIQUETA = {'opcao': 'Robótica', 'texto': 'Equipe', 'cor': '#F0ab02', 'logo': ARTE}
PERGUNTA = {'id': 'grupo', 'tipo': 'varias', 'rotulo': 'Grupo', 'opcoes': ['Robótica', 'Artes']}


@pytest.fixture
def org(app_cliente):
    entrar(app_cliente, 'Org', org=True)
    yield app_cliente
    marca.usar_ajustes({})


def test_arte_e_etiquetas_publicas_e_painel_anterior(org):
    perfil = {'perguntas': [PERGUNTA | {'etiquetas': [ETIQUETA]}]}
    r = org.put(URL, json={'cracha': {'arte': ARTE}, 'perfil': perfil})
    assert r.json()['emUso']['cracha']['arte'] == ARTE
    org.put(URL, json={'modulos': {'mapa': False}})
    m = org.get('/api/marca').json()['ajustes']
    assert m['cracha']['arte'] == ARTE
    assert m['perfil']['perguntas'][0]['etiquetas'] == [ETIQUETA]
    assert 'cracha' not in org.put(URL, json={'cracha': None}).json()['ajustes']
    entrar(org, 'Lia')
    assert org.put('/api/eu/cartao', json={'respostas': {'grupo': ['Robótica']}}).status_code == 200
    entrar(org, 'Org', org=True)
    assert org.get('/api/org/perfil').json()['preencheram'] == 1


@pytest.mark.parametrize('valor', ['https://outro.com/a.png', ARTE + '/a', 'data:image/png;base64,AAAA'])
def test_so_imagens_enviadas(org, valor):
    assert org.put(URL, json={'cracha': {'arte': valor}}).status_code == 422


@pytest.mark.parametrize('lista', [[ETIQUETA, ETIQUETA], [ETIQUETA | {'opcao': 'Outro'}],
                                   [ETIQUETA | {'cor': 'red'}], [ETIQUETA | {'logo': 'javascript:x'}],
                                   [ETIQUETA | {'texto': ' '}], [ETIQUETA | {'texto': 'x' * 25}]])
def test_etiqueta_invalida(org, lista):
    assert org.put(URL, json={'perfil': {'perguntas': [PERGUNTA | {'etiquetas': lista}]}}).status_code == 422


def test_salvar_com_ponto_no_mapa(org):
    lugar = {'lat': -6.14, 'lon': -38.2}
    org.patch('/api/eventos/etal', json={'lugar': lugar})
    ajustes = org.get(URL).json()['ajustes']
    assert org.put(URL, json=ajustes | {'cracha': {'arte': ARTE}}).status_code == 200
    assert org.get('/api/eventos/etal').json()['lugar'] == lugar
