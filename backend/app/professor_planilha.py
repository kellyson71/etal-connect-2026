"""Planilhas do painel do professor (.xlsx), com os mesmos dados de /api/professor/painel.

- Todas as turmas: aba "Resumo" (contagens por turma e legenda), uma aba por turma (um aluno por linha) e a aba
  "Presenças" (uma linha por presença ou falta, para conferir e confirmar no SUAP).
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

from .seguranca import agora

AZUL = '1B2D5C'
SITUACOES = {  # rótulo, fundo, texto (as cores do painel)
    'confirmar': ('Pode confirmar', 'E7F4E2', '2B7A1F'),
    'revisar': ('Revisar horários', 'FFF1D6', '8F5300'),
    'sem-inscricao': ('Não inscrito no SUAP', 'FDE8E3', 'B0321D'),
    'faltou': ('Inscrito, faltou', 'E8EEFB', '3559A8'),
    'sem-presenca': ('Sem atividades', 'EEF1F6', '6B7690'),
    'sem-app': ('Não usou o app', 'EEF1F6', '6B7690'),
}
EXPLICA = {
    'confirmar': 'Foi à atividade em que se inscreveu, nos horários certos',
    'revisar': 'Leu o QR fora do horário, duas vezes seguidas ou em atividades ao mesmo tempo',
    'sem-inscricao': 'Registrou presença num minicurso sem estar inscrito no SUAP',
    'faltou': 'Estava inscrito no SUAP e não leu o QR da sala',
    'sem-presenca': 'Entrou no app e não registrou presença',
    'sem-app': 'Não entrou no ETAL Connect com esta matrícula',
}
COLMEIA = ['cred', 'minicurso', ('agentes-de-ia', 'tres-atividades'), 'palestra', 'dois-dias', 'rate', 'publicou']
SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
FINO = Side(style='thin', color='E2E7F0')
BORDA = Border(bottom=FINO)


def situacao(a: dict) -> str:
    return a['veredito'] if a['usouApp'] or a['faltas'] else 'sem-app'


def n_favos(a: dict) -> int:
    got = set(a['favos'])
    return sum(1 for f in COLMEIA if (got & set(f) if isinstance(f, tuple) else f in got))


def _dia(iso: str) -> str:
    d = date.fromisoformat(iso)
    return f'{SEMANA[d.weekday()]}, {d.day:02d}/{d.month:02d}'


def _nome_aba(nome: str, usados: set) -> str:
    base = re.sub(r'[\[\]:*?/\\]', ' ', nome).strip()[:28] or 'Turma'
    aba, n = base, 2
    while aba.lower() in usados:
        aba, n = f'{base[:25]} {n}', n + 1
    usados.add(aba.lower())
    return aba


def _cabecalho(ws: Worksheet, titulo: str, sub: str, colunas: list[tuple[str, int]], linha: int = 4) -> int:
    ws.sheet_view.showGridLines = False
    ws['A1'] = titulo
    ws['A1'].font = Font(bold=True, size=15, color=AZUL)
    ws['A2'] = sub
    ws['A2'].font = Font(size=10, color='66738F')
    for i, (nome, largura) in enumerate(colunas, 1):
        c = ws.cell(linha, i, nome)
        c.font = Font(bold=True, color='FFFFFF')
        c.fill = PatternFill('solid', fgColor=AZUL)
        c.alignment = Alignment(vertical='center', wrap_text=True)
        ws.column_dimensions[get_column_letter(i)].width = largura
    ws.row_dimensions[linha].height = 30
    ws.freeze_panes = ws.cell(linha + 1, 2)
    ws.print_title_rows = f'{linha}:{linha}'
    ws.page_setup.orientation = 'landscape'
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = 1, 0
    return linha + 1


def _linha(ws: Worksheet, r: int, valores: list, sit: str | None = None, col_sit: int | None = None) -> None:
    for i, v in enumerate(valores, 1):
        c = ws.cell(r, i, v)
        c.alignment = Alignment(vertical='top', wrap_text=isinstance(v, str) and len(v) > 30)
        c.border = BORDA
    if sit and col_sit:
        rot, fundo, cor = SITUACOES[sit]
        c = ws.cell(r, col_sit)
        c.fill = PatternFill('solid', fgColor=fundo)
        c.font = Font(bold=True, color=cor)


def _filtro(ws: Worksheet, primeira: int, ultima: int, colunas: int) -> None:
    if ultima >= primeira:
        ws.auto_filter.ref = f'A{primeira - 1}:{get_column_letter(colunas)}{ultima}'


def _aba_turma(ws: Worksheet, t: dict, alunos: list[dict], ativs: dict) -> None:
    cols = [('Aluno', 34), ('Matrícula', 16), ('Curso', 26), ('Situação', 20), ('Atividades', 11),
            ('Presenças (entrada–saída)', 52), ('Alertas', 48), ('Inscrito e faltou', 30), ('Favos da colmeia', 12),
            ('Horas em atividades', 12), ('Credenciamento', 16)]
    sub = ' · '.join(x for x in [t.get('codigo'), t.get('nivel'), *(t.get('horarios') or []), f'{len(alunos)} alunos'] if x)
    r0 = r = _cabecalho(ws, t['nome'], sub, cols)
    for a in alunos:
        sit = situacao(a)
        pres = '\n'.join(f"{ativs.get(p['atividade'], {}).get('curto', p['atividade'])} ({p['entrada']}"
                         f"{'–' + p['saida'] if p['saida'] else ''})" for p in a['presencas'])
        alertas = '\n'.join(f"{al['texto']} ({ativs.get(p['atividade'], {}).get('curto', p['atividade'])})"
                            for p in a['presencas'] for al in p['alertas'] if al['forte'])
        faltas = '\n'.join(ativs.get(x, {}).get('curto', x) for x in a['faltas'])
        cred = a.get('credenciadoEm')
        _linha(ws, r, [a['nome'], a['matricula'], a.get('curso') or '', SITUACOES[sit][0], len(a['presencas']), pres,
                       alertas, faltas, f'{n_favos(a)}/7' if a['usouApp'] else '', a['horas'] if a['usouApp'] else '',
                       f'{_dia(cred[:10])}, {cred[11:16]}' if cred else ''], sit, 4)
        r += 1
    _filtro(ws, r0, r - 1, len(cols))


def _aba_presencas(ws: Worksheet, grupos: list[tuple[dict, list[dict]]], ativs: dict) -> None:
    cols = [('Turma', 12), ('Aluno', 32), ('Matrícula', 16), ('Atividade', 40), ('Tipo', 14), ('Dia', 11),
            ('Horário', 13), ('Entrada', 9), ('Saída', 9), ('Min. do início', 10), ('Min. até a saída', 10),
            ('Inscrição no SUAP', 18), ('Situação', 20), ('Alertas', 50)]
    r0 = r = _cabecalho(ws, 'Presenças', 'Uma linha por atividade de cada aluno. Use os filtros do cabeçalho para '
                        'separar por atividade ou situação.', cols)
    for t, alunos in grupos:
        for a in alunos:
            itens = [(p['atividade'], p) for p in a['presencas']] + [(x, None) for x in a['faltas']]
            for aid, p in sorted(itens, key=lambda x: (ativs.get(x[0], {}).get('data', ''), ativs.get(x[0], {}).get('inicio', ''))):
                x = ativs.get(aid, {'titulo': aid, 'tipo': '', 'data': '', 'inicio': '', 'fim': ''})
                sit = p['veredito'] if p else 'faltou'
                insc = 'Inscrito' if (p is None or p['inscrito']) else ('Não inscrito' if x.get('comInscricao') else 'Sem inscrição prévia')
                alertas = '\n'.join(al['texto'] for al in p['alertas']) if p else 'Não leu o QR da sala'
                _linha(ws, r, [t.get('sigla') or '', a['nome'], a['matricula'], x['titulo'], x['tipo'],
                               _dia(x['data']) if x['data'] else '', f"{x['inicio']}–{x['fim']}",
                               p['entrada'] if p else '', (p['saida'] or '') if p else '',
                               p['minutosDoInicio'] if p else '', p['duracao'] if p and p['saida'] else '',
                               insc, SITUACOES[sit][0], alertas], sit, 13)
                r += 1
    _filtro(ws, r0, r - 1, len(cols))


def _aba_resumo(ws: Worksheet, professor: str, grupos: list[tuple[dict, list[dict]]]) -> None:
    ordem = ['confirmar', 'revisar', 'sem-inscricao', 'faltou', 'sem-presenca', 'sem-app']
    cols = [('Turma', 40), ('Código', 14), ('Alunos', 9)] + [(SITUACOES[s][0], 14) for s in ordem]
    quando = agora().strftime('%d/%m/%Y %H:%M')
    r = _cabecalho(ws, 'Painel do professor · VIII ETAL', f'{professor} · gerada em {quando} · ETAL Connect', cols)
    for t, alunos in grupos:
        conta = [sum(1 for a in alunos if situacao(a) == s) for s in ordem]
        _linha(ws, r, [t['nome'], t.get('codigo') or '', len(alunos), *conta])
        for i, s in enumerate(ordem):
            if conta[i]:
                _, fundo, cor = SITUACOES[s]
                c = ws.cell(r, 4 + i)
                c.fill, c.font = PatternFill('solid', fgColor=fundo), Font(bold=True, color=cor)
        r += 1
    r += 2
    ws.cell(r, 1, 'O que cada situação quer dizer').font = Font(bold=True, color=AZUL)
    for s in ordem:
        r += 1
        rot, fundo, cor = SITUACOES[s]
        c = ws.cell(r, 1, rot)
        c.fill, c.font = PatternFill('solid', fgColor=fundo), Font(bold=True, color=cor)
        ws.cell(r, 2, EXPLICA[s]).font = Font(color='3D4B6B')
    r += 2
    ws.cell(r, 1, 'A inscrição vem das listas de inscritos do SUAP. A confirmação de presença continua sendo feita no '
            'SUAP.').font = Font(italic=True, size=9, color='66738F')


def planilha(professor: str, turmas: list[dict], dados: dict) -> bytes:
    """turmas: as do painel (com 'alunos' como lista de matrículas); dados: a saída de professor.painel()."""
    por_mat = {a['matricula']: a for a in dados['alunos']}
    ativs = dados['atividades']
    grupos = [(t, sorted((por_mat[m] for m in t['alunos'] if m in por_mat), key=lambda a: a['nome'].lower()))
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


def arquivo(nome: str) -> str:
    sem_acento = unicodedata.normalize('NFD', nome.lower()).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', sem_acento).strip('-') or 'turma'


def zip_por_turma(professor: str, turmas: list[dict], dados: dict) -> bytes:
    saida = io.BytesIO()
    usados: set = set()
    with zipfile.ZipFile(saida, 'w', zipfile.ZIP_DEFLATED) as z:
        for t in turmas:
            nome = arquivo(f"{t.get('sigla') or ''} {t['nome']}")
            while nome in usados:
                nome += '-2'
            usados.add(nome)
            z.writestr(f'{nome}.xlsx', planilha(professor, [t], dados))
    return saida.getvalue()
