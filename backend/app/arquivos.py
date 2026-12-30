"""Materiais das atividades em disco (pasta ETAL_ARQUIVOS). O banco guarda nome, tipo e tamanho; o conteúdo fica num
arquivo com o id. Assim a API entrega o material em partes, sem carregar o arquivo inteiro na memória (cem pessoas
baixando os slides no fim de uma palestra não derrubam o servidor). Materiais antigos, guardados dentro do banco,
passam para o disco na primeira vez que são abertos.
Com ETAL_ARQUIVOS_NO_BANCO=1, o disco é só uma cópia rápida: o que falta nele volta do banco."""
import os
import re
import tempfile
from pathlib import Path

from sqlalchemy import LargeBinary, bindparam, text

from .config import config
from .evento_atual import PADRAO, evento_id


def pasta(perfil=False) -> Path:
    p = Path(config().arquivos)
    if perfil:
        p = p / 'perfis'
    elif evento_id() != PADRAO:
        p = p / str(evento_id())
    p.mkdir(parents=True, exist_ok=True)
    return p


def caminho(arquivo_id: str, perfil=False) -> Path:
    if not re.fullmatch(r'[0-9a-f]{32}', arquivo_id):
        raise ValueError('id de arquivo inválido')
    destino = pasta(perfil) / arquivo_id
    if config().arquivos_no_banco and not destino.exists():
        from .db import engine
        with engine.connect() as con:
            dados = con.execute(text('SELECT dados FROM arquivos_guardados WHERE chave = :c'), {'c': _chave(arquivo_id, perfil)}).scalar()
        if dados is not None:
            _no_disco(destino, bytes(dados))
    return destino


def _chave(arquivo_id: str, perfil=False) -> str:
    return f"{'perfis' if perfil else evento_id()}/{arquivo_id}"


def gravar(arquivo_id: str, dados: bytes, perfil=False) -> None:
    if not re.fullmatch(r'[0-9a-f]{32}', arquivo_id):
        raise ValueError('id de arquivo inválido')
    if config().arquivos_no_banco:
        from .db import engine
        with engine.begin() as con:
            con.execute(text('DELETE FROM arquivos_guardados WHERE chave = :c'), {'c': _chave(arquivo_id, perfil)})
            con.execute(text('INSERT INTO arquivos_guardados (chave, dados) VALUES (:c, :d)').bindparams(bindparam('d', type_=LargeBinary)),
                        {'c': _chave(arquivo_id, perfil), 'd': dados})
    _no_disco(pasta(perfil) / arquivo_id, dados)


def apagar(arquivo_id: str, perfil=False) -> None:
    if config().arquivos_no_banco:
        from .db import engine
        with engine.begin() as con:
            con.execute(text('DELETE FROM arquivos_guardados WHERE chave = :c'), {'c': _chave(arquivo_id, perfil)})
    caminho(arquivo_id, perfil).unlink(missing_ok=True)


def _no_disco(destino: Path, dados: bytes) -> None:
    """Grava num temporário e troca de uma vez: nunca fica um arquivo pela metade."""
    fd, tmp = tempfile.mkstemp(dir=destino.parent, prefix='.envio-')
    with os.fdopen(fd, 'wb') as f:
        f.write(dados)
    os.replace(tmp, destino)
