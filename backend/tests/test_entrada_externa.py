"""Formas de entrar por evento: Google, Microsoft, link por e-mail, SUAP, SIGAA e CAFe; vínculo pelo domínio do
e-mail, matrícula pedida uma vez e a conta do SUAP ligada depois."""
import pytest

from conftest import entrar


@pytest.fixture()
def login(monkeypatch):
    from app import marca
    L = marca.marca()['login']
    monkeypatch.setitem(L, 'metodos', {'instituicao': True, 'email': True, 'google': True, 'microsoft': True,
                                       'sigaa': True, 'cafe': True})
    monkeypatch.setitem(L, 'vinculos', {'escolar.ifrn.edu.br': 'aluno', 'ifrn.edu.br': 'servidor'})
    monkeypatch.setitem(L, 'provedores', {'sigaa': {'sigla': 'UFRN'},
                                          'cafe': {'autorizar': 'https://proxy.cafe.exemplo/authorize',
                                                   'token': 'https://proxy.cafe.exemplo/token',
                                                   'perfil': 'https://proxy.cafe.exemplo/userinfo'}})
    return L


def test_sem_credencial_nao_aparece_e_volta_avisando(app_cliente, login):
    j = app_cliente.get('/api/auth/metodos').json()
    assert j['microsoft'] is False and j['sigaa'] is False and j['cafe'] is False
    r = app_cliente.get('/api/auth/externo/microsoft', follow_redirects=False)
    assert 'login=microsoft-indisponivel' in r.headers['location']


def test_microsoft_leva_para_a_conta_microsoft(app_cliente, login, monkeypatch):
    from app.config import config
    monkeypatch.setattr(config(), 'microsoft_client_id', 'id-ms')
    assert app_cliente.get('/api/auth/metodos').json()['microsoft'] is True
    r = app_cliente.get('/api/auth/externo/microsoft', follow_redirects=False)
    assert r.headers['location'].startswith('https://login.microsoftonline.com/common/oauth2/v2.0/authorize?')
    assert 'client_id=id-ms' in r.headers['location'] and 'etal_externo_estado' in r.headers['set-cookie']


def test_sigaa_precisa_da_chave_da_api(app_cliente, login, monkeypatch):
    from app.config import config
    monkeypatch.setattr(config(), 'sigaa_client_id', 'id-sigaa')
    assert app_cliente.get('/api/auth/metodos').json()['sigaa'] is False
    monkeypatch.setattr(config(), 'sigaa_api_key', 'chave')
    r = app_cliente.get('/api/auth/externo/sigaa', follow_redirects=False)
    assert r.headers['location'].startswith('https://autenticacao.info.ufrn.br/')


def test_provedor_desligado_na_marca_nao_entra(app_cliente, login, monkeypatch):
    from app.config import config
    monkeypatch.setattr(config(), 'cafe_client_id', 'id-cafe')
    monkeypatch.setitem(login, 'metodos', {**login['metodos'], 'cafe': False})
    r = app_cliente.get('/api/auth/externo/cafe', follow_redirects=False)
    assert 'cafe-indisponivel' in r.headers['location']


def test_retorno_com_estado_errado_nao_entra(app_cliente, login, monkeypatch):
    from app.config import config
    monkeypatch.setattr(config(), 'microsoft_client_id', 'id-ms')
    r = app_cliente.get('/api/auth/externo/microsoft/retorno', params={'code': 'x', 'state': 'y'}, follow_redirects=False)
    assert 'login=erro' in r.headers['location']


def test_vinculo_pelo_dominio_do_email(login):
    from app import marca
    assert marca.vinculo_do_email('ana@escolar.ifrn.edu.br') == 'aluno'
    assert marca.vinculo_do_email('prof@ifrn.edu.br') == 'servidor'
    assert marca.vinculo_do_email('ana@gmail.com') is None


def test_perfis_de_cada_provedor(login):
    from app.rotas.entrada_externa import dados_do_perfil
    s = dados_do_perfil('sigaa', {'login': 'ana.souza', 'nome-pessoa': 'Ana  Souza', 'email': 'ana@ufrn.br'})
    assert s['matricula'] == 'UFRN-ana.souza' and s['nome'] == 'Ana Souza'
    c = dados_do_perfil('cafe', {'email': 'bia@ufpb.br', 'name': 'Bia', 'eduPersonAffiliation': ['student@ufpb.br']})
    assert c['vinculo'] == 'aluno'
    m = dados_do_perfil('microsoft', {'email': 'Caio@escolar.ifrn.edu.br', 'name': 'Caio'})
    assert m['email'] == 'caio@escolar.ifrn.edu.br' and m['vinculo'] == 'aluno'


def test_conta_externa_vira_visitante_com_vinculo(app_cliente, login):
    from app.db import SessionLocal
    from app.rotas.entrada_externa import pessoa_externa
    with SessionLocal() as db:
        p = pessoa_externa('microsoft', {'email': 'prof@ifrn.edu.br', 'name': 'Prof'}, db)
        assert p.tipo == 'visitante' and p.vinculo == 'servidor'
        assert pessoa_externa('microsoft', {'email': 'PROF@ifrn.edu.br'}, db).id == p.id
        assert pessoa_externa('microsoft', {'name': 'Sem e-mail'}, db) is None


def test_google_comum_fica_visitante_e_o_escolar_vira_aluno(app_cliente, login):
    from app.db import SessionLocal
    from app.rotas.auth import _pessoa_google
    with SessionLocal() as db:
        assert _pessoa_google({'email': 'a@gmail.com', 'email_verified': True}, db).vinculo is None
        assert _pessoa_google({'email': 'b@escolar.ifrn.edu.br', 'email_verified': True}, db).vinculo == 'aluno'


def test_matricula_pedida_uma_vez(app_cliente, login, monkeypatch):
    monkeypatch.setitem(login, 'pedirMatricula', {'ligado': True, 'rotulo': 'Matrícula', 'para': []})
    r = app_cliente.post('/api/auth/visitante', json={'nome': 'Bia Souza', 'email': 'bia@example.com', 'cidade': 'Natal'})
    assert r.status_code == 202, r.text
    assert app_cliente.get('/api/eu').json()['pedirMatricula'] == {'rotulo': 'Matrícula'}
    assert app_cliente.put('/api/eu/matricula', json={'matricula': '2023 1'}).status_code == 422
    assert app_cliente.put('/api/eu/matricula', json={'matricula': '20231094'}).status_code == 200
    assert app_cliente.get('/api/eu').json()['pedirMatricula'] is None


def test_matricula_so_para_quem_o_evento_escolheu(app_cliente, login, monkeypatch):
    monkeypatch.setitem(login, 'pedirMatricula', {'ligado': True, 'para': ['aluno']})
    entrar(app_cliente, 'Visitante')
    assert app_cliente.get('/api/eu').json()['pedirMatricula'] is None


def test_ligar_o_suap_na_conta_de_quem_entrou_pelo_google(app_cliente, login):
    from app.db import SessionLocal
    from app.modelos import Pessoa
    from app.rotas.auth import ContaJaLigada, _pessoa_google, _pessoa_suap
    with SessionLocal() as db:
        g = _pessoa_google({'email': 'ana@gmail.com', 'email_verified': True, 'name': 'Ana'}, db)
        p = _pessoa_suap({'identificacao': '2023001', 'nome_usual': 'Ana Souza'}, db, None, g)
        assert p.id == g.id and p.tipo == 'suap' and p.matricula == '2023001' and p.email == 'ana@gmail.com'
        outro = Pessoa(tipo='visitante', email='caio@gmail.com', nome='Caio')
        db.add(outro)
        db.commit()
        with pytest.raises(ContaJaLigada):
            _pessoa_suap({'identificacao': '2023001'}, db, None, outro)


def test_ligar_pede_o_estado_do_suap(app_cliente, login, monkeypatch):
    from app.config import config
    monkeypatch.setattr(config(), 'suap_client_id', 'id-suap')
    r = app_cliente.get('/api/auth/suap', params={'ligar': True}, follow_redirects=False)
    assert 'etal_oauth_ligar' in r.headers.get('set-cookie', '')
