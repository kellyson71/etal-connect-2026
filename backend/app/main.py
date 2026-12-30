"""Aplicação FastAPI. Em produção, o Caddy serve o app (prototipo/) e encaminha /api e /q para cá."""
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, RedirectResponse

from .config import config
from . import documentacao, marca
from .db import migrar
from .monitor import Monitor
from .evento_atual import ResolverEvento
from .rotas import (auth, configuracoes, conta, contingencia, convites, credenciais, dominios, entrada_externa, eu, eventos, homologacao, inscricoes,
                    integracoes, jogos, org, org_suap, pagina, passe, perfil, pessoas, professor, publicacoes, publico, sala, suap)
from .seguranca import agora, conferir_qr, lembrar_qr, ler_qr, publica, regras_qr


@asynccontextmanager
async def ciclo(_app: FastAPI):
    import anyio.to_thread
    anyio.to_thread.current_default_thread_limiter().total_tokens = config().threads
    migrar()
    from .db import SessionLocal
    with SessionLocal() as db:
        configuracoes.carregar(db)
    if config().programacao_inicial:
        from .importar import programacao_inicial
        programacao_inicial(config().programacao_inicial)
    from . import suap_sincronia
    parar = suap_sincronia.iniciar()
    yield
    parar.set()


app = FastAPI(title=marca.app(), version='0.5.0', description=documentacao.introducao(), openapi_tags=documentacao.TAGS, lifespan=ciclo, docs_url='/api/docs', openapi_url='/api/openapi.json', swagger_ui_parameters={'deepLinking':True,'displayRequestDuration':True,'defaultModelsExpandDepth':0,'filter':True,'docExpansion':'list','withCredentials':True})


@app.exception_handler(RequestValidationError)
async def validacao(request: Request, erro):
    # O erro padrão inclui os valores recebidos, até quando falta só um campo.
    if request.url.path.startswith(('/api/org/credenciais', '/api/org/configuracoes')):
        return JSONResponse({'detail': 'Confira os campos enviados.'}, status_code=422)
    return await request_validation_exception_handler(request, erro)


app.add_middleware(Monitor)
app.add_middleware(ResolverEvento)
app.add_middleware(CORSMiddleware, allow_origins=[o.strip() for o in config().origens.split(',') if o.strip()],
                   allow_credentials=True, allow_methods=['*'], allow_headers=['*'])
for r in (eventos.rota, convites.org, convites.rota, credenciais.rota, credenciais.conta, conta.rota, pagina.rota, pagina.org, pagina.recepcao,
          dominios.rota, integracoes.rota, passe.rota, auth.rota, entrada_externa.rota, eu.rota, inscricoes.rota,
          inscricoes.org, jogos.rota, perfil.rota, pessoas.rota, publico.rota, publicacoes.rota, org.rota, org.dia, org.planilha,
          configuracoes.rota, configuracoes.publica, professor.rota, sala.rota, contingencia.rota, homologacao.rota,
          suap.rota, org_suap.rota):
    documentacao.aplicar(r)
    app.include_router(r)


@app.get('/q/{token}', include_in_schema=False)
def qr_aberto_na_camera(token: str, request: Request):
    """QR lido pela câmera do celular, fora do app: abre o app, que registra a presença. Quem ainda não entrou tem a
    carência do evento para entrar na conta sem precisar escanear de novo."""
    try:
        dados = ler_qr(token)
        if regras_qr().modo != 'cracha':
            conferir_qr(dados, agora())
    except HTTPException:
        return RedirectResponse(f'{publica(request)}/?qr=invalido', 302)
    resp = RedirectResponse(f'{publica(request)}/?qr={token}', 302)
    lembrar_qr(resp, token)
    return resp
