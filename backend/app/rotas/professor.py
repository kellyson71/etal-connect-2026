"""Painel do professor (prototipo/professor.html): os alunos das turmas do SUAP e o que fizeram no ETAL."""
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .. import formatos, professor, professor_planilha
from ..db import sessao
from ..modelos import DecisaoProfessor, ParecerProfessor, Pessoa, TurmasProfessor
from ..seguranca import agora, pessoa_atual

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
            'turmas': _resumidas(turmas), **professor.painel(db, turmas, p.id)}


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
    dados = professor.painel(db, turmas, p.id)
    nome, resumidas = formatos.nome_de(p), _resumidas(turmas)
    if separadas and not turma:
        corpo, tipo, arquivo = professor_planilha.zip_por_turma(nome, resumidas, dados), 'application/zip', 'etal-turmas.zip'
    else:
        corpo, tipo = professor_planilha.planilha(nome, resumidas, dados), XLSX
        t = turmas[0] if turma else None
        arquivo = f"etal-{professor_planilha.arquivo(t.get('sigla') or t['nome'])}.xlsx" if t else 'etal-todas-as-turmas.xlsx'
    return Response(corpo, media_type=tipo, headers={'Content-Disposition': f'attachment; filename="{arquivo}"',
                                                     'Cache-Control': 'no-store'})


class Decisao(BaseModel):
    matricula: str = Field(max_length=32)
    atividade: str = Field(max_length=64)
    decisao: Literal['validado', 'recusado'] | None  # None desfaz: volta a valer a sugestão do painel


class Decisoes(BaseModel):
    itens: list[Decisao] = Field(max_length=5000)


@rota.post('/decisoes')
def decidir(corpo: Decisoes, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """O professor decide se a presença de um aluno vale (validado) ou não (recusado), por cima da sugestão do painel.
    Várias de uma vez servem para "recusar os pendentes" depois de conferir os que foram."""
    _, _, turmas = _turmas(p, db)
    meus = {a['matricula'] for t in turmas for a in t['alunos']}
    if any(d.matricula not in meus for d in corpo.itens):
        raise HTTPException(404, 'Aluno fora das suas turmas.')
    quando = agora()
    for d in corpo.itens:
        atual = db.get(DecisaoProfessor, (p.id, d.matricula, d.atividade))
        if d.decisao is None:
            if atual:
                db.delete(atual)
        elif atual:
            atual.decisao, atual.em = d.decisao, quando
        else:
            db.add(DecisaoProfessor(professor_id=p.id, matricula=d.matricula, atividade_id=d.atividade,
                                    decisao=d.decisao, em=quando))
    db.commit()
    return {'ok': True, 'decididas': len(corpo.itens)}


class Parecer(BaseModel):
    matricula: str = Field(max_length=32)
    texto: str | None = Field(default=None, max_length=600)  # vazio ou None apaga


@rota.post('/pareceres')
def opinar(corpo: Parecer, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Parecer do professor sobre um aluno das suas turmas: poucas linhas com a leitura que fez das presenças."""
    _, _, turmas = _turmas(p, db)
    if corpo.matricula not in {a['matricula'] for t in turmas for a in t['alunos']}:
        raise HTTPException(404, 'Aluno fora das suas turmas.')
    texto = ' '.join((corpo.texto or '').split())
    atual = db.get(ParecerProfessor, (p.id, corpo.matricula))
    if not texto:
        if atual:
            db.delete(atual)
    elif atual:
        atual.texto, atual.em = texto, agora()
    else:
        db.add(ParecerProfessor(professor_id=p.id, matricula=corpo.matricula, texto=texto, em=agora()))
    db.commit()
    return {'ok': True}
