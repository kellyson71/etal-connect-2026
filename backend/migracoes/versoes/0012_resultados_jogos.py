"""Resultados dos jogos por edição."""
from alembic import op
import sqlalchemy as sa

revision = '0012'
down_revision = '0011'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('resultados_jogos', sa.Column('jogo', sa.String(64), primary_key=True),
                    sa.Column('versao', sa.Integer(), nullable=False), sa.Column('partidas', sa.JSON(), nullable=False))


def downgrade():
    op.drop_table('resultados_jogos')
