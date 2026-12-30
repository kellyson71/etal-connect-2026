"""O que é da pessoa: perfil, agenda e presença por QR."""
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse
from urllib.parse import quote
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from .. import arquivos, formatos, marca, perfil, suap_inscricoes
from .. import cadastro_evento
from ..modelos import CadastroEventoSuap
from ..ao_vivo import canal
from ..config import config
from ..db import sessao
from ..formularios import travar
from ..limite import contar, limitar
from ..modelos import Agenda, Arquivo, Atividade, Avaliacao, Pessoa, Presenca, TurmasProfessor
from ..seguranca import agora, conferir_qr, fuso, ler_qr, pessoa_atual, qr_aberto, regras_qr, token_cracha

rota = APIRouter(prefix='/api', tags=['participante'])
# Minicurso e oficina têm vaga limitada e a inscrição é no SUAP: quem está inscrito vem da lista de inscritos da página
# do evento no SUAP (app/suap_inscricoes.py) ou da lista importada pela organização (python -m app.importar inscritos),
# não do marcador do app.
COM_INSCRICAO = suap_inscricoes.COM_INSCRICAO


def sincronizar_inscricoes(db: Session, p: Pessoa) -> set[str]:
    """Põe na agenda as atividades em que a pessoa está inscrita no SUAP. Nos minicursos a lista manda sozinha: o que
    saiu da lista sai da agenda (os que não estão na página ficam, como os da lista importada). Devolve as inscrições."""
    if p.tipo == 'avulsa':
        return set()  # o nome do formulário não comprova inscrição no SUAP
    lidas = suap_inscricoes.atividades()
    # depois do fim das inscrições a página continua no ar, mas sem nomes: aí a agenda fica como está
    if not lidas or not any(s.nomes for s in lidas):
        return set()
    ativs = db.scalars(select(Atividade)).all()
    mapa = suap_inscricoes.correspondencia(lidas, ativs)
    if not mapa:
        return set()
    tipos = {a.id: a.tipo for a in ativs}
    meus = {aid for aid, s in mapa.items() if suap_inscricoes.esta_na_lista([p.nome_completo, p.nome], s)}
    atuais = set(db.scalars(select(Agenda.atividade_id).where(Agenda.pessoa_id == p.id, Agenda.atividade_id.in_(list(mapa)))))
    for aid in meus - atuais:
        db.add(Agenda(pessoa_id=p.id, atividade_id=aid))
    sair = {aid for aid in atuais - meus if tipos.get(aid) in COM_INSCRICAO}
    if sair:
        db.execute(delete(Agenda).where(Agenda.pessoa_id == p.id, Agenda.atividade_id.in_(sair)))
    if sair or meus - atuais:
        db.commit()
    return meus


@rota.get('/eu')
def eu(p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Perfil, agenda e presenças. `inscricoes`: atividades em que a pessoa está inscrita no SUAP (já na agenda)."""
    inscricoes = sincronizar_inscricoes(db, p)
    agenda = db.scalars(select(Agenda.atividade_id).where(Agenda.pessoa_id == p.id)).all()
    pres, saidas = {}, {}
    dias = {p.credenciado_em.date().isoformat()} if p.credenciado_em else set()
    for a, em, saida in db.execute(select(Presenca.atividade_id, Presenca.em, Presenca.saida_em).where(Presenca.pessoa_id == p.id)):
        dias.add(em.date().isoformat())
        pres[a] = em.strftime('%H:%M')
        if saida:
            saidas[a] = saida.strftime('%H:%M')
    notas = {v.atividade_id: formatos.avaliacao(v) for v in db.scalars(select(Avaliacao).where(Avaliacao.pessoa_id == p.id))}
    return {'cadastroSuap': cadastro_evento.estado(db, p), 'person': formatos.pessoa(p), 'saved': list(agenda), 'inscricoes': sorted(inscricoes), 'present': pres,
            'attendanceDays': sorted(dias), 'left': saidas, 'ratings': notas, 'card': perfil.cartao(p),
            'profileInviteSeen': bool(p.convite_perfil_em or p.cartao),
            # o painel do professor também abre para a organização (todos os participantes, por curso)
            'teacher': p.organiza or db.get(TurmasProfessor, p.id) is not None,
            # vai no QR do crachá quando o monitor pode registrar a presença lendo esse QR (marca.json, presenca.monitorLe)
            'qrPresenca': token_cracha(p.id) if regras_qr().monitor_le else None,
            # o evento pede a matrícula uma vez a quem entrou sem ela (login.pedirMatricula)
            'pedirMatricula': _pede_matricula(p)}


def _pede_matricula(p: Pessoa) -> dict | None:
    pm = marca.pedir_matricula()
    if p.tipo == 'avulsa' or not pm['ligado'] or p.matricula or p.matricula_informada:
        return None
    if pm.get('para') and (p.vinculo or 'visitante') not in pm['para']:
        return None
    return {'rotulo': pm.get('rotulo') or 'Matrícula'}


class Matricula(BaseModel):
    matricula: str = Field(min_length=3, max_length=40, pattern=r'^[0-9A-Za-z.\-/]+$',
                           description='Matrícula na instituição, como aparece na carteirinha.')


@rota.put('/eu/matricula')
def informar_matricula(m: Matricula, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Guarda a matrícula que o evento pede no primeiro acesso (login.pedirMatricula). Não é conferida no SUAP."""
    p.matricula_informada = m.matricula.strip()
    db.commit()
    return {'ok': True}


@rota.post('/eu/convite-perfil')
def convite_perfil_visto(p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Marca que o convite "Monte seu perfil" já apareceu: ele não volta nem em outro aparelho."""
    if not p.convite_perfil_em:
        p.convite_perfil_em = agora()
        db.commit()
    return {'ok': True}


@rota.post('/eu/agenda/{atividade_id}')
def salvar(atividade_id: str, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Salva uma atividade na agenda. Minicurso e oficina não: a inscrição neles é feita no SUAP."""
    e = travar(db)
    a = db.get(Atividade, atividade_id) or _404()
    if not e.padrao and (a.extra.get('inscricao') or {}).get('aberta', 'inscricao' in a.extra):
        raise HTTPException(409, 'Faça a inscrição desta atividade pelo formulário.')
    if e.padrao and a.tipo in COM_INSCRICAO:
        raise HTTPException(409, 'A inscrição neste minicurso é feita no SUAP.')
    if not db.scalar(select(Agenda).where(Agenda.pessoa_id == p.id, Agenda.atividade_id == a.id)):
        if a.vagas and db.scalar(select(func.count()).select_from(Agenda).where(Agenda.atividade_id == a.id)) >= a.vagas:
            raise HTTPException(409, 'Vagas esgotadas.')
        db.add(Agenda(pessoa_id=p.id, atividade_id=a.id))
        db.commit()
    return {'ok': True}


@rota.delete('/eu/agenda/{atividade_id}')
def tirar(atividade_id: str, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Tira da agenda. A inscrição em minicurso só sai pelo SUAP (e pela próxima lista importada)."""
    a = db.get(Atividade, atividade_id)
    from ..evento_atual import PADRAO, evento_id
    if a and evento_id() == PADRAO and a.tipo in COM_INSCRICAO:
        raise HTTPException(409, 'Para cancelar a inscrição no minicurso, use o SUAP.')
    if a and a.id in sincronizar_inscricoes(db, p):
        raise HTTPException(409, 'Você está inscrito nesta atividade no SUAP. Para cancelar, use o SUAP.')
    item = db.scalar(select(Agenda).where(Agenda.pessoa_id == p.id, Agenda.atividade_id == atividade_id))
    if item:
        db.delete(item)
        db.commit()
    return {'ok': True}


class Leitura(BaseModel):
    qr: str = Field(min_length=8, max_length=600, description=f'URL completa ou token assinado de um QR do {marca.evento()}. Obtenha um QR válido em /api/org/qrs. Texto comum ou ID da atividade não substituem a assinatura.', examples=['URL_OU_TOKEN_DO_QR'])
    lido_em: datetime | None = Field(default=None, alias='lidoEm', description='Só para leituras guardadas sem internet: quando o QR foi lido no aparelho. A presença vale se a leitura cair no dia da atividade. O envio tem a tolerância ETAL_TOLERANCIA_ENVIO_MIN após a meia-noite. Com o QR que muda, a hora da leitura precisa cair na janela do QR, e a presença vai para Revisar (ETAL_SEM_INTERNET).')
    model_config = {'populate_by_name': True}


def _hora_local(d: datetime) -> datetime:
    """Hora do aparelho no fuso do campus, sem fuso (como as atividades são guardadas)."""
    return d.astimezone(ZoneInfo(fuso())).replace(tzinfo=None, microsecond=0) if d.tzinfo else d.replace(microsecond=0)


def _404():
    raise HTTPException(404, 'Atividade não encontrada.')


def _credenciamento_aberto(db: Session, quando: datetime) -> None:
    """A recepção credencia durante qualquer dia que tenha programação."""
    if db.scalar(select(Atividade.id).where(Atividade.data == quando.date()).limit(1)):
        return
    datas = sorted(set(db.scalars(select(Atividade.data))))
    quando_abre = f' Abre {datas[0]:%d/%m}.' if datas and datas[0] > quando.date() else ''
    raise HTTPException(409, f'O credenciamento só vale nos dias do evento, na recepção.{quando_abre}')


@rota.post('/presenca', dependencies=[Depends(limitar('presenca-ip'))])
def presenca(l: Leitura, request: Request, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """QR do evento: credencia. QR de uma atividade: credencia (se preciso) e registra a presença nela.
    Ler de novo não duplica."""
    contar('presenca', str(p.id), 30, msg='Muitas leituras seguidas. Espere um minuto.')
    dados = ler_qr(l.qr)
    t = agora()
    lido = _hora_local(l.lido_em) if l.lido_em else None
    if lido and lido > t + timedelta(minutes=2):
        raise HTTPException(400, 'A hora da leitura não confere com o relógio do servidor.')
    quando = lido or t
    c = config()
    conferir_qr(dados, quando, None if lido else qr_aberto(request, l.qr))
    if lido and 'j' in dados and c.sem_internet == 'recusar':
        raise HTTPException(409, 'Sem internet a leitura não vale. Leia o QR da tela de novo com internet.')
    novo_cred = p.credenciado_em is None
    if novo_cred and not dados['a'] and c.janela_presenca and not p.organiza:
        _credenciamento_aberto(db, quando)
    if lido and c.janela_presenca and (dados['a'] or novo_cred and not p.organiza):
        meia_noite = datetime.combine(lido.date(), time.min)
        limite = meia_noite + timedelta(days=1, minutes=c.tolerancia_envio_min)
        if not meia_noite <= t < limite:
            raise HTTPException(409, 'A leitura guardada chegou fora do prazo de envio.')
    if novo_cred:
        p.credenciado_em = quando
    atividade = None
    ja = False
    saiu = None
    if dados['a']:
        a = db.get(Atividade, dados['a']) or _404()
        if c.janela_presenca and quando.date() != a.data:
            raise HTTPException(409, f'Este QR vale durante todo o dia {a.data:%d/%m}, no horário do campus.')
        ja = db.scalar(select(Presenca).where(Presenca.pessoa_id == p.id, Presenca.atividade_id == a.id))
        if ja:
            # O mesmo instante reenviado pela fila offline não deve virar uma saída.
            if not ja.saida_em and (quando > ja.em or not c.janela_presenca and not lido):
                ja.saida_em = quando
            saiu = ja.saida_em.strftime('%H:%M') if ja.saida_em else None
            db.commit()
            return {'credentialed': True, 'newCredential': novo_cred, 'activity': a.id, 'session': formatos.atividade(a), 'alreadyPresent': True,
                    'attendanceDate': ja.em.date().isoformat(), 'time': ja.em.strftime('%H:%M'), 'left': saiu, 'exitFrom': None,
                    'rated': bool(db.scalar(select(Avaliacao.id).where(Avaliacao.pessoa_id == p.id, Avaliacao.atividade_id == a.id)))}
        via = 'qr'
        if lido:
            # Lida sem internet: conta. Se chegou muito depois da leitura, a hora do celular pode estar errada.
            via = 'qr-tarde' if t - lido > timedelta(minutes=c.atraso_revisar_min) else 'qr-adiado'
        db.add(Presenca(pessoa_id=p.id, atividade_id=a.id, em=quando, via=via))
        atividade = a
    db.commit()
    if atividade:
        n = db.scalar(select(func.count()).select_from(Presenca).where(Presenca.atividade_id == atividade.id))
        canal.publicar('lotacao', {'activity': atividade.id, 'present': n})
    return {'credentialed': True, 'newCredential': novo_cred, 'activity': atividade.id if atividade else None,
            'session': formatos.atividade(atividade) if atividade else None, 'attendanceDate': quando.date().isoformat(), 'alreadyPresent': False, 'time': quando.strftime('%H:%M'), 'left': None,
            'exitFrom': None, 'rated': False}


RAPIDOS = ('Didática clara', 'Conteúdo prático', 'Bom ritmo', 'Material útil', 'Tirou minhas dúvidas', 'Quero mais',
           'Rápido demais', 'Faltou prática', 'Difícil de acompanhar', 'Problema técnico', 'Sala desconfortável')


class NovaAvaliacao(BaseModel):
    nota: int = Field(ge=1, le=5, description='De 1 a 5.')
    rapidos: list[str] = Field(default_factory=list, max_length=6, description='Comentários rápidos, da lista do app.')
    comentario: str = Field(default='', max_length=600, description='Comentário aberto (opcional).')


@rota.put('/eu/avaliacoes/{atividade_id}')
def avaliar(atividade_id: str, n: NovaAvaliacao, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Avalia a atividade. Vale para quem leu o QR da sala na entrada e na saída; avaliar de novo substitui."""
    contar('avaliacao', str(p.id), 20, msg='Muitas avaliações seguidas. Espere um minuto.')
    a = db.get(Atividade, atividade_id) or _404()
    pres = db.scalar(select(Presenca).where(Presenca.pessoa_id == p.id, Presenca.atividade_id == a.id))
    if not pres or not pres.saida_em:
        raise HTTPException(409, 'Leia o QR da sala no fim da atividade para liberar a avaliação.')
    v = db.scalar(select(Avaliacao).where(Avaliacao.pessoa_id == p.id, Avaliacao.atividade_id == a.id)) or Avaliacao(pessoa_id=p.id, atividade_id=a.id)
    v.nota, v.rapidos = n.nota, [r for r in dict.fromkeys(n.rapidos) if r in RAPIDOS]
    v.comentario, v.em = n.comentario.strip(), agora()
    db.add(v)
    db.commit()
    return formatos.avaliacao(v)


class Cartao(BaseModel):
    """Perfil do app. Listas e textos com teto, para ninguém guardar um livro no perfil."""
    publish: bool = True
    phone: str = Field(default='', max_length=20)
    email: str = Field(default='', max_length=80)
    link: str = Field(default='', max_length=80)
    nadic: str = Field(default='', max_length=12)
    langs: list[str] = Field(default_factory=list, max_length=40)
    areas: list[str] = Field(default_factory=list, max_length=40)
    open: list[str] = Field(default_factory=list, max_length=40)
    bio: str = Field(default='', max_length=140)
    tema: str = Field(default='', max_length=20, description='Fundo do crachá escolhido no app.')
    respostas: dict | None = Field(default=None, max_length=20, description='Perguntas que o evento criou, pelo identificador.')


class Visual(BaseModel):
    nome: str = Field(min_length=1, max_length=80, description='Nome para os outros verem no app.')
    foto: str | None = Field(None, max_length=2_000_000, description='Foto nova (data:image/...;base64), um avatar do app '
                             '(assets/...), a foto atual (mantém) ou vazio (volta à foto do SUAP).')


@rota.put('/eu/visual')
async def salvar_visual(v: Visual, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Nome e foto do "Editar nome e foto": antes ficavam só no aparelho; agora os colegas veem e o login do SUAP não
    apaga (ficam em nome_exibido e foto_exibida, o nome do SUAP continua sendo o oficial)."""
    import re
    import secrets as _s
    from fastapi.concurrency import run_in_threadpool
    from .publicacoes import _foto
    contar('perfil-visual', str(p.id), 20, janela=600, msg='Muitas trocas seguidas. Espere uns minutos.')
    nome = ' '.join(v.nome.split())
    p.nome_exibido = None if nome == p.nome else nome
    foto = (v.foto or '').strip()
    antiga = p.foto_exibida
    if foto.startswith('data:image/'):
        class _F:
            dados = foto
        dados = await run_in_threadpool(_foto, _F)
        fid = _s.token_hex(16)
        arquivos.gravar(fid, dados, perfil=True)
        p.foto_exibida = f'/api/publicacoes/fotos/{fid}'
    elif re.fullmatch(r'assets/[\w./-]+\.(svg|png|jpe?g|webp)', foto):
        p.foto_exibida = foto
    elif not foto or foto == p.foto_url:
        p.foto_exibida = None
    elif foto != antiga:
        raise HTTPException(400, 'Foto em formato desconhecido.')
    if antiga and antiga != p.foto_exibida and antiga.startswith('/api/publicacoes/fotos/'):
        try:
            arquivos.caminho(antiga.rsplit('/', 1)[1], perfil=True).unlink(missing_ok=True)
        except ValueError:
            pass
    db.commit()
    return formatos.pessoa(p)


@rota.put('/eu/cartao')
def salvar_cartao(c: Cartao, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Guarda o perfil preenchido no app: é o que colegas veem ao buscar a pessoa e o que alimenta os números do painel."""
    dados = c.model_dump(exclude={'respostas'})
    for k in ('langs', 'areas', 'open'):
        dados[k] = [x.strip()[:40] for x in dict.fromkeys(dados[k]) if x.strip()]
    dados = perfil.guardar(p, dados, c.respostas)
    db.commit()
    return dados


@rota.get('/arquivos/{arquivo_id}')
def abrir_arquivo(arquivo_id: str, baixar: bool = False, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Material da atividade. Abre para a organização e para quem registrou presença nela."""
    arq = db.get(Arquivo, arquivo_id)
    if not arq:
        raise HTTPException(404, 'Material não encontrado.')
    presente = db.scalar(select(Presenca).where(Presenca.pessoa_id == p.id, Presenca.atividade_id == arq.atividade_id))
    if not p.organiza and not presente:
        raise HTTPException(403, 'O material abre depois da presença na atividade.')
    destino = arquivos.caminho(arq.id)
    if arq.dados is not None:  # material antigo, que estava no banco: passa para o disco
        if not destino.exists():
            arquivos.gravar(arq.id, arq.dados)
        arq.dados = None
        db.commit()
    elif not destino.exists():
        raise HTTPException(404, 'Material não encontrado.')
    disp = 'attachment' if baixar else 'inline'
    return FileResponse(destino, media_type=arq.tipo, headers={'Content-Disposition': f"{disp}; filename*=UTF-8''{quote(arq.nome)}",
                                                              'Cache-Control': 'private, max-age=3600'})

@rota.put('/eu/cadastro-evento-suap')
def enviar_cadastro(dados: cadastro_evento.DadosCadastro, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Recebe o CPF de quem está fora do evento no SUAP; nome, e-mail e perfil vêm da conta. A organização importa os dados
    em Participantes → Importar. Só vale para inscrição pendente (409 sem pendência); enviar de novo não troca."""
    from sqlalchemy.exc import IntegrityError
    if not cadastro_evento.estado(db, p):
        raise HTTPException(409, 'Não há inscrição pendente para esta conta.')
    if not db.get(CadastroEventoSuap, p.id):
        db.add(CadastroEventoSuap(pessoa_id=p.id, **dados.normalizados(p)))
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            if not db.get(CadastroEventoSuap, p.id):
                raise
    return {'enviado': True}
