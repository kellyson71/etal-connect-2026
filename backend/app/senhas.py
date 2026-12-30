"""Conta com e-mail e senha: a que a pessoa cria no cadastro do evento e usa em qualquer evento da plataforma.

Sem confirmar o e-mail, a conta é só de participante (seguranca._chaves). Quando o dono do endereço o comprova por outro
caminho, a senha criada antes disso deixa de valer (seguranca.registrar_entrada)."""
import hashlib
import secrets
import time

from fastapi import HTTPException, Request
from itsdangerous import BadSignature, URLSafeSerializer
from pydantic import Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import config
from .limite import anotar, barrar_se_passou, ip_de
from .modelos import Pessoa

MINIMO = 8
SENHA = dict(min_length=MINIMO, max_length=200, json_schema_extra={'format': 'password'})
JA_TEM = 'Este e-mail já tem conta. Entre com a senha dela.'


def campo(padrao=..., **k):
    return Field(padrao, description=f'Senha da conta, com {MINIMO} caracteres ou mais. Só o resumo é gravado.', **SENHA, **k)


def _resumo(senha: str, sal: bytes) -> bytes:
    return hashlib.scrypt(senha.encode(), salt=sal, n=2**14, r=8, p=1, dklen=32)


def gerar(senha: str) -> str:
    sal = secrets.token_bytes(16)
    return f'scrypt${sal.hex()}${_resumo(senha, sal).hex()}'


def confere(senha: str, guardada: str | None) -> bool:
    """Sem senha guardada faz a mesma conta, para o tempo de resposta não dizer se o e-mail existe."""
    _, sal, resumo = (guardada or f'scrypt${"00" * 16}${"00" * 32}').split('$')
    return secrets.compare_digest(_resumo(senha, bytes.fromhex(sal)).hex(), resumo) and bool(guardada)


def por_email(db: Session, email: str) -> Pessoa | None:
    return db.scalar(select(Pessoa).where(Pessoa.email == email.lower()))


def conferir(db: Session, request: Request, email: str, senha: str) -> Pessoa | None:
    """A pessoa, se a senha está certa. Os limites contam só as erradas, por e-mail e por rede."""
    email, ip = email.lower(), ip_de(request)
    barrar_se_passou('senha', email, 8, janela=300, msg='Muitas tentativas com este e-mail. Espere uns minutos.')
    barrar_se_passou('senha-errada-ip', ip, config().teto_rede_senha_errada,
                     msg='Muitas senhas erradas a partir desta rede. Espere um minuto.')
    p = por_email(db, email)
    if confere(senha, p.senha_hash if p and p.tipo in ('visitante', 'suap') else None):
        return p
    anotar('senha', email)
    anotar('senha-errada-ip', ip)
    return None


def criar_ou_entrar(db: Session, request: Request, nome: str, email: str, senha: str, **dados) -> Pessoa:
    """Conta nova, ou a que já existe quando a senha é a dela. Quem chama grava."""
    if por_email(db, email):
        p = conferir(db, request, email, senha)
        if not p:
            raise HTTPException(409, JA_TEM)
        return p
    return Pessoa(tipo='visitante', email=email.lower(), nome=nome.strip(), senha_hash=gerar(senha), **dados)


def _links():
    return URLSafeSerializer(config().segredo, salt='nova-senha')


def _estado(p: Pessoa) -> str:
    return hashlib.sha256((p.senha_hash or '').encode()).hexdigest()[:16]


def link(p: Pessoa, minutos: int, comprova: bool) -> str:
    """Código para criar outra senha. Vale uma vez: depois da troca, o estado da senha é outro.
    comprova: foi para a caixa de entrada da pessoa, e usar o link confirma o e-mail."""
    return _links().dumps({'p': p.id, 's': _estado(p), 'e': p.email, 'c': comprova, 'ate': int(time.time()) + minutos * 60})


def abrir_link(db: Session, t: str) -> tuple[Pessoa, bool]:
    try:
        d = _links().loads(t)
    except BadSignature:
        d = None
    p = db.get(Pessoa, d['p']) if d and d['ate'] > time.time() else None
    if not p or p.email != d['e'] or _estado(p) != d['s']:
        raise HTTPException(410, 'Este link venceu ou já foi usado. Peça outro.')
    return p, d['c']
