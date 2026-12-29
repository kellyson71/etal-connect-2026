"""Prazos, vagas e perguntas compartilhados pelo evento e pelas atividades."""
import math
import re
import unicodedata
from datetime import datetime
from typing import Literal
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from sqlalchemy import select, update

from .evento_atual import evento_id
from .modelos import Evento
from .seguranca import fuso


def travar(db) -> Evento:
    """Serializa as reservas do evento. No SQLite, a primeira escrita toma a trava."""
    if db.get_bind().dialect.name == 'sqlite':
        db.execute(update(Evento).where(Evento.id == evento_id()).values(atualizado_em=Evento.atualizado_em))
    e = db.scalar(select(Evento).where(Evento.id == evento_id()).with_for_update().execution_options(populate_existing=True))
    if not e:
        raise HTTPException(404, 'O evento não está mais disponível.')
    return e


class Campos(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)


class Pergunta(Campos):
    id: str = Field(pattern=r'^[a-zA-Z0-9_-]{1,64}$')
    rotulo: str = Field(min_length=1, max_length=200)
    ajuda: str = Field('', max_length=500)
    tipo: Literal['texto', 'longo', 'escolha', 'varias', 'sim_nao', 'numero', 'telefone']
    obrigatoria: bool = False
    opcoes: list[str] = Field(default_factory=list, max_length=100)

    @model_validator(mode='after')
    def conferir(self):
        for campo in (self.id, self.rotulo):
            simples = unicodedata.normalize('NFD', campo.lower()).encode('ascii', 'ignore').decode()
            if re.sub('[^a-z]', '', simples) in ('nome', 'nomecompleto', 'email', 'matricula', 'curso'):
                raise ValueError('Nome, e-mail, matrícula e curso têm campos próprios.')
        escolha = self.tipo in ('escolha', 'varias')
        if escolha != bool(self.opcoes) or len(set(self.opcoes)) != len(self.opcoes) or any(
                not x or len(x) > 200 for x in self.opcoes):
            raise ValueError('Use opções distintas e não vazias apenas nas perguntas de escolha.')
        return self


class Formulario(Campos):
    abre: datetime | None = None
    fecha: datetime | None = None
    vagas: int | None = Field(None, ge=1, le=1_000_000, strict=True)
    perguntas: list[Pergunta] = Field(default_factory=list, max_length=60)

    @field_validator('abre', 'fecha', mode='before')
    @classmethod
    def vazio(cls, valor):
        return None if valor == '' else valor

    @field_validator('abre', 'fecha')
    @classmethod
    def local(cls, valor):
        return valor.astimezone(ZoneInfo(fuso())).replace(tzinfo=None) if valor and valor.tzinfo else valor

    @model_validator(mode='after')
    def conferir(self):
        if self.abre and self.fecha and self.abre >= self.fecha:
            raise ValueError('O fechamento precisa ser depois da abertura.')
        if len({p.id for p in self.perguntas}) != len(self.perguntas):
            raise ValueError('Cada pergunta precisa de um identificador diferente.')
        return self


def prazo(c, hora):
    if c.get('abre') and hora < datetime.fromisoformat(c['abre']):
        return 'As inscrições ainda não abriram.'
    if c.get('fecha') and hora >= datetime.fromisoformat(c['fecha']):
        return 'As inscrições já fecharam.'
    return ''


def validar(c, respostas):
    perguntas = {p['id']: p for p in c.get('perguntas', [])}
    if respostas.keys() - perguntas.keys():
        raise HTTPException(422, 'Há respostas para perguntas que não fazem parte deste formulário.')
    saida = {}
    for chave, p in perguntas.items():
        v = respostas.get(chave)
        if isinstance(v, str):
            v = v.strip()
        rotulo = p['rotulo']
        if v is None or v == '' or v == []:
            if p.get('obrigatoria'):
                raise HTTPException(422, f'Responda à pergunta “{rotulo}”.')
            continue
        tipo = p['tipo']
        opcoes = p.get('opcoes', [])
        match tipo:
            case 'texto' | 'longo':
                ok = isinstance(v, str) and len(v) <= (500 if tipo == 'texto' else 5000)
            case 'escolha':
                ok = isinstance(v, str) and v in opcoes
            case 'varias':
                ok = (isinstance(v, list) and len(v) <= len(opcoes) and all(isinstance(x, str) and x in opcoes for x in v)
                      and len(set(v)) == len(v))
            case 'sim_nao':
                ok = isinstance(v, bool)
            case 'numero':
                ok = type(v) in (int, float) and abs(v) <= 1e100 and math.isfinite(v)
            case 'telefone':
                ok = (isinstance(v, str) and re.fullmatch(r'\+?[0-9 ().-]{8,24}', v)
                      and 8 <= len(re.sub(r'\D', '', v)) <= 15)
            case _:
                ok = False
        if not ok:
            raise HTTPException(422, f'Confira o formato da resposta a “{rotulo}”.')
        saida[chave] = v
    return saida
