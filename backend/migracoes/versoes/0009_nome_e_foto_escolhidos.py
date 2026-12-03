"""nome e foto escolhidos pela pessoa no app (o login do SUAP não mexe neles)

Revisão: 0009
Anterior: 0008
Criada em: 2026-12-02 21:30:00
"""
from alembic import op
import sqlalchemy as sa


revision = '0009'
down_revision = '0008'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('pessoas', sa.Column('nome_exibido', sa.String(length=80), nullable=True))
    op.add_column('pessoas', sa.Column('foto_exibida', sa.String(length=300), nullable=True))


def downgrade() -> None:
    op.drop_column('pessoas', 'foto_exibida')
    op.drop_column('pessoas', 'nome_exibido')
