"""Perfil de quem usa a plataforma, fora de um evento."""
import secrets

from fastapi import APIRouter, Depends, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse
from pydantic import Field
from sqlalchemy.orm import Session

from .. import arquivos, formatos
from ..db import sessao
from ..formularios import Campos
from ..limite import contar
from ..modelos import Pessoa
from ..seguranca import pessoa_atual
from .publicacoes import Foto, _foto

rota = APIRouter(prefix='/api/plataforma/conta', tags=['plataforma'])
DE_PERFIL = '/api/publicacoes/fotos/'


def foto(p: Pessoa) -> str | None:
    """Fora do evento a foto enviada abre por aqui, sem inscrever a pessoa em nenhum evento."""
    atual = formatos.foto_de(p)
    return f'/api/plataforma/conta/foto?v={atual[-8:]}' if atual and atual.startswith(DE_PERFIL) else atual


def resumo(p: Pessoa) -> dict:
    return {'id': p.id, 'nome': formatos.nome_de(p), 'email': p.email, 'foto': foto(p), 'matricula': p.matricula,
            'curso': p.curso, 'instituicao': p.instituicao, 'cidade': p.cidade, 'cor': p.cor, 'daInstituicao': p.tipo == 'suap'}


class Perfil(Campos):
    nome: str = Field(min_length=1, max_length=80)
    curso: str = Field('', max_length=200)
    instituicao: str = Field('', max_length=200)
    cidade: str = Field('', max_length=120)
    cor: str | None = Field(None, pattern=r'^#[0-9a-fA-F]{6}$', description='Cor da capa; ausente mantém.')
    foto: str | None = Field(None, max_length=2_000_000, description='Imagem nova; vazio tira; ausente mantém.')


@rota.get('')
def ver(p: Pessoa = Depends(pessoa_atual)):
    """Dados da conta de quem entrou."""
    return resumo(p)


@rota.put('')
async def salvar(d: Perfil, p: Pessoa = Depends(pessoa_atual), db: Session = Depends(sessao)):
    """Guarda nome, foto e vínculo. O que veio da instituição continua como ela informou."""
    contar('perfil-visual', str(p.id), 20, janela=600, msg='Muitas trocas seguidas. Espere uns minutos.')
    nome = ' '.join(d.nome.split())
    if not nome:
        raise HTTPException(422, 'Escreva seu nome.')
    antiga = p.foto_exibida
    if d.foto:
        dados = await run_in_threadpool(_foto, Foto(dados=d.foto))
        fid = secrets.token_hex(16)
        arquivos.gravar(fid, dados, perfil=True)
        p.foto_exibida = DE_PERFIL + fid
    elif d.foto == '':
        p.foto_exibida = None
    if d.cor:
        p.cor = d.cor.lower()
    p.nome_exibido = None if nome == p.nome else nome
    if p.tipo != 'suap':
        p.curso, p.instituicao, p.cidade = d.curso.strip() or None, d.instituicao.strip() or None, d.cidade.strip() or None
    db.commit()
    if antiga and antiga != p.foto_exibida and antiga.startswith(DE_PERFIL):
        arquivos.caminho(antiga.rsplit('/', 1)[1], perfil=True).unlink(missing_ok=True)
    return resumo(p)


@rota.get('/foto')
def abrir_foto(p: Pessoa = Depends(pessoa_atual)):
    """A foto enviada pela própria pessoa."""
    atual = p.foto_exibida or ''
    if not atual.startswith(DE_PERFIL):
        raise HTTPException(404)
    cam = arquivos.caminho(atual.rsplit('/', 1)[1], perfil=True)
    if not cam.exists():
        raise HTTPException(404)
    return FileResponse(cam, media_type='image/jpeg', headers={'Cache-Control': 'private, max-age=86400'})
