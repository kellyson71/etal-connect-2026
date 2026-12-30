from app.config import config
from conftest import entrar
from test_configuracoes import _png
from test_eventos import criar, INICIO

NOVA = dict(titulo='Encontro', tipo='Laboratório aberto', data=INICIO, inicio='09:00', fim='10:00')


def test_detalhes_e_arraste(app_cliente):
    c = app_cliente
    entrar(c, 'Org', org=True)
    capa, foto = 'assets/capa.webp', 'https://exemplo.org/ana.png'
    dados = dict(NOVA, capa=capa, fotoPalestrante=foto, palestrante='Ana Lima', papel='Docente',
                 convidados=[dict(nome=' Maria Souza ', papel='Artista', foto=foto)],
                 aprender=[' Desenho '], requisitos='Lápis', materiais=[dict(nome='Apostila')])
    r = c.post('/api/org/atividades', json=dados)
    assert r.status_code == 201, r.text
    url = '/api/org/atividades/' + r.json()['id']
    a = c.patch(url, json=dict(inicio='10:30', fim='11:30')).json()
    assert a['cover'] == capa and a['speakerPhoto'] == foto and a['role'] == 'Docente'
    assert a['guests'] == [dict(name='Maria Souza', role='Artista', initials='MS', speakerPhoto=foto)]
    assert a['learn'] == ['Desenho'] and a['requirements'] == 'Lápis' and a['materials'][0]['name'] == 'Apostila'
    for invalido in [dict(capa='http://teste'), dict(fotoPalestrante='/api/arquivos/123'),
                     dict(convidados=[dict(nome=' ')]), dict(convidados=[dict(nome='Ana', foto='data:abc')]),
                     dict(aprender=[' ']), dict(aprender=['a' * 501])]:
        assert c.patch(url, json=invalido).status_code == 422
    a = c.patch(url, json=dict(capa='', fotoPalestrante='', convidados=[], aprender=[])).json()
    assert not a.get('cover') and not a.get('speakerPhoto') and not a['guests'] and not a['learn']


def test_copia_das_fotos(app_cliente, monkeypatch):
    c = app_cliente
    monkeypatch.setattr(config(), 'organizacao', 'dona')
    entrar(c, matricula='dona')
    base = criar(c, 'encontro')
    urls = [c.post(base + '/org/configuracoes/imagem', json={'dados': _png()}).json()['url'] for _ in range(3)]
    r = c.post(base + '/org/atividades', json=dict(NOVA, capa=urls[0], fotoPalestrante=urls[1],
                                                 convidados=[dict(nome='Ana', foto=urls[2])]))
    assert r.status_code == 201
    r = c.post('/api/eventos/encontro/duplicar', json=dict(nome='Nova edição', inicio='2036-01-02'))
    assert r.status_code == 201, r.text
    destino = '/e/' + r.json()['slug']
    for url in urls:
        imagem = c.get(destino + url)
        assert imagem.status_code == 200 and imagem.content == c.get('/e/encontro' + url).content


def test_grupo_preserva_inscricao_e_aceita_uma_opcao(app_cliente):
    from app.db import SessionLocal
    from app.modelos import Atividade

    c = app_cliente
    entrar(c, 'Org', org=True)
    aid = c.post('/api/org/atividades', json=NOVA).json()['id']
    url = '/api/org/atividades/' + aid
    with SessionLocal() as db:
        a = db.get(Atividade, aid)
        a.extra = {**a.extra, 'inscricao': {'links': [{'url': 'privado'}], 'campos': ['curso']}}
        db.commit()
    pergunta = dict(id='material', rotulo='Material', tipo='varias', opcoes=['Caderno'])
    r = c.put(url + '/inscricao', json=dict(aberta=True, vagas=31, perguntas=[pergunta]))
    assert r.status_code == 200, r.text
    grupo = c.put(url + '/inscricao', json={'grupo': 'quinta'})
    assert grupo.json() == {**r.json(), 'grupo': 'quinta'}
    assert 'privado' not in c.patch(url, json=dict(inicio='08:00')).text
    pergunta['opcoes'] = []
    assert c.put(url + '/inscricao', json=dict(perguntas=[pergunta])).status_code == 422
