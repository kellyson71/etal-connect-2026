"""Sessão em cookie assinado e QR codes assinados (não dá para inventar um QR válido)."""
import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from zoneinfo import ZoneInfo

from fastapi import Depends, HTTPException, Request, Response
from fastapi.security import APIKeyCookie
from itsdangerous import BadSignature, URLSafeSerializer, URLSafeTimedSerializer
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import marca
from .config import config
from .db import sessao
from .evento_atual import PADRAO, atual, evento_id, no_evento, prefixo
from .modelos import AcessoInscricao, Evento, MembroEquipe, Participacao, Pessoa

COOKIE = 'etal_sessao'
DURACAO = 60 * 60 * 24 * 30  # 30 dias
SESSAO_COOKIE = APIKeyCookie(name=COOKIE, scheme_name='SessaoETAL', auto_error=False, description='Cookie HttpOnly criado pelo login. Entre pelo app ou execute POST /api/auth/suap/senha. O navegador envia a sessão automaticamente; Authorize não faz o login nem cria este cookie.')


def _sessoes():
    return URLSafeTimedSerializer(config().segredo, salt='sessao')


def _sal(nome):
    return nome if evento_id() == PADRAO else f'{nome}:{evento_id()}'


def _qrs():
    return URLSafeSerializer(config().segredo, salt=_sal('qr'))


def _crachas():
    return URLSafeTimedSerializer(config().segredo, salt=_sal('presenca-cracha'))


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


def _versao_da_senha(p: Pessoa) -> str | None:
    """Muda junto com a senha: trocar a senha fecha as sessões abertas com a antiga."""
    return hash_token(p.senha_hash)[:12] if p.senha_hash else None


def abrir_sessao(resp: Response, pessoa: Pessoa) -> None:
    resp.delete_cookie('etal_suap_portal', path='/api')
    identidade = pessoa.id
    if pessoa.tipo == 'visitante':
        identidade = {'visitante': pessoa.id, 'confirmado': pessoa.email_confirmado, 'senha': _versao_da_senha(pessoa)}
    resp.set_cookie(COOKIE, _sessoes().dumps(identidade), max_age=DURACAO, httponly=True,
                    secure=config().cookie_seguro, samesite='lax', path='/')


def _cookie_inscricao():
    return f'etal_inscricao_{evento_id()}'


def abrir_inscricao(resp, token):
    """O cookie da inscrição não substitui a conta usada pela equipe no painel."""
    resp.set_cookie(_cookie_inscricao(), token, max_age=DURACAO, httponly=True,
                    secure=config().cookie_seguro, samesite='lax', path=prefixo() or '/')


def token_inscricao(request):
    return request.cookies.get(_cookie_inscricao(), '')


def pessoa_inscrita(db, token):
    """O token só vale para uma participação avulsa no evento do endereço."""
    if not token or len(token) != 43:
        return None
    return db.scalar(select(Pessoa).join(AcessoInscricao, AcessoInscricao.pessoa_id == Pessoa.id)
                     .join(Participacao, Participacao.pessoa_id == Pessoa.id)
                     .where(AcessoInscricao.token_hash == hash_token(token),
                            AcessoInscricao.expira_em > datetime.now(timezone.utc).replace(tzinfo=None),
                            Pessoa.tipo == 'avulsa', Participacao.papel == 'participante',
                            Participacao.situacao.in_(['confirmada', 'espera'])))


def fechar_inscricao(resp: Response) -> None:
    resp.delete_cookie(_cookie_inscricao(), path=prefixo() or '/')


def fechar_sessao(resp: Response) -> None:
    fechar_inscricao(resp)
    resp.delete_cookie(COOKIE, path='/')


def pessoa_da_sessao(request: Request, db: Session) -> Pessoa | None:
    if not request.url.path.startswith(('/api/plataforma', '/api/eventos', '/api/convites/', '/api/auth/', '/api/org/')):
        inscrita = pessoa_inscrita(db, token_inscricao(request))
        if inscrita:
            return inscrita
    raw = request.cookies.get(COOKIE)
    if not raw:
        return None
    try:
        identidade = _sessoes().loads(raw, max_age=DURACAO)
    except BadSignature:
        return None
    if isinstance(identidade, dict):
        p = db.get(Pessoa, identidade['visitante'])
        # A confirmação posterior não promove sessões abertas sem prova do e-mail.
        return p if (p and p.tipo == 'visitante' and p.email_confirmado == identidade.get('confirmado', False)
                     and _versao_da_senha(p) == identidade.get('senha')) else None
    p = db.get(Pessoa, identidade)
    if p:
        from .simulacao import permitir
        permitir(p)
    # O cookie antigo de visitante não distingue a entrada direta da confirmada.
    return p if p and p.tipo not in ('visitante', 'avulsa') else None


def _chaves(p: Pessoa) -> set[str]:
    return {x.lower() for x in (p.matricula, p.email if p.email_confirmado else None) if x}


def administra_plataforma(p: Pessoa) -> bool:
    return bool(_chaves(p) & config().org)


def papel_na_equipe(db: Session, p: Pessoa) -> str | None:
    if evento_id() == PADRAO and administra_plataforma(p):
        return 'organizacao'
    papeis = set(db.scalars(select(MembroEquipe.papel).where(MembroEquipe.identificador.in_(_chaves(p)))))
    return next((x for x in ('organizacao', 'monitor') if x in papeis), None)


def registrar_entrada(db: Session, p: Pessoa, email: str | None = None, organizador=False):
    """Só o endereço comprovado pelo provedor ou pelo link recebe convites."""
    from .simulacao import permitir
    permitir(p, entrada_real=True)
    if email and p.email == email and not p.email_confirmado:
        p.email_confirmado = True
        p.senha_hash = None  # foi criada sem provar o e-mail: pode não ser do dono do endereço
    db.flush()
    parte = p.participacao(True)
    if parte.papel != 'dono':
        parte.papel = 'organizacao' if organizador else papel_na_equipe(db, p) or parte.papel or 'participante'
    db.flush()
    # A entrada é da plataforma. Procure somente convites das identidades comprovadas da conta.
    chaves = _chaves(p)
    if chaves:
        consulta = select(MembroEquipe.evento_id).where(MembroEquipe.identificador.in_(chaves),
                                                         MembroEquipe.evento_id != evento_id())
        ids = db.connection().scalars(consulta).all()
        if ids:
            for e in db.scalars(select(Evento).where(Evento.id.in_(ids))):
                with no_evento(e):
                    convite = p.participacao(True)
                    if convite.papel != 'dono':
                        convite.papel = papel_na_equipe(db, p)
                    db.flush()
    db.commit()


def entrar_no_evento(db: Session, p: Pessoa):
    """Registra a primeira visita e aplica convites por identidade comprovada."""
    from sqlalchemy.exc import IntegrityError
    parte = p.participacao()
    papel = papel_na_equipe(db, p)
    if parte and (not papel or parte.papel in (papel, 'dono')):
        return parte
    if not parte:
        parte = p.participacao(True)
    if papel:
        parte.papel = papel
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        parte = p.participacao()
        if not parte:
            raise
    return parte


def pessoa_atual(request: Request, db: Session = Depends(sessao), cookie: str | None = Depends(SESSAO_COOKIE)) -> Pessoa:
    p = pessoa_da_sessao(request, db)
    if not p:
        raise HTTPException(401, 'Entre para continuar.')
    if p.tipo == 'avulsa':
        return p
    if not request.url.path.startswith(('/api/eventos', '/api/plataforma', '/api/org/', '/api/convites/')):
        entrar_no_evento(db, p)
    elif request.url.path.startswith('/api/org/') and papel_na_equipe(db, p):
        entrar_no_evento(db, p)
    return p


def organizacao(pessoa: Pessoa = Depends(pessoa_atual)) -> Pessoa:
    if not pessoa.organiza:
        raise HTTPException(403, 'Só a organização do evento.')
    return pessoa


def equipe_do_dia(pessoa: Pessoa = Depends(pessoa_atual)) -> Pessoa:
    if pessoa.papel not in ('dono', 'organizacao', 'monitor'):
        raise HTTPException(403, 'Só a equipe do evento.')
    return pessoa


def dono(pessoa: Pessoa = Depends(pessoa_atual)) -> Pessoa:
    if pessoa.papel != 'dono':
        raise HTTPException(403, 'Só o dono do evento.')
    return pessoa


def mostra_qr(pessoa: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)) -> Pessoa:
    """Quem abre a tela do QR da sala: a organização (monitores entram pela equipe do painel), os professores com
    diário no SUAP e, onde não há SUAP, quem entrou com e-mail de servidor (login.vinculos)."""
    from .modelos import TurmasProfessor
    if evento_id() != PADRAO:
        return equipe_do_dia(pessoa)
    if pessoa.papel in ('organizacao', 'dono', 'monitor') or pessoa.vinculo == 'servidor' or db.get(TurmasProfessor, pessoa.id) is not None:
        return pessoa
    raise HTTPException(403, 'A tela do QR da sala abre para a organização, monitores e professores.')


def eh_organizacao(matricula: str | None, email: str | None, db: Session | None = None) -> bool:
    """Está na lista fixa (ETAL_ORGANIZACAO) ou na equipe adicionada pelo painel (tabela equipe)."""
    chaves = {x.lower() for x in (matricula, email) if x}
    if not chaves:
        return False
    if evento_id() == PADRAO and chaves & config().org:
        return True
    return db is not None and db.scalar(select(MembroEquipe.identificador).where(MembroEquipe.identificador.in_(chaves), MembroEquipe.papel == 'organizacao')) is not None


QR_INVALIDO = 'QR Code inválido, escaneie novamente.'
COOKIE_QR = 'etal_qr_aberto'


def regras_qr() -> SimpleNamespace:
    """Como a presença funciona neste evento: o que a organização escolheu no painel, por cima do padrão do servidor."""
    c, p = config(), marca.ajustes().get('presenca') or {}
    modo = p.get('qr', c.qr_modo)
    return SimpleNamespace(modo=modo, passo=p.get('passo', c.qr_passo), carencia=p.get('carencia', c.qr_carencia),
                           monitor_le=c.monitor_le or modo == 'cracha')


def token_qr(atividade_id: str | None, janela: int | None = None) -> str:
    """QR de uma atividade, ou do credenciamento no evento (atividade_id=None).

    Sem janela é o QR fixo, o de imprimir. Com janela é o QR que muda: vale só naquela janela de `qr_passo` segundos
    (e nas vizinhas, pela folga do relógio), então uma foto mandada a quem está fora da sala chega vencida."""
    return _qrs().dumps({'a': atividade_id} if janela is None else {'a': atividade_id, 'j': janela})


def janela_qr(quando: datetime) -> int:
    """Janela do QR que muda que contém `quando` (hora local do campus, sem fuso, como agora())."""
    return int(quando.replace(tzinfo=ZoneInfo(fuso())).timestamp()) // regras_qr().passo


def qr_agora(atividade_id: str | None) -> str:
    """QR para mostrar agora: o fixo, ou o da janela de agora quando o QR muda (vence em segundos)."""
    return token_qr(atividade_id, janela_qr(agora()) if regras_qr().modo == 'muda' else None)


def conferir_qr(dados: dict, quando: datetime, aberto: datetime | None = None) -> None:
    """Confere se o QR ainda vale em `quando`: o fixo, se o modo aceita QR fixo; o que muda, se é da janela de agora.
    `aberto` é quando este aparelho abriu o QR pela câmera: o tempo de entrar na conta não vence a leitura."""
    r = regras_qr()
    if r.modo == 'cracha':
        raise HTTPException(409, 'Mostre o seu crachá para a equipe.')
    if 'j' not in dados:
        if r.modo == 'muda':
            raise HTTPException(409, QR_INVALIDO)
        return
    if not isinstance(dados['j'], int):
        raise HTTPException(409, QR_INVALIDO)
    if aberto and timedelta(0) <= quando - aberto <= timedelta(minutes=r.carencia):
        quando = aberto
    if abs(janela_qr(quando) - dados['j']) > 1:
        raise HTTPException(409, QR_INVALIDO)


def _abertos() -> URLSafeSerializer:
    return URLSafeSerializer(config().segredo, salt='qr-aberto')


def lembrar_qr(resp: Response, token: str) -> None:
    """Guarda no aparelho a hora em que o QR foi aberto. Assinado e fora do endereço: não dá para mandar a outra pessoa."""
    resp.set_cookie(COOKIE_QR, _abertos().dumps({'t': hash_token(token), 'em': agora().isoformat()}),
                    max_age=regras_qr().carencia * 60, httponly=True, samesite='lax', secure=config().cookie_seguro)


def qr_aberto(request: Request, token: str) -> datetime | None:
    try:
        d = _abertos().loads(request.cookies.get(COOKIE_QR) or '')
        return datetime.fromisoformat(d['em']) if d['t'] == hash_token(_so_token(token)) else None
    except (BadSignature, KeyError, TypeError, ValueError):
        return None


def _so_token(texto: str) -> str:
    return texto.strip().rsplit('/q/', 1)[-1].split('?')[0]


def ler_qr(texto: str) -> dict:
    """Aceita o token puro ou a URL impressa (…/q/<token>)."""
    token = _so_token(texto)
    try:
        dados = _qrs().loads(token)
    except BadSignature:
        raise HTTPException(400, QR_INVALIDO)
    if not isinstance(dados, dict) or 'a' not in dados:
        raise HTTPException(400, QR_INVALIDO)
    return dados


def novo_token() -> tuple[str, str]:
    t = secrets.token_urlsafe(32)
    return t, hashlib.sha256(t.encode()).hexdigest()


def hash_token(t: str) -> str:
    return hashlib.sha256(t.encode()).hexdigest()


def publica(request: Request | None = None) -> str:
    """Endereço público do app: ETAL_URL_PUBLICA ou, vazio, o endereço pelo qual o pedido chegou. Quem chega pelo
    endereço do próprio evento recebe links com ele: na plataforma, a raiz não é a do evento."""
    url = config().url_publica.rstrip('/')
    if request is None:
        return url + prefixo()
    h = request.headers
    host = (h.get('x-forwarded-host') or h.get('host') or request.url.netloc).split(',')[0].strip()
    proto = (h.get('x-forwarded-proto') or request.url.scheme).split(',')[0]
    if url and not _do_evento(host):
        return url + prefixo()
    return f'{proto}://{host}{prefixo()}'


def _do_evento(host: str) -> bool:
    e, nome = atual.get(), host.lower().split(':')[0].rstrip('.')
    if not e or not nome:
        return False
    base = config().dominio_base.lower().strip('.')
    return bool(e.dominio_situacao == 'conferido' and nome == e.dominio or base and nome == f'{e.slug}.{base}')


def agora() -> datetime:
    """Hora local do campus, sem fuso (é como os horários das atividades são guardados)."""
    return datetime.now(ZoneInfo(fuso())).replace(tzinfo=None, microsecond=0)


def fuso() -> str:
    e = atual.get()
    return e.fuso if e else config().fuso
