"""Dados para o crachá e a lista do evento. Nunca identificam uma conta."""
import re
from datetime import date
from typing import Literal

from fastapi import HTTPException
from pydantic import EmailStr, Field, StrictBool, field_validator
from sqlalchemy import func, or_

from . import formatos
from .evento_atual import atual
from .formularios import Campos
from .modelos import Participacao, Pessoa


class CamposInscricao(Campos):
    email: StrictBool = True
    matricula: StrictBool = True
    curso: StrictBool = True
    instituicao: StrictBool = True
    telefone: StrictBool = False
    idade: StrictBool = False
    nascimento: StrictBool = False
    nacionalidade: StrictBool = False
    cidade: StrictBool = False
    genero: StrictBool = False
    escolaridade: StrictBool = False


# DDDs em uso no Brasil (Anatel).
DDDS = {11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38, 41, 42, 43, 44, 45, 46, 47, 48,
        49, 51, 53, 54, 55, 61, 62, 63, 64, 65, 66, 67, 68, 69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85, 86, 87, 88, 89,
        91, 92, 93, 94, 95, 96, 97, 98, 99}


class DadosInscricao(Campos):
    email: EmailStr | None = Field(None, max_length=254)
    matricula: str | None = Field(None, max_length=40)
    curso: str | None = Field(None, max_length=200)
    instituicao: str | None = Field(None, max_length=200)
    telefone: str | None = Field(None, max_length=24)
    idade: int | None = Field(None, ge=1, le=120)
    nascimento: str | None = None
    nacionalidade: str | None = Field(None, max_length=80)
    cidade: str | None = Field(None, max_length=120)
    genero: Literal['Feminino', 'Masculino', 'Não binário', 'Outro', 'Prefiro não dizer'] | None = None
    escolaridade: Literal['Ensino fundamental', 'Ensino médio', 'Ensino técnico', 'Ensino superior', 'Pós-graduação'] | None = None

    @field_validator('*', mode='before')
    @classmethod
    def vazio(cls, valor):
        return None if isinstance(valor, str) and not valor.strip() else valor

    @field_validator('telefone')
    @classmethod
    def com_ddd(cls, valor):
        """Número do Brasil tem DDD que existe e 8 ou 9 dígitos. O de outro país só precisa ter tamanho de telefone."""
        if valor and valor.startswith('+'):
            n = re.sub(r'\D', '', valor)
            if n.startswith('55') and not (len(n) in (12, 13) and int(n[2:4]) in DDDS and (len(n) == 12 or n[4] == '9')):
                raise ValueError('Confira o telefone, com DDD.')
            if not 8 <= len(n) <= 15:
                raise ValueError('Confira o telefone.')
        return valor

    @field_validator('nascimento')
    @classmethod
    def data_possivel(cls, valor):
        try:
            if valor is None or date(1900, 1, 1) <= date.fromisoformat(valor) <= date.today():
                return valor
        except ValueError:
            pass
        raise ValueError('Confira a data de nascimento.')


PADRAO = CamposInscricao().model_dump()
ROTULOS = {'email': 'e-mail', 'matricula': 'matrícula', 'curso': 'curso', 'instituicao': 'instituição',
           'telefone': 'telefone', 'idade': 'idade', 'nascimento': 'data de nascimento', 'nacionalidade': 'nacionalidade',
           'cidade': 'cidade', 'genero': 'gênero', 'escolaridade': 'escolaridade'}
# O que quem só ajuda no dia pode ver. O resto fica com a organização.
NO_DIA = {'matricula', 'curso', 'instituicao'}


def campos():
    return PADRAO | atual.get().inscricao.get('campos', {})


def da_conta(p):
    return dict(nome=formatos.nome_de(p), email=p.email, matricula=p.matricula or p.matricula_informada,
                curso=p.curso, instituicao=p.instituicao)


def complementos(e, p, dados, formulario=False):
    if 'campos' not in e.inscricao:
        if formulario:
            return {k: v for k, v in dados.model_dump().items() if PADRAO[k] and v}
        return {}
    conta = da_conta(p)
    pedidos = [k for k, ligado in e.inscricao['campos'].items() if ligado and not conta.get(k)]
    faltas = [ROTULOS[k] for k in pedidos if not getattr(dados, k)]
    if not conta['nome'].strip():
        faltas.insert(0, 'nome')
    if faltas:
        raise HTTPException(422, 'Falta informar: ' + ', '.join(faltas))
    return {k: getattr(dados, k) for k in pedidos}


def visiveis(p, parte, organiza=True):
    conta = da_conta(p)
    if 'campos' not in atual.get().inscricao:
        conta['matricula'] = p.matricula
    dados = {k: conta.get(k) or parte.dados.get(k) for k, ligado in campos().items() if ligado}
    if not organiza:
        dados = {k: v if k in NO_DIA else None for k, v in dados.items()}
    return dict(id=p.id, nome=conta['nome'], **dados)


def busca(q, organiza=True):
    colunas = [Pessoa.nome, Pessoa.nome_exibido]
    ativos = campos()
    if ativos['matricula']:
        fontes = [Pessoa.matricula]
        if 'campos' in atual.get().inscricao:
            fontes.append(Pessoa.matricula_informada)
        colunas.append(func.coalesce(*fontes, Participacao.dados['matricula'].as_string()))
    if ativos['email'] and organiza:
        colunas.append(func.coalesce(Pessoa.email, Participacao.dados['email'].as_string()))
    return or_(*(c.icontains(q.strip(), autoescape=True) for c in colunas))


def filtrar_colunas(linhas, cab):
    """Aplica os campos desligados também às planilhas antigas."""
    ativos = campos()
    indices = [i for i, k in enumerate(cab) if ativos.get(k, True)]
    return [[linha[i] for i in indices] for linha in linhas], [cab[i] for i in indices]
