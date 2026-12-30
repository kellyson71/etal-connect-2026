"""Convites reutilizáveis para a equipe de um evento."""
import hashlib
import hmac
import secrets
from datetime import datetime, time, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import formatos, marca, passe
from ..config import config
from ..db import sessao
from ..evento_atual import PADRAO, evento_id, no_evento, prefixo
from ..formularios import Campos, travar
from ..limite import limitar
from ..modelos import Convite, Evento, MembroEquipe, Pessoa
from ..seguranca import agora, hash_token, organizacao, papel_na_equipe, pessoa_atual
from .eventos import pode_criar

org = APIRouter(prefix='/api/org/convites', tags=['organização'], dependencies=[Depends(organizacao)])
rota = APIRouter(prefix='/api/convites', tags=['plataforma'], dependencies=[Depends(limitar('convites', 60))])


class NovoConvite(Campos):
    papel: Literal['organizacao', 'monitor']


def _agora():
    return datetime.now(timezone.utc).replace(tzinfo=None, microsecond=0)


def _token_do_dia(c):
    # Sai do segredo e do convite: a organização copia o mesmo link quantas vezes quiser, e no banco só fica o hash.
    return hmac.new(config().segredo.encode(), f'convite-do-dia:{c.evento_id}:{c.id}'.encode(), hashlib.sha256).hexdigest()


def _do_dia(c):
    return c.papel == 'monitor' and hmac.compare_digest(c.token_hash, hash_token(_token_do_dia(c)))


def _resumo(c):
    return dict(id=c.id, papel=c.papel, doDia=_do_dia(c), expiraEm=c.expira_em.replace(tzinfo=timezone.utc))


@org.post('', status_code=201)
def criar(n: NovoConvite, request: Request, response: Response, eu: Pessoa = Depends(organizacao),
          db: Session = Depends(sessao)):
    """Cria um link de equipe válido por sete dias."""
    token = secrets.token_hex(32)
    c = Convite(papel=n.papel, token_hash=hash_token(token), criado_por=eu.id, expira_em=_agora() + timedelta(days=7))
    url = f'{passe.principal(request)}/painel/convite/{token}'
    db.add(c)
    db.commit()
    response.headers['Cache-Control'] = 'no-store'
    return dict(_resumo(c), url=url)


@org.post('/dia')
def link_do_dia(request: Request, response: Response, eu: Pessoa = Depends(organizacao), db: Session = Depends(sessao)):
    """O link que dá acesso ao Dia do evento. É sempre o mesmo até a organização desligar ou o evento acabar."""
    e = travar(db)
    c = next((x for x in db.scalars(select(Convite).where(Convite.papel == 'monitor', Convite.expira_em > _agora())) if _do_dia(x)), None)
    if not c:
        fim = datetime.combine(e.fim, time.max).replace(microsecond=0) + timedelta(days=1)
        c = Convite(papel='monitor', token_hash=secrets.token_hex(32), criado_por=eu.id, expira_em=max(_agora() + timedelta(days=7), fim))
        db.add(c)
        db.flush()
        c.token_hash = hash_token(_token_do_dia(c))
    db.commit()
    response.headers['Cache-Control'] = 'no-store'
    return dict(_resumo(c), url=f'{passe.principal(request)}/painel/convite/{_token_do_dia(c)}')


@org.get('')
def listar(db: Session = Depends(sessao)):
    """Lista os convites ativos sem revelar os links."""
    return [_resumo(c) for c in db.scalars(select(Convite).where(Convite.expira_em > _agora()).order_by(Convite.id))]


@org.delete('/{id}', status_code=204)
def revogar(id: int, db: Session = Depends(sessao)):
    """Invalida o link e mantém os acessos já concedidos."""
    travar(db)
    c = db.get(Convite, id)
    if not c:
        raise HTTPException(404, 'Convite não encontrado.')
    db.delete(c)
    db.commit()


def _evento(db, token):
    # Na plataforma, o hash exato só localiza o evento. A sessão confere o convite dentro dele.
    eid = db.connection().scalar(select(Convite.evento_id).where(Convite.token_hash == hash_token(token)))
    e = db.get(Evento, eid) if eid else None
    if not e or ((prefixo() or evento_id() != PADRAO) and eid != evento_id()):
        raise HTTPException(404, 'Convite inválido ou vencido.')
    return e


def _ativo(db, token):
    c = db.scalar(select(Convite).where(Convite.token_hash == hash_token(token), Convite.expira_em > _agora()))
    if not c or c.papel not in ('organizacao', 'monitor'):
        raise HTTPException(404, 'Convite inválido ou vencido.')
    return c


@rota.get('/{token}')
def ver(token: str, response: Response, db: Session = Depends(sessao)):
    """Mostra o evento, o papel e o nome de quem convidou."""
    with no_evento(_evento(db, token)) as e:
        c = _ativo(db, token)
        quem = db.get(Pessoa, c.criado_por) if c.criado_por else None
        m = marca.marca()['evento']
        response.headers['Cache-Control'] = 'no-store'
        return dict(evento=dict(nome=e.nome, cor=m['cor'], slug=e.slug, logo=m['logo']), papel=c.papel,
                    quem=formatos.nome_de(quem) if quem else None)


@rota.post('/{token}/aceitar')
def aceitar(token: str, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Dá acesso à conta confirmada sem reduzir o papel atual."""
    if not pode_criar(p):
        raise HTTPException(403, 'Confirme sua identidade antes de aceitar o convite.')
    with no_evento(_evento(db, token)) as e:
        travar(db)
        c = _ativo(db, token)
        parte = p.participacao(True)
        papeis = (parte.papel, papel_na_equipe(db, p), c.papel)
        papel = next(x for x in ('dono', 'organizacao', 'monitor') if x in papeis)
        if papel == c.papel and papel not in papeis[:2]:
            ident = (p.matricula or p.email).lower()
            membro = db.get(MembroEquipe, ident) or MembroEquipe(identificador=ident)
            membro.papel, membro.adicionado_por, membro.adicionado_em = papel, c.criado_por, agora()
            db.add(membro)
        parte.papel = papel
        db.commit()
        return dict(slug=e.slug, papel=papel)
