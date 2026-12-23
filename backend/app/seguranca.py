"""Sessão em cookie assinado e QR codes assinados (não dá para inventar um QR válido)."""
import hashlib
import secrets
from datetime import datetime
from zoneinfo import ZoneInfo

from fastapi import Depends, HTTPException, Request, Response
from fastapi.security import APIKeyCookie
from itsdangerous import BadSignature, URLSafeSerializer, URLSafeTimedSerializer
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import marca
from .config import config
from .db import sessao
from .modelos import MembroEquipe, Pessoa

COOKIE = 'etal_sessao'
DURACAO = 60 * 60 * 24 * 30  # 30 dias
SESSAO_COOKIE = APIKeyCookie(name=COOKIE, scheme_name='SessaoETAL', auto_error=False, description='Cookie HttpOnly criado pelo login. Entre pelo app ou execute POST /api/auth/suap/senha. O navegador envia a sessão automaticamente; Authorize não faz o login nem cria este cookie.')


def _sessoes():
    return URLSafeTimedSerializer(config().segredo, salt='sessao')


def _qrs():
    return URLSafeSerializer(config().segredo, salt='qr')


def _crachas():
    return URLSafeTimedSerializer(config().segredo, salt='presenca-cracha')


CRACHA_VALE = 24 * 3600  # segundos que o QR do crachá vale para o monitor ler (o app pega um novo ao abrir)


def token_cracha(pessoa_id: int) -> str:
    """Código assinado que vai no QR do crachá, para o monitor registrar a presença lendo o QR do participante."""
    return _crachas().dumps({'p': pessoa_id})


def ler_cracha(texto: str) -> int:
    """Aceita o código puro ou o link do crachá (…?perfil=<id>&c=<código>) e devolve o id da pessoa."""
    from urllib.parse import parse_qs, urlparse
    t = texto.strip()
    if '://' in t:
        t = (parse_qs(urlparse(t).query).get('c') or [''])[0]
    try:
        dados = _crachas().loads(t, max_age=CRACHA_VALE)
    except BadSignature:
        raise HTTPException(400, 'Esse QR não é de um crachá do app, ou já venceu. Peça para a pessoa abrir o app de novo.')
    if not isinstance(dados, dict) or not isinstance(dados.get('p'), int):
        raise HTTPException(400, 'Esse QR não é de um crachá do app.')
    return dados['p']


def abrir_sessao(resp: Response, pessoa: Pessoa) -> None:
    resp.delete_cookie('etal_suap_portal', path='/api')
    resp.set_cookie(COOKIE, _sessoes().dumps(pessoa.id), max_age=DURACAO, httponly=True,
                    secure=config().cookie_seguro, samesite='lax', path='/')


def fechar_sessao(resp: Response) -> None:
    resp.delete_cookie(COOKIE, path='/')


def pessoa_atual(request: Request, db: Session = Depends(sessao), cookie: str | None = Depends(SESSAO_COOKIE)) -> Pessoa:
    # As chamadas internas (logout) não passam pela injeção de dependências.
    raw = cookie if isinstance(cookie, str) else request.cookies.get(COOKIE)
    if not raw:
        raise HTTPException(401, 'Entre para continuar.')
    try:
        pid = _sessoes().loads(raw, max_age=DURACAO)
    except BadSignature:
        raise HTTPException(401, 'Sessão inválida. Entre de novo.')
    pessoa = db.get(Pessoa, pid)
    if not pessoa:
        raise HTTPException(401, 'Sessão inválida. Entre de novo.')
    return pessoa


def organizacao(pessoa: Pessoa = Depends(pessoa_atual)) -> Pessoa:
    if pessoa.papel != 'organizacao':
        raise HTTPException(403, 'Só a organização do evento.')
    return pessoa


def mostra_qr(pessoa: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)) -> Pessoa:
    """Quem abre a tela do QR da sala: a organização (monitores entram pela equipe do painel), os professores com
    diário no SUAP e, onde não há SUAP, quem entrou com e-mail de servidor (login.vinculos)."""
    from .modelos import TurmasProfessor
    if pessoa.papel == 'organizacao' or pessoa.vinculo == 'servidor' or db.get(TurmasProfessor, pessoa.id) is not None:
        return pessoa
    raise HTTPException(403, 'A tela do QR da sala abre para a organização, monitores e professores.')


def eh_organizacao(matricula: str | None, email: str | None, db: Session | None = None) -> bool:
    """Está na lista fixa (ETAL_ORGANIZACAO) ou na equipe adicionada pelo painel (tabela equipe)."""
    chaves = {x.lower() for x in (matricula, email) if x}
    if not chaves:
        return False
    if chaves & config().org:
        return True
    return db is not None and db.scalar(select(MembroEquipe.identificador).where(MembroEquipe.identificador.in_(chaves))) is not None


def token_qr(atividade_id: str | None, janela: int | None = None) -> str:
    """QR de uma atividade, ou do credenciamento no evento (atividade_id=None).

    Sem janela é o QR fixo, o de imprimir. Com janela é o QR que muda: vale só naquela janela de `qr_passo` segundos
    (e nas vizinhas, pela folga do relógio), então uma foto mandada a quem está fora da sala chega vencida."""
    return _qrs().dumps({'a': atividade_id} if janela is None else {'a': atividade_id, 'j': janela})


def janela_qr(quando: datetime) -> int:
    """Janela do QR que muda que contém `quando` (hora local do campus, sem fuso, como agora())."""
    return int(quando.replace(tzinfo=ZoneInfo(config().fuso)).timestamp()) // config().qr_passo


def qr_agora(atividade_id: str | None) -> str:
    """QR para mostrar agora: o fixo, ou o da janela de agora quando o QR muda (vence em segundos)."""
    return token_qr(atividade_id, janela_qr(agora()) if config().qr_modo == 'muda' else None)


def conferir_qr(dados: dict, quando: datetime) -> None:
    """Confere se o QR ainda vale em `quando`: o fixo, se o modo aceita QR fixo; o que muda, se é da janela de agora."""
    modo = config().qr_modo
    if 'j' not in dados:
        if modo == 'muda':
            raise HTTPException(409, 'Este QR não vale mais. Leia o QR que está na tela da sala.')
        return
    if not isinstance(dados['j'], int) or abs(janela_qr(quando) - dados['j']) > 1:
        raise HTTPException(409, 'Este QR já trocou. Leia o QR que está na tela agora.')


def ler_qr(texto: str) -> dict:
    """Aceita o token puro ou a URL impressa (…/q/<token>)."""
    token = texto.strip().rsplit('/q/', 1)[-1].split('?')[0]
    try:
        dados = _qrs().loads(token)
    except BadSignature:
        raise HTTPException(400, f'QR não reconhecido. Use um QR do {marca.evento()}.')
    if not isinstance(dados, dict) or 'a' not in dados:
        raise HTTPException(400, f'QR não reconhecido. Use um QR do {marca.evento()}.')
    return dados


def novo_token() -> tuple[str, str]:
    t = secrets.token_urlsafe(32)
    return t, hashlib.sha256(t.encode()).hexdigest()


def hash_token(t: str) -> str:
    return hashlib.sha256(t.encode()).hexdigest()


def publica(request: Request | None = None) -> str:
    """Endereço público do app: ETAL_URL_PUBLICA ou, vazio, o endereço pelo qual o pedido chegou."""
    url = config().url_publica.rstrip('/')
    if url or request is None:
        return url
    h = request.headers
    host = h.get('x-forwarded-host') or h.get('host') or request.url.netloc
    proto = h.get('x-forwarded-proto') or request.url.scheme
    return f'{proto.split(",")[0]}://{host.split(",")[0]}'


def agora() -> datetime:
    """Hora local do campus, sem fuso (é como os horários das atividades são guardados)."""
    return datetime.now(ZoneInfo(config().fuso)).replace(tzinfo=None, microsecond=0)
