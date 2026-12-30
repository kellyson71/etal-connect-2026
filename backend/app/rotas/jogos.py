"""Chaves do ETAL 2026. Só a organização pode registrar e corrigir resultados."""
import json
import re
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..db import sessao
from ..modelos import ResultadoJogo
from ..seguranca import organizacao

rota = APIRouter(prefix='/api', tags=['campeonatos'])
CHAVES = json.loads((Path(__file__).resolve().parents[1] / 'chaves_2026.json').read_text())
REFERENCIA = re.compile(r'^(venc\.|perd\.|\d+º) (.+)$')


def vaga(texto, anteriores):
    ref = REFERENCIA.fullmatch(texto)
    if not ref:
        return texto
    tipo, origem = ref.groups()
    partida = anteriores[origem]
    ordem = partida['resultado']
    if not ordem:
        return None
    if tipo == 'perd.':
        return next(nome for nome in partida['opcoes'] if nome != ordem[0])
    return ordem[0 if tipo == 'venc.' else int(tipo[:-1]) - 1]


def montar(jogo, resultados):
    blocos = []
    anteriores = {}
    for bloco in CHAVES[jogo]:
        partidas = []
        for nome, hora, *duelo in bloco['partidas']:
            vagas = duelo[0] if isinstance(duelo[0], list) else duelo
            opcoes = [vaga(v, anteriores) for v in vagas]
            chave = nome.replace('Semifinal ', 'S').split(' · ')[0]
            quantidade = 1
            if jogo == 'bomberman' and chave != 'Final':
                quantidade = 4
            if jogo == 'smash' and chave.startswith('Grupo'):
                quantidade = 2
            ordem = resultados.get(chave, [])
            partida = dict(id=chave, nome=nome, hora=hora, vagas=vagas, opcoes=opcoes, quantidade=quantidade,
                           resultado=ordem if None not in opcoes and set(ordem).issubset(opcoes) else [])
            anteriores[chave] = partida
            partidas.append(partida)
        blocos.append({**bloco, 'partidas': partidas})
    return blocos


def registro(db, jogo):
    from ..evento_atual import PADRAO, evento_id
    if evento_id() != PADRAO or jogo not in CHAVES:
        raise HTTPException(404, 'Jogo não encontrado.')
    return db.get(ResultadoJogo, '2026/' + jogo)


@rota.get('/jogos/{jogo}/chave')
def chave(jogo: str, db: Session = Depends(sessao)):
    """Mostra confrontos, classificados e resultados publicados para a modalidade."""
    r = registro(db, jogo)
    return {'versao': r.versao if r else 0, 'blocos': montar(jogo, r.partidas if r else {})}


class Escolha(BaseModel):
    versao: int = Field(ge=0)
    classificados: list[str] = Field(max_length=4)


@rota.put('/org/jogos/{jogo}/partidas/{partida}', dependencies=[Depends(organizacao)])
def escolher(jogo: str, partida: str, escolha: Escolha, db: Session = Depends(sessao)):
    """Registra a ordem dos classificados ou desfaz o resultado. Requer a versão atual da chave."""
    r = registro(db, jogo)
    conflito = HTTPException(409, 'A chave mudou em outro aparelho. Confira os resultados atualizados.')
    if escolha.versao != (r.versao if r else 0):
        raise conflito
    resultados = dict(r.partidas) if r else {}
    linhas = [p for b in montar(jogo, resultados) for p in b['partidas']]
    alvo = next((p for p in linhas if p['id'] == partida), None)
    if not alvo:
        raise HTTPException(404, 'Partida não encontrada.')
    nomes = escolha.classificados
    if nomes and (len(nomes) != alvo['quantidade'] or len(set(nomes)) != len(nomes)
                  or None in alvo['opcoes'] or not set(nomes).issubset(alvo['opcoes'])):
        raise HTTPException(422, 'Confira os classificados e as vagas da partida.')
    if nomes == alvo['resultado']:
        return chave(jogo, db)
    resultados[partida] = nomes
    # Uma troca de adversário invalida a partida que já foi disputada, inclusive se seu vencedor continua na chave.
    alteradas = {partida}
    for p in linhas:
        if any(ref and ref[2] in alteradas for ref in map(REFERENCIA.fullmatch, p['vagas'])):
            resultados.pop(p['id'], None)
            alteradas.add(p['id'])
    versao = escolha.versao + 1
    if r:
        gravadas = db.execute(update(ResultadoJogo).where(ResultadoJogo.jogo == r.jogo,
            ResultadoJogo.versao == escolha.versao).values(versao=versao, partidas=resultados))
        if not gravadas.rowcount:
            raise conflito
    else:
        db.add(ResultadoJogo(jogo='2026/' + jogo, versao=versao, partidas=resultados))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise conflito
    return {'versao': versao, 'blocos': montar(jogo, resultados)}
