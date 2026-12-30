"""Conteúdo dos arquivos no banco, para hospedagens sem disco próprio (app/arquivos.py)."""
from alembic import op
import sqlalchemy as sa

revision = '0027'
down_revision = '0026'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('arquivos_guardados', sa.Column('chave', sa.String(80), primary_key=True),
                    sa.Column('dados', sa.LargeBinary, nullable=False))


def downgrade():
    op.drop_table('arquivos_guardados')
