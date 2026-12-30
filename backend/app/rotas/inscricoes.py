"""Inscrição nas competições feita no próprio app (CTF, competição de programação).

A atividade diz o que o formulário pede em `extra.inscricao`:
- `campos`: o que perguntar além do nome e da matrícula, que vêm do login (curso, turno, modalidade, equipe,
  integrantes, contato);
- `cursos` e `turnos`: as opções de curso e turno;
- `grupo`: atividades com o mesmo grupo aceitam uma inscrição só por pessoa (os dois turnos da competição de
  programação); sem grupo, vale o id da atividade;
- `vagas`: quantas pessoas cabem na atividade (contando os integrantes das equipes); sem ela, não há limite;
- `links` e `depois`: o que só quem se inscreveu vê (os links do HackerRank, por exemplo). Saem da programação
  pública (app/formatos.py) e só voltam nas rotas abaixo.
As inscrições fecham quando a atividade começa.
"""
from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from .. import marca
from ..dados_inscricao import DadosInscricao, campos
from ..db import sessao
from ..formularios import prazo, travar, validar
from ..modelos import Agenda, Atividade, Inscricao, Participacao, Pessoa
from ..seguranca import agora, organizacao, pessoa_atual

rota = APIRouter(prefix='/api', tags=['participante'])
org = APIRouter(prefix='/api/org', tags=['organização'], dependencies=[Depends(organizacao)])

CAMPOS = ('curso', 'turno', 'modalidade', 'equipe', 'integrantes', 'contato')


class Integrante(BaseModel):
    nome: str = Field(min_length=3, max_length=200)
    matricula: str = Field(default='', max_length=32)


class DoEvento(BaseModel):
    dados: DadosInscricao = Field(default_factory=DadosInscricao)
    respostas: dict = Field(default_factory=dict)


class Dados(BaseModel):
    curso: str = Field(default='', max_length=60)
    turno: str = Field(default='', max_length=20)
    modalidade: Literal['individual', 'equipe', ''] = ''
    equipe: str = Field(default='', max_length=60)
    integrantes: list[Integrante] = Field(default_factory=list, max_length=2)
    contato: str = Field(default='', max_length=120)
    aceite: bool = False
    respostas: dict = Field(default_factory=dict)
    evento: DoEvento | None = Field(None, description='O que o evento pede na primeira inscrição feita pela agenda.')


def config_de(a: Atividade) -> dict:
    c = (a.extra or {}).get('inscricao')
    if not isinstance(c, dict):
        raise HTTPException(404, 'Esta atividade não tem inscrição pelo app.')
    return c


def grupo_de(a: Atividade) -> str:
    return str(config_de(a).get('grupo') or a.id)


def _comeco(a: Atividade) -> datetime:
    return datetime.combine(a.data, datetime.strptime(a.inicio, '%H:%M').time())


def impedimento(a, c, hora):
    """Mesma janela para mostrar e aceitar a inscrição."""
    if not c.get('aberta', True):
        return 'As inscrições desta atividade estão fechadas.'
    if hora >= _comeco(a):
        return 'As inscrições desta atividade já fecharam.'
    return prazo(c, hora)


def _limpar(d: Dados, c: dict) -> dict:
    """Confere o formulário contra o que a atividade pede e devolve só esses campos, sem espaços sobrando."""
    if not d.aceite and ('campos' in c or 'regulamento' in c):
        raise HTTPException(422, 'Confirme que leu o regulamento.')
    campos = [k for k in c.get('campos') or [] if k in CAMPOS]
    respostas = validar(c, d.respostas)
    out = {'respostas': respostas} if respostas else {}
    if 'curso' in campos:
        curso = d.curso.strip()
        if not curso or (c.get('cursos') and curso not in c['cursos']):
            raise HTTPException(422, 'Escolha o seu curso.')
        out['curso'] = curso
    if 'turno' in campos:
        turno = d.turno.strip()
        if not turno or (c.get('turnos') and turno not in c['turnos']):
            raise HTTPException(422, 'Escolha o seu turno.')
        out['turno'] = turno
    if 'modalidade' in campos:
        if not d.modalidade:
            raise HTTPException(422, 'Escolha se participa sozinho ou em equipe.')
        out['modalidade'] = d.modalidade
        if d.modalidade == 'equipe':
            equipe = ' '.join(d.equipe.split())
            integrantes = [{'nome': ' '.join(i.nome.split()), 'matricula': i.matricula.strip()} for i in d.integrantes]
            if not equipe:
                raise HTTPException(422, 'Dê um nome para a equipe.')
            if not integrantes:
                raise HTTPException(422, 'Informe quem mais está na equipe (até 2 pessoas além de você).')
            out['equipe'], out['integrantes'] = equipe, integrantes
    if 'contato' in campos:
        contato = d.contato.strip()
        if len(contato) < 5:
            raise HTTPException(422, 'Informe um WhatsApp ou e-mail para contato.')
        out['contato'] = contato
    return out


def pessoas_de(dados: dict | None) -> int:
    return 1 + len((dados or {}).get('integrantes') or [])


def ocupadas(db: Session, atividade_id: str, fora: int | None = None) -> int:
    """Pessoas inscritas na atividade (com os integrantes), sem contar a inscrição `fora`."""
    return sum(pessoas_de(i.dados) for i in db.scalars(select(Inscricao).where(Inscricao.atividade_id == atividade_id)) if i.id != fora)


def _formato(i: Inscricao, a: Atividade, titular: Pessoa, papel: str = 'titular') -> dict:
    c = (a.extra or {}).get('inscricao') or {}
    return {'activity': a.id, 'group': i.grupo, 'role': papel, 'data': i.dados, 'by': titular.nome,
            'at': i.criada_em.isoformat(), 'links': c.get('links') or [], 'after': c.get('depois') or ''}


def _equipe_com(db: Session, grupo: str, matricula: str | None, fora: int | None = None) -> Inscricao | None:
    """Inscrição de equipe (de outra pessoa) em que essa matrícula aparece como integrante."""
    if not matricula:
        return None
    for i in db.scalars(select(Inscricao).where(Inscricao.grupo == grupo)):
        if i.pessoa_id != fora and any((x.get('matricula') or '').strip() == matricula for x in (i.dados or {}).get('integrantes') or []):
            return i
    return None


@rota.get('/eu/inscricoes')
def minhas(p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Inscrições da pessoa nas competições, inclusive as equipes em que outra pessoa a inscreveu (pela matrícula)."""
    out = []
    for i, a in db.execute(select(Inscricao, Atividade).join(Atividade).where(Inscricao.pessoa_id == p.id)):
        out.append(_formato(i, a, p))
    if p.matricula:
        for i, a, t in db.execute(select(Inscricao, Atividade, Pessoa).join(Atividade, Inscricao.atividade_id == Atividade.id)
                                  .join(Pessoa, Inscricao.pessoa_id == Pessoa.id).where(Inscricao.pessoa_id != p.id)):
            if any((x.get('matricula') or '').strip() == p.matricula for x in (i.dados or {}).get('integrantes') or []):
                out.append(_formato(i, a, t, 'integrante'))
    return {'inscricoes': out}


@rota.put('/eu/inscricoes/{atividade_id}')
def inscrever(atividade_id: str, d: Dados, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Faz ou atualiza a inscrição. Com o mesmo grupo, trocar de atividade (de turno) move a inscrição."""
    e = travar(db)
    if e.situacao != 'publicado':
        raise HTTPException(409, 'Este evento não recebe inscrições.')
    if not e.padrao and marca.inscreve_aqui(e):
        erro = prazo(e.inscricao, agora())
        if erro:
            raise HTTPException(409, erro)
    parte = db.get(Participacao, p.id, populate_existing=True)
    if e.inscricao.get('modo') == 'agenda' and parte.situacao not in ('confirmada', 'espera'):
        # Direto na agenda: a primeira atividade já inscreve no evento.
        from .pagina import Pedido, entrar_no_evento
        do_evento = d.evento or DoEvento()
        entrar_no_evento(db, e, p, Pedido(dados=do_evento.dados, respostas=do_evento.respostas))
    i, a = reservar(db, p, atividade_id, d)
    db.commit()
    return {**_formato(i, a, p), 'conflitos': conflitos(db, p.id), 'situacao': parte.situacao}


def conflitos(db, pessoa_id):
    atividades = list(db.scalars(select(Atividade).join(Agenda).where(Agenda.pessoa_id == pessoa_id)
                                  .order_by(Atividade.data, Atividade.inicio, Atividade.id)))
    return [[a.id, b.id] for n, a in enumerate(atividades) for b in atividades[n+1:]
            if a.data == b.data and a.inicio < b.fim and b.inicio < a.fim]


def reservar(db, p, atividade_id, d, pelo_evento=False):
    a = db.get(Atividade, atividade_id)
    if not a:
        raise HTTPException(404, 'Atividade não encontrada.')
    c = (a.extra or {}).get('inscricao')
    if not isinstance(c, dict):
        c = {'vagas': a.vagas} if pelo_evento else config_de(a)
    erro = impedimento(a, c, agora())
    if erro:
        raise HTTPException(409, erro)
    grupo = c.get('grupo') or a.id
    dados = _limpar(d, c)
    outra = _equipe_com(db, grupo, p.matricula, fora=p.id)
    if outra:
        dono = db.get(Pessoa, outra.pessoa_id)
        raise HTTPException(409, f'Você já está na equipe {outra.dados.get("equipe") or ""}, inscrita por {dono.nome if dono else "outra pessoa"}.')
    for x in dados.get('integrantes') or []:
        m = x.get('matricula')
        if m and m == p.matricula:
            raise HTTPException(422, 'Você já entra na equipe como quem inscreve; liste só as outras pessoas.')
        if m:
            dono = db.scalar(select(Pessoa).join(Participacao).where(Pessoa.matricula == m))
            if dono and db.scalar(select(Inscricao).where(Inscricao.pessoa_id == dono.id, Inscricao.grupo == grupo)):
                raise HTTPException(409, f'{x["nome"]} já tem inscrição própria nesta competição.')
            if _equipe_com(db, grupo, m, fora=p.id):
                raise HTTPException(409, f'{x["nome"]} já está em outra equipe.')
    i = db.scalar(select(Inscricao).where(Inscricao.pessoa_id == p.id, Inscricao.grupo == grupo))
    vagas = c.get('vagas', a.vagas)
    if isinstance(vagas, int) and vagas > 0:
        restam = vagas - ocupadas(db, a.id, fora=i.id if i else None)
        if pessoas_de(dados) > restam:
            raise HTTPException(409, 'Vagas esgotadas neste horário.' if restam <= 0 else f'Restam só {restam} vagas neste horário.')
    t = agora()
    if i:
        if i.atividade_id != a.id:
            db.execute(delete(Agenda).where(Agenda.pessoa_id == p.id, Agenda.atividade_id == i.atividade_id))
        i.atividade_id, i.dados, i.atualizada_em = a.id, dados, t
    else:
        i = Inscricao(pessoa_id=p.id, atividade_id=a.id, grupo=grupo, dados=dados, criada_em=t, atualizada_em=t)
        db.add(i)
    if not db.scalar(select(Agenda).where(Agenda.pessoa_id == p.id, Agenda.atividade_id == a.id)):
        db.add(Agenda(pessoa_id=p.id, atividade_id=a.id))
    return i, a


@rota.delete('/eu/inscricoes/{atividade_id}')
def cancelar(atividade_id: str, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Cancela a inscrição (só quem inscreveu; integrantes pedem a quem os inscreveu)."""
    travar(db)
    a = db.get(Atividade, atividade_id)
    if not a:
        raise HTTPException(404, 'Atividade não encontrada.')
    if agora() >= _comeco(a):
        raise HTTPException(409, 'A atividade já começou.')
    i = db.scalar(select(Inscricao).where(Inscricao.pessoa_id == p.id, Inscricao.atividade_id == a.id))
    if i:
        db.delete(i)
        db.execute(delete(Agenda).where(Agenda.pessoa_id == p.id, Agenda.atividade_id == a.id))
        db.commit()
    return {'ok': True}


@org.get('/inscricoes')
def resumo(db: Session = Depends(sessao)):
    """Quantas inscrições (e pessoas, contando integrantes de equipe) cada competição tem."""
    out = {}
    for i in db.scalars(select(Inscricao)):
        r = out.setdefault(i.atividade_id, {'activity': i.atividade_id, 'inscricoes': 0, 'pessoas': 0})
        r['inscricoes'] += 1
        r['pessoas'] += 1 + len((i.dados or {}).get('integrantes') or [])
    return list(out.values())


@org.get('/inscricoes.csv')
def inscricoes_csv(atividade: str = '', db: Session = Depends(sessao)):
    """Inscrições de uma competição (ou de todas), uma linha por inscrição, para a equipe da competição."""
    from .org import _csv

    q = select(Inscricao, Atividade, Pessoa).join(Atividade, Inscricao.atividade_id == Atividade.id).join(Pessoa, Inscricao.pessoa_id == Pessoa.id)
    if atividade:
        q = q.where(Inscricao.atividade_id == atividade)
    linhas = []
    matricula = campos()['matricula']
    for i, a, p in db.execute(q.order_by(Atividade.id, Inscricao.criada_em)):
        d = i.dados or {}
        linhas.append([a.titulo, p.nome_completo or p.nome, p.matricula or '', p.email or '', d.get('curso', ''), d.get('turno', ''),
                       d.get('modalidade', ''), d.get('equipe', ''),
                       ', '.join(f'{x["nome"]} ({x["matricula"]})' if matricula and x.get('matricula') else x['nome'] for x in d.get('integrantes') or []),
                       d.get('contato', ''), 'formulário' if d.get('origem') == 'formulario' else 'app',
                       i.criada_em.strftime('%d/%m/%Y %H:%M'), str(d.get('respostas') or '')])
    return _csv(linhas, ['atividade', 'nome', 'matricula', 'email', 'curso', 'turno', 'modalidade', 'equipe', 'integrantes', 'contato',
                         'origem', 'inscrita_em', 'respostas'], f'inscricoes{"-" + atividade if atividade else ""}.csv')


@org.post('/inscricoes/{atividade_id}/importar')
async def importar_formulario(atividade_id: str, request: Request, db: Session = Depends(sessao)):
    """Traz para o app as inscrições feitas num formulário de fora: o corpo é o CSV das respostas (Google Forms →
    Respostas → Baixar respostas). Lê as colunas de nome, matrícula, curso, turno e contato pelo título."""
    from .. import importar

    a = db.get(Atividade, atividade_id)
    if not a:
        raise HTTPException(404, 'Atividade não encontrada.')
    config_de(a)
    corpo = await request.body()
    if len(corpo) > 2_000_000:
        raise HTTPException(413, 'Arquivo grande demais (até 2 MB).')
    try:
        texto = corpo.decode('utf-8-sig')
    except UnicodeDecodeError:
        raise HTTPException(422, 'Envie o CSV em UTF-8, como o Google Forms baixa.')
    try:
        pessoas, novas = await run_in_threadpool(importar.inscricoes, atividade_id, None, texto)
    except ValueError as erro:
        raise HTTPException(409, str(erro)) from None
    return {'pessoas': pessoas, 'inscricoes': novas}
