"""O que as pessoas contaram no perfil do app, para a organização."""
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import formatos, perfil
from ..db import sessao
from ..modelos import Participacao, Pessoa
from ..seguranca import organizacao
from .org import _csv

rota = APIRouter(prefix='/api/org', tags=['organização'], dependencies=[Depends(organizacao)])


def _cartoes(db):
    for p in db.scalars(select(Pessoa).join(Participacao).order_by(Pessoa.nome)):
        c = perfil.cartao(p)
        if c:
            yield p, c


def _resposta(c, q):
    k = q['id']
    if k == 'nadic':
        return dict(zip(('bolsista', 'ex', 'nao'), q['opcoes'])).get(c.get('nadic'), '')
    if k == 'contato':
        return [c[x] for x in ('phone', 'email', 'link') if c.get(x)]
    return c.get(k) if k in perfil.PROPRIAS else c['respostas'].get(k)


@rota.get('/perfil')
def resumo(db: Session = Depends(sessao)):
    """Quantas pessoas preencheram o perfil."""
    return {'preencheram': sum(1 for _ in _cartoes(db))}


@rota.get('/perfil.csv')
def baixar(db: Session = Depends(sessao)):
    """Uma linha por pessoa, uma coluna por pergunta do perfil."""
    perguntas = perfil.em_uso()['perguntas']
    linhas = []
    for p, c in _cartoes(db):
        valores = [_resposta(c, q) for q in perguntas]
        linhas.append([formatos.nome_de(p), *(', '.join(map(str, v)) if isinstance(v, list) else {True: 'sim', False: 'não'}[v]
                                             if isinstance(v, bool) else '' if v is None else v for v in valores)])
    return _csv(linhas, ['nome', *(q['rotulo'] for q in perguntas)], 'perfis.csv')
