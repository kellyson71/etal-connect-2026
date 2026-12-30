"""Configurações do evento (painel da organização → Configurações): nome, logo, cor, formas de entrar e módulos.

Os ajustes ficam no banco (tabela eventos) e valem por cima do marca.json, na API (marca.marca()) e no app,
que os lê em /api/marca ao abrir (prototipo/marca-ajustes.js). Só entram os campos da lista abaixo: o resto da marca
continua vindo do arquivo."""
import base64
import binascii
import io
import re
import secrets
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy.orm import Session

from .. import arquivos, marca
from ..db import sessao
from ..formularios import travar
from ..perfil import IMAGEM_ENVIADA, Perfil
from ..modelos import Arquivo, Credencial, Evento, Pessoa
from ..evento_atual import atual, evento_id
from ..seguranca import agora, organizacao

publica = APIRouter(prefix='/api/marca', tags=['público'])
rota = APIRouter(prefix='/api/org/configuracoes', tags=['organização'], dependencies=[Depends(organizacao)])

LOGO_MAX = 2 * 1024 * 1024
LOGO_LADO = 512
FOTO_LADO = 1600
COR = r'^#[0-9a-fA-F]{6}$'
# imagem do próprio app, logo enviada pelo painel ou endereço https
IMAGEM = r'^(assets/[\w./-]+\.(svg|png|jpe?g|webp)|/api/marca/logo/[0-9a-f]{32}|https://[\w.-]+(/[\w./%-]*)?)$'


class _Base(BaseModel):
    model_config = ConfigDict(extra='forbid')


class App(_Base):
    nome: str | None = Field(default=None, min_length=2, max_length=40, description='Nome do app, como "ETAL Connect".')
    curto: str | None = Field(default=None, min_length=2, max_length=20, description='Nome curto, embaixo do ícone.')
    palavra: str | None = Field(default=None, min_length=1, max_length=20, description='Palavra em destaque no topo.')
    complemento: str | None = Field(default=None, max_length=20, description='Palavra ao lado, mais leve.')
    cor: str | None = Field(default=None, pattern=COR, description='Cor principal, #rrggbb.')
    cor2: str | None = Field(default=None, pattern=r'^(#[0-9a-fA-F]{6})?$', description='Cor secundária, #rrggbb. Vazia: acompanha a principal.')
    icone: str | None = Field(default=None, pattern=IMAGEM, description='Logo do app (aba, topo dos painéis).')

    @field_validator('nome', 'curto', 'palavra', 'complemento')
    @classmethod
    def _limpa(cls, v):
        return ' '.join(v.split()) if v is not None else v


class Metodos(_Base):
    instituicao: bool | None = None
    email: bool | None = None
    google: bool | None = None
    microsoft: bool | None = None
    sigaa: bool | None = None
    cafe: bool | None = None
    formulario: bool | None = Field(default=None, description='Inscrição só com o formulário, sem conta, junto com os logins ligados.')


class Login(_Base):
    metodos: Metodos | None = None
    instituicao: str | None = Field(default=None, max_length=20, description='Sigla em instituicoes.json: de onde é o login institucional do evento.')

    @field_validator('instituicao')
    @classmethod
    def _conhecida(cls, v):
        if v and not any(i['sigla'] == v for i in marca.instituicoes()):
            raise ValueError('Instituição fora da lista.')
        return v or None


class Modulos(_Base):
    mapa: bool | None = None
    campeonatos: bool | None = None
    publicacoes: bool | None = None
    avaliacoes: bool | None = None
    suap: bool | None = None


class Visual(_Base):
    horizonte: str | None = Field(default=None, pattern=r'^(serra|campus)$|' + IMAGEM[1:])


class Suap(_Base):
    evento: int | None = Field(None, gt=0, le=2_147_483_647)


class Caixa(_Base):
    """Centro e largura, na folha de 1024 por 1440."""
    x: int = Field(ge=0, le=1024)
    y: int = Field(ge=0, le=1440)
    l: int = Field(ge=40, le=1024)


class CaixaFoto(Caixa):
    forma: Literal['redonda', 'quadrada', 'reta'] = 'redonda'


class CaixaTexto(Caixa):
    a: int = Field(ge=24, le=1440)
    cor: str = Field('#141b2b', pattern=COR)
    lado: Literal['centro', 'esquerda'] = 'centro'


class Posicoes(_Base):
    """O que falta não aparece no crachá."""
    foto: CaixaFoto | None = None
    nome: CaixaTexto | None = None
    linha: CaixaTexto | None = None
    qr: Caixa | None = None


class ArteEnviada(_Base):
    arte: str = Field(pattern=IMAGEM_ENVIADA)
    posicoes: Posicoes | None = None


class Cracha(_Base):
    modelo: Literal['classico', 'cheio', 'limpo', 'retrato', 'proprio'] | None = None
    arte: str | None = Field(None, pattern=IMAGEM_ENVIADA, description='Fundo pronto, sem os dados da pessoa.')
    posicoes: Posicoes | None = None
    minha: ArteEnviada | None = Field(None, description='A arte da organização, guardada ao testar outro modelo.')


class Ajustes(_Base):
    cracha: Cracha | None = None
    suap: Suap | None = None
    app: App | None = None
    login: Login | None = None
    modulos: Modulos | None = None
    visual: Visual | None = None
    perfil: Perfil | None = None


def _vazios_fora(d):
    if isinstance(d, dict):
        d = {k: _vazios_fora(v) for k, v in d.items()}
        return {k: v for k, v in d.items() if v not in (None, {})}
    return d


def _resumo(m: dict) -> dict:
    """O que a tela de configurações mostra, da marca em uso."""
    a = m['app']
    return {'app': {k: a.get(k) for k in ('nome', 'curto', 'palavra', 'complemento', 'cor', 'cor2', 'icone')},
            'login': {'metodos': marca.PADRAO_METODOS | m['login'].get('metodos', {}), 'instituicao': m['login'].get('instituicao')},
            'modulos': {'mapa': True, 'campeonatos': True, 'publicacoes': True, 'avaliacoes': True, 'suap': True} | m.get('modulos', {}),
            'cracha': m.get('cracha', {}),
            'visual': {'horizonte': m.get('visual', {}).get('horizonte')},
            'perfil': m.get('perfil') or marca.PERFIL}


def carregar(db: Session) -> None:
    """Na subida da API: passa a valer o que a organização salvou."""
    c = db.get(Evento, evento_id())
    marca.usar_ajustes(c.ajustes if c else {})


@publica.get('', summary='Ajustes da marca feitos no painel')
def ajustes_publicos(db: Session = Depends(sessao)):
    """O que a organização mudou em Configurações do evento, para o app aplicar por cima da marca ao abrir."""
    c = db.get(Evento, evento_id())
    m = marca.do_evento(c)
    ajustes = {k: v for k, v in c.ajustes.items() if k != 'hospedado'} | {'evento': m['evento']} if c.padrao else m
    return {'ajustes': ajustes, 'atualizadoEm': c.atualizado_em.isoformat()}


@publica.get('/logo/{fid}', summary='Logo enviada pela organização')
def logo(fid: str, db: Session = Depends(sessao)):
    """A logo do evento enviada no painel. Aberta, porque aparece na tela de entrada."""
    try:
        cam = arquivos.caminho(fid)
    except ValueError:
        raise HTTPException(404)
    if not cam.exists() or db.get(Arquivo, fid):
        raise HTTPException(404)
    with cam.open('rb') as imagem:
        inicio = imagem.read(8)
    tipo = 'image/png' if inicio == b'\x89PNG\r\n\x1a\n' else 'image/jpeg' if inicio.startswith(b'\xff\xd8\xff') else None
    if not tipo:
        raise HTTPException(404)
    return FileResponse(cam, media_type=tipo, headers={'Cache-Control': 'public, max-age=86400'})


@rota.get('', summary='Configurações do evento')
def ler(db: Session = Depends(sessao)):
    """A marca do arquivo, os ajustes salvos e o resultado, campo a campo."""
    c = db.get(Evento, evento_id())
    # O painel devolve estes campos no PUT. O ponto no mapa é da edição do evento e a presença tem a rota dela.
    ajustes = {k: v for k, v in c.ajustes.items() if k not in ('lugar', 'link', 'hospedado', 'presenca')}
    return {'arquivo': _resumo(marca.base() if c.padrao else marca.do_evento(c)), 'ajustes': ajustes, 'emUso': _resumo(marca.marca()),
            'atualizadoEm': c.atualizado_em.isoformat() if c else None}


@rota.put('', summary='Salvar as configurações do evento')
def salvar(a: Ajustes, eu: Pessoa = Depends(organizacao), db: Session = Depends(sessao)):
    """Troca os ajustes inteiros (o que não vier volta ao valor do arquivo). Vale na hora para a API e no app na
    próxima vez que ele abrir."""
    dados = _vazios_fora(a.model_dump(exclude_none=True))
    c = travar(db)
    if c.ajustes.get('login', {}).get('instituicao') != dados.get('login', {}).get('instituicao'):
        credencial = db.get(Credencial, 'suap')
        if credencial:
            db.delete(credencial)
    if 'suap' not in a.model_fields_set and 'suap' in c.ajustes:
        dados['suap'] = c.ajustes['suap']
    if 'cracha' not in a.model_fields_set and 'cracha' in c.ajustes:
        dados['cracha'] = c.ajustes['cracha']
    if 'perfil' not in a.model_fields_set and 'perfil' in c.ajustes:  # o painel anterior não conhece esta parte
        dados['perfil'] = c.ajustes['perfil']
    # o ponto no mapa e o endereço são dos dados do evento, não desta tela
    dados.update({k: c.ajustes[k] for k in ('lugar', 'link', 'hospedado') if k in c.ajustes})
    if 'presenca' in c.ajustes:
        dados['presenca'] = c.ajustes['presenca']
    c.ajustes, c.atualizado_em, c.atualizado_por = dados, agora(), eu.id
    db.add(c)
    db.commit()
    atual.get().ajustes = dados
    if c.padrao:
        marca.usar_ajustes(dados)
    return ler(db)


class RegrasDaPresenca(_Base):
    qr: Literal['muda', 'fixo', 'cracha'] = Field(description='muda: o QR troca na tela; fixo: um QR só; cracha: a equipe lê o crachá.')
    passo: int = Field(15, ge=10, le=300, description='Segundos entre um QR e o próximo.')
    carencia: int = Field(5, ge=1, le=60, description='Minutos para entrar na conta depois de escanear.')


@rota.put('/presenca', summary='Como a presença funciona no evento')
def salvar_presenca(r: RegrasDaPresenca, eu: Pessoa = Depends(organizacao), db: Session = Depends(sessao)):
    """Vale na hora: as telas de QR abertas passam a usar o modo novo na próxima troca."""
    c = travar(db)
    dados = {**c.ajustes, 'presenca': r.model_dump()}
    c.ajustes, c.atualizado_em, c.atualizado_por = dados, agora(), eu.id
    db.commit()
    atual.get().ajustes = dados
    if c.padrao:
        marca.usar_ajustes(dados)
    return r


class Logo(_Base):
    dados: str = Field(max_length=3_000_000, description='Imagem em data URL (PNG, JPG ou WebP), até 2 MB.')


def _refazer(dados: str, foto: bool = False) -> bytes:
    from PIL import Image, ImageOps, UnidentifiedImageError
    cab, _, b64 = dados.partition(',')
    if not cab.startswith('data:image/') or ';base64' not in cab:
        raise HTTPException(400, 'Envie uma imagem PNG, JPG ou WebP.')
    try:
        bruto = base64.b64decode(b64, validate=True)
    except (binascii.Error, ValueError):
        raise HTTPException(400, 'Imagem corrompida.')
    if len(bruto) > LOGO_MAX:
        raise HTTPException(413, 'Imagem grande demais (até 2 MB).')
    try:
        img = Image.open(io.BytesIO(bruto))
        if img.format not in {'JPEG', 'PNG', 'WEBP'}:
            raise HTTPException(400, 'Use PNG, JPG ou WebP.')
        img = (ImageOps.exif_transpose(img) if foto else img).convert('RGBA')
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise HTTPException(400, 'Não é uma imagem válida.')
    lado = FOTO_LADO if foto else LOGO_LADO
    img.thumbnail((lado, lado))
    saida = io.BytesIO()
    if foto:
        fundo = Image.new('RGB', img.size, 'white')
        fundo.paste(img, mask=img.getchannel('A'))
        fundo.save(saida, 'JPEG', quality=88, optimize=True)
    else:
        img.save(saida, 'PNG', optimize=True)
    return saida.getvalue()


@rota.post('/logo', summary='Enviar a logo do evento')
async def enviar_logo(l: Logo):
    """Guarda a logo (refeita em PNG, até 512 px, sem metadados) e devolve o endereço para salvar em app.icone."""
    png = await run_in_threadpool(_refazer, l.dados)
    fid = secrets.token_hex(16)
    await run_in_threadpool(arquivos.gravar, fid, png)
    return {'url': f'/api/marca/logo/{fid}'}


@rota.post('/imagem', summary='Enviar uma foto do evento')
async def enviar_imagem(l: Logo):
    """Foto de atividade, de palestrante ou arte do crachá: refeita em JPG, até 1600 px, sem metadados."""
    jpg = await run_in_threadpool(_refazer, l.dados, True)
    fid = secrets.token_hex(16)
    await run_in_threadpool(arquivos.gravar, fid, jpg)
    return {'url': f'/api/marca/logo/{fid}'}
