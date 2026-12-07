"""Cadastro de participantes para importação no SUAP."""
from alembic import op
import sqlalchemy as sa

revision = '0016_cadastro'
down_revision = '0015'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('cadastros_evento_suap',
        sa.Column('pessoa_id', sa.Integer(), sa.ForeignKey('pessoas.id', ondelete='CASCADE'), primary_key=True),
        *(sa.Column(k, sa.String(n), nullable=False) for k, n in
          [('cpf', 11), ('nome', 200), ('email', 254), ('perfil', 32), ('telefone', 11)]))


def downgrade():
    op.drop_table('cadastros_evento_suap')
