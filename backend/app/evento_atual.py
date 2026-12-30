"""Evento escolhido pelo endereço, também disponível nas tarefas do pedido."""
from contextlib import contextmanager
from contextvars import ContextVar

from starlette.concurrency import run_in_threadpool
from starlette.requests import Request
from starlette.responses import JSONResponse

atual = ContextVar('evento_atual', default=None)
_caminho = ContextVar('prefixo_do_pedido', default=None)
PADRAO = 1  # reservado pela migração, inclusive para os importadores sem pedido HTTP


def evento_id() -> int:
    evento = atual.get()
    return evento.id if evento else PADRAO


def prefixo() -> str:
    """Prefixo dos links. Em domínio próprio ou subdomínio o evento já está na raiz."""
    if _caminho.get() == '':
        return ''
    evento = atual.get()
    return f'/e/{evento.slug}' if evento else ''


@contextmanager
def no_evento(evento, caminho=None):
    """caminho: prefixo de onde a pessoa veio, quando o pedido chega por outro endereço (retorno do login)."""
    token = atual.set(evento)
    veio = _caminho.set(caminho) if caminho is not None else None
    try:
        yield evento
    finally:
        if veio:
            _caminho.reset(veio)
        atual.reset(token)


def _resolver(request, slug, caminho):
    from sqlalchemy import select
    from .config import config
    from .db import SessionLocal
    from .modelos import Evento
    from .seguranca import pessoa_da_sessao, papel_na_equipe

    host = (request.headers.get('x-forwarded-host') or request.headers.get('host', ''))
    host = host.split(',')[0].strip().lower().split(':')[0].rstrip('.')
    base = config().dominio_base.lower().strip('.')
    with SessionLocal() as db:
        if slug is None:
            proprio = db.scalar(select(Evento.slug).where(Evento.dominio == host, Evento.dominio_situacao == 'conferido'))
            if proprio:
                slug = proprio
            elif base and host.endswith('.' + base):
                slug = host[:-len(base)-1]
        evento = db.scalar(select(Evento).where(Evento.slug == slug if slug is not None else Evento.padrao.is_(True)))
        if evento and evento.situacao == 'rascunho' and not caminho.startswith(('/api/auth/', '/api/eventos', '/api/plataforma')):
            with no_evento(evento):
                p = pessoa_da_sessao(request, db)
                if not p or (p.papel == 'participante' and not papel_na_equipe(db, p)):
                    return None
        return evento


class ResolverEvento:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope['type'] != 'http':
            return await self.app(scope, receive, send)
        caminho, slug = scope['path'], None
        if caminho.startswith('/e/'):
            slug, _, resto = caminho[3:].partition('/')
            caminho = '/' + resto
            scope = dict(scope, path=caminho, raw_path=caminho.encode())
        evento = await run_in_threadpool(_resolver, Request(scope), slug, caminho)
        if evento is None:
            return await JSONResponse({'detail': 'Evento não encontrado.'}, 404)(scope, receive, send)
        token = _caminho.set('' if slug is None else f'/e/{slug}')
        try:
            with no_evento(evento):
                await self.app(scope, receive, send)
        finally:
            _caminho.reset(token)
