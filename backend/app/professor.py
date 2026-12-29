"""Painel do professor: os alunos das turmas dele no SUAP e o que cada um fez no ETAL.

No login com o SUAP, se a conta é de servidor, o servidor lê os diários do professor (/api/ensino/meus-diarios/, com os
alunos de cada um) e guarda em turmas_professor. O painel cruza esses alunos com o app pela matrícula e com as listas de
inscritos do SUAP (inscritos_suap) pelo nome.

Regras das presenças (as mesmas do envio ao SUAP, app/suap_sincronia.py), combinadas com a organização para serem
flexíveis: minicurso atrasou, QR foi liberado depois do começo, gente leu o mesmo QR duas vezes sem querer.
- Toda presença conta. Só pede revisão quem, sem inscrição em nenhum minicurso, leu o QR de dois ou mais minicursos
  no mesmo horário ou um logo depois do outro (o jeito de "colecionar" QRs para ganhar presença).
- Fora isso, minicursos no mesmo horário: fica um só, o que já vale no SUAP ou tem inscrição, senão o de mais tempo
  entre entrada e saída. Os outros não aparecem.
- Em minicurso, um aviso discreto (não muda nada): QR de outra sala logo em seguida, ou lido mais de 3 h depois do fim.
- Palestras, mesas, apresentações, competições: sem aviso.
A inscrição no SUAP não decide se a presença vale: ela aparece à parte, com a situação do envio ao SUAP.

No painel, cada presença ainda ganha uma classe de confiança (app/confianca.py: confirmado, provável, revisar, não conta)
e o professor pode decidir por cima dela (decisoes_professor: validado ou recusado). Vale a decisão; sem decisão, vale
o que é confirmado ou provável, não vale o que não conta, e o que está em revisão fica sem valer até alguém decidir.
Toda leitura com sinal de suspeita fica pendente até um professor conferir: a do próprio professor vale primeiro; sem
ela, a mais recente de outro professor. O painel mostra quem conferiu cada aluno.
"""
import re
from collections import defaultdict
from datetime import datetime, time, timedelta

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import confianca, formatos
from .modelos import Participacao
from .modelos import (Agenda, Atividade, Avaliacao, Configuracao, DecisaoProfessor, InscritoSuap, ParecerProfessor, Pessoa,
                      Presenca, Publicacao, SuapEnvio, SuapSituacao, TurmasProfessor)
from .seguranca import agora
from .suap_inscricoes import COM_INSCRICAO, AtividadeSuap, esta_na_lista, partes

MAX_PAGINAS = 10
MAX_DIARIOS_SEM_ALUNOS = 20  # diários sem a lista de alunos: cada um custa uma chamada a mais ao SUAP
DEPOIS_DO_FIM_MAX = 180  # minicurso lido até isso depois do fim nem ganha aviso (atrasou, QR liberado depois)
SEQUENCIA_MIN = 5  # QRs de atividades diferentes lidos com menos que isso entre eles
TIPOS_PALESTRA = {'Palestra', 'Mesa-redonda', 'Roda de conversa'}
CORTE_INSCRICAO_PREVIA = datetime(2026, 12, 5, 11, 0)  # até aqui o envio ao SUAP só marcava quem já estava inscrito
MINISTRANTES = 'ministrantes:'  # configuracoes: 'ministrantes:<atividade>' → matrículas de quem ministrou, separadas por vírgula


def ministrantes(db: Session) -> dict[str, list[str]]:
    """Matrícula → atividades que a pessoa ministrou (python -m app.importar ministrantes). A programação só traz o nome,
    que nem sempre bate com o do SUAP; a matrícula fica no banco e não vai para a programação pública."""
    saida: dict[str, list[str]] = defaultdict(list)
    for c in db.scalars(select(Configuracao).where(Configuracao.chave.startswith(MINISTRANTES))):
        for m in filter(None, (x.strip() for x in c.valor.split(','))):
            saida[m].append(c.chave[len(MINISTRANTES):])
    return saida


# ----------------------------------------------------------------------------- leitura do SUAP

def eh_servidor(eu: dict) -> bool:
    """tipo_usuario do /api/rh/eu/: "Servidor (Docente)", "Servidor (Técnico-Administrativo)", "Aluno"..."""
    return str(eu.get('tipo_usuario') or '').lower().startswith('servidor')


async def _lista(h: httpx.AsyncClient, url: str, cab: dict, visto: list | None = None) -> list:
    """GET de uma lista do SUAP, com ou sem paginação ({results, next}). 404 (conta sem acesso) vira lista vazia.
    `visto` recebe (url, status, json) de cada resposta, para o registro do formato (app/suap_formatos.py)."""
    saida = []
    for _ in range(MAX_PAGINAS):
        r = await h.get(url, headers=cab)
        try:
            dados = r.json()
        except ValueError:
            dados = None
        if visto is not None:
            visto.append((url, r.status_code, dados))
        if r.status_code in (403, 404):
            return saida
        r.raise_for_status()
        if dados is None:
            raise ValueError(f'resposta do SUAP sem JSON em {url}')
        if isinstance(dados, list):
            return saida + dados
        saida += dados.get('results') or []
        url = dados.get('next')
        if not url:
            break
    return saida


def _foto(url: str | None, base: str) -> str | None:
    if not url:
        return None
    return f'{base}{url}' if url.startswith('/') else url


def _sigla(nome: str) -> str:
    palavras = [p for p in re.split(r'[\s/-]+', nome) if p and p.lower() not in {'a', 'e', 'o', 'de', 'da', 'do', 'das', 'dos', 'em', 'com', 'para'}]
    if len(palavras) == 1:
        return palavras[0][:6]
    return ''.join(p[0].upper() for p in palavras if p[0].isalnum())[:6]


def _componente(texto: str) -> dict:
    """ "TEC.0164 - Seminário de Orientação (Curso 405) - Graduação [30 h/40 Aulas]" → código, nome, curso e nível."""
    texto = str(texto or '').strip()
    codigo, _, resto = texto.partition(' - ')
    if not resto:
        codigo, resto = '', texto
    resto = re.sub(r'\s*\[[^\]]*\]\s*$', '', resto)
    curso = re.search(r'\(Curso ([^)]+)\)', resto)
    nome, _, nivel = re.sub(r'\s*\(Curso [^)]+\)', '', resto).partition(' - ')
    nome = nome.strip() or texto
    return {'codigo': codigo.strip(), 'nome': nome, 'sigla': _sigla(nome), 'curso': curso[1] if curso else '',
            'nivel': nivel.strip()}


def _horarios(itens: list) -> list[str]:
    """[{dia, horario: "13:00 - 13:45"}, ...] → ["Segunda 13:00 às 16:20"] (do começo da primeira à última aula do dia)."""
    por_dia: dict[str, list[str]] = {}
    for h in itens or []:
        if not isinstance(h, dict):
            continue
        ini, _, fim = str(h.get('horario') or '').partition(' - ')
        if h.get('dia') and ini:
            por_dia.setdefault(h['dia'], []).extend([ini.strip(), (fim or ini).strip()])
    return [f'{dia} {min(hs)} às {max(hs)}' for dia, hs in por_dia.items()]


def turma_do_diario(d: dict, alunos: list, base: str) -> dict:
    vistos, lista = set(), []
    for a in alunos or []:
        matricula = str(a.get('matricula') or '').strip()
        if not matricula or matricula in vistos:
            continue
        vistos.add(matricula)
        lista.append({'matricula': matricula, 'nome': a.get('nome_social') or a.get('nome') or matricula,
                      'foto': _foto(a.get('foto') or a.get('url_foto_75x100'), base)})
    return {'id': str(d.get('id')), **_componente(d.get('componente_curricular')),
            'horarios': _horarios(d.get('horarios')), 'alunos': lista}


async def ler_turmas(h: httpx.AsyncClient, base: str, token: str, visto: list | None = None) -> list[dict]:
    """Diários do professor com os alunos. Sem diário aberto, tenta os do período letivo mais recente."""
    base = base.rstrip('/')
    cab = {'Authorization': f'Bearer {token}'}
    diarios = await _lista(h, f'{base}/api/ensino/meus-diarios/', cab, visto)
    if not diarios:
        periodos = await _lista(h, f'{base}/api/ensino/meus-periodos-letivos/', cab, visto)
        atual = max(((int(p.get('ano_letivo') or 0), int(p.get('periodo_letivo') or 0)) for p in periodos if isinstance(p, dict)),
                    default=(0, 0))
        if atual[0] > 1000:
            diarios = await _lista(h, f'{base}/api/ensino/meus-diarios/{atual[0]}/{atual[1]}/', cab, visto)
    turmas, sem_alunos = [], 0
    for d in diarios:
        if not isinstance(d, dict) or d.get('id') is None:
            continue
        alunos = d.get('participantes')
        if alunos is None and sem_alunos < MAX_DIARIOS_SEM_ALUNOS:
            sem_alunos += 1
            alunos = await _lista(h, f'{base}/api/ensino/diarios/{d["id"]}/alunos/', cab, visto)
        turmas.append(turma_do_diario(d, alunos or [], base))
    return turmas


def guardar_turmas(db: Session, p: Pessoa, turmas: list[dict]) -> None:
    t = db.get(TurmasProfessor, p.id) or TurmasProfessor(pessoa_id=p.id)
    t.turmas, t.atualizado_em = turmas, agora()
    db.add(t)
    db.commit()


async def atualizar_no_login(h: httpx.AsyncClient, base: str, token: str, eu: dict, pessoa_id: int,
                             sem_tipo_tenta: bool = False) -> None:
    """Chamado nas duas entradas com o SUAP. Uma falha aqui nunca impede o login: o painel fica com o que já tinha.
    Só servidor tem diário. O /api/rh/eu/ (entrada com senha) sempre traz o tipo; o /api/eu/ antigo do OAuth nem
    sempre: aí, com sem_tipo_tenta, pergunta mesmo assim (para aluno, o SUAP responde 404 e nada muda)."""
    if not (eh_servidor(eu) or sem_tipo_tenta and eu.get('tipo_usuario') is None):
        return
    from fastapi.concurrency import run_in_threadpool
    from . import suap_formatos
    from .db import SessionLocal

    visto: list = [('/api/rh/eu/' if 'tipo_usuario' in eu else '/api/eu/', 200, eu)] if eh_servidor(eu) else []
    turmas = None
    try:
        turmas = await ler_turmas(h, base, token, visto)
    except Exception as erro:  # noqa: BLE001 (o login segue de qualquer jeito)
        print(f'diários do SUAP indisponíveis: {erro!r}', flush=True)

    def salvar():
        with SessionLocal() as db:
            try:
                if any(s < 400 for _, s, _ in visto):  # aluno no OAuth antigo: só 404, nada a registrar
                    suap_formatos.registrar(db, visto)
            except Exception as erro:  # noqa: BLE001 (o registro é só para consulta)
                db.rollback()
                print(f'formato do SUAP não registrado: {erro!r}', flush=True)
            p = db.get(Pessoa, pessoa_id)
            if turmas is not None and p and (turmas or db.get(TurmasProfessor, p.id)):
                guardar_turmas(db, p, turmas)
    await run_in_threadpool(salvar)


def turmas_de_teste(db: Session, eu: Pessoa) -> list[dict]:
    """Só para o login de teste (ETAL_LOGIN_DEV): duas turmas com as pessoas cadastradas e um aluno que não usou o app."""
    outros = [{'matricula': p.matricula, 'nome': p.nome_completo or p.nome, 'foto': None}
              for p in db.scalars(select(Pessoa).join(Participacao).where(Pessoa.id != eu.id, Pessoa.matricula.is_not(None)).order_by(Pessoa.id).limit(60))]
    fora = {'matricula': 'teste-sem-app', 'nome': 'Aluno Que Não Usou o App', 'foto': None}
    meio = (len(outros) + 1) // 2
    return [{'id': 'teste-1', 'codigo': 'TEC.0001', 'nome': 'Programação Orientada a Objetos', 'sigla': 'POO', 'curso': '405',
             'nivel': 'Graduação', 'horarios': ['Segunda 13:00 às 16:20'], 'alunos': outros[:meio] + [fora]},
            {'id': 'teste-2', 'codigo': 'TEC.0002', 'nome': 'Banco de Dados', 'sigla': 'BD', 'curso': '405',
             'nivel': 'Graduação', 'horarios': ['Quarta 07:00 às 10:20'], 'alunos': outros[meio:]}]


# ----------------------------------------------------------------------------- análise

def _momento(dia, hhmm: str) -> datetime:
    return datetime.combine(dia, time.fromisoformat(hhmm))


def _min(d: timedelta) -> int:
    return round(d.total_seconds() / 60)


def _duracao(m: int) -> str:
    m = abs(m)
    return f'{m} min' if m < 60 else f'{m // 60} h' + (f' {m % 60:02d}' if m % 60 else '')


def _sobrepoe(a: Atividade, b: Atividade) -> bool:
    return (a.data == b.data and _momento(b.data, b.inicio) < _momento(a.data, a.fim)
            and _momento(a.data, a.inicio) < _momento(b.data, b.fim))


def colecionou(itens: list[tuple[Presenca, Atividade]], inscrito_em_minicurso: bool) -> int:
    """Sem inscrição em nenhum minicurso, leu o QR de 2 ou mais minicursos no mesmo horário ou um logo depois do outro:
    devolve quantos minicursos (0 quando não é o caso). Ler o mesmo QR duas vezes não conta: é o mesmo minicurso."""
    if inscrito_em_minicurso:
        return 0
    minis = [(p, a) for p, a in itens if a.tipo in COM_INSCRICAO]
    juntos = {x.id for i, (p, a) in enumerate(minis) for q, b in minis[i + 1:]
              for x in (a, b) if a.id != b.id and (_sobrepoe(a, b) or abs(_min(q.em - p.em)) < SEQUENCIA_MIN)}
    return len(juntos) if len(juntos) >= 2 else 0


def escondidas(itens: list[tuple[Presenca, Atividade]], preferidas: set[str]) -> set[str]:
    """Minicursos no mesmo horário: fica um só. Os preferidos (já valem no SUAP ou têm inscrição) ficam sempre; dos
    outros, o de mais tempo entre entrada e saída, e no empate o lido primeiro."""
    minis = [(p, a) for p, a in itens if a.tipo in COM_INSCRICAO]

    def peso(x):
        p, a = x
        return (a.id in preferidas, (p.saida_em - p.em).total_seconds() if p.saida_em else -1, -p.em.timestamp())
    ficam: list[Atividade] = []
    fora = set()
    for _, a in sorted(minis, key=peso, reverse=True):
        if a.id in preferidas or not any(_sobrepoe(a, b) for b in ficam):
            ficam.append(a)
        else:
            fora.add(a.id)
    return fora


def analisar_presencas(itens: list[tuple[Presenca, Atividade]], inscritas: set[str], preferidas: set[str] | None = None,
                       suap: dict[str, str] | None = None, inscrito_em_minicurso: bool | None = None) -> list[dict]:
    """Uma linha por presença que conta, com os tempos e os avisos. Aviso forte pede revisão.
    preferidas: minicursos que ganham no mesmo horário (padrão: os inscritos). suap: situação do envio por atividade.
    inscrito_em_minicurso: se a pessoa tem inscrição em algum minicurso do evento (padrão: em algum dos que leu)."""
    preferidas = inscritas if preferidas is None else preferidas
    if inscrito_em_minicurso is None:
        inscrito_em_minicurso = any(a.id in preferidas for _, a in itens if a.tipo in COM_INSCRICAO)
    n = colecionou(itens, inscrito_em_minicurso)
    if not n:  # quem colecionou QRs aparece com todos os minicursos, para o professor ver o padrão
        fora = escondidas(itens, preferidas)
        itens = [(p, a) for p, a in itens if a.id not in fora]
    saida = []
    for p, a in itens:
        ini, fim = _momento(a.data, a.inicio), _momento(a.data, a.fim)
        mini = a.tipo in COM_INSCRICAO
        alertas = []
        if mini and n:
            alertas.append(('colecionou', True, f'Sem inscrição em nenhum minicurso, leu o QR de {n} minicursos ao mesmo '
                                                'tempo ou em sequência'))
        elif mini:
            depois = _min(p.em - fim)
            if depois > DEPOIS_DO_FIM_MAX:
                alertas.append(('depois-do-fim', False, f'QR lido {_duracao(depois)} depois do fim'))
            for q, b in itens:
                if q is not p and b.sala != a.sala and not _sobrepoe(a, b) and abs(_min(q.em - p.em)) < SEQUENCIA_MIN:
                    alertas.append(('em-sequencia', False, f'QR de {b.curto or b.titulo} lido logo em seguida ({q.em:%H:%M})'))
                    break
        duracao = _min(p.saida_em - p.em) if p.saida_em else None
        saida.append({'atividade': a.id, 'data': a.data.isoformat(), 'entrada': p.em.strftime('%H:%M'),
                      'saida': p.saida_em.strftime('%H:%M') if p.saida_em else None,
                      'minutosDoInicio': _min(p.em - ini), 'duracao': duracao, 'inscrito': a.id in inscritas,
                      'comInscricao': mini, 'suap': (suap or {}).get(a.id),
                      'veredito': 'revisar' if any(forte for _, forte, _ in alertas) else 'confirmar',
                      'alertas': [{'tipo': t, 'forte': f, 'texto': x} for t, f, x in alertas]})
    return saida


def vale_no_suap(itens: list[tuple[Presenca, Atividade]], atividade: str, preferidas: set[str],
                 inscrito_em_minicurso: bool | None = None) -> str | None:
    """Situação de uma presença em minicurso para o SUAP: None se conta e não pede revisão (pode ir ao SUAP mesmo sem
    inscrição prévia), 'outro-no-horario' se outro minicurso do mesmo horário ficou no lugar, 'revisar' se pede revisão."""
    x = next((x for x in analisar_presencas(itens, set(), preferidas, inscrito_em_minicurso=inscrito_em_minicurso)
              if x['atividade'] == atividade), None)
    if x is None:
        return 'outro-no-horario'
    return None if x['veredito'] == 'confirmar' else 'revisar'


def favos(p: Pessoa, ativs: list[Atividade], avaliou: bool, publicou: bool, n_dias: int) -> list[str]:
    """Os mesmos favos da colmeia do app (prototipo/app/10-colmeia.js, combGanhos)."""
    got = set()
    if p.credenciado_em:
        got.add('cred')
    got.update(a.id for a in ativs)
    if any(a.tipo == 'Minicurso' for a in ativs):
        got.add('minicurso')
    if any(a.tipo in TIPOS_PALESTRA for a in ativs):
        got.add('palestra')
    if len({a.data for a in ativs}) >= min(2, n_dias or 2):
        got.add('dois-dias')
    if len(ativs) >= 3:
        got.add('tres-atividades')
    if avaliou:
        got.add('rate')
    if publicou:
        got.add('publicou')
    return sorted(got)


def _horas(ativs: list[Atividade]) -> float:
    """Tempo coberto pelas atividades, sem contar duas vezes as que acontecem no mesmo horário."""
    total, fim_ate = 0, None
    for ini, fim in sorted((_momento(a.data, a.inicio), _momento(a.data, a.fim)) for a in ativs):
        if fim_ate and ini < fim_ate:
            ini = fim_ate
        if fim > ini:
            total += _min(fim - ini)
            fim_ate = fim
    return total / 60


VEREDITO = {True: 'confirmar', None: 'revisar', False: 'nao-conta'}
FORCA = {'confirmado': 3, 'provavel': 2, 'revisar': 1, 'nao-conta': 0}


def _presenca(p: Presenca, a: Atividade, conf: dict, revisoes: list[dict], inscritas: set[str], suap: dict) -> dict:
    """Uma presença no painel: horários, classe de confiança, decisões dos professores e se vale. revisoes: a do próprio
    professor primeiro, depois as dos outros, mais recentes antes. Só a decisão do próprio professor vale para ele: a de
    outro professor é sugestão (a leitura continua em dúvida até ele decidir)."""
    ini = _momento(a.data, a.inicio)
    decisao = revisoes[0]['decisao'] if revisoes and revisoes[0]['eu'] else None
    sugestao = next((r for r in revisoes if not r['eu']), None)
    vale = {'validado': True, 'recusado': False}.get(decisao, {'revisar': None, 'nao-conta': False}.get(conf['classe'], True))
    # minicurso extra (leu o QR de outro do mesmo horário) não vale e não precisa de professor
    duvida = not conf.get('extra') and (conf['classe'] in ('revisar', 'nao-conta') or bool(conf['sinais']))
    return {'atividade': a.id, 'data': a.data.isoformat(), 'entrada': p.em.strftime('%H:%M'),
            'saida': p.saida_em.strftime('%H:%M') if p.saida_em else None, 'minutosDoInicio': _min(p.em - ini),
            'duracao': _min(p.saida_em - p.em) if p.saida_em else None, 'inscrito': a.id in inscritas,
            'comInscricao': a.tipo in COM_INSCRICAO, 'suap': suap.get(a.id), 'classe': conf['classe'],
            'motivo': conf['motivo'], 'ficou': conf['ficou'], 'extra': conf.get('extra'), 'decisao': decisao, 'revisoes': revisoes,
            'sugestao': {k: sugestao[k] for k in ('professor', 'foto', 'decisao')} if sugestao else None,
            'duvida': duvida, 'pendente': duvida and not decisao, 'vale': vale, 'veredito': VEREDITO[vale],
            'alertas': [{'tipo': x['tipo'], 'forte': True, 'pontos': x['pontos'], 'texto': x['texto']} for x in conf['sinais']]
            + [{'tipo': x['tipo'], 'forte': False, 'pontos': 0, 'texto': x['texto']} for x in conf['bons']]}


def _plano_foi(presencas: list[dict], ativs: dict[str, Atividade]) -> None:
    """O que o botão rápido "Foi" decide em cada leitura pendente (seFoi): vale tudo, menos minicursos do mesmo
    horário, em que fica um só (o já validado, ou o inscrito, ou o de mais evidência) e os outros não valem, e o QR do
    outro turno lido sem querer na mesma porta."""
    turnos = defaultdict(list)
    for x in presencas:
        if x['pendente']:
            tipos = {al['tipo'] for al in x['alertas']}
            # QR do outro turno colado na mesma porta, lido fora do horário: foi à outra atividade, não a esta
            x['seFoi'] = 'recusado' if {'mesma-porta', 'fora-do-horario'} <= tipos else 'validado'
        if x['comInscricao'] and x.get('seFoi') != 'recusado' and (not x['extra'] or x['decisao'] == 'validado'):
            a = ativs[x['atividade']]
            turnos[(a.data, a.inicio)].append(x)
    for g in turnos.values():
        if len(g) < 2:
            continue
        fica = next((x for x in g if x['decisao'] == 'validado'), None) or max(g, key=lambda x: (
            x['inscrito'], FORCA[x['classe']], x['ficou'], x['duracao'] or 0, -minutos_do_dia(x['entrada'])))
        for x in g:
            if x['pendente']:
                x['seFoi'] = 'validado' if x is fica else 'recusado'


def minutos_do_dia(hhmm: str) -> int:
    h, m = hhmm.split(':')
    return int(h) * 60 + int(m)


def _grupo(a: Atividade) -> str:
    return 'palestras' if a.tipo in TIPOS_PALESTRA else 'minicursos' if a.tipo in COM_INSCRICAO else 'outras'


def _revisores(presencas: list[dict], ativs: dict[str, Atividade]) -> list[dict]:
    """Quem conferiu o aluno e o que decidiu: foi (validou alguma leitura) ou nao-foi (só recusou), e o que recusou,
    por grupo (minicursos, palestras, outras), para deixar claro que "não foi ao minicurso" não é "não foi ao evento".
    Recusar um minicurso extra não entra: ele já não valia."""
    por = {}
    for x in presencas:
        for r in x['revisoes']:
            v = por.setdefault(r['professor'], {'professor': r['professor'], 'foto': r.get('foto'), 'eu': r['eu'],
                                                'd': set(), 'recusou': defaultdict(int)})
            v['d'].add(r['decisao'])
            if r['decisao'] == 'recusado' and not x['extra'] and x['atividade'] in ativs:
                v['recusou'][_grupo(ativs[x['atividade']])] += 1
    return [{'professor': v['professor'], 'foto': v['foto'], 'eu': v['eu'],
             'resumo': 'foi' if 'validado' in v['d'] else 'nao-foi', 'recusou': dict(v['recusou'])}
            for v in sorted(por.values(), key=lambda v: (not v['eu'], v['professor']))]


def _perfil(p: Pessoa | None) -> dict:
    """Do perfil que a pessoa montou no app, só o que ela publicou e serve ao professor: bio, áreas e linguagens.
    Contatos ficam de fora."""
    c = (p.cartao or {}) if p else {}
    if c.get('publish') is False:
        return {}
    return {k: c[k] for k in ('bio', 'areas', 'langs') if c.get(k)}


def painel(db: Session, turmas: list[dict], professor_id: int | None = None) -> dict:
    """Alunos das turmas com presenças (classe de confiança e decisão do professor), inscrições, alertas e favos, e as
    atividades citadas."""
    from .suap_sincronia import ATIVIDADES  # aqui dentro: a sincronia importa este módulo
    alunos_suap: dict[str, dict] = {}
    for t in turmas:
        for a in t['alunos']:
            alunos_suap.setdefault(a['matricula'], a)
    matriculas = list(alunos_suap)
    pessoas = {p.matricula: p for p in db.scalars(select(Pessoa).join(Participacao).where(Pessoa.matricula.in_(matriculas)))} if matriculas else {}
    deu = ministrantes(db)
    ids = [p.id for p in pessoas.values()]
    ativs = {a.id: a for a in db.scalars(select(Atividade))}
    n_dias = len({a.data for a in ativs.values() if a.tipo not in {'Intervalo'}})
    pres = defaultdict(list)
    agenda = defaultdict(set)
    avaliou, publicou = set(), set()
    envios, situacoes, posts = {}, {}, defaultdict(lambda: defaultdict(list))
    decisoes = defaultdict(list)
    for d in db.scalars(select(DecisaoProfessor).where(DecisaoProfessor.matricula.in_(matriculas))) if matriculas else ():
        decisoes[(d.matricula, d.atividade_id)].append(d)
    pareceres = defaultdict(list)
    for x in db.scalars(select(ParecerProfessor).where(ParecerProfessor.matricula.in_(matriculas))) if matriculas else ():
        pareceres[x.matricula].append(x)
    quem = {d.professor_id for v in decisoes.values() for d in v} | {x.professor_id for v in pareceres.values() for x in v}
    # quem decide ou escreve parecer aparece com a foto do SUAP (a oficial); sem ela, a que escolheu no app
    professores = {x.id: (x.nome_completo or x.nome, x.foto_url or formatos.foto_de(x))
                   for x in db.scalars(select(Pessoa).join(Participacao).where(Pessoa.id.in_(quem)))} if quem else {}

    def revisoes(matricula: str, aid: str) -> list[dict]:
        ds = sorted(decisoes.get((matricula, aid), []), key=lambda d: (d.professor_id != professor_id, -d.em.timestamp()))
        return [{'professor': professores.get(d.professor_id, ('Professor', None))[0],
                 'foto': professores.get(d.professor_id, ('Professor', None))[1], 'eu': d.professor_id == professor_id,
                 'decisao': d.decisao, 'em': d.em.isoformat(timespec='minutes')} for d in ds]

    def do_professor(x) -> dict:
        nome, foto = professores.get(x.professor_id, ('Professor', None))
        return {'professor': nome, 'foto': foto, 'eu': x.professor_id == professor_id}

    def opinioes(matricula: str) -> list[dict]:
        """Pareceres sobre o aluno: o seu primeiro, depois os mais recentes."""
        xs = sorted(pareceres.get(matricula, []), key=lambda x: (x.professor_id != professor_id, -x.em.timestamp()))
        return [{**do_professor(x), 'texto': x.texto, 'em': x.em.isoformat(timespec='minutes')} for x in xs]
    if ids:
        envios = {(pid, alvo): em for pid, alvo, em in db.execute(
            select(SuapEnvio.pessoa_id, SuapEnvio.alvo, SuapEnvio.em).where(SuapEnvio.pessoa_id.in_(ids)))}
        for pid, aid, em in db.execute(select(Publicacao.pessoa_id, Publicacao.atividade_id, Publicacao.criada_em).where(
                Publicacao.pessoa_id.in_(ids), Publicacao.tipo == 'post', Publicacao.atividade_id.is_not(None))):
            posts[pid][aid].append(em)
        situacoes = {(s.pessoa_id, s.alvo): s.situacao
                     for s in db.scalars(select(SuapSituacao).where(SuapSituacao.pessoa_id.in_(ids)))}
        for pr in db.scalars(select(Presenca).where(Presenca.pessoa_id.in_(ids)).order_by(Presenca.em)):
            if pr.atividade_id in ativs:
                pres[pr.pessoa_id].append((pr, ativs[pr.atividade_id]))
        for pid, aid in db.execute(select(Agenda.pessoa_id, Agenda.atividade_id).where(Agenda.pessoa_id.in_(ids))):
            if aid in ativs and ativs[aid].tipo in COM_INSCRICAO:
                agenda[pid].add(aid)  # minicurso só entra na agenda pela inscrição no SUAP
        avaliou = set(db.scalars(select(Avaliacao.pessoa_id).where(Avaliacao.pessoa_id.in_(ids)).distinct()))
        publicou = set(db.scalars(select(Publicacao.pessoa_id).where(
            Publicacao.pessoa_id.in_(ids), Publicacao.tipo == 'post', Publicacao.oculta.is_(False)).distinct()))
    listas: dict[str, AtividadeSuap] = {}
    for aid, nome in db.execute(select(InscritoSuap.atividade_id, InscritoSuap.nome)):
        lista = listas.setdefault(aid, AtividadeSuap('', aid, None, 0))
        lista.nomes.add(partes(nome))
        lista.participantes += 1
    alunos, citadas = [], set()
    for matricula, a in alunos_suap.items():
        p = pessoas.get(matricula)
        nomes = [a['nome']] + ([p.nome_completo, p.nome] if p else [])
        inscritas = {aid for aid, lista in listas.items() if esta_na_lista(nomes, lista)}
        if p:
            inscritas |= agenda[p.id]
        itens = pres[p.id] if p else []

        def no_suap(alvo: str) -> str:
            """confirmado | fora-do-evento | vagas-lotadas | sem-inscricao | pendente"""
            if (p.id, alvo) in envios:
                return 'confirmado'
            sit = situacoes.get((p.id, alvo), 'pendente')
            return {'outro-no-horario': 'sem-inscricao', 'revisar': 'sem-inscricao', 'nao-confirmou': 'pendente'}.get(sit, sit)
        suap = {x.id: no_suap(f'm{ATIVIDADES[x.id]}') for _, x in itens if x.id in ATIVIDADES}
        previas = inscritas | {x.id for _, x in itens if x.id in ATIVIDADES
                               and envios.get((p.id, f'm{ATIVIDADES[x.id]}'), CORTE_INSCRICAO_PREVIA) < CORTE_INSCRICAO_PREVIA}
        conf, suspeita = confianca.classificar(itens, previas, posts[p.id] if p else None)
        presencas = [_presenca(q, x, conf[x.id], revisoes(matricula, x.id), previas, suap) for q, x in itens]
        _plano_foi(presencas, ativs)
        presentes = {x.id for _, x in itens}
        validas = {x['atividade'] for x in presencas if x['vale']}
        itens = [(q, x) for q, x in itens if x.id in validas]
        faltas = sorted(inscritas - presentes, key=lambda aid: (ativs[aid].data, ativs[aid].inicio) if aid in ativs else (0, ''))
        ministrou = sorted(aid for aid in deu.get(matricula, []) if aid in ativs)
        citadas |= presentes | inscritas | set(ministrou)
        perfil = formatos.pessoa(p) if p else {}
        if any(x['pendente'] for x in presencas):
            veredito = 'revisar'
        elif validas or ministrou:
            veredito = 'confirmar'
        else:
            veredito = 'nao-conta' if presencas else 'faltou' if faltas else 'sem-presenca'
        alunos.append({
            'matricula': matricula, 'nome': a['nome'], 'foto': perfil.get('photo') or a.get('foto'),
            'usouApp': p is not None, 'curso': perfil.get('course'), 'credenciadoEm': perfil.get('credentialedAt'),
            'perfil': _perfil(p),
            'suapEvento': no_suap('evento') if p and p.credenciado_em else None,
            'ministrou': ministrou,
            'inscricoes': sorted(inscritas), 'faltas': faltas, 'presencas': presencas,
            'favos': favos(p, [x for _, x in itens], p.id in avaliou, p.id in publicou, n_dias) if p else [],
            'horas': round(_horas([x for _, x in itens] + [ativs[aid] for aid in ministrou]), 2),
            'alertas': sum(1 for x in presencas for al in x['alertas'] if al['forte']),
            'suspeita': suspeita, 'nivelSuspeita': confianca.nivel(suspeita),
            'classes': confianca.contagem([x['classe'] for x in presencas]),
            'decididas': sum(1 for x in presencas if x['decisao']), 'pendentes': sum(1 for x in presencas if x['pendente']),
            'revisores': _revisores(presencas, ativs), 'pareceres': opinioes(matricula), 'veredito': veredito,
        })
    alunos.sort(key=lambda x: x['nome'].lower())
    atividades = {aid: {'titulo': ativs[aid].titulo, 'curto': ativs[aid].curto, 'tipo': ativs[aid].tipo,
                        'data': ativs[aid].data.isoformat(), 'inicio': ativs[aid].inicio, 'fim': ativs[aid].fim,
                        'sala': ativs[aid].sala, 'comInscricao': ativs[aid].tipo in COM_INSCRICAO}
                  for aid in citadas if aid in ativs}
    grupos = defaultdict(int)
    for x in ativs.values():
        grupos[_grupo(x)] += 1
    turnos = defaultdict(int)
    for x in ativs.values():
        if x.tipo in COM_INSCRICAO:
            turnos[f'{x.data.isoformat()} {x.inicio}'] += 1
    evento = {**grupos, 'dias': sorted({x.data.isoformat() for x in ativs.values() if x.tipo != 'Intervalo'}),
              'minicursosPorHorario': dict(turnos)}
    return {'alunos': alunos, 'atividades': atividades, 'listasSuap': len(listas), 'evento': evento}


def turmas_por_curso(db: Session) -> list[dict]:
    """Para a organização: quem participou do evento (credenciou ou registrou presença), separado por curso."""
    com_presenca = select(Presenca.pessoa_id).distinct()
    q = select(Pessoa).join(Participacao).where((Participacao.credenciado_em.is_not(None)) | Pessoa.id.in_(com_presenca)
                             | Pessoa.matricula.in_(list(ministrantes(db))), Pessoa.matricula.is_not(None))
    grupos: dict[str, list] = defaultdict(list)
    for p in db.scalars(q):
        chave = p.curso or ('Visitantes' if p.tipo == 'visitante' else 'Sem curso informado')
        grupos[chave].append({'matricula': p.matricula, 'nome': p.nome_completo or p.nome, 'foto': None})
    return [{'id': f'curso:{nome}', 'codigo': '', 'nome': nome, 'sigla': _sigla(nome), 'curso': '', 'nivel': '',
             'horarios': [], 'alunos': alunos} for nome, alunos in sorted(grupos.items(), key=lambda x: (-len(x[1]), x[0]))]
