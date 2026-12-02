"""Repasse das presenças do app ao SUAP, com a sessão web de um organizador do evento.

O SUAP não tem API para presença em evento: tudo é pela interface web (levantamento em 02/12/2026). O servidor guarda o
cookie `sessionid` de um organizador (colado no painel da organização; fica só no banco, nunca volta em resposta) e,
de tempos em tempos, faz o que o organizador faria no navegador:

- credenciamento no app → no SUAP, "Confirmar inscrição" e depois "Confirmar presença" do participante no evento
  (GET /eventos/confirmar_inscricao|confirmar_presenca/<evento>/<tipo>/<ids separados por _>/);
- presença num minicurso no app → no SUAP, a lista de presença da atividade é reenviada inteira, como o navegador
  envia, com a pessoa marcada e todas as outras como estavam (POST /eventos/lista_participantes/<evento>/<atividade>/).

Depois de cada envio o SUAP é relido; só o que aparece confirmado lá vira registro em suap_envios. Nada é desmarcado,
nenhum e-mail é disparado (certificado e QR do SUAP ficam com a organização). Quem não é achado no SUAP, ou não está
inscrito no minicurso, aparece como pendência no painel.

Sessão: se o cookie expirar e ETAL_SUAP_ORG_USUARIO/ETAL_SUAP_ORG_SENHA estiverem no .env do servidor, o servidor entra
de novo sozinho pelo formulário do SUAP (com intervalo mínimo entre tentativas e parada depois de 3 falhas, para não
fazer o SUAP pedir captcha nem travar a conta). Se o SUAP pedir captcha ou código, o cookie novo vem de
`scripts/suap/suap-cookie.py` no computador da organização, que abre o login, espera a pessoa entrar e manda o cookie
ao servidor por SSH (`python -m app.suap_sincronia salvar`, lendo da entrada padrão).
"""
import re
import threading
import time
import unicodedata
from dataclasses import dataclass
from datetime import datetime
from urllib.parse import urlencode, urlsplit

import httpx
from bs4 import BeautifulSoup
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import config
from .modelos import Configuracao, Pessoa, Presenca, SuapEnvio
from .seguranca import agora

# Atividade do app → atividade (minicurso) no SUAP, evento 10301 (VIII ETAL).
ATIVIDADES = {
    'apis-com-spring-mvc': 9173, 'tarefas-no-notion': 9175, 'game-maker': 9169, 'react-moderno': 9170,
    'docker-na-pratica': 9171, 'deploy-gratuito': 9172, 'database-engineering': 9174,
    'arquitetura-de-sistemas': 9177, 'react-native-e-opencv': 9178, 'do-prompt-ao-software': 9179,
    'agentes-de-ia': 9180, 'testes-e2e-com-playwright': 9176, 'git-e-github-sem-medo': 9181,
}
CHAVE_SESSAO = 'suap_sessao'
CHAVE_AUTO = 'suap_auto'
LOTE = 40  # ids por chamada de confirmação (vão na URL)
MAX_PAGINAS = 60


class SessaoExpirada(Exception):
    pass


class SemAcesso(SessaoExpirada):
    """Logado, mas a conta não vê a lista do evento: entrar de novo não resolve."""


class LoginFalhou(Exception):
    pass


@dataclass
class Participante:
    id: int
    nome: str
    email: str
    matricula: str | None
    inscricao: bool
    presenca: bool


@dataclass
class Linha:
    id: int
    nome: str
    marcado: bool


estado: dict = {'sessao': None, 'verificada_em': None, 'ultima': None, 'resumo': None, 'erro': None,
                'problemas': [], 'rodando': False, 'sid_ruim': None, 'login_em': None, 'login_tentado': 0.0,
                'login_falhas': 0, 'login_erro': None}
LOGIN_INTERVALO = 10 * 60   # s entre duas entradas automáticas
LOGIN_ESPERA_FALHA = 20 * 60
LOGIN_MAX_FALHAS = 3
_trava = threading.Lock()


def _norm(texto: str | None) -> str:
    t = unicodedata.normalize('NFKD', texto or '').encode('ascii', 'ignore').decode().lower()
    return ' '.join(re.sub(r'[^a-z0-9@._ -]+', ' ', t).split())


# ----------------------------------------------------------------------------- leitura do HTML do SUAP

def ler_participantes(html: str) -> list[Participante]:
    """Cartões da aba de participantes (tipo "Participante"). Outras abas (organizador, palestrante) são ignoradas."""
    pagina = BeautifulSoup(html, 'html.parser')
    saida = []
    for caixa in pagina.select('div.general-box'):
        link = caixa.find('a', href=re.compile(r'/eventos/exibir_informacoes_participante/\d+/'))
        if not link:
            continue
        campos = {}
        for dt in caixa.find_all('dt'):
            dd = dt.find_next_sibling('dd')
            if dd is not None:
                campos[dt.get_text(' ', strip=True).rstrip(':').strip()] = dd
        tipo = campos.get('Tipo de participante')
        if tipo is None or tipo.get_text(' ', strip=True) != 'Participante':
            continue
        vinculo = campos.get('Vínculo')
        mat = None
        if vinculo is not None:
            a = vinculo.find('a', href=re.compile(r'/(edu/aluno|rh/servidor)/[^/]+/'))
            if a:
                mat = re.search(r'/(?:edu/aluno|rh/servidor)/([^/]+)/', a['href'])[1]
        status = [s.get_text(' ', strip=True) for s in caixa.select('span.status')]
        email = campos.get('E-mail')
        saida.append(Participante(
            id=int(re.search(r'/(\d+)/', link['href'])[1]), nome=link.get_text(' ', strip=True),
            email=email.get_text(' ', strip=True).replace('Copiar', '').strip() if email is not None else '',
            matricula=mat, inscricao='Inscrição confirmada' in status, presenca='Presença confirmada' in status))
    return saida


def ler_lista(html: str) -> tuple[str, list[Linha]]:
    """Lista de presença de uma atividade: token CSRF do formulário e as linhas (id do participante, marcado ou não)."""
    pagina = BeautifulSoup(html, 'html.parser')
    form = next((f for f in pagina.find_all('form') if f.find('input', attrs={'name': 'adicionar'})), None)
    if form is None:
        return '', []
    csrf = form.find('input', attrs={'name': 'csrfmiddlewaretoken'})
    linhas = []
    for caixa in form.find_all('input', attrs={'name': 'adicionar'}):
        tr = caixa.find_parent('tr')
        rotulo = tr.find('label') if tr else None
        linhas.append(Linha(int(caixa['value']), rotulo.get_text(' ', strip=True) if rotulo else '',
                            caixa.has_attr('checked')))
    return (csrf['value'] if csrf else ''), linhas


def corpo_lista(csrf: str, linhas: list[Linha], marcar: set[int]) -> list[tuple[str, str]]:
    """O que o navegador envia: para cada linha, `adicionar` (presente) ou `remover` (ausente). Quem já estava
    marcado continua marcado; quem está em `marcar` passa a estar."""
    corpo = [('csrfmiddlewaretoken', csrf)]
    for l in linhas:
        corpo.append(('adicionar' if (l.marcado or l.id in marcar) else 'remover', str(l.id)))
    return corpo


# ----------------------------------------------------------------------------- conversa com o SUAP

class Suap:
    def __init__(self, sessionid: str, base: str | None = None, transporte=None):
        self.base = (base or config().suap_api_url).rstrip('/')
        self.evento = config().suap_evento
        self.tipo = config().suap_tipo_participante
        self.c = httpx.Client(base_url=self.base, cookies={'sessionid': sessionid}, follow_redirects=True,
                              timeout=25, transport=transporte,
                              headers={'User-Agent': 'ETAL Connect (presencas do evento)'})

    def fechar(self):
        self.c.close()

    def sessionid(self) -> str | None:
        """O SUAP pode trocar o cookie no meio do caminho; o novo é guardado para a próxima rodada."""
        try:
            return self.c.cookies.get('sessionid')
        except Exception:  # mais de um cookie com o mesmo nome (domínios diferentes)
            return next((c.value for c in self.c.cookies.jar if c.name == 'sessionid'), None)

    def _ok(self, r: httpx.Response) -> httpx.Response:
        if '/accounts/login' in urlsplit(str(r.url)).path:
            raise SessaoExpirada('A sessão do SUAP expirou. Cole um sessionid novo no painel.')
        r.raise_for_status()
        return r

    def get(self, caminho: str, **kw) -> httpx.Response:
        return self._ok(self.c.get(caminho, **kw))

    def verificar(self) -> None:
        r = self.get(f'/eventos/participantes/{self.evento}/', params={'tab': f'participante{self.tipo}', 'page': 1})
        if 'exibir_informacoes_participante' not in r.text and 'Total de' not in r.text:
            raise SemAcesso('O SUAP não mostrou a lista de participantes: a conta não é organizadora do evento?')

    def participantes(self) -> list[Participante]:
        vistos: dict[int, Participante] = {}
        for pag in range(1, MAX_PAGINAS + 1):
            r = self.get(f'/eventos/participantes/{self.evento}/', params={'tab': f'participante{self.tipo}', 'page': pag})
            novos = [p for p in ler_participantes(r.text) if p.id not in vistos]
            if not novos:
                break
            vistos.update((p.id, p) for p in novos)
        return list(vistos.values())

    def confirmar_evento(self, inscricao: list[int], presenca: list[int]) -> None:
        for acao, ids in (('confirmar_inscricao', inscricao), ('confirmar_presenca', presenca)):
            for i in range(0, len(ids), LOTE):
                lote = '_'.join(str(x) for x in ids[i:i + LOTE])
                self.get(f'/eventos/{acao}/{self.evento}/{self.tipo}/{lote}/')

    def lista(self, atividade: int) -> dict[int, tuple[int, str, list[Linha]]]:
        """Páginas da lista de presença: {página: (página, csrf, linhas)}."""
        paginas, vistos = {}, set()
        for pag in range(1, MAX_PAGINAS + 1):
            r = self.get(f'/eventos/lista_participantes/{self.evento}/{atividade}/', params={'page': pag})
            csrf, linhas = ler_lista(r.text)
            novos = [l for l in linhas if l.id not in vistos]
            if not novos:
                break
            vistos.update(l.id for l in novos)
            paginas[pag] = (pag, csrf, linhas)
        return paginas

    def marcar(self, atividade: int, pag: int, csrf: str, linhas: list[Linha], ids: set[int]) -> None:
        url = f'/eventos/lista_participantes/{self.evento}/{atividade}/?page={pag}'
        r = self.c.post(url, content=urlencode(corpo_lista(csrf, linhas, ids)),
                        headers={'Referer': self.base + url, 'Content-Type': 'application/x-www-form-urlencoded'})
        self._ok(r)


# ----------------------------------------------------------------------------- entrada com usuário e senha

def _captcha_visivel(pagina: BeautifulSoup) -> bool:
    linha = pagina.select_one('#captcha-row')
    return bool(linha and 'form-row-hidden' not in (linha.get('class') or []))


def entrar(usuario: str, senha: str, base: str | None = None, transporte=None) -> str:
    """Faz o login pelo formulário do SUAP e devolve o sessionid. Não tenta de novo: quem chama controla o ritmo."""
    base = (base or config().suap_api_url).rstrip('/')
    with httpx.Client(base_url=base, follow_redirects=True, timeout=25, transport=transporte,
                      headers={'User-Agent': 'Mozilla/5.0 (ETAL Connect)'}) as c:
        r = c.get('/accounts/login/')
        r.raise_for_status()
        pagina = BeautifulSoup(r.text, 'html.parser')
        form = next((f for f in pagina.find_all('form') if f.select_one('input[type=password]')), None)
        if form is None:
            raise LoginFalhou('A página de login do SUAP mudou (sem formulário de senha).')
        if _captcha_visivel(pagina):
            raise LoginFalhou('O SUAP está pedindo captcha. Gere o cookie com o suap-cookie.')
        dados = {i['name']: i.get('value', '') for i in form.select('input[name][type=hidden]')}
        dados.update(username=usuario, password=senha, next=f'/eventos/participantes/{config().suap_evento}/')
        r = c.post(str(r.url), data=dados, headers={'Referer': str(r.url)})
        r.raise_for_status()
        if '/accounts/login' in urlsplit(str(r.url)).path:
            pagina = BeautifulSoup(r.text, 'html.parser')
            erro = ' '.join(e.get_text(' ', strip=True) for e in pagina.select('.errornote, .errorlist, .alert, .msg.alert'))[:200]
            if _captcha_visivel(pagina):
                raise LoginFalhou('O SUAP pediu captcha. Gere o cookie com o suap-cookie.')
            if re.search(r'c[oó]digo|autentica[cç][aã]o em dois|token', erro, re.I):
                raise LoginFalhou('O SUAP pediu o código de verificação. Gere o cookie com o suap-cookie.')
            raise LoginFalhou(f'O SUAP recusou o login{": " + erro if erro else ""}.')
        sid = next((k.value for k in c.cookies.jar if k.name == 'sessionid'), None)
        if not sid:
            raise LoginFalhou('O SUAP aceitou o login mas não devolveu a sessão.')
        return sid


def _pode_entrar() -> bool:
    cfg = config()
    if not (cfg.suap_org_usuario and cfg.suap_org_senha):
        return False
    if estado['login_falhas'] >= LOGIN_MAX_FALHAS:
        return False
    espera = LOGIN_ESPERA_FALHA if estado['login_falhas'] else LOGIN_INTERVALO
    return time.monotonic() - estado['login_tentado'] >= espera or not estado['login_tentado']


def _salvar_sessao(db: Session, sid: str) -> None:
    c = db.get(Configuracao, CHAVE_SESSAO)
    if c:
        c.valor = sid
    else:
        db.add(Configuracao(chave=CHAVE_SESSAO, valor=sid))
    db.commit()
    estado.update(sid_ruim=None)


def nova_sessao_manual() -> None:
    """Um cookie colado à mão (ou vindo do suap-cookie) zera as falhas de login."""
    estado.update(sid_ruim=None, login_falhas=0, login_erro=None, sessao='ok', erro=None)


def abrir(db: Session, transporte=None) -> 'Suap':
    """Sessão conferida no SUAP: a salva, ou uma nova pelo login automático quando a salva expirou."""
    sid = sessao_salva(db)
    if sid and sid != estado['sid_ruim']:
        suap = Suap(sid, transporte=transporte)
        try:
            suap.verificar()
            guardar_renovada(db, sid, suap)
            estado.update(sessao='ok', verificada_em=agora().isoformat())
            if estado['login_falhas'] and sid != estado.get('sid_da_falha'):
                estado.update(login_falhas=0, login_erro=None)  # chegou um cookie novo (painel ou suap-cookie)
            return suap
        except SemAcesso:
            suap.fechar()
            raise
        except SessaoExpirada:
            suap.fechar()
            estado.update(sid_ruim=sid)
        except BaseException:
            suap.fechar()
            raise
    if not _pode_entrar():
        estado.update(sessao='expirada' if sid else None)
        if estado['login_erro']:
            raise SessaoExpirada(f'A sessão do SUAP expirou e o login automático falhou: {estado["login_erro"]}')
        raise SessaoExpirada('A sessão do SUAP expirou. Cole um sessionid novo no painel ou rode o suap-cookie.'
                             if sid else 'Nenhuma sessão do SUAP salva. Cole o sessionid no painel ou rode o suap-cookie.')
    estado['login_tentado'] = time.monotonic()
    cfg = config()
    try:
        novo = entrar(cfg.suap_org_usuario, cfg.suap_org_senha, transporte=transporte)
    except (LoginFalhou, httpx.HTTPError) as e:
        estado['login_falhas'] += 1
        estado['sid_da_falha'] = sid
        estado.update(sessao='expirada', login_erro=str(e) if isinstance(e, LoginFalhou) else f'SUAP fora do ar ({type(e).__name__})')
        raise SessaoExpirada(f'A sessão do SUAP expirou e o login automático falhou: {estado["login_erro"]}') from None
    estado.update(login_falhas=0, login_erro=None, login_em=agora().isoformat())
    _salvar_sessao(db, novo)
    suap = Suap(novo, transporte=transporte)
    try:
        suap.verificar()
    except BaseException:
        suap.fechar()
        raise
    estado.update(sessao='ok', verificada_em=agora().isoformat())
    return suap


# ----------------------------------------------------------------------------- casamento pessoa do app × participante

class Indice:
    def __init__(self, participantes: list[Participante]):
        self.por_id = {p.id: p for p in participantes}
        self.mat, self.email, self.nome = {}, {}, {}
        for p in participantes:
            if p.matricula:
                self.mat.setdefault(p.matricula.lower(), p)
            if p.email:
                self.email.setdefault(p.email.lower(), p)
            self.nome.setdefault(_norm(p.nome), []).append(p)

    def achar(self, pessoa: Pessoa) -> Participante | None:
        if pessoa.matricula and pessoa.matricula.lower() in self.mat:
            return self.mat[pessoa.matricula.lower()]
        if pessoa.email and pessoa.email.lower() in self.email:
            return self.email[pessoa.email.lower()]
        for nome in (pessoa.nome_completo, pessoa.nome):
            achados = self.nome.get(_norm(nome), [])
            if len(achados) == 1:
                return achados[0]
        return None


# ----------------------------------------------------------------------------- a rodada

def guardar_renovada(db: Session, antiga: str, suap: 'Suap') -> None:
    nova = suap.sessionid()
    if nova and nova != antiga:
        c = db.get(Configuracao, CHAVE_SESSAO)
        if c:
            c.valor = nova
            db.commit()


def manter_viva(db: Session) -> None:
    """Com o envio automático desligado, uma leitura leve a cada intervalo segura a sessão (e entra de novo se
    ela expirou e há usuário e senha no .env)."""
    if not _trava.acquire(blocking=False):
        return
    try:
        abrir(db).fechar()
        estado.update(erro=None)
    except SessaoExpirada as e:
        estado.update(erro=str(e))
    except httpx.HTTPError:
        pass
    finally:
        _trava.release()


def sessao_salva(db: Session) -> str | None:
    c = db.get(Configuracao, CHAVE_SESSAO)
    return c.valor if c and c.valor else None


def auto_ligado(db: Session) -> bool:
    c = db.get(Configuracao, CHAVE_AUTO)
    return bool(c and c.valor == '1')


def pendencias(db: Session, somente: set[int] | None = None) -> dict:
    feitos = set(db.execute(select(SuapEnvio.pessoa_id, SuapEnvio.alvo)).all())
    evento = [p for p in db.scalars(select(Pessoa).where(Pessoa.credenciado_em.is_not(None)))
              if (p.id, 'evento') not in feitos and (somente is None or p.id in somente)]
    minis: dict[int, list[Pessoa]] = {}
    for pres, pessoa in db.execute(select(Presenca, Pessoa).join(Pessoa, Pessoa.id == Presenca.pessoa_id)
                                   .where(Presenca.atividade_id.in_(ATIVIDADES))):
        alvo = ATIVIDADES[pres.atividade_id]
        if (pessoa.id, f'm{alvo}') not in feitos and (somente is None or pessoa.id in somente):
            minis.setdefault(alvo, []).append(pessoa)
    return {'evento': evento, 'minicursos': minis}


def _registrar(db: Session, pessoa_id: int, alvo: str, participante: int):
    if not db.get(SuapEnvio, (pessoa_id, alvo)):
        db.add(SuapEnvio(pessoa_id=pessoa_id, alvo=alvo, participante=participante, em=agora()))


def sincronizar(db: Session, somente: set[int] | None = None, teste: bool = False, transporte=None) -> dict:
    """Uma rodada. `somente`: ids de pessoas do app (para testar com uma pessoa). `teste`: só lê e diz o que faria."""
    if not _trava.acquire(blocking=False):
        return {'ok': False, 'erro': 'Já há uma sincronização em andamento.'}
    estado['rodando'] = True
    suap = None
    resumo = {'ok': True, 'teste': teste, 'evento': {'confirmados': 0, 'ja_estavam': 0, 'falharam': 0},
              'minicursos': {'confirmados': 0, 'ja_estavam': 0, 'falharam': 0}, 'problemas': []}
    problemas = resumo['problemas']
    try:
        suap = abrir(db, transporte=transporte)
        sid = suap.sessionid()
        pend = pendencias(db, somente)
        if not pend['evento'] and not pend['minicursos']:
            return resumo
        indice = Indice(suap.participantes())

        # credenciamento → inscrição e presença no evento
        alvos: dict[int, tuple[Pessoa, Participante]] = {}
        for pessoa in pend['evento']:
            part = indice.achar(pessoa)
            if part is None:
                problemas.append({'pessoa': pessoa.nome, 'motivo': 'não achada entre os participantes do evento no SUAP'})
            elif part.inscricao and part.presenca:
                resumo['evento']['ja_estavam'] += 1
                if not teste:
                    _registrar(db, pessoa.id, 'evento', part.id)
            else:
                alvos[pessoa.id] = (pessoa, part)
        if alvos and not teste:
            suap.confirmar_evento([pt.id for _, pt in alvos.values() if not pt.inscricao],
                                  [pt.id for _, pt in alvos.values()])
            relidos = Indice(suap.participantes())
            for pessoa, part in alvos.values():
                agora_la = relidos.por_id.get(part.id)
                if agora_la and agora_la.inscricao and agora_la.presenca:
                    resumo['evento']['confirmados'] += 1
                    _registrar(db, pessoa.id, 'evento', part.id)
                else:
                    resumo['evento']['falharam'] += 1
                    problemas.append({'pessoa': pessoa.nome, 'motivo': 'o SUAP não mostrou a presença no evento confirmada'})
            indice = relidos
        elif alvos:
            resumo['evento']['confirmados'] = len(alvos)
        db.commit()

        # presença no minicurso → lista de presença da atividade
        for atividade, pessoas in pend['minicursos'].items():
            paginas = suap.lista(atividade)
            onde = {l.id: (pag, l) for pag, (_, _, linhas) in paginas.items() for l in linhas}
            marcar: dict[int, set[int]] = {}
            quem: dict[int, Pessoa] = {}
            for pessoa in pessoas:
                part = indice.achar(pessoa)
                if part is None or part.id not in onde:
                    problemas.append({'pessoa': pessoa.nome, 'motivo': f'não inscrita no minicurso {atividade} no SUAP'})
                    continue
                pag, linha = onde[part.id]
                if linha.marcado:
                    resumo['minicursos']['ja_estavam'] += 1
                    if not teste:
                        _registrar(db, pessoa.id, f'm{atividade}', part.id)
                    continue
                marcar.setdefault(pag, set()).add(part.id)
                quem[part.id] = pessoa
            if teste:
                resumo['minicursos']['confirmados'] += sum(len(v) for v in marcar.values())
                continue
            for pag, ids in marcar.items():
                _, csrf, linhas = paginas[pag]
                suap.marcar(atividade, pag, csrf, linhas, ids)
            if marcar:
                relida = {l.id: l.marcado for _, (_, _, linhas) in suap.lista(atividade).items() for l in linhas}
                for ids in marcar.values():
                    for pid in ids:
                        if relida.get(pid):
                            resumo['minicursos']['confirmados'] += 1
                            _registrar(db, quem[pid].id, f'm{atividade}', pid)
                        else:
                            resumo['minicursos']['falharam'] += 1
                            problemas.append({'pessoa': quem[pid].nome,
                                              'motivo': f'o SUAP não mostrou a presença no minicurso {atividade}'})
            db.commit()
        return resumo
    except SessaoExpirada as e:
        resumo.update(ok=False, erro=str(e))
        return resumo
    except httpx.HTTPError as e:
        resumo.update(ok=False, erro=f'O SUAP não respondeu ({type(e).__name__}). Tenta de novo na próxima rodada.')
        return resumo
    finally:
        db.rollback()
        if suap:
            guardar_renovada(db, sid, suap)
            suap.fechar()
        estado.update(rodando=False, ultima=agora().isoformat(), resumo=resumo, erro=resumo.get('erro'),
                      problemas=problemas[:300])
        _trava.release()


# ----------------------------------------------------------------------------- rodadas automáticas

def _laco(parar: threading.Event):
    from .db import SessionLocal
    while not parar.wait(config().suap_intervalo):
        try:
            with SessionLocal() as db:
                if auto_ligado(db):
                    sincronizar(db)
                else:
                    manter_viva(db)
        except Exception as e:  # o laço não pode morrer no meio do evento
            estado.update(erro=f'Falha inesperada: {type(e).__name__}')


def iniciar() -> threading.Event:
    parar = threading.Event()
    threading.Thread(target=_laco, args=(parar,), name='suap-sincronia', daemon=True).start()
    return parar


# ----------------------------------------------------------------------------- linha de comando (no container da API)

def _cli() -> int:
    """python -m app.suap_sincronia salvar   (lê o sessionid da entrada padrão, confere no SUAP e guarda)
    python -m app.suap_sincronia entrar   (testa o login com ETAL_SUAP_ORG_USUARIO/SENHA e guarda a sessão)
    python -m app.suap_sincronia conferir (diz se a sessão guardada ainda vale)"""
    import sys
    from .db import SessionLocal
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    with SessionLocal() as db:
        try:
            if cmd == 'salvar':
                sid = sys.stdin.readline().strip()
                if not re.fullmatch(r'[A-Za-z0-9]{20,120}', sid):
                    print('Cookie inválido: esperado o valor de sessionid (letras e números).')
                    return 2
                s = Suap(sid)
                try:
                    s.verificar()
                finally:
                    s.fechar()
                _salvar_sessao(db, sid)
                print('Sessão do SUAP conferida e salva no servidor.')
            elif cmd == 'entrar':
                cfg = config()
                if not (cfg.suap_org_usuario and cfg.suap_org_senha):
                    print('Faltam ETAL_SUAP_ORG_USUARIO e ETAL_SUAP_ORG_SENHA no .env.')
                    return 2
                sid = entrar(cfg.suap_org_usuario, cfg.suap_org_senha)
                s = Suap(sid)
                try:
                    s.verificar()
                finally:
                    s.fechar()
                _salvar_sessao(db, sid)
                print('Login automático funcionou: sessão nova conferida e salva.')
            elif cmd == 'conferir':
                sid = sessao_salva(db)
                if not sid:
                    print('Nenhuma sessão salva.')
                    return 1
                s = Suap(sid)
                try:
                    s.verificar()
                finally:
                    s.fechar()
                print('A sessão salva está valendo.')
            else:
                print(_cli.__doc__)
                return 2
        except (SessaoExpirada, LoginFalhou) as e:
            print(f'Falhou: {e}')
            return 1
        except httpx.HTTPError as e:
            print(f'O SUAP não respondeu ({type(e).__name__}).')
            return 1
    return 0


if __name__ == '__main__':
    raise SystemExit(_cli())
