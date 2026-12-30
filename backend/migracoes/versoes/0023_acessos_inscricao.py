"""Acesso e proteção contra reenvio das inscrições sem login."""
from alembic import op
import sqlalchemy as sa

revision = '0023'
down_revision = '0022'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('acessos_inscricao',
                    sa.Column('pessoa_id', sa.Integer(), sa.ForeignKey('pessoas.id', ondelete='CASCADE'), primary_key=True),
                    sa.Column('evento_id', sa.Integer(), sa.ForeignKey('eventos.id', ondelete='CASCADE'), nullable=False),
                    sa.Column('token_hash', sa.String(64), nullable=False, unique=True),
                    sa.Column('expira_em', sa.DateTime(), nullable=False),
                    sa.Column('chave_hash', sa.String(64)),
                    sa.Column('pedido_hash', sa.String(64)),
                    sa.UniqueConstraint('evento_id', 'chave_hash'))
    op.create_index('ix_acessos_inscricao_evento_id', 'acessos_inscricao', ['evento_id'])


def downgrade():
    op.drop_table('acessos_inscricao')
