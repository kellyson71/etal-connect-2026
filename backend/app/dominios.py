"""Endereço do evento, instruções para o DNS e autorização de certificados."""
import re
import secrets
from datetime import datetime
from typing import Protocol
from urllib.parse import urlsplit

import dns.exception
import dns.resolver
import idna

from .config import config
from .seguranca import agora


class Evento(Protocol):
    slug: str
    situacao: str
    dominio: str | None
    dominio_token: str | None
    dominio_situacao: str
    dominio_erro: str | None
    dominio_conferido_em: datetime | None


INTERNOS = {'localhost', 'local', 'internal', 'intranet', 'lan', 'home', 'localdomain', 'corp', 'arpa',
            'invalid', 'test', 'example', 'onion', 'private', 'alt'}
SLUG = re.compile('[a-z0-9-]{3,40}')


def nome_dns(valor: str) -> str:
    """Aceita somente o nome do host, inclusive com acentos ou ponto final."""
    try:
        nome = idna.encode(valor.strip(), uts46=True, std3_rules=True).decode().lower().removesuffix('.')
    except idna.IDNAError:
        raise ValueError('Informe só o domínio, sem https://, porta ou caminho.') from None
    fim = nome.split('.')[-1]
    if ('.' not in nome or fim in INTERNOS or not re.fullmatch(r'[a-z]{2,63}|xn--[a-z0-9-]+', fim)
            or len(nome) > 253):
        raise ValueError('Use um domínio público, como semana.escola.edu.br.')
    return nome


def _configurado(valor: str) -> str:
    try:
        return nome_dns(valor)
    except ValueError:
        return ''


def plataforma() -> str:
    return _configurado(urlsplit(config().url_publica).hostname or '')


def base() -> str:
    return _configurado(config().dominio_base)


def alvo() -> str:
    return _configurado(config().dominio_alvo) if config().dominio_alvo else plataforma()


def normalizar(valor: str) -> str:
    nome = nome_dns(valor)
    if len(nome) > 245:
        raise ValueError('O domínio é longo demais para criar o registro de confirmação.')
    if any(n and (nome == n or nome.endswith('.' + n)) for n in (plataforma(), base(), alvo())):
        raise ValueError('Este endereço é reservado para a plataforma.')
    return nome


def subdominio(nome: str) -> str | None:
    sufixo = base()
    if sufixo and nome.endswith('.' + sufixo):
        slug = nome[:-(len(sufixo) + 1)]
        if SLUG.fullmatch(slug):
            return slug
    return None


def autorizado(nome: str, evento: Evento | None) -> bool:
    """Só usa o cadastro. Nunca consulta o DNS durante a emissão do certificado."""
    if nome == plataforma() and nome:
        return True
    if not evento:
        return False
    slug = subdominio(nome)
    if slug:
        return evento.slug == slug and evento.situacao == 'publicado'
    return evento.dominio == nome and evento.dominio_situacao == 'conferido'


def trocar(evento: Evento, nome: str | None) -> None:
    if nome is not None:
        nome = normalizar(nome)
        if nome == evento.dominio and evento.dominio_token:
            return
    evento.dominio = nome
    evento.dominio_token = secrets.token_urlsafe(32) if nome else None
    evento.dominio_situacao = 'pendente'
    evento.dominio_conferido_em = evento.dominio_erro = None


def consultar(nome: str, tipo: str) -> list[str]:
    """Consulta absoluta, com tempo limitado. Falha do servidor é diferente de registro ausente."""
    try:
        resposta = dns.resolver.resolve(nome + '.', tipo, lifetime=3, search=False)
    except (dns.resolver.NoAnswer, dns.resolver.NXDOMAIN):
        return []
    if tipo == 'SOA':
        return [str(resposta.rrset.name).lower().rstrip('.')]
    if tipo == 'TXT':
        return [b''.join(r.strings).decode(errors='replace') for r in resposta]
    if tipo == 'CNAME':
        return [str(r.target).lower().rstrip('.') for r in resposta]
    return sorted({r.address for r in resposta})


def _relativo(nome: str) -> str:
    """Sugestão para a zona do domínio registrado, inclusive com.br e edu.br."""
    partes = nome.split('.')
    tamanho = 3 if len(partes[-1]) == 2 and partes[-2] in {
        'com', 'org', 'net', 'gov', 'edu', 'co', 'ac', 'gob', 'mil', 'jus', 'leg', 'escola', 'eng'
    } else 2
    return '.'.join(partes[:-tamanho]) or '@'


def _registro(tipo, nome, relativo, esperado, encontrado, certo, consultado):
    situacao = 'ok' if certo else 'diferente' if encontrado else 'falta'
    acao = 'confirmar que o endereço é seu' if tipo == 'TXT' else 'abrir a página do evento'
    if not consultado:
        frase = f'Crie este registro para {acao}.'
    elif certo:
        frase = 'Tudo certo com este registro.'
    elif encontrado:
        frase = f'O valor é diferente. Copie o valor indicado para {acao}.'
    else:
        frase = f'Ainda não encontramos o registro para {acao}. Se acabou de criar, aguarde e tente de novo.'
    return {'tipo': tipo, 'nome': nome, 'nomeRelativo': relativo, 'esperado': esperado,
            'encontrado': encontrado, 'situacao': situacao, 'detalhe': frase}


def registros(evento: Evento, consultar_dns=False) -> list[dict]:
    nome, token, destino = evento.dominio, evento.dominio_token, alvo()
    if not nome:
        return []
    relativo = _relativo(nome)
    txt = '_evento.' + nome
    cnames = consultar(nome, 'CNAME') if consultar_dns else []
    textos = consultar(txt, 'TXT') if consultar_dns else []
    # Uma instituição pode delegar uma zona inteira ao evento.
    if consultar_dns and not cnames and relativo != '@' and nome in consultar(nome, 'SOA'):
        relativo = '@'
    curto = '_evento' if relativo == '@' else '_evento.' + relativo
    apontamento = [_registro('CNAME', nome, relativo, destino, cnames,
                             bool(destino) and cnames == [destino], consultar_dns)]
    if consultar_dns and not cnames and relativo == '@' and destino:
        # Na raiz o provedor pode entregar os IPs diretamente. Não aceite IPs a mais.
        ips = consultar(nome, 'A')
        ipv6 = consultar(nome, 'AAAA')
        if ips or ipv6:
            esperados = consultar(destino, 'A')
            apontamento = [_registro('A', nome, '@', esperados, ips,
                                     bool(ips) and set(ips) == set(esperados), True)]
            if ipv6:
                esperados = consultar(destino, 'AAAA')
                apontamento.append(_registro('AAAA', nome, '@', esperados, ipv6, set(ipv6) == set(esperados), True))
    itens = [*apontamento, _registro('TXT', txt, curto, token, textos, bool(token) and token in textos, consultar_dns)]
    if not consultar_dns and evento.dominio_situacao == 'conferido':
        for item in itens:
            item.update(situacao='ok', detalhe='O endereço foi confirmado na última conferência.')
    return itens


def resumo(evento: Evento, itens=None) -> dict:
    return {'dominio': evento.dominio, 'situacao': evento.dominio_situacao, 'erro': evento.dominio_erro,
            'conferidoEm': evento.dominio_conferido_em, 'registros': registros(evento) if itens is None else itens}


def diagnosticar(evento: Evento) -> tuple[list[dict], str | None]:
    if not alvo():
        return [], 'Peça à equipe do servidor para configurar o endereço de destino.'
    try:
        itens = registros(evento, True)
    except (dns.exception.DNSException, OSError):
        return [], 'Não foi possível consultar os registros agora. Tente de novo em instantes.'
    erros = [r['tipo'] + ' — ' + r['detalhe'] for r in itens if r['situacao'] != 'ok']
    return itens, ' '.join(erros) or None


def registrar(evento: Evento, erro: str | None) -> None:
    evento.dominio_situacao = 'erro' if erro else 'conferido'
    evento.dominio_erro = erro
    evento.dominio_conferido_em = None if erro else agora()
