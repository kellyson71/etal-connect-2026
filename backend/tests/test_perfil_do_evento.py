"""Perguntas do perfil e campos novos da inscrição."""
import pytest
from pydantic import ValidationError

from app import dominios
from app.dados_inscricao import CamposInscricao, DadosInscricao
from app.perfil import Perfil
from conftest import entrar


@pytest.mark.parametrize('telefone, certo', [
    ('+55 (84) 99999-8888', True), ('+55 (84) 3351-2000', True), ('+55 (20) 99999-8888', False),
    ('+55 (84) 9999-888', False), ('+351 912 345 678', True), ('+1', False), ('84 99999-8888', True)])
def test_telefone_com_ddd(telefone, certo):
    if certo:
        assert DadosInscricao(telefone=telefone).telefone == telefone
    else:
        with pytest.raises(ValidationError):
            DadosInscricao(telefone=telefone)


def test_campos_novos():
    d = DadosInscricao.model_validate({'idade': '17', 'nascimento': '2009-02-10', 'genero': '', 'cidade': 'Pau dos Ferros, RN'})
    assert d.idade == 17 and d.genero is None and d.cidade == 'Pau dos Ferros, RN'
    for ruim in ({'idade': 0}, {'nascimento': '2999-01-01'}, {'nascimento': '10/02/2009'}, {'genero': 'x'}):
        with pytest.raises(ValidationError):
            DadosInscricao.model_validate(ruim)
    novos = {'idade', 'nascimento', 'nacionalidade', 'cidade', 'genero', 'escolaridade'}
    assert not any(v for k, v in CamposInscricao().model_dump().items() if k in novos)


def test_perfil_confere_as_perguntas():
    q = lambda **k: {'id': 'x', 'rotulo': 'Time', 'tipo': 'texto', **k}
    Perfil(perguntas=[q(), {'id': 'areas', 'rotulo': 'Interesses', 'tipo': 'varias', 'opcoes': ['A', 'B']}])
    for ruim in ([q(), q()], [q(id='areas')], [q(tipo='contato')], [q(tipo='escolha', opcoes=['a' * 41])]):
        with pytest.raises(ValidationError):
            Perfil(perguntas=ruim)


@pytest.mark.parametrize('servidores, quem', [
    (['a.auto.dns.br', 'b.auto.dns.br'], 'registro'), (['kai.ns.cloudflare.com'], 'cloudflare'),
    (['ns1.dns-parking.com'], 'hostinger'), (['ns01.domaincontrol.com'], 'godaddy'), (['ns.ifrn.edu.br'], 'outro'), ([], None)])
def test_provedor_pelo_dominio_registrado(monkeypatch, servidores, quem):
    monkeypatch.setattr(dominios, 'consultar', lambda nome, tipo: servidores if nome == 'escola.edu.br' else [])
    assert dominios.provedor('semana.escola.edu.br') == quem


def test_organizacao_cria_pergunta_e_recebe_a_resposta(app_cliente):
    c = app_cliente
    entrar(c, 'Olga Organiza', org=True)
    antes = c.get('/api/org/configuracoes').json()
    assert [q['id'] for q in antes['emUso']['perfil']['perguntas']][0] == 'nadic'
    novo = {'perguntas': [{'id': 'areas', 'rotulo': 'Do que você gosta?', 'tipo': 'varias', 'opcoes': ['Dança', 'Música']},
                          {'id': 'time', 'rotulo': 'Qual é o seu time?', 'tipo': 'escolha', 'opcoes': ['ABC', 'América']}]}
    try:
        assert c.put('/api/org/configuracoes', json={**antes['ajustes'], 'perfil': novo}).status_code == 200
        assert c.get('/api/marca').json()['ajustes']['perfil']['perguntas'][1]['id'] == 'time'
        # o painel anterior salva sem conhecer o perfil e não pode apagar as perguntas
        c.put('/api/org/configuracoes', json=antes['ajustes'])
        assert len(c.get('/api/org/configuracoes').json()['ajustes']['perfil']['perguntas']) == 2
        r = c.put('/api/eu/cartao', json={'areas': ['Dança'], 'respostas': {'time': 'ABC', 'sumiu': 'x'}})
        assert r.status_code == 200 and r.json()['respostas'] == {'time': 'ABC'}
        assert c.put('/api/eu/cartao', json={'respostas': {'time': 'Outro'}}).status_code == 422
        assert c.put('/api/eu/cartao', json={'areas': []}).json()['respostas'] == {'time': 'ABC'}
        assert c.get('/api/eu').json()['card']['respostas'] == {'time': 'ABC'}
        assert c.get('/api/org/perfil').json()['preencheram'] >= 1
        assert 'Qual é o seu time?' in c.get('/api/org/perfil.csv').text
    finally:
        c.put('/api/org/configuracoes', json={**antes['ajustes'], 'perfil': None})
    assert 'perfil' not in c.get('/api/org/configuracoes').json()['ajustes']
