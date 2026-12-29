"""Entrada com pessoas fictícias para apresentações."""
# Pontos de chamada: config.py (opção e trava), credenciais._configurar e conferir, passe._autorizar,
# rotas.auth (visitante, senha de teste e rota), rotas.passe.consumir, integracoes e seguranca (isolamento).
from html import escape

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import HTMLResponse, RedirectResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import passe
from .config import config
from .db import sessao
from .limite import limitar
from .modelos import Pessoa
from .rotas._ligacao import Buscar, eventos
from .seguranca import abrir_sessao, entrar_no_evento, hash_token, novo_token

rota = APIRouter()
PESSOAS = {'ana': 'Ana Nogueira', 'bento': 'Bento Lima', 'livia': 'Lívia Reis'}


def ativa():
    return config().simular_entradas and config().login_dev


def completar(p):
    p['simulada'] = ativa() and not p['pronta']
    p['pronta'] = p['pronta'] or p['simulada']
    return p


def permitir(p, entrada_real=False):
    if p.tipo == 'simulada' and (entrada_real or not ativa()):
        raise HTTPException(403, 'Esta conta só está disponível na apresentação.')


def _pessoa(db, apelido, nome):
    endereco = f'{apelido}@exemplo.test'
    p = db.scalar(select(Pessoa).where(Pessoa.email == endereco))
    if p and (p.tipo != 'simulada' or p.matricula or p.email_confirmado):
        raise HTTPException(409, 'Escolha outra pessoa de exemplo.')
    if not p:
        p = Pessoa(tipo='simulada', nome=nome, email=endereco)
        db.add(p)
        db.flush()
    entrar_no_evento(db, p)
    return p


def senha_de_teste(db, matricula, senha):
    """No servidor de teste, as contas inventadas (tipo dev) entram com a própria matrícula como senha.
    Fora dele, ou em conta de verdade, devolve None e a senha segue para o SUAP."""
    if not config().login_dev or config().senha_homologacao or senha != matricula:
        return None
    return db.scalar(select(Pessoa).where(Pessoa.matricula == matricula, Pessoa.tipo == 'dev'))


def email(db, v, resposta):
    p = _pessoa(db, 'visita-' + hash_token(v.email.lower())[:32], v.nome.strip())
    abrir_sessao(resposta, p)
    return {'enviado': False, 'entrou': True}


def iniciar(request, db, dados):
    if dados['ligar']:
        raise HTTPException(403, 'Não é possível vincular uma pessoa de exemplo.')
    cookie, resumo = novo_token()
    dados['provedor'] = dados['nome']
    dados['nome'] = 'simulada'
    estado = passe._guardar(db, 'oauth-simulada', passe._host(request), resumo, dados, 600)
    resp = RedirectResponse(f'/api/auth/simulada?state={estado}', 302, headers=passe.CABECALHOS)
    passe._gravar_cookie(resp, passe._estado('simulada'), cookie)
    return resp


def concluir(db, dados):
    from .credenciais import obter
    if not ativa():
        raise HTTPException(404)
    p = obter(db, dados['provedor'])
    apelido = dados['codigo']
    if not p['ligada'] or not p['simulada'] or apelido not in PESSOAS:
        raise HTTPException(403, 'Esta entrada não está disponível.')
    return passe.concluir(dados, _pessoa(db, apelido, PESSOAS[apelido]))


@rota.get('/simulada', include_in_schema=False, dependencies=[Depends(limitar('simulada', 120))])
def escolher(request: Request, state: str = '', pessoa: str = '', db: Session = Depends(sessao),
             buscar: Buscar = Depends(eventos)):
    """A escolha ocupa o lugar do retorno do provedor."""
    if not ativa():
        raise HTTPException(404)
    if pessoa:
        if pessoa not in PESSOAS:
            raise HTTPException(400, 'Escolha uma das pessoas da lista.')
        dados = passe.retorno(request, db, buscar, 'simulada', pessoa, state)
        if isinstance(dados, RedirectResponse):
            return dados
        with passe.no_evento_do_pedido(db, dados):
            return concluir(db, dados)
    links = ''.join(f'<a href="?state={escape(state)}&amp;pessoa={k}"><b>{nome[0]}</b>{nome}</a>'
                    for k, nome in PESSOAS.items())
    return HTMLResponse(f"""<!doctype html><html lang="pt-BR"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Escolha uma conta</title><style>
body{{margin:0;display:grid;place-items:center;min-height:100vh;background:#f1f5f4;color:#153a35;font:16px system-ui}}
main{{max-width:22rem;padding:2rem}}small{{text-transform:uppercase;letter-spacing:.14em}}
a{{display:flex;gap:1em;align-items:center;padding:1em;margin:.8rem 0;border-radius:1rem;background:white;
color:inherit;text-decoration:none;box-shadow:0 4px 18px #1438320a}}a:hover,a:focus{{outline:2px solid #08836c}}
b{{background:#d6f4e7;border-radius:50%;width:2.5em;line-height:2.5em;text-align:center}}</style>
<main><h1>Escolha uma conta</h1>{links}</main></html>""",
                        headers={**passe.CABECALHOS, 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'"})
