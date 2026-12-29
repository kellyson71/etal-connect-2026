"""Dados da inscrição, credenciais e convites da equipe."""
from alembic import op
import sqlalchemy as sa

revision = '0022'
down_revision = '0021'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('pessoas', sa.Column('origem_cafe', sa.String(64)))
    op.create_index('ix_pessoas_origem_cafe', 'pessoas', ['origem_cafe'], unique=True)
    op.add_column('participacoes', sa.Column('dados', sa.JSON(), nullable=False, server_default='{}'))
    op.create_table('credenciais',
                    sa.Column('provedor', sa.String(16), primary_key=True),
                    sa.Column('evento_id', sa.Integer(), sa.ForeignKey('eventos.id', ondelete='CASCADE'), primary_key=True),
                    sa.Column('cifrada', sa.LargeBinary(), nullable=False),
                    sa.Column('atualizada_em', sa.DateTime(), nullable=False))
    op.create_index('ix_credenciais_evento_id', 'credenciais', ['evento_id'])
    op.create_table('convites',
                    sa.Column('id', sa.Integer(), primary_key=True),
                    sa.Column('evento_id', sa.Integer(), sa.ForeignKey('eventos.id', ondelete='CASCADE'), nullable=False),
                    sa.Column('token_hash', sa.String(64), nullable=False, unique=True),
                    sa.Column('papel', sa.String(16), nullable=False),
                    sa.Column('criado_por', sa.Integer(), sa.ForeignKey('pessoas.id', ondelete='SET NULL')),
                    sa.Column('expira_em', sa.DateTime(), nullable=False), sqlite_autoincrement=True)
    op.create_index('ix_convites_evento_id', 'convites', ['evento_id'])


def downgrade():
    op.drop_index('ix_pessoas_origem_cafe', table_name='pessoas')
    op.drop_column('pessoas', 'origem_cafe')
    op.drop_table('convites')
    op.drop_table('credenciais')
    op.drop_column('participacoes', 'dados')
