from app.seguranca import token_qr
from conftest import entrar


def test_programacao_publica(app_cliente):
    r = app_cliente.get('/api/programacao')
    assert r.status_code == 200
    s = r.json()['sessions']
    assert len(s) == 21
    assert len([a for a in s if a.get("suapId")]) == 15
    assert len([a for a in s if a.get("tournament")]) == 4
    assert {'id', 'title', 'time', 'end', 'room', 'date'} <= set(s[0])


def test_eu_exige_login(app_cliente):
    assert app_cliente.get('/api/eu').status_code == 401


def test_agenda(app_cliente):
    entrar(app_cliente)
    aid = app_cliente.get('/api/programacao').json()['sessions'][0]['id']
    assert app_cliente.post(f'/api/eu/agenda/{aid}').json()['ok']
    assert app_cliente.post(f'/api/eu/agenda/{aid}').json()['ok']  # repetir não duplica
    assert app_cliente.get('/api/eu').json()['saved'] == [aid]
    prog = {x['id']: x for x in app_cliente.get('/api/programacao').json()['sessions']}
    assert prog[aid]['taken'] == 1
    app_cliente.delete(f'/api/eu/agenda/{aid}')
    assert app_cliente.get('/api/eu').json()['saved'] == []


def test_minicurso_nao_se_salva_no_app(app_cliente):
    entrar(app_cliente)
    r = app_cliente.post('/api/eu/agenda/react-native')
    assert r.status_code == 409 and 'SUAP' in r.json()['detail']
    assert app_cliente.get('/api/eu').json()['saved'] == []


def test_inscricoes_em_minicurso_vem_da_lista_importada(app_cliente, tmp_path):
    from app import importar
    entrar(app_cliente, 'Ana Teste', matricula='20250009')
    lista = tmp_path / 'inscritos.csv'
    lista.write_text('nome;matricula;email;atividades\nAna Teste;20250009;;react-native|game-maker nao-existe\n'
                     'Bia Nova;;bia@exemplo.com;react-native\n', encoding='utf-8')
    assert importar.inscritos(str(lista)) == (1, 3)
    assert importar.inscritos(str(lista)) == (0, 0)  # importar de novo não duplica
    assert sorted(app_cliente.get('/api/eu').json()['saved']) == ['game-maker', 'react-native']
    prog = {x['id']: x for x in app_cliente.get('/api/programacao').json()['sessions']}
    assert prog['react-native']['taken'] == 2
    assert app_cliente.delete('/api/eu/agenda/react-native').status_code == 409  # cancelar é no SUAP


def test_presenca_por_qr(app_cliente):
    entrar(app_cliente)
    # QR do evento: só credencia
    r = app_cliente.post('/api/presenca', json={'qr': f'http://teste/q/{token_qr(None)}'}).json()
    assert r['credentialed'] and r['newCredential'] and r['activity'] is None
    # QR de uma atividade: registra presença, e ler de novo não duplica
    aid = app_cliente.get('/api/programacao').json()['sessions'][0]['id']
    r1 = app_cliente.post('/api/presenca', json={'qr': token_qr(aid)}).json()
    r2 = app_cliente.post('/api/presenca', json={'qr': token_qr(aid)}).json()
    assert r1['activity'] == aid and not r1['alreadyPresent'] and r2['alreadyPresent']
    eu = app_cliente.get('/api/eu').json()
    assert aid in eu['present'] and eu['person']['credentialedAt']
    assert r['session'] is None and r1['session']['id'] == r2['session']['id'] == aid
    assert eu['attendanceDays'] == [r1['attendanceDate']]
    perfil = app_cliente.get(f"/api/pessoas/{eu['person']['id']}").json()
    assert aid in perfil['attended'] and aid in perfil['left']


def test_qr_falso_recusado(app_cliente):
    entrar(app_cliente)
    assert app_cliente.post('/api/presenca', json={'qr': 'http://teste/q/inventado.qualquer'}).status_code == 400


def test_janela_de_horario(app_cliente, monkeypatch):
    from app.config import config
    monkeypatch.setattr(config(), 'janela_presenca', True)
    entrar(app_cliente)
    aid = app_cliente.get('/api/programacao').json()['sessions'][0]['id']  # atividade de 2025: fora do horário
    assert app_cliente.post('/api/presenca', json={'qr': token_qr(aid)}).status_code == 409


def test_org_protegida(app_cliente):
    entrar(app_cliente)
    assert app_cliente.post('/api/org/avisos', json={'titulo': 'Oi', 'texto': 'Teste'}).status_code == 403


def test_org_aviso_troca_sala_e_exportacao(app_cliente):
    entrar(app_cliente, 'Org', org=True, matricula='org1')
    r = app_cliente.post('/api/org/avisos', json={'titulo': 'Intervalo', 'texto': 'Café no pátio'})
    assert r.status_code == 201
    assert app_cliente.get('/api/avisos').json()[0]['title'] == 'Intervalo'
    aid = app_cliente.get('/api/programacao').json()['sessions'][0]['id']
    r = app_cliente.patch(f'/api/org/atividades/{aid}/sala', json={'andar': 1, 'zona': 'sala-norte-1', 'sala': 'Sala 102'})
    assert r.json()['room'] == 'Sala 102'
    assert app_cliente.get('/api/avisos').json()[0]['title'] == 'Mudança de sala'
    assert app_cliente.put('/api/org/salas', json={'0:secretaria-academica': '003'}).json() == {'0:secretaria-academica': '003'}
    assert app_cliente.get('/api/programacao').json()['rooms'] == {'0:secretaria-academica': '003'}
    # nome e número de uma sala de uma vez; campo vazio volta ao da planta
    assert app_cliente.put('/api/org/salas/1:sala-norte-0', json={'numero': '104', 'nome': 'Sala de jogos'}).status_code == 200
    prog = app_cliente.get('/api/programacao').json()
    assert prog['rooms']['1:sala-norte-0'] == '104' and prog['roomNames'] == {'1:sala-norte-0': 'Sala de jogos'}
    app_cliente.put('/api/org/salas/1:sala-norte-0', json={'numero': '', 'nome': 'Sala de jogos'})
    prog = app_cliente.get('/api/programacao').json()
    assert '1:sala-norte-0' not in prog['rooms'] and prog['roomNames'] == {'1:sala-norte-0': 'Sala de jogos'}
    app_cliente.put('/api/org/salas/1:sala-norte-0', json={})
    assert app_cliente.get('/api/programacao').json()['roomNames'] == {}
    assert app_cliente.put('/api/org/salas/nada', json={'numero': '1'}).status_code == 422
    app_cliente.post('/api/presenca', json={'qr': token_qr(aid)})
    csv = app_cliente.get('/api/org/presencas.csv').text
    assert 'org1' in csv and aid in csv
    assert 'svg' in app_cliente.get('/api/org/qrs').text


def test_visitante_por_link(app_cliente, monkeypatch):
    from app.config import config
    from app.rotas import auth
    enviados = []
    monkeypatch.setattr(config(), 'smtp_host', 'smtp.exemplo.com')
    monkeypatch.setattr(auth, '_enviar_link', lambda email, nome, url: enviados.append(url) or True)
    r = app_cliente.post('/api/auth/visitante', json={'nome': 'Bia Fora', 'email': 'bia@exemplo.com'})
    assert r.status_code == 202 and r.json() == {'enviado': True}
    link = enviados[0]
    r = app_cliente.get(link.replace('http://teste', ''), follow_redirects=False)
    assert r.status_code == 302 and 'login=ok' in r.headers['location']
    assert app_cliente.get('/api/eu').json()['person']['name'] == 'Bia Fora'
    # o mesmo link não serve duas vezes
    r = app_cliente.get(link.replace('http://teste', ''), follow_redirects=False)
    assert 'link-expirado' in r.headers['location']


def test_visitante_sem_smtp_entra_direto(app_cliente, monkeypatch):
    from app.config import config
    from app.db import SessionLocal as Sessao
    from app.modelos import Pessoa
    monkeypatch.setattr(config(), 'organizacao', 'org@exemplo.com')
    r = app_cliente.post('/api/auth/visitante', json={'nome': 'Caio Fora', 'email': 'caio@exemplo.com', 'cidade': 'Pau dos Ferros'})
    assert r.status_code == 202 and r.json()['entrou']
    assert app_cliente.get('/api/eu').json()['person']['name'] == 'Caio Fora'
    # sem confirmar o e-mail, nunca vira organização
    app_cliente.post('/api/auth/sair')
    app_cliente.post('/api/auth/visitante', json={'nome': 'Falso Org', 'email': 'org@exemplo.com'})
    with Sessao() as db:
        assert db.query(Pessoa).filter_by(email='org@exemplo.com').one().papel == 'participante'
    # e-mail de uma conta do SUAP não entra por aqui
    with Sessao() as db:
        db.add(Pessoa(tipo='suap', matricula='2020123', nome='Ana', email='ana@ifrn.edu.br', papel='participante'))
        db.commit()
    app_cliente.post('/api/auth/sair')
    r = app_cliente.post('/api/auth/visitante', json={'nome': 'Ana Falsa', 'email': 'ana@ifrn.edu.br'})
    assert r.status_code == 409


def test_qr_aberto_na_camera(app_cliente):
    r = app_cliente.get(f'/q/{token_qr(None)}', follow_redirects=False)
    assert r.status_code == 302 and '/?qr=' in r.headers['location']


def test_suap_sem_configuracao(app_cliente):
    r = app_cliente.get('/api/auth/suap', follow_redirects=False)
    assert r.status_code == 302 and r.headers['location'].endswith('/?login=suap-indisponivel')


def test_homologacao(app_cliente, monkeypatch):
    from app.config import config
    monkeypatch.setattr(config(), 'senha_homologacao', 'etal')
    assert app_cliente.post('/api/auth/dev', json={'nome': 'X', 'codigo': 'errado'}).status_code == 403
    assert app_cliente.post('/api/auth/dev', json={'nome': 'X', 'codigo': 'etal'}).status_code == 200
    qrs = app_cliente.get('/api/homologacao/qrs').json()
    assert qrs[0]['id'] is None and '<svg' in qrs[0]['svg'] and len(qrs) > 5
    assert app_cliente.post('/api/presenca', json={'qr': qrs[1]['url']}).json()['activity'] == qrs[1]['id']


def test_atividade_sem_sala_sem_andar(app_cliente):
    sem = [x for x in app_cliente.get('/api/programacao').json()['sessions'] if x['id'] == 'encerramento']
    assert sem and 'floor' not in sem[0]


def test_login_suap_com_senha(app_cliente, monkeypatch):
    import httpx

    class Resp:
        def __init__(self, status, dados):
            self.status_code, self._d = status, dados

        def json(self):
            return self._d

        def raise_for_status(self):
            if self.status_code >= 400:
                raise httpx.HTTPStatusError('erro', request=None, response=None)

    class Falso:
        def __init__(self, **_):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *_):
            return False

        async def post(self, url, json):
            return Resp(200, {'access': 'a', 'refresh': 'r'}) if json['password'] == 'certa' else Resp(401, {})

        async def get(self, url, headers):
            assert url.endswith('/api/rh/eu/') and headers['Authorization'] == 'Bearer a'
            return Resp(200, {'identificacao': '20241014', 'nome_usual': 'Ana Souza', 'email': 'ana@escolar.ifrn.edu.br', 'foto': '/media/f.jpg'})

    monkeypatch.setattr(httpx, 'AsyncClient', Falso)
    assert app_cliente.post('/api/auth/suap/senha', json={'matricula': '20241014', 'senha': 'errada'}).status_code == 401
    assert app_cliente.post('/api/auth/suap/senha', json={'matricula': '20241014', 'senha': 'certa'}).status_code == 200
    eu = app_cliente.get('/api/eu').json()['person']
    assert eu['name'] == 'Ana Souza' and eu['photo'] == 'https://suap.ifrn.edu.br/media/f.jpg'


def test_debug_qr_so_para_administrador_em_demo(app_cliente, monkeypatch):
    from app.config import config
    monkeypatch.setattr(config(),'demo',True)
    assert app_cliente.get('/api/org/debug/qrs').status_code == 401
    entrar(app_cliente,matricula='participante')
    assert app_cliente.get('/api/org/debug/qrs').status_code == 403
    entrar(app_cliente,org=True,matricula='org-debug')
    qrs=app_cliente.get('/api/org/debug/qrs').json()
    assert len(qrs) == 21 and qrs[0]['id'] is None
    sessions=app_cliente.get('/api/programacao').json()['sessions']
    mini=[s['id'] for s in sessions if s['type']=='Minicurso']
    assert len(mini)==6 and set(mini) <= {q['id'] for q in qrs}
    assert not app_cliente.get('/api/eu').json()['person']['credentialedAt']
    assert app_cliente.post('/api/presenca',json={'qr':qrs[0]['url']}).json()['newCredential'] is True
    qr=next(q for q in qrs if q['id']==mini[0])
    first=app_cliente.post('/api/presenca',json={'qr':qr['url']}).json()
    again=app_cliente.post('/api/presenca',json={'qr':qr['url']}).json()
    assert first['activity']==mini[0] and again['alreadyPresent'] is True
    assert mini[0] in app_cliente.get('/api/eu').json()['present']
    monkeypatch.setattr(config(),'demo',False)
    assert app_cliente.get('/api/org/debug/qrs').status_code == 404


def test_programacao_e_avisos_com_etag(app_cliente):
    """Consulta periódica sem mudança volta 304, sem corpo (economia na Vercel)."""
    r = app_cliente.get('/api/programacao')
    etag = r.headers['etag']
    assert r.status_code == 200 and r.json()['sessions'] and r.headers['cache-control'] == 'no-cache'
    r2 = app_cliente.get('/api/programacao', headers={'If-None-Match': etag})
    assert r2.status_code == 304 and r2.content == b''
    a = app_cliente.get('/api/avisos')
    assert app_cliente.get('/api/avisos', headers={'If-None-Match': a.headers['etag']}).status_code == 304


def test_programacao_inicial_so_em_banco_vazio(app_cliente):
    from pathlib import Path

    from sqlalchemy import delete

    from app import importar
    from app.db import SessionLocal as Sessao
    from app.modelos import Atividade
    arquivo = str(Path(__file__).resolve().parents[1] / 'seed/programacao-2026.json')
    # banco com a programação de antes: nada muda
    assert importar.programacao_inicial(arquivo) == 0
    with Sessao() as db:
        db.execute(delete(Atividade))
        db.commit()
    n = importar.programacao_inicial(arquivo)
    assert n > 20
    s = app_cliente.get('/api/programacao').json()['sessions']
    assert {x['date'] for x in s} == {'2026-12-03', '2026-12-04'}
    assert next(x for x in s if x['id'] == 'agentes-de-ia')['speaker'] == 'Kellyson Raphael'
    assert all(x['link'].endswith('/10301/') for x in s if x['type'] == 'Minicurso')  # inscrição do ETAL 2026 no SUAP


def test_importar_programacao_da_planilha(app_cliente):
    entrar(app_cliente, 'Org', org=True)
    linhas = [
        {'titulo': 'Oficina de Arduino', 'tipo': 'Oficina', 'data': '2025-11-27', 'inicio': '14:00', 'fim': '16:00', 'sala': 'Lab 3', 'vagas': 20},
        {'titulo': 'Oficina de Arduino', 'tipo': 'Oficina', 'data': '2025-11-28', 'inicio': '09:00', 'fim': '11:00'},
        {'id': 'encerramento', 'titulo': 'Encerramento do ETAL', 'data': '2025-11-28', 'inicio': '17:00', 'fim': '18:00'},
        {'titulo': 'Sem horário', 'data': '2025-11-27', 'inicio': '25:00', 'fim': '10:00'},
        {'titulo': 'Ao contrário', 'data': '2025-11-27', 'inicio': '10:00', 'fim': '09:00'},
    ]
    antes = len(app_cliente.get('/api/programacao').json()['sessions'])
    previa = app_cliente.post('/api/org/programacao?previa=true', json=linhas).json()['linhas']
    assert [x.get('acao') for x in previa] == ['nova', 'nova', 'atualiza', None, None]
    assert 'início' in previa[3]['erro'] and 'fim' in previa[4]['erro']
    assert len(app_cliente.get('/api/programacao').json()['sessions']) == antes

    r = app_cliente.post('/api/org/programacao', json=linhas).json()
    assert [x['id'] for x in r['atividades']] == ['oficina-de-arduino', 'oficina-de-arduino-2', 'encerramento']
    sessoes = {x['id']: x for x in app_cliente.get('/api/programacao').json()['sessions']}
    assert len(sessoes) == antes + 2 and sessoes['oficina-de-arduino']['seats'] == 20
    assert sessoes['encerramento']['title'] == 'Encerramento do ETAL' and sessoes['encerramento']['time'] == '17:00'
    # importar de novo atualiza as mesmas, sem duplicar
    assert [x['acao'] for x in app_cliente.post('/api/org/programacao', json=linhas[:3]).json()['linhas']] == ['atualiza'] * 3
    assert len(app_cliente.get('/api/programacao').json()['sessions']) == antes + 2


def test_importar_programacao_so_organizacao(app_cliente):
    entrar(app_cliente)
    assert app_cliente.post('/api/org/programacao', json=[]).status_code == 403


def test_remover_atividade_da_programacao(app_cliente):
    from pathlib import Path

    from app import importar
    from app.db import SessionLocal as Sessao
    from app.manutencao import remover_atividade
    from app.modelos import Atividade, Presenca, Pessoa
    from datetime import datetime
    import pytest

    arquivo = str(Path(__file__).resolve().parents[1] / 'seed/programacao-2026.json')
    importar.programacao(arquivo)
    with Sessao() as db:
        db.add(Atividade(id='confraternizacao', tipo='Confraternização', titulo='Confraternização', curto='Confraternização',
                         data=datetime(2026, 12, 4).date(), inicio='16:20', fim='18:00', extra={}))
        db.commit()
    entrar(app_cliente)
    assert app_cliente.post('/api/eu/agenda/confraternizacao').json()['ok']  # salva na agenda: sai junto
    assert remover_atividade('confraternizacao') is True
    ids = {x['id'] for x in app_cliente.get('/api/programacao').json()['sessions']}
    assert 'confraternizacao' not in ids and 'encerramento' in ids
    assert remover_atividade('confraternizacao') is False  # já saiu
    # atividade com presença não sai por aqui
    with Sessao() as db:
        p = db.query(Pessoa).first()
        db.add(Presenca(pessoa_id=p.id, atividade_id='encerramento', em=datetime(2026, 12, 4, 15, 40)))
        db.commit()
    with pytest.raises(ValueError):
        remover_atividade('encerramento')
    assert 'encerramento' in {x['id'] for x in app_cliente.get('/api/programacao').json()['sessions']}


def test_qr_da_recepcao_so_credencia_nos_dias_do_evento(app_cliente, monkeypatch):
    from datetime import datetime, timedelta
    from app.config import config
    from app.rotas import eu as rota_eu
    monkeypatch.setattr(config(), 'janela_presenca', True)
    prog = app_cliente.get('/api/programacao').json()['sessions']
    dia = min(s['date'] for s in prog)
    abre = datetime.fromisoformat(dia)
    entrar(app_cliente, 'Fora do Evento', matricula='20259999000031')
    monkeypatch.setattr(rota_eu, 'agora', lambda: abre - timedelta(days=1))  # véspera: foto do QR no grupo
    r = app_cliente.post('/api/presenca', json={'qr': token_qr(None)})
    assert r.status_code == 409 and 'dias do evento' in r.json()['detail']
    monkeypatch.setattr(rota_eu, 'agora', lambda: abre - timedelta(minutes=5))  # antes da meia-noite
    assert app_cliente.post('/api/presenca', json={'qr': token_qr(None)}).status_code == 409
    monkeypatch.setattr(rota_eu, 'agora', lambda: abre + timedelta(minutes=5))
    r = app_cliente.post('/api/presenca', json={'qr': token_qr(None)})
    assert r.status_code == 200 and r.json()['credentialed']
    # a organização testa a qualquer hora
    entrar(app_cliente, 'Org Teste', org=True, matricula='20259999000032')
    monkeypatch.setattr(rota_eu, 'agora', lambda: abre - timedelta(days=1))
    assert app_cliente.post('/api/presenca', json={'qr': token_qr(None)}).status_code == 200
