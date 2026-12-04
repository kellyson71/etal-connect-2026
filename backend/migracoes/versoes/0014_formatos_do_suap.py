"""Formato das respostas da API do SUAP para contas de professor (estrutura, sem dados pessoais)."""
from alembic import op
import sqlalchemy as sa

revision = '0014'
down_revision = '0013'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('suap_formatos', sa.Column('endpoint', sa.String(160), primary_key=True),
                    sa.Column('status', sa.JSON(), nullable=False), sa.Column('formato', sa.JSON(), nullable=True),
                    sa.Column('exemplos', sa.JSON(), nullable=False), sa.Column('vezes', sa.Integer(), nullable=False),
                    sa.Column('em', sa.DateTime(), nullable=False))


def downgrade():
    op.drop_table('suap_formatos')
