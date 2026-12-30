"""Domínio próprio no painel e autorização do certificado pelo Caddy."""
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import dominios
from ..db import sessao
from ..dominios import Evento
from ..limite import contar
from ._ligacao import Buscar, atualizar, dono, evento_atual, eventos, organizacao

rota = APIRouter()
CAMINHO = '/api/org/dominio'


class Endereco(BaseModel):
    model_config = ConfigDict(extra='forbid')
    dominio: str = Field(min_length=1, max_length=1024)


@rota.get(CAMINHO, dependencies=[Depends(organizacao)])
def ler(evento: Evento = Depends(evento_atual)):
    """Mostra os registros que o dono do evento deve criar."""
    return dominios.resumo(evento)


@rota.put(CAMINHO, dependencies=[Depends(dono)])
def definir(dados: Endereco, evento: Evento = Depends(evento_atual), buscar: Buscar = Depends(eventos),
            db: Session = Depends(sessao)):
    """Define o domínio e gera uma confirmação se o endereço mudou."""
    conflito = 'Este endereço não está disponível.'
    try:
        nome = dominios.normalizar(dados.dominio)
        atualizar(db, evento)
        outro = buscar(nome)
        if outro and outro.slug != evento.slug:
            raise HTTPException(409, conflito)
        dominios.trocar(evento, nome)
        db.commit()
    except ValueError as erro:
        raise HTTPException(422, str(erro)) from None
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, conflito) from None
    return dominios.resumo(evento)


@rota.delete(CAMINHO, dependencies=[Depends(dono)])
def remover(evento: Evento = Depends(evento_atual), db: Session = Depends(sessao)):
    """Retira o domínio e sua confirmação."""
    atualizar(db, evento)
    dominios.trocar(evento, None)
    db.commit()
    return dominios.resumo(evento)


@rota.post(CAMINHO + '/conferir', dependencies=[Depends(dono)])
def conferir(evento: Evento = Depends(evento_atual), db: Session = Depends(sessao)):
    """Confere a propriedade e o destino do endereço informado."""
    contar('dominio', evento.slug, 5)
    nome, token = evento.dominio, evento.dominio_token
    if not nome or not token:
        raise HTTPException(409, 'Informe o domínio primeiro.')
    itens, erro = dominios.diagnosticar(evento)
    quem = dominios.provedor(nome)
    atualizar(db, evento)
    if (nome, token) != (evento.dominio, evento.dominio_token):
        raise HTTPException(409, 'O domínio mudou. Confira de novo.')
    dominios.registrar(evento, erro)
    db.commit()
    return dict(dominios.resumo(evento, itens), provedor=quem)


@rota.get('/api/plataforma/tls', include_in_schema=False)
def certificado(domain: str = '', buscar: Buscar = Depends(eventos)):
    try:
        nome = dominios.nome_dns(domain)
    except ValueError:
        raise HTTPException(403) from None
    if nome != dominios.plataforma() and not dominios.autorizado(nome, buscar(nome)):
        raise HTTPException(403)
    return Response(status_code=200)
