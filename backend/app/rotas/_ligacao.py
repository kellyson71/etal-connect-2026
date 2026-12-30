"""Ligação de domínio e integrações com o cadastro e as permissões do evento."""
from collections.abc import Callable

from fastapi import Depends, HTTPException
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from .. import dominios
from ..db import sessao
from ..evento_atual import evento_id
from ..modelos import Evento
from ..seguranca import dono, organizacao

__all__ = ['Buscar', 'atualizar', 'dono', 'evento_atual', 'eventos', 'organizacao']
Buscar = Callable[[str], Evento | None]


def evento_atual(db: Session = Depends(sessao)) -> Evento:
    evento = db.get(Evento, evento_id())
    if evento is None:
        raise HTTPException(404, 'Evento não encontrado.')
    return evento


def eventos(db: Session = Depends(sessao)) -> Buscar:
    """Busca por domínio próprio, mesmo pendente, ou pelo slug do subdomínio."""
    return lambda nome: db.scalar(select(Evento).where(
        or_(Evento.dominio == nome, Evento.slug == (dominios.subdominio(nome) or ''))))


def atualizar(db: Session, evento: Evento) -> None:
    """Confere se o endereço mudou enquanto o servidor esperava pelo DNS."""
    db.refresh(evento, with_for_update=True)
