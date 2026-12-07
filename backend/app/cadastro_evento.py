import re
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


def perfil_suap(p) -> str:
    """Perfil para a importação do SUAP (Aluno, Servidor, Público Externo, Empresário ou Bolsista), deduzido da conta."""
    if p.tipo != 'suap':
        return 'Público Externo'
    return 'Aluno' if len(p.matricula or '') >= 10 else 'Servidor'  # matrícula de aluno tem 14 dígitos; SIAPE, 7


class DadosCadastro(BaseModel):
    """Só o CPF: nome, e-mail e perfil vêm da conta. O e-mail só é pedido quando a conta não tem um."""
    cpf: str = Field(max_length=18)
    email: EmailStr | None = Field(default=None, max_length=254)

    def normalizados(self, pessoa):
        cpf = re.sub(r'[.\s-]', '', self.cpf)
        if not re.fullmatch(r'[0-9]{11}', cpf) or len(set(cpf)) == 1:
            raise HTTPException(422, 'Confira o CPF.')
        for tamanho in (9, 10):
            soma = sum(int(cpf[i]) * (tamanho + 1 - i) for i in range(tamanho))
            if (soma * 10 % 11) % 10 != int(cpf[tamanho]):
                raise HTTPException(422, 'Confira o CPF.')
        email = pessoa.email or (str(self.email) if self.email else '')
        if not email:
            raise HTTPException(422, 'Informe o e-mail.')
        return dict(nome=pessoa.nome_completo or pessoa.nome, cpf=cpf, email=email, perfil=perfil_suap(pessoa), telefone='')
