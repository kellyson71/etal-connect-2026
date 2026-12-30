"""Credenciais guardadas no perfil de quem organiza."""
from alembic import op
import sqlalchemy as sa

revision = '0024'
down_revision = '0023'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('chaves_da_conta',
                    sa.Column('pessoa_id', sa.Integer(), sa.ForeignKey('pessoas.id', ondelete='CASCADE'), primary_key=True),
                    sa.Column('provedor', sa.String(16), primary_key=True),
                    sa.Column('cifrada', sa.LargeBinary(), nullable=False),
                    sa.Column('atualizada_em', sa.DateTime(), nullable=False))


def downgrade():
    op.drop_table('chaves_da_conta')
