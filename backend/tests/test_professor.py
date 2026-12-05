"""Painel do professor: diários do SUAP (resposta falsa, no formato real), alertas de horário e vereditos (nomes fictícios)."""
import asyncio
import json
from datetime import datetime

import httpx
from conftest import entrar

BASE = 'https://suap.teste'
DIARIO = {'id': 501, 'componente_curricular': 'TEC.0164 - Programação Orientada a Objetos (Curso 405) - Graduação [60 h/80 Aulas]',
          'horarios': [{'dia': 'Segunda', 'horario': '13:00 - 13:45'}, {'dia': 'Segunda', 'horario': '15:35 - 16:20'}],
          'participantes': [{'nome': 'ANA CLARA DE SOUZA LIMA', 'nome_social': None, 'matricula': '20250100', 'foto': '/media/a.jpg'}]}
SEM_ALUNOS = {'id': 502, 'componente_curricular': 'TEC.0200 - Banco de Dados (Curso 405) - Graduação', 'horarios': [],
              'participantes': None}


def _suap(pedidos):
    def responder(req: httpx.Request):
        pedidos.append(req.url.path)
        assert req.headers['authorization'] == 'Bearer tk'
        if req.url.path == '/api/ensino/meus-diarios/' and not req.url.query:
            return httpx.Response(200, json={'results': [DIARIO], 'next': f'{BASE}/api/ensino/meus-diarios/?page=2'})
        if req.url.path == '/api/ensino/meus-diarios/':
            return httpx.Response(200, json={'results': [SEM_ALUNOS], 'next': None})
        if req.url.path == '/api/ensino/diarios/502/alunos/':
            return httpx.Response(200, json=[{'nome': 'Bruno Alves', 'matricula': '20250101', 'email': 'b@teste'}])
        return httpx.Response(404)
    return httpx.MockTransport(responder)


def test_le_os_diarios_com_paginacao_e_alunos_a_parte():
    from app.professor import ler_turmas
    pedidos = []

    async def ler():
        async with httpx.AsyncClient(transport=_suap(pedidos)) as h:
            return await ler_turmas(h, BASE, 'tk')
    poo, bd = asyncio.run(ler())
    assert (poo['sigla'], poo['nome'], poo['curso'], poo['nivel']) == ('POO', 'Programação Orientada a Objetos', '405', 'Graduação')
    assert poo['horarios'] == ['Segunda 13:00 às 16:20']
    assert poo['alunos'] == [{'matricula': '20250100', 'nome': 'ANA CLARA DE SOUZA LIMA', 'foto': f'{BASE}/media/a.jpg'}]
    assert bd['alunos'][0]['matricula'] == '20250101' and bd['sigla'] == 'BD'
    assert '/api/ensino/diarios/502/alunos/' in pedidos


def test_aluno_nao_tem_turmas_e_falha_do_suap_nao_atrapalha(app_cliente):
    from app.professor import atualizar_no_login
    pedidos = []

    async def rodar(eu, transporte):
        async with httpx.AsyncClient(transport=transporte) as h:
            await atualizar_no_login(h, BASE, 'tk', eu, 999)
    asyncio.run(rodar({'tipo_usuario': 'Aluno'}, _suap(pedidos)))
    assert pedidos == []  # conta de aluno: o SUAP nem é consultado
    asyncio.run(rodar({'tipo_usuario': 'Servidor (Docente)'}, httpx.MockTransport(lambda r: httpx.Response(500))))


def _presenca(matricula, atividade, em, saida=None, via='qr'):
    from app.db import SessionLocal
    from app.modelos import Pessoa, Presenca
    from sqlalchemy import select
    with SessionLocal() as db:
        p = db.scalar(select(Pessoa).where(Pessoa.matricula == matricula))
        db.add(Presenca(pessoa_id=p.id, atividade_id=atividade, em=em, saida_em=saida, via=via))
        db.commit()


def test_painel_do_professor(app_cliente, tmp_path):
    entrar(app_cliente, 'Ana Lima', matricula='20250100')
    entrar(app_cliente, 'Bruno Alves', matricula='20250101')
    entrar(app_cliente, 'Carla Dias', matricula='20250102')
    # Ana: inscrita no Game Maker, entrou no horário e saiu no fim
    _presenca('20250100', 'game-maker', datetime(2025, 11, 27, 8, 5), datetime(2025, 11, 27, 11, 58))
    _presenca('20250100', 'saude-mental', datetime(2025, 11, 28, 7, 35))
    # Bruno: leu entrada e saída seguidas, e o QR de outro minicurso do mesmo horário logo depois; sem inscrição no OpenCV
    _presenca('20250101', 'game-maker', datetime(2025, 11, 27, 9, 0), datetime(2025, 11, 27, 9, 2))
    _presenca('20250101', 'opencv', datetime(2025, 11, 27, 9, 3))
    # Carla: leu o QR depois do fim
    _presenca('20250102', 'react-native', datetime(2025, 11, 26, 19, 10))
    from app.importar import inscritos_por_nome
    arquivo = tmp_path / 'listas.json'
    arquivo.write_text(json.dumps({'game-maker': ['ANA CLARA DE SOUZA LIMA', 'Bruno Alves'],
                                   'react-native': ['Carla Dias'], 'fastapi': ['Bruno Alves']}))
    inscritos_por_nome(str(arquivo))

    assert app_cliente.get('/api/professor/painel').status_code == 403  # Carla, sem turmas
    app_cliente.post('/api/auth/dev', json={'nome': 'Prof. Teste', 'matricula': '1234567', 'professor': True})
    assert app_cliente.get('/api/eu').json()['teacher'] is True
    r = app_cliente.get('/api/professor/painel').json()
    assert [t['sigla'] for t in r['turmas']] == ['POO', 'BD']
    alunos = {a['matricula']: a for a in r['alunos']}
    ana, bruno, carla = alunos['20250100'], alunos['20250101'], alunos['20250102']

    assert ana['veredito'] == 'confirmar' and ana['inscricoes'] == ['game-maker']
    gm = next(x for x in ana['presencas'] if x['atividade'] == 'game-maker')
    assert (gm['entrada'], gm['saida'], gm['minutosDoInicio'], gm['inscrito']) == ('08:05', '11:58', 5, True)
    assert {'minicurso', 'palestra', 'dois-dias'} <= set(ana['favos']) and ana['horas'] == 5

    assert bruno['veredito'] == 'sem-inscricao'
    tipos = {x['atividade']: {a['tipo'] for a in x['alertas']} for x in bruno['presencas']}
    assert {'seguidas', 'mesmo-horario'} <= tipos['game-maker']
    assert next(x for x in bruno['presencas'] if x['atividade'] == 'opencv')['veredito'] == 'sem-inscricao'
    assert bruno['faltas'] == ['fastapi']  # inscrito, sem presença

    assert carla['presencas'][0]['veredito'] == 'revisar'
    assert carla['presencas'][0]['alertas'][0]['tipo'] == 'depois-do-fim'
    fora = alunos['teste-sem-app']
    assert (fora['usouApp'], fora['veredito'], fora['presencas']) == (False, 'sem-presenca', [])
    assert r['atividades']['game-maker']['comInscricao'] is True


def test_organizacao_ve_todos_por_curso(app_cliente):
    entrar(app_cliente, 'Ana Lima', matricula='20250100')
    _presenca('20250100', 'saude-mental', datetime(2025, 11, 28, 7, 35))
    entrar(app_cliente, 'Org', org=True, matricula='20250999')
    r = app_cliente.get('/api/professor/painel').json()
    assert r['professor']['org'] is True
    assert any('20250100' in t['alunos'] for t in r['turmas'])


def test_guarda_o_formato_das_respostas_sem_dados_pessoais(app_cliente):
    from app.db import SessionLocal
    from app.modelos import Pessoa, SuapFormato, TurmasProfessor
    from app.professor import atualizar_no_login
    from sqlalchemy import select
    entrar(app_cliente, 'Prof. Formato', matricula='1888001')
    with SessionLocal() as db:
        pid = db.scalar(select(Pessoa.id).where(Pessoa.matricula == '1888001'))
    eu = {'tipo_usuario': 'Servidor (Docente)', 'nome_usual': 'Prof. Formato', 'email': 'prof@teste', 'matricula': '1888001'}

    async def rodar():
        async with httpx.AsyncClient(transport=_suap([])) as h:
            await atualizar_no_login(h, BASE, 'tk', eu, pid)
    asyncio.run(rodar())
    with SessionLocal() as db:
        f = {r.endpoint: r for r in db.scalars(select(SuapFormato))}
        assert db.get(TurmasProfessor, pid) is not None
    assert set(f) == {'/api/rh/eu/', '/api/ensino/meus-diarios/', '/api/ensino/diarios/{n}/alunos/'}
    diarios = f['/api/ensino/meus-diarios/']
    assert diarios.status == {'200': 2} and diarios.vezes == 2
    item = diarios.formato['results']['[lista]']
    assert item['participantes']['[lista]']['nome'] == 'str' and item['participantes']['(ou)'] == 'null'
    assert item['horarios']['[lista]'] == {'dia': 'str', 'horario': 'str'}
    assert 'Programação Orientada a Objetos' in diarios.exemplos['componente_curricular'][0]
    tudo = json.dumps([[r.formato, r.exemplos] for r in f.values()], ensure_ascii=False)
    for pessoal in ('ANA CLARA', 'Bruno', '20250100', 'prof@teste', '1888001', 'Prof. Formato', '/media/a.jpg'):
        assert pessoal not in tudo


def test_planilha_do_professor(app_cliente):
    import io
    import zipfile
    from openpyxl import load_workbook
    entrar(app_cliente, 'Ana Lima', matricula='20250100')
    _presenca('20250100', 'game-maker', datetime(2025, 11, 27, 9, 0), datetime(2025, 11, 27, 9, 2))
    app_cliente.post('/api/auth/dev', json={'nome': 'Prof. Teste', 'matricula': '1234567', 'professor': True})

    r = app_cliente.get('/api/professor/planilha')
    assert r.status_code == 200 and 'todas-as-turmas' in r.headers['content-disposition']
    wb = load_workbook(io.BytesIO(r.content))
    assert wb.sheetnames == ['Resumo', 'POO', 'BD', 'Presenças']
    linhas = [[c.value for c in row] for row in wb['Presenças'].iter_rows(min_row=5)]
    ana = next(x for x in linhas if x[2] == '20250100')
    assert 'Game Maker' in ana[3] and (ana[7], ana[8]) == ('09:00', '09:02') and ana[12] == 'Não inscrito no SUAP'

    so = app_cliente.get('/api/professor/planilha', params={'turma': 'teste-2'})
    assert load_workbook(io.BytesIO(so.content)).sheetnames == ['Resumo', 'BD', 'Presenças']
    z = zipfile.ZipFile(io.BytesIO(app_cliente.get('/api/professor/planilha', params={'separadas': True}).content))
    assert sorted(z.namelist()) == ['bd-banco-de-dados.xlsx', 'poo-programacao-orientada-a-objetos.xlsx']
    assert app_cliente.get('/api/professor/planilha', params={'turma': 'nao-existe'}).status_code == 404
