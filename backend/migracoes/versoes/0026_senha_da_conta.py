"""Senha da conta criada pelo cadastro do evento (só o resumo com sal)."""
from alembic import op
import sqlalchemy as sa

revision = '0026'
down_revision = '0025'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('pessoas', sa.Column('senha_hash', sa.String(200), nullable=True))


def downgrade():
    with op.batch_alter_table('pessoas') as t:
        t.drop_column('senha_hash')
