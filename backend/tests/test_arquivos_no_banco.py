"""Hospedagem sem disco próprio: o arquivo volta do banco quando a pasta some."""
import shutil

from app import arquivos
from app.config import config

FID = 'ab' * 16


def test_arquivo_volta_do_banco_e_some_ao_apagar(app_cliente, monkeypatch):
    monkeypatch.setattr(config(), 'arquivos_no_banco', True)
    for perfil in (False, True):
        arquivos.gravar(FID, b'antes', perfil)
        arquivos.gravar(FID, b'imagem', perfil)
        shutil.rmtree(config().arquivos)
        assert arquivos.caminho(FID, perfil).read_bytes() == b'imagem'
        assert not arquivos.caminho(FID, not perfil).exists()
        arquivos.apagar(FID, perfil)
        assert not arquivos.caminho(FID, perfil).exists()


def test_com_disco_nada_vai_para_o_banco(app_cliente):
    arquivos.gravar(FID, b'imagem')
    shutil.rmtree(config().arquivos)
    assert not arquivos.caminho(FID).exists()
