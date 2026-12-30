"""Inscrição direto na agenda do app: um toque inscreve na atividade e no evento."""
import pytest
from fastapi.testclient import TestClient

from app.config import config
from app.main import app
from conftest import entrar
from test_eventos import criar

ORG = '/e/oficinas/api/org'
EU = '/e/oficinas/api/eu/inscricoes/'
SEM_CAMPOS = dict(email=False, matricula=False, curso=False, instituicao=False, telefone=False)


@pytest.fixture
def evento(app_cliente, monkeypatch):
    c = app_cliente
    monkeypatch.setattr(config(), 'organizacao', 'dona')
    entrar(c, 'Dora', matricula='dona')
    criar(c, 'oficinas')
    dia = c.get('/e/oficinas/api/pagina').json()['evento']['inicio']
    ids = []
    for nome in ('Robótica', 'Solda'):
        r = c.post(ORG + '/atividades', json=dict(titulo=nome, tipo='Oficina', data=dia, inicio='08:00', fim='10:00'))
        assert r.status_code < 300, r.text
        ids.append(r.json()['id'])
        assert c.put(f'{ORG}/atividades/{ids[-1]}/inscricao', json={'aberta': True, 'vagas': 1}).status_code == 200
    return c, ids


def pessoa(nome):
    p = TestClient(app)
    entrar(p, nome, matricula=nome.lower())
    return p


def test_evento_novo_usa_a_agenda_e_um_toque_inscreve(evento):
    c, (robotica, solda) = evento
    ficha = c.get(ORG + '/inscricao').json()
    assert ficha['modo'] == 'agenda'
    bia = pessoa('Bia')
    r = bia.put(EU + robotica, json={})
    assert r.status_code == 200 and r.json()['situacao'] == 'confirmada'
    minha = bia.get('/e/oficinas/api/pagina').json()['minhaInscricao']
    assert (minha['situacao'], minha['atividades']) == ('confirmada', [robotica])
    assert bia.put(EU + solda, json={}).json()['conflitos'] == [[robotica, solda]]
    assert c.get(ORG + '/inscritos').json()['total'] == 1
    # Sem vaga na atividade, a pessoa não entra pela metade no evento.
    caio = pessoa('Caio')
    assert caio.put(EU + robotica, json={}).status_code == 409
    assert caio.get('/e/oficinas/api/pagina').json()['minhaInscricao'] is None


def test_dados_e_vagas_do_evento_nao_param_quem_tem_conta(evento):
    c, (robotica, solda) = evento
    camisa = dict(id='camisa', rotulo='Camiseta', tipo='escolha', opcoes=['P', 'M'], obrigatoria=True)
    regra = {'modo': 'agenda', 'campos': {**SEM_CAMPOS, 'telefone': True}, 'perguntas': [camisa], 'vagas': 1, 'aprovacao': True}
    assert c.put(ORG + '/inscricao', json=regra).json()['vagas'] == 1
    assert pessoa('Bia').put(EU + robotica, json={}).json()['situacao'] == 'confirmada'
    caio = pessoa('Caio')
    assert caio.put(EU + solda, json={}).json()['situacao'] == 'confirmada'
    assert caio.get('/e/oficinas/api/pagina').json()['inscricao']['situacao'] == 'aberta'


def test_quem_e_de_fora_ainda_preenche_o_formulario(evento):
    c, _ = evento
    c.put(ORG + '/inscricao', json={'modo': 'agenda', 'campos': {**SEM_CAMPOS, 'telefone': True}})
    c.put(ORG + '/configuracoes', json={'login': {'metodos': {'instituicao': True, 'formulario': True}}})
    fora = TestClient(app)
    assert fora.post('/e/oficinas/api/inscricao/aberta', json={'nome': 'Davi'}).status_code == 422
    dados = {'nome': 'Davi', 'dados': {'telefone': '(84) 99999-1234'}}
    assert fora.post('/e/oficinas/api/inscricao/aberta', json=dados).status_code == 200


def test_atividade_pode_perguntar_algo_a_mais_e_o_prazo_vale(evento):
    c, (robotica, solda) = evento
    pergunta = dict(id='notebook', rotulo='Leva notebook?', tipo='sim_nao', obrigatoria=True)
    c.put(f'{ORG}/atividades/{robotica}/inscricao', json={'perguntas': [pergunta]})
    bia = pessoa('Bia')
    assert bia.put(EU + robotica, json={}).status_code == 422
    assert bia.put(EU + robotica, json={'respostas': {'notebook': True}}).status_code == 200
    c.put(ORG + '/inscricao', json={'modo': 'agenda', 'fecha': '2020-01-01T08:00'})
    assert bia.put(EU + solda, json={}).status_code == 409
    assert bia.delete(EU + robotica).status_code == 200


def test_atividade_sem_inscricao_vai_para_a_agenda(evento):
    c, (robotica, _) = evento
    bia = pessoa('Bia')
    assert bia.post('/e/oficinas/api/eu/agenda/' + robotica).status_code == 409
    c.put(f'{ORG}/atividades/{robotica}/inscricao', json={'aberta': False})
    assert bia.post('/e/oficinas/api/eu/agenda/' + robotica).status_code == 200
