"""Confiança de cada presença do painel do professor: o que é presença de verdade, o que é erro de uso e o que é burla.

O QR de cada sala era o mesmo para todos, então uma foto do QR passa por um QR na parede. O que separa uma coisa da
outra é tempo e espaço: estar em duas salas ao mesmo tempo, ler à noite, ler fora do turno. A classe de cada presença:

- confirmado: tem evidência forte (ficou até o fim, ou publicou foto da atividade durante ela);
- provavel: leu no horário, sem evidência forte (só a entrada, leu o QR duas vezes sem querer, QR do outro turno colado
  na mesma porta, horário antigo de uma atividade que mudou de horário);
- revisar: QRs de salas diferentes em poucos minutos, saídas juntas, dois minicursos no mesmo horário sem um claro,
  leitura fora do horário (fora de minicurso) ou QR que muda lido sem internet;
- nao-conta: leitura à noite, minicurso fora do turno sem evidência forte, ou minicurso extra.

Minicursos do mesmo horário: muita gente leu o QR de todos, atrás da conquista do favo. Em cada horário fica um
principal (o que tem mais evidência: ficou até o fim, publicou foto, era inscrito) e os outros viram extras: não valem
e não pesam na suspeita. Ler em rajada pesa pouco no principal; só põe em dúvida se ele assistiu.

Cada sinal soma pontos de suspeita (0 a 100) para o aluno, menos os dos extras. Erro de uso (leitura dupla, mesma
porta, horário antigo) não soma. Os limiares são os do VIII ETAL (03 e 04/12/2026): atrasos e o QR liberado às 10h21 alargaram as janelas.
"""
from collections import Counter, defaultdict
from datetime import date, datetime, time, timedelta

from .config import config
from .seguranca import regras_qr
from .suap_inscricoes import COM_INSCRICAO

TURNOS = {'07:30': ('07:00', '11:30'), '13:00': ('12:30', '16:30')}  # janela de leitura dos minicursos, pelo início
BLOCOS = [('07:00', '12:30'), ('12:30', '18:30')]  # outras atividades: vale o mesmo meio período
NOITE = time(19, 0)  # leitura a partir daqui: ninguém mais no campus
RAJADA_MIN = 5  # min entre leituras de minicursos de salas diferentes para formar uma rajada
SAIDAS_MIN = 10  # min entre saídas de minicursos do mesmo turno em salas diferentes
DUPLO_S = 120  # s entre entrada e "saída" no mesmo QR: leu duas vezes sem querer
FICOU_ATE = 45  # min: saída a partir de fim − isto conta como "ficou até o fim"
FICOU_MIN = 30  # min de permanência para contar como "ficou"
LEVE = {'rajada': 10, 'saidas-juntas': 15, 'empate': 10}  # pontos desses sinais no minicurso principal do horário
POST_ANTES, POST_DEPOIS = 30, 60  # min em volta da atividade em que uma foto publicada conta como evidência
MUDOU_HORARIO = {'nadic': ('07:00', '12:00')}  # o NADIC 5 Anos saiu da manhã de 03/12: leitura no horário antigo vale
CLASSES = ('confirmado', 'provavel', 'revisar', 'nao-conta')
NIVEIS = ((50, 'alta'), (20, 'media'), (1, 'baixa'))


def _t(dia: date, hhmm: str) -> datetime:
    return datetime.combine(dia, time.fromisoformat(hhmm))


def _hm(dt: datetime) -> str:
    return dt.strftime('%H:%M')


def nivel(pontos: int) -> str:
    return next((n for limite, n in NIVEIS if pontos >= limite), 'nenhuma')


def _janela(a) -> tuple[datetime, datetime]:
    if a.tipo in COM_INSCRICAO and a.inicio in TURNOS:
        return tuple(_t(a.data, h) for h in TURNOS[a.inicio])
    bloco = next((b for b in BLOCOS if b[0] <= a.inicio < b[1]), None)
    if bloco:
        return _t(a.data, bloco[0]), _t(a.data, bloco[1])
    return _t(a.data, a.inicio) - timedelta(minutes=30), _t(a.data, a.fim) + timedelta(minutes=60)


def classificar(itens: list, previas: set[str] | None = None, posts: dict | None = None) -> tuple[dict, int]:
    """itens: (presença, atividade) de uma pessoa. previas: atividades com inscrição antes do evento. posts: atividade →
    momentos das fotos publicadas sobre ela. Devolve ({atividade: {classe, motivo, sinais, bons, ficou, duplo}}, pontos)."""
    previas, posts = previas or set(), posts or {}
    ps = []
    for pr, a in sorted(itens, key=lambda x: x[0].em):
        ini, fim = _t(a.data, a.inicio), _t(a.data, a.fim)
        j0, j1 = _janela(a)
        dur = (fim - ini).total_seconds() / 60
        gap = (pr.saida_em - pr.em).total_seconds() if pr.saida_em else None
        p = {'a': a, 'em': pr.em, 'saida': pr.saida_em, 'mini': a.tipo in COM_INSCRICAO, 'sinais': [], 'bons': [],
             'duplo': gap is not None and gap < DUPLO_S, 'previa': a.id in previas,
             'post': any(ini - timedelta(minutes=POST_ANTES) <= x <= fim + timedelta(minutes=POST_DEPOIS)
                         for x in posts.get(a.id, ())),
             'janela': j0 <= pr.em <= j1}
        p['ficou'] = bool(pr.saida_em and gap >= min(FICOU_MIN, dur / 2) * 60
                          and pr.saida_em >= fim - timedelta(minutes=min(FICOU_ATE, dur / 2))
                          and pr.saida_em <= j1 and pr.em <= j1)
        if not p['janela'] and a.id in MUDOU_HORARIO:
            m0, m1 = (_t(a.data, h) for h in MUDOU_HORARIO[a.id])
            if m0 <= pr.em <= m1:
                p['janela'] = True
                p['bons'].append(('horario-antigo', 'Leu no horário antigo (a atividade mudou de horário)'))
        if pr.em.time() >= NOITE:
            p['sinais'].append(('noite', 30, f'QR lido às {_hm(pr.em)}, fora do campus'))
        elif pr.saida_em and pr.saida_em.time() >= NOITE:
            p['sinais'].append(('saida-noite', 10, f'Saída lida às {_hm(pr.saida_em)}, fora do campus'))
        elif not p['janela'] and pr.em < j0 and p['ficou']:
            p['bons'].append(('leu-cedo', f'Leu o QR cedo ({_hm(pr.em)}), mas saiu no fim'))
        elif not p['janela']:
            quando = 'antes' if pr.em < j0 else 'depois'
            p['sinais'].append(('fora-do-horario', 15 if p['mini'] else 8,
                                f'QR lido às {_hm(pr.em)}, {quando} do horário ({a.inicio}–{a.fim})'))
        via = getattr(pr, 'via', None)
        if via in ('qr-adiado', 'qr-tarde') and regras_qr().modo == 'muda' and config().sem_internet == 'revisar':
            # QR que muda lido sem internet: a hora vem do aparelho, então a organização confere antes de valer.
            p['sinais'].append(('sem-internet', 5, f'QR lido sem internet às {_hm(pr.em)} e enviado depois'))
        elif via == 'qr-tarde' and config().sem_internet == 'contar':
            # Conta direto, mas chegou muito depois da leitura: o relógio do celular pode estar adiantado ou atrasado.
            p['sinais'].append(('sem-internet', 5, f'QR lido sem internet às {_hm(pr.em)} e enviado muito depois'))
        elif via == 'monitor':
            p['bons'].append(('monitor', 'Presença registrada pelo monitor, que leu o QR do crachá'))
        if p['duplo']:
            p['bons'].append(('duplo', f'Leu o QR duas vezes em {int(gap)} s, sem querer'))
        ps.append(p)

    minis = [p for p in ps if p['mini']]
    # rajadas: leituras em cadeia de minicursos de salas diferentes, com menos de RAJADA_MIN entre uma e a próxima
    rajadas, grupo = [], []
    for p in minis:
        if grupo and (p['em'] - grupo[-1]['em']).total_seconds() < RAJADA_MIN * 60:
            grupo.append(p)
        else:
            rajadas.append(grupo)
            grupo = [p]
    rajadas.append(grupo)
    for g in rajadas:
        salas = {x['a'].sala for x in g}
        if len(g) >= 2 and len(salas) >= 2:
            n = len({x['a'].id for x in g})
            minutos = int((g[-1]['em'] - g[0]['em']).total_seconds() // 60) + 1
            for x in g:
                x['sinais'].append(('rajada', 25 if n >= 3 else 15,
                                    f'{n} QRs de minicursos em {len(salas)} salas em {minutos} min'))
    # mesma porta: o QR da manhã e o da tarde ficaram colados na mesma sala e foram lidos juntos
    for i, p in enumerate(minis):
        for q in minis[i + 1:]:
            if (p['a'].sala == q['a'].sala and p['a'].inicio != q['a'].inicio
                    and abs((q['em'] - p['em']).total_seconds()) < RAJADA_MIN * 60):
                for x in (p, q):
                    if all(c != 'mesma-porta' for c, _ in x['bons']):
                        x['bons'].append(('mesma-porta', 'QR da manhã e da tarde lidos juntos na mesma sala'))
    for p in minis:
        if any(c == 'mesma-porta' for c, _ in p['bons']):
            p['sinais'] = [(c, 5, f'{x} (QR do outro turno, na mesma porta)') if c == 'fora-do-horario' else (c, w, x)
                           for c, w, x in p['sinais']]
    por_turno = defaultdict(list)
    for p in minis:
        por_turno[(p['a'].data, p['a'].inicio)].append(p)
    # saídas juntas: saídas de minicursos do mesmo turno, em salas diferentes, em poucos minutos
    for grupo in por_turno.values():
        saidas = [p for p in grupo if p['saida'] and not p['duplo']]
        for p in saidas:
            outros = [q for q in saidas if q is not p and q['a'].sala != p['a'].sala
                      and abs((q['saida'] - p['saida']).total_seconds()) < SAIDAS_MIN * 60]
            if outros:
                p['sinais'].append(('saidas-juntas', 30, f'Saiu de {len(outros) + 1} minicursos do mesmo horário em '
                                                         f'menos de {SAIDAS_MIN} min'))
    # minicursos do mesmo turno: só um vale, o que tem mais evidência
    venceu = set()
    for grupo in por_turno.values():
        grupo = [p for p in grupo if p['janela'] or p['ficou']]
        if len(grupo) <= 1:
            continue

        def pontos(p):
            return (3 * p['ficou'] + 2 * p['post'] + 2 * p['previa'] + (1 if p['janela'] else -2)
                    - (2 if any(c in ('rajada', 'saidas-juntas') for c, _, _ in p['sinais']) else 0))
        ordem = sorted(grupo, key=pontos, reverse=True)
        o = ordem[0]
        if pontos(o) - pontos(ordem[1]) >= 2 and (o['ficou'] or o['post'] or o['previa']):
            venceu.add(id(o))
            o['bons'].append(('escolhido', f'Entre {len(grupo)} minicursos do mesmo horário, é o que tem mais evidência'))
            for p in ordem[1:]:
                p['sinais'].append(('perdeu', 15, f'Outro minicurso do mesmo horário tem mais evidência ({o["a"].curto})'))
        else:
            for p in ordem:
                p['sinais'].append(('empate', 10, f'{len(grupo)} minicursos no mesmo horário, sem um claro'))
    # um principal por horário; os outros são extras
    for grupo in por_turno.values():
        if len(grupo) < 2:
            continue
        cand = [p for p in grupo if p['janela'] or p['ficou']] or grupo
        princ = next((p for p in grupo if id(p) in venceu), None) or max(
            cand, key=lambda p: (p['ficou'], p['post'], p['previa'], p['janela'], -p['em'].timestamp()))
        princ['extras'] = len(grupo) - 1
        princ['sinais'] = [(c, LEVE.get(c, w), x) for c, w, x in princ['sinais'] if c != 'perdeu']
        for p in grupo:
            if p is not princ:
                p['extra'] = princ['a'].curto
                p['sinais'] = []
                p['bons'] = [('extra', f'Leu também este QR; o minicurso do horário é {princ["a"].curto}')]

    saida = {}
    for p in ps:
        cod = {c for c, _, _ in p['sinais']}
        forte = p['ficou'] or p['post']
        n_turno = len(por_turno.get((p['a'].data, p['a'].inicio), [])) if p['mini'] else 0
        if p.get('extra') or cod & {'noite', 'perdeu'}:
            classe = 'nao-conta'
        elif 'fora-do-horario' in cod and not forte and p['mini']:
            classe = 'nao-conta'
        elif 'rajada' in cod and not forte and id(p) not in venceu and n_turno >= 3 and not p.get('extras'):
            classe = 'nao-conta'
        elif id(p) in venceu:
            classe = 'confirmado' if forte else 'provavel'
        elif cod & {'rajada', 'saidas-juntas', 'empate', 'fora-do-horario', 'sem-internet'}:
            classe = 'revisar'
        else:
            classe = 'confirmado' if forte else 'provavel'
        motivo = (f'Extra: o minicurso do horário é {p["extra"]}' if p.get('extra') else '; '.join(x for _, _, x in p['sinais']) or '; '.join(x for _, x in p['bons'])
                  or ('Ficou até o fim' if p['ficou'] else 'Publicou foto na atividade' if p['post'] else 'Só a entrada'))
        saida[p['a'].id] = {'classe': classe, 'motivo': motivo, 'ficou': p['ficou'], 'duplo': p['duplo'],
                            'extra': p.get('extra'), 'extras': p.get('extras', 0),
                            'sinais': [{'tipo': c, 'pontos': w, 'texto': x} for c, w, x in p['sinais']],
                            'bons': [{'tipo': c, 'texto': x} for c, x in p['bons']]}
    return saida, min(100, sum(w for p in ps for _, w, _ in p['sinais']))


def contagem(classes: list[str]) -> dict:
    c = Counter(classes)
    return {k: c.get(k, 0) for k in CLASSES}
