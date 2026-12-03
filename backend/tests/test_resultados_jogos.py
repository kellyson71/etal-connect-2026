from conftest import entrar
from app.rotas.jogos import CHAVES, montar


def test_todos_os_caminhos_chegam_a_final():
    for jogo in CHAVES:
        resultados = {}
        for bloco in montar(jogo, {}):
            for p in bloco['partidas']:
                atual = next(m for b in montar(jogo, resultados) for m in b['partidas'] if m['id'] == p['id'])
                assert all(atual['opcoes']) and len(atual['opcoes']) == len(set(atual['opcoes']))
                resultados[p['id']] = atual['opcoes'][:p['quantidade']]
        assert len(resultados['Final']) == 1


def test_corrigir_resultado_e_concorrencia(app_cliente):
    c = app_cliente
    url = '/api/org/jogos/fifa/partidas/'
    def salvar(id, versao, nomes):
        return c.put(url + id, json={'versao': versao, 'classificados': nomes})
    primeira = c.get('/api/jogos/fifa/chave').json()['blocos'][0]['partidas']
    a, b = primeira[0]['opcoes']
    outro = primeira[1]['opcoes'][0]
    assert salvar('O1', 0, [a]).status_code == 401
    entrar(c, org=True)
    assert salvar('O1', 0, [outro]).status_code == 422
    assert salvar('O1', 0, [a]).status_code == 200
    assert salvar('O2', 0, [outro]).status_code == 409
    assert salvar('O2', 1, [outro]).status_code == 200
    assert salvar('Q1', 2, [outro]).status_code == 200
    assert salvar('O1', 3, [b]).status_code == 200
    q1 = c.get('/api/jogos/fifa/chave').json()['blocos'][1]['partidas'][0]
    assert q1['opcoes'] == [b, outro] and not q1['resultado']


def test_presenca_por_pessoa_e_atividade(app_cliente):
    c = app_cliente
    entrar(c)
    pid = c.get('/api/eu').json()['person']['id']
    aid = next(s['id'] for s in c.get('/api/programacao').json()['sessions'] if s['id'] != 'credenciamento')
    url = f'/api/org/presenca-individual/{pid}'
    assert c.post(url,json={'atividade':aid}).status_code == 403
    entrar(c, nome='Equipe', org=True)
    assert c.post(url,json={'atividade':aid}).json()['nova']
    assert not c.post(url,json={'atividade':aid}).json()['nova']


def test_classificacao_de_grupo(app_cliente):
    c = app_cliente
    base = '/api/org/jogos/smash/partidas/Grupo A'
    grupo = c.get('/api/jogos/smash/chave').json()['blocos'][0]['partidas'][0]
    a, b = grupo['opcoes'][:2]
    entrar(c, nome='Jogador')
    assert c.put(base, json={'versao': 0, 'classificados': [a, b]}).status_code == 403
    entrar(c, nome='Monitor', org=True)
    for invalido in ([a], [a, a], [a, 'Fora do grupo']):
        assert c.put(base, json={'versao': 0, 'classificados': invalido}).status_code == 422
    resultado = c.put(base, json={'versao': 0, 'classificados': [b, a]}).json()
    s1, s2 = resultado['blocos'][1]['partidas']
    assert s1['opcoes'] == [b, None] and s2['opcoes'] == [None, a]
