"""Painel da organização: repasse das presenças ao SUAP (app/suap_sincronia.py)."""
import io
from collections import Counter

import httpx
from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import suap_sincronia as ss
from ..cadastro_evento import pendentes
from ..modelos import CadastroEventoSuap
from ..db import sessao
from ..limite import contar
from ..modelos import Configuracao, Pessoa, SuapEnvio, SuapSituacao
from ..seguranca import organizacao

rota = APIRouter(prefix='/api/org/suap', tags=['organização'], dependencies=[Depends(organizacao)])


def _guardar(db: Session, chave: str, valor: str | None):
    c = db.get(Configuracao, chave)
    if valor is None:
        if c:
            db.delete(c)
    elif c:
        c.valor = valor
    else:
        db.add(Configuracao(chave=chave, valor=valor))
    db.commit()


@rota.get('')
def situacao(db: Session = Depends(sessao)):
    """Sessão salva, rodadas automáticas, o que falta repassar e o resultado da última rodada. Nunca devolve o cookie."""
    pend = ss.pendencias(db)
    # contado aqui: o GROUP BY por substr com parâmetros funciona no SQLite e o Postgres recusa
    enviados = Counter(alvo[:1] for alvo in db.scalars(select(SuapEnvio.alvo)))
    tem = bool(ss.sessao_salva(db))
    login = bool(ss.config().suap_org_usuario and ss.config().suap_org_senha)
    sessao_ = ('ok' if ss.estado['sessao'] == 'ok' else ss.estado['sessao'] or 'salva') if tem else ('login' if login else 'ausente')
    return {'sessao': sessao_, 'loginAuto': login, 'loginEm': ss.estado['login_em'], 'loginErro': ss.estado['login_erro'],
            'loginFalhas': ss.estado['login_falhas'], 'esperaAtual': ss.proxima_espera(),
            'falhasSeguidas': ss.estado['falhas_seguidas'],
            'verificadaEm': ss.estado['verificada_em'], 'auto': ss.auto_ligado(db), 'intervalo': ss.config().suap_intervalo,
            'rodando': ss.estado['rodando'], 'ultima': ss.estado['ultima'], 'resumo': ss.estado['resumo'],
            'erro': ss.estado['erro'], 'problemas': ss.estado['problemas'],
            'pendentes': {'evento': len(pend['evento']), 'minicursos': sum(len(v) for v in pend['minicursos'].values())},
            'enviados': {'evento': enviados.get('e', 0), 'minicursos': enviados.get('m', 0)},
            'foraDoEvento': len(_fora_do_evento(db))}


def _fora_do_evento(db: Session) -> list[Pessoa]:
    """Credenciou no app e a última rodada não achou entre os participantes do evento no SUAP."""
    return list(db.scalars(select(Pessoa).where(Pessoa.id.in_(pendentes())).order_by(Pessoa.nome)))


def _perfil_suap(p: Pessoa) -> str:
    """Perfis aceitos pela importação do SUAP: Aluno, Servidor, Público Externo, Empresário e Bolsista."""
    if p.tipo != 'suap':
        return 'Público Externo'
    return 'Aluno' if len(p.matricula or '') >= 10 else 'Servidor'  # matrícula de aluno tem 14 dígitos; SIAPE, 7


@rota.get('/importacao')
def importacao(db: Session = Depends(sessao)):
    """Planilha para Participantes → Importar, no evento do SUAP: quem credenciou no app e está fora do evento lá.
    Sem cabeçalho, nas colunas que o SUAP pede: CPF, Nome, E-mail, Perfil e Telefone. Usa os dados enviados pelo participante quando disponíveis. Depois da importação, "Enviar agora" confirma a presença."""
    from openpyxl import Workbook
    from openpyxl.styles import Font
    wb = Workbook()
    ws = wb.active
    ws.title = 'Participantes'
    for p in _fora_do_evento(db):
        cadastro = db.get(CadastroEventoSuap, p.id)
        valores = ([cadastro.cpf, cadastro.nome, cadastro.email, cadastro.perfil, cadastro.telefone] if cadastro else
                   ['', p.nome_completo or p.nome, p.email or '', _perfil_suap(p), ''])
        ws.append(valores)
        for celula in ws[ws.max_row]:
            celula.data_type = 's'
    for col, largura in zip('ABCDE', (18, 42, 36, 16, 16)):
        ws.column_dimensions[col].width = largura
    for c in ws['A']:
        c.number_format = '@'  # CPF como texto (zeros à esquerda)
        c.font = Font(bold=True)
    corpo = io.BytesIO()
    wb.save(corpo)
    return Response(corpo.getvalue(), media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    headers={'Content-Disposition': 'attachment; filename="etal-importar-no-suap.xlsx"',
                             'Cache-Control': 'no-store'})


class Sessao(BaseModel):
    sessionid: str = Field(min_length=20, max_length=120, pattern=r'^[A-Za-z0-9]+$',
                           description='Cookie sessionid do SUAP de um organizador do evento (DevTools → Aplicativo → Cookies).')


@rota.put('/sessao')
async def salvar_sessao(s: Sessao, db: Session = Depends(sessao)):
    """Confere no SUAP se a sessão abre a lista de participantes do evento antes de guardar."""
    def conferir():
        suap = ss.Suap(s.sessionid)
        try:
            suap.verificar()
        finally:
            suap.fechar()
    try:
        await run_in_threadpool(conferir)
    except ss.SessaoExpirada as e:
        raise HTTPException(400, str(e)) from None
    except httpx.HTTPError:
        raise HTTPException(502, 'O SUAP não respondeu. Tente de novo.') from None
    _guardar(db, ss.CHAVE_SESSAO, s.sessionid)
    ss.nova_sessao_manual()
    return situacao(db)


@rota.delete('/sessao')
def apagar_sessao(db: Session = Depends(sessao)):
    """Esquece a sessão do SUAP guardada e desliga o envio automático."""
    _guardar(db, ss.CHAVE_SESSAO, None)
    _guardar(db, ss.CHAVE_AUTO, '0')
    ss.estado.update(sessao=None)
    return situacao(db)


class Auto(BaseModel):
    ligado: bool


@rota.put('/auto')
def ligar_auto(a: Auto, db: Session = Depends(sessao)):
    """Liga ou desliga as rodadas automáticas (a cada ETAL_SUAP_INTERVALO segundos)."""
    if a.ligado and not ss.sessao_salva(db) and not (ss.config().suap_org_usuario and ss.config().suap_org_senha):
        raise HTTPException(409, 'Salve uma sessão do SUAP antes de ligar.')
    _guardar(db, ss.CHAVE_AUTO, '1' if a.ligado else '0')
    return situacao(db)


class Rodada(BaseModel):
    teste: bool = Field(False, description='Só lê o SUAP e diz o que faria.')
    pessoas: list[int] | None = Field(None, description='Ids de pessoas do app: limita a rodada a elas.')


@rota.post('/sincronizar')
async def sincronizar(r: Rodada, db: Session = Depends(sessao), eu: Pessoa = Depends(organizacao)):
    """Uma rodada agora: confirma no SUAP o credenciamento e as presenças em minicurso que faltam e relê para conferir.
    Com `teste`, só lê e conta o que faria."""
    contar('suap-rodada', str(eu.id), 6, janela=60, msg='Muitas rodadas seguidas. Espere um minuto.')
    res = await run_in_threadpool(lambda: ss.sincronizar(db, set(r.pessoas) if r.pessoas else None, r.teste, manual=True))
    if not res.get('ok') and 'andamento' in (res.get('erro') or ''):
        raise HTTPException(409, res['erro'])
    return res
