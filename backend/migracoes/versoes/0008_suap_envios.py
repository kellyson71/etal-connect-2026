"""presenças já repassadas ao SUAP (credenciamento no evento e presença nos minicursos)

Revisão: 0008
Anterior: 0007
Criada em: 2026-12-02 15:30:00
"""
from alembic import op
import sqlalchemy as sa


revision = '0008'
down_revision = '0007'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'suap_envios',
        sa.Column('pessoa_id', sa.Integer(), sa.ForeignKey('pessoas.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('alvo', sa.String(length=24), primary_key=True),
        sa.Column('participante', sa.Integer(), nullable=True),
        sa.Column('em', sa.DateTime(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table('suap_envios')
