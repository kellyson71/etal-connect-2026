"""Planilhas do painel do professor (.xlsx), com os mesmos dados de /api/professor/painel.

Feitas para o professor usar sem conferir nada: uma linha por aluno dizendo se foi ao ETAL, quantas horas e em quais
atividades. Conta tudo o que o app registrou (credenciamento e QRs das atividades); os horários das leituras ficam numa
aba à parte, só para quem quiser ver.

- Todas as turmas: aba "Resumo" (quantos foram, por turma), uma aba por turma e a aba "Presenças" (uma linha por
  atividade de cada aluno, com os horários das leituras).
- Uma turma: as mesmas abas, só com ela.
- Uma planilha por turma: um .zip com um arquivo de cada turma.
"""
import io
import re
import unicodedata
import zipfile
from datetime import date

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.worksheet import Worksheet

from . import marca
from .seguranca import agora

AZUL = '1B2D5C'
CINZA = '6B7690'
SIM = ('E7F4E2', '2B7A1F')
NAO = ('F1F3F7', '8A93A8')
SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
FINO = Side(style='thin', color='E2E7F0')
BORDA = Border(bottom=FINO)
_PARTICULAS = {'de', 'da', 'do', 'das', 'dos', 'e'}


SITUACAO = {'confirmar': 'Vale', 'revisar': 'Revisar', 'nao-conta': 'Não vale'}


def validas(a: dict) -> list[dict]:
    """Presenças que valem: decididas pelo professor ou, sem decisão, confirmadas ou prováveis no painel."""
    return [p for p in a['presencas'] if p.get('vale', True)]


def foi(a: dict) -> bool:
    """Foi ao ETAL: credenciou na recepção, tem presença que vale em alguma atividade ou ministrou um minicurso."""
    return bool(a.get('credenciadoEm') or validas(a) or a.get('ministrou'))


def nome(n: str) -> str:
    """ "ANA CLARA DE SOUZA" → "Ana Clara de Souza" (nomes que o SUAP manda em maiúsculas)."""
    if n != n.upper() and n != n.lower():
        return n
    return ' '.join(p if i and p in _PARTICULAS else p.capitalize() for i, p in enumerate(n.lower().split()))


def _dia(iso: str) -> str:
    d = date.fromisoformat(iso)
    return f'{SEMANA[d.weekday()]}, {d.day:02d}/{d.month:02d}'


def _dias(a: dict) -> str:
    dias = {p['data'] for p in validas(a)} | ({a['credenciadoEm'][:10]} if a.get('credenciadoEm') else set())
    return ', '.join(SEMANA[date.fromisoformat(d).weekday()] for d in sorted(dias))


def _horas(h: float) -> float | None:
    return round(h, 1) if h else None


def _nome_aba(texto: str, usados: set) -> str:
    base = re.sub(r'[\[\]:*?/\\]', ' ', texto).strip()[:28] or 'Turma'
    aba, n = base, 2
    while aba.lower() in usados:
        aba, n = f'{base[:25]} {n}', n + 1
    usados.add(aba.lower())
    return aba


def _pagina(ws: Worksheet, titulo: str, sub: str, colunas: list[tuple[str, int]], linha: int = 4) -> int:
    ws.sheet_view.showGridLines = False
    ws['A1'] = titulo
    ws['A1'].font = Font(bold=True, size=15, color=AZUL)
    ws['A2'] = sub
    ws['A2'].font = Font(size=11, color=CINZA)
    for i, (rotulo, largura) in enumerate(colunas, 1):
        c = ws.cell(linha, i, rotulo)
        c.font = Font(bold=True, color='FFFFFF')
        c.fill = PatternFill('solid', fgColor=AZUL)
        c.alignment = Alignment(vertical='center')
        ws.column_dimensions[get_column_letter(i)].width = largura
    ws.row_dimensions[linha].height = 24
    ws.freeze_panes = ws.cell(linha + 1, 1)
    ws.print_title_rows = f'{linha}:{linha}'
    ws.page_setup.orientation = 'landscape'
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = 1, 0
    return linha + 1


def _linha(ws: Worksheet, r: int, valores: list) -> None:
    ws.row_dimensions[r].height = 20
    for i, v in enumerate(valores, 1):
        c = ws.cell(r, i, v)
        c.alignment = Alignment(vertical='center')
        c.border = BORDA
        if isinstance(v, float):
            c.number_format = '0.0'


def _sim_nao(ws: Worksheet, r: int, col: int, sim: bool) -> None:
    fundo, cor = SIM if sim else NAO
    c = ws.cell(r, col)
    c.fill, c.font = PatternFill('solid', fgColor=fundo), Font(bold=True, color=cor)
    c.alignment = Alignment(horizontal='center', vertical='center')


def _filtro(ws: Worksheet, primeira: int, ultima: int, colunas: int) -> None:
    if ultima >= primeira:
        ws.auto_filter.ref = f'A{primeira - 1}:{get_column_letter(colunas)}{ultima}'


def _aba_turma(ws: Worksheet, t: dict, alunos: list[dict], ativs: dict) -> None:
    cols = [('Aluno', 34), ('Matrícula', 17), (f'Foi ao {marca.evento()}', 12), ('Dias', 11), ('Horas', 8), ('Atividades', 80)]
    n = sum(1 for a in alunos if foi(a))
    sub = f'{n} de {len(alunos)} alunos foram ao {marca.evento()}' + (f" · {t['codigo']}" if t.get('codigo') else '')
    r0 = r = _pagina(ws, t['nome'], sub, cols)
    for a in alunos:
        sim = foi(a)
        nomes = [f"Ministrou {ativs.get(x, {}).get('curto') or x}" for x in a.get('ministrou', [])]
        nomes += [ativs.get(p['atividade'], {}).get('curto') or p['atividade'] for p in validas(a)]
        atividades = ', '.join(nomes) if nomes else ('Só o credenciamento' if sim else '')
        _linha(ws, r, [nome(a['nome']), a['matricula'], 'Sim' if sim else 'Não', _dias(a) if sim else '',
                       _horas(a['horas']) if sim else None, atividades])
        _sim_nao(ws, r, 3, sim)
        ws.cell(r, 5).alignment = Alignment(horizontal='center', vertical='center')
        ws.cell(r, 6).alignment = Alignment(vertical='center', indent=1)
        r += 1
    for col in (3, 5):
        ws.cell(r0 - 1, col).alignment = Alignment(horizontal='center', vertical='center')
    ws.cell(r0 - 1, 6).alignment = Alignment(vertical='center', indent=1)
    _filtro(ws, r0, r - 1, len(cols))


def _observacao(p: dict) -> str:
    """Só o que pode mudar a decisão do professor: o motivo de uma presença em revisão ou que não conta."""
    texto = '; '.join(al['texto'] for al in p['alertas'] if al['forte'])
    if p.get('decisao'):
        r = (p.get('revisoes') or [{}])[0]
        por = f"por {nome(r['professor'])}" if r.get('professor') else 'pelo professor'
        texto = f"{'Validada' if p['decisao'] == 'validado' else 'Recusada'} {por}" + (f'. {texto}' if texto else '')
    return texto


def _aba_presencas(ws: Worksheet, grupos: list[tuple[dict, list[dict]]], ativs: dict) -> None:
    cols = [('Turma', 9), ('Aluno', 30), ('Matrícula', 17), ('Atividade', 36), ('Dia', 11), ('Horário', 13),
            ('Entrada', 9), ('Saída', 9), ('Situação', 11), ('Observação', 44)]
    r0 = r = _pagina(ws, 'Presenças', 'Uma linha por atividade, com os horários em que o aluno leu o QR da sala.', cols)
    for t, alunos in grupos:
        for a in alunos:
            for p in sorted(a['presencas'], key=lambda p: (p['data'], p['entrada'])):
                x = ativs.get(p['atividade'], {})
                _linha(ws, r, [t.get('sigla') or '', nome(a['nome']), a['matricula'],
                               x.get('curto') or x.get('titulo') or p['atividade'], _dia(p['data']),
                               f"{x.get('inicio', '')}–{x.get('fim', '')}", p['entrada'], p['saida'] or '',
                               SITUACAO.get(p.get('veredito'), 'Vale'), _observacao(p)])
                _sim_nao(ws, r, 9, p.get('vale', True) is True)
                if _observacao(p):
                    ws.cell(r, 10).font = Font(color='8F5300')
                r += 1
    _filtro(ws, r0, r - 1, len(cols))


def _aba_resumo(ws: Worksheet, professor: str, grupos: list[tuple[dict, list[dict]]]) -> None:
    cols = [('Turma', 42), ('Alunos', 9), (f'Foram ao {marca.evento()}', 15), ('Não foram', 12), ('Horas, em média', 16)]
    quando = agora().strftime('%d/%m/%Y %H:%M')
    r = _pagina(ws, f'Alunos no {marca.edicao()}', f'{professor} · gerada em {quando} pelo {marca.app()}', cols)
    for t, alunos in grupos:
        foram = [a for a in alunos if foi(a)]
        media = sum(a['horas'] for a in foram) / len(foram) if foram else 0
        _linha(ws, r, [t['nome'], len(alunos), len(foram), len(alunos) - len(foram), _horas(media)])
        _sim_nao(ws, r, 3, True)
        r += 1
    r += 2
    for texto in (f'Foi ao {marca.evento()}: credenciou na recepção ou tem presença que vale em alguma atividade.',
                  'Vale: confirmada ou provável pelo horário das leituras, ou validada pelo professor no painel.',
                  'Horas: a duração das atividades em que o aluno leu o QR, sem contar duas vezes o mesmo horário.',
                  'Cada turma tem a sua aba. A aba Presenças traz os horários de cada leitura.'):
        ws.cell(r, 1, texto).font = Font(size=10, color=CINZA)
        r += 1


def planilha(professor: str, turmas: list[dict], dados: dict) -> bytes:
    """turmas: as do painel (com 'alunos' como lista de matrículas); dados: a saída de professor.painel()."""
    por_mat = {a['matricula']: a for a in dados['alunos']}
    ativs = dados['atividades']
    grupos = [(t, sorted((por_mat[m] for m in t['alunos'] if m in por_mat), key=lambda a: nome(a['nome']).lower()))
              for t in turmas]
    wb = Workbook()
    _aba_resumo(wb.active, professor, grupos)
    wb.active.title = 'Resumo'
    usados = {'resumo', 'presenças'}
    for t, alunos in grupos:
        _aba_turma(wb.create_sheet(_nome_aba(t.get('sigla') or t['nome'], usados)), t, alunos, ativs)
    _aba_presencas(wb.create_sheet('Presenças'), grupos, ativs)
    saida = io.BytesIO()
    wb.save(saida)
    return saida.getvalue()


def arquivo(texto: str) -> str:
    sem_acento = unicodedata.normalize('NFD', texto.lower()).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', sem_acento).strip('-') or 'turma'


def zip_por_turma(professor: str, turmas: list[dict], dados: dict) -> bytes:
    saida = io.BytesIO()
    usados: set = set()
    with zipfile.ZipFile(saida, 'w', zipfile.ZIP_DEFLATED) as z:
        for t in turmas:
            nome_arq = arquivo(f"{t.get('sigla') or ''} {t['nome']}")
            while nome_arq in usados:
                nome_arq += '-2'
            usados.add(nome_arq)
            z.writestr(f'{nome_arq}.xlsx', planilha(professor, [t], dados))
    return saida.getvalue()
