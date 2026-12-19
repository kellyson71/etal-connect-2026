"""Vínculo da pessoa (aluno ou servidor, pelo domínio do e-mail ou pela federação) e matrícula digitada no primeiro
acesso, quando o evento pede."""
from alembic import op
import sqlalchemy as sa

revision = '0018'
down_revision = '0017'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('pessoas') as t:
        t.add_column(sa.Column('vinculo', sa.String(16), nullable=True))
        t.add_column(sa.Column('matricula_informada', sa.String(40), nullable=True))


def downgrade():
    with op.batch_alter_table('pessoas') as t:
        t.drop_column('matricula_informada')
        t.drop_column('vinculo')
