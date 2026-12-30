"""Dois eventos no mesmo processo, com contas, dados e permissões diferentes."""
import asyncio
from datetime import date, datetime
import re

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import aliased

from app.config import config
from app.db import Base, SessionLocal
from app.evento_atual import no_evento
from app.main import app
from app.modelos_passe import Passe
from app.modelos import ArquivoGuardado, ChaveDaConta, Atividade, Aviso, Configuracao, DoEvento, Evento, LinkAcesso, Participacao, Pessoa
from conftest import entrar

INICIO = '2035-05-14'


def criar(c, slug, publicar=True):
    dados = dict(nome='Feira ' + slug, slug=slug, inicio=INICIO, fim='2035-05-15', cor='#8855ff')
    r = c.post('/api/eventos', json=dados)
    assert r.status_code == 201 and r.json()['papel'] == 'dono', r.text
    if publicar:
        assert c.post(f'/api/eventos/{slug}/publicar').json()['situacao'] == 'publicado'
    return f'/e/{slug}/api'


def atividade(c, base, titulo='Oficina', tipo='Oficina'):
    r = c.post(base + '/org/atividades', json=dict(titulo=titulo, tipo=tipo, data=INICIO, inicio='09:00', fim='10:00'))
    assert r.status_code == 201, r.text
    return r.json()['id']


def test_todas_as_tabelas_locais_tem_mixin():
    for mapper in Base.registry.mappers:
        if mapper.class_ in (Evento, Pessoa, LinkAcesso, Passe, ChaveDaConta, ArquivoGuardado):
            continue
        assert issubclass(mapper.class_, DoEvento), mapper.class_
        coluna = mapper.local_table.c.evento_id
        assert not coluna.nullable and coluna.references(Evento.__table__.c.id)
    assert not {'papel', 'credenciado_em'} & set(Pessoa.__table__.c.keys())


def test_sessao_nao_reusa_identidade_e_filtra_agregados_e_escritas(app_cliente):
    with SessionLocal() as db:
        e = Evento(slug='outro', nome='Outro', inicio=date.today(), fim=date.today())
        a = db.get(Atividade, 'game-maker')
        db.add_all([e, Configuracao(chave='teste', valor='original'), Aviso(titulo='Primeiro', texto='Texto')])
        db.commit()
        with no_evento(e):
            assert db.get(Atividade, a.id) is None
            assert db.get(Configuracao, ('teste', 1)) is None
            db.add_all([Configuracao(chave='teste', valor='outro'), Aviso(titulo='Segundo', texto='Texto')])
            db.commit()
            assert db.scalar(select(func.count()).select_from(Aviso)) == 1
            assert db.scalar(select(func.count(Aviso.id))) == 1
            assert db.scalar(select(func.count()).select_from(select(Aviso.id).subquery())) == 1
            apelido = aliased(Aviso)
            assert list(db.scalars(select(apelido.titulo))) == ['Segundo']
            assert db.execute(update(Configuracao).values(valor='mudou')).rowcount == 1
            assert db.execute(delete(Aviso)).rowcount == 1
            db.commit()
            with pytest.raises(ValueError):
                db.execute(delete(Atividade.__table__))
            with pytest.raises(ValueError):
                db.execute(select(Atividade.__table__.c.id))
            with pytest.raises(ValueError):
                db.execute(update(Configuracao).values(evento_id=1))
            with pytest.raises(ValueError):
                a.titulo = 'Intruso'
                db.flush()
            db.rollback()
        assert db.get(Configuracao, 'teste').valor == 'original'
        assert db.scalar(select(Aviso.titulo)) == 'Primeiro'


def test_endereco_marca_e_dominios(app_cliente, monkeypatch):
    c = app_cliente
    monkeypatch.setattr(config(), 'dominio_base', 'eventos.test')
    monkeypatch.setattr(config(), 'organizacao', 'admin')
    entrar(c, matricula='admin')
    base = criar(c, 'feira')
    assert c.get('/api/eventos/endereco?slug=feira').json()['sugestao'] == 'feira-2'
    assert not c.get('/api/eventos/endereco?slug=../').json()['livre']
    with SessionLocal() as db:
        e = db.scalar(select(Evento).where(Evento.slug == 'feira'))
        e.dominio, e.dominio_situacao = 'feira.test', 'conferido'
        db.commit()
    assert c.get('/api/pagina', headers={'host': 'feira.test'}).json()['evento']['url'] == 'https://feira.test/'
    assert c.get('/api/pagina', headers={'x-forwarded-host': 'FEIRA.eventos.test:443'}).json()['evento']['slug'] == 'feira'
    assert c.get('/e/etal/api/pagina', headers={'host': 'feira.test'}).json()['evento']['slug'] == 'etal'
    assert c.get('/api/pagina', headers={'host': 'nao-existe.eventos.test'}).status_code == 404
    assert c.get('/e/nao-existe/api/programacao').status_code == 404
    assert c.get(base + '/programacao').json()['sessions'] == []
    m = c.get(base + '/marca').json()['ajustes']
    assert not m['grupo'] and not m['modulos']['mapa'] and not m['modulos']['campeonatos']
    assert '10301' not in str(m) and 'ETAL' not in str(m)
    assert m['evento']['inicio'] == INICIO and m['app']['cor'] == '#8855ff'
    assert c.post(base + '/org/suap/sincronizar', json={}).status_code == 409


def test_pedir_publicar_duplicar_encerrar_e_excluir(app_cliente, monkeypatch):
    c = app_cliente
    assert c.get('/api/plataforma').json()['pessoa'] is None
    entrar(c, matricula='aluna')
    base = criar(c, 'oficinas', False)
    aid = atividade(c, base)
    assert c.put(base + '/org/inscricao', json={'vagas': 3}).status_code == 200
    r = c.post('/api/eventos/oficinas/publicar').json()
    assert r['situacao'] == 'rascunho' and r['publicacaoPedidaEm']
    assert c.post('/api/eventos/oficinas/reabrir').status_code == 409
    assert c.patch('/api/eventos/oficinas', json={'situacao': 'publicado'}).status_code == 422
    assert c.patch('/api/eventos/oficinas', json={'fim': '2034-01-01'}).status_code == 422
    assert c.patch('/api/eventos/oficinas', json={'fuso': '../../tmp'}).status_code == 422
    with TestClient(app) as admin:
        assert admin.get(base + '/pagina').status_code == 404
        assert admin.get(base + '/programacao').status_code == 404
        monkeypatch.setattr(config(), 'organizacao', 'revisora')
        entrar(admin, matricula='revisora')
        assert admin.post('/api/eventos/oficinas/publicar').json()['situacao'] == 'publicado'
        assert admin.get(base + '/org/resumo').status_code == 403
        assert admin.post(base + '/eu/inscricao', json={'atividades': [aid]}).status_code == 200
    assert c.post('/api/eventos/oficinas/encerrar').json()['fase'] == 'depois'
    assert c.post(base + '/eu/inscricao', json={}).status_code == 409
    assert c.post('/api/eventos/oficinas/reabrir').json()['situacao'] == 'publicado'
    r = c.post('/api/eventos/oficinas/duplicar', json={'nome': 'Cópia', 'inicio': '2036-01-02'})
    assert r.status_code == 201 and r.json()['numeros'] == {'inscritos': 0, 'credenciados': 0, 'atividades': 1}
    copia = c.get('/e/copia/api/pagina').json()
    assert copia['inscricao']['vagas'] == 3 and copia['atividades'][0]['date'] == '2036-01-02'
    assert copia['atividades'][0]['id'] != aid
    assert c.delete('/api/eventos/copia').status_code == 200
    assert c.post('/api/eventos/oficinas/despublicar').status_code == 200
    assert c.delete('/api/eventos/oficinas').status_code == 409


def test_dono_nao_acessa_nenhuma_rota_da_outra_organizacao(app_cliente, monkeypatch):
    c = app_cliente
    monkeypatch.setattr(config(), 'organizacao', 'alice,bruno')
    entrar(c, 'Alice', matricula='alice')
    a = criar(c, 'evento-a')
    with TestClient(app) as outro:
        pid = entrar(outro, 'Bruno', matricula='bruno').json()['id']
        b = criar(outro, 'evento-b')
        aid = atividade(outro, b, 'Atividade de Bruno')
        assert outro.post(b + '/eu/inscricao', json={'atividades': [aid]}).status_code == 200
        assert outro.get(b + '/org/resumo').json()['pessoas'] == 1
        for caminho, metodos in app.openapi()['paths'].items():
            if not caminho.startswith('/api/org/'):
                continue
            alvo = re.sub(r'\{[^}]+\}', lambda m: str(pid) if m[0] == '{pessoa_id}' else aid, caminho)
            for metodo in metodos:
                r = c.request(metodo, '/e/evento-b' + alvo, json={})
                assert r.status_code == 403, (metodo, caminho, r.text)
        assert c.patch('/api/eventos/evento-b', json={'nome': 'Intruso'}).status_code == 403
        assert c.post(a + f'/org/credenciar/{pid}').status_code == 404
        assert c.patch(a + f'/org/inscritos/{pid}', json={'situacao': 'cancelada'}).status_code == 404
        assert c.patch(a + f'/org/atividades/{aid}', json={'titulo': 'Intruso'}).status_code == 404
        assert c.put(a + f'/org/atividades/{aid}/inscricao', json={'vagas': 1}).status_code == 404
        assert c.post(a + '/org/avisos', json={'titulo': 'Oi', 'texto': 'Teste', 'atividade': aid}).status_code == 404
        assert c.post(a + '/org/presenca-manual', json={'pessoas': 'bruno'}).json()['nao_encontradas'] == ['bruno']
        assert c.get(a + f'/pessoas/{pid}').status_code == 404
        assert c.get(a + '/org/inscritos').json()['total'] == 0
        assert 'Bruno' not in c.get(a + '/org/participantes').text
        assert outro.get(b + '/org/inscritos').json()['total'] == 1
        assert outro.get(b + '/org/resumo').json()['credenciados'] == 0
        assert outro.get(b + '/pagina').json()['atividades'][0]['title'] == 'Atividade de Bruno'


def test_monitor_cracha_qr_e_convite(app_cliente, monkeypatch):
    c = app_cliente
    monkeypatch.setattr(config(), 'organizacao', 'dona')
    entrar(c, matricula='dona')
    a, b = criar(c, 'festa'), criar(c, 'feira')
    atividade(c, a, 'Recepção', 'Credenciamento')
    qr = c.get(a + '/org/qrs/lista').json()
    assert len(qr) == 1
    cracha = c.get(a + '/eu').json()['qrPresenca']
    assert c.post(b + '/presenca', json={'qr': qr[0]['token']}).status_code == 400
    assert c.post(b + '/org/presenca-lida', json={'qr': cracha}).status_code == 400
    assert c.post(a + '/org/equipe', json={'identificador': 'monitora', 'papel': 'monitor'}).status_code == 200
    with TestClient(app) as m:
        entrar(m, matricula='monitora')
        assert m.get(a + '/org/telao').status_code == 200
        assert m.post(a + '/org/presenca-lida', json={'qr': cracha}).status_code == 200
        assert m.get(a + '/org/participantes').status_code == 403
        assert m.post(a + '/org/equipe', json={'identificador': 'monitora'}).status_code == 403
        assert m.get(b + '/org/telao').status_code == 403
        assert c.delete(a + '/org/equipe/monitora').status_code == 200
        assert m.get(a + '/org/telao').status_code == 403
    assert c.get(a + '/eu').json()['person']['credentialedAt']
    assert not c.get(b + '/eu').json()['person']['credentialedAt']


def test_sem_smtp_nao_assume_conta_nem_herda_confirmacao(app_cliente, monkeypatch):
    from app.rotas import auth
    c = app_cliente
    entrar(c, org=True)
    dados = {'nome': 'Falsa', 'email': 'convidada@example.com'}
    c.post('/api/org/equipe', json={'identificador': dados['email']})
    with TestClient(app) as outra:
        assert outra.post('/api/auth/visitante', json=dados).status_code == 202
        assert c.post('/api/org/equipe', json={'identificador': dados['email']}).status_code == 200
        assert outra.get('/api/org/resumo').status_code == 403
        assert not outra.get('/api/plataforma').json()['podeCriar']
        assert outra.post('/api/eventos', json={'nome': 'Meu evento', 'inicio': INICIO, 'fim': INICIO}).status_code == 403
        assert c.post('/api/auth/visitante', json=dados).status_code == 409
        enviados = []
        monkeypatch.setattr(config(), 'smtp_host', 'local')
        monkeypatch.setattr(auth, '_enviar_link', lambda email, nome, url: enviados.append(url))
        c.post('/api/auth/visitante', json=dados)
        c.get(enviados[0].replace('http://teste', ''), follow_redirects=False)
        assert c.get('/api/org/resumo').status_code == 200
        assert outra.get('/api/eu').status_code == 401
        monkeypatch.setattr(config(), 'smtp_host', '')
        assert outra.post('/api/auth/visitante', json=dados).status_code == 409


def test_sse_e_limites_por_evento():
    from app.ao_vivo import Canal
    from app.limite import contar
    from fastapi import HTTPException

    async def verificar():
        canal = Canal()
        with no_evento(Evento(id=120)):
            q = canal.entrar()
            contar('teste', 'ip', 1)
        with no_evento(Evento(id=121)):
            contar('teste', 'ip', 1)
            canal.publicar('aviso', {'texto': 'reservado'})
        await asyncio.sleep(0)
        assert q.empty()
        with no_evento(Evento(id=120)):
            with pytest.raises(HTTPException):
                contar('teste', 'ip', 1)
            canal.publicar('aviso', {'texto': 'correto'})
            assert 'correto' in await asyncio.wait_for(q.get(), 1)
    asyncio.run(verificar())


def test_contexto_no_fluxo_e_na_tarefa_de_fundo(app_cliente, monkeypatch):
    from fastapi import FastAPI
    from fastapi.responses import StreamingResponse
    from starlette.background import BackgroundTask
    from app.evento_atual import ResolverEvento, atual

    monkeypatch.setattr(config(), 'organizacao', 'dona')
    entrar(app_cliente, matricula='dona')
    base = criar(app_cliente, 'contexto')
    teste = FastAPI()
    teste.add_middleware(ResolverEvento)
    vistos = []

    @teste.get('/api/fluxo')
    def fluxo():
        vistos.append(atual.get().slug)

        async def mensagens():
            yield 'data: ' + atual.get().slug + '\n\n'

        def registrar():
            vistos.append(atual.get().slug)

        return StreamingResponse(mensagens(), media_type='text/event-stream', background=BackgroundTask(registrar))

    with TestClient(teste) as c:
        assert c.get(base + '/fluxo').text == 'data: contexto\n\n'
    assert vistos == ['contexto', 'contexto'] and atual.get() is None


def test_exemplo_somente_em_desenvolvimento(app_cliente, monkeypatch):
    from app.importar import exemplo_plataforma

    monkeypatch.setattr(config(), 'login_dev', False)
    with pytest.raises(SystemExit):
        exemplo_plataforma()
    monkeypatch.setattr(config(), 'login_dev', True)
    exemplo_plataforma()
    exemplo_plataforma()
    entrar(app_cliente, matricula='20260001')
    lista = app_cliente.get('/api/eventos').json()
    assert len(lista) == 2 and all(e['papel'] == 'dono' for e in lista)
    assert {e['situacao'] for e in lista} == {'rascunho', 'publicado'}
    publicado = next(e for e in lista if e['situacao'] == 'publicado')
    assert publicado['numeros'] == {'atividades': 6, 'inscritos': 40, 'credenciados': 0}
    assert publicado['fase'] == 'antes'


def test_suap_nao_reutiliza_codigo_ou_estado_do_padrao(app_cliente, monkeypatch):
    from app import suap_sincronia as ss
    c = app_cliente
    monkeypatch.setattr(config(), 'organizacao', 'dona')
    entrar(c, matricula='dona')
    base = criar(c, 'mostra')
    with SessionLocal() as db:
        e = db.scalar(select(Evento).where(Evento.slug == 'mostra'))
        with no_evento(e):
            assert not ss.codigo_evento()
            assert not ss.sincronizar(db)['ok']
            assert ss.estado_atual() is not ss.estado
    assert c.put(base + '/org/configuracoes', json={'suap': {'evento': 9182}}).status_code == 200
    with SessionLocal() as db:
        with no_evento(db.scalar(select(Evento).where(Evento.slug == 'mostra'))):
            assert ss.codigo_evento() == 9182
    assert ss.codigo_evento() == 10301


def test_arquivos_publicacoes_e_marca_nao_atravessam_eventos(app_cliente, monkeypatch):
    from test_configuracoes import _png
    from test_publicacoes import foto

    c = app_cliente
    monkeypatch.setattr(config(), 'organizacao', 'dona')
    entrar(c, matricula='dona')
    a, b = criar(c, 'festival'), criar(c, 'seminario')
    aid = atividade(c, a)
    r = c.post(a + f'/org/atividades/{aid}/arquivos?nome=slides.pdf',
               content=b'%PDF-1.4', headers={'content-type': 'application/pdf'})
    fid = r.json()['materials'][0]['file']
    assert c.get(a + f'/arquivos/{fid}').content == b'%PDF-1.4'
    assert c.get(b + f'/arquivos/{fid}').status_code == 404
    assert c.get(a + f'/marca/logo/{fid}').status_code == 404
    assert c.get(a + f'/publicacoes/fotos/{fid}').status_code == 404
    url = c.post(a + '/org/configuracoes/logo', json={'dados': _png()}).json()['url'][4:]
    assert c.get(a + url).status_code == 200
    assert c.get(b + url).status_code == 404
    r = c.post(a + '/publicacoes', json={'texto': 'Só no festival', 'fotos': [{'dados': foto()}]})
    pid = r.json()['id']
    assert 'Só no festival' not in c.get(b + '/publicacoes').text
    assert c.delete(b + '/publicacoes/' + pid).status_code == 404
    assert 'Só no festival' in c.get(a + '/publicacoes').text
    perfil = c.put(a + '/eu/visual', json={'nome': 'Ana', 'foto': foto()}).json()['photo'][4:]
    assert c.get(b + perfil).status_code == 200


def test_apagar_atividade_so_sem_presenca(app_cliente):
    from app.modelos import Presenca
    c = app_cliente
    p = entrar(c, 'Dona', org=True).json()
    base = criar(c, 'feira-apagar', publicar=False)
    nova = lambda: c.post(base + '/org/atividades', json=dict(titulo='Oficina', tipo='Oficina', data=INICIO, inicio='09:00', fim='10:00')).json()['id']
    a, b = nova(), nova()
    assert c.delete(f'/api/org/atividades/{a}').status_code == 404  # de outro evento
    r = c.post(f'{base}/org/atividades/{a}/arquivos?nome=roteiro.txt', content=b'roteiro', headers={'content-type': 'text/plain'})
    assert r.status_code == 201, r.text
    assert c.delete(f'{base}/org/atividades/{a}').status_code == 204
    with SessionLocal() as db:
        with no_evento(db.scalar(select(Evento).where(Evento.slug == 'feira-apagar'))):
            db.add(Presenca(pessoa_id=p['id'], atividade_id=b, em=datetime(2035, 5, 14, 9)))
            db.commit()
    assert c.delete(f'{base}/org/atividades/{b}').status_code == 409


def test_trocar_o_nome_do_endereco(app_cliente, monkeypatch):
    c = app_cliente
    assert c.post('/api/auth/dev', json={'nome': 'Dona do Endereço', 'matricula': 'dona-endereco'}).status_code == 200
    for s in ('troca-um', 'troca-dois'):
        assert c.post('/api/eventos', json=dict(nome='Feira ' + s, slug=s, inicio=INICIO, fim='2035-05-15')).status_code == 201
    assert c.patch('/api/eventos/troca-um', json={'slug': 'troca-dois'}).status_code == 409
    for ruim in ('novo', 'ab', 'com espaço', '../x'):
        assert c.patch('/api/eventos/troca-um', json={'slug': ruim}).status_code == 422
    r = c.patch('/api/eventos/troca-um', json={'slug': 'troca-tres'})
    assert r.status_code == 200 and r.json()['slug'] == 'troca-tres'
    assert c.get('/api/eventos/troca-um').status_code == 404
    assert c.get('/api/eventos/troca-tres').json()['nome'] == 'Feira troca-um'
    monkeypatch.setattr(config(), 'dominio_base', 'localhost')
    monkeypatch.setattr(config(), 'url_publica', 'http://127.0.0.1:8790')
    assert c.get('/api/plataforma').json()['dominioBase'] == 'localhost:8790'
    c.post('/api/eventos/troca-tres/publicar')
    e = c.get('/api/eventos/troca-tres').json()
    if e['situacao'] == 'publicado':
        assert e['url'] == 'http://troca-tres.localhost:8790/'
