"""Estado das integrações e verificações sem envio de mensagens nem autenticação."""
import smtplib
from dataclasses import dataclass
from urllib.parse import urlsplit

import httpx
from sqlalchemy.orm import Session

from . import marca, suap_sincronia
from .config import config
from .rotas.auth import GOOGLE_AUTORIZAR
from .rotas.entrada_externa import PADROES


@dataclass(frozen=True)
class Integracao:
    id: str
    nome: str
    ligada: bool
    configurada: bool
    endereco: str
    responsavel: str = 'servidor'

    def resumo(self):
        situacao, detalhe, quem = 'pronta', 'Configuração completa.', self.responsavel
        if not self.ligada:
            situacao, detalhe, quem = 'desligada', 'Ative esta opção nas configurações do evento.', 'voce'
        elif not self.configurada:
            situacao = 'falta_configurar'
            detalhe = ('Peça à instituição os dados de acesso ao serviço.' if quem == 'instituicao'
                       else 'Peça à equipe do servidor para completar a configuração.')
        elif self.id != 'email' and not _endereco_valido(self.endereco):
            situacao, detalhe = 'erro', 'Confira o endereço do serviço no servidor.'
        elif self.id == 'suap' and not config().suap_client_id:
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
    itens = [
        Integracao('suap', 'SUAP (entrada)', m['instituicao'], bool(c.suap_api_url and
                   (not c.suap_client_id or c.suap_client_secret)), c.suap_api_url),
        Integracao('suap-presencas', 'SUAP (presenças)', presencas,
                   bool(acesso and suap_sincronia.codigo_evento() and c.suap_tipo_participante and c.suap_api_url), c.suap_api_url),
        Integracao('email', 'E-mail (SMTP)', m['email'], bool(smtp), ''),
        Integracao('google', 'Google', m['google'], bool(c.google_client_id and c.google_client_secret), GOOGLE_AUTORIZAR),
    ]
    # Só o arquivo do servidor pode escolher os destinos. O painel controla quais métodos estão ligados.
    for nome, padrao in PADROES.items():
        p = padrao | (marca.base()['login'].get('provedores', {}).get(nome) or {})
        url = p['autorizar'].replace('{tenant}', p.get('tenant', 'common'))
        credenciais = getattr(c, nome + '_client_id') and getattr(c, nome + '_client_secret')
        pronto = credenciais and url and p['token'] and p['perfil'] and (nome != 'sigaa' or c.sigaa_api_key)
        itens.append(Integracao(nome, padrao['nome'], m[nome], bool(pronto), url,
                                'servidor' if nome == 'microsoft' else 'instituicao'))
    return itens


def testar(item: Integracao) -> dict:
    estado = item.resumo()
    if estado['situacao'] != 'pronta':
        return {'ok': False, 'detalhe': estado['detalhe']}
    try:
        if item.id == 'email':
            c = config()
            with smtplib.SMTP(c.smtp_host, c.smtp_porta, timeout=5) as servidor:
                ok = servidor.noop()[0] == 250
        else:
            with httpx.Client(timeout=5, follow_redirects=False, trust_env=False) as cliente:
                with cliente.stream('GET', item.endereco) as resposta:
                    # Sem parâmetros, alguns provedores pedem o identificador do cliente com 400.
                    ok = 200 <= resposta.status_code < 400 or (
                        resposta.status_code in (401, 403) if item.id.startswith('suap') else resposta.status_code == 400)
    except (OSError, httpx.HTTPError, httpx.InvalidURL, ValueError, OverflowError):
        ok = False
    return {'ok': ok, 'detalhe': 'O serviço respondeu.' if ok else 'Não foi possível confirmar o serviço agora.'}
