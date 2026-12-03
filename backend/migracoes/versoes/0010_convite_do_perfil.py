"""quando o convite "Monte seu perfil" foi mostrado à pessoa (aparece uma vez por pessoa, em qualquer aparelho)

Revisão: 0010
Anterior: 0009
Criada em: 2026-12-02 22:40:00
"""
from alembic import op
import sqlalchemy as sa


revision = '0010'
down_revision = '0009'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('pessoas', sa.Column('convite_perfil_em', sa.DateTime(), nullable=True))


def downgrade() -> None:
    op.drop_column('pessoas', 'convite_perfil_em')
