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
def base() -> dict:
    """A marca do arquivo (marca.json ou ETAL_MARCA), sem os ajustes do painel."""
    return json.loads(Path(os.environ.get('ETAL_MARCA') or PADRAO).read_text(encoding='utf-8'))


# Ajustes salvos pela organização em Configurações do evento (tabela configuracao_evento), por cima do arquivo.
_ajustes: dict = {}
_mesclada: dict | None = None


def _mesclar(a: dict, b: dict) -> dict:
    out = dict(a)
    for k, v in b.items():
        out[k] = _mesclar(a[k], v) if isinstance(v, dict) and isinstance(a.get(k), dict) else v
    return out


def usar_ajustes(ajustes: dict | None) -> None:
    """Passa a valer a marca do arquivo com estes ajustes por cima (vazio = só o arquivo)."""
    global _ajustes, _mesclada
    _ajustes = dict(ajustes or {})
    _mesclada = _mesclar(base(), _ajustes) if _ajustes else None


def ajustes() -> dict:
    return _ajustes


def marca() -> dict:
    """A marca em uso: o arquivo e, por cima, os ajustes do painel."""
    return _mesclada if _mesclada is not None else base()


def _limpar() -> None:
    base.cache_clear()
    usar_ajustes(_ajustes)


marca.cache_clear = _limpar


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


PADRAO_METODOS = {'instituicao': True, 'email': True, 'google': False, 'microsoft': False, 'sigaa': False, 'cafe': False}


def metodos() -> dict:
    """Formas de entrar ligadas neste evento: instituicao (SUAP), email (link sem senha), google, microsoft e as
    integrações institucionais sigaa e cafe."""
    return PADRAO_METODOS | marca()['login'].get('metodos', {})


def vinculo_do_email(email: str | None) -> str | None:
    """Vínculo pelo domínio do e-mail (login.vinculos, ex.: {"escolar.ifrn.edu.br": "aluno", "ifrn.edu.br":
    "servidor"}). Vale o domínio mais longo que casar; sem nenhum, None (visitante)."""
    if not email or '@' not in email:
        return None
    dominio = email.rsplit('@', 1)[-1].lower()
    casam = [d for d in marca()['login'].get('vinculos', {}) if dominio == d.lower() or dominio.endswith('.' + d.lower())]
    return marca()['login']['vinculos'][max(casam, key=len)] if casam else None


def pedir_matricula() -> dict:
    """login.pedirMatricula: {"ligado": bool, "rotulo": "Matrícula", "para": ["aluno"]}. Desligado por padrão."""
    return {'ligado': False, 'rotulo': 'Matrícula', 'para': ['aluno']} | marca()['login'].get('pedirMatricula', {})


def outras() -> list[dict]:
    """Outras instituições com SUAP que entram com matrícula e senha (sigla, nome, url)."""
    return marca()['login'].get('outras', [])
