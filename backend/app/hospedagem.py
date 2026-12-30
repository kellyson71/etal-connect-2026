"""Domínio próprio na Vercel, que só atende endereços cadastrados no projeto.

O cadastro só acontece depois que o DNS provou de quem é o domínio (dominios.diagnosticar). Fora da Vercel
(ETAL_VERCEL_PROJETO vazio) nada daqui roda: o Caddy emite o certificado na primeira visita."""
import logging

import httpx

from .config import config

API = 'https://api.vercel.com'
log = logging.getLogger(__name__)
SEM_LIBERAR = 'O DNS está certo. Falta a equipe do servidor liberar este endereço.'
FORA = 'O DNS está certo, mas não deu para ligar o endereço agora. Tentamos de novo em instantes.'
OCUPADO = 'O DNS está certo, mas este endereço está ligado a outro site. Retire-o de lá e confira de novo.'
PROVAR = 'Este endereço já esteve ligado a outro site. Crie também o registro TXT novo da lista.'
LIGANDO = 'O DNS está certo. O endereço está sendo ligado e deve abrir em alguns minutos.'


def em_uso() -> bool:
    return bool(config().vercel_projeto)


def _pedir(metodo: str, caminho: str, **dados) -> tuple[int, dict]:
    c = config()
    with httpx.Client(base_url=API, timeout=5, headers={'Authorization': f'Bearer {c.vercel_token}'}) as cliente:
        r = cliente.request(metodo, caminho, params={'teamId': c.vercel_equipe} if c.vercel_equipe else None, **dados)
    try:
        corpo = r.json()
    except ValueError:
        corpo = {}
    return r.status_code, corpo if isinstance(corpo, dict) else {}


def _dominio(nome: str) -> str:
    return f'/v9/projects/{config().vercel_projeto}/domains/{nome}'


def abre(nome: str) -> bool:
    """O endereço já responde por HTTPS, com certificado válido, e é este sistema que responde."""
    try:
        r = httpx.get(f'https://{nome}/api/plataforma', timeout=6, follow_redirects=False)
        corpo = r.json() if r.status_code == 200 else None
    except (httpx.HTTPError, ValueError):
        return False
    return isinstance(corpo, dict) and 'dominioBase' in corpo


def ligar(nome: str) -> tuple[bool, list[dict], str | None]:
    """Cadastra se for preciso e confere se abre: (cadastrou agora, registros que a Vercel ainda pede, o que falta)."""
    if not config().vercel_token:
        return False, [], None if abre(nome) else SEM_LIBERAR
    criou = False
    try:
        codigo, corpo = _pedir('GET', _dominio(nome))
        if codigo == 404:
            codigo, corpo = _pedir('POST', f'/v10/projects/{config().vercel_projeto}/domains', json={'name': nome})
            criou = codigo in (200, 201)
            if codigo == 409:  # outra conferência cadastrou no meio do caminho, ou é de outro projeto
                codigo, corpo = _pedir('GET', _dominio(nome))
                codigo = 409 if codigo == 404 else codigo
        if codigo not in (200, 201):
            log.warning('Vercel recusou um domínio: %s %s', codigo, (corpo.get('error') or {}).get('code'))
            return criou, [], OCUPADO if codigo == 409 else SEM_LIBERAR if codigo in (401, 403) else FORA
        if corpo.get('verified') is False:
            pedidos = corpo.get('verification') or []
            codigo, conferido = _pedir('POST', _dominio(nome) + '/verify')
            if codigo != 200 or not conferido.get('verified'):
                pedidos = [p for p in pedidos if p.get('type') == 'TXT' and p.get('domain') and p.get('value')]
                return criou, pedidos, PROVAR if pedidos else OCUPADO
    except httpx.HTTPError as erro:
        log.warning('Vercel não respondeu: %s', type(erro).__name__)
        return criou, [], FORA
    return criou, [], None if abre(nome) else LIGANDO


def tirar(nome: str | None) -> None:
    """Retira do projeto um domínio que este sistema cadastrou. O evento não espera nem falha por isso."""
    if not nome or not em_uso() or not config().vercel_token:
        return
    try:
        codigo, _ = _pedir('DELETE', _dominio(nome))
        if codigo not in (200, 404):
            log.warning('Vercel não retirou um domínio: %s', codigo)
    except httpx.HTTPError as erro:
        log.warning('Vercel não respondeu: %s', type(erro).__name__)
