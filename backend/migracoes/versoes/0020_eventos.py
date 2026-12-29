"""Separa a conta da participação e vincula os dados existentes ao ETAL."""
from datetime import date
import re

from alembic import op
import sqlalchemy as sa

revision = '0020'
down_revision = '0019'

TABELAS = (
    'atividades', 'agenda', 'inscricoes', 'presencas', 'avaliacoes', 'configuracoes', 'avisos',
    'numeros_sala', 'equipe', 'cenarios_demo', 'arquivos', 'publicacoes', 'curtidas', 'salvos',
    'denuncias', 'moderacao', 'suap_envios', 'suap_situacoes', 'resultados_jogos', 'inscritos_suap',
    'turmas_professor', 'decisoes_professor', 'pareceres_professor', 'suap_formatos', 'cadastros_evento_suap',
)
COMPOSTAS = {
    'configuracoes', 'numeros_sala', 'equipe', 'cenarios_demo', 'suap_envios', 'suap_situacoes',
    'resultados_jogos', 'turmas_professor', 'decisoes_professor', 'pareceres_professor', 'suap_formatos',
    'cadastros_evento_suap',
}


def _padrao(con, eventos):
    from app.marca import base
    from app.config import config

    marca = base()
    evento, instituicao = marca['evento'], marca['instituicao']
    atividades = sa.table('atividades', sa.column('data', sa.Date))
    inicio, fim = con.execute(sa.select(sa.func.min(atividades.c.data), sa.func.max(atividades.c.data))).one()
    if not inicio:
        meses = 'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split()
        periodo = evento.get('periodo', '').lower()
        mes = next((i for i, nome in enumerate(meses, 1) if nome in periodo), 12)
        dias = [int(n) for n in re.findall(r'\b[0-9]{1,2}\b', periodo)] or [3, 4]
        ano = int(evento.get('ano', 2026))
        inicio, fim = date(ano, mes, dias[0]), date(ano, mes, dias[-1])
    antiga = sa.Table('configuracao_evento', sa.MetaData(), autoload_with=con)
    linha = con.execute(sa.select(antiga).where(antiga.c.id == 1)).first()
    ajustes = dict(linha.ajustes) if linha else {}
    ajustes.setdefault('suap', {'evento': config().suap_evento})
    dados = dict(slug='etal', nome=evento['nome'], sigla=evento['sigla'], resumo='', descricao=evento.get('sobre', ''),
                 inicio=inicio, fim=fim, fuso=config().fuso, local=instituicao.get('nome', ''),
                 cidade=instituicao.get('cidade', ''), modalidade='presencial', situacao='publicado', padrao=True,
                 link_online='', ajustes=ajustes, inscricao={'modo': 'externa', 'link': evento.get('inscricao', '')})
    if linha:
        dados.update(atualizado_por=linha.atualizado_por, atualizado_em=linha.atualizado_em)
    con.execute(eventos.insert().values(**dados))
    op.drop_table('configuracao_evento')


def _vincular(con, nome):
    insp = sa.inspect(con)
    op.add_column(nome, sa.Column('evento_id', sa.Integer()))
    tabela = sa.table(nome, sa.column('evento_id'))
    con.execute(tabela.update().values(evento_id=1))
    pk = insp.get_pk_constraint(nome)
    nomes = {'pk': 'pk_%(table_name)s', 'uq': 'uq_%(table_name)s'}
    with op.batch_alter_table(nome, naming_convention=nomes) as lote:
        lote.alter_column('evento_id', existing_type=sa.Integer(), nullable=False)
        lote.create_foreign_key(f'fk_{nome}_evento', 'eventos', ['evento_id'], ['id'], ondelete='CASCADE')
        lote.create_index(f'ix_{nome}_evento_id', ['evento_id'])
        if nome in COMPOSTAS:
            lote.drop_constraint(pk['name'] or f'pk_{nome}', type_='primary')
            lote.create_primary_key(f'pk_{nome}', [*pk['constrained_columns'], 'evento_id'])
        if nome == 'inscricoes':
            unica = insp.get_unique_constraints(nome)[0]
            lote.drop_constraint(unica['name'] or 'uq_inscricoes', type_='unique')
            lote.create_unique_constraint('uq_inscricoes_grupo', ['evento_id', 'pessoa_id', 'grupo'])
        if nome == 'equipe':
            lote.add_column(sa.Column('papel', sa.String(16), nullable=False, server_default='organizacao'))


def upgrade():
    con = op.get_bind()
    if con.dialect.name == 'sqlite' and con.exec_driver_sql('PRAGMA foreign_keys').scalar():
        raise RuntimeError('Use app.db.migrar() para reconstruir as tabelas sem exclusões em cascata.')
    eventos = op.create_table('eventos',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('slug', sa.String(length=40), nullable=False),
        sa.Column('nome', sa.String(length=200), nullable=False),
        sa.Column('sigla', sa.String(length=40), nullable=False),
        sa.Column('resumo', sa.String(length=500), nullable=False),
        sa.Column('descricao', sa.Text(), nullable=False),
        sa.Column('inicio', sa.Date(), nullable=False),
        sa.Column('fim', sa.Date(), nullable=False),
        sa.Column('hora_inicio', sa.String(length=5), nullable=True),
        sa.Column('hora_fim', sa.String(length=5), nullable=True),
        sa.Column('fuso', sa.String(length=64), nullable=False),
        sa.Column('local', sa.String(length=300), nullable=False),
        sa.Column('cidade', sa.String(length=120), nullable=False),
        sa.Column('modalidade', sa.String(length=16), nullable=False),
        sa.Column('link_online', sa.String(length=1000), nullable=False),
        sa.Column('situacao', sa.String(length=16), nullable=False),
        sa.Column('padrao', sa.Boolean(), nullable=False),
        sa.Column('ajustes', sa.JSON(), nullable=False),
        sa.Column('inscricao', sa.JSON(), nullable=False),
        sa.Column('dominio', sa.String(length=253), nullable=True),
        sa.Column('dominio_token', sa.String(length=128), nullable=True),
        sa.Column('dominio_situacao', sa.String(length=16), nullable=True),
        sa.Column('dominio_erro', sa.Text(), nullable=True),
        sa.Column('dominio_conferido_em', sa.DateTime(), nullable=True),
        sa.Column('publicacao_pedida_em', sa.DateTime(), nullable=True),
        sa.Column('criado_por', sa.Integer(), nullable=True),
        sa.Column('criado_em', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('atualizado_em', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('atualizado_por', sa.Integer(), nullable=True),
        sa.ForeignKeyConstraint(['atualizado_por'], ['pessoas.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['criado_por'], ['pessoas.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('dominio'),
        sa.UniqueConstraint('slug'),
        sqlite_autoincrement=True
    )
    op.create_table('participacoes',
        sa.Column('pessoa_id', sa.Integer(), nullable=False),
        sa.Column('papel', sa.String(length=16), nullable=False),
        sa.Column('credenciado_em', sa.DateTime(), nullable=True),
        sa.Column('inscrito_em', sa.DateTime(), nullable=True),
        sa.Column('situacao', sa.String(length=16), nullable=True),
        sa.Column('respostas', sa.JSON(), nullable=False),
        sa.Column('criada_em', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('evento_id', sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(['evento_id'], ['eventos.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['pessoa_id'], ['pessoas.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('pessoa_id', 'evento_id')
    )
    op.create_index('ix_participacoes_evento_id', 'participacoes', ['evento_id'])
    _padrao(con, eventos)
    for nome in TABELAS:
        _vincular(con, nome)

    op.add_column('pessoas', sa.Column('email_confirmado', sa.Boolean(), nullable=False, server_default=sa.false()))
    con.execute(sa.text("""
        UPDATE pessoas SET email_confirmado = true WHERE email IS NOT NULL AND
        (tipo = 'suap' OR EXISTS (SELECT 1 FROM links_acesso l WHERE l.pessoa_id = pessoas.id AND l.usado_em IS NOT NULL))
    """))
    con.execute(sa.text("""
        INSERT INTO participacoes (pessoa_id, evento_id, papel, credenciado_em, respostas, criada_em)
        SELECT id, 1, CASE WHEN EXISTS (
            SELECT 1 FROM equipe e WHERE e.identificador = lower(p.matricula)
            OR (p.email_confirmado AND e.identificador = lower(p.email))
        ) THEN 'organizacao' ELSE papel END, credenciado_em, '{}', criado_em FROM pessoas p
    """))
    with op.batch_alter_table('pessoas') as lote:
        lote.drop_column('papel')
        lote.drop_column('credenciado_em')


def downgrade():
    raise RuntimeError('Vários eventos não cabem no esquema anterior. Restaure o backup da revisão 0019.')
