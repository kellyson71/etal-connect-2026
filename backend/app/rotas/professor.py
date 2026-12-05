"""Painel do professor (prototipo/professor.html): os alunos das turmas do SUAP e o que fizeram no ETAL."""
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from .. import formatos, professor, professor_planilha
from ..db import sessao
from ..modelos import Pessoa, TurmasProfessor
from ..seguranca import pessoa_atual

rota = APIRouter(prefix='/api/professor', tags=['professor'])
XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'


def _turmas(p: Pessoa, db: Session) -> tuple[TurmasProfessor | None, bool, list[dict]]:
    salvas = db.get(TurmasProfessor, p.id)
    org = p.papel == 'organizacao'
    if not salvas and not org:
        raise HTTPException(403, 'Este painel é para professores. Entre com a sua conta de servidor do SUAP.')
    turmas = list(salvas.turmas) if salvas else []
    if org:
        turmas += professor.turmas_por_curso(db)
    return salvas, org, turmas


def _resumidas(turmas: list[dict]) -> list[dict]:
    return [{**{k: v for k, v in t.items() if k != 'alunos'}, 'alunos': [a['matricula'] for a in t['alunos']]} for t in turmas]


@rota.get('/painel')
def painel(p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Turmas do professor (lidas do SUAP no login) com os alunos: presenças, horários das leituras, alertas, inscrições
    no SUAP e favos. Cada professor vê só os alunos dos próprios diários; a organização vê também todos os
    participantes, separados por curso."""
    salvas, org, turmas = _turmas(p, db)
    return {'professor': {'nome': formatos.nome_de(p), 'org': org},
            'atualizadoEm': salvas.atualizado_em.isoformat() if salvas else None,
            'turmas': _resumidas(turmas), **professor.painel(db, turmas)}


@rota.get('/planilha')
def planilha(turma: str | None = None, separadas: bool = False, p: Pessoa = Depends(pessoa_atual),
             db: Session = Depends(sessao)):
    """Planilha .xlsx do painel: todas as turmas (uma aba por turma, mais Resumo e Presenças), só uma (?turma=<id>) ou
    um .zip com uma planilha por turma (?separadas=true)."""
    _, _, turmas = _turmas(p, db)
    if turma:
        turmas = [t for t in turmas if t['id'] == turma]
        if not turmas:
            raise HTTPException(404, 'Turma não encontrada.')
    dados = professor.painel(db, turmas)
    nome, resumidas = formatos.nome_de(p), _resumidas(turmas)
    if separadas and not turma:
        corpo, tipo, arquivo = professor_planilha.zip_por_turma(nome, resumidas, dados), 'application/zip', 'etal-turmas.zip'
    else:
        corpo, tipo = professor_planilha.planilha(nome, resumidas, dados), XLSX
        t = turmas[0] if turma else None
        arquivo = f"etal-{professor_planilha.arquivo(t.get('sigla') or t['nome'])}.xlsx" if t else 'etal-todas-as-turmas.xlsx'
    return Response(corpo, media_type=tipo, headers={'Content-Disposition': f'attachment; filename="{arquivo}"',
                                                     'Cache-Control': 'no-store'})
