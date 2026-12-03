"""Equipe pelo painel: a organização dá e tira o acesso de monitores pela matrícula, sem mexer no servidor."""
from conftest import entrar


def test_monitor_ganha_e_perde_o_acesso_pela_matricula(app_cliente):
    from fastapi.testclient import TestClient
    from app.main import app

    entrar(app_cliente, 'Organizadora', org=True, matricula='org-1')
    with TestClient(app) as monitor:
        entrar(monitor, 'Monitor', matricula='20231234')
        assert monitor.get('/api/org/equipe').status_code == 403

        r = app_cliente.post('/api/org/equipe', json={'identificador': ' 20231234 '})
        assert r.status_code == 200
        linha = next(m for m in r.json()['membros'] if m['id'] == '20231234')
        assert linha['nome'] == 'Monitor' and not linha['fixo']
        assert monitor.get('/api/org/equipe').status_code == 200  # na hora, sem entrar de novo

        assert app_cliente.delete('/api/org/equipe/20231234').status_code == 200
        assert monitor.get('/api/org/equipe').status_code == 403


def test_quem_ainda_nao_entrou_recebe_o_acesso_no_login(app_cliente):
    from app.db import SessionLocal
    from app.seguranca import eh_organizacao

    entrar(app_cliente, 'Organizadora', org=True, matricula='org-1')
    assert app_cliente.post('/api/org/equipe', json={'identificador': 'Monitora@Exemplo.com'}).status_code == 200
    assert app_cliente.post('/api/org/equipe', json={'identificador': 'x y'}).status_code == 422
    with SessionLocal() as db:
        assert eh_organizacao(None, 'monitora@exemplo.com', db)
        assert eh_organizacao('20239999', 'MONITORA@exemplo.com', db)
        assert not eh_organizacao('20239999', None, db)


def test_nao_tira_o_proprio_acesso(app_cliente):
    entrar(app_cliente, 'Organizadora', org=True, matricula='org-1')
    app_cliente.post('/api/org/equipe', json={'identificador': 'org-1'})
    assert app_cliente.delete('/api/org/equipe/org-1').status_code == 400
