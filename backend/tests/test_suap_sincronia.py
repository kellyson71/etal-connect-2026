"""Repasse ao SUAP contra um SUAP falso que devolve o HTML no formato do real (levantado em 02/12/2026)."""
from datetime import date, datetime
from urllib.parse import parse_qsl

import httpx
import pytest

from app import suap_sincronia as ss
from app.modelos import Atividade, Configuracao, Pessoa, Presenca, SuapEnvio
from conftest import entrar

EV, TP = 10301, 28895
import copy

ESTADO0 = copy.deepcopy(ss.estado)


@pytest.fixture(autouse=True)
def estado_limpo():
    ss.estado.clear()
    ss.estado.update(copy.deepcopy(ESTADO0))
    yield


class SuapFalso:
    """Participantes do evento (25 por página) e listas de presença dos minicursos (25 por página)."""

    def __init__(self):
        self.part = {}      # id → dict(nome, email, mat, insc, pres)
        self.listas = {}    # atividade → {id: marcado}
        self.logado = True
        self.chamadas = []
        self.captcha = False
        self.logins = 0
        self.vagas = {}     # atividade → limite de inscritos

    def card(self, i, p):
        st = lambda ok, sim, nao: f'<span class="status status-{"success" if ok else "error"}">{sim if ok else nao}</span>'
        vinc = f'<a href="/edu/aluno/{p["mat"]}/">{p["nome"]}</a>' if p['mat'] else p['nome']
        return (f'<div class="general-box">{st(p["insc"], "Inscrição confirmada", "Inscrição não confirmada")}'
                f'{st(p["pres"], "Presença confirmada", "Presença não confirmada")}'
                f'<span class="status status-error">Certificado não enviado</span>'
                f'<div class="custom-checkbox"><input type="checkbox" name="ids" value="{i}"></div>'
                f'<h4 class="title"><a href="/eventos/exibir_informacoes_participante/{i}/">{p["nome"]}</a></h4>'
                f'<ul class="action-bar"><li><a href="/eventos/editar_participante/{i}/">Editar</a></li></ul>'
                f'<dl><dt>Tipo de participante:</dt><dd>Participante</dd><dt>E-mail:</dt><dd>{p["email"]} Copiar</dd>'
                f'<dt>CPF:</dt><dd>000.000.000-00 Copiar</dd><dt>Vínculo:</dt><dd>{vinc}</dd></dl></div>')

    def __call__(self, req: httpx.Request) -> httpx.Response:
        self.chamadas.append((req.method, req.url.path))
        if req.url.path.startswith('/accounts/login'):
            captcha = '' if self.captcha else ' form-row-hidden'
            pagina = (f'<form class="form-login" method="post"><input type="hidden" name="csrfmiddlewaretoken" value="c">'
                      f'<input name="username"><input type="password" name="password"><input type="hidden" name="this_is_the_login_form" value="1">'
                      f'<input type="hidden" name="next" value=""><div class="form-row{captcha}" id="captcha-row"><div class="g-recaptcha"></div></div>'
                      f'<input type="text" name="auth_code"><input type="submit"></form>')
            if req.method == 'POST':
                self.logins += 1
                dados = dict(parse_qsl(req.content.decode()))
                assert dados['this_is_the_login_form'] == '1' and dados['csrfmiddlewaretoken'] == 'c'
                if dados['username'] == 'org' and dados['password'] == 'certa' and not self.captcha:
                    self.logado = True
                    return httpx.Response(302, headers={'Location': dados['next'], 'Set-Cookie': 'sessionid=novasessao1234567890abcd; Path=/'})
                return httpx.Response(200, text='<p class="errornote">Usuário ou senha incorretos.</p>' + pagina)
            return httpx.Response(200, text=pagina)
        if not self.logado:
            return httpx.Response(302, headers={'Location': '/accounts/login/?next=' + req.url.path})
        cam = req.url.path.strip('/').split('/')
        pag = int(req.url.params.get('page', 1))
        if cam[:2] == ['eventos', 'participantes']:
            ids = sorted(self.part)[(pag - 1) * 25: pag * 25] or sorted(self.part)[:25]  # o SUAP volta à 1ª fora do intervalo
            organizador = '<div class="general-box"><h4><a href="/eventos/exibir_informacoes_participante/1/">Org</a></h4><dl><dt>Tipo de participante:</dt><dd>Organizador</dd></dl></div>'
            return httpx.Response(200, text=f'<html>{organizador}<form method="post">{"".join(self.card(i, self.part[i]) for i in ids)}</form>Total de {len(self.part)} itens</html>')
        if cam[1] in ('confirmar_inscricao', 'confirmar_presenca'):
            campo = 'insc' if cam[1] == 'confirmar_inscricao' else 'pres'
            for i in map(int, cam[4].split('_')):
                if campo == 'pres' and not self.part[i]['insc']:
                    continue  # no SUAP a presença só vale com a inscrição confirmada
                self.part[i][campo] = True
            return httpx.Response(302, headers={'Location': f'/eventos/participantes/{EV}/'})
        if cam[1] == 'informar_atividades':
            pid = int(cam[2])
            if req.method == 'POST':
                corpo = parse_qsl(req.content.decode())
                assert ('csrfmiddlewaretoken', 'tok') in corpo and ('in_formaratividades_form', 'Enviar') in corpo
                marcadas = {int(v) for k, v in corpo if k == 'atividades'}
                assert {a for a, l in self.listas.items() if pid in l} <= marcadas, 'tirou uma inscrição que já existia'
                for a in marcadas:
                    if pid not in self.listas[a] and len(self.listas[a]) >= self.vagas.get(a, 999):
                        return httpx.Response(200, text='<p class="errornote">Por favor, corrija os erros abaixo.</p>'
                                              f'<ul class="errorlist"><li>Todas as vagas já foram preenchidas para atividade: {a}</li></ul>')
                for a in marcadas:
                    self.listas[a].setdefault(pid, False)
                return httpx.Response(302, headers={'Location': str(req.url)})
            caixas = ''.join(f'<input type="checkbox" name="atividades" value="{a}"{" checked" if pid in l else ""}>'
                             for a, l in sorted(self.listas.items()))
            return httpx.Response(200, text=f'<form method="POST"><input type="hidden" name="csrfmiddlewaretoken" value="tok">'
                                  f'{caixas}<input type="submit" name="in_formaratividades_form" value="Enviar"></form>')
        if cam[1] == 'lista_participantes':
            lista = self.listas[int(cam[3])]
            ids = sorted(lista)[(pag - 1) * 25: pag * 25] or sorted(lista)[:25]
            if req.method == 'POST':
                corpo = parse_qsl(req.content.decode())
                assert all(k != 'remover' for k, _ in corpo)
                assert ('adicionar', '501') not in corpo  # presença de outra pessoa
                assert ('csrfmiddlewaretoken', 'tok') in corpo
                assert req.headers.get('Referer', '').startswith('https://suap.falso/eventos/lista_participantes/')
                # o servidor só mexe em quem está na página enviada (como o formulário do SUAP)
                for k, v in corpo:
                    if k in ('adicionar', 'remover'):
                        assert int(v) in ids, 'enviou alguém de outra página'
                        lista[int(v)] = k == 'adicionar'
                return httpx.Response(302, headers={'Location': str(req.url)})
            linhas = ''.join(f'<tr><td><input type="checkbox" id="adicionar{i}" name="adicionar" value="{i}" data-id="{i}"{" checked" if lista[i] else ""}>'
                             f'<input type="checkbox" id="remover{i}" name="remover" value="{i}" style="display:none" checked></td>'
                             f'<td><label for="adicionar{i}">{self.part[i]["nome"]}</label></td></tr>' for i in ids)
            return httpx.Response(200, text=f'<form method="post"><input type="hidden" name="csrfmiddlewaretoken" value="tok"><input type="checkbox" name="ids"><table><tbody>{linhas}</tbody></table><button type="submit">Confirmar</button></form>')
        return httpx.Response(404)


def preparar(app_cliente, falso, monkeypatch):
    from app.db import SessionLocal
    monkeypatch.setattr(ss.config(), 'suap_api_url', 'https://suap.falso', raising=False)
    original = ss.Suap.__init__
    monkeypatch.setattr(ss.Suap, '__init__', lambda self, sid, base=None, transporte=None: original(self, sid, 'https://suap.falso', httpx.MockTransport(falso)))
    db = SessionLocal()
    db.add(Configuracao(chave=ss.CHAVE_SESSAO, valor='x' * 32))
    if not db.get(Atividade, 'game-maker'):
        db.add(Atividade(id='game-maker', tipo='Minicurso', titulo='Game Maker', curto='Game Maker', data=date(2026, 12, 3), inicio='07:00', fim='11:00', extra={}))
    db.commit()
    return db


def pessoa(db, nome, mat=None, email=None, cred=True):
    p = Pessoa(tipo='suap', nome=nome, nome_completo=nome, matricula=mat, email=email, papel='participante',
               credenciado_em=datetime(2026, 12, 3, 7, 10) if cred else None)
    db.add(p)
    db.commit()
    return p


def test_credenciamento_e_minicurso_vao_ao_suap_e_sao_relidos(app_cliente, monkeypatch):
    falso = SuapFalso()
    for i in range(500, 560):  # 60 participantes: três páginas
        falso.part[i] = dict(nome=f'Pessoa {i}', email=f'p{i}@x.br', mat=f'2024{i}', insc=False, pres=False)
    falso.part[555].update(insc=True, pres=True)
    falso.listas[9169] = {i: False for i in range(500, 540)}  # 40 inscritos: duas páginas
    falso.listas[9169][501] = True                              # alguém já marcado à mão no SUAP
    db = preparar(app_cliente, falso, monkeypatch)
    ana = pessoa(db, 'Ana', mat='2024530')                       # casa pela matrícula (página 2)
    bia = pessoa(db, 'Bia', email='P502@x.br')                   # casa pelo e-mail
    caio = pessoa(db, 'Pessoa 555', mat='2024555')                  # já confirmado
    pessoa(db, 'Pessoa 556', mat='9999')  # homônimo com matrícula diferente
    pessoa(db, 'Desconhecida', mat='1')                          # não está no SUAP
    pessoa(db, 'Sem credenciamento', mat='2024510', cred=False)  # não credenciada: não mexe
    for p in (ana, bia):
        db.add(Presenca(pessoa_id=p.id, atividade_id='game-maker', em=datetime(2026, 12, 3, 7, 5)))
    db.commit()

    teste = ss.sincronizar(db, teste=True)
    assert teste['ok'] and teste['evento'] == {'confirmados': 2, 'ja_estavam': 1, 'falharam': 0}
    assert not any(m == 'POST' or 'confirmar' in c for m, c in falso.chamadas), 'o teste não pode escrever'
    assert db.query(SuapEnvio).count() == 0

    r = ss.sincronizar(db)
    assert r['ok'], r
    assert r['evento'] == {'confirmados': 2, 'ja_estavam': 1, 'falharam': 0}
    assert r['minicursos'] == {'confirmados': 2, 'ja_estavam': 0, 'falharam': 0}
    assert [p['pessoa'] for p in r['problemas']] == ['Pessoa 556', 'Desconhecida']
    assert falso.part[530]['insc'] and falso.part[530]['pres'] and falso.part[502]['pres']
    assert not falso.part[510]['insc'], 'quem não credenciou no app ficou intocado'
    assert falso.listas[9169][530] and falso.listas[9169][502]
    assert falso.listas[9169][501], 'quem já estava marcado continua marcado'
    assert sum(falso.listas[9169].values()) == 3, 'ninguém mais foi marcado'
    assert db.query(SuapEnvio).count() == 5

    falso.chamadas.clear()
    r = ss.sincronizar(db)  # nada novo: não escreve de novo
    assert r['ok'] and not any(m == 'POST' or 'confirmar' in c for m, c in falso.chamadas)


def test_sessao_expirada_para_sem_registrar(app_cliente, monkeypatch):
    falso = SuapFalso()
    falso.logado = False
    db = preparar(app_cliente, falso, monkeypatch)
    pessoa(db, 'Ana', mat='1')
    r = ss.sincronizar(db)
    assert not r['ok'] and 'expirou' in r['erro']
    assert ss.estado['sessao'] == 'expirada'
    assert db.query(SuapEnvio).count() == 0


def test_presenca_sem_inscricao_inscreve_no_minicurso_se_houver_vaga(app_cliente, monkeypatch):
    from datetime import time, timedelta
    from app.modelos import SuapSituacao
    falso = SuapFalso()
    for i, nome in ((700, 'Ana'), (701, 'Bia'), (702, 'Caio'), (703, 'Duda')):
        falso.part[i] = dict(nome=nome, email=f'{i}@x.br', mat=str(i), insc=True, pres=True)
    falso.listas = {9169: {}, 9170: {702: False}}
    falso.vagas = {9169: 1}
    db = preparar(app_cliente, falso, monkeypatch)
    gm = db.get(Atividade, 'game-maker')
    if not db.get(Atividade, 'react-moderno'):
        db.add(Atividade(id='react-moderno', tipo='Minicurso', titulo='React', curto='React', data=gm.data,
                         inicio=gm.inicio, fim=gm.fim, extra={}))
    inicio = datetime.combine(gm.data, time.fromisoformat(gm.inicio))
    ana, bia, caio, duda = (pessoa(db, n, mat=str(i)) for i, n in ((700, 'Ana'), (701, 'Bia'), (702, 'Caio'), (703, 'Duda')))
    entra = lambda p, a, m, fica=None: db.add(Presenca(pessoa_id=p.id, atividade_id=a, em=inicio + timedelta(minutes=m),
                                                         saida_em=inicio + timedelta(minutes=fica) if fica else None))
    entra(ana, 'game-maker', 5, 200)       # vale: inscrita na vaga que sobra
    db.add(Atividade(id='palestra-noite', tipo='Palestra', titulo='Noite', curto='Noite', data=gm.data, inicio='19:00',
                     fim='20:00', sala='Auditório', extra={}))
    entra(ana, 'palestra-noite', 7)        # QR de outra sala logo em seguida: só um aviso discreto, a presença vale
    entra(bia, 'game-maker', 40, 210)      # vale, mas a vaga já foi
    entra(caio, 'game-maker', 3, 230)      # inscrito no React, do mesmo horário: o React fica no lugar
    entra(caio, 'react-moderno', 6, 9)
    entra(duda, 'game-maker', 10)          # sem inscrição em nenhum, leu os QRs dos dois minicursos: pede revisão
    entra(duda, 'react-moderno', 12)
    db.commit()

    teste = ss.sincronizar(db, teste=True)
    assert teste['inscricoes'] == {'feitas': 2, 'lotadas': 0} and falso.listas[9169] == {}

    r = ss.sincronizar(db)
    assert r['ok'], r
    assert r['inscricoes'] == {'feitas': 1, 'lotadas': 1}
    assert falso.listas[9169] == {700: True}, 'Ana inscrita e com a presença marcada; nenhuma vaga a mais'
    assert falso.listas[9170] == {702: True}, 'Caio continua no React e só nele'
    sit = {(s.pessoa_id, s.alvo): s.situacao for s in db.query(SuapSituacao)}
    assert sit == {(bia.id, 'm9169'): 'vagas-lotadas', (caio.id, 'm9169'): 'outro-no-horario',
                   (duda.id, 'm9169'): 'revisar', (duda.id, 'm9170'): 'revisar'}
    assert db.get(SuapEnvio, (ana.id, 'm9169'))

    falso.chamadas.clear()
    ss.estado['tentativas'].clear()
    ss.sincronizar(db)  # rodada automática: não insiste em quem achou as vagas lotadas
    assert not any(c.startswith('/eventos/informar_atividades') for _, c in falso.chamadas)
    ss.sincronizar(db, manual=True)  # "Enviar agora" tenta de novo
    assert any(c == '/eventos/informar_atividades/701/' for _, c in falso.chamadas)


def test_painel_exige_organizacao_e_nao_devolve_o_cookie(app_cliente, monkeypatch):
    c = app_cliente
    entrar(c, 'Zé')
    assert c.get('/api/org/suap').status_code == 403
    entrar(c, 'Org', org=True)
    falso = SuapFalso()
    falso.part[1] = dict(nome='A', email='a@x', mat=None, insc=False, pres=False)
    original = ss.Suap.__init__
    monkeypatch.setattr(ss.Suap, '__init__', lambda self, sid, base=None, transporte=None: original(self, sid, 'https://suap.falso', httpx.MockTransport(falso)))
    assert c.put('/api/org/suap/auto', json={'ligado': True}).status_code == 409
    r = c.put('/api/org/suap/sessao', json={'sessionid': 'abc123segredodasessao456xyz'})
    assert r.status_code == 200, r.text
    assert 'abc123segredo' not in r.text and r.json()['sessao'] == 'ok'
    assert c.put('/api/org/suap/auto', json={'ligado': True}).json()['auto'] is True
    falso.logado = False
    assert c.put('/api/org/suap/sessao', json={'sessionid': 'outrasessaoquejaexpirou0000'}).status_code == 400


def test_sessao_expirada_entra_de_novo_sozinha_com_usuario_e_senha(app_cliente, monkeypatch):
    falso = SuapFalso()
    falso.part[700] = dict(nome='Ana', email='a@x.br', mat='77', insc=True, pres=False)
    falso.logado = False
    db = preparar(app_cliente, falso, monkeypatch)
    monkeypatch.setattr(ss, 'config', lambda c=ss.config(): c)
    ss.config().suap_org_usuario, ss.config().suap_org_senha = 'org', 'certa'
    pessoa(db, 'Ana', mat='77')
    r = ss.sincronizar(db, transporte=httpx.MockTransport(falso))
    assert r['ok'], r
    assert r['evento']['confirmados'] == 1 and falso.part[700]['pres']
    assert falso.logins == 1
    assert ss.sessao_salva(db) == 'novasessao1234567890abcd'


def test_login_com_captcha_ou_senha_errada_para_depois_de_tres(app_cliente, monkeypatch):
    falso = SuapFalso()
    falso.logado = False
    falso.captcha = True
    db = preparar(app_cliente, falso, monkeypatch)
    monkeypatch.setattr(ss, 'config', lambda c=ss.config(): c)
    ss.config().suap_org_usuario, ss.config().suap_org_senha = 'org', 'errada'
    pessoa(db, 'Ana', mat='77')
    r = ss.sincronizar(db, transporte=httpx.MockTransport(falso))
    assert not r['ok'] and 'captcha' in r['erro']
    assert falso.logins == 0, 'com o captcha à vista nem tenta (não gasta tentativa)'
    falso.captcha = False
    for _ in range(5):
        ss.estado['login_tentado'] = 0.0  # simula o tempo de espera passando
        r = ss.sincronizar(db, transporte=httpx.MockTransport(falso))
        assert not r['ok']
    assert 'recusou' in r['erro']
    assert falso.logins == 2, 'no máximo 3 falhas seguidas (a do captcha conta)'
    # um cookie novo colado (ou vindo do suap-cookie) volta a funcionar
    falso.logado = True
    from app.modelos import Configuracao
    db.get(Configuracao, ss.CHAVE_SESSAO).valor = 'y' * 32
    db.commit()
    r = ss.sincronizar(db, transporte=httpx.MockTransport(falso))
    assert r['ok'] and ss.estado['login_falhas'] == 0


def test_quem_o_suap_nao_confirma_para_depois_de_3_rodadas(app_cliente, monkeypatch):
    falso = SuapFalso()
    falso.part[700] = dict(nome='Outra', email='o@x.br', mat='99', insc=False, pres=False)
    db = preparar(app_cliente, falso, monkeypatch)
    pessoa(db, 'Ana', mat='77')  # credenciada no app, mas não está no SUAP
    for _ in range(3):
        r = ss.sincronizar(db)
        assert r['ok'] and r['problemas'][0]['pessoa'] == 'Ana'
    falso.chamadas.clear()
    r = ss.sincronizar(db)  # automática: já desistiu dela, nem lê a lista de participantes
    assert r['ok'] and 'pararam depois de 3 tentativas' in r['problemas'][0]['motivo']
    assert sum('participantes' in c for _, c in falso.chamadas) == 1  # só a conferência da sessão
    r = ss.sincronizar(db, manual=True)  # "Enviar agora" tenta de novo
    assert r['problemas'][0]['pessoa'] == 'Ana'
    assert sum('participantes' in c for _, c in falso.chamadas) > 2


def test_rodada_longa_para_no_prazo_e_o_intervalo_dobra_com_falhas(app_cliente, monkeypatch):
    falso = SuapFalso()
    for i in range(500, 600):
        falso.part[i] = dict(nome=f'P{i}', email=f'p{i}@x.br', mat=f'{i}', insc=False, pres=False)
    db = preparar(app_cliente, falso, monkeypatch)
    pessoa(db, 'Ana', mat='550')
    monkeypatch.setattr(ss, 'PRAZO_RODADA', -1)  # já estourado: para no primeiro pedido depois de abrir
    r = ss.sincronizar(db)
    assert not r['ok'] and '4 minutos' in r['erro']
    assert not falso.part[550]['insc']
    base = ss.config().suap_intervalo
    ss.estado['falhas_seguidas'] = 0
    assert ss.proxima_espera() == base
    ss.estado['falhas_seguidas'] = 2
    assert ss.proxima_espera() == base * 4
    ss.estado['falhas_seguidas'] = 50
    assert ss.proxima_espera() == max(base, ss.ESPERA_MAX)


def test_enviar_agora_tem_limite_de_cliques(app_cliente, monkeypatch):
    c = app_cliente
    entrar(c, 'Org', org=True)
    monkeypatch.setattr(ss, 'sincronizar', lambda *a, **k: {'ok': True})
    codigos = [c.post('/api/org/suap/sincronizar', json={}).status_code for _ in range(8)]
    assert codigos[:6] == [200] * 6 and codigos[6] == 429


def test_lista_para_importar_quem_esta_fora_do_evento(app_cliente, monkeypatch):
    import io
    from openpyxl import load_workbook
    falso = SuapFalso()
    falso.part[700] = dict(nome='Ana', email='a@x.br', mat='20250100000001', insc=True, pres=True)
    db = preparar(app_cliente, falso, monkeypatch)
    pessoa(db, 'Ana', mat='20250100000001')
    pessoa(db, 'Bia Fora', mat='20250100000002', email='bia@x.br')
    v = Pessoa(tipo='visitante', nome='Caio Visitante', email='caio@x.br', papel='participante', credenciado_em=datetime(2026, 12, 3, 8))
    db.add(v)
    db.commit()
    assert ss.sincronizar(db)['ok']
    entrar(app_cliente, 'Org', org=True, matricula='20250999')
    assert app_cliente.get('/api/org/suap').json()['foraDoEvento'] == 2
    r = app_cliente.get('/api/org/suap/importacao')
    linhas = [[c.value for c in row] for row in load_workbook(io.BytesIO(r.content)).active.iter_rows()]
    assert linhas == [[None, 'Bia Fora', 'bia@x.br', 'Aluno', None], [None, 'Caio Visitante', 'caio@x.br', 'Público Externo', None]]


def test_cadastro_do_participante_pendente(app_cliente):
    import io
    from openpyxl import load_workbook
    from app.db import SessionLocal
    from app.modelos import SuapSituacao
    c = app_cliente
    entrar(c, 'Lia', matricula='20250100000022')
    me = c.get('/api/eu').json()
    pid = me['person']['id']
    url = '/api/eu/cadastro-evento-suap'
    dados = dict(cpf='012.345.678-90')
    assert me['cadastroSuap'] is None
    assert c.put(url, json=dados).status_code == 409
    with SessionLocal.begin() as db:
        db.add(SuapSituacao(pessoa_id=pid, alvo='evento', situacao='fora-do-evento', em=datetime.now()))
    assert c.get('/api/eu').json()['cadastroSuap']['enviado'] is False
    assert c.put(url, json={**dados, 'cpf': '11111111111'}).status_code == 422
    assert c.put(url, json=dados).status_code == 422  # conta sem e-mail: precisa informar
    with SessionLocal.begin() as db:
        p = db.get(Pessoa, pid)
        p.tipo, p.email, p.nome_completo = 'suap', 'lia@example.com', 'Lia Teste da Silva'
    assert c.put(url, json=dados).status_code == 200
    assert c.put(url, json=dados).status_code == 200
    assert c.get('/api/eu').json()['cadastroSuap'] == {'enviado': True}
    entrar(c, 'Org', org=True, matricula='20250999')
    planilha = load_workbook(io.BytesIO(c.get('/api/org/suap/importacao').content))
    assert list(planilha.active.values) == [('01234567890', 'Lia Teste da Silva', 'lia@example.com', 'Aluno', None)]
    with SessionLocal.begin() as db:
        db.add(SuapEnvio(pessoa_id=pid, alvo='evento', em=datetime.now()))
    entrar(c, 'Lia', matricula='20250100000022')
    assert c.get('/api/eu').json()['cadastroSuap'] is None
