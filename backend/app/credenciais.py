"""Credenciais privadas do evento e configuração efetiva de cada entrada."""
import json
import socket
from ipaddress import ip_address
from urllib.parse import urlsplit

import httpx
from fastapi import HTTPException
from sqlalchemy import select

from . import dominios, marca
from .config import config
from .evento_atual import evento_id
from .modelos import Credencial
from .seguranca import hash_token

try:
    from cryptography.fernet import Fernet, InvalidToken
except ImportError:
    Fernet = None


GOOGLE_AUTORIZAR = 'https://accounts.google.com/o/oauth2/v2/auth'
GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token'
GOOGLE_EU = 'https://openidconnect.googleapis.com/v1/userinfo'


# Endereços padrão de cada provedor. login.provedores.<nome> na marca troca qualquer um deles.
PADROES = {
    'microsoft': {
        'nome': 'Microsoft', 'tenant': 'common', 'escopo': 'openid email profile',
        'autorizar': 'https://login.microsoftonline.com/{tenant}/oauth2/v2.0/authorize',
        'token': 'https://login.microsoftonline.com/{tenant}/oauth2/v2.0/token',
        'perfil': 'https://graph.microsoft.com/oidc/userinfo',
    },
    'sigaa': {
        'nome': 'SIGAA', 'sigla': 'UFRN', 'escopo': '',
        'autorizar': 'https://autenticacao.info.ufrn.br/authz-server/oauth/authorize',
        'token': 'https://autenticacao.info.ufrn.br/authz-server/oauth/token',
        'perfil': 'https://api.info.ufrn.br/usuario/v1/usuarios/info',
    },
    'cafe': {'nome': 'CAFe', 'escopo': 'openid email profile', 'autorizar': '', 'token': '', 'perfil': ''},
}
PROVEDORES = ('suap', 'sigaa', 'cafe', 'google', 'microsoft')
ENDERECOS = ('autorizar', 'token', 'perfil')
ERRO_CHAVE = 'O servidor precisa de uma chave Fernet válida em ETAL_CHAVE_CREDENCIAIS.'


def cifra():
    chave = config().chave_credenciais
    if not chave:
        raise HTTPException(503, ERRO_CHAVE)
    if not Fernet:
        raise HTTPException(503, 'O servidor precisa do pacote cryptography para proteger as credenciais.')
    try:
        return Fernet(chave)
    except (ValueError, TypeError):
        raise HTTPException(503, ERRO_CHAVE) from None


def cifrar(nome, dados, f, dono=None):
    """dono: 'conta:<id>' nas chaves do perfil. O valor cifrado só abre no evento ou na conta em que foi gravado."""
    return f.encrypt(json.dumps([dono or evento_id(), nome, dados]).encode())


def abrir(linha, dono=None):
    f = cifra()
    try:
        de, nome, dados = json.loads(f.decrypt(linha.cifrada))
        if (de, nome) == (dono or evento_id(), linha.provedor):
            return dados
    except (InvalidToken, ValueError, TypeError):
        pass
    raise HTTPException(503, ERRO_CHAVE)


def _publico(ip):
    if not ip.is_global or ip.is_multicast or ip.is_reserved:
        return False
    return ip.version == 4 or not (ip.is_site_local or ip.ipv4_mapped or ip.sixtofour or ip.teredo)


def destino(url):
    """Fixa o IP público conferido, mantendo o nome original no Host e no certificado TLS."""
    try:
        u = urlsplit(url)
        if (u.scheme != 'https' or not u.hostname or u.username is not None or u.fragment or '#' in url
                or '\\' in url or not url.isascii() or any(ord(c) <= 32 or ord(c) == 127 for c in url)
                or u.port == 0 or dominios.nome_dns(u.hostname) != u.hostname):
            raise ValueError()
        endereco = httpx.URL(url)
        if endereco.host != u.hostname or endereco.port != (None if u.port == 443 else u.port):
            raise ValueError()
        ips = [ip_address(r[4][0]) for r in socket.getaddrinfo(u.hostname, u.port or 443, type=socket.SOCK_STREAM)]
        if not ips or any(not _publico(ip) for ip in ips):
            raise ValueError()
    except (ValueError, OSError, httpx.InvalidURL):
        raise HTTPException(422, 'Use um endereço HTTPS público da federação, sem IP nem credenciais.') from None
    return dict(url=endereco.copy_with(host=str(ips[0])), headers={'Host': endereco.netloc.decode()},
                extensions={'sni_hostname': u.hostname})


def instituicao(ajustes):
    sigla = ajustes.get('login', {}).get('instituicao') or marca.base()['login'].get('instituicao')
    return next((i for i in marca.instituicoes() if i['sistema'] == 'suap' and
                 (i['sigla'] == sigla if sigla else i['url'].rstrip('/') == marca.config_url())), None)


def provedor(nome: str) -> dict | None:
    """Configuração pública do provedor, ou None se não existe."""
    if nome not in PADROES:
        return None
    p = PADROES[nome] | (marca.marca()['login'].get('provedores', {}).get(nome) or {})
    return {k: v.replace('{tenant}', p.get('tenant', 'common')) if isinstance(v, str) else v for k, v in p.items()}


def obter(db, nome):
    plataforma = marca.entrada_da_plataforma()
    return _configurar(nome, None if plataforma else db.get(Credencial, nome), plataforma)


def todas(db, painel=False):
    plataforma = not painel and marca.entrada_da_plataforma()
    linhas = {} if plataforma else {c.provedor: c for c in db.scalars(select(Credencial))}
    return {nome: _configurar(nome, linhas.get(nome), plataforma) for nome in PROVEDORES}


def _configurar(nome, linha, plataforma):
    """Usa o conjunto inteiro do evento ou o do servidor, sem misturar segredos."""
    from .simulacao import completar

    c = config()
    local = abrir(linha) if linha else None
    if nome == 'suap':
        outra = None if plataforma else marca.suap_escolhido()
        if local:
            outra = instituicao(marca.ajustes())
            if not outra or outra['sigla'] != local['instituicao']:
                raise HTTPException(503, 'Confira a instituição da credencial SUAP.')
            base = outra['url'].rstrip('/')
            p = dict(autorizar=base + '/o/authorize/', token=base + '/o/token/', perfil=base + '/api/eu/')
        else:
            p = dict(autorizar=c.suap_authorize_url, token=c.suap_token_url, perfil=c.suap_userinfo_url)
        p.update(outra=outra, base=outra['url'] if outra else c.suap_api_url, escopo=c.suap_escopo)
    elif nome == 'google':
        p = dict(autorizar=GOOGLE_AUTORIZAR, token=GOOGLE_TOKEN, perfil=GOOGLE_EU)
    else:
        p = provedor(nome)
    if local:
        p.update(client_id=local['clientId'], client_secret=local['clientSecret'], api_key=local.get('apiKey'))
        if nome == 'cafe':
            p.update({k: local[k] for k in ENDERECOS})
    else:
        p.update(client_id=getattr(c, nome + '_client_id'), client_secret=getattr(c, nome + '_client_secret'),
                 api_key=c.sigaa_api_key if nome == 'sigaa' else '')
        if nome == 'suap' and outra:
            p.update(client_id='', client_secret='')
    p['versao'] = hash_token(linha.cifrada.decode()) if linha else None
    p['pronta'] = bool(p['client_id'] and all(p[k] for k in ENDERECOS) and (nome != 'sigaa' or p['api_key']))
    metodos = marca.metodos_de_entrada() if plataforma else marca.metodos()
    p['ligada'] = metodos['instituicao' if nome == 'suap' else nome]
    return completar(p)


def conferir(db, dados):
    p = obter(db, dados['nome'])
    if (not p['ligada'] or not p['pronta'] or p['versao'] != dados.get('versao')
            or ('codigo' in dados and p['simulada'])):
        raise HTTPException(403, 'A entrada mudou. Entre de novo.')
    return p
