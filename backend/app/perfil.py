"""Perguntas do perfil: o que a pessoa conta quando abre o app. Cada evento tem as suas (Ajustes, Perfil).

`areas`, `langs`, `open`, `nadic`, `contato` e `bio` são as perguntas de origem do app e têm lugar próprio no cartão, que
vale em todos os eventos. As outras ficam em cartao['respostas'], separadas por evento: a resposta dada num evento não
aparece em outro."""
from typing import Literal

from pydantic import Field, field_validator, model_validator

from . import marca
from .evento_atual import evento_id
from .formularios import Campos, Pergunta, validar

PROPRIAS = {'areas': 'varias', 'langs': 'varias', 'open': 'varias', 'nadic': 'escolha', 'contato': 'contato', 'bio': 'texto'}

IMAGEM_ENVIADA = r'^/api/marca/logo/[0-9a-f]{32}$'


class Etiqueta(Campos):
    opcao: str = Field(min_length=1, max_length=40)
    texto: str = Field(min_length=1, max_length=24)
    cor: str = Field(pattern=r'^#[0-9a-fA-F]{6}$')
    logo: str | None = Field(None, pattern=IMAGEM_ENVIADA)


class PerguntaPerfil(Pergunta):
    tipo: Literal['texto', 'longo', 'escolha', 'varias', 'sim_nao', 'numero', 'telefone', 'contato']
    opcoes: list[str] = Field(default_factory=list, max_length=40)
    etiquetas: list[Etiqueta] = Field(default_factory=list, max_length=40)

    @model_validator(mode='after')
    def do_perfil(self):
        if PROPRIAS.get(self.id, self.tipo) != self.tipo or (self.tipo == 'contato') != (self.id == 'contato'):
            raise ValueError('Esta pergunta não muda de tipo.')
        if any(len(x) > 40 for x in self.opcoes):
            raise ValueError('Cada opção tem até 40 letras.')
        usadas = {e.opcao for e in self.etiquetas}
        if len(usadas) != len(self.etiquetas) or not usadas.issubset(self.opcoes):
            raise ValueError('Escolha uma opção diferente da pergunta para cada etiqueta.')
        return self


class Perfil(Campos):
    pedir: bool = True
    titulo: str = Field('Monte seu perfil', min_length=1, max_length=60)
    texto: str = Field('', max_length=240)
    perguntas: list[PerguntaPerfil] = Field(default_factory=list, max_length=20)

    @field_validator('perguntas')
    @classmethod
    def sem_repetir(cls, perguntas):
        if len({p.id for p in perguntas}) != len(perguntas):
            raise ValueError('Cada pergunta precisa de um identificador diferente.')
        return perguntas


def em_uso() -> dict:
    return marca.marca().get('perfil') or marca.PERFIL


def do_evento() -> list[dict]:
    """As perguntas que este evento criou, fora as de origem."""
    return [p for p in em_uso()['perguntas'] if p['id'] not in PROPRIAS]


def cartao(p) -> dict | None:
    """O cartão como este evento vê: só as respostas dadas aqui."""
    if not p.cartao:
        return p.cartao
    return {**p.cartao, 'respostas': (p.cartao.get('respostas') or {}).get(str(evento_id()), {})}


def guardar(p, dados: dict, respostas: dict | None) -> dict:
    """Junta as respostas deste evento às dos outros. Sem `respostas` (app antigo), o que já havia fica."""
    todas = dict((p.cartao or {}).get('respostas') or {})
    if respostas is not None:
        perguntas = [q | {'obrigatoria': False} for q in do_evento()]
        ids = {q['id'] for q in perguntas}
        todas[str(evento_id())] = validar({'perguntas': perguntas}, {k: v for k, v in respostas.items() if k in ids})
    p.cartao = {**dados, 'respostas': todas}
    return cartao(p)
