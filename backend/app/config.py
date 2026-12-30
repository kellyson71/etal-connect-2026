"""Configuração por variáveis de ambiente (prefixo ETAL_) ou arquivo .env. Ver deploy/.env.example."""
from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

from .marca import marca


class Config(BaseSettings):
    model_config = SettingsConfigDict(env_file='.env', env_prefix='ETAL_', extra='ignore')

    banco: str = 'sqlite:///./etal.db'
    segredo: str = 'troque-este-segredo'
    # Vazio: usa o endereço pelo qual o pedido chegou (mesma origem, como na Vercel e atrás do Caddy).
    url_publica: str = ''
    dominio_base: str = ''
    dominio_alvo: str = ''
    # IPs aceitos na raiz de um domínio próprio, separados por vírgula; o primeiro é o que o painel ensina. Vazio usa os
    # IPs do destino. Serve a hospedagens que respondem um IP diferente em cada região.
    dominio_ips: str = ''
    # Só na Vercel: o projeto em que cada domínio próprio precisa ser cadastrado (app/hospedagem.py).
    vercel_projeto: str = ''
    vercel_equipe: str = ''
    vercel_token: str = Field('', repr=False)
    origens: str = 'http://127.0.0.1:8770,http://localhost:8770'
    cookie_seguro: bool = False
    demo: bool = False
    login_dev: bool = False
    simular_entradas: bool = False
    chave_credenciais: str = Field('', repr=False)
    # Se preenchido, a entrada de teste (/api/auth/dev) pede este código. Use em homologação pública.
    senha_homologacao: str = ''

    # OAuth2 do SUAP: a aplicação precisa ser registrada pela TI da instituição.
    suap_portal: bool = False
    # Página pública de inscrição do evento no SUAP: vagas reais dos minicursos e quem está inscrito em cada um
    # (app/suap_inscricoes.py). Vazio desliga.
    suap_inscricoes_url: str = marca()['evento']['inscricao']
    # Programação carregada na primeira subida, só se o banco ainda não tem atividades (app/importar.py). Vazio desliga.
    programacao_inicial: str = ''
    suap_client_id: str = ''
    suap_client_secret: str = ''
    # Vazios: saem do endereço do SUAP (suap_api_url), nos caminhos padrão do SUAP: /o/authorize/, /o/token/ e /api/eu/.
    suap_authorize_url: str = ''
    suap_token_url: str = ''
    suap_userinfo_url: str = ''
    suap_escopo: str = 'identificacao email'
    # Entrada com o Google (marca.json, login.metodos.google). Credenciais de um cliente OAuth do Google Cloud, com o
    # retorno em <url_publica>/api/auth/google/retorno.
    google_client_id: str = ''
    google_client_secret: str = ''
    # Outras entradas (marca.json, login.provedores; app/rotas/entrada_externa.py), com o retorno em
    # <url_publica>/api/auth/externo/<nome>/retorno. Microsoft: aplicativo registrado no Microsoft Entra. SIGAA: cliente
    # da API da instituição (na UFRN, pedido à SINFO) e a chave x-api-key. CAFe: cliente do proxy OIDC da federação.
    microsoft_client_id: str = ''
    microsoft_client_secret: str = ''
    sigaa_client_id: str = ''
    sigaa_client_secret: str = ''
    sigaa_api_key: str = ''
    cafe_client_id: str = ''
    cafe_client_secret: str = ''
    # Endereço do SUAP da instituição (padrão: login.url da marca). Serve à entrada com matrícula e senha (token JWT da
    # API do SUAP), à foto do perfil e, se os endereços acima ficarem vazios, à entrada pela página do SUAP (OAuth2).
    suap_api_url: str = marca()['login']['url']
    # Teto de chamadas simultâneas ao SUAP e quanto tempo (s) um login espera a vez antes do 503 (app/suap_fila.py).
    # No teste de carga (scripts/carga), 700 pessoas em 1 minuto: com 8, a última esperou 2 min; com 16, 33 s.
    suap_simultaneos: int = 16
    # Repasse das presenças ao SUAP com a sessão de um organizador (app/suap_sincronia.py): evento, tipo
    # "Participante" e o intervalo (s) entre as rodadas automáticas (ligadas no painel).
    suap_evento: int = 10301
    suap_tipo_participante: int = 28895
    suap_intervalo: float = 180
    # Conta de organizador para entrar de novo sozinho quando a sessão expira (só no .env do servidor).
    suap_org_usuario: str = ''
    suap_org_senha: str = ''
    suap_espera: float = 12

    # Tetos por endereço de rede, por minuto. No Wi-Fi do campus todo mundo pode sair pelo mesmo IP: por isso o teto
    # geral é alto (o teste de carga com 700 pessoas num IP só passa) e o que protege de verdade é o limite por pessoa.
    # Na senha do SUAP, o teto da rede conta só as senhas erradas (é o que uma tentativa de adivinhar senha gera).
    teto_rede: int = 3000
    teto_rede_senha_errada: int = 60

    # Capacidade de um processo: threads para as rotas comuns (o padrão do AnyIO é 40) e conexões com o PostgreSQL
    # (fixas + extras na hora do pico). Threads e conexões andam juntas: cada rota comum usa uma conexão.
    threads: int = 60
    banco_conexoes: int = 30
    banco_extras: int = 20

    # Pasta dos materiais enviados pela organização (app/arquivos.py). Em produção, um volume do Docker.
    arquivos: str = './arquivos'
    # Guarda também no banco o que vai para a pasta acima. Para hospedagens sem disco próprio, como a Vercel.
    arquivos_no_banco: bool = False

    # Matrículas ou e-mails com acesso ao painel da organização, separados por vírgula.
    organizacao: str = ''

    smtp_host: str = ''
    smtp_porta: int = 587
    smtp_usuario: str = ''
    smtp_senha: str = ''
    smtp_remetente: str = ''

    # Em produção, o QR vale durante o dia da atividade, no fuso do campus.
    janela_presenca: bool = True
    # Prazo adicional para enviar leituras offline após a meia-noite.
    tolerancia_envio_min: int = 60
    # QR da presença (marca.json, presenca): 'muda' (o QR na tela troca a cada `qr_passo` s e uma foto dele perde a
    # validade), 'fixo' (o QR impresso de sempre), 'os_dois' ou 'cracha' (a equipe lê o crachá de cada pessoa). Cada
    # evento muda isto no painel (seguranca.regras_qr). sem_internet: o que fazer com a leitura guardada sem
    # internet e enviada depois: 'contar' (conta direto; só vai para Revisar se chegou mais de `atraso_revisar_min`
    # minutos depois de lida, porque a hora vem do relógio do celular), 'revisar' (conta e sempre vai para Revisar),
    # 'aceitar' (conta sem revisão) ou 'recusar'. monitor_le: monitores e organização também registram a presença
    # lendo o QR do crachá do participante.
    qr_modo: str = marca().get('presenca', {}).get('qr', 'muda')
    qr_passo: int = marca().get('presenca', {}).get('passo', 15)
    # Minutos que o QR aberto pela câmera ainda vale enquanto a pessoa entra na conta.
    qr_carencia: int = marca().get('presenca', {}).get('carencia', 5)
    sem_internet: str = marca().get('presenca', {}).get('semInternet', 'contar')
    atraso_revisar_min: int = marca().get('presenca', {}).get('atrasoRevisar', 120)
    monitor_le: bool = marca().get('presenca', {}).get('monitorLe', True)
    fuso: str = 'America/Fortaleza'

    # Publicações (app/rotas/publicacoes.py). Denúncias de pessoas diferentes que tiram um conteúdo do ar até a
    # organização revisar, e por quantos dias as publicações ficam guardadas (python -m app.manutencao publicacoes).
    denuncias_para_ocultar: int = 3
    publicacoes_dias: int = 90

    @property
    def org(self) -> set[str]:
        return {x.strip().lower() for x in self.organizacao.split(',') if x.strip()}


    def model_post_init(self, _ctx) -> None:
        if self.simular_entradas and not self.login_dev:
            raise RuntimeError('ETAL_SIMULAR_ENTRADAS=1 exige ETAL_LOGIN_DEV=1.')
        # Hospedagens como a Vercel entregam o banco em DATABASE_URL/POSTGRES_URL (postgres://...).
        import os
        if self.banco == 'sqlite:///./etal.db':
            self.banco = os.environ.get('DATABASE_URL') or os.environ.get('POSTGRES_URL') or self.banco
        for velho in ('postgres://', 'postgresql://'):
            if self.banco.startswith(velho):
                self.banco = 'postgresql+psycopg://' + self.banco[len(velho):]
        # OAuth2 do SUAP: os três endereços saem do SUAP da instituição quando não vêm definidos.
        base = self.suap_api_url.rstrip('/')
        self.suap_authorize_url = self.suap_authorize_url or f'{base}/o/authorize/'
        self.suap_token_url = self.suap_token_url or f'{base}/o/token/'
        self.suap_userinfo_url = self.suap_userinfo_url or f'{base}/api/eu/'


@lru_cache
def config() -> Config:
    return Config()
