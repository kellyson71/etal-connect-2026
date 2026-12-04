"""Formato real das respostas da API do SUAP para contas de professor, guardado para consulta em projetos futuros.

Guarda a estrutura (chaves, tipos, se vem nulo, tamanho das listas) e o status HTTP de cada endpoint, nunca os valores:
nada de nome, matrícula, e-mail, foto ou token. Só ficam exemplos dos campos da lista EXEMPLOS, que descrevem a turma e
não a pessoa (disciplina, horário, período). Cada login de professor soma o que viu ao que já estava guardado, então
campos que só aparecem em alguns diários também ficam registrados.

Consultar no servidor:  docker compose exec -T api python -m app.suap_formatos
"""
import json
import re
from urllib.parse import urlsplit

from sqlalchemy.orm import Session

from .modelos import SuapFormato
from .seguranca import agora

EXEMPLOS = {'componente_curricular', 'dia', 'horario', 'ano_letivo', 'periodo_letivo', 'tipo_usuario', 'situacao',
            'turno', 'modalidade', 'nivel', 'descricao', 'sigla', 'tipo', 'categoria', 'local', 'carga_horaria',
            'quantidade_aulas', 'semestre', 'periodo', 'ano'}
MAX_ITENS = 60
MAX_EXEMPLOS = 3


def endpoint(url: str) -> str:
    """Caminho sem números: /api/ensino/diarios/{n}/alunos/ (a página e os ids não importam aqui)."""
    return re.sub(r'/\d+(?=/|$)', '/{n}', urlsplit(url).path)


def formato(v):
    if v is None:
        return 'null'
    if isinstance(v, bool):
        return 'bool'
    if isinstance(v, int):
        return 'int'
    if isinstance(v, float):
        return 'float'
    if isinstance(v, str):
        if v.startswith(('http://', 'https://', '/media/')):
            return 'str (url)'
        return 'str'
    if isinstance(v, dict):
        return {k: formato(x) for k, x in v.items()}
    if isinstance(v, list):
        item = None
        for x in v[:MAX_ITENS]:
            item = juntar(item, formato(x))
        return {'[lista]': item if item is not None else 'vazia'}
    return type(v).__name__


def juntar(a, b):
    """Une dois formatos: chaves de um e de outro, tipos diferentes como 'str|null'."""
    if a is None or a == b:
        return b
    if b is None:
        return a
    if isinstance(a, dict) and isinstance(b, dict):
        if '[lista]' in a and '[lista]' in b:
            x, y = a['[lista]'], b['[lista]']
            return {'[lista]': y if x == 'vazia' else x if y == 'vazia' else juntar(x, y)}
        return {k: juntar(a.get(k, 'ausente'), b.get(k, 'ausente')) for k in {**a, **b}}
    if isinstance(a, dict) != isinstance(b, dict):  # um lado nulo ou ausente, o outro com estrutura
        d, s = (a, b) if isinstance(a, dict) else (b, a)
        return {**d, '(ou)': '|'.join(sorted(set(str(d.get('(ou)', s)).split('|')) | set(str(s).split('|'))))}
    if isinstance(a, str) and isinstance(b, str):
        return '|'.join(sorted(set(a.split('|')) | set(b.split('|'))))
    return 'misto'


def exemplos(v, saida: dict | None = None) -> dict:
    saida = {} if saida is None else saida
    if isinstance(v, dict):
        for k, x in v.items():
            if k in EXEMPLOS and isinstance(x, (str, int, float)) and x != '':
                vals = saida.setdefault(k, [])
                if x not in vals and len(vals) < MAX_EXEMPLOS:
                    vals.append(x if not isinstance(x, str) else x[:160])
            else:
                exemplos(x, saida)
    elif isinstance(v, list):
        for x in v[:MAX_ITENS]:
            exemplos(x, saida)
    return saida


def registrar(db: Session, respostas: list[tuple[str, int, object]]) -> None:
    """respostas: (url, status, json ou None). Soma ao que já estava guardado para cada endpoint."""
    for url, status, dados in respostas:
        nome = endpoint(url)
        r = db.get(SuapFormato, nome) or SuapFormato(endpoint=nome, formato=None, exemplos={}, status={}, vezes=0)
        r.status = {**(r.status or {}), str(status): (r.status or {}).get(str(status), 0) + 1}
        if dados is not None:
            r.formato = juntar(r.formato, formato(dados))
            antigos = r.exemplos or {}
            for k, vals in exemplos(dados).items():
                atuais = list(antigos.get(k, []))
                atuais += [x for x in vals if x not in atuais][:MAX_EXEMPLOS - len(atuais)]
                antigos = {**antigos, k: atuais}
            r.exemplos = antigos
            if isinstance(dados, dict) and 'count' in dados:
                r.exemplos = {**r.exemplos, '(count)': [*(r.exemplos.get('(count)') or []), dados['count']][-MAX_EXEMPLOS:]}
        r.vezes, r.em = (r.vezes or 0) + 1, agora()
        db.add(r)
    db.commit()


def _cli() -> int:
    from sqlalchemy import select
    from .db import SessionLocal
    with SessionLocal() as db:
        linhas = db.scalars(select(SuapFormato).order_by(SuapFormato.endpoint)).all()
        if not linhas:
            print('Nenhuma resposta do SUAP registrada ainda (nenhum professor entrou depois da versão 0.22.1).')
            return 1
        print(json.dumps({r.endpoint: {'status': r.status, 'vezes': r.vezes, 'ultima': r.em.isoformat(timespec='minutes'),
                                       'formato': r.formato, 'exemplos': r.exemplos} for r in linhas},
                         ensure_ascii=False, indent=2))
    return 0


if __name__ == '__main__':
    raise SystemExit(_cli())
