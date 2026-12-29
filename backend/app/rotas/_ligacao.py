"""Pontos de ligação com o cadastro e as permissões do evento."""
from collections.abc import Callable

from fastapi import Depends, HTTPException, Request
from sqlalchemy import inspect
from sqlalchemy.orm import Session

from ..db import sessao
from ..dominios import Evento

Buscar = Callable[[str], Evento | None]


def evento_atual(request: Request) -> Evento:
    evento = getattr(request.state, 'evento', None)
    if evento is None:
        raise HTTPException(404, 'Evento não encontrado.')
    return evento


def dono():
    raise HTTPException(403, 'Só o dono do evento pode mudar o domínio.')


def organizacao():
    raise HTTPException(403, 'Só a organização do evento.')


def eventos(db: Session = Depends(sessao)) -> Buscar:
    """Na junção, buscar por domínio próprio ou pelo slug do subdomínio, inclusive pendentes."""
    return lambda nome: None


def atualizar(db: Session, evento: Evento) -> None:
    """Confere se o endereço mudou enquanto o servidor esperava pelo DNS."""
    if inspect(evento, raiseerr=False) is not None:
        db.refresh(evento, with_for_update=True)
