"""Importa a programação (JSON no formato do app) e inscritos exportados do SUAP (CSV).

  python -m app.importar programacao seed/programacao.json
  python -m app.importar inscritos inscritos.csv        # colunas: nome; matricula; email; atividades (separador ; ou ,)
  python -m app.importar inscricoes capture-the-flag respostas.csv   # respostas de um formulário de fora (Google Forms)
  python -m app.importar inscritos-por-nome listas.json   # listas de inscritos do SUAP por atividade, casadas por nome

Na coluna opcional `atividades` vão os IDs dos minicursos em que a pessoa se inscreveu no SUAP, separados por espaço ou
`|` (ex.: `react-native|game-maker`). Minicurso tem vaga limitada e a inscrição é no SUAP: no app ele não se salva, e é
esta lista que diz quem está inscrito (e quantas vagas já foram preenchidas).
"""
import csv
import json
import re
import sys
import unicodedata
from datetime import date
from pathlib import Path

from sqlalchemy import delete, func, select

from .db import SessionLocal, migrar
from .evento_atual import PADRAO, evento_id
from .modelos import Agenda, Atividade, InscritoSuap, Participacao, Pessoa

CAMPOS = {'id', 'type', 'title', 'short', 'description', 'speaker', 'role', 'date', 'day', 'time', 'end', 'floor', 'zone', 'room', 'seats', 'taken'}


def programacao(arquivo: str) -> int:
    dados = json.loads(Path(arquivo).read_text())
    n = 0
    with SessionLocal() as db:
        for s in dados['sessions']:
            a = db.get(Atividade, s['id'])
            if not a and evento_id() != PADRAO:
                from .rotas.org import id_atividade
                a = db.scalar(select(Atividade).where(Atividade.titulo == s['title'], Atividade.data == date.fromisoformat(s['date'])))
                if not a:
                    a = Atividade(id=id_atividade(s['id']))
            if not a:
                a = Atividade(id=s['id'])
            a.tipo, a.titulo, a.curto = s['type'], s['title'], s.get('short') or s['title'][:120]
            a.descricao, a.palestrante, a.papel_palestrante = s.get('description'), s.get('speaker'), s.get('role')
            a.data, a.inicio, a.fim = date.fromisoformat(s['date']), s['time'], s['end']
            a.andar, a.zona, a.sala, a.vagas = s.get('floor'), s.get('zone'), s.get('room'), s.get('seats')
            anexos = [m for m in ((a.extra or {}).get('materials') or []) if m.get('file')]  # arquivos enviados pelo painel ficam
            a.extra = {k: v for k, v in s.items() if k not in CAMPOS}
            if anexos:
                a.extra = {**a.extra, 'materials': [*(a.extra.get('materials') or []), *[m for m in anexos if m not in (a.extra.get('materials') or [])]]}
            db.add(a)
            n += 1
        db.commit()
    return n



def programacao_inicial(arquivo: str) -> int:
    """Carrega a programação só num banco sem atividades (a primeira subida do servidor); depois disso, quem manda é
    o painel ou um `importar programacao` à mão, e nada do que a organização mudou é sobrescrito."""
    with SessionLocal() as db:
        if db.scalar(select(func.count()).select_from(Atividade)):
            return 0
    return programacao(arquivo)

def inscritos(arquivo: str) -> tuple[int, int]:
    """Devolve (pessoas novas, inscrições novas em minicursos)."""
    texto = Path(arquivo).read_text(encoding='utf-8-sig')
    leitor = csv.DictReader(texto.splitlines(), delimiter=';' if texto.count(';') > texto.count(',') else ',')
    n = ins = 0
    with SessionLocal() as db:
        for linha in leitor:
            l = {k.strip().lower(): (v or '').strip() for k, v in linha.items() if k}
            matricula, email, nome = l.get('matricula') or None, (l.get('email') or '').lower() or None, l.get('nome') or ''
            if not (matricula or email) or not nome:
                continue
            p = (matricula and db.scalar(select(Pessoa).where(Pessoa.matricula == matricula))) or \
                (email and db.scalar(select(Pessoa).where(Pessoa.email == email)))
            if not p:
                p = Pessoa(tipo='suap' if matricula else 'visitante', matricula=matricula, email=email, nome=nome)
                db.add(p)
                db.flush()
                n += 1
            p.participacao(True)
            for aid in l.get('atividades', '').replace('|', ' ').replace(',', ' ').split():
                if db.get(Atividade, aid) and not db.scalar(select(Agenda).where(Agenda.pessoa_id == p.id, Agenda.atividade_id == aid)):
                    db.add(Agenda(pessoa_id=p.id, atividade_id=aid))
                    ins += 1
        db.commit()
    return n, ins


def _coluna(cab: dict, *pedacos: str) -> str:
    """Valor da primeira coluna cujo título (sem acento, minúsculo) contém um dos pedaços."""
    for k, v in cab.items():
        t = unicodedata.normalize('NFD', k).encode('ascii', 'ignore').decode().lower()
        if any(p in t for p in pedacos):
            return v
    return ''


def inscricoes(atividade_id: str, arquivo: str | None = None, texto: str | None = None) -> tuple[int, int]:
    """Traz para o app quem se inscreveu num formulário de fora (as respostas do Google Forms baixadas em CSV): cria a
    inscrição na competição e põe a atividade na agenda. Quem ainda não entrou no app ganha o cadastro pela matrícula
    e acha a inscrição no primeiro login. Quem já tem inscrição no grupo fica como está. Devolve (pessoas novas,
    inscrições novas)."""
    from .modelos import Inscricao
    from .rotas.inscricoes import grupo_de, ocupadas
    from .formularios import travar
    from .seguranca import agora as hora_local

    pelo_painel = texto is not None
    texto = texto if texto is not None else Path(arquivo).read_text(encoding='utf-8-sig')
    texto = texto.lstrip('\ufeff')
    leitor = csv.DictReader(texto.splitlines(), delimiter=';' if texto.count(';') > texto.count(',') else ',')
    n = ins = 0
    with SessionLocal() as db:
        travar(db)
        a = db.get(Atividade, atividade_id)
        if not a:
            raise ValueError(f'atividade não encontrada: {atividade_id}')
        grupo, c = grupo_de(a), (a.extra or {}).get('inscricao') or {}
        agora = hora_local()
        for linha in leitor:
            cab = {(k or '').strip(): (v or '').strip() for k, v in linha.items() if k}
            nome = ' '.join(_coluna(cab, 'nome').split())
            matricula = re.sub(r'\s', '', _coluna(cab, 'matricula'))
            if not nome or not matricula:
                continue
            p = db.scalar(select(Pessoa).where(Pessoa.matricula == matricula))
            if pelo_painel and p and not p.participacao():
                # Uma planilha não autoriza consultar a conta de quem só entrou em outro evento.
                continue
            if not p:
                p = Pessoa(tipo='suap', matricula=matricula, nome=nome, nome_completo=nome)
                db.add(p)
                db.flush()
                n += 1
            p.participacao(True)
            if db.scalar(select(Inscricao).where(Inscricao.pessoa_id == p.id, Inscricao.grupo == grupo)):
                continue
            if c.get('vagas') and ocupadas(db, a.id) >= c['vagas']:
                raise ValueError('As vagas da atividade se esgotaram. Nenhuma linha foi importada.')
            dados = {'origem': 'formulario'}
            for campo, pedacos in (('curso', ('curso',)), ('turno', ('turno',)), ('contato', ('contato', 'whatsapp', 'telefone', 'e-mail', 'email'))):
                v = _coluna(cab, *pedacos)
                if v and campo in (c.get('campos') or []):
                    dados[campo] = v
            db.add(Inscricao(pessoa_id=p.id, atividade_id=a.id, grupo=grupo, dados=dados, criada_em=agora, atualizada_em=agora))
            if not db.scalar(select(Agenda).where(Agenda.pessoa_id == p.id, Agenda.atividade_id == a.id)):
                db.add(Agenda(pessoa_id=p.id, atividade_id=a.id))
            ins += 1
        db.commit()
    return n, ins


def inscritos_por_nome(arquivo: str) -> tuple[int, int]:
    """Listas de inscritos baixadas do SUAP depois do fim das inscrições, em JSON: {"id-da-atividade": ["Nome", ...]}.
    A lista de cada atividade do arquivo substitui a guardada (inscritos_suap, usada pelo painel do professor). Cada
    nome é comparado com quem já entrou no app (como em app/suap_inscricoes.py) e a atividade vai para a agenda dessa
    pessoa; ninguém é criado. Devolve (inscrições achadas, inscrições novas na agenda)."""
    from .suap_inscricoes import AtividadeSuap, esta_na_lista, partes
    listas = json.loads(Path(arquivo).read_text(encoding='utf-8'))
    achadas = novas = 0
    with SessionLocal() as db:
        pessoas = db.scalars(select(Pessoa).join(Participacao)).all()
        for aid, nomes in listas.items():
            if not db.get(Atividade, aid):
                print(f'atividade desconhecida: {aid}')
                continue
            db.execute(delete(InscritoSuap).where(InscritoSuap.atividade_id == aid))
            db.add_all(InscritoSuap(atividade_id=aid, nome=n.strip()[:200]) for n in nomes if n.strip())
            lista = AtividadeSuap('', aid, None, len(nomes), {partes(n) for n in nomes})
            for p in pessoas:
                if not esta_na_lista([p.nome_completo, p.nome], lista):
                    continue
                achadas += 1
                if not db.scalar(select(Agenda).where(Agenda.pessoa_id == p.id, Agenda.atividade_id == aid)):
                    db.add(Agenda(pessoa_id=p.id, atividade_id=aid))
                    novas += 1
        db.commit()
    return achadas, novas


def ministrantes(arquivo: str) -> int:
    """Quem ministrou cada atividade, por matrícula, em JSON: {"id-da-atividade": ["matrícula", ...]}. Substitui o que
    estava guardado para as atividades do arquivo (lista vazia apaga). Aparece como "Ministrou" no painel do professor."""
    from .modelos import Configuracao
    from .professor import MINISTRANTES
    listas = json.loads(Path(arquivo).read_text(encoding='utf-8'))
    n = 0
    with SessionLocal() as db:
        for aid, matriculas in listas.items():
            if not db.get(Atividade, aid):
                raise SystemExit(f'atividade desconhecida: {aid}')
            valor = ','.join(str(m).strip() for m in matriculas if str(m).strip())
            c = db.get(Configuracao, MINISTRANTES + aid)
            if not valor:
                if c:
                    db.delete(c)
                continue
            if c:
                c.valor = valor
            else:
                db.add(Configuracao(chave=MINISTRANTES + aid, valor=valor))
            n += len(valor.split(','))
        db.commit()
    return n


def exemplo_plataforma():
    """Prepara duas edições fictícias para testar o painel localmente."""
    from datetime import timedelta
    from .evento_atual import no_evento
    from .modelos import Evento, Inscricao
    from .seguranca import agora
    from .rotas.org import id_atividade

    from .config import config
    if not config().login_dev or config().senha_homologacao:
        raise SystemExit('Use exemplo-plataforma só em desenvolvimento, com ETAL_LOGIN_DEV=1.')
    migrar()
    hoje = agora()
    with SessionLocal() as db:
        dona = db.scalar(select(Pessoa).where(Pessoa.matricula == '20260001'))
        if not dona:
            dona = Pessoa(tipo='dev', nome='Pessoa de Teste', matricula='20260001')
            db.add(dona)
            db.flush()
        for slug, nome, dias in [('semana-aberta', 'Semana de Ciência Aberta', 28),
                                 ('mostra-cultural', 'Mostra Cultural', 70)]:
            if db.scalar(select(Evento.id).where(Evento.slug == slug)):
                continue
            inicio = hoje.date() + timedelta(days=dias)
            e = Evento(nome=nome, slug=slug, sigla='SCA' if dias == 28 else 'Mostra', criado_por=dona.id,
                       inicio=inicio, fim=inicio + timedelta(days=1), local='Auditório central', cidade='Fortaleza')
            db.add(e)
            db.flush()
            with no_evento(e):
                db.add(Participacao(pessoa_id=dona.id, papel='dono'))
                db.flush()
                if dias != 28:
                    continue
                e.situacao = 'publicado'
                e.inscricao = {'modo': 'app', 'vagas': 80, 'espera': True, 'perguntas': [
                    {'id': 'area', 'rotulo': 'Área de interesse', 'tipo': 'escolha', 'obrigatoria': True,
                     'opcoes': ['Pesquisa', 'Extensão']}]}
                atividades = []
                for i, titulo in enumerate(('Ciência cidadã', 'Dados abertos', 'Clima e cidades',
                                             'Robótica livre', 'Arte digital', 'Feira de projetos')):
                    hora = 9 + 2 * (i % 3)
                    a = Atividade(id=id_atividade(titulo), titulo=titulo, curto=titulo, tipo='Oficina',
                                  data=inicio + timedelta(days=i // 3), inicio=f'{hora:02}:00', fim=f'{hora+1:02}:00',
                                  sala='Sala 1', extra={'inscricao': {'aberta': True, 'vagas': 20}})
                    db.add(a)
                    atividades.append(a)
                db.flush()
                for i in range(40):
                    p = Pessoa(tipo='dev', nome=f'Participante {i+1:02}', matricula=f'exemplo-{e.id}-{i}')
                    db.add(p)
                    db.flush()
                    parte = p.participacao(True)
                    parte.situacao, parte.inscrito_em = 'confirmada', hoje - timedelta(minutes=40-i)
                    parte.respostas = {'area': 'Pesquisa' if i % 2 else 'Extensão'}
                    a = atividades[i % 6]
                    db.add(Agenda(pessoa_id=p.id, atividade_id=a.id))
                    db.add(Inscricao(pessoa_id=p.id, atividade_id=a.id, grupo=a.id, criada_em=hoje, atualizada_em=hoje))
                db.flush()
        db.commit()


if __name__ == '__main__':
    acao = sys.argv[1]
    if acao == 'exemplo-plataforma':
        exemplo_plataforma()
        print('Exemplos preparados para a matrícula 20260001.')
        raise SystemExit(0)
    migrar()
    arg = sys.argv[2]
    if acao == 'programacao':
        print(f'{programacao(arg)} atividades importadas')
    elif acao == 'inscritos':
        pessoas, inscricoes = inscritos(arg)
        print(f'{pessoas} pessoas novas, {inscricoes} inscrições novas em minicursos')
    elif acao == 'inscricoes':
        # python -m app.importar inscricoes capture-the-flag respostas.csv
        pessoas, novas = inscricoes(arg, sys.argv[3])
        print(f'{pessoas} pessoas novas, {novas} inscrições trazidas para o app')
    elif acao == 'inscritos-por-nome':
        # python -m app.importar inscritos-por-nome listas.json
        achadas, novas = inscritos_por_nome(arg)
        print(f'{achadas} inscrições de quem está no app, {novas} novas na agenda')
    elif acao == 'ministrantes':
        # python -m app.importar ministrantes ministrantes.json
        print(f'{ministrantes(arg)} ministrantes guardados')
    else:
        raise SystemExit('ação desconhecida: programacao | inscritos | inscricoes | inscritos-por-nome | ministrantes')
