"""Domínio, TLS e integrações sem consultar serviços externos."""
from types import SimpleNamespace

import dns.exception
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app import dominios, integracoes, marca
from app.config import config
from app.db import Base, engine
from app.limite import _hist
from app.rotas import dominios as rotas, integracoes as servicos
from app.seguranca import pessoa_atual
from conftest import EventoNoBanco

CAMINHO = '/api/org/dominio'
ALVO = 'entrada.eventos.com.br'


def como(app, papel):
    app.dependency_overrides[pessoa_atual] = lambda: SimpleNamespace(papel=papel, organiza=papel in ('dono', 'organizacao'))


@pytest.fixture
def painel(monkeypatch):
    _hist.clear()
    Base.metadata.create_all(engine)
    monkeypatch.setattr(config(), 'url_publica', 'https://painel.eventos.com.br')
    monkeypatch.setattr(config(), 'dominio_base', 'evento.edu.br')
    monkeypatch.setattr(config(), 'dominio_alvo', ALVO)
    atual = EventoNoBanco(id=1, slug='feira', padrao=True, dominio_situacao='pendente')
    EventoNoBanco(slug='nome-privado', dominio='reservado.escola.edu.br', dominio_token='secreto', dominio_situacao='conferido')
    app = FastAPI()
    app.include_router(rotas.rota)
    app.include_router(servicos.rota)
    como(app, 'dono')
    dns = {}
    monkeypatch.setattr(dominios, 'consultar', lambda nome, tipo: dns.get((nome, tipo), []))
    with TestClient(app) as cliente:
        yield cliente, atual, dns
    Base.metadata.drop_all(engine)


@pytest.mark.parametrize('invalido', [
    'https://exemplo.org', 'a.com:80', 'a.com/x', 'a.com?x', 'a.com#x', 'x@a.com', '*.a.com', 'a..com',
    'a.com..', '127.0.0.1', '127.1', '0x7f.0x01', '::1', '[::1]', 'localhost', 'x.localhost', 'maquina.local',
    'a.intranet', 'a.internal', 'a.lan', 'servidor', 'a.home.arpa', 'a_b.com', 'a-.com', 'x' * 64 + '.com',
    'painel.eventos.com.br', 'A.PAINEL.EVENTOS.COM.BR.', 'x.evento.edu.br', 'evento.edu.br', ALVO,
])
def test_rejeita_enderecos_invalidos_e_reservados(painel, invalido):
    with pytest.raises(ValueError):
        dominios.normalizar(invalido)


def test_so_dono_muda_e_conflito_nao_identifica_evento(painel):
    c, e, _ = painel
    r = c.put(CAMINHO, json={'dominio': 'reservado.escola.edu.br'})
    assert r.status_code == 409 and 'nome-privado' not in r.text and not e.dominio
    como(c.app, 'organizacao')
    assert c.get(CAMINHO).status_code == 200
    assert c.put(CAMINHO, json={'dominio': 'outro.com'}).status_code == 403
    assert c.delete(CAMINHO).status_code == c.post(CAMINHO + '/conferir').status_code == 403
    como(c.app, 'monitor')
    assert c.get(CAMINHO).status_code == c.get('/api/org/integracoes').status_code == 403
    assert c.post('/api/org/integracoes/google/testar').status_code == 403


def test_dns_exige_os_dois_registros_e_troca_invalida_confirmacao(painel):
    c, e, dns = painel
    salvar = lambda nome: c.put(CAMINHO, json={'dominio': nome}).json()
    conferir = lambda: c.post(CAMINHO + '/conferir').json()
    inicial = salvar(' AÇÃO.Escola.edu.br. ')
    nome = 'xn--ao-siap.escola.edu.br'
    assert inicial['dominio'] == nome
    cn, txt = inicial['registros']
    assert cn['esperado'] == ALVO and cn['nomeRelativo'] == 'xn--ao-siap'
    assert txt['nomeRelativo'] == '_evento.xn--ao-siap' and txt['esperado'] == e.dominio_token
    dns[nome, 'CNAME'] = [ALVO]
    assert conferir()['registros'][1]['situacao'] == 'falta'
    dns[txt['nome'], 'TXT'] = ['errado']
    assert conferir()['registros'][1]['situacao'] == 'diferente' and e.dominio_situacao == 'erro'
    dns[txt['nome'], 'TXT'] = ['errado', e.dominio_token]
    dns[nome, 'CNAME'] = [ALVO + '.invasor.org']
    assert conferir()['situacao'] == 'erro'
    dns[nome, 'CNAME'] = [ALVO]
    assert conferir()['situacao'] == 'conferido' and e.dominio_conferido_em
    assert salvar(nome)['situacao'] == 'conferido' and txt['esperado'] == e.dominio_token
    assert salvar('novo.com')['situacao'] == 'pendente' and e.dominio_token != txt['esperado']
    assert e.dominio_conferido_em is None and e.dominio_erro is None
    assert c.delete(CAMINHO).json()['registros'] == [] and e.dominio_token is None


def test_raiz_precisa_dos_mesmos_ips_e_limite_e_por_evento(painel):
    c, e, dns = painel
    nome = 'feira.com.br'
    dominios.trocar(e, nome)
    dns['_evento.' + nome, 'TXT'] = [e.dominio_token]
    dns[nome, 'A'] = ['192.0.2.2']
    dns[ALVO, 'A'] = ['192.0.2.1', '192.0.2.2']
    conferir = lambda: c.post(CAMINHO + '/conferir').json()
    assert conferir()['situacao'] == 'erro'
    dns[nome, 'A'] = list(reversed(dns[ALVO, 'A']))
    assert conferir()['situacao'] == 'conferido'
    dns[nome, 'AAAA'] = ['2001:db8::1']
    assert conferir()['situacao'] == 'erro'
    dns[ALVO, 'AAAA'] = dns[nome, 'AAAA']
    assert conferir()['situacao'] == 'conferido'
    dominios.trocar(e, 'outro.com')
    assert conferir()['situacao'] == 'erro'
    r = c.post(CAMINHO + '/conferir', headers={'X-Forwarded-For': '192.0.2.3'})
    assert r.status_code == 429 and 'retry-after' in r.headers


def test_nao_confirma_resposta_antiga_ou_falha_dns(painel, monkeypatch):
    c, e, _ = painel
    dominios.trocar(e, 'semana.escola.com')

    def falhar(*args):
        raise dns.exception.Timeout

    monkeypatch.setattr(dominios, 'consultar', falhar)
    assert c.post(CAMINHO + '/conferir').json()['situacao'] == 'erro'

    def mudar(*args):
        dominios.trocar(e, 'novo.escola.com')
        return [], None

    monkeypatch.setattr(dominios, 'diagnosticar', mudar)
    assert c.post(CAMINHO + '/conferir').status_code == 409 and e.dominio_situacao == 'pendente'


def test_tls_sem_dns(painel, monkeypatch):
    c, e, _ = painel
    monkeypatch.setattr(dominios, 'consultar', lambda *_: pytest.fail('TLS consultou DNS'))
    tls = lambda d: c.get('/api/plataforma/tls', params={'domain': d}).status_code
    assert tls('painel.eventos.com.br') == tls('reservado.escola.edu.br') == tls('feira.evento.edu.br') == 200
    e.situacao = 'rascunho'
    dominios.trocar(e, 'pendente.com')
    for nome in ('feira.evento.edu.br', 'desconhecido.evento.edu.br', 'x.feira.evento.edu.br',
                 e.dominio, '127.0.0.1', 'qualquer.com', 'reservado.escola.edu.br:443', ''):
        assert tls(nome) == 403


def test_integracoes_sem_segredos_sem_redirecionar(painel, monkeypatch):
    c, _, _ = painel
    caminho = '/api/org/integracoes'
    monkeypatch.setitem(marca.marca()['login'], 'metodos', {'google': True, 'sigaa': True})
    for campo in ('google_client_id', 'google_client_secret', 'smtp_senha', 'smtp_usuario'):
        monkeypatch.setattr(config(), campo, 'segredo-nao-expor')
    monkeypatch.setattr(config(), 'smtp_host', 'email.escola.com')
    r = c.get(caminho)
    itens = {i['id']: i for i in r.json()}
    assert set(itens) == {'email', 'suap', 'suap-presencas', 'google', 'sigaa', 'cafe', 'microsoft'}
    assert 'segredo-nao-expor' not in r.text and 'email.escola.com' not in r.text
    assert itens['google']['situacao'] == 'pronta' and itens['microsoft']['situacao'] == 'desligada'
    assert itens['sigaa']['quemResolve'] == 'instituicao' and itens['sigaa']['situacao'] == 'falta_configurar'
    chamadas = []

    class Smtp:
        def __init__(self, host, porta, timeout):
            chamadas.append((host, porta))

        def __enter__(self):
            return self

        def __exit__(self, *args):
            pass

        def noop(self):
            chamadas.append('noop')
            return 250, b'segredo-nao-expor'

    monkeypatch.setattr(integracoes.smtplib, 'SMTP', Smtp)
    assert c.post(caminho + '/email/testar', json={'host': '127.0.0.1'}).json()['ok']
    assert chamadas == [('email.escola.com', 587), 'noop']
    assert c.post(caminho + '/qualquer/testar').status_code == 404
    assert not c.post(caminho + '/microsoft/testar').json()['ok']

    def recusar(self, metodo, url):
        assert metodo == 'GET' and url == integracoes.GOOGLE_AUTORIZAR and not self.follow_redirects
        raise OSError('segredo-nao-expor')

    monkeypatch.setattr(integracoes.httpx.Client, 'stream', recusar)
    r = c.post(caminho + '/google/testar?url=http://127.0.0.1', json={'url': 'http://127.0.0.1'})
    assert not r.json()['ok'] and 'segredo-nao-expor' not in r.text


def test_consulta_absoluta_concatena_txt_e_normaliza_cname(monkeypatch):
    def resolver(nome, tipo, lifetime, search):
        assert nome.endswith('.') and lifetime <= 5 and search is False
        if tipo == 'TXT':
            return [SimpleNamespace(strings=[b'cha', b've'])]
        if tipo == 'CNAME':
            return [SimpleNamespace(target=ALVO.upper() + '.')]
        raise dominios.dns.resolver.NoAnswer

    monkeypatch.setattr(dominios.dns.resolver, 'resolve', resolver)
    assert dominios.consultar('_evento.escola.com', 'TXT') == ['chave']
    assert dominios.consultar('escola.com', 'CNAME') == [ALVO]
    assert dominios.consultar('escola.com', 'AAAA') == []


def test_nao_aceita_ip_de_subdominio_sem_delegacao(painel):
    c, e, dns = painel
    dominios.trocar(e, 'delegado.escola.edu.br')
    dns['_evento.' + e.dominio, 'TXT'] = [e.dominio_token]
    dns[e.dominio, 'A'] = dns[ALVO, 'A'] = ['192.0.2.1']
    assert c.post(CAMINHO + '/conferir').json()['situacao'] == 'erro'
    dns[e.dominio, 'SOA'] = [e.dominio]
    r = c.post(CAMINHO + '/conferir').json()
    assert r['situacao'] == 'conferido'
    assert [i['nomeRelativo'] for i in r['registros']] == ['@', '_evento']


def test_raiz_ja_mostra_o_ip_e_registro_antigo_aparece(painel):
    c, e, dns = painel
    dns[ALVO, 'A'] = ['192.0.2.1']
    a = c.put(CAMINHO, json={'dominio': 'feira.com.br'}).json()['registros'][0]
    assert (a['tipo'], a['nomeRelativo'], a['esperado'], a['situacao']) == ('A', '@', ['192.0.2.1'], 'falta')
    _hist.clear()
    c.put(CAMINHO, json={'dominio': 'semana.feira.com.br'})
    dns['semana.feira.com.br', 'A'] = ['203.0.113.9']
    r = c.post(CAMINHO + '/conferir').json()
    assert r['destino'] == ALVO and r['provedor'] is None
    assert (r['registros'][0]['tipo'], r['registros'][0]['situacao'], r['registros'][0]['encontrado']) == ('CNAME', 'diferente', ['203.0.113.9'])


def test_endereco_gratis_na_rede_local_usa_http_e_a_porta(monkeypatch):
    from app import dominios
    from app.config import config
    monkeypatch.setattr(config(), 'dominio_base', '192-168-0-6.sslip.io')
    monkeypatch.setattr(config(), 'url_publica', 'http://192.168.0.6:8790')
    assert dominios.endereco_gratis('ecop') == 'http://ecop.192-168-0-6.sslip.io:8790/'
    monkeypatch.setattr(config(), 'url_publica', 'https://connect.exemplo.br')
    monkeypatch.setattr(config(), 'dominio_base', 'connect.exemplo.br')
    assert dominios.endereco_gratis('ecop') == 'https://ecop.connect.exemplo.br/'


def test_dono_escolhe_entre_subdominio_e_link_do_site(app_cliente, monkeypatch):
    from app.config import config
    from conftest import entrar
    from test_eventos import criar
    monkeypatch.setattr(config(), 'organizacao', 'dona')
    monkeypatch.setattr(config(), 'dominio_base', 'exemplo.org')
    monkeypatch.setattr(config(), 'url_publica', 'https://exemplo.org')
    entrar(app_cliente, 'Dora', matricula='dona')
    criar(app_cliente, 'feira')
    e = app_cliente.get('/api/eventos/feira').json()
    assert e['link'] == 'subdominio' and e['url'] == 'https://feira.exemplo.org/'
    assert app_cliente.patch('/api/eventos/feira', json={'link': 'caminho'}).json()['url'] == 'https://exemplo.org/feira/'
    app_cliente.put('/e/feira/api/org/configuracoes', json={'modulos': {'mapa': True}})  # outra tela não apaga a escolha
    e = app_cliente.get('/api/eventos/feira').json()
    assert e['link'] == 'caminho' and e['urlCaminho'] == 'https://exemplo.org/e/feira/'
    assert app_cliente.patch('/api/eventos/feira', json={'slug': 'painel'}).status_code == 422
    assert app_cliente.patch('/api/eventos/feira', json={'slug': 'feira-nova'}).json()['url'] == 'https://exemplo.org/feira-nova/'
