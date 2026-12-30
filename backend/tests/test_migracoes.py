"""As migrações criam o mesmo banco que os modelos descrevem, e um banco antigo (de antes delas) segue sem perder dados."""
import os
import subprocess
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]


def _rodar(banco: str, codigo: str) -> str:
    env = {**os.environ, 'ETAL_BANCO': banco}
    r = subprocess.run([sys.executable, '-c', codigo], cwd=BASE, env=env, capture_output=True, text=True, timeout=120)
    assert r.returncode == 0, r.stderr
    return r.stdout


def test_migracoes_batem_com_os_modelos(tmp_path):
    banco = f'sqlite:///{tmp_path / "novo.db"}'
    _rodar(banco, 'from app.db import migrar; migrar()')
    # alembic check: falha se os modelos tiverem algo que as migrações não criam
    r = subprocess.run([str(Path(sys.executable).parent / 'alembic'), 'check'], cwd=BASE, env={**os.environ, 'ETAL_BANCO': banco},
                       capture_output=True, text=True, timeout=120)
    assert r.returncode == 0, r.stdout + r.stderr


def test_banco_antigo_e_atualizado_sem_perder_dados(tmp_path):
    banco = f'sqlite:///{tmp_path / "antigo.db"}'
    # banco como era antes: tabelas da revisão base, sem alembic_version, com uma pessoa
    _rodar(banco, (
        'from alembic.config import Config; from alembic import command; from app.db import BASE, engine; from sqlalchemy import text\n'
        "cfg = Config(str(BASE / 'alembic.ini')); command.upgrade(cfg, '0001')\n"
        "with engine.begin() as c:\n"
        "    c.execute(text('DROP TABLE alembic_version'))\n"
        "    c.execute(text(\"INSERT INTO pessoas (tipo, nome, papel) VALUES ('visitante', 'Pessoa Antiga', 'participante')\"))\n"
    ))
    saida = _rodar(banco, (
        'from app.db import migrar, engine; from sqlalchemy import text\n'
        'migrar()\n'
        "with engine.connect() as c:\n"
        "    print(c.execute(text('SELECT nome FROM pessoas')).scalar(), c.execute(text('SELECT version_num FROM alembic_version')).scalar())\n"
    ))
    assert saida.startswith('Pessoa Antiga ')


def test_banco_antigo_sem_alguma_tabela_ganha_as_que_faltam(tmp_path):
    """Banco de uma versão ainda mais antiga, sem a tabela de materiais (o caso do banco da Vercel)."""
    banco = f'sqlite:///{tmp_path / "bem-antigo.db"}'
    _rodar(banco, (
        'from alembic.config import Config; from alembic import command; from app.db import BASE, engine; from sqlalchemy import text\n'
        "cfg = Config(str(BASE / 'alembic.ini')); command.upgrade(cfg, '0001')\n"
        "with engine.begin() as c:\n"
        "    c.execute(text('DROP TABLE alembic_version'))\n"
        "    c.execute(text('DROP TABLE arquivos'))\n"
        "    c.execute(text(\"INSERT INTO pessoas (tipo, nome, papel) VALUES ('visitante', 'Pessoa Antiga', 'participante')\"))\n"
    ))
    saida = _rodar(banco, (
        'from app.db import migrar, engine; from sqlalchemy import text, inspect\n'
        'migrar()\n'
        "with engine.connect() as c:\n"
        "    print(c.execute(text('SELECT nome FROM pessoas')).scalar(), 'arquivos' in inspect(c).get_table_names(),\n"
        "          'publicacoes' in inspect(c).get_table_names())\n"
    ))
    assert saida.split() == ['Pessoa', 'Antiga', 'True', 'True']


def test_0020_preserva_banco_povoado_na_0019(tmp_path):
    import json
    import sqlite3

    arquivo = tmp_path / 'povoado.db'
    banco = f'sqlite:///{arquivo}'
    _rodar(banco, """
from alembic.config import Config
from alembic import command
command.upgrade(Config('alembic.ini'), '0019')
""")
    with sqlite3.connect(arquivo) as con:
        con.executescript("""
            PRAGMA foreign_keys=ON;
            INSERT INTO pessoas (id,tipo,nome,matricula,papel,credenciado_em) VALUES
              (7,'suap','Bia','777','participante','2025-05-04 09:20:00'),
              (8,'suap','Cris','888','organizacao',NULL);
            INSERT INTO atividades (id,tipo,titulo,curto,data,inicio,fim,extra) VALUES
              ('curso','Oficina','Curso','Curso','2025-05-04','09:00','11:00','{}'),
              ('mesa','Mesa','Debate','Debate','2025-05-06','09:00','11:00','{}');
            INSERT INTO agenda (pessoa_id,atividade_id) VALUES (7,'curso'), (8,'mesa');
            INSERT INTO presencas (pessoa_id,atividade_id,em,via) VALUES (7,'curso','2025-05-04 09:30:00','qr');
            INSERT INTO configuracao_evento VALUES (1,'{"app":{"nome":"Antigo"}}','2025-05-04 10:00:00',8);
            INSERT INTO equipe VALUES ('777',8,'2025-05-04 09:00:00');
            INSERT INTO suap_envios VALUES (7,'evento',21,'2025-05-04 10:00:00');
            INSERT INTO publicacoes (id,tipo,pessoa_id,pai_id,texto,mencoes,fotos,oculta,criada_em) VALUES
              ('a','post',7,NULL,'Oi','[]','[]',0,'2025-05-04 11:00:00'),
              ('b','comentario',8,'a','Olá','[]','[]',0,'2025-05-04 11:00:01');
            INSERT INTO curtidas VALUES (7,'b');
            INSERT INTO arquivos (id,atividade_id,nome,tipo,tamanho,dados) VALUES ('pdf','curso','Material','pdf',2,X'1234');
            INSERT INTO inscricoes (pessoa_id,atividade_id,grupo,dados,criada_em,atualizada_em)
              VALUES (7,'curso','turnos','{"turno":"Manhã"}','2025-05-01','2025-05-01');
            INSERT INTO resultados_jogos VALUES ('jogo',3,'{"final":["Bia"]}');
        """)
        tabelas = [t for t, in con.execute("SELECT name FROM sqlite_master WHERE type='table'")
                   if t not in ('alembic_version', 'configuracao_evento', 'pessoas')]
        antes = {t: con.execute(f'SELECT * FROM {t}').fetchall() for t in tabelas}
    _rodar(banco, 'from app.db import migrar; migrar(); migrar()')
    with sqlite3.connect(arquivo) as con:
        assert con.execute('PRAGMA foreign_key_check').fetchall() == []
        assert con.execute('SELECT version_num FROM alembic_version').fetchone() == ('0026',)
        for t in tabelas:
            depois = con.execute(f'SELECT * FROM {t}').fetchall()
            assert len(depois) == len(antes[t])
            for original, nova in zip(antes[t], depois):
                assert original == nova[:len(original)], t
            if t != 'links_acesso':
                assert con.execute(f'SELECT count(*) FROM {t} WHERE evento_id=1').fetchone()[0] == len(antes[t])
        assert con.execute('SELECT slug,inicio,fim,situacao,padrao,atualizado_por FROM eventos').fetchall() == [
            ('etal', '2025-05-04', '2025-05-06', 'publicado', 1, 8)]
        assert json.loads(con.execute('SELECT ajustes FROM eventos').fetchone()[0])['app']['nome'] == 'Antigo'
        assert con.execute('SELECT nome FROM pessoas ORDER BY id').fetchall() == [('Bia',), ('Cris',)]
        assert con.execute('SELECT pessoa_id,evento_id,papel,credenciado_em FROM participacoes ORDER BY pessoa_id').fetchall() == [
            (7, 1, 'organizacao', '2025-05-04 09:20:00'), (8, 1, 'organizacao', None)]


def test_sql_postgresql_da_plataforma():
    sql = _rodar('postgresql+psycopg://localhost/eventos', """
from alembic.config import Config
from alembic import command
command.upgrade(Config('alembic.ini'), '0019:0025', sql=True)
""")
    assert 'CREATE TABLE eventos (\n    id SERIAL NOT NULL' in sql
    assert 'INSERT INTO eventos (slug,' in sql  # a sequência gera o id do evento padrão
    assert 'PRIMARY KEY (pessoa_id, evento_id)' in sql
    assert 'email_confirmado BOOLEAN DEFAULT false NOT NULL' in sql
    assert 'UNIQUE (evento_id, pessoa_id, grupo)' in sql
    assert 'PRIMARY KEY (identificador, evento_id)' in sql
    assert 'token_hash VARCHAR(64) NOT NULL' in sql and 'PRIMARY KEY (token_hash)' in sql
    assert 'dados JSON NOT NULL' in sql and 'CREATE INDEX ix_passes_expira_em ON passes (expira_em)' in sql
    ordem = ['LEFT JOIN configuracao_evento', 'DROP TABLE configuracao_evento', 'UPDATE atividades SET evento_id=1',
             'ALTER COLUMN evento_id SET NOT NULL', 'FOREIGN KEY(evento_id) REFERENCES eventos (id) ON DELETE CASCADE;',
             'CREATE INDEX ix_atividades_evento_id', 'UPDATE pessoas SET email_confirmado', 'INSERT INTO participacoes',
             'DROP COLUMN papel', 'DROP COLUMN credenciado_em', 'CREATE TABLE passes', 'COMMIT;']
    pos = 0
    for trecho in ordem:
        pos = sql.index(trecho, pos) + len(trecho)


def test_volta_da_0023_e_0022(tmp_path):
    _rodar(f'sqlite:///{tmp_path / "volta.db"}', """
from alembic.config import Config
from alembic import command
from sqlalchemy import inspect
from app.db import engine
cfg = Config('alembic.ini')
command.upgrade(cfg, 'head')
command.downgrade(cfg, '0023')
assert 'chaves_da_conta' not in inspect(engine).get_table_names()
command.downgrade(cfg, '0022')
assert 'acessos_inscricao' not in inspect(engine).get_table_names()
command.downgrade(cfg, '0021')
assert not {'credenciais', 'convites'} & set(inspect(engine).get_table_names())
assert 'dados' not in {c['name'] for c in inspect(engine).get_columns('participacoes')}
assert 'origem_cafe' not in {c['name'] for c in inspect(engine).get_columns('pessoas')}
command.upgrade(cfg, 'head')
""")
