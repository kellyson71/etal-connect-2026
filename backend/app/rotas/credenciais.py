"""Gestão das credenciais que pertencem apenas ao evento."""
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import credenciais, passe
from ..db import sessao
from ..formularios import Campos, travar
from ..modelos import Credencial
from ..seguranca import agora, dono

rota = APIRouter(prefix='/api/org/credenciais', tags=['organização'], dependencies=[Depends(dono)])


class Acesso(Campos):
    clientId: str = Field(min_length=1, max_length=512)
    clientSecret: str = Field(min_length=1, max_length=4096, repr=False)
    apiKey: str | None = Field(None, min_length=1, max_length=4096, pattern=r'^[!-~]+$', repr=False)
    autorizar: str | None = Field(None, min_length=1, max_length=2048)
    token: str | None = Field(None, min_length=1, max_length=2048)
    perfil: str | None = Field(None, min_length=1, max_length=2048)


def _resumo(request, nome, linha):
    cliente = credenciais.abrir(linha)['clientId'] if linha else ''
    mascara = '****' + (cliente[-4:] if len(cliente) > 8 else '')
    return dict(provedor=nome, configurada=bool(linha), clientId=mascara if cliente else None,
                atualizadaEm=linha.atualizada_em if linha else None, retorno=passe.uri_retorno(request, nome))


@rota.get('')
def listar(request: Request, db: Session = Depends(sessao)):
    """Mostra o identificador mascarado e o retorno a cadastrar em cada provedor."""
    linhas = {c.provedor: c for c in db.scalars(select(Credencial))}
    return [_resumo(request, nome, linhas.get(nome)) for nome in credenciais.PROVEDORES]


@rota.put('/{provedor}')
def salvar(provedor: str, a: Acesso, request: Request, db: Session = Depends(sessao)):
    """Substitui o conjunto de credenciais do provedor neste evento."""
    if provedor not in credenciais.PROVEDORES:
        raise HTTPException(404, 'Provedor desconhecido.')
    esperados = {'clientId', 'clientSecret'}
    if provedor == 'cafe':
        esperados.update(credenciais.ENDERECOS)
    if provedor == 'sigaa':
        esperados.add('apiKey')
    dados = a.model_dump(exclude_none=True)
    if a.model_fields_set != esperados or dados.keys() != esperados:
        raise HTTPException(422, 'Confira os campos da credencial deste provedor.')
    cifra = credenciais.cifra()
    if provedor == 'cafe':
        for k in credenciais.ENDERECOS:
            credenciais.destino(dados[k])
    e = travar(db)
    if provedor == 'suap':
        i = credenciais.instituicao(e.ajustes)
        if not i:
            raise HTTPException(422, 'Escolha uma instituição com SUAP.')
        dados['instituicao'] = i['sigla']
    linha = db.get(Credencial, provedor) or Credencial(provedor=provedor)
    linha.cifrada, linha.atualizada_em = credenciais.cifrar(provedor, dados, cifra), agora()
    db.add(linha)
    db.commit()
    return _resumo(request, provedor, linha)


@rota.delete('/{provedor}', status_code=204)
def excluir(provedor: str, db: Session = Depends(sessao)):
    """Remove a credencial deste evento e volta à configuração do servidor."""
    travar(db)
    linha = db.get(Credencial, provedor)
    if not linha:
        raise HTTPException(404, 'Credencial não encontrada.')
    db.delete(linha)
    db.commit()
