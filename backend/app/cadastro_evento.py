import re
from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select

from .modelos import CadastroEventoSuap, SuapEnvio, SuapSituacao


def pendentes():
    return select(SuapSituacao.pessoa_id).where(
        SuapSituacao.situacao == 'fora-do-evento',
        ~SuapSituacao.pessoa_id.in_(select(SuapEnvio.pessoa_id).where(SuapEnvio.alvo == 'evento')))


def estado(db, pessoa):
    if not db.scalar(pendentes().where(SuapSituacao.pessoa_id == pessoa.id).limit(1)):
        return None
    if db.get(CadastroEventoSuap, pessoa.id):
        return {'enviado': True}
    return {'enviado': False, 'nome': pessoa.nome_completo or pessoa.nome, 'email': pessoa.email or ''}


class DadosCadastro(BaseModel):
    nome: str = Field(min_length=2, max_length=200)
    email: EmailStr = Field(max_length=254)
    cpf: str = Field(max_length=18)
    perfil: Literal['Aluno', 'Servidor', 'Público Externo', 'Empresário', 'Bolsista']
    telefone: str = Field(default='', max_length=20)

    def normalizados(self):
        cpf = re.sub(r'[.\s-]', '', self.cpf)
        if not re.fullmatch(r'[0-9]{11}', cpf) or len(set(cpf)) == 1:
            raise HTTPException(422, 'Confira o CPF.')
        for tamanho in (9, 10):
            soma = sum(int(cpf[i]) * (tamanho + 1 - i) for i in range(tamanho))
            if (soma * 10 % 11) % 10 != int(cpf[tamanho]):
                raise HTTPException(422, 'Confira o CPF.')
        telefone = re.sub(r'[()\s-]', '', self.telefone)
        if telefone and not re.fullmatch(r'[0-9]{10,11}', telefone):
            raise HTTPException(422, 'Informe o telefone com DDD.')
        nome = self.nome.strip()
        if len(nome) < 2:
            raise HTTPException(422, 'Informe o nome completo.')
        return dict(nome=nome, cpf=cpf, email=str(self.email), perfil=self.perfil, telefone=telefone)
