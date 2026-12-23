"""Ajustes da marca feitos pela organização em Configurações do evento (nome, cores, formas de entrar e módulos)."""
from alembic import op
import sqlalchemy as sa

revision = '0019'
down_revision = '0018'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('configuracao_evento',
                    sa.Column('id', sa.Integer(), primary_key=True),
                    sa.Column('ajustes', sa.JSON(), nullable=False),
                    sa.Column('atualizado_em', sa.DateTime(), nullable=False),
                    sa.Column('atualizado_por', sa.Integer(), sa.ForeignKey('pessoas.id', ondelete='SET NULL'), nullable=True))


def downgrade():
    op.drop_table('configuracao_evento')
