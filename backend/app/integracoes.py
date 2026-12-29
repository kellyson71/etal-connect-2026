"""Estado das integrações e verificações sem envio de mensagens nem autenticação."""
import smtplib
from dataclasses import dataclass
from urllib.parse import urlsplit

import httpx
from sqlalchemy.orm import Session

from . import credenciais, marca, simulacao, suap_sincronia
from .config import config
from .credenciais import GOOGLE_AUTORIZAR


@dataclass(frozen=True)
class Integracao:
    id: str
    nome: str
    ligada: bool
    configurada: bool
    endereco: str
    responsavel: str = 'servidor'
    simulada: bool = False
    personalizado: bool = False
    pagina: bool = True

    def resumo(self):
        situacao, detalhe, quem = 'pronta', 'Configuração completa.', self.responsavel
        if not self.ligada:
            situacao, detalhe, quem = 'desligada', 'Ative esta opção nas configurações do evento.', 'voce'
        elif self.simulada:
            detalhe = 'Entrada de apresentação, sem contato com o serviço.'
        elif not self.configurada:
            situacao = 'falta_configurar'
            detalhe = ('Peça à instituição os dados de acesso ao serviço.' if quem == 'instituicao'
                       else 'Peça à equipe do servidor para completar a configuração.')
        elif self.id != 'email' and not _endereco_valido(self.endereco):
            situacao, detalhe = 'erro', 'Confira o endereço do serviço no servidor.'
        elif self.id == 'suap' and not self.pagina:
            detalhe = 'Entrada por matrícula e senha. A entrada pela página do SUAP ainda não foi configurada.'
        return {'id': self.id, 'nome': self.nome, 'situacao': situacao, 'detalhe': detalhe, 'quemResolve': quem}


def _endereco_valido(url):
    try:
        partes = urlsplit(url)
        return (partes.scheme == 'https' and bool(partes.hostname) and partes.username is None
                and not partes.fragment and partes.port != 0 and '\\' not in url)
    except ValueError:
        return False


def listar(db: Session) -> list[Integracao]:
    c = config()
    m = marca.metodos()
    presencas = marca.marca().get('modulos', {}).get('suap', True)
    acesso = suap_sincronia.login_automatico() or suap_sincronia.sessao_salva(db)
    smtp = c.smtp_host and (c.smtp_remetente or c.smtp_usuario) and (not c.smtp_usuario or c.smtp_senha)
    entradas = credenciais.todas(db, painel=True)
    suap = entradas['suap']
    itens = [
        Integracao('suap', 'SUAP (entrada)', m['instituicao'], bool(suap['base'] and
                   (not suap['client_id'] or suap['client_secret'])), suap['base'],
                   simulada=suap['simulada'], pagina=suap['pronta']),
        Integracao('suap-presencas', 'SUAP (presenças)', presencas,
                   bool(acesso and suap_sincronia.codigo_evento() and c.suap_tipo_participante and c.suap_api_url), c.suap_api_url),
        Integracao('email', 'E-mail (SMTP)', m['email'], bool(smtp), '', simulada=simulacao.ativa()),
    ]
    for nome in ('google', 'microsoft', 'sigaa', 'cafe'):
        p = entradas[nome]
        itens.append(Integracao(nome, p.get('nome', 'Google'), p['ligada'], bool(p['pronta'] and p['client_secret']),
                                p['autorizar'], 'instituicao' if nome in ('sigaa', 'cafe') else 'servidor',
                                p['simulada'], nome == 'cafe' and bool(p['versao'])))
    return itens


def testar(item: Integracao) -> dict:
    estado = item.resumo()
    if estado['situacao'] != 'pronta':
        return {'ok': False, 'detalhe': estado['detalhe']}
    if item.simulada:
        return {'ok': True, 'detalhe': estado['detalhe']}
    try:
        if item.id == 'email':
            c = config()
            with smtplib.SMTP(c.smtp_host, c.smtp_porta, timeout=5) as servidor:
                ok = servidor.noop()[0] == 250
        else:
            with httpx.Client(timeout=5, follow_redirects=False, trust_env=False) as cliente:
                destino = credenciais.destino(item.endereco) if item.personalizado else {'url': item.endereco}
                with cliente.stream('GET', **destino) as resposta:
                    # Sem parâmetros, alguns provedores pedem o identificador do cliente com 400.
                    ok = 200 <= resposta.status_code < 400 or (
                        resposta.status_code in (401, 403) if item.id.startswith('suap') else resposta.status_code == 400)
    except (OSError, httpx.HTTPError, httpx.InvalidURL, ValueError, OverflowError):
        ok = False
    return {'ok': ok, 'detalhe': 'O serviço respondeu.' if ok else 'Não foi possível confirmar o serviço agora.'}
