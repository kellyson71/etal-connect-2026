"""Painel do professor (prototipo/professor.html): os alunos das turmas do SUAP e o que fizeram no ETAL."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import formatos, professor
from ..db import sessao
from ..modelos import Pessoa, TurmasProfessor
from ..seguranca import pessoa_atual

rota = APIRouter(prefix='/api/professor', tags=['professor'])


@rota.get('/painel')
def painel(p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Turmas do professor (lidas do SUAP no login) com os alunos: presenças, horários das leituras, alertas, inscrições
    no SUAP e favos. Cada professor vê só os alunos dos próprios diários; a organização vê também todos os
    participantes, separados por curso."""
    salvas = db.get(TurmasProfessor, p.id)
    org = p.papel == 'organizacao'
    turmas = list(salvas.turmas) if salvas else []
    if org:
        turmas += professor.turmas_por_curso(db)
    if not salvas and not org:
        raise HTTPException(403, 'Este painel é para professores. Entre com a sua conta de servidor do SUAP.')
    return {'professor': {'nome': formatos.nome_de(p), 'org': org},
            'atualizadoEm': salvas.atualizado_em.isoformat() if salvas else None,
            'turmas': [{**{k: v for k, v in t.items() if k != 'alunos'}, 'alunos': [a['matricula'] for a in t['alunos']]}
                       for t in turmas],
            **professor.painel(db, turmas)}
