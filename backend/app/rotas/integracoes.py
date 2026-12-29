"""Integrações disponíveis para a organização do evento."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import integracoes
from ..db import sessao
from ..limite import contar
from ._ligacao import evento_atual, organizacao

rota = APIRouter(prefix='/api/org/integracoes', dependencies=[Depends(organizacao), Depends(evento_atual)])


@rota.get('')
def listar(db: Session = Depends(sessao)):
    """Mostra a situação dos serviços sem expor as credenciais."""
    return [item.resumo() for item in integracoes.listar(db)]


@rota.post('/{id}/testar')
def testar(id: str, evento=Depends(evento_atual), db: Session = Depends(sessao)):
    """Confere se o serviço configurado no servidor responde."""
    for item in integracoes.listar(db):
        if item.id == id:
            contar('integracoes', evento.slug, 15)
            return integracoes.testar(item)
    raise HTTPException(404, 'Integração não encontrada.')
