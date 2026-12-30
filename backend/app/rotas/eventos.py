"""Criação, publicação e gestão dos eventos da plataforma."""
import re
from copy import deepcopy
from datetime import date, datetime
from typing import Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import Field, HttpUrl, TypeAdapter
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import arquivos, credenciais, dominios, formatos, hospedagem, marca
from ..config import config
from ..db import sessao
from ..formularios import Campos, travar
from ..evento_atual import no_evento
from ..limite import contar
from ..modelos import Arquivo, Atividade, Evento, Participacao, Pessoa
from ..seguranca import administra_plataforma, agora, pessoa_atual, pessoa_da_sessao
from .configuracoes import COR, IMAGEM
from .conta import resumo
from .org import HORA, _slug, id_atividade

rota = APIRouter(prefix='/api', tags=['plataforma'])
# Endereços do próprio site: <site>/<slug> também abre o evento (deploy/Caddyfile, vercel.json e prototipo/server.py).
RESERVADOS = {'api', 'app', 'apresentacao', 'assets', 'convite', 'demo', 'demo-admin', 'homologacao', 'inscricao',
              'mapa3d', 'novo', 'painel', 'perfil', 'professor', 'telao', 'vendor', 'web'}
SLUG = r'[a-z0-9-]{3,40}'
NOME = Field(min_length=3, max_length=200)


class Lugar(Campos):
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)


class Edicao(Campos):
    nome: str | None = Field(None, min_length=3, max_length=200)
    sigla: str | None = Field(None, max_length=40)
    resumo: str | None = Field(None, max_length=500)
    descricao: str | None = Field(None, max_length=20000)
    inicio: date | None = None
    fim: date | None = None
    horaInicio: str | None = Field(None, pattern=HORA)
    horaFim: str | None = Field(None, pattern=HORA)
    fuso: str | None = Field(None, max_length=64)
    local: str | None = Field(None, max_length=300)
    cidade: str | None = Field(None, max_length=120)
    modalidade: Literal['presencial', 'online', 'hibrido'] | None = None
    linkOnline: str | None = Field(None, max_length=1000)
    cor: str | None = Field(None, pattern=COR)
    logo: str | None = Field(None, pattern=IMAGEM)
    lugar: Lugar | None = Field(None, description='O ponto do local no mapa. Vazio tira o ponto.')


class Novo(Edicao):
    nome: str = NOME
    slug: str | None = Field(None, max_length=40)
    inicio: date
    fim: date


class Mudanca(Edicao):
    slug: str | None = Field(None, max_length=40, description='O nome no endereço. Só quem criou o evento muda.')
    link: Literal['subdominio', 'caminho'] | None = Field(None, description='Qual endereço divulgar: feira.site ou site/feira. Os dois abrem.')


class Copia(Campos):
    nome: str = NOME
    slug: str | None = Field(None, max_length=40)
    inicio: date


def validar_link(link):
    try:
        url = TypeAdapter(HttpUrl).validate_python(link)
        if url.username or url.password:
            raise ValueError()
    except ValueError:
        raise HTTPException(422, 'Informe um endereço completo com http:// ou https://, sem senha.')


def _editar(e, dados):
    nomes = {'horaInicio': 'hora_inicio', 'horaFim': 'hora_fim', 'linkOnline': 'link_online'}
    for chave, valor in dados.items():
        if chave in ('cor', 'logo'):
            app = dict((e.ajustes or {}).get('app', {}))
            campo = 'cor' if chave == 'cor' else 'icone'
            if valor:
                app[campo] = valor
            else:
                app.pop(campo, None)
            e.ajustes = {**(e.ajustes or {}), 'app': app}
        elif chave in ('lugar', 'link'):
            e.ajustes = {k: v for k, v in (e.ajustes or {}).items() if k != chave} | ({chave: valor} if valor else {})
        elif valor is None and chave not in ('horaInicio', 'horaFim'):
            raise HTTPException(422, f'Informe o campo {chave}.')
        else:
            setattr(e, nomes.get(chave, chave), valor)
    if e.fim < e.inicio or (e.inicio == e.fim and e.hora_inicio and e.hora_fim and e.hora_fim <= e.hora_inicio):
        raise HTTPException(422, 'O fim do evento precisa ser depois do início.')
    if e.link_online:
        validar_link(e.link_online)
    try:
        ZoneInfo(e.fuso)
    except (ValueError, ZoneInfoNotFoundError):
        raise HTTPException(422, 'Informe um fuso válido, como America/Fortaleza.')


def pode_criar(p):
    return bool(p and (p.email_confirmado or p.matricula))


def _pode_publicar(p):
    return bool(pode_criar(p) and (p.vinculo == 'servidor' or administra_plataforma(p)))


@rota.get('/plataforma')
def plataforma(request: Request, db: Session = Depends(sessao)):
    """Informa a identidade e as permissões da conta na plataforma."""
    p = pessoa_da_sessao(request, db)
    return {'nome': marca.base()['app']['nome'], 'dominioBase': dominios.base_visivel(),
            'podeCriar': pode_criar(p), 'podePublicar': _pode_publicar(p),
            'administra': bool(p and administra_plataforma(p)),
            'pessoa': resumo(p) if p else None}


@rota.get('/plataforma/entradas')
def entradas(db: Session = Depends(sessao)):
    """Mostra as instituições e as entradas disponíveis neste evento."""
    entradas = credenciais.todas(db)
    base = entradas['suap']['base'].rstrip('/')
    return {'instituicoes': [{k: i[k] for k in ('sigla', 'nome', 'uf', 'sistema')} | {'pronta': i['sistema'] == 'suap' or entradas[i['sistema']]['pronta'], 'padrao': i.get('url') == base}
                             for i in marca.instituicoes()],
            **{n: entradas[n]['pronta'] for n in ('google', 'microsoft', 'cafe', 'suap')}}


def _curto(nome):
    """Nome curto do crachá: até 20 letras, sem cortar palavra nem terminar em 'de' ou 'e'."""
    if len(nome) <= 20:
        return nome
    corte = nome[:21].rpartition(' ')[0] or nome[:20]
    return re.sub(r'(\s+(de|da|do|das|dos|e|a|o|em|na|no|para))+$', '', corte, flags=re.I)


def _sugestao(db, nome):
    base = _slug(nome)[:40].rstrip('-')
    if len(base) < 3:
        base = 'evento'
    slug, n = base, 2
    while slug in RESERVADOS or db.scalar(select(Evento.id).where(Evento.slug == slug)):
        sufixo = f'-{n}'
        slug = base[:40-len(sufixo)] + sufixo
        n += 1
    return slug


@rota.get('/eventos/endereco')
def endereco(request: Request, slug: str | None = Query(None, max_length=200), db: Session = Depends(sessao)):
    """Verifica se o endereço está livre e sugere uma alternativa."""
    if slug is None:  # "endereco" também pode ser o slug de um evento.
        return ler('endereco', pessoa_atual(request, db), db)
    motivo = ''
    if not re.fullmatch(SLUG, slug):
        motivo = 'Use de 3 a 40 letras minúsculas, números ou hífens.'
    elif slug in RESERVADOS:
        motivo = 'Este endereço é reservado.'
    elif db.scalar(select(Evento.id).where(Evento.slug == slug)):
        motivo = 'Este endereço já está em uso.'
    return {'slug': slug, 'livre': not motivo, 'motivo': motivo, 'sugestao': _sugestao(db, slug) if motivo else slug}


def _faltas(e):
    if e.modalidade in ('online', 'hibrido') and not e.link_online:
        return [{'campo': 'linkOnline', 'texto': 'Informe o link para participar pela internet.'}]
    return []


def _fase(e):
    if e.situacao == 'rascunho':
        return 'rascunho'
    t = datetime.now(ZoneInfo(e.fuso))
    momento = (t.date(), t.strftime('%H:%M'))
    if e.situacao == 'encerrado' or momento > (e.fim, e.hora_fim or '23:59'):
        return 'depois'
    return 'antes' if momento < (e.inicio, e.hora_inicio or '00:00') else 'aovivo'


def formato(db, e, p, publico=False):
    with no_evento(e):
        m = marca.marca()['evento']
        caminho = f'{config().url_publica.rstrip("/")}/e/{e.slug}/'
        site = config().url_publica.rstrip('/')
        link = 'caminho' if not config().dominio_base else (e.ajustes or {}).get('link', 'subdominio')
        url = f'{site}/{e.slug}/' if (e.ajustes or {}).get('link') == 'caminho' and not e.padrao else caminho
        if e.dominio and e.dominio_situacao == 'conferido':
            url = f'https://{e.dominio}/'
        elif config().dominio_base and link == 'subdominio' and e.situacao == 'publicado':
            url = dominios.endereco_gratis(e.slug)
        numeros = db.execute(select(func.count().filter(Participacao.situacao == 'confirmada'),
                                    func.count(Participacao.credenciado_em))).one()
        return dict(slug=e.slug, nome=e.nome, sigla=e.sigla, resumo=e.resumo, descricao=e.descricao,
                    inicio=e.inicio, fim=e.fim, horaInicio=e.hora_inicio, horaFim=e.hora_fim, fuso=e.fuso,
                    local=e.local, cidade=e.cidade, modalidade=e.modalidade, linkOnline=e.link_online,
                    situacao=e.situacao, fase=_fase(e), padrao=e.padrao, cor=m['cor'], cor2=m['cor2'], logo=m['logo'], lugar=(e.ajustes or {}).get('lugar'),
                    url=url, urlCaminho=caminho, link=link, dominio=e.dominio if not publico or e.dominio_situacao == 'conferido' else None,
                    publicacaoPedidaEm=None if publico else e.publicacao_pedida_em, papel=p.papel if p else None,
                    numeros=dict(inscritos=numeros[0], credenciados=numeros[1],
                                 atividades=db.scalar(select(func.count()).select_from(Atividade))),
                    faltas=[] if publico else _faltas(e))


@rota.get('/eventos')
def meus(p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Lista os eventos em que a pessoa faz parte da equipe."""
    # Consulta da plataforma, limitada às participações da própria conta.
    ids = db.connection().scalars(select(Participacao.evento_id).where(
        Participacao.pessoa_id == p.id, Participacao.papel.in_(['dono', 'organizacao', 'monitor']))).all()
    return [formato(db, e, p) for e in db.scalars(select(Evento).where(Evento.id.in_(ids)).order_by(Evento.inicio.desc()))]


def _conferir_slug(slug):
    if not re.fullmatch(SLUG, slug):
        raise HTTPException(422, 'Use de 3 a 40 letras minúsculas, números ou hífens no endereço.')
    if slug in RESERVADOS:
        raise HTTPException(422, 'Este endereço é reservado. Escolha outro.')


def _criar(db, p, dados):
    if not pode_criar(p):
        raise HTTPException(403, 'Confirme sua identidade antes de criar um evento.')
    slug = dados.pop('slug', None)
    if slug is None:
        slug = _sugestao(db, dados['nome'])
    _conferir_slug(slug)
    e = Evento(slug=slug, criado_por=p.id, fuso=config().fuso, sigla=_curto(dados['nome']), inscricao={'modo': 'agenda'})
    _editar(e, dados)
    db.add(e)
    try:
        db.flush()
    except IntegrityError:
        raise HTTPException(409, 'Este endereço já está em uso. Escolha outro.')
    with no_evento(e):
        db.add(Participacao(pessoa_id=p.id, papel='dono'))
        db.flush()
    return e


def _barrar_excesso(p):
    contar('criar-evento', str(p.id), 20, janela=3600, msg='Você criou muitos eventos agora. Espere um pouco para criar outro.')


@rota.post('/eventos', status_code=201)
def criar(n: Novo, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Cria um rascunho e dá ao autor o papel de dono."""
    _barrar_excesso(p)
    e = _criar(db, p, n.model_dump(exclude_unset=True))
    db.commit()
    return formato(db, e, p)


def _gerenciar(db, slug, p, aprovar=False, monitor=False):
    e = db.scalar(select(Evento).where(Evento.slug == slug))
    if not e:
        raise HTTPException(404, 'Evento não encontrado.')
    with no_evento(e):
        if not p.organiza and not (monitor and p.papel == 'monitor') and not (aprovar and e.publicacao_pedida_em and administra_plataforma(p)):
            raise HTTPException(403, 'Só a organização deste evento.')
    return e


@rota.get('/eventos/{slug}')
def ler(slug: str, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Lê os dados do evento para a equipe, inclusive quem só ajuda no dia."""
    return formato(db, _gerenciar(db, slug, p, monitor=True), p)


@rota.patch('/eventos/{slug}')
def editar(slug: str, n: Mudanca, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Altera os dados e a identidade visual do evento."""
    e = _gerenciar(db, slug, p)
    dados = n.model_dump(exclude_unset=True)
    novo = dados.pop('slug', None)
    if novo and novo != e.slug:
        with no_evento(e):
            if p.papel != 'dono':
                raise HTTPException(403, 'Só quem criou o evento muda o endereço.')
        if e.padrao:
            raise HTTPException(422, 'O endereço deste evento é o da plataforma.')
        _conferir_slug(novo)
        e.slug = novo
        try:
            db.flush()
        except IntegrityError:
            db.rollback()
            raise HTTPException(409, 'Este endereço já está em uso. Escolha outro.')
    _editar(e, dados)
    if e.situacao == 'publicado' and _faltas(e):
        raise HTTPException(422, _faltas(e)[0]['texto'])
    db.commit()
    return formato(db, e, p)


@rota.post('/eventos/{slug}/publicar')
def publicar(slug: str, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Publica um rascunho ou registra o pedido para a administração."""
    e = _gerenciar(db, slug, p, aprovar=True)
    if e.situacao != 'rascunho':
        raise HTTPException(409, 'Só um rascunho pode ser publicado.')
    if _faltas(e):
        raise HTTPException(422, _faltas(e)[0]['texto'])
    if _pode_publicar(p):
        e.situacao, e.publicacao_pedida_em = 'publicado', None
    else:
        e.publicacao_pedida_em = e.publicacao_pedida_em or agora()
    db.commit()
    return formato(db, e, p)


@rota.post('/eventos/{slug}/despublicar')
@rota.post('/eventos/{slug}/encerrar')
@rota.post('/eventos/{slug}/reabrir')
def mudar(slug: str, request: Request, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Retira de publicação, encerra ou reabre o evento."""
    e = _gerenciar(db, slug, p)
    origem, destino = {'despublicar': ('publicado', 'rascunho'), 'encerrar': ('publicado', 'encerrado'),
                       'reabrir': ('encerrado', 'publicado')}[request.url.path.rsplit('/', 1)[-1]]
    if e.situacao != origem or (e.padrao and destino == 'rascunho'):
        raise HTTPException(409, 'Esta mudança não está disponível na situação atual do evento.')
    if destino == 'publicado' and _faltas(e):
        raise HTTPException(422, _faltas(e)[0]['texto'])
    e.situacao = destino
    db.commit()
    return formato(db, e, p)


@rota.post('/eventos/{slug}/duplicar', status_code=201)
def duplicar(slug: str, n: Copia, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Copia marca, formulário e programação, deslocando as datas."""
    origem = _gerenciar(db, slug, p)
    _barrar_excesso(p)
    intervalo = n.inicio - origem.inicio
    with no_evento(origem):
        atividades = list(db.scalars(select(Atividade)))
        urls = {origem.ajustes.get('app', {}).get('icone')}
        for a in atividades:
            extra = a.extra or {}
            urls.update((extra.get('cover'), extra.get('speakerPhoto')))
            urls.update(c.get('speakerPhoto') for c in extra.get('guests') or [])
        imagens = {}
        for url in urls:
            if re.fullmatch(r'/api/marca/logo/[a-f0-9]{32}', url or ''):
                fid = url.rsplit('/', 1)[1]
                caminho = arquivos.caminho(fid)
                if caminho.is_file() and not db.get(Arquivo, fid):
                    imagens[fid] = caminho
    try:
        fim = origem.fim + intervalo
        datas = [a.data + intervalo for a in atividades]
    except OverflowError:
        raise HTTPException(422, 'Escolha outra data de início.')
    e = _criar(db, p, dict(nome=n.nome, slug=n.slug, inicio=n.inicio, fim=fim))
    with no_evento(e):
        for chave in ('sigla', 'resumo', 'descricao', 'hora_inicio', 'hora_fim', 'fuso', 'local', 'cidade', 'modalidade', 'link_online'):
            setattr(e, chave, getattr(origem, chave))
        e.ajustes = {k: deepcopy(v) for k, v in origem.ajustes.items() if k in ('app', 'login', 'modulos', 'visual', 'lugar')}
        for fid, caminho in imagens.items():
            arquivos.gravar(fid, caminho.read_bytes())
        e.inscricao = deepcopy(origem.inscricao)
        if origem.padrao and e.inscricao.get('link') == marca.base()['evento'].get('inscricao'):
            e.inscricao.update(modo='agenda', link='')
        for a, data in zip(atividades, datas):
            campos = {c.name: getattr(a, c.name) for c in Atividade.__table__.columns
                      if c.name not in ('id', 'data', 'evento_id', 'extra')}
            extra = deepcopy(a.extra)
            extra.pop('suapId', None)
            extra.pop('speakerId', None)
            extra['materials'] = [m for m in extra.get('materials', []) if not m.get('file')]
            db.add(Atividade(id=id_atividade(a.titulo), data=data, extra=extra, **campos))
        db.commit()
    return formato(db, e, p)


@rota.delete('/eventos/{slug}')
def excluir(slug: str, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Exclui um rascunho sem inscritos, a pedido do dono."""
    e = _gerenciar(db, slug, p)
    with no_evento(e):
        if p.papel != 'dono':
            raise HTTPException(403, 'Só o dono pode excluir o evento.')
        e = travar(db)
        inscritos = db.scalar(select(Participacao.pessoa_id).where(Participacao.situacao.in_(['confirmada', 'espera'])))
        if e.padrao or e.situacao != 'rascunho' or inscritos:
            raise HTTPException(409, 'Só é possível excluir rascunhos sem inscritos.')
        hospedado = (e.ajustes or {}).get('hospedado')
        db.delete(e)
        db.commit()
    hospedagem.tirar(hospedado)
    return {'ok': True}
