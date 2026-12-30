import os
import sys
from pathlib import Path

import pytest

BASE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BASE))
# Com pytest-xdist, cada processo usa o próprio banco e a própria pasta de arquivos.
PARTE = os.environ.get('PYTEST_XDIST_WORKER', '')
os.environ.update({'ETAL_BANCO': f'sqlite:///./teste{PARTE}.db', 'ETAL_LOGIN_DEV': '1', 'ETAL_JANELA_PRESENCA': '0', 'ETAL_QR_MODO': 'os_dois',
                   'ETAL_SEGREDO': 'segredo-de-teste', 'ETAL_SUAP_INSCRICOES_URL': '', 'ETAL_URL_PUBLICA': 'http://testserver',
                   'ETAL_ARQUIVOS': str(Path(__file__).resolve().parents[1] / f'.arquivos-teste{PARTE}')})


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
    importar.programacao(str(BASE / 'seed/programacao.json'))
    _hist.clear()
    with TestClient(app) as c:
        yield c
    Base.metadata.drop_all(engine)


class EventoNoBanco:
    """Evento real, lido e gravado a cada uso: o teste vê o que a rota gravou."""
    def __init__(self, **dados):
        from datetime import date

        from app.db import SessionLocal
        from app.modelos import Evento
        dados = {'nome': dados['slug'], 'inicio': date(2035, 5, 14), 'fim': date(2035, 5, 15), 'situacao': 'publicado'} | dados
        with SessionLocal() as db:
            e = Evento(**dados)
            db.add(e)
            db.commit()
            object.__setattr__(self, 'id', e.id)

    def __getattr__(self, campo):
        from app.db import SessionLocal
        from app.modelos import Evento
        with SessionLocal() as db:
            return getattr(db.get(Evento, self.id), campo)

    def __setattr__(self, campo, valor):
        from app.db import SessionLocal
        from app.modelos import Evento
        with SessionLocal() as db:
            setattr(db.get(Evento, self.id), campo, valor)
            db.commit()


def entrar(c, nome='Ana Teste', org=False, matricula=None):
    r = c.post('/api/auth/dev', json={'nome': nome, 'organizacao': org, 'matricula': matricula})
    assert r.status_code == 200
    return r
