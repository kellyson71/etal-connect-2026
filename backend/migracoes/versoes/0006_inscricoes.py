"""inscrições feitas no app nas competições

Revisão: 0006
Anterior: 0005
Criada em: 2026-12-01 09:00:00
"""
from alembic import op
import sqlalchemy as sa


revision = '0006'
down_revision = '0005'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'inscricoes',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('pessoa_id', sa.Integer(), nullable=False),
        sa.Column('atividade_id', sa.String(length=64), nullable=False),
        sa.Column('grupo', sa.String(length=64), nullable=False),
        sa.Column('dados', sa.JSON(), nullable=False),
        sa.Column('criada_em', sa.DateTime(), nullable=False),
        sa.Column('atualizada_em', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['pessoa_id'], ['pessoas.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['atividade_id'], ['atividades.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('pessoa_id', 'grupo'),
    )
    op.create_index('ix_inscricoes_atividade_id', 'inscricoes', ['atividade_id'])


def downgrade() -> None:
    op.drop_index('ix_inscricoes_atividade_id', table_name='inscricoes')
    op.drop_table('inscricoes')
