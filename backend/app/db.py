"""Banco: SQLite para desenvolver, PostgreSQL em produção (ETAL_BANCO=postgresql+psycopg://...)."""
from collections.abc import Iterator
from pathlib import Path

from sqlalchemy import Column, MetaData, Select, Table, create_engine, event, inspect
from sqlalchemy.sql import visitors
from sqlalchemy.sql.elements import TextClause
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker, with_loader_criteria

from .config import config
from .evento_atual import evento_id


class Base(DeclarativeBase):
    pass


def _engine(url: str):
    if url.startswith('sqlite'):
        eng = create_engine(url, connect_args={'check_same_thread': False})
        event.listen(eng, 'connect', lambda c, _: c.execute('PRAGMA foreign_keys=ON'))
        return eng
    c = config()
    return create_engine(url, pool_pre_ping=True, pool_size=c.banco_conexoes, max_overflow=c.banco_extras, pool_timeout=15)


engine = _engine(config().banco)


class SessaoEvento(Session):
    def get(self, entity, ident, **opcoes):
        """Completa chaves compostas e protege também os objetos que já estão na sessão."""
        from .modelos import ChaveDoEvento, DoEvento
        if issubclass(entity, ChaveDoEvento):
            if isinstance(ident, dict):
                ident = {'evento_id': evento_id(), **ident}
            else:
                chave = ident if isinstance(ident, (tuple, list)) else (ident,)
                if len(chave) == len(inspect(entity).primary_key) - 1:
                    ident = (*chave, evento_id())
        linha = super().get(entity, ident, **opcoes)
        if isinstance(linha, DoEvento) and linha.evento_id != evento_id():
            return None
        return linha


SessionLocal = sessionmaker(bind=engine, class_=SessaoEvento, expire_on_commit=False)


@event.listens_for(SessaoEvento, 'do_orm_execute')
def _filtrar(execucao):
    from .modelos import DoEvento
    comando = execucao.statement
    eid = evento_id()
    if execucao.is_select or execucao.is_delete or execucao.is_update:
        if execucao.is_orm_statement:
            execucao.statement = comando.options(with_loader_criteria(
                DoEvento, lambda m: m.evento_id == eid, include_aliases=True))
        # SQL Core não carrega o mapeamento. Recuse tabelas cruas até em subconsultas.
        for t in visitors.iterate(comando):
            if isinstance(t, TextClause):
                raise ValueError('Use o modelo do evento na consulta.')
            if isinstance(t, Select):
                fontes = (*t._raw_columns, *t._from_obj, *(j[0] for j in t._setup_joins))
                if any(isinstance(f, (Table, Column)) and not f._annotations.get('parententity')
                       and 'evento_id' in (f.table if isinstance(f, Column) else f).c for f in fontes):
                    raise ValueError('Use o modelo do evento na consulta.')
                if t._propagate_attrs.get('compile_state_plugin') != 'orm' and any(
                        isinstance(f, Table) and 'evento_id' in f.c for f in visitors.iterate(t)):
                    raise ValueError('Use o modelo do evento na consulta.')
        if not execucao.is_orm_statement and not execucao.is_select:
            raise ValueError('Use o modelo do evento na alteração.')
        if execucao.is_update:
            colunas = {getattr(c, 'key', c) for c in comando._values or ()}
            if execucao.is_executemany or 'evento_id' in colunas or 'evento_id' in (execucao.parameters or {}):
                raise ValueError('Não é possível mudar o evento.')
    elif not execucao.is_orm_statement or execucao.is_insert:
        raise ValueError('Use os modelos para ler e gravar os dados do evento.')


@event.listens_for(SessaoEvento, 'before_flush')
def _preencher(db, contexto, objetos):
    from .modelos import DoEvento, Pessoa
    eid = evento_id()
    for pessoa in list(db.new):
        if isinstance(pessoa, Pessoa) and getattr(pessoa, '_inicial', None) is not None:
            pessoa._participacoes.append(pessoa._inicial)
    for linha in db.new | db.dirty | db.deleted:
        if isinstance(linha, DoEvento):
            if linha in db.new and linha.evento_id is None:
                linha.evento_id = eid
            if linha.evento_id != eid or (linha not in db.new and inspect(linha).attrs.evento_id.history.has_changes()):
                raise ValueError('Este registro pertence a outro evento.')


BASE = Path(__file__).resolve().parents[1]
REVISAO_BASE = '0001'  # tabelas como estavam antes das migrações
TABELAS_BASE = ('pessoas', 'atividades', 'agenda', 'presencas', 'avisos', 'numeros_sala', 'links_acesso', 'cenarios_demo',
                'arquivos')


def migrar() -> None:
    """Leva o banco até a última migração (migracoes/versoes/). Um banco criado antes das migrações (com as tabelas e
    sem alembic_version) é marcado na revisão base e segue dali. Se ele for de uma versão ainda mais antiga, sem alguma
    tabela da revisão base (o banco da Vercel não tinha a de materiais), essas tabelas são criadas antes."""
    from alembic import command
    from alembic.config import Config

    cfg = Config(str(BASE / 'alembic.ini'))
    with engine.connect() as con:
        sqlite = con.dialect.name == 'sqlite'
        # A reconstrução de uma tabela mãe não pode apagar os filhos por cascata.
        if sqlite:
            con.exec_driver_sql('PRAGMA foreign_keys=OFF')
            con.commit()
        try:
            with con.begin():
                _atualizar(con, cfg, command)
                if sqlite and con.exec_driver_sql('PRAGMA foreign_key_check').first():
                    raise ValueError('Há referências inválidas no banco migrado.')
        finally:
            if sqlite:
                con.exec_driver_sql('PRAGMA foreign_keys=ON')


def _atualizar(con, cfg, command):
    tabelas = set(inspect(con).get_table_names())
    cfg.attributes['conexao'] = con
    if 'pessoas' in tabelas and 'alembic_version' not in tabelas:
        faltam = set(TABELAS_BASE) - tabelas
        if faltam:
            # Recupera a definição da época, antes de existirem eventos e suas chaves.
            with create_engine('sqlite://').begin() as antigo:
                cfg.attributes['conexao'] = antigo
                command.upgrade(cfg, REVISAO_BASE)
                esquema = MetaData()
                esquema.reflect(antigo)
                esquema.create_all(con, tables=[esquema.tables[t] for t in faltam])
            cfg.attributes['conexao'] = con
        command.stamp(cfg, REVISAO_BASE)
    command.upgrade(cfg, 'head')


def sessao() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
