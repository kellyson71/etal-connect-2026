"""Ponte de entrada entre o endereço principal e o evento."""
from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from .. import passe, simulacao
from ..db import sessao
from . import auth, entrada_externa
from ._ligacao import Buscar, eventos

rota = APIRouter(prefix='/api/auth/passe', tags=['entrada'])


@rota.get('/iniciar')
def iniciar(request: Request, t: str, db: Session = Depends(sessao), buscar: Buscar = Depends(eventos)):
    """Inicia a autorização no endereço principal, com o pedido criado no evento."""
    return passe.continuar(request, db, buscar, t)


@rota.get('')
async def consumir(request: Request, t: str, db: Session = Depends(sessao), buscar: Buscar = Depends(eventos)):
    """Confere o navegador de origem antes de trocar o código e abrir a sessão do evento."""
    dados = passe.consumir(request, db, buscar, t)
    if dados['nome'] == 'simulada':
        return simulacao.concluir(db, dados)
    if dados['nome'] == 'suap':
        return await auth.concluir_suap(request, db, dados)
    if dados['nome'] == 'google':
        return await auth.concluir_google(request, db, dados)
    return await entrada_externa.concluir(request, db, dados)
