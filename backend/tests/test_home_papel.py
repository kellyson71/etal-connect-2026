"""Resumo, impressão seletiva e conferência de assinaturas."""
from fastapi.testclient import TestClient

from app.main import app
from conftest import entrar
from test_eventos import INICIO, atividade, criar
from test_pagina import feira


def test_folhas_selecionadas(feira):
    c, base = feira
    org = base + '/org'
    from test_configuracoes import _png

    logo = c.post(org + '/configuracoes/logo', json={'dados': _png()}).json()['url']
    c.put(org + '/configuracoes', json={'app': {'icone': logo}})
    dados = dict(titulo='Oficina <A>', tipo='Oficina', data=INICIO, inicio='09:00', fim='10:00',
                 palestrante='Lia <b>', sala='A & B', vagas=42)
    aid = c.post(org + '/atividades', json=dados).json()['id']
    outro = atividade(c, base, 'Outro horário')
    url = org + '/listas-papel'
    folha = c.get(url, params={'data': INICIO, 'incluir': aid}).text
    assert f'src="/e/feira{logo}"' in folha
    assert 'A4 portrait' in folha and folha.count('<section>') == 3
    assert folha.count('Oficina &lt;A&gt;') == 3 and 'Lia &lt;b&gt;' in folha and 'A &amp; B' in folha
    assert '09:00 às 10:00' in folha and 'Outro horário' not in folha and 'Recepção' not in folha
    assert 'Folha 3 de 3' in folha and 'Feira feira' in folha
    juntas = c.get(url, params={'incluir': [aid, outro], 'credenciamento': True}).text
    assert 'Recepção' in juntas and 'Outro horário' in juntas and 'Oficina &lt;A&gt;' in juntas
    assert 'Oficina' not in c.get(url + '?credenciamento=true').text
    assert c.get(url, params={'data': '2035-05-15', 'incluir': aid}).status_code == 404
    for invalido in ('?data=ontem', '?dia=32', '?incluir=', '?credenciamento=talvez'):
        assert c.get(url + invalido).status_code == 422


def test_assinaturas_e_saldo(feira):
    c, base = feira
    org = base + '/org'
    aid = atividade(c, base)
    assert c.put(org + '/inscricao', json={'vagas': 1, 'espera': True}).status_code == 200
    assert c.put(org + f'/atividades/{aid}/inscricao', json={'vagas': 8}).status_code == 200
    ids = []
    for nome in ('Ana', 'Bia'):
        pessoa = TestClient(app)
        ids.append(entrar(pessoa, nome, matricula=nome.lower()).json()['id'])
        assert pessoa.post(base + '/eu/inscricao', json={'atividades': [aid]}).status_code == 200
    lista = org + '/listas-papel/inscritos'
    assert pessoa.get(lista).status_code == pessoa.get(org + '/resumo/home').status_code == 403
    assert c.get(lista + '?atividade=' + aid).json() == c.get(lista).json() == [
        {'nome': 'Ana', 'id': ids[0], 'contato': 'ana'}]
    url = org + '/presenca-manual'
    corpo = dict(atividade=aid, assinaturas=[ids[0], ids[0]], pessoas='ANA, ausente')
    assert c.post(url, json=corpo).json() == dict(lancadas=['Ana'], ja_tinham=[], nao_encontradas=['ausente'])
    assert c.post(url, json=corpo).json()['ja_tinham'] == ['Ana']
    r = c.get(org + '/resumo/home').json()
    assert r['espera'] == r['presencas'] == len(r['ultimas']) == r['curva'][0]['n'] == 1
    assert r['ultimas'][0]['nome'] == 'Ana'
    for invalidos in ([], [-1], ['123'], [True], [2**63], [1] * 2001):
        assert c.post(url, json={'assinaturas': invalidos}).status_code == 422
    outro = criar(c, 'segundo') + '/org'
    assert c.post(outro + '/presenca-manual', json={'assinaturas': ids}).status_code == 404
    assert c.get(outro + '/resumo/home').json() == dict(curva=[], ultimas=[], presencas=0, espera=0)


def test_contato_informado_sem_conta(feira):
    from test_inscricao_aberta import CAMPOS, _desligar

    c, base = feira
    _desligar(c, base)
    c.put(base + '/org/inscricao', json={'campos': dict(CAMPOS, email=True, matricula=True)})
    for nome in ('Ana', 'Bia'):
        dados = {'nome': nome, 'dados': {'email': 'familia@example.com', 'matricula': nome + '123'}}
        assert TestClient(app).post(base + '/inscricao/aberta', json=dados).status_code == 200
    r = c.post(base + '/org/presenca-manual', json={'pessoas': 'ANA123, familia@example.com'})
    assert r.json() == dict(lancadas=['Ana'], ja_tinham=[], nao_encontradas=['familia@example.com'])
