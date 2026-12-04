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


def test_aluno_nao_tem_turmas_e_falha_do_suap_nao_atrapalha():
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
