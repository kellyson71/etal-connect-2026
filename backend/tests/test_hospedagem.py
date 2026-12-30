"""Domínio próprio na Vercel, com a API dela simulada: cadastra só com o DNS certo e só confirma o que abre."""
import httpx
import pytest

from app import dominios, hospedagem
from app.config import config
from app.limite import _hist
from app.rotas import dominios as rotas
from test_dominios import ALVO, CAMINHO, painel  # noqa: F401

NOME = 'semana.escola.edu.br'


@pytest.fixture
def vercel(painel, monkeypatch):  # noqa: F811
    c, e, dns = painel
    for campo, valor in (('vercel_projeto', 'prj'), ('vercel_equipe', 'time'), ('vercel_token', 'segredo-nao-expor')):
        monkeypatch.setattr(config(), campo, valor)
    v = type('V', (), dict(cadastrados={}, pedidos=[], abertos=set(), recusa=None))()

    def pedir(metodo, caminho, **dados):
        v.pedidos.append((metodo, caminho.split('/projects/prj')[1]))
        if v.recusa:
            return v.recusa, {'error': {'code': 'x'}}
        nome = caminho.split('/domains/')[1].split('/')[0] if '/domains/' in caminho else dados['json']['name']
        if metodo == 'DELETE':
            return (200 if v.cadastrados.pop(nome, None) else 404), {}
        if metodo == 'POST' and not caminho.endswith('/verify'):
            v.cadastrados[nome] = {'name': nome, 'verified': True}
        return (200, v.cadastrados[nome]) if nome in v.cadastrados else (404, {})

    monkeypatch.setattr(hospedagem, '_pedir', pedir)
    monkeypatch.setattr(hospedagem, 'abre', lambda nome: nome in v.abertos)

    def apontar(nome):
        r = c.put(CAMINHO, json={'dominio': nome})
        assert r.status_code == 200
        dns[nome, 'CNAME'], dns['_evento.' + nome, 'TXT'] = [ALVO], [e.dominio_token]

    def conferir():
        _hist.clear()
        return c.post(CAMINHO + '/conferir').json()

    return c, e, dns, v, apontar, conferir


def test_cadastra_depois_do_dns_e_so_confirma_quando_abre(vercel):
    c, e, dns, v, apontar, conferir = vercel
    c.put(CAMINHO, json={'dominio': NOME})
    assert conferir()['situacao'] == 'erro' and not v.pedidos  # sem DNS, nada chega à Vercel
    apontar(NOME)
    r = conferir()
    assert v.cadastrados and r['situacao'] == 'erro' and r['erro'] == hospedagem.LIGANDO
    assert all(x['situacao'] == 'ok' for x in r['registros']) and e.ajustes['hospedado'] == NOME
    v.abertos.add(NOME)
    r = conferir()
    assert r['situacao'] == 'conferido' and r['erro'] is None
    assert sum(m == 'POST' for m, _ in v.pedidos) == 1
    assert 'segredo-nao-expor' not in c.get(CAMINHO).text and 'segredo-nao-expor' not in repr(config())


def test_trocar_e_remover_retiram_so_o_que_o_sistema_cadastrou(vercel):
    c, e, _, v, apontar, conferir = vercel
    apontar(NOME)
    conferir()
    c.put(CAMINHO, json={'dominio': NOME})
    assert NOME in v.cadastrados and e.ajustes['hospedado'] == NOME
    apontar('outro.escola.edu.br')
    assert NOME not in v.cadastrados and 'hospedado' not in e.ajustes
    conferir()
    assert c.delete(CAMINHO).status_code == 200 and not v.cadastrados
    v.cadastrados['manual.escola.edu.br'] = {'verified': True}  # posto à mão no projeto
    apontar('manual.escola.edu.br')
    conferir()
    c.delete(CAMINHO)
    assert 'manual.escola.edu.br' in v.cadastrados


def test_dominio_de_outra_conta_mostra_o_registro_que_falta(vercel):
    *_, v, apontar, conferir = vercel
    apontar(NOME)
    v.cadastrados[NOME] = {'verified': False, 'verification': [{'type': 'TXT', 'domain': '_vercel.escola.edu.br', 'value': 'vc=1'}]}
    r = conferir()
    novo = r['registros'][-1]
    assert r['situacao'] == 'erro' and r['erro'] == hospedagem.PROVAR
    assert (novo['tipo'], novo['nomeRelativo'], novo['esperado'], novo['situacao']) == ('TXT', '_vercel', 'vc=1', 'falta')


@pytest.mark.parametrize('codigo, frase', [(403, 'SEM_LIBERAR'), (409, 'OCUPADO'), (500, 'FORA')])
def test_recusa_da_vercel_nao_confirma(vercel, codigo, frase):
    _, e, _, v, apontar, conferir = vercel
    apontar(NOME)
    v.recusa, v.abertos = codigo, {NOME}
    assert conferir()['erro'] == getattr(hospedagem, frase) and not (e.ajustes or {}).get('hospedado')


def test_sem_token_vale_o_que_foi_ligado_a_mao(vercel, monkeypatch):
    c, e, _, v, apontar, conferir = vercel
    monkeypatch.setattr(config(), 'vercel_token', '')
    apontar(NOME)
    assert conferir()['erro'] == hospedagem.SEM_LIBERAR
    v.abertos.add(NOME)
    assert conferir()['situacao'] == 'conferido'
    c.delete(CAMINHO)
    assert not v.pedidos


def test_dominio_trocado_durante_o_cadastro_nao_fica_na_vercel(vercel, monkeypatch):
    c, e, _, v, apontar, _ = vercel
    apontar(NOME)
    original = hospedagem.ligar

    def ligar(nome):
        saida = original(nome)
        dominios.trocar(e, 'novo.escola.edu.br')
        return saida

    monkeypatch.setattr(rotas.hospedagem, 'ligar', ligar)
    _hist.clear()
    assert c.post(CAMINHO + '/conferir').status_code == 409 and not v.cadastrados


def test_ips_fixos_na_raiz(vercel, monkeypatch):
    c, e, dns, v, _, conferir = vercel
    monkeypatch.setattr(config(), 'dominio_ips', '192.0.2.1, 192.0.2.2')
    a = c.put(CAMINHO, json={'dominio': 'feira.com.br'}).json()['registros'][0]
    assert (a['tipo'], a['esperado']) == ('A', ['192.0.2.1'])
    dns['_evento.feira.com.br', 'TXT'] = [e.dominio_token]
    v.abertos.add('feira.com.br')
    for ips, certo in ((['192.0.2.2'], True), (['192.0.2.1', '192.0.2.2'], True), (['192.0.2.1', '203.0.113.1'], False)):
        dns['feira.com.br', 'A'] = ips
        assert (conferir()['situacao'] == 'conferido') is certo


def test_so_abre_com_a_resposta_deste_sistema(monkeypatch):
    respostas = {'certo.com': httpx.Response(200, json={'dominioBase': ''}), 'outro.com': httpx.Response(200, text='<html>'),
                 'fora.com': httpx.Response(404, json={'dominioBase': ''}), 'vai.com': httpx.Response(308, headers={'location': 'https://certo.com'})}

    def get(url, timeout, follow_redirects):
        assert url.startswith('https://') and not follow_redirects
        nome = url.split('/')[2]
        if nome not in respostas:
            raise httpx.ConnectError('certificado')
        return respostas[nome]

    monkeypatch.setattr(hospedagem.httpx, 'get', get)
    assert [hospedagem.abre(n) for n in (*respostas, 'sem-https.com')] == [True, False, False, False, False]


def test_links_saem_com_o_endereco_por_onde_a_pessoa_entrou(app_cliente, monkeypatch):
    from starlette.requests import Request

    from app.evento_atual import _caminho, no_evento
    from app.seguranca import publica
    from conftest import EventoNoBanco
    from app.db import SessionLocal
    from app.modelos import Evento
    monkeypatch.setattr(config(), 'url_publica', 'https://eventos.org')
    monkeypatch.setattr(config(), 'dominio_base', 'eventos.org')
    slug = EventoNoBanco(slug='feira', dominio=NOME, dominio_situacao='conferido').slug
    with SessionLocal() as db:
        e = db.query(Evento).filter_by(slug=slug).one()

        def link(host, caminho):
            pedido = Request({'type': 'http', 'method': 'GET', 'scheme': 'https', 'path': '/', 'query_string': b'',
                              'server': ('x', 443), 'headers': [(b'host', host.encode())]})
            with no_evento(e, caminho):
                return publica(pedido)

        assert link(NOME, '') == f'https://{NOME}'
        assert link('feira.eventos.org', '') == 'https://feira.eventos.org'
        assert link('eventos.org', '/e/feira') == link('invasor.org', '/e/feira') == 'https://eventos.org/e/feira'
        e.dominio_situacao = 'erro'
        assert link(NOME, '/e/feira') == 'https://eventos.org/e/feira'
        db.rollback()
    assert _caminho.get() is None
