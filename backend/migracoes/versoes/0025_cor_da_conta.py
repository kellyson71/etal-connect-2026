"""Cor que a pessoa escolheu para o próprio perfil."""
from alembic import op
import sqlalchemy as sa

revision = '0025'
down_revision = '0024'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('pessoas', sa.Column('cor', sa.String(7), nullable=True))


def downgrade():
    with op.batch_alter_table('pessoas') as t:
        t.drop_column('cor')
