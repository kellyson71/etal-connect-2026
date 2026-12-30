"""Credenciais por evento, retorno dos provedores e entrada de apresentação."""
import base64
import html
import re
import secrets
import socket
from urllib.parse import parse_qs, urlsplit

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app import credenciais
from app.config import Config, config
from app.db import SessionLocal
from app.evento_atual import no_evento
from app.main import app
from app.modelos import Credencial, Evento, Participacao, Pessoa
from app.modelos_passe import Passe
from conftest import entrar
from test_eventos import criar, INICIO

BASE = '/e/feira/api'
ORG = BASE + '/org'
URL = ORG + '/credenciais'
ACESSO = dict(clientId='evento-12345678', clientSecret='segredo-privado-987')
CAFE = dict(ACESSO, autorizar='https://login.escola.edu.br/auth', token='https://login.escola.edu.br/token',
            perfil='https://login.escola.edu.br/perfil')
CHAVE = base64.urlsafe_b64encode(secrets.token_bytes(32)).decode()


@pytest.fixture
def feira(app_cliente, monkeypatch):
    monkeypatch.setattr(config(), 'organizacao', 'dona')
    entrar(app_cliente, 'Dora', matricula='dona')
    criar(app_cliente, 'feira')
    assert app_cliente.put(ORG + '/configuracoes', json={'login': {'instituicao': 'IFAL',
                           'metodos': {'sigaa': True, 'cafe': True}}}).status_code == 200
    return app_cliente


@pytest.fixture
def cofre(feira, monkeypatch):
    """Sem a biblioteca opcional, exercita as rotas com referências opacas em memória."""
    monkeypatch.setattr(config(), 'chave_credenciais', CHAVE)
    if not credenciais.Fernet:
        valores = {}

        class Referencias:
            def encrypt(self, valor):
                chave = secrets.token_hex(32).encode()
                valores[chave] = valor
                return chave

            def decrypt(self, chave):
                return valores[chave]

        monkeypatch.setattr(credenciais, 'cifra', Referencias)
    return feira


def test_falta_chave_dependencia_validacao_e_permissoes(feira, monkeypatch):
    c = feira
    url = URL + '/google'
    monkeypatch.setattr(config(), 'chave_credenciais', '')
    r = c.put(url, json=ACESSO)
    assert r.status_code == 503 and 'ETAL_CHAVE_CREDENCIAIS' in r.text
    assert ACESSO['clientSecret'] not in r.text
    for papel in ('organizacao', 'monitor'):
        c.post(ORG + '/equipe', json=dict(identificador=papel, papel=papel))
        p = TestClient(app)
        entrar(p, matricula=papel)
        assert p.get(URL).status_code == p.delete(url).status_code == p.put(url, json=ACESSO).status_code == 403
    for destino, corpo in [(url, {'clientSecret': ACESSO['clientSecret']}), (url, dict(ACESSO, apiKey='sobra')),
                            (URL + '/suap', dict(ACESSO, url='https://localhost')), (URL + '/sigaa', ACESSO),
                            (ORG + '/configuracoes', {'login': ACESSO})]:
        r = c.put(destino, json=corpo)
        assert r.status_code == 422 and ACESSO['clientSecret'] not in r.text
    monkeypatch.setattr(config(), 'chave_credenciais', CHAVE)
    r = c.put(url, json=ACESSO)
    if not credenciais.Fernet:
        assert r.status_code == 503 and 'cryptography' in r.text
        assert not any(x['configurada'] for x in c.get(URL).json())
    else:
        assert r.status_code == 200
        with SessionLocal() as db, no_evento(db.scalar(select(Evento).where(Evento.slug == 'feira'))):
            bruto = db.get(Credencial, 'google').cifrada
            assert ACESSO['clientSecret'].encode() not in bruto
            assert ACESSO['clientSecret'].encode() in credenciais.Fernet(CHAVE).decrypt(bruto)
        monkeypatch.setattr(config(), 'chave_credenciais', 'invalida')
        assert c.get(URL).status_code == 503


def test_credenciais_isoladas_sem_segredos_e_retorno(cofre, monkeypatch):
    c = cofre
    outra = criar(c, 'outra')
    monkeypatch.setattr(config(), 'google_client_id', 'cliente-do-servidor')
    for nome in ('suap', 'google', 'microsoft', 'sigaa'):
        dados = dict(ACESSO, apiKey='chave-privada-123') if nome == 'sigaa' else ACESSO
        r = c.put(URL + '/' + nome, json=dados)
        assert r.status_code == 200 and r.json()['configurada']
        assert set(r.json()) == {'provedor', 'configurada', 'clientId', 'atualizadaEm', 'retorno'}
        assert r.json()['clientId'] != ACESSO['clientId'] and 'segredo' not in r.text and 'privada' not in r.text
        caminho = nome if nome in ('suap', 'google') else 'externo/' + nome
        assert r.json()['retorno'] == 'http://testserver/api/auth/' + caminho + '/retorno'
    for caminho in ('/org/credenciais', '/org/integracoes', '/org/configuracoes', '/plataforma/entradas',
                    '/auth/metodos', '/marca', '/pagina'):
        r = c.get(BASE + caminho)
        assert r.status_code == 200
        assert 'segredo' not in r.text and 'privada' not in r.text and ACESSO['clientId'] not in r.text
    assert not any(x['configurada'] for x in c.get(outra + '/org/credenciais').json())
    assert c.delete(outra + '/org/credenciais/google').status_code == 404
    assert c.post('/api/eventos/feira/duplicar', json=dict(nome='Outra feira', inicio=INICIO)).status_code == 201
    assert not any(x['configurada'] for x in c.get('/e/outra-feira/api/org/credenciais').json())
    assert c.get(BASE + '/auth/metodos').json()['pagina']
    assert c.get(BASE + '/plataforma/entradas').json()['microsoft']
    assert not c.get(outra + '/plataforma/entradas').json()['microsoft']
    inicio = BASE + '/auth/google'
    url = c.get(inicio, follow_redirects=False).headers['location']
    assert ACESSO['clientId'] in url and 'segredo' not in url
    with SessionLocal() as db:
        assert 'segredo' not in str(db.scalar(select(Passe.dados)))
    assert c.delete(URL + '/google').status_code == 204
    assert 'cliente-do-servidor' in c.get(inicio, follow_redirects=False).headers['location']
    assert c.put(ORG + '/configuracoes', json={'login': {'instituicao': 'IFPE'}}).status_code == 200
    assert not c.get(BASE + '/auth/metodos').json()['pagina']
    assert {i['provedor'] for i in c.get(URL).json() if i['configurada']} == {'microsoft', 'sigaa'}


def _estado(p, caminho):
    r = p.get(BASE + '/auth/' + caminho, follow_redirects=False)
    assert r.status_code == 302 and ACESSO['clientSecret'] not in r.headers['location']
    return parse_qs(urlsplit(r.headers['location']).query)['state'][0]


def _voltar(p, caminho, estado):
    return p.get('/api/auth/' + caminho + '/retorno', params={'code': 'codigo', 'state': estado}, follow_redirects=False)


def test_troca_de_codigo_no_evento_de_origem(cofre, monkeypatch):
    chamadas = []

    async def enviar(self, request, **kwargs):
        chamadas.append(request)
        if request.method == 'POST':
            assert parse_qs(request.content.decode())['client_secret'] == [ACESSO['clientSecret']]
            return httpx.Response(200, request=request, json=dict(access_token='token'))
        return httpx.Response(200, request=request, json=dict(identificacao='2023001', login='login',
                              email='ana@example.com', email_verified=True, name='Ana'))

    monkeypatch.setattr(httpx.AsyncClient, 'send', enviar)
    monkeypatch.setattr(config(), 'suap_client_id', 'servidor')
    for caminho in ('suap', 'externo/sigaa', 'google', 'externo/microsoft'):
        p = TestClient(app)
        nome = caminho.split('/')[-1]
        dados = dict(ACESSO, apiKey='chave-evento') if nome == 'sigaa' else ACESSO
        url = URL + '/' + nome
        assert cofre.put(url, json=dados).status_code == 200
        estado = _estado(p, caminho)
        assert cofre.put(url, json=dados).status_code == 200
        assert _voltar(p, caminho, estado).status_code == 403
        r = _voltar(p, caminho, _estado(p, caminho))
        assert r.headers['location'] == '/e/feira/?login=ok'
        if nome == 'suap':
            assert chamadas[-2].url == 'https://suap.ifal.edu.br/o/token/'
            assert chamadas[-1].url == 'https://suap.ifal.edu.br/api/eu/'
            assert p.get(BASE + '/eu').json()['person']['matricula'] == 'IFAL-2023001'
        if nome == 'sigaa':
            assert chamadas[-1].headers['x-api-key'] == 'chave-evento'
    assert len(chamadas) == 8


def test_cafe_recusa_rede_interna_na_gravacao_e_no_uso(cofre, monkeypatch):
    url = URL + '/cafe'
    ips = ['93.184.216.34']
    monkeypatch.setattr(socket, 'getaddrinfo', lambda *args, **kwargs: [(0, 0, 0, '', (ip, 443)) for ip in ips])
    for ruim in ('http://escola.com', 'https://127.0.0.1', 'https://8.8.8.8', 'https://[::1]', 'https://localhost',
                 'https://usuario@escola.org', 'https://intra.local', 'https://servidor', 'https://a.internal',
                 'https://escola.org\\@localhost', 'https://escola.org/#xxx', 'https://0x7f000001'):
        r = cofre.put(url, json=dict(CAFE, perfil=ruim))
        assert r.status_code == 422 and 'segredo' not in r.text
    for ip in ('::1', '10.0.0.3', '169.254.169.254', '::ffff:127.0.0.1', '192.168.0.2', '100.64.0.1'):
        ips.append(ip)
        assert cofre.put(url, json=CAFE).status_code == 422
        ips.pop()
    assert cofre.put(url, json=CAFE).status_code == 200
    p = TestClient(app)
    estado = _estado(p, 'externo/cafe')
    ips.append('127.0.0.1')
    assert p.get(BASE + '/auth/externo/cafe', follow_redirects=False).status_code == 422
    assert cofre.post(ORG + '/integracoes/cafe/testar').status_code == 422
    assert _voltar(p, 'externo/cafe', estado).status_code == 422
    ips.pop()

    async def enviar(self, request, **kwargs):
        assert request.url.host == ips[0] and request.headers['host'] == 'login.escola.edu.br'
        assert request.extensions['sni_hostname'] == 'login.escola.edu.br' and not self.follow_redirects
        if request.method == 'POST':
            return httpx.Response(200, request=request, json={'access_token': 'acesso'})
        return httpx.Response(200, request=request, json=dict(email='dona@example.com', name='Dora', affiliation='staff'))

    monkeypatch.setattr(httpx.AsyncClient, 'send', enviar)
    monkeypatch.setattr(config(), 'organizacao', 'dona,dona@example.com')
    assert _voltar(p, 'externo/cafe', _estado(p, 'externo/cafe')).headers['location'].endswith('login=ok')
    assert not p.get('/api/plataforma').json()['podeCriar']
    assert p.get('/api/org/resumo').status_code == 403


def test_simulacao_exige_desenvolvimento(feira, monkeypatch):
    with pytest.raises(RuntimeError, match='ETAL_LOGIN_DEV'):
        Config(_env_file=None, login_dev=False, simular_entradas=True)
    assert feira.get('/api/auth/simulada').status_code == 404
    monkeypatch.setattr(config(), 'simular_entradas', True)
    monkeypatch.setattr(config(), 'login_dev', False)
    assert feira.get('/api/auth/simulada').status_code == 404
    assert not feira.get(BASE + '/auth/metodos').json()['google']


def _escolha(p, url):
    pagina = p.get(url)
    assert 'Escolha uma conta' in pagina.text
    assert 'google' not in pagina.text.lower()
    links = re.findall('href="([^"]+)"', pagina.text)
    assert len(links) == 3
    return '/api/auth/simulada' + html.unescape(links[0])


def test_simulacao_isolada_sem_acesso_a_equipe(feira, monkeypatch):
    monkeypatch.setattr(config(), 'simular_entradas', True)
    monkeypatch.setattr(config(), 'organizacao', 'dona,ana@exemplo.test')
    p = TestClient(app, follow_redirects=False)
    feira.post(ORG + '/equipe', json={'identificador': 'ana@exemplo.test'})
    convite = feira.post(ORG + '/convites', json={'papel': 'organizacao'}).json()['url']
    volta = urlsplit(convite).path.lstrip('/')
    metodos = p.get(BASE + '/auth/metodos').json()
    assert metodos['pagina'] is False  # na apresentação, o SUAP continua pedindo matrícula e senha
    assert all(metodos[k] for k in ('instituicao', 'google', 'sigaa', 'microsoft', 'cafe'))
    for caminho in ('suap', 'google', 'externo/sigaa', 'externo/microsoft', 'externo/cafe'):
        url = p.get(BASE + '/auth/' + caminho, params={'volta': volta}).headers['location']
        assert url.startswith('/api/auth/simulada?')
        with SessionLocal() as db:
            assert volta.split('/')[-1] not in str(db.scalar(select(Passe.dados)))
        escolha = _escolha(p, url)
        assert 'login=erro' in TestClient(app, follow_redirects=False).get(escolha).headers['location']
        assert p.get(escolha).headers['location'] == '/e/feira/' + volta + '?login=ok'
        assert 'login=erro' in p.get(escolha).headers['location']
        conta = p.get('/api/plataforma').json()
        assert not conta['podeCriar'] and not conta['administra'] and conta['pessoa']['email'].endswith('@exemplo.test')
        assert p.get(ORG + '/equipe').status_code == 403
        assert p.post('/api/convites/' + volta.split('/')[-1] + '/aceitar').status_code == 403
    assert p.get(BASE + '/auth/suap?ligar=true').status_code == 403
    with SessionLocal() as db:
        pid = conta['pessoa']['id']
        assert not db.get(Participacao, pid)
        db.add(Pessoa(tipo='visitante', nome='Dora', email='dora@example.com', email_confirmado=True))
        db.commit()
    monkeypatch.setattr(config(), 'smtp_host', 'smtp.escola.org')
    assert p.post(BASE + '/auth/visitante', json=dict(email='dora@example.com', nome='Dora')).json()['entrou']
    assert p.get('/api/plataforma').json()['pessoa']['email'].endswith('@exemplo.test')
    monkeypatch.setattr(config(), 'google_client_id', 'real')
    monkeypatch.setattr(config(), 'google_client_secret', 'secreto')
    assert p.get(BASE + '/auth/google').headers['location'].startswith('https://accounts.google.com/')


def test_passe_simulado_exige_o_navegador_do_dominio(feira, monkeypatch):
    monkeypatch.setattr(config(), 'simular_entradas', True)
    monkeypatch.setattr(config(), 'dominio_base', 'escola.edu.br')
    monkeypatch.setattr(config(), 'url_publica', 'https://sede.org')
    p = TestClient(app, follow_redirects=False, base_url='https://sede.org')
    inicial = p.get('https://feira.escola.edu.br/api/auth/google?volta=inscricao').headers['location']
    pagina = p.get(inicial).headers['location']
    passe = p.get(_escolha(p, pagina)).headers['location']
    assert passe.startswith('https://feira.escola.edu.br/api/auth/passe?t=')
    assert TestClient(app).get(passe).status_code == 403
    assert p.get(passe).headers['location'] == '/inscricao?login=ok'
    assert p.get(passe).status_code == 403


def test_exemplo_nao_assume_conta_real_com_o_mesmo_endereco(feira, monkeypatch):
    monkeypatch.setattr(config(), 'simular_entradas', True)
    with SessionLocal() as db:
        pessoa = Pessoa(tipo='visitante', nome='Pessoa real', email='ana@exemplo.test', email_confirmado=True)
        db.add(pessoa)
        db.commit()
    p = TestClient(app, follow_redirects=False)
    escolha = _escolha(p, p.get(BASE + '/auth/google').headers['location'])
    assert p.get(escolha).status_code == 409
    assert p.get('/api/plataforma').json()['pessoa'] is None
    with SessionLocal() as db:
        assert db.get(Pessoa, pessoa.id).nome == 'Pessoa real'


def test_erro_do_provedor_nao_expoe_segredo(cofre, monkeypatch, capsys, caplog):
    async def interromper(self, request, **kwargs):
        raise httpx.ConnectError(ACESSO['clientSecret'])

    monkeypatch.setattr(httpx.AsyncClient, 'send', interromper)
    assert cofre.put(URL + '/google', json=ACESSO).status_code == 200
    p = TestClient(app)
    r = _voltar(p, 'google', _estado(p, 'google'))
    assert 'indisponivel' in r.headers['location']
    captura = capsys.readouterr()
    assert ACESSO['clientSecret'] not in str(r.headers) + r.text + captura.out + captura.err + caplog.text


def test_suap_de_evento_com_dominio_proprio(cofre, monkeypatch):
    monkeypatch.setattr(config(), 'dominio_base', 'escola.edu.br')
    monkeypatch.setattr(config(), 'url_publica', 'https://eventos.org')
    monkeypatch.setattr(config(), 'suap_client_id', 'id-do-servidor')
    monkeypatch.setattr(config(), 'suap_client_secret', 'segredo-do-servidor')
    assert cofre.put(URL + '/suap', json=ACESSO).status_code == 200
    p = TestClient(app, base_url='https://eventos.org', follow_redirects=False)
    url = p.get('https://feira.escola.edu.br/api/auth/suap').headers['location']
    assert url.startswith('https://eventos.org/api/auth/passe/iniciar?')
    resposta = p.get(url).headers['location']
    assert resposta.startswith('https://suap.ifal.edu.br/o/authorize/')
    campos = parse_qs(urlsplit(resposta).query)
    assert campos['client_id'] == [ACESSO['clientId']]
    assert campos['redirect_uri'] == ['https://eventos.org/api/auth/suap/retorno']
    assert 'segredo' not in resposta
    with SessionLocal() as db:
        assert 'segredo' not in str(db.scalar(select(Passe.dados)))


def test_senha_de_teste_so_vale_para_conta_inventada_em_desenvolvimento(app_cliente, monkeypatch):
    chamadas = []

    async def recusar(self, request, **kwargs):
        chamadas.append(str(request.url))
        return httpx.Response(401, request=request, json={})

    monkeypatch.setattr(httpx.AsyncClient, 'send', recusar)
    with SessionLocal() as db:
        db.add_all([Pessoa(tipo='dev', matricula='70010001', nome='Helena'), Pessoa(tipo='suap', matricula='70010002', nome='Real')])
        db.commit()
    entrar = lambda m, s: TestClient(app).post('/api/auth/suap/senha', json={'matricula': m, 'senha': s}).status_code
    monkeypatch.setattr(config(), 'login_dev', True)
    monkeypatch.setattr(config(), 'senha_homologacao', '')
    assert entrar('70010001', '70010001') == 200 and not chamadas
    assert entrar('70010001', 'outra') == 401
    assert entrar('70010002', '70010002') == 401
    monkeypatch.setattr(config(), 'login_dev', False)
    assert entrar('70010001', '70010001') == 401
    assert len(chamadas) == 3


def test_chave_do_perfil_vai_para_o_evento(cofre):
    c = cofre
    conta = '/api/plataforma/conta/chaves'
    assert c.post(URL + '/google/da-conta').status_code == 404
    r = c.put(conta + '/google', json=ACESSO)
    assert r.status_code == 200 and r.json()['configurada'] and ACESSO['clientSecret'] not in r.text
    assert c.put(conta + '/sigaa', json=ACESSO).status_code == 422
    r = c.post(URL + '/google/da-conta')
    assert r.status_code == 200 and r.json()['clientId'] == '****5678'
    outra = TestClient(app)
    entrar(outra, 'Zeca', matricula='zeca')
    assert not any(x['configurada'] for x in outra.get(conta).json())
    assert c.delete(conta + '/google').status_code == 204
    assert next(x for x in c.get(URL).json() if x['provedor'] == 'google')['configurada']
