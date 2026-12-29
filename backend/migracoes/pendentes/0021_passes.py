"""Tentativas OAuth e passes de uso único."""
from alembic import op
import sqlalchemy as sa

revision = '0021'
down_revision = '0020'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('passes',
                    sa.Column('token_hash', sa.String(64), primary_key=True),
                    sa.Column('finalidade', sa.String(32), nullable=False),
                    sa.Column('host', sa.String(253), nullable=False),
                    sa.Column('cookie_hash', sa.String(64), nullable=True),
                    sa.Column('expira_em', sa.DateTime(), nullable=False),
                    sa.Column('dados', sa.JSON(), nullable=False))
    op.create_index('ix_passes_expira_em', 'passes', ['expira_em'])


def downgrade():
    op.drop_table('passes')
