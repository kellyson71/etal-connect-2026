"""Tabelas. Atividade guarda data e horário locais (fuso do campus)."""
from datetime import date, datetime

from sqlalchemy import JSON, Date, DateTime, ForeignKey, Integer, LargeBinary, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, object_session, relationship

from .db import Base


class Evento(Base):
    __tablename__ = 'eventos'
    __table_args__ = {'sqlite_autoincrement': True}
    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(40), unique=True)
    nome: Mapped[str] = mapped_column(String(200))
    sigla: Mapped[str] = mapped_column(String(40), default='')
    resumo: Mapped[str] = mapped_column(String(500), default='')
    descricao: Mapped[str] = mapped_column(Text, default='')
    inicio: Mapped[date] = mapped_column(Date)
    fim: Mapped[date] = mapped_column(Date)
    hora_inicio: Mapped[str | None] = mapped_column(String(5))
    hora_fim: Mapped[str | None] = mapped_column(String(5))
    fuso: Mapped[str] = mapped_column(String(64), default='America/Fortaleza')
    local: Mapped[str] = mapped_column(String(300), default='')
    cidade: Mapped[str] = mapped_column(String(120), default='')
    modalidade: Mapped[str] = mapped_column(String(16), default='presencial')
    link_online: Mapped[str] = mapped_column(String(1000), default='')
    situacao: Mapped[str] = mapped_column(String(16), default='rascunho')
    padrao: Mapped[bool] = mapped_column(default=False)
    ajustes: Mapped[dict] = mapped_column(JSON, default=dict)
    inscricao: Mapped[dict] = mapped_column(JSON, default=dict)
    dominio: Mapped[str | None] = mapped_column(String(253), unique=True)
    dominio_token: Mapped[str | None] = mapped_column(String(128))
    dominio_situacao: Mapped[str | None] = mapped_column(String(16))
    dominio_erro: Mapped[str | None] = mapped_column(Text)
    dominio_conferido_em: Mapped[datetime | None]
    publicacao_pedida_em: Mapped[datetime | None]
    criado_por: Mapped[int | None] = mapped_column(ForeignKey('pessoas.id', ondelete='SET NULL'))
    criado_em: Mapped[datetime] = mapped_column(server_default=func.now())
    atualizado_em: Mapped[datetime] = mapped_column(server_default=func.now(), onupdate=func.now())
    atualizado_por: Mapped[int | None] = mapped_column(ForeignKey('pessoas.id', ondelete='SET NULL'))


class DoEvento:
    """A sessão preenche e filtra a coluna, inclusive nos comandos em lote."""
    evento_id: Mapped[int] = mapped_column(ForeignKey('eventos.id', ondelete='CASCADE'), index=True)


class ChaveDoEvento(DoEvento):
    evento_id: Mapped[int] = mapped_column(ForeignKey('eventos.id', ondelete='CASCADE'), primary_key=True, index=True)


class Participacao(ChaveDoEvento, Base):
    __tablename__ = 'participacoes'
    pessoa_id: Mapped[int] = mapped_column(ForeignKey('pessoas.id', ondelete='CASCADE'), primary_key=True)
    papel: Mapped[str] = mapped_column(String(16), default='participante')
    credenciado_em: Mapped[datetime | None]
    inscrito_em: Mapped[datetime | None]
    situacao: Mapped[str | None] = mapped_column(String(16))
    respostas: Mapped[dict] = mapped_column(JSON, default=dict)
    dados: Mapped[dict] = mapped_column(JSON, default=dict, server_default='{}')
    criada_em: Mapped[datetime] = mapped_column(server_default=func.now())


class AcessoInscricao(DoEvento, Base):
    """Acesso de uma pessoa sem conta, exclusivo do evento."""
    __tablename__ = 'acessos_inscricao'
    __table_args__ = (UniqueConstraint('evento_id', 'chave_hash'),)
    pessoa_id: Mapped[int] = mapped_column(ForeignKey('pessoas.id', ondelete='CASCADE'), primary_key=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expira_em: Mapped[datetime]
    chave_hash: Mapped[str | None] = mapped_column(String(64))
    pedido_hash: Mapped[str | None] = mapped_column(String(64))


class Credencial(ChaveDoEvento, Base):
    __tablename__ = 'credenciais'
    provedor: Mapped[str] = mapped_column(String(16), primary_key=True)
    cifrada: Mapped[bytes] = mapped_column(LargeBinary)
    atualizada_em: Mapped[datetime]


class ChaveDaConta(Base):
    """Credenciais que a pessoa guarda no próprio perfil para usar nos eventos dela."""
    __tablename__ = 'chaves_da_conta'
    pessoa_id: Mapped[int] = mapped_column(ForeignKey('pessoas.id', ondelete='CASCADE'), primary_key=True)
    provedor: Mapped[str] = mapped_column(String(16), primary_key=True)
    cifrada: Mapped[bytes] = mapped_column(LargeBinary)
    atualizada_em: Mapped[datetime]


class Convite(DoEvento, Base):
    __tablename__ = 'convites'
    __table_args__ = {'sqlite_autoincrement': True}
    id: Mapped[int] = mapped_column(primary_key=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    papel: Mapped[str] = mapped_column(String(16))
    criado_por: Mapped[int | None] = mapped_column(ForeignKey('pessoas.id', ondelete='SET NULL'))
    expira_em: Mapped[datetime]


class Pessoa(Base):
    __tablename__ = 'pessoas'
    id: Mapped[int] = mapped_column(primary_key=True)
    tipo: Mapped[str] = mapped_column(String(16))  # suap | visitante | dev | simulada | avulsa
    matricula: Mapped[str | None] = mapped_column(String(32), unique=True)
    email: Mapped[str | None] = mapped_column(String(254), unique=True)
    nome: Mapped[str] = mapped_column(String(200))
    # nome completo no SUAP (social ou de registro): é por ele que a pessoa é achada nas listas de inscrição
    nome_completo: Mapped[str | None] = mapped_column(String(200))
    curso: Mapped[str | None] = mapped_column(String(200))
    campus: Mapped[str | None] = mapped_column(String(120))
    instituicao: Mapped[str | None] = mapped_column(String(200))
    cidade: Mapped[str | None] = mapped_column(String(120))
    foto_url: Mapped[str | None] = mapped_column(String(500))
    # nome e foto que a pessoa escolheu no app ("Editar nome e foto"); o login do SUAP atualiza nome e foto_url, não estes
    nome_exibido: Mapped[str | None] = mapped_column(String(80), nullable=True)
    foto_exibida: Mapped[str | None] = mapped_column(String(300), nullable=True)
    # cor da capa do perfil no painel
    cor: Mapped[str | None] = mapped_column(String(7), nullable=True)
    # o convite "Monte seu perfil" já foi mostrado (preenchido ou pulado): não volta em outro aparelho
    convite_perfil_em: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    origem_cafe: Mapped[str | None] = mapped_column(String(64), unique=True, index=True)
    email_confirmado: Mapped[bool] = mapped_column(default=False)
    # conta criada com e-mail e senha no cadastro do evento (senhas.py)
    senha_hash: Mapped[str | None] = mapped_column(String(200), nullable=True)
    # aluno | servidor (pelo domínio do e-mail, login.vinculos, ou pela federação CAFe); vazio = visitante
    vinculo: Mapped[str | None] = mapped_column(String(16), nullable=True)
    # matrícula digitada no primeiro acesso, quando o evento pede (login.pedirMatricula); não é conferida no SUAP
    matricula_informada: Mapped[str | None] = mapped_column(String(40), nullable=True)
    # perfil que a pessoa preenche no app: interesses, linguagens, NADIC, contato e fundo do crachá (formato do app)
    cartao: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    _participacoes: Mapped[list[Participacao]] = relationship(lazy='raise', passive_deletes=True)
    criado_em: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    def participacao(self, criar=False) -> Participacao | None:
        """O mesmo cadastro pode ter um papel diferente em cada evento."""
        from .evento_atual import evento_id
        db = object_session(self)
        eid = evento_id()
        if self.id is None or db is None or self in db.new:
            parte = getattr(self, '_inicial', None)
            if criar and parte is None:
                self._inicial = parte = Participacao(evento_id=eid)
            return parte if parte and parte.evento_id == eid else None
        parte = db.get(Participacao, (self.id, eid))
        if not parte and criar:
            parte = Participacao(pessoa_id=self.id, evento_id=eid)
            db.add(parte)
        return parte

    @property
    def papel(self):
        parte = self.participacao()
        return parte.papel if parte and parte.papel else 'participante'

    @papel.setter
    def papel(self, valor):
        self.participacao(True).papel = valor

    @property
    def credenciado_em(self):
        parte = self.participacao()
        return parte.credenciado_em if parte else None

    @credenciado_em.setter
    def credenciado_em(self, valor):
        self.participacao(True).credenciado_em = valor

    @property
    def organiza(self):
        return self.papel in ('dono', 'organizacao')


class Atividade(DoEvento, Base):
    __tablename__ = 'atividades'
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    tipo: Mapped[str] = mapped_column(String(40))
    titulo: Mapped[str] = mapped_column(String(300))
    curto: Mapped[str] = mapped_column(String(120))
    descricao: Mapped[str | None] = mapped_column(Text)
    palestrante: Mapped[str | None] = mapped_column(String(200))
    papel_palestrante: Mapped[str | None] = mapped_column(String(200))
    data: Mapped[date] = mapped_column(Date)
    inicio: Mapped[str] = mapped_column(String(5))  # HH:MM
    fim: Mapped[str] = mapped_column(String(5))
    andar: Mapped[int | None] = mapped_column(Integer)
    zona: Mapped[str | None] = mapped_column(String(64))
    sala: Mapped[str | None] = mapped_column(String(120))
    vagas: Mapped[int | None] = mapped_column(Integer)
    extra: Mapped[dict] = mapped_column(JSON, default=dict)  # materiais, requisitos etc., no formato do app


class Agenda(DoEvento, Base):
    __tablename__ = 'agenda'
    __table_args__ = (UniqueConstraint('pessoa_id', 'atividade_id'),)
    id: Mapped[int] = mapped_column(primary_key=True)
    pessoa_id: Mapped[int] = mapped_column(ForeignKey('pessoas.id', ondelete='CASCADE'))
    atividade_id: Mapped[str] = mapped_column(ForeignKey('atividades.id', ondelete='CASCADE'))
    criado_em: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class Inscricao(DoEvento, Base):
    """Inscrição feita no app numa competição (CTF, competição de programação). `grupo` junta atividades em que só cabe
    uma inscrição por pessoa (os dois turnos da competição de programação); `dados` guarda o que o formulário pediu."""
    __tablename__ = 'inscricoes'
    __table_args__ = (UniqueConstraint('evento_id', 'pessoa_id', 'grupo'),)
    id: Mapped[int] = mapped_column(primary_key=True)
    pessoa_id: Mapped[int] = mapped_column(ForeignKey('pessoas.id', ondelete='CASCADE'))
    atividade_id: Mapped[str] = mapped_column(ForeignKey('atividades.id', ondelete='CASCADE'), index=True)
    grupo: Mapped[str] = mapped_column(String(64))
    dados: Mapped[dict] = mapped_column(JSON, default=dict)
    criada_em: Mapped[datetime] = mapped_column(DateTime)
    atualizada_em: Mapped[datetime] = mapped_column(DateTime)


class Presenca(DoEvento, Base):
    """Presença numa atividade. O credenciamento no evento fica na participação."""
    __tablename__ = 'presencas'
    __table_args__ = (UniqueConstraint('pessoa_id', 'atividade_id'),)
    id: Mapped[int] = mapped_column(primary_key=True)
    pessoa_id: Mapped[int] = mapped_column(ForeignKey('pessoas.id', ondelete='CASCADE'))
    atividade_id: Mapped[str] = mapped_column(ForeignKey('atividades.id', ondelete='CASCADE'))
    em: Mapped[datetime] = mapped_column(DateTime)
    # qr | qr-adiado (lida sem internet) | qr-tarde (sem internet e enviada muito depois) | monitor (o monitor leu o
    # QR do crachá) | manual (lista em papel)
    via: Mapped[str] = mapped_column(String(16), default='qr')
    # segunda leitura do QR da sala, no fim da atividade: libera a avaliação
    saida_em: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class Avaliacao(DoEvento, Base):
    """Avaliação de uma atividade por quem esteve nela do começo ao fim (leu o QR na entrada e na saída). A
    organização vê as notas e os comentários sem o nome de quem avaliou."""
    __tablename__ = 'avaliacoes'
    __table_args__ = (UniqueConstraint('pessoa_id', 'atividade_id'),)
    id: Mapped[int] = mapped_column(primary_key=True)
    pessoa_id: Mapped[int] = mapped_column(ForeignKey('pessoas.id', ondelete='CASCADE'))
    atividade_id: Mapped[str] = mapped_column(ForeignKey('atividades.id', ondelete='CASCADE'), index=True)
    nota: Mapped[int] = mapped_column(Integer)  # 1 a 5
    rapidos: Mapped[list] = mapped_column(JSON, default=list)  # comentários rápidos escolhidos
    comentario: Mapped[str] = mapped_column(Text, default='')
    em: Mapped[datetime] = mapped_column(DateTime)


class Configuracao(ChaveDoEvento, Base):
    """Valores pequenos que a organização muda pelo painel (ex.: a versão do link da planilha)."""
    __tablename__ = 'configuracoes'
    chave: Mapped[str] = mapped_column(String(60), primary_key=True)
    valor: Mapped[str] = mapped_column(String(200))


class Aviso(DoEvento, Base):
    __tablename__ = 'avisos'
    id: Mapped[int] = mapped_column(primary_key=True)
    titulo: Mapped[str] = mapped_column(String(140))
    texto: Mapped[str] = mapped_column(Text)
    atividade_id: Mapped[str | None] = mapped_column(ForeignKey('atividades.id', ondelete='SET NULL'))
    autor_id: Mapped[int | None] = mapped_column(ForeignKey('pessoas.id', ondelete='SET NULL'))
    em: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class NumeroSala(ChaveDoEvento, Base):
    """Número e nome de sala definidos pela organização (chave "andar:zona", como no app); vazio = o da planta."""
    __tablename__ = 'numeros_sala'
    chave: Mapped[str] = mapped_column(String(80), primary_key=True)
    numero: Mapped[str] = mapped_column(String(12))
    nome: Mapped[str | None] = mapped_column(String(60), nullable=True)


class MembroEquipe(ChaveDoEvento, Base):
    """Matrícula ou e-mail com acesso de organização dado pelo painel (monitores e equipe do dia), além da lista fixa
    de ETAL_ORGANIZACAO. Guardado em minúsculas."""
    __tablename__ = 'equipe'
    papel: Mapped[str] = mapped_column(String(16), default='organizacao')
    identificador: Mapped[str] = mapped_column(String(254), primary_key=True)
    adicionado_por: Mapped[int | None] = mapped_column(ForeignKey('pessoas.id', ondelete='SET NULL'), nullable=True)
    adicionado_em: Mapped[datetime] = mapped_column(DateTime)


class LinkAcesso(Base):
    """Link de entrada por e-mail para visitantes. Guarda só o hash do token."""
    __tablename__ = 'links_acesso'
    id: Mapped[int] = mapped_column(primary_key=True)
    pessoa_id: Mapped[int] = mapped_column(ForeignKey('pessoas.id', ondelete='CASCADE'))
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expira_em: Mapped[datetime] = mapped_column(DateTime)
    usado_em: Mapped[datetime | None] = mapped_column(DateTime)


class CenarioDemo(ChaveDoEvento, Base):
    """Complementos da apresentação: campeonato e publicações simulados, sem dados de acesso."""
    __tablename__ = 'cenarios_demo'
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    dados: Mapped[dict] = mapped_column(JSON, default=dict)


class Arquivo(DoEvento, Base):
    """Material enviado pela organização (PDF, imagem, ZIP...). O conteúdo fica em disco (app/arquivos.py); `dados` só
    existe em materiais antigos, de quando ficavam no banco, até a primeira leitura."""
    __tablename__ = 'arquivos'
    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    atividade_id: Mapped[str] = mapped_column(ForeignKey('atividades.id'))
    nome: Mapped[str] = mapped_column(String(200))
    tipo: Mapped[str] = mapped_column(String(100))
    tamanho: Mapped[int] = mapped_column(Integer)
    dados: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True)
    em: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class Publicacao(DoEvento, Base):
    """Publicação, comentário (pai_id = a publicação) ou mensagem do chat geral. Fotos ficam em disco
    (app/arquivos.py), com o id e a descrição guardados aqui."""
    __tablename__ = 'publicacoes'
    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    tipo: Mapped[str] = mapped_column(String(12))  # post | comentario | mensagem
    pessoa_id: Mapped[int] = mapped_column(ForeignKey('pessoas.id'), index=True)
    pai_id: Mapped[str | None] = mapped_column(ForeignKey('publicacoes.id', ondelete='CASCADE'), index=True)
    texto: Mapped[str] = mapped_column(Text, default='')
    atividade_id: Mapped[str | None] = mapped_column(String(64))
    dia: Mapped[int | None] = mapped_column(Integer)
    assunto: Mapped[str | None] = mapped_column(String(40))
    mencoes: Mapped[list] = mapped_column(JSON, default=list)  # ids de pessoas
    fotos: Mapped[list] = mapped_column(JSON, default=list)  # [{id, alt}]
    oculta: Mapped[bool] = mapped_column(default=False)  # tirada do ar pela moderação (ou por denúncias)
    criada_em: Mapped[datetime] = mapped_column(DateTime, index=True)


class Curtida(DoEvento, Base):
    __tablename__ = 'curtidas'
    pessoa_id: Mapped[int] = mapped_column(ForeignKey('pessoas.id'), primary_key=True)
    publicacao_id: Mapped[str] = mapped_column(ForeignKey('publicacoes.id', ondelete='CASCADE'), primary_key=True)


class Salvo(DoEvento, Base):
    __tablename__ = 'salvos'
    pessoa_id: Mapped[int] = mapped_column(ForeignKey('pessoas.id'), primary_key=True)
    publicacao_id: Mapped[str] = mapped_column(ForeignKey('publicacoes.id', ondelete='CASCADE'), primary_key=True)


class Denuncia(DoEvento, Base):
    """Denúncia de um conteúdo. Guarda uma cópia do texto, para a revisão continuar possível se o autor apagar."""
    __tablename__ = 'denuncias'
    id: Mapped[int] = mapped_column(primary_key=True)
    publicacao_id: Mapped[str | None] = mapped_column(ForeignKey('publicacoes.id', ondelete='SET NULL'), index=True)
    alvo: Mapped[str] = mapped_column(String(80))  # post:<id> | comment:<pai>:<id> | message:<id>
    pessoa_id: Mapped[int] = mapped_column(ForeignKey('pessoas.id'))
    motivo: Mapped[str] = mapped_column(String(60))
    detalhe: Mapped[str] = mapped_column(String(500), default='')
    copia: Mapped[dict] = mapped_column(JSON, default=dict)  # {name, text, type}
    situacao: Mapped[str] = mapped_column(String(12), default='pendente')  # pendente | ocultada | arquivada
    revisada_por: Mapped[str | None] = mapped_column(String(200))
    revisada_em: Mapped[datetime | None] = mapped_column(DateTime)
    nota: Mapped[str | None] = mapped_column(String(240))
    criada_em: Mapped[datetime] = mapped_column(DateTime)


class Moderacao(DoEvento, Base):
    """Histórico da moderação: quem ocultou, restaurou ou arquivou o quê, quando e por quê."""
    __tablename__ = 'moderacao'
    id: Mapped[int] = mapped_column(primary_key=True)
    alvo: Mapped[str] = mapped_column(String(80))
    acao: Mapped[str] = mapped_column(String(12))  # hide | restore | dismiss | auto
    por: Mapped[str] = mapped_column(String(200))
    nota: Mapped[str] = mapped_column(String(240), default='')
    texto: Mapped[str] = mapped_column(String(300), default='')
    em: Mapped[datetime] = mapped_column(DateTime)


class SuapEnvio(ChaveDoEvento, Base):
    """Presença já confirmada no SUAP: alvo 'evento' (credenciamento) ou 'm<id da atividade no SUAP>' (minicurso)."""
    __tablename__ = 'suap_envios'
    pessoa_id: Mapped[int] = mapped_column(ForeignKey('pessoas.id', ondelete='CASCADE'), primary_key=True)
    alvo: Mapped[str] = mapped_column(String(24), primary_key=True)
    participante: Mapped[int | None] = mapped_column(Integer, nullable=True)
    em: Mapped[datetime] = mapped_column(DateTime)


class SuapSituacao(ChaveDoEvento, Base):
    """Por que um envio ao SUAP ainda não foi confirmado, segundo a última rodada que tentou. Some quando o envio é
    confirmado (vira suap_envios). situacao: fora-do-evento | sem-inscricao | vagas-lotadas | outro-no-horario |
    nao-confirmou."""
    __tablename__ = 'suap_situacoes'
    pessoa_id: Mapped[int] = mapped_column(ForeignKey('pessoas.id', ondelete='CASCADE'), primary_key=True)
    alvo: Mapped[str] = mapped_column(String(24), primary_key=True)
    situacao: Mapped[str] = mapped_column(String(24))
    em: Mapped[datetime] = mapped_column(DateTime)


class ResultadoJogo(ChaveDoEvento, Base):
    __tablename__ = 'resultados_jogos'
    jogo: Mapped[str] = mapped_column(String(64), primary_key=True)
    versao: Mapped[int] = mapped_column(Integer)
    partidas: Mapped[dict] = mapped_column(JSON)


class InscritoSuap(DoEvento, Base):
    """Lista de inscritos de uma atividade, baixada do SUAP depois do fim das inscrições (python -m app.importar
    inscritos-por-nome). Só o nome, como aparece no SUAP: é o que diz se a pessoa estava inscrita."""
    __tablename__ = 'inscritos_suap'
    id: Mapped[int] = mapped_column(primary_key=True)
    atividade_id: Mapped[str] = mapped_column(ForeignKey('atividades.id', ondelete='CASCADE'), index=True)
    nome: Mapped[str] = mapped_column(String(200))


class TurmasProfessor(ChaveDoEvento, Base):
    """Diários do professor lidos do SUAP no login (app/professor.py): disciplina, horários e alunos de cada um."""
    __tablename__ = 'turmas_professor'
    pessoa_id: Mapped[int] = mapped_column(ForeignKey('pessoas.id', ondelete='CASCADE'), primary_key=True)
    turmas: Mapped[list] = mapped_column(JSON, default=list)
    atualizado_em: Mapped[datetime] = mapped_column(DateTime)


class DecisaoProfessor(ChaveDoEvento, Base):
    """Decisão do professor sobre uma presença de um aluno no painel (app/professor.py): validado (vale, mesmo que o
    painel sugira revisar ou não contar) ou recusado (não vale). Cada professor decide pelos próprios alunos."""
    __tablename__ = 'decisoes_professor'
    professor_id: Mapped[int] = mapped_column(ForeignKey('pessoas.id', ondelete='CASCADE'), primary_key=True)
    matricula: Mapped[str] = mapped_column(String(32), primary_key=True)
    atividade_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    decisao: Mapped[str] = mapped_column(String(12))  # validado | recusado
    em: Mapped[datetime] = mapped_column(DateTime)


class ParecerProfessor(ChaveDoEvento, Base):
    """Parecer do professor sobre um aluno, em poucas linhas: como leu as presenças ("veio nos dois dias, mas não ficou
    no minicurso"). Aparece no painel com a foto de quem escreveu."""
    __tablename__ = 'pareceres_professor'
    professor_id: Mapped[int] = mapped_column(ForeignKey('pessoas.id', ondelete='CASCADE'), primary_key=True)
    matricula: Mapped[str] = mapped_column(String(32), primary_key=True)
    texto: Mapped[str] = mapped_column(Text)
    em: Mapped[datetime] = mapped_column(DateTime)


class SuapFormato(ChaveDoEvento, Base):
    """Formato das respostas da API do SUAP vistas no login de professores (só estrutura; ver app/suap_formatos.py)."""
    __tablename__ = 'suap_formatos'
    endpoint: Mapped[str] = mapped_column(String(160), primary_key=True)
    status: Mapped[dict] = mapped_column(JSON, default=dict)
    formato: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    exemplos: Mapped[dict] = mapped_column(JSON, default=dict)
    vezes: Mapped[int] = mapped_column(Integer, default=0)
    em: Mapped[datetime] = mapped_column(DateTime)


class CadastroEventoSuap(ChaveDoEvento, Base):
    """Dados privados para a importação de participantes do evento."""
    __tablename__ = 'cadastros_evento_suap'
    pessoa_id: Mapped[int] = mapped_column(ForeignKey('pessoas.id', ondelete='CASCADE'), primary_key=True)
    cpf: Mapped[str] = mapped_column(String(11))
    nome: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(254))
    perfil: Mapped[str] = mapped_column(String(32))
    telefone: Mapped[str] = mapped_column(String(11))


class ArquivoGuardado(Base):
    """Conteúdo de um arquivo, quando a hospedagem não tem disco próprio (ETAL_ARQUIVOS_NO_BANCO, em app/arquivos.py).
    A chave é a pasta (o evento ou "perfis") com o id."""
    __tablename__ = 'arquivos_guardados'
    chave: Mapped[str] = mapped_column(String(80), primary_key=True)
    dados: Mapped[bytes] = mapped_column(LargeBinary)
