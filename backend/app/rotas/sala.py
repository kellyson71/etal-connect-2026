"""Tela do QR da sala (web/src/painel/TelaDoQr.tsx) para quem fica na frente da sala: organização, monitores e professores.

A organização também tem as mesmas telas em /api/org; aqui elas abrem para o professor, que não tem o painel da
organização. Os QRs são os mesmos: o que muda a cada `passo` segundos (marca.json, presenca)."""
from fastapi import APIRouter, Depends, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import sessao
from ..modelos import Atividade
from .. import formatos, marca
from ..evento_atual import atual
from ..modelos import Pessoa
from ..seguranca import mostra_qr, pessoa_atual, regras_qr
from .org import dados_telao

rota = APIRouter(prefix='/api/sala', tags=['sala'], dependencies=[Depends(mostra_qr)])


@rota.get('', summary='O que a tela do QR precisa')
def sala(eu: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """O evento, como a presença funciona nele e as atividades, com quem apresenta. Não traz os QRs."""
    m, r = marca.marca(), regras_qr()
    campos = ('id', 'title', 'type', 'date', 'time', 'end', 'room', 'speaker', 'speakerPhoto', 'guests', 'cover')
    itens = [{k: a.get(k) for k in campos} for a in map(formatos.atividade, db.scalars(
        select(Atividade).where(func.lower(Atividade.tipo) != 'credenciamento').order_by(Atividade.data, Atividade.inicio)))]
    return {'evento': {'nome': m['evento']['nome'], 'sigla': m['evento']['sigla'], 'cor': m['app']['cor'],
                       'logo': m['app'].get('icone') or None, 'slug': atual.get().slug},
            'regras': {'qr': r.modo, 'passo': r.passo, 'carencia': r.carencia}, 'monitorLe': r.monitor_le,
            'podeMudar': eu.organiza, 'equipe': eu.papel in ('dono', 'organizacao', 'monitor'), 'atividades': itens}


@rota.get('/atividades', summary='Atividades com tela de QR')
def atividades(db: Session = Depends(sessao)):
    """Credenciamento e atividades do evento, para escolher a sala na tela do QR. Não traz os QRs."""
    itens = [{'id': None, 'title': 'Credenciamento', 'where': 'Recepção', 'day': None, 'time': None}]
    for a in db.scalars(select(Atividade).where(func.lower(Atividade.tipo) != 'credenciamento').order_by(Atividade.data, Atividade.inicio)):
        itens.append({'id': a.id, 'title': a.titulo, 'where': a.sala or '', 'day': a.data.day, 'time': a.inicio})
    return itens


@rota.get('/telao', summary='QRs da sala para os próximos minutos')
def telao(request: Request, atividade: str | None = None, db: Session = Depends(sessao)):
    """Os mesmos QRs de /api/org/telao: cada um vale só na sua janela de `passo` segundos."""
    return dados_telao(request, atividade, db)
