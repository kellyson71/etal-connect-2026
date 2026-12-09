"""Decisões do professor sobre as presenças dos alunos no painel (validado ou recusado) e o parecer sobre cada aluno."""
from alembic import op
import sqlalchemy as sa

revision = '0017'
down_revision = '0016_cadastro'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('decisoes_professor',
                    sa.Column('professor_id', sa.Integer(), sa.ForeignKey('pessoas.id', ondelete='CASCADE'), primary_key=True),
                    sa.Column('matricula', sa.String(32), primary_key=True),
                    sa.Column('atividade_id', sa.String(64), primary_key=True),
                    sa.Column('decisao', sa.String(12), nullable=False), sa.Column('em', sa.DateTime(), nullable=False))
    op.create_table('pareceres_professor',
                    sa.Column('professor_id', sa.Integer(), sa.ForeignKey('pessoas.id', ondelete='CASCADE'), primary_key=True),
                    sa.Column('matricula', sa.String(32), primary_key=True),
                    sa.Column('texto', sa.Text(), nullable=False), sa.Column('em', sa.DateTime(), nullable=False))


def downgrade():
    op.drop_table('pareceres_professor')
    op.drop_table('decisoes_professor')
