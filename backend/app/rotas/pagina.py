"""Página pública, inscrições do evento e lista de espera."""
import json
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from typing import Literal
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from fastapi.responses import RedirectResponse
from pydantic import AliasChoices, Field
from sqlalchemy import delete, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import formatos, marca, passe, senhas
from ..dados_inscricao import CamposInscricao, DadosInscricao, busca, campos, complementos, da_conta, visiveis
from ..db import sessao
from ..evento_atual import atual, prefixo
from ..formularios import Campos, Formulario, prazo, travar, validar
from ..limite import contar, ip_de, limitar
from ..modelos import AcessoInscricao, Agenda, Atividade, Inscricao, Participacao, Pessoa
from ..seguranca import (DURACAO, abrir_inscricao, abrir_sessao, agora, equipe_do_dia, fechar_inscricao, hash_token, novo_token, organizacao,
                         pessoa_atual, pessoa_da_sessao, pessoa_inscrita, publica, token_inscricao)
from . import eventos, inscricoes
from .org import _csv

rota = APIRouter(prefix='/api', tags=['inscrição'])
org = APIRouter(prefix='/api/org', tags=['organização'], dependencies=[Depends(organizacao)])
recepcao = APIRouter(prefix='/api/org', tags=['organização'])
Situacao = Literal['confirmada', 'espera', 'cancelada']
Filtro = Literal['', 'confirmada', 'espera', 'cancelada', 'credenciada']


class InscricaoEvento(Formulario):
    campos: CamposInscricao = Field(default_factory=CamposInscricao)
    modo: Literal['agenda', 'app', 'externa', 'livre'] = 'app'
    link: str = Field('', max_length=1000)
    espera: bool = False
    aprovacao: bool = False
    mensagem: str = Field('', max_length=2000)


class InscricaoAtividade(Formulario):
    aberta: bool = True
    grupo: str | None = Field(None, max_length=64)


class Pedido(Campos):
    dados: DadosInscricao = Field(default_factory=DadosInscricao)
    respostas: dict = Field(default_factory=dict)
    atividades: list[str] = Field(default_factory=list, max_length=100)
    formularios: dict[str, inscricoes.Dados] = Field(default_factory=dict, max_length=100)


class PedidoAberto(Pedido):
    nome: str = Field(min_length=1, max_length=200)
    senha: str | None = senhas.campo(None)
    idempotencia: str | None = Field(None, min_length=1, max_length=128,
                                    validation_alias=AliasChoices('idempotencia', 'chaveIdempotencia'))


class Mudanca(Campos):
    situacao: Situacao


def _config(e):
    return InscricaoEvento.model_validate(e.inscricao).model_dump(mode='json')


def _regras(e):
    """O que vale na hora de inscrever. Direto no app, quem limita é cada atividade: o evento não tem vagas, fila nem
    aprovação. O que estava configurado fica guardado para quando a forma de inscrição mudar."""
    c = _config(e)
    return c | dict(vagas=None, espera=False, aprovacao=False) if c['modo'] == 'agenda' else c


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
    c = _regras(e)
    hora = agora()
    ocupadas = _ocupadas(db)
    cheia = bool(c['vagas'] and ocupadas >= c['vagas'])
    situacao = c['modo']
    if e.situacao != 'publicado':
        situacao = 'fechada'
    elif hora.date() > e.fim:
        situacao = 'encerrado'
    elif marca.inscreve_aqui(e):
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
                inscricao=dict(c, ocupadas=ocupadas, situacao=situacao, semLogin=marca.aceita_formulario(e),
                               comConta=not marca.sem_login(e)),
                meusDados=da_conta(p) if p else None,
                minhaInscricao=_minha(db, p.participacao()) if p else None)


@rota.post('/eu/inscricao')
def inscrever(n: Pedido, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Inscreve a pessoa e reserva as atividades numa única transação."""
    e = travar(db)
    parte = _reservar(db, e, p, n)
    db.commit()
    return _minha(db, parte)


def entrar_no_evento(db, e, p, n, formulario=False):
    """Inscreve a pessoa no evento, sob a trava de quem chama. As atividades ficam por conta de quem chama.
    formulario: a pessoa veio pelo cadastro do evento, que pede os dados mesmo na inscrição direto no app."""
    c = _regras(e)
    if e.situacao != 'publicado' or not marca.inscreve_aqui(e):
        raise HTTPException(409, 'Este evento não recebe inscrições pelo app.')
    erro = prazo(c, agora())
    if erro:
        raise HTTPException(409, erro)
    parte = db.get(Participacao, p.id, populate_existing=True)
    if parte.situacao in ('confirmada', 'espera'):
        raise HTTPException(409, 'Você já se inscreveu neste evento.')
    if c['modo'] == 'agenda' and not formulario:
        # Quem entrou com a conta já trouxe os dados: o formulário é só de quem é de fora.
        parte.dados, parte.respostas = {}, {}
    else:
        parte.dados = complementos(e, p, n.dados, formulario)
        parte.respostas = validar(c, n.respostas)
    cheia = c['vagas'] and _ocupadas(db) >= c['vagas']
    if cheia and not c['espera']:
        raise HTTPException(409, 'As vagas do evento se esgotaram.')
    parte.situacao = 'espera' if cheia or c['aprovacao'] else 'confirmada'
    parte.inscrito_em = datetime.now(ZoneInfo(e.fuso)).replace(tzinfo=None)
    return parte


def _reservar(db, e, p, n, formulario=False):
    """Reserva o evento e as atividades sob a mesma trava, com ou sem login."""
    parte = entrar_no_evento(db, e, p, n, formulario)
    grupos = set()
    if n.formularios.keys() - set(n.atividades):
        raise HTTPException(422, 'Escolha as atividades dos formulários enviados.')
    for aid in n.atividades:
        i, _ = inscricoes.reservar(db, p, aid, n.formularios.get(aid) or inscricoes.Dados(), pelo_evento=True)
        if i.grupo in grupos:
            raise HTTPException(422, 'Escolha só uma atividade de cada grupo.')
        grupos.add(i.grupo)
    return parte


def _aceita_cadastro(e):
    if e.situacao != 'publicado' or not marca.inscreve_aqui(e) or not marca.aceita_formulario(e):
        raise HTTPException(409, 'A inscrição sem login não está disponível neste evento.')


def _conta_do_cadastro(db, request, n):
    """Fora da trava do evento: o resumo da senha é lento de propósito."""
    _aceita_cadastro(atual.get())
    if not n.dados.email:
        raise HTTPException(422, 'Falta informar: e-mail')
    return senhas.criar_ou_entrar(db, request, n.nome, n.dados.email, n.senha)


def _cadastrar(db, e, p, n, response):
    db.add(p)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, senhas.JA_TEM) from None
    parte = p.participacao(True)
    parte.papel = parte.papel or 'participante'
    db.flush()
    if parte.situacao not in ('confirmada', 'espera'):  # reenviar o cadastro só entra de novo
        parte = _reservar(db, e, p, n, True)
    db.commit()
    fechar_inscricao(response)
    abrir_sessao(response, p)
    return _minha(db, parte)


@rota.post('/inscricao/aberta')
def aberta(n: PedidoAberto, request: Request, response: Response, db: Session = Depends(sessao)):
    """Cadastro do evento. Com senha, cria a conta (ou entra na que já existe) e inscreve. Sem senha, a inscrição vale só
    neste evento e volta pelo link pessoal."""
    conta = _conta_do_cadastro(db, request, n) if n.senha else None
    e = travar(db)
    _aceita_cadastro(e)
    contar('inscricao-aberta', ip_de(request), 60, janela=3600, msg='Muitas inscrições nesta rede. Tente mais tarde.')
    if conta:
        return _cadastrar(db, e, conta, n, response)
    base = f'{passe.principal(request)}/e/{e.slug}/api/inscricao/voltar?t='
    response.headers.update(passe.CABECALHOS)
    chave = pedido = None
    if n.idempotencia:
        chave = hash_token(n.idempotencia)
        pedido = hash_token(json.dumps(n.model_dump(mode='json'), sort_keys=True))
        anterior = db.scalar(select(AcessoInscricao).where(AcessoInscricao.chave_hash == chave))
        if anterior:
            # A chave impede duplicação, mas só a sessão original pode recuperar o link.
            token = token_inscricao(request)
            p = pessoa_inscrita(db, token)
            if not p or p.id != anterior.pessoa_id or pedido != anterior.pedido_hash:
                raise HTTPException(409, 'Esta chave de inscrição já foi usada.')
            return dict(_minha(db, p.participacao()), linkVolta=base + token)
    p = Pessoa(tipo='avulsa', nome=n.nome, papel='participante')
    db.add(p)
    db.flush()
    parte = _reservar(db, e, p, n, True)
    token, resumo = novo_token()
    validade = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(seconds=DURACAO)
    db.add(AcessoInscricao(pessoa_id=p.id, token_hash=resumo, expira_em=validade,
                           chave_hash=chave, pedido_hash=pedido))
    db.commit()
    abrir_inscricao(response, token)
    return dict(_minha(db, parte), linkVolta=base + token)


@rota.get('/inscricao/voltar', dependencies=[Depends(limitar('voltar-inscricao', 120))])
def voltar(t: str = '', db: Session = Depends(sessao)):
    """Abre o crachá no outro aparelho sem criar uma sessão da plataforma."""
    if atual.get().situacao != 'publicado' or not pessoa_inscrita(db, t):
        raise HTTPException(404, 'Link de inscrição inválido ou vencido.', headers=passe.CABECALHOS)
    resp = RedirectResponse(f'{prefixo()}/inscricao?login=ok', 302, headers=passe.CABECALHOS)
    abrir_inscricao(resp, t)
    return resp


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
        c = _regras(e)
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
    if c.modo != 'agenda' and c.vagas and c.vagas < _ocupadas(db):
        raise HTTPException(409, 'Já há mais inscrições confirmadas que o limite informado.')
    dados = c.model_dump(mode='json')
    if 'campos' not in c.model_fields_set:
        dados.pop('campos')
        if 'campos' in e.inscricao:
            dados['campos'] = e.inscricao['campos']
    e.inscricao = dados
    _promover(db, _regras(e))
    db.commit()
    return _config(e)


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


def _consulta(q, situacao, atividade, todos=False, organiza=True):
    consulta = select(Participacao, Pessoa).join(Pessoa)
    if todos:  # quem só entrou no app também chega na recepção; a equipe só aparece se tiver inscrição ou chegada
        consulta = consulta.where(or_(Participacao.situacao.is_not(None), Participacao.papel == 'participante',
                                      Participacao.credenciado_em.is_not(None)))
    else:
        consulta = consulta.where(Participacao.situacao.is_not(None))
    if q.strip():
        consulta = consulta.where(busca(q, organiza))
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
    consulta = _consulta(q, situacao, atividade, todos, eu.organiza)
    total = db.scalar(select(func.count()).select_from(consulta.order_by(None).subquery()))
    linhas = db.execute(consulta.offset((pagina - 1) * 50).limit(50)).all()
    atividades = defaultdict(list)
    ids = [p.id for _, p in linhas]
    for pid, aid in db.execute(select(Inscricao.pessoa_id, Inscricao.atividade_id).where(Inscricao.pessoa_id.in_(ids))):
        atividades[pid].append(aid)
    itens = [dict(pessoa=visiveis(p, parte, eu.organiza), foto=formatos.foto_de(p) if eu.organiza else None,
                  situacao=parte.situacao, respostas=parte.respostas if eu.organiza else {}, inscritoEm=parte.inscrito_em,
                  credenciadoEm=parte.credenciado_em, trocaSenha=_senha_pela_organizacao(p, parte), atividades=atividades[p.id]) for parte, p in linhas]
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
    ativos = campos()
    colunas = [k for k in ('matricula', 'email', 'curso', 'instituicao', 'telefone', 'idade', 'nascimento', 'nacionalidade',
                           'cidade', 'genero', 'escolaridade') if ativos[k]]
    if 'campos' not in atual.get().inscricao:
        colunas.remove('instituicao')
    cab = ['nome', *colunas, 'situacao', 'inscrito_em'] + [x['rotulo'] for x in perguntas]
    linhas = []
    for parte, p in db.execute(_consulta(q, situacao, atividade)):
        respostas = [parte.respostas.get(x['id'], '') for x in perguntas]
        pessoa = visiveis(p, parte)
        linhas.append([p.nome, *(pessoa[k] for k in colunas), parte.situacao, parte.inscrito_em,
                       *[', '.join(v) if isinstance(v, list) else v for v in respostas]])
    return _csv(linhas, cab, 'inscritos.csv')


@org.get('/inscritos/{pessoa_id}')
def detalhe(pessoa_id: int, db: Session = Depends(sessao)):
    """Mostra os dados de uma inscrição deste evento."""
    parte = db.get(Participacao, pessoa_id)
    if not parte or not parte.situacao:
        raise HTTPException(404, 'Inscrição não encontrada neste evento.')
    return dict(_minha(db, parte), pessoa=visiveis(db.get(Pessoa, pessoa_id), parte), credenciadoEm=parte.credenciado_em)


def _senha_pela_organizacao(p, parte) -> bool:
    """Só a conta criada no cadastro, de quem participa. Quem já comprovou o e-mail troca a senha por ele."""
    return bool(p.tipo == 'visitante' and p.senha_hash and not p.email_confirmado and parte.papel == 'participante')


@org.post('/inscritos/{pessoa_id}/senha')
def link_de_senha(pessoa_id: int, request: Request, db: Session = Depends(sessao)):
    """Link de um dia para a pessoa criar outra senha, quando ela esqueceu. A organização não vê nem escolhe a senha."""
    parte = db.get(Participacao, pessoa_id)
    p = db.get(Pessoa, pessoa_id) if parte else None
    if not p:
        raise HTTPException(404, 'Pessoa não encontrada neste evento.')
    # A conta é da pessoa, não do evento: se ela usa em outro, quem organiza este não pode mexer nela.
    eventos_dela = len(db.connection().scalars(select(Participacao.evento_id).where(Participacao.pessoa_id == p.id)).all())
    if not _senha_pela_organizacao(p, parte) or eventos_dela > 1:
        raise HTTPException(409, 'Só a própria pessoa pode trocar a senha desta conta, pelo e-mail dela.')
    return {'url': f'{publica(request)}/inscricao?senha={senhas.link(p, 24 * 60, False)}'}


@org.patch('/inscritos/{pessoa_id}')
def mudar(pessoa_id: int, dados: Mudanca, db: Session = Depends(sessao)):
    """Confirma, cancela ou move uma inscrição para a espera."""
    e = travar(db)
    return _mudar(db, e, db.get(Participacao, pessoa_id, populate_existing=True), dados.situacao)
