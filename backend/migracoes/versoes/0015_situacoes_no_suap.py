"""Motivo de cada envio ao SUAP ainda não confirmado (fora do evento, sem inscrição, vagas lotadas...)."""
from alembic import op
import sqlalchemy as sa

revision = '0015'
down_revision = '0014'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('suap_situacoes',
                    sa.Column('pessoa_id', sa.Integer(), sa.ForeignKey('pessoas.id', ondelete='CASCADE'), primary_key=True),
                    sa.Column('alvo', sa.String(24), primary_key=True), sa.Column('situacao', sa.String(24), nullable=False),
                    sa.Column('em', sa.DateTime(), nullable=False))


def downgrade():
    op.drop_table('suap_situacoes')
