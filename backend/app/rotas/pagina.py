"""Página pública, inscrições do evento e lista de espera."""
from collections import Counter, defaultdict
from datetime import datetime
from typing import Literal
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import Field
from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session

from .. import formatos
from ..db import sessao
from ..evento_atual import atual
from ..formularios import Campos, Formulario, prazo, travar, validar
from ..modelos import Agenda, Atividade, Inscricao, Participacao, Pessoa
from ..seguranca import agora, equipe_do_dia, organizacao, pessoa_atual, pessoa_da_sessao
from . import eventos, inscricoes
from .org import _csv

rota = APIRouter(prefix='/api', tags=['inscrição'])
org = APIRouter(prefix='/api/org', tags=['organização'], dependencies=[Depends(organizacao)])
recepcao = APIRouter(prefix='/api/org', tags=['organização'])
Situacao = Literal['confirmada', 'espera', 'cancelada']
Filtro = Literal['', 'confirmada', 'espera', 'cancelada', 'credenciada']


class InscricaoEvento(Formulario):
    modo: Literal['app', 'externa', 'livre'] = 'app'
    link: str = Field('', max_length=1000)
    espera: bool = False
    aprovacao: bool = False
    mensagem: str = Field('', max_length=2000)


class InscricaoAtividade(Formulario):
    aberta: bool = True
    grupo: str | None = Field(None, max_length=64)


class Pedido(Campos):
    respostas: dict = Field(default_factory=dict)
    atividades: list[str] = Field(default_factory=list, max_length=100)
    formularios: dict[str, inscricoes.Dados] = Field(default_factory=dict, max_length=100)


class Mudanca(Campos):
    situacao: Situacao


def _config(e):
    return InscricaoEvento.model_validate(e.inscricao).model_dump(mode='json')


def _ocupadas(db):
    return db.scalar(select(func.count()).select_from(Participacao).where(Participacao.situacao == 'confirmada'))


def _minha(db, parte):
    if not parte or not parte.situacao:
        return None
    ids = db.scalars(select(Inscricao.atividade_id).where(Inscricao.pessoa_id == parte.pessoa_id)).all()
    return dict(situacao=parte.situacao, respostas=parte.respostas, inscritoEm=parte.inscrito_em,
                atividades=ids, conflitos=inscricoes.conflitos(db, parte.pessoa_id))


@rota.get('/pagina')
def pagina(request: Request, db: Session = Depends(sessao)):
    """Mostra evento, prazos, vagas, programação e a inscrição da própria pessoa."""
    e = atual.get()
    p = pessoa_da_sessao(request, db)
    c = _config(e)
    hora = agora()
    ocupadas = _ocupadas(db)
    cheia = bool(c['vagas'] and ocupadas >= c['vagas'])
    situacao = c['modo']
    if e.situacao != 'publicado':
        situacao = 'fechada'
    elif c['modo'] == 'app':
        if prazo(c, hora):
            situacao = 'antes' if c['abre'] and hora < datetime.fromisoformat(c['abre']) else 'fechada'
        else:
            situacao = ('espera' if c['espera'] else 'esgotada') if cheia else 'aberta'
    contagem = Counter()
    for aid, dados in db.execute(select(Inscricao.atividade_id, Inscricao.dados)):
        contagem[aid] += inscricoes.pessoas_de(dados)
    atividades = []
    for a in db.scalars(select(Atividade).order_by(Atividade.data, Atividade.inicio)):
        item = formatos.atividade(a, contagem[a.id])
        if isinstance(item.get('inscricao'), dict):
            ficha = item['inscricao']
            ficha['ocupadas'] = item['taken']
            # Não ofereça na página uma reserva que o formulário não pode concluir.
            ficha['aberta'] = ('campos' not in ficha and 'regulamento' not in ficha
                               and not inscricoes.impedimento(a, ficha, hora))
        atividades.append(item)
    return dict(evento=eventos.formato(db, e, p, publico=True), atividades=atividades,
                inscricao=dict(c, ocupadas=ocupadas, situacao=situacao),
                minhaInscricao=_minha(db, p.participacao()) if p else None)


@rota.post('/eu/inscricao')
def inscrever(n: Pedido, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Inscreve a pessoa e reserva as atividades numa única transação."""
    e = travar(db)
    c = _config(e)
    if e.situacao != 'publicado' or c['modo'] != 'app':
        raise HTTPException(409, 'Este evento não recebe inscrições pelo app.')
    erro = prazo(c, agora())
    if erro:
        raise HTTPException(409, erro)
    parte = db.get(Participacao, p.id, populate_existing=True)
    if parte.situacao in ('confirmada', 'espera'):
        raise HTTPException(409, 'Você já se inscreveu neste evento.')
    parte.respostas = validar(c, n.respostas)
    cheia = c['vagas'] and _ocupadas(db) >= c['vagas']
    if cheia and not c['espera']:
        raise HTTPException(409, 'As vagas do evento se esgotaram.')
    parte.situacao = 'espera' if cheia or c['aprovacao'] else 'confirmada'
    parte.inscrito_em = datetime.now(ZoneInfo(e.fuso)).replace(tzinfo=None)
    grupos = set()
    if n.formularios.keys() - set(n.atividades):
        raise HTTPException(422, 'Escolha as atividades dos formulários enviados.')
    for aid in n.atividades:
        i, _ = inscricoes.reservar(db, p, aid, n.formularios.get(aid) or inscricoes.Dados(), pelo_evento=True)
        if i.grupo in grupos:
            raise HTTPException(422, 'Escolha só uma atividade de cada grupo.')
        grupos.add(i.grupo)
    db.commit()
    return _minha(db, parte)


def _promover(db, c):
    if c.get('aprovacao'):
        return
    fila = select(Participacao).where(Participacao.situacao == 'espera').order_by(
        Participacao.inscrito_em, Participacao.pessoa_id)
    if c.get('vagas'):
        fila = fila.limit(max(0, c['vagas'] - _ocupadas(db)))
    for parte in db.scalars(fila):
        parte.situacao = 'confirmada'


def _mudar(db, e, parte, destino):
    if not parte or not parte.situacao:
        raise HTTPException(404, 'Inscrição não encontrada neste evento.')
    origem = parte.situacao
    if origem != destino:
        c = _config(e)
        if destino == 'confirmada' and c['vagas'] and _ocupadas(db) >= c['vagas']:
            raise HTTPException(409, 'Não há vaga para confirmar esta inscrição.')
        if destino == 'cancelada':
            ids = db.scalars(select(Inscricao.atividade_id).where(Inscricao.pessoa_id == parte.pessoa_id)).all()
            db.execute(delete(Agenda).where(Agenda.pessoa_id == parte.pessoa_id, Agenda.atividade_id.in_(ids)))
            db.execute(delete(Inscricao).where(Inscricao.pessoa_id == parte.pessoa_id))
        elif destino == 'espera':
            parte.inscrito_em = datetime.now(ZoneInfo(e.fuso)).replace(tzinfo=None)
        parte.situacao = destino
        if origem == 'confirmada' and destino == 'cancelada':
            _promover(db, c)
        db.commit()
    return _minha(db, parte)


@rota.delete('/eu/inscricao')
def cancelar(p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Cancela a inscrição e libera a vaga para a fila."""
    e = travar(db)
    return _mudar(db, e, db.get(Participacao, p.id, populate_existing=True), 'cancelada')


@org.get('/inscricao')
def configuracao():
    """Lê o formulário de inscrição do evento."""
    return _config(atual.get())


@org.put('/inscricao')
def configurar(c: InscricaoEvento, db: Session = Depends(sessao)):
    """Define perguntas, forma de entrada, prazos e vagas."""
    if c.link or c.modo == 'externa':
        eventos.validar_link(c.link)
    e = travar(db)
    if c.vagas and c.vagas < _ocupadas(db):
        raise HTTPException(409, 'Já há mais inscrições confirmadas que o limite informado.')
    e.inscricao = c.model_dump(mode='json')
    _promover(db, e.inscricao)
    db.commit()
    return e.inscricao


@org.put('/atividades/{atividade_id}/inscricao')
def configurar_atividade(atividade_id: str, c: InscricaoAtividade, db: Session = Depends(sessao)):
    """Configura a atividade preservando campos e links das competições."""
    travar(db)
    a = db.get(Atividade, atividade_id)
    if not a:
        raise HTTPException(404, 'Atividade não encontrada neste evento.')
    antiga = a.extra.get('inscricao') or {}
    novos = c.model_dump(mode='json', exclude_unset=True)
    campos = {k: v for k, v in antiga.items() if k in InscricaoAtividade.model_fields}
    try:
        InscricaoAtividade.model_validate(campos | novos)
    except ValueError:
        raise HTTPException(422, 'Revise os prazos e as perguntas da atividade.')
    dados = antiga | novos
    if not antiga:
        dados.setdefault('aberta', c.aberta)
    if dados.get('vagas') and dados['vagas'] < inscricoes.ocupadas(db, a.id):
        raise HTTPException(409, 'O limite é menor que o número de inscritos.')
    if (dados.get('grupo') or a.id) != (antiga.get('grupo') or a.id) and inscricoes.ocupadas(db, a.id):
        raise HTTPException(409, 'A atividade já tem inscritos. Mantenha o grupo atual.')
    a.extra = {**a.extra, 'inscricao': dados}
    db.commit()
    return dados


def _consulta(q, situacao, atividade, todos=False):
    consulta = select(Participacao, Pessoa).join(Pessoa)
    if todos:  # quem só entrou no app também chega na recepção; a equipe só aparece se tiver inscrição ou chegada
        consulta = consulta.where(or_(Participacao.situacao.is_not(None), Participacao.papel == 'participante',
                                      Participacao.credenciado_em.is_not(None)))
    else:
        consulta = consulta.where(Participacao.situacao.is_not(None))
    if q.strip():
        consulta = consulta.where(or_(*(campo.icontains(q.strip(), autoescape=True)
                                        for campo in (Pessoa.nome, Pessoa.nome_exibido, Pessoa.email, Pessoa.matricula))))
    if situacao == 'credenciada':
        consulta = consulta.where(Participacao.credenciado_em.is_not(None))
    elif situacao:
        consulta = consulta.where(Participacao.situacao == situacao)
    if atividade:
        consulta = consulta.where(Participacao.pessoa_id.in_(select(Inscricao.pessoa_id).where(Inscricao.atividade_id == atividade)))
    return consulta.order_by(Participacao.inscrito_em, Participacao.pessoa_id)


@recepcao.get('/inscritos')
def listar(q: str = '', situacao: Filtro | None = None, atividade: str = '', todos: bool = False,
           pagina: int = Query(1, ge=1), eu: Pessoa = Depends(equipe_do_dia), db: Session = Depends(sessao)):
    """Busca pessoas por nome, matrícula, e-mail, situação e atividade. Com `todos`, inclui quem entrou no app sem se
    inscrever. Quem só ajuda no dia precisa buscar por alguém e não recebe o e-mail nem as respostas do formulário."""
    if not eu.organiza and len(q.strip()) < 2:
        raise HTTPException(403, 'Busque pelo nome ou pela matrícula da pessoa.')
    consulta = _consulta(q, situacao, atividade, todos)
    total = db.scalar(select(func.count()).select_from(consulta.order_by(None).subquery()))
    linhas = db.execute(consulta.offset((pagina - 1) * 50).limit(50)).all()
    atividades = defaultdict(list)
    ids = [p.id for _, p in linhas]
    for pid, aid in db.execute(select(Inscricao.pessoa_id, Inscricao.atividade_id).where(Inscricao.pessoa_id.in_(ids))):
        atividades[pid].append(aid)
    itens = [dict(pessoa=dict(id=p.id, nome=formatos.nome_de(p), matricula=p.matricula, email=p.email if eu.organiza else None,
                              curso=p.curso, instituicao=p.instituicao),
                  situacao=parte.situacao, respostas=parte.respostas if eu.organiza else {}, inscritoEm=parte.inscrito_em,
                  credenciadoEm=parte.credenciado_em, atividades=atividades[p.id]) for parte, p in linhas]
    return {'total': total, 'itens': itens}


@org.get('/inscritos/por-dia')
def por_dia(db: Session = Depends(sessao)):
    """Inscrições de cada dia, sem as canceladas, para o gráfico do resumo."""
    dia = func.date(Participacao.inscrito_em)
    linhas = db.execute(select(dia, func.count()).where(Participacao.situacao.in_(['confirmada', 'espera']),
                                                        Participacao.inscrito_em.is_not(None)).group_by(dia).order_by(dia))
    return [{'dia': str(d), 'n': n} for d, n in linhas]


@org.get('/inscritos.csv')
def baixar(q: str = '', situacao: Filtro | None = None, atividade: str = '', db: Session = Depends(sessao)):
    """Baixa todas as inscrições do filtro com as respostas ao formulário."""
    perguntas = configuracao()['perguntas']
    cab = ['nome', 'matricula', 'email', 'curso', 'situacao', 'inscrito_em'] + [x['rotulo'] for x in perguntas]
    linhas = []
    for parte, p in db.execute(_consulta(q, situacao, atividade)):
        respostas = [parte.respostas.get(x['id'], '') for x in perguntas]
        linhas.append([p.nome, p.matricula, p.email, p.curso, parte.situacao, parte.inscrito_em,
                       *[', '.join(v) if isinstance(v, list) else v for v in respostas]])
    return _csv(linhas, cab, 'inscritos.csv')


@org.patch('/inscritos/{pessoa_id}')
def mudar(pessoa_id: int, dados: Mudanca, db: Session = Depends(sessao)):
    """Confirma, cancela ou move uma inscrição para a espera."""
    e = travar(db)
    return _mudar(db, e, db.get(Participacao, pessoa_id, populate_existing=True), dados.situacao)
