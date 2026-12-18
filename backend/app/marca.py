"""Marca do app: nomes do evento, da instituição, do login e do grupo que realiza.

O mesmo arquivo (app/marca.json) alimenta o app (scripts/app/montar-app.mjs gera prototipo/marca.js) e a API, para que
outro evento ou outra instituição troque tudo num lugar só. Para usar outro arquivo sem mexer neste, aponte
ETAL_MARCA para ele (no app, MARCA=caminho npm run app).
"""
import json
import os
from functools import lru_cache
from pathlib import Path

PADRAO = Path(__file__).with_name('marca.json')


@lru_cache
def marca() -> dict:
    return json.loads(Path(os.environ.get('ETAL_MARCA') or PADRAO).read_text(encoding='utf-8'))


def app() -> str:
    """Nome do app, como "ETAL Connect"."""
    return marca()['app']['nome']


def evento() -> str:
    """Sigla do evento, como "ETAL"."""
    return marca()['evento']['sigla']


def edicao() -> str:
    """Edição do evento, como "VIII ETAL"."""
    return marca()['evento']['edicao']


def instituicao() -> str:
    """Sigla da instituição, como "IFRN"."""
    return marca()['instituicao']['sigla']


def login() -> str:
    """Nome do sistema de login da instituição, como "SUAP"."""
    return marca()['login']['nome']


def metodos() -> dict:
    """Formas de entrar ligadas para esta instituição: instituicao (SUAP), email (link) e google."""
    return {'instituicao': True, 'email': True, 'google': False} | marca()['login'].get('metodos', {})


def outras() -> list[dict]:
    """Outras instituições com SUAP que entram com matrícula e senha (sigla, nome, url)."""
    return marca()['login'].get('outras', [])
