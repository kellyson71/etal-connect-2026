"""Pedidos do painel e da inscrição pública, do rascunho à próxima edição."""
from fastapi.testclient import TestClient

from app import dominios
from app.config import config
from app.main import app
from conftest import entrar
from test_configuracoes import _png
from test_eventos import atividade, criar

EVENTO = '/api/eventos/feira'
API = '/e/feira/api'
ORG = API + '/org'


def _resposta(r, codigo=200):
    assert r.status_code == codigo, r.text
    return r.json()


def _ajustar(c):
    caminho = ORG + '/configuracoes'
    g = _resposta(c.get(caminho))
    assert g['ajustes'] == {'app': {'cor': '#22386f'}}
    assert not g['emUso']['modulos']['mapa']
    logo = _resposta(c.post(caminho + '/logo', json={'dados': _png()}))['url']
    assert logo.startswith('/api/marca/logo/')
    assert c.get('/e/feira' + logo).headers['content-type'] == 'image/png'
    assert c.get(logo).status_code == 404
    ajustes = {**g['ajustes'], 'app': {**g['ajustes']['app'], 'cor': '#0b6b57', 'icone': logo}}
    g = _resposta(c.put(caminho, json=ajustes))
    assert g['emUso']['app']['icone'] == logo
    metodos = {'instituicao': True, 'google': False}
    g = _resposta(c.put(caminho, json={**g['ajustes'], 'login': {'metodos': metodos}}))
    assert g['emUso']['login']['metodos'].items() >= metodos.items()
    assert _resposta(c.get(API + '/auth/metodos')).items() >= metodos.items()
    modulos = {'mapa': True, 'publicacoes': False, 'suap': True}
    g = _resposta(c.put(caminho, json={**g['ajustes'], 'modulos': modulos}))
    assert g['emUso']['modulos'].items() >= modulos.items()
    assert _resposta(c.get(caminho))['ajustes'] == {**ajustes, 'login': {'metodos': metodos}, 'modulos': modulos}
    assert c.put(caminho, json={'ajustes': ajustes}).status_code == 422
    servicos = {i['id']: i for i in _resposta(c.get(ORG + '/integracoes'))}
    assert {'suap', 'google', 'email', 'microsoft', 'sigaa', 'cafe'} <= servicos.keys()
    assert servicos['google']['situacao'] == 'desligada'
    assert servicos['suap-presencas']['situacao'] == 'falta_configurar'
    for item in servicos.values():
        assert item['nome'] and item['detalhe'] and item['quemResolve'] in ('voce', 'servidor', 'instituicao')
    teste = _resposta(c.post(ORG + '/integracoes/google/testar', json={}))
    assert not teste['ok'] and teste['detalhe']
    return logo


def _montar(c):
    pergunta = dict(id='p123', rotulo='Vai de ônibus?', tipo='sim_nao', obrigatoria=True, ajuda='', opcoes=[])
    ficha = {**_resposta(c.get(ORG + '/inscricao')), 'modo': 'app', 'link': '', 'abre': '2020-01-01T08:30',
             'fecha': '2099-05-14T08:00', 'vagas': 1, 'espera': True, 'aprovacao': True,
             'perguntas': [pergunta], 'mensagem': 'Traga seu crachá.'}
    salva = _resposta(c.put(ORG + '/inscricao', json=ficha))
    assert salva == dict(ficha, abre=ficha['abre'] + ':00', fecha=ficha['fecha'] + ':00')
    assert _resposta(c.get(ORG + '/inscricao')) == salva
    dados = dict(titulo='Oficina de robótica', tipo='Oficina', palestrante='Lia', data='2099-05-14',
                 inicio='09:00', fim='10:00', sala='Sala 1', descricao='Montagem', vagas=10)
    aid = _resposta(c.post(ORG + '/atividades', json=dados), 201)['id']
    caminho = ORG + '/atividades/' + aid
    opcoes = dict(pergunta, id='p456', rotulo='Qual kit?', tipo='escolha', opcoes=['A', 'B'])
    regras = dict(aberta=True, vagas=10, grupo='oficinas', perguntas=[opcoes])
    assert _resposta(c.put(caminho + '/inscricao', json=regras)) == regras
    a, = _resposta(c.get(API + '/programacao'))['sessions']
    assert a['inscricao'] == dict(regras, ocupadas=0)
    assert c.put(caminho + '/inscricao', json=a['inscricao']).status_code == 422
    assert _resposta(c.patch(caminho, json=dict(dados, sala='Sala 2')))['id'] == aid
    _resposta(c.put(caminho + '/inscricao', json=regras))
    return aid, regras


def test_percurso_do_painel(app_cliente, monkeypatch):
    c = app_cliente
    monkeypatch.setattr(config(), 'organizacao', 'dona')
    entrar(c, 'Dora', matricula='dona')
    p = _resposta(c.get('/api/plataforma'))
    assert p['podeCriar'] and p['podePublicar'] and p['pessoa']['nome'] == 'Dora'
    assert _resposta(c.get('/api/eventos/endereco?slug=feira')) == {
        'slug': 'feira', 'livre': True, 'motivo': '', 'sugestao': 'feira'}
    novo = dict(nome='Feira de Ciências', inicio='2099-05-14', fim='2099-05-15', modalidade='hibrido',
                local='Campus', cor='#22386f', slug='feira')
    e = _resposta(c.post('/api/eventos', json=novo), 201)
    assert e['papel'] == 'dono' and e['fase'] == e['situacao'] == 'rascunho'
    assert not e['padrao'] and e['horaInicio'] is None and e['horaFim'] is None
    assert e['urlCaminho'] == 'http://testserver/e/feira/' and e['url'] == e['urlCaminho']
    assert e['faltas'][0]['campo'] == 'linkOnline' and e['faltas'][0]['texto']
    assert c.post(EVENTO + '/publicar', json={}).status_code == 422
    dados = dict(nome=novo['nome'], sigla='FC', modalidade='hibrido', inicio=novo['inicio'], fim=novo['fim'],
                 horaInicio='08:30', horaFim='17:00', local='Campus', cidade='Natal',
                 linkOnline='https://exemplo.org/sala', resumo='Oficinas', descricao='Dois dias')
    assert c.patch(EVENTO, json=dict(dados, linkOnline='javascript:alert(1)')).status_code == 422
    e = _resposta(c.patch(EVENTO, json=dados))
    assert e.items() >= dados.items() and e['faltas'] == []
    assert _resposta(c.patch(EVENTO, json=dict(dados, horaFim=None)))['horaFim'] is None
    # O acesso automático ao SUAP do evento padrão não configura as presenças da feira.
    monkeypatch.setattr(config(), 'suap_org_usuario', 'usuario')
    monkeypatch.setattr(config(), 'suap_org_senha', 'senha')
    logo = _ajustar(c)
    aid, regras = _montar(c)
    visitante = TestClient(app)
    assert visitante.get(API + '/pagina').status_code == 404
    e = _resposta(c.post(EVENTO + '/publicar', json={}))
    assert e['situacao'] == 'publicado' and e['fase'] == 'antes' and e['publicacaoPedidaEm'] is None
    assert e['logo'] == logo and e['cor'] == '#0b6b57'
    assert e in _resposta(c.get('/api/eventos'))
    pagina = _resposta(visitante.get(API + '/pagina'))
    assert pagina['evento']['slug'] == 'feira' and pagina['minhaInscricao'] is None
    assert pagina['inscricao']['situacao'] == 'aberta' and pagina['inscricao']['ocupadas'] == 0
    a, = pagina['atividades']
    assert a.items() >= dict(id=aid, title='Oficina de robótica', type='Oficina', date=novo['inicio'], time='09:00',
                             end='10:00', room='Sala 2', speaker='Lia', description='Montagem', seats=10, taken=0).items()
    assert a['inscricao'] == dict(regras, ocupadas=0)
    pedido = dict(dados={'email': 'bia@example.com', 'curso': 'ADS', 'instituicao': 'IFRN'},
                  respostas={'p123': False}, atividades=[aid], formularios={aid: {'respostas': {'p456': 'B'}}})
    assert visitante.post(API + '/eu/inscricao', json=pedido).status_code == 401
    pid = entrar(visitante, 'Bia', matricula='aluna').json()['id']
    assert _resposta(visitante.get(API + '/eu'))['person']['name'] == 'Bia'
    for tentativa in (dict(pedido, formularios={}), dict(pedido, atividades=[]),
                      dict(pedido, formularios={aid: {'respostas': {'p456': 'C'}}}), dict(pedido, evento_id=1)):
        assert visitante.post(API + '/eu/inscricao', json=tentativa).status_code == 422
    assert _resposta(visitante.get(API + '/pagina'))['minhaInscricao'] is None
    minha = _resposta(visitante.post(API + '/eu/inscricao', json=pedido))
    assert minha['situacao'] == 'espera' and minha['atividades'] == [aid]
    assert _resposta(visitante.get(API + '/eu/inscricoes'))['inscricoes'][0]['data'] == pedido['formularios'][aid]
    assert visitante.post(API + '/eu/inscricao', json=pedido).status_code == 409
    lista = _resposta(c.get(ORG + '/inscritos?todos=1&situacao=espera&pagina=1&atividade=' + aid))
    assert lista['total'] == 1
    item, = lista['itens']
    assert item['pessoa'] == dict(id=pid, nome='Bia', matricula='aluna', **pedido['dados'])
    assert item['respostas'] == pedido['respostas'] and item['atividades'] == [aid] and item['credenciadoEm'] is None
    assert _resposta(c.get(ORG + '/inscritos/por-dia')) == [{'dia': item['inscritoEm'][:10], 'n': 1}]
    _resposta(c.patch(ORG + f'/inscritos/{pid}', json={'situacao': 'confirmada'}))
    pagina = _resposta(visitante.get(API + '/pagina'))
    assert pagina['minhaInscricao']['situacao'] == 'confirmada' and pagina['inscricao']['situacao'] == 'espera'
    assert pagina['atividades'][0]['inscricao']['ocupadas'] == 1
    _resposta(c.post(ORG + f'/credenciar/{pid}', json={}))
    assert _resposta(c.get(ORG + '/inscritos?todos=1&q=Bia'))['itens'][0]['credenciadoEm']
    assert _resposta(c.get(EVENTO))['numeros'] == dict(inscritos=1, credenciados=1, atividades=1)
    aviso = dict(titulo='Mudança', texto='Agora na sala 2', atividade=aid)
    _resposta(c.post(ORG + '/avisos', json=aviso), 201)
    v, = _resposta(visitante.get(API + '/avisos'))
    assert v['id'] and v['at'] and v['title'] == aviso['titulo'] and v['text'] == aviso['texto'] and v['activity'] == aid
    assert 'Bia' in c.get(ORG + '/listas-papel?dia=14').text
    _resposta(c.post(ORG + f'/presenca-individual/{pid}', json={'atividade': aid}))
    assert c.delete(ORG + '/atividades/' + aid).status_code == 409
    assert _resposta(c.post(EVENTO + '/encerrar', json={}))['fase'] == 'depois'
    assert _resposta(visitante.get(API + '/pagina'))['inscricao']['situacao'] == 'fechada'
    for nome in ('presencas.csv', 'inscritos.csv'):
        r = c.get(ORG + '/' + nome)
        assert r.status_code == 200 and nome in r.headers['content-disposition'] and 'Bia;aluna;' in r.text
    copia = _resposta(c.post(EVENTO + '/duplicar', json={'nome': 'Outra feira', 'inicio': '2099-06-14'}), 201)
    assert copia['situacao'] == 'rascunho' and copia['papel'] == 'dono' and copia['logo'] == logo
    assert copia['numeros'] == dict(inscritos=0, credenciados=0, atividades=1)
    base = '/e/' + copia['slug']
    assert c.get(base + logo).status_code == 200
    assert _resposta(c.get(base + '/api/avisos')) == []
    outra, = _resposta(c.get(base + '/api/programacao'))['sessions']
    assert outra['date'] == copia['inicio'] and outra['id'] != aid and outra['inscricao'] == dict(regras, ocupadas=0)
    assert c.delete(base + '/api/org/atividades/' + outra['id']).status_code == 204
    assert _resposta(c.delete('/api/eventos/' + copia['slug']))['ok']
    _resposta(c.post(EVENTO + '/reabrir', json={}))
    assert _resposta(c.post(EVENTO + '/despublicar', json={}))['situacao'] == 'rascunho'
    assert visitante.get(API + '/pagina').status_code == 404
    assert c.delete(EVENTO).status_code == 409


def test_limites_da_equipe_e_dominio(app_cliente, monkeypatch):
    c = app_cliente
    monkeypatch.setattr(config(), 'organizacao', 'dona')
    monkeypatch.setattr(config(), 'dominio_alvo', 'plataforma.exemplo.org')
    registros = {}
    monkeypatch.setattr(dominios, 'consultar', lambda nome, tipo: registros.get((nome, tipo), []))
    entrar(c, matricula='dona')
    criar(c, 'feira')
    equipe = ORG + '/equipe'
    dominio = ORG + '/dominio'
    assert c.post(equipe, json={'identificador': 'intruso', 'papel': 'dono'}).status_code == 422
    assert c.post(dominio + '/conferir', json={}).status_code == 409
    for papel in ('monitor', 'organizacao'):
        membros = _resposta(c.post(equipe, json=dict(identificador=papel, papel=papel)))['membros']
        assert any(m['papel'] == papel and m['id'] == papel and not m['fixo'] for m in membros)
    m, org, p = TestClient(app), TestClient(app), TestClient(app)
    entrar(m, matricula='monitor')
    entrar(org, matricula='organizacao')
    assert _resposta(m.get(EVENTO))['papel'] == 'monitor'
    assert _resposta(org.get(EVENTO))['papel'] == 'organizacao'
    dono = _resposta(org.get(equipe))['membros'][0]
    assert dono['fixo'] and dono['papel'] == 'dono'
    assert org.delete(equipe + '/organizacao').status_code == 400
    assert _resposta(org.get(dominio))['dominio'] is None
    assert _resposta(org.patch(EVENTO, json={'nome': 'Nova feira'}))['nome'] == 'Nova feira'
    dados = {'dominio': 'feira.exemplo.org'}
    for cliente in (org, m):
        assert cliente.put(dominio, json=dados).status_code == 403
        assert cliente.post(dominio + '/conferir', json={}).status_code == 403
        assert cliente.delete(dominio).status_code == 403
        assert cliente.delete(EVENTO).status_code == 403
    d = _resposta(c.put(dominio, json=dados))
    assert d['situacao'] == 'pendente'
    cn, txt = d['registros']
    assert cn['tipo'] == 'CNAME' and txt['tipo'] == 'TXT' and txt['nome'] == '_evento.feira.exemplo.org'
    registros[cn['nome'], 'CNAME'] = [cn['esperado']]
    registros[txt['nome'], 'TXT'] = ['incorreto']
    d = _resposta(c.post(dominio + '/conferir', json={}))
    assert d['situacao'] == 'erro' and d['registros'][1]['encontrado'] == ['incorreto']
    registros[txt['nome'], 'TXT'] = [txt['esperado']]
    assert _resposta(c.post(dominio + '/conferir', json={}))['situacao'] == 'conferido'
    e = _resposta(c.get(EVENTO))
    assert e['url'] == 'https://feira.exemplo.org/' and e['urlCaminho'] == 'http://testserver/e/feira/'
    assert _resposta(c.delete(dominio))['dominio'] is None

    for rota in ('configuracoes', 'integracoes', 'dominio', 'equipe', 'inscricao', 'inscritos', 'inscritos/por-dia',
                 'inscritos.csv', 'presencas.csv', 'listas-papel'):
        assert m.get(ORG + '/' + rota).status_code == 403, rota
    for acao in ('publicar', 'despublicar', 'encerrar', 'reabrir'):
        assert m.post(EVENTO + '/' + acao, json={}).status_code == 403
    assert m.post(EVENTO + '/duplicar', json={'nome': 'Outra', 'inicio': '2099-08-10'}).status_code == 403
    assert m.post(ORG + '/avisos', json={'titulo': 'Oi', 'texto': 'Aviso', 'atividade': None}).status_code == 403
    assert m.put(ORG + '/configuracoes', json={'modulos': {'mapa': True}}).status_code == 403
    assert m.post(ORG + '/configuracoes/logo', json={'dados': _png()}).status_code == 403
    assert m.post(ORG + '/integracoes/google/testar', json={}).status_code == 403
    assert m.post(equipe, json={'identificador': 'monitor', 'papel': 'organizacao'}).status_code == 403
    assert m.get(ORG + '/telao').status_code == 200
    monkeypatch.setattr(config(), 'smtp_host', '')
    _resposta(p.post(API + '/auth/visitante', json={'nome': 'Lia', 'email': 'lia@example.org'}), 202)
    _resposta(org.put(ORG + '/inscricao', json={'perguntas': [{'id': 'bairro', 'tipo': 'texto', 'rotulo': 'Bairro'}]}))
    _resposta(p.post(API + '/eu/inscricao', json={'respostas': {'bairro': 'Centro'}, 'atividades': [], 'formularios': {}}))
    for q in ('%%', '__'):
        assert _resposta(m.get(ORG + '/inscritos', params={'todos': 1, 'q': q}))['total'] == 0
    item, = _resposta(m.get(ORG + '/inscritos?todos=1&q=Lia'))['itens']
    assert item['pessoa']['email'] is None and item['respostas'] == {}
    pid = item['pessoa']['id']
    assert m.patch(ORG + f'/inscritos/{pid}', json={'situacao': 'cancelada'}).status_code == 403
    assert _resposta(m.post(ORG + f'/credenciar/{pid}', json={}))['credentialedAt']
    assert not _resposta(m.delete(ORG + f'/credenciar/{pid}'))['credentialedAt']
    assert _resposta(m.post(ORG + f'/credenciar/{pid}', json={}))['credentialedAt']
    membros = _resposta(org.delete(equipe + '/monitor'))['membros']
    assert all(x['id'] != 'monitor' for x in membros)
    assert m.post(ORG + f'/credenciar/{pid}', json={}).status_code == 403
    assert m.delete(ORG + f'/credenciar/{pid}').status_code == 403


def test_prazos_da_atividade_e_reabertura(app_cliente, monkeypatch):
    c = app_cliente
    monkeypatch.setattr(config(), 'organizacao', 'dona')
    entrar(c, matricula='dona')
    base = criar(c, 'endereco')
    evento = '/api/eventos/endereco'
    assert _resposta(c.get(evento))['papel'] == 'dono'
    assert not _resposta(c.get(evento + '?slug=endereco'))['livre']
    p = TestClient(app)
    assert p.get(evento).status_code == 401
    entrar(p, matricula='ouvinte')
    assert p.get(evento).status_code == 403
    aid = atividade(c, base)
    caminho = base + '/org/atividades/' + aid + '/inscricao'
    _resposta(c.put(caminho, json={'abre': '2034-12-01T10:00', 'fecha': '2035-01-01T12:00'}))
    regras = dict(aberta=True, vagas=10, grupo='', perguntas=[])
    salva = _resposta(c.put(caminho, json=regras))
    assert salva['abre'] == '2034-12-01T10:00:00' and salva['fecha'] == '2035-01-01T12:00:00'
    assert c.put(caminho, json={'abre': '2035-02-01T12:00'}).status_code == 422
    assert _resposta(p.get(base + '/pagina'))['atividades'][0]['inscricao']['aberta'] is False
    assert p.post(base + '/eu/inscricao', json={'atividades': [aid]}).status_code == 409
    _resposta(c.put(caminho, json={'abre': None, 'fecha': None}))
    assert _resposta(p.get(base + '/pagina'))['atividades'][0]['inscricao']['aberta'] is True
    _resposta(c.post(evento + '/encerrar', json={}))
    _resposta(c.patch(evento, json={'modalidade': 'online', 'linkOnline': ''}))
    assert c.post(evento + '/reabrir', json={}).status_code == 422
    assert _resposta(c.get(evento))['situacao'] == 'encerrado'


def test_identificador_da_equipe_e_literal(app_cliente):
    import asyncio
    import httpx
    from urllib.parse import quote

    entrar(app_cliente, org=True)
    email = 'lia%41/turno+1@example.org'
    equipe = '/api/org/equipe'
    membros = _resposta(app_cliente.post(equipe, json=dict(identificador=email, papel='monitor')))['membros']
    assert any(m['id'] == email for m in membros)

    async def remover():
        # O TestClient decodifica o caminho duas vezes. O transporte ASGI o decodifica uma vez.
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app), base_url='http://testserver',
                                     cookies=app_cliente.cookies) as c:
            return await c.delete(equipe + '/' + quote(email, safe=''))

    membros = _resposta(asyncio.run(remover()))['membros']
    assert all(m['id'] != email for m in membros)


def test_nome_curto_nao_corta_palavra():
    from app.rotas.eventos import _curto
    assert _curto('Feira de Troca de Livros') == 'Feira de Troca'
    assert _curto('Robótica na Escola') == 'Robótica na Escola'
    assert _curto('Otorrinolaringologicamente') == 'Otorrinolaringologic'


def test_evento_que_passou_nao_oferece_inscricao_nem_herda_o_ifrn(app_cliente):
    from datetime import date, timedelta

    from app.db import SessionLocal
    from app.modelos import Evento
    hoje = date.today()
    with SessionLocal() as db:
        for slug, dia in (('passou', hoje - timedelta(days=2)), ('hoje', hoje)):
            db.add(Evento(slug=slug, nome=slug, sigla=slug, inicio=dia, fim=dia, cidade='Natal', situacao='publicado', ajustes={}, inscricao={'modo': 'app'}))
        db.commit()
    assert app_cliente.get('/e/passou/api/pagina').json()['inscricao']['situacao'] == 'encerrado'
    assert app_cliente.get('/e/hoje/api/pagina').json()['inscricao']['situacao'] == 'aberta'
    inst = app_cliente.get('/e/hoje/api/marca').json()['ajustes']['instituicao']
    assert inst['curto'] == 'Natal' and inst['site'] == ''
