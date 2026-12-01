"""nome da sala definido pela organização, ao lado do número

Revisão: 0007
Anterior: 0006
Criada em: 2026-12-01 12:30:00
"""
from alembic import op
import sqlalchemy as sa


revision = '0007'
down_revision = '0006'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('numeros_sala', sa.Column('nome', sa.String(length=60), nullable=True))


def downgrade() -> None:
    op.drop_column('numeros_sala', 'nome')
