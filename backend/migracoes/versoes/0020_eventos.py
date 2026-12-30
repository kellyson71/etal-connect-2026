"""Separa a conta da participação e vincula os dados existentes ao ETAL."""
from datetime import date
import json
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
# Chaves da revisão 0019. No modo --sql não há conexão para consultar o catálogo.
COMPOSTAS = {
    'configuracoes': ['chave'], 'numeros_sala': ['chave'], 'equipe': ['identificador'], 'cenarios_demo': ['id'],
    'suap_envios': ['pessoa_id', 'alvo'], 'suap_situacoes': ['pessoa_id', 'alvo'], 'resultados_jogos': ['jogo'],
    'turmas_professor': ['pessoa_id'], 'decisoes_professor': ['professor_id', 'matricula', 'atividade_id'],
    'pareceres_professor': ['professor_id', 'matricula'], 'suap_formatos': ['endpoint'],
    'cadastros_evento_suap': ['pessoa_id'],
}


def _periodo(evento):
    meses = 'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split()
    periodo = evento.get('periodo', '').lower()
    mes = next((i for i, nome in enumerate(meses, 1) if nome in periodo), 12)
    dias = [int(n) for n in re.findall(r'\b[0-9]{1,2}\b', periodo)] or [3, 4]
    ano = int(evento.get('ano', 2026))
    return date(ano, mes, dias[0]), date(ano, mes, dias[-1])


def _padrao(con, eventos):
    from app.marca import base
    from app.config import config

    marca = base()
    evento, instituicao = marca['evento'], marca['instituicao']
    atividades = sa.table('atividades', sa.column('data', sa.Date))
    datas = sa.select(sa.func.min(atividades.c.data).label('inicio'), sa.func.max(atividades.c.data).label('fim'))
    dados = dict(slug='etal', nome=evento['nome'], sigla=evento['sigla'], resumo='', descricao=evento.get('sobre', ''),
                 fuso=config().fuso, local=instituicao.get('nome', ''), cidade=instituicao.get('cidade', ''),
                 modalidade='presencial', situacao='publicado', padrao=True, link_online='')
    ajustes = {'suap': {'evento': config().suap_evento}}
    inscricao = {'modo': 'externa', 'link': evento.get('inscricao', '')}
    if con.dialect.name == 'postgresql':
        # O próprio banco lê os dados antigos, inclusive ao executar o script gerado por --sql.
        inicio, fim = _periodo(evento)
        con.execute(sa.text("""
            INSERT INTO eventos (slug, nome, sigla, resumo, descricao, fuso, local, cidade, modalidade, situacao,
                                 padrao, link_online, inicio, fim, ajustes, inscricao, atualizado_por, atualizado_em)
            SELECT :slug, :nome, :sigla, :resumo, :descricao, :fuso, :local, :cidade, :modalidade, :situacao,
                   :padrao, :link_online, coalesce(d.inicio, :inicio), coalesce(d.fim, :fim),
                   CAST(CAST(:ajustes AS jsonb) || coalesce(CAST(c.ajustes AS jsonb), '{}'::jsonb) AS json),
                   CAST(:inscricao AS json), c.atualizado_por, coalesce(c.atualizado_em, now())
            FROM (SELECT min(data) AS inicio, max(data) AS fim FROM atividades) d
            LEFT JOIN configuracao_evento c ON c.id = 1
        """).bindparams(**dados, inicio=inicio, fim=fim, ajustes=json.dumps(ajustes), inscricao=json.dumps(inscricao)))
    else:
        inicio, fim = con.execute(datas).one()
        if not inicio:
            inicio, fim = _periodo(evento)
        antiga = sa.Table('configuracao_evento', sa.MetaData(), autoload_with=con)
        linha = con.execute(sa.select(antiga).where(antiga.c.id == 1)).first()
        if linha:
            ajustes.update(linha.ajustes)
            dados.update(atualizado_por=linha.atualizado_por, atualizado_em=linha.atualizado_em)
        con.execute(eventos.insert().values(**dados, inicio=inicio, fim=fim, ajustes=ajustes, inscricao=inscricao))
    op.drop_table('configuracao_evento')


def _vincular(con, nome):
    insp = None if op.get_context().as_sql else sa.inspect(con)
    op.add_column(nome, sa.Column('evento_id', sa.Integer()))
    tabela = sa.table(nome, sa.column('evento_id', sa.Integer))
    con.execute(tabela.update().values(evento_id=1))
    nomes = {'pk': 'pk_%(table_name)s', 'uq': 'uq_%(table_name)s'}
    with op.batch_alter_table(nome, naming_convention=nomes) as lote:
        lote.alter_column('evento_id', existing_type=sa.Integer(), nullable=False)
        lote.create_foreign_key(f'fk_{nome}_evento', 'eventos', ['evento_id'], ['id'], ondelete='CASCADE')
        lote.create_index(f'ix_{nome}_evento_id', ['evento_id'])
        if nome in COMPOSTAS:
            chave = insp.get_pk_constraint(nome)['name'] if insp else f'{nome}_pkey'
            lote.drop_constraint(chave or f'pk_{nome}', type_='primary')
            lote.create_primary_key(f'pk_{nome}', [*COMPOSTAS[nome], 'evento_id'])
        if nome == 'inscricoes':
            chave = insp.get_unique_constraints(nome)[0]['name'] if insp else 'inscricoes_pessoa_id_grupo_key'
            lote.drop_constraint(chave or 'uq_inscricoes', type_='unique')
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
