"""Painel do professor: listas de inscritos do SUAP por atividade e as turmas (diários) de cada professor."""
from alembic import op
import sqlalchemy as sa

revision = '0013'
down_revision = '0012'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('inscritos_suap', sa.Column('id', sa.Integer(), primary_key=True),
                    sa.Column('atividade_id', sa.String(64), sa.ForeignKey('atividades.id', ondelete='CASCADE'), nullable=False),
                    sa.Column('nome', sa.String(200), nullable=False))
    op.create_index('ix_inscritos_suap_atividade_id', 'inscritos_suap', ['atividade_id'])
    op.create_table('turmas_professor',
                    sa.Column('pessoa_id', sa.Integer(), sa.ForeignKey('pessoas.id', ondelete='CASCADE'), primary_key=True),
                    sa.Column('turmas', sa.JSON(), nullable=False),
                    sa.Column('atualizado_em', sa.DateTime(), nullable=False))


def downgrade():
    op.drop_table('turmas_professor')
    op.drop_index('ix_inscritos_suap_atividade_id', 'inscritos_suap')
    op.drop_table('inscritos_suap')
