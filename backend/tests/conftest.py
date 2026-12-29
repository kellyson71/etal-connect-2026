import os
import sys
from pathlib import Path

import pytest

BASE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BASE))
os.environ.update({'ETAL_BANCO': 'sqlite:///./teste.db', 'ETAL_LOGIN_DEV': '1', 'ETAL_JANELA_PRESENCA': '0', 'ETAL_QR_MODO': 'os_dois',
                   'ETAL_SEGREDO': 'segredo-de-teste', 'ETAL_SUAP_INSCRICOES_URL': '', 'ETAL_URL_PUBLICA': 'http://testserver',
                   'ETAL_ARQUIVOS': str(Path(__file__).resolve().parents[1] / '.arquivos-teste')})


@pytest.fixture()
def app_cliente():
    from fastapi.testclient import TestClient

    from app import importar
    from sqlalchemy import text

    from app.db import Base, engine, migrar
    from app.main import app
    from app.limite import _hist
    import shutil
    shutil.rmtree(os.environ['ETAL_ARQUIVOS'], ignore_errors=True)
    Base.metadata.drop_all(engine)
    with engine.begin() as con:
        con.execute(text('DROP TABLE IF EXISTS alembic_version'))
    migrar()
    # A revisão de passes aguarda a de eventos. Os testes de login já usam a tabela nova.
    if (BASE / 'migracoes/pendentes/0021_passes.py').is_file():
        from app.modelos_passe import Passe
        Base.metadata.create_all(engine, tables=[Passe.__table__])
    importar.programacao(str(BASE / 'seed/programacao.json'))
    _hist.clear()
    with TestClient(app) as c:
        yield c
    Base.metadata.drop_all(engine)


def entrar(c, nome='Ana Teste', org=False, matricula=None):
    r = c.post('/api/auth/dev', json={'nome': nome, 'organizacao': org, 'matricula': matricula})
    assert r.status_code == 200
    return r
