"""Marca do app: nomes do evento, da instituição, do login e do grupo que realiza.

O mesmo arquivo (app/marca.json) alimenta o app (scripts/app/montar-app.mjs gera prototipo/marca.js) e a API, para que
outro evento ou outra instituição troque tudo num lugar só. Para usar outro arquivo sem mexer neste, aponte
ETAL_MARCA para ele (no app, MARCA=caminho npm run app).
"""
import json
import os
from functools import lru_cache
from pathlib import Path

from .evento_atual import atual, prefixo

PADRAO = Path(__file__).with_name('marca.json')


@lru_cache
def base() -> dict:
    """A marca do arquivo (marca.json ou ETAL_MARCA), sem os ajustes do painel."""
    return json.loads(Path(os.environ.get('ETAL_MARCA') or PADRAO).read_text(encoding='utf-8'))


# Ajustes salvos pela organização em Configurações do evento (tabela eventos), por cima do arquivo.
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
    e = atual.get()
    return e.ajustes if e else _ajustes


def _pergunta(id, rotulo, tipo, opcoes=(), ajuda=''):
    return {'id': id, 'rotulo': rotulo, 'ajuda': ajuda, 'tipo': tipo, 'obrigatoria': False, 'opcoes': list(opcoes)}


# O que um evento novo pergunta na primeira vez que a pessoa abre o app. A organização muda tudo em Ajustes, Perfil.
PERFIL = {'pedir': True, 'titulo': 'Monte seu perfil', 'texto': 'Quem ler o QR do seu crachá vê seus interesses e como falar com você.',
          'perguntas': [
              _pergunta('areas', 'O que te interessa?', 'varias', ('Palestras', 'Oficinas', 'Pesquisa', 'Tecnologia', 'Cultura',
                                                                   'Esportes', 'Jogos', 'Empreendedorismo'), 'Toque em quantos quiser'),
              _pergunta('open', 'Está aberto a…', 'varias', ('Conhecer gente', 'Estágio', 'Projetos', 'Grupo de estudo')),
              _pergunta('contato', 'Como falar com você', 'contato', ajuda='Só aparece para quem você deixar ver'),
              _pergunta('bio', 'Uma frase sobre você', 'texto')]}


def do_evento(e) -> dict:
    """Só o evento padrão herda os textos e módulos da edição original."""
    m = base()
    if not e.padrao:
        m = {'app': {'nome': e.nome, 'curto': e.sigla, 'palavra': e.sigla, 'complemento': '',
                     'descricao': e.resumo, 'cor': '#2353aa', 'cor2': '', 'icone': '', 'simbolo': ''},
             'evento': {'edicao': e.sigla or e.nome, 'logo': '', 'sobre': e.descricao,
                        'inscricao': e.inscricao.get('link', ''), 'areas': [], 'edicoes': []},
             'instituicao': {'nome': e.local, 'sigla': e.sigla, 'cidade': e.cidade, 'endereco': e.local,
                             'curto': e.cidade or e.local, 'site': ''},
             'login': m['login'], 'presenca': m.get('presenca', {}), 'grupo': {}, 'visual': {'horizonte': 'serra'}, 'perfil': PERFIL,
             'modulos': {'mapa': False, 'campeonatos': False, 'suap': False, 'publicacoes': True, 'avaliacoes': True}}
    m = _mesclar(m, e.ajustes)
    periodo = e.inicio.strftime('%d/%m/%Y')
    if e.fim != e.inicio:
        periodo += ' a ' + e.fim.strftime('%d/%m/%Y')
    m['evento'] = dict(m['evento'], slug=e.slug, nome=e.nome, sigla=e.sigla, ano=e.inicio.year, periodo=periodo,
                       inicio=e.inicio.isoformat(), fim=e.fim.isoformat(), local=e.local, cidade=e.cidade,
                       cor=m['app']['cor'], cor2=m['app'].get('cor2') or '', logo=m['app'].get('icone') or m['evento'].get('logo', ''))
    return m


def marca() -> dict:
    e = atual.get()
    if e:
        return do_evento(e)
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


def sem_login(e) -> bool:
    """Um método ligado continua contando mesmo se faltar a credencial."""
    ligados = PADRAO_METODOS | do_evento(e)['login'].get('metodos', {})
    return not any(ligados[m] for m in PADRAO_METODOS)


def inscreve_aqui(e) -> bool:
    """A inscrição é nossa: direto na agenda do app ('agenda') ou por formulário ('app'). Fora disso, outro site ou livre."""
    return e.inscricao.get('modo', 'app') in ('agenda', 'app')


def aceita_formulario(e) -> bool:
    """Quem é de fora se inscreve só com o formulário: login.metodos.formulario, ou quando não há login nenhum."""
    return sem_login(e) or bool(do_evento(e)['login'].get('metodos', {}).get('formulario'))


def aceita_senha() -> bool:
    """Quem se cadastrou no evento, ou por e-mail, volta com e-mail e senha."""
    return aceita_formulario(atual.get()) or metodos_de_entrada()['email']


def entrada_da_plataforma() -> bool:
    """Na raiz, mantém a entrada da equipe se o evento padrão desligou tudo."""
    e = atual.get()
    return bool(e and e.padrao and not prefixo() and sem_login(e))


def metodos_de_entrada() -> dict:
    if entrada_da_plataforma():
        return PADRAO_METODOS | base()['login'].get('metodos', {})
    return metodos()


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


@lru_cache
def instituicoes() -> list[dict]:
    """Instituições que o painel oferece ao criar um evento (instituicoes.json). Só entram SUAPs cuja API de login com
    matrícula e senha respondeu; a senha de quem entra só é mandada a um endereço desta lista."""
    return json.loads((Path(__file__).parent / 'instituicoes.json').read_text(encoding='utf-8'))


def suap_escolhido() -> dict | None:
    """O SUAP que o evento escolheu (ajustes.login.instituicao), quando não é o do servidor."""
    sigla = marca()['login'].get('instituicao')
    i = next((x for x in instituicoes() if x['sigla'] == sigla and x['sistema'] == 'suap'), None)
    return i if i and i['url'].rstrip('/') != config_url() else None


def config_url() -> str:
    from .config import config
    return config().suap_api_url.rstrip('/')
