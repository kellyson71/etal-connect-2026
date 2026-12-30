"""Folhas de presença e lançamento das assinaturas pela equipe."""
import html
import re
from collections import defaultdict
from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from .. import formatos, marca
from ..config import config
from ..dados_inscricao import campos, visiveis
from ..db import sessao
from ..evento_atual import prefixo
from ..modelos import Agenda, Atividade, Inscricao, Participacao, Pessoa, Presenca
from ..seguranca import agora, equipe_do_dia, ler_cracha, organizacao

rota = APIRouter(prefix='/api/org', tags=['organização'], dependencies=[Depends(equipe_do_dia)])

LINHAS_EM_BRANCO = 15
LINHAS_CREDENCIAMENTO = 60
POR_FOLHA = 20

_ESTILO = """<style>
@page{size:A4 portrait;margin:0}
*{box-sizing:border-box}
body{font:10pt system-ui,sans-serif;margin:0;color:#141b2b;overflow-wrap:anywhere}
section{padding:12mm 13mm;background:white;min-height:296mm}
section+section{break-before:page}
header{display:flex;align-items:center;gap:3mm;padding-bottom:3mm;border-bottom:.55mm solid}
img{width:12mm;height:12mm;object-fit:contain}
header b{flex:1;font-size:11pt}
small{text-align:right;font-size:9pt}
h1{font-size:17pt;line-height:1.16;margin:4mm 0 2mm;letter-spacing:-.4pt}
p{margin:1mm 0;font-size:10pt}
table{margin-top:4mm;width:100%;border-collapse:collapse;table-layout:fixed}
thead{display:table-header-group}
tr,header,h1,p{break-inside:avoid;page-break-inside:avoid}
td,th{padding:1mm 1.6mm;text-align:left;border:1px solid #9ea6b2;line-height:1.2}
th{height:8mm;background:#eef1f5;font-size:9pt}
td{height:10.3mm;font-size:9pt}
td.n{color:#576174;text-align:right}
td:nth-child(3){font-size:8pt}
th:first-child{width:6%}th:nth-child(2){width:33%}th:nth-child(3){width:28%}
@media screen{body{background:#e9ecf1}section{width:210mm;margin:4mm auto;box-shadow:0 2mm 5mm #141b2b22}}
</style>"""


def _logo(evento):
    url = evento.get('logo') or ''
    if re.fullmatch(r'/api/marca/logo/[0-9a-f]{32}|assets/(?:[\w-]+/)*[\w.-]+\.(png|svg|jpe?g|webp)', url):
        url = prefixo() + '/' + url.lstrip('/')
    elif not url.startswith('https://'):
        return ''
    return f'<img src="{html.escape(url)}" alt="" referrerpolicy="no-referrer">'


def _folha(titulo, onde, conduz, nomes, brancos):
    evento = marca.marca()['evento']
    logo = _logo(evento)
    cab = f'{logo}<b>{html.escape(evento["nome"])}</b>'
    detalhes = f'<p>Com {html.escape(conduz)}</p>' if conduz else ''
    total = len(nomes) + brancos
    paginas = (total + POR_FOLHA - 1) // POR_FOLHA
    folhas = []
    for pagina in range(paginas):
        linhas = []
        inicio = pagina * POR_FOLHA
        for i in range(inicio, min(total, inicio + POR_FOLHA)):
            p = nomes[i] if i < len(nomes) else {}
            nome = html.escape(p.get('nome', ''))
            contato = html.escape(p.get('matricula') or p.get('email') or '')
            linhas.append(f'<tr><td class="n">{i+1}</td><td>{nome}</td><td>{contato}</td><td></td></tr>')
        folhas.append(f'<section><header>{cab}<small>Lista de presença<br>Folha {pagina+1} de {paginas}</small></header>'
                      f'<h1>{html.escape(titulo)}</h1><p>{html.escape(onde)}</p>{detalhes}'
                      '<table><thead><tr><th>Nº</th><th>Nome</th><th>Matrícula ou e-mail</th><th>Assinatura</th>'
                      f'</tr></thead><tbody>{"".join(linhas)}</tbody></table></section>')
    return ''.join(folhas)


def _nomes(db, atividade):
    consulta = select(Pessoa, Participacao).join(Participacao)
    if atividade:
        # A agenda também inclui as listas importadas pela organização.
        consulta = consulta.where(or_(
            Pessoa.id.in_(select(Agenda.pessoa_id).where(Agenda.atividade_id == atividade)),
            Pessoa.id.in_(select(Inscricao.pessoa_id).where(Inscricao.atividade_id == atividade)),
        ), or_(Participacao.situacao.is_(None), Participacao.situacao == 'confirmada'))
    else:
        consulta = consulta.where(Participacao.situacao == 'confirmada')
    ordenada = consulta.order_by(func.coalesce(Pessoa.nome_exibido, Pessoa.nome), Pessoa.id)
    return [visiveis(p, parte) for p, parte in db.execute(ordenada)]


@rota.get('/listas-papel/inscritos', dependencies=[Depends(organizacao)])
def nomes_da_lista(atividade: str | None = Query(None, min_length=1, max_length=64), db: Session = Depends(sessao)):
    """Nomes da folha na ordem de impressão, sem os campos que o evento não pede."""
    if atividade and not db.get(Atividade, atividade):
        raise HTTPException(404, 'Atividade não encontrada.')
    return [dict(id=p['id'], nome=p['nome'], contato=p.get('matricula') or p.get('email'))
            for p in _nomes(db, atividade)]


@rota.get('/listas-papel', dependencies=[Depends(organizacao)], response_class=HTMLResponse)
def listas_papel(dia: int | None = Query(None, ge=1, le=31), atividade: str | None = Query(None, max_length=64),
                 data: date | None = None, incluir: list[Annotated[str, Field(min_length=1, max_length=64)]] | None = Query(None),
                 credenciamento: bool | None = None, db: Session = Depends(sessao)):
    """Sem seleção explícita, mantém o formato dos links antigos por dia ou atividade."""
    q = select(Atividade).where(func.lower(Atividade.tipo) != 'credenciamento').order_by(Atividade.data, Atividade.inicio)
    if data:
        q = q.where(Atividade.data == data)
    if atividade:
        q = q.where(Atividade.id == atividade)
    if incluir:
        q = q.where(Atividade.id.in_(incluir))
    so_recepcao = credenciamento and not (incluir or atividade)
    ativs = [] if so_recepcao else [a for a in db.scalars(q) if dia is None or a.data.day == dia]
    if (atividade and not ativs) or (incluir and set(incluir) != {a.id for a in ativs}):
        raise HTTPException(404, 'Atividade não encontrada.')
    folhas = []
    mostrar_recepcao = credenciamento if credenciamento is not None else not (atividade or incluir)
    if mostrar_recepcao:
        dia_texto = data.strftime('%d/%m/%Y') if data else f'dia {dia}' if dia else ''
        nomes = _nomes(db, None)
        folhas.append(_folha(f'Credenciamento no {marca.evento() or marca.app()}', ' · '.join(filter(None, ['Recepção', dia_texto])),
                             None, nomes, max(LINHAS_EM_BRANCO, LINHAS_CREDENCIAMENTO - len(nomes))))
    for a in ativs:
        nomes = _nomes(db, a.id)
        onde = f'{a.data.strftime("%d/%m/%Y")} · {a.inicio} às {a.fim} · {a.sala or "Sem sala"}'
        ficha = (a.extra or {}).get('inscricao')
        vagas = ficha.get('vagas', a.vagas) if isinstance(ficha, dict) else a.vagas
        folhas.append(_folha(a.titulo, onde, a.palestrante, nomes, max(LINHAS_EM_BRANCO, (vagas or 0) - len(nomes))))
    titulo = html.escape(marca.marca()['evento']['nome'])
    return (f'<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Listas em papel · {titulo}</title>'
            f'{_ESTILO}</head><body>{"".join(folhas)}</body></html>')


class ListaPapel(BaseModel):
    atividade: str | None = Field(default=None, description='Atividade da lista; vazio = lista do credenciamento.')
    assinaturas: list[Annotated[int, Field(gt=0, le=2**63 - 1, strict=True)]] = Field(default_factory=list, max_length=2000)
    pessoas: str = Field(default='', max_length=60000, description='Matrículas ou e-mails, um por linha (ou separados por vírgula ou espaço).')


def registrar(db, p, a, t, via='manual'):
    novo = False
    if not p.credenciado_em:
        p.credenciado_em = t
        novo = True
    if a and not db.scalar(select(Presenca.id).where(Presenca.pessoa_id == p.id, Presenca.atividade_id == a.id)):
        db.add(Presenca(pessoa_id=p.id, atividade_id=a.id, em=t, via=via))
        novo = True
    return novo


class AtividadeManual(BaseModel):
    atividade: str = Field(min_length=1, max_length=64)


@rota.post('/presenca-individual/{pessoa_id}')
def presenca_individual(pessoa_id: int, dados: AtividadeManual, db: Session = Depends(sessao)):
    """Credencia o participante identificado no painel e registra sua presença na atividade selecionada."""
    a = db.get(Atividade, dados.atividade)
    p = db.scalar(select(Pessoa).join(Participacao).where(Pessoa.id == pessoa_id).with_for_update())
    if not a or not p:
        raise HTTPException(404, 'Participante ou atividade não encontrada.')
    nova = registrar(db, p, a, agora())
    db.commit()
    return {'nova': nova}


@rota.post('/presenca-manual')
def presenca_manual(l: ListaPapel, db: Session = Depends(sessao)):
    """Lança uma lista em papel: credencia quem ainda não estava e, se for de uma atividade, registra a presença
    (via 'manual'). Quem não tem cadastro no app volta em `nao_encontradas`, para a equipe resolver."""
    a = db.get(Atividade, l.atividade) if l.atividade else None
    if l.atividade and not a:
        raise HTTPException(404, 'Atividade não encontrada.')
    ids = list(dict.fromkeys(x.strip().lower() for x in re.split(r'[\s,;]+', l.pessoas) if x.strip()))
    if not ids and not l.assinaturas:
        raise HTTPException(422, 'Marque uma assinatura ou informe uma matrícula ou e-mail.')
    if len(ids) + len(l.assinaturas) > 2000:
        raise HTTPException(400, 'Lista grande demais: lance por partes.')
    t = agora()
    lancadas, ja_tinham, nao = [], [], []
    vistos = set()

    def marcar(p):
        if p.id not in vistos:
            vistos.add(p.id)
            novo = registrar(db, p, a, t)
            (lancadas if novo else ja_tinham).append(p.nome)

    if l.assinaturas:
        pessoas = db.scalars(select(Pessoa).join(Participacao).where(Pessoa.id.in_(l.assinaturas))
                             .order_by(Pessoa.id).with_for_update())
        por_id = {p.id: p for p in pessoas}
        for pid in l.assinaturas:
            if pid not in por_id:
                raise HTTPException(404, 'Pessoa não encontrada no evento.')
            marcar(por_id[pid])
    if ids:
        # Inscrições sem conta guardam o contato na participação. Homônimos e
        # contatos repetidos precisam ser conferidos pelo nome na lista.
        chaves = [Pessoa.matricula, Pessoa.email]
        ativos = campos()
        if ativos['matricula']:
            chaves.extend([Pessoa.matricula_informada, Participacao.dados['matricula'].as_string()])
        if ativos['email']:
            chaves.append(Participacao.dados['email'].as_string())
        colunas = [func.lower(k) for k in chaves]
        consulta = select(Pessoa, *colunas).join(Participacao).where(or_(*(k.in_(ids) for k in colunas)))
        por_contato = defaultdict(dict)
        for p, *valores in db.execute(consulta.order_by(Pessoa.id).with_for_update()):
            for valor in valores:
                if valor:
                    por_contato[valor][p.id] = p
        for x in ids:
            candidatos = por_contato[x]
            if len(candidatos) == 1:
                marcar(next(iter(candidatos.values())))
            else:
                nao.append(x)
    db.commit()
    return {'lancadas': lancadas, 'ja_tinham': ja_tinham, 'nao_encontradas': nao}


class LeituraCracha(BaseModel):
    qr: str = Field(min_length=10, max_length=2000, description='Conteúdo do QR do crachá do participante (o link do app).')
    atividade: str | None = Field(default=None, max_length=64, description='Atividade da sala; vazio = credenciamento.')


@rota.post('/presenca-lida')
def presenca_lida(l: LeituraCracha, db: Session = Depends(sessao)):
    """O monitor lê o QR do crachá do participante (marca.json, presenca.monitorLe): credencia e, se for de uma
    atividade, registra a presença (via 'monitor'). Volta o nome e a foto, para o monitor conferir quem está na frente."""
    if not config().monitor_le:
        raise HTTPException(409, 'Neste evento o monitor não registra presença pelo QR do crachá.')
    a = db.get(Atividade, l.atividade) if l.atividade else None
    if l.atividade and not a:
        raise HTTPException(404, 'Atividade não encontrada.')
    p = db.scalar(select(Pessoa).join(Participacao).where(Pessoa.id == ler_cracha(l.qr)).with_for_update())
    if not p:
        raise HTTPException(404, 'Participante não encontrado.')
    nova = registrar(db, p, a, agora(), via='monitor')
    db.commit()
    return {'nova': nova, 'nome': formatos.nome_de(p), 'foto': p.foto_exibida or p.foto_url,
            'atividade': a.id if a else None}


@rota.get('/resumo/home', dependencies=[Depends(organizacao)])
def resumo(db: Session = Depends(sessao)):
    """A curva acompanha o total de confirmações. Quem aguarda aprovação fica à parte."""
    dia = func.date(Participacao.inscrito_em)
    confirmada = Participacao.situacao == 'confirmada'
    com_data = Participacao.inscrito_em.is_not(None)
    curva = db.execute(select(dia, func.count()).where(confirmada, com_data).group_by(dia).order_by(dia))
    ultimas = db.execute(select(Pessoa, Participacao.inscrito_em).join(Participacao).where(confirmada, com_data)
                         .order_by(Participacao.inscrito_em.desc(), Pessoa.id.desc()).limit(5))
    espera = db.scalar(select(func.count()).select_from(Participacao).where(Participacao.situacao == 'espera'))
    presencas = db.scalar(select(func.count()).select_from(Presenca))
    return dict(curva=[dict(dia=str(d), n=n) for d, n in curva],
                ultimas=[dict(id=p.id, nome=formatos.nome_de(p), em=em) for p, em in ultimas],
                espera=espera, presencas=presencas)
