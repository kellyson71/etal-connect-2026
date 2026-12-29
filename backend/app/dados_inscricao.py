"""Dados para o crachá e a lista do evento. Nunca identificam uma conta."""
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


class DadosInscricao(Campos):
    email: EmailStr | None = Field(None, max_length=254)
    matricula: str | None = Field(None, max_length=40)
    curso: str | None = Field(None, max_length=200)
    instituicao: str | None = Field(None, max_length=200)
    telefone: str | None = Field(None, max_length=24)

    @field_validator('email', mode='before')
    @classmethod
    def vazio(cls, valor):
        return None if isinstance(valor, str) and not valor.strip() else valor


PADRAO = CamposInscricao().model_dump()
ROTULOS = {'email': 'e-mail', 'matricula': 'matrícula', 'curso': 'curso', 'instituicao': 'instituição',
           'telefone': 'telefone'}


def campos():
    return atual.get().inscricao.get('campos', PADRAO)


def da_conta(p):
    return dict(nome=formatos.nome_de(p), email=p.email, matricula=p.matricula or p.matricula_informada,
                curso=p.curso, instituicao=p.instituicao)


def complementos(e, p, dados):
    if 'campos' not in e.inscricao:
        if p.tipo == 'avulsa':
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
        for k in ('email', 'telefone'):
            if k in dados:
                dados[k] = None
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
