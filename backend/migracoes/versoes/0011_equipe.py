"""equipe com acesso de organização dada pelo painel (matrícula ou e-mail)

Revisão: 0011
Anterior: 0010
Criada em: 2026-12-03 08:30:00
"""
from alembic import op
import sqlalchemy as sa


revision = '0011'
down_revision = '0010'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'equipe',
        sa.Column('identificador', sa.String(length=254), nullable=False),
        sa.Column('adicionado_por', sa.Integer(), nullable=True),
        sa.Column('adicionado_em', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['adicionado_por'], ['pessoas.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('identificador'),
    )


def downgrade() -> None:
    op.drop_table('equipe')
