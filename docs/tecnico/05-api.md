# 05 · API FastAPI e Swagger

Aplicação em backend/app/main.py. Documentação interativa em /api/docs; contrato em /api/openapi.json. As capturas da apresentação foram feitas na execução local, com SQLite temporário e dados de exemplo.

## Grupos e permissões

| Grupo | Rotas principais | Acesso |
|---|---|---|
| Público | /api/saude, /programacao, /avisos, /lotacao, /ao-vivo | Sem sessão |
| Entrada | /api/auth/suap, /suap/retorno, /suap/senha, /visitante, /link, /sair | Sem sessão prévia |
| Participante | /api/eu, /api/eu/agenda/{id}, /api/eu/cartao, /api/eu/avaliacoes/{id}, /api/eu/inscricoes, /api/presenca, /api/pessoas | Sessão válida |
| Organização | /api/org/avisos, /atividades/{id}/sala, /salas, /participantes, /dados, /avaliacoes, /inscricoes, /planilha, /credenciar/{id}, /resumo, CSV e QRs | Papel organizacao |
| Planilha | /api/planilha/{chave}.csv | Sem sessão: a chave do endereço é a proteção |
| Homologação | /api/auth/dev e /api/homologacao/qrs | Só com ETAL_LOGIN_DEV ligado; código opcional configurado |

A lista exata de métodos e caminhos está na tabela gerada do OpenAPI, nas referências da apresentação. GET /q/{token} é um redirecionamento para o app e fica fora do esquema.

## Contratos mais usados

| Ação | Chamada | Resultado |
|---|---|---|
| Verificar API e banco | GET /api/saude | ok: true |
| Carregar programação | GET /api/programacao | sessions e rooms |
| Recuperar sessão | GET /api/eu | person, saved, present, left (saídas), ratings (avaliações) e card (perfil) |
| Salvar o perfil do app | PUT /api/eu/cartao | O perfil guardado; listas e textos com teto (422 acima) |
| Avaliar atividade | PUT /api/eu/avaliacoes/{atividade_id} com {nota, rapidos, comentario} | A avaliação; 409 antes da saída registrada |
| Buscar pessoas | GET /api/pessoas?q=nome e GET /api/pessoas/{id} | Até 30 pessoas; o perfil traz attended (presenças) e taught (conduziu); perfil oculto vem só com nome e curso |
| Participantes por categoria | GET /api/org/participantes | Cada pessoa com saved, present, left, rated e o resumo do perfil |
| Números do público | GET /api/org/dados | Contagens de NADIC, linguagens, interesses, cursos, presenças e publicações |
| Ranking das avaliações | GET /api/org/avaliacoes | Média, distribuição, comentários rápidos e abertos, sem nomes |
| Nome e número de uma sala | PUT /api/org/salas/{andar:zona} com {numero, nome} | Campo vazio volta ao da planta; GET /api/programacao traz `rooms` (números) e `roomNames` (nomes); o painel tem a tela "Nomes e números das salas" |
| Link de planilha | GET /api/org/planilha e POST /api/org/planilha/novo | Endereço para =IMPORTDATA no Google Sheets; gerar um novo invalida o anterior |
| Inscrever-se numa competição | PUT /api/eu/inscricoes/{atividade_id} com {curso, turno, modalidade, equipe, integrantes, contato, aceite} | A inscrição, com os links que só quem se inscreveu vê (HackerRank); a atividade entra na agenda. 404 sem `inscricao` na atividade; 409 depois do início, com inscrição em outra equipe ou com integrante já inscrito; 422 sem aceite ou campo exigido |
| Vagas das competições | `vagas` em `inscricao` na programação (conta os integrantes das equipes) e `inscricao.ocupadas` em GET /api/programacao | Sem `vagas`, não há limite; lotado, a inscrição responde 409 "Vagas esgotadas neste horário." |
| Minhas inscrições | GET /api/eu/inscricoes e DELETE /api/eu/inscricoes/{atividade_id} | inscricoes (role titular ou integrante, quando outra pessoa pôs a matrícula na equipe); cancelar só até o início |
| Inscrições da competição | GET /api/org/inscricoes e GET /api/org/inscricoes.csv?atividade= | Contagem por atividade (inscrições e pessoas) e a lista com curso, turno, equipe, integrantes, contato e origem (app ou formulário) |
| Trazer inscritos de um formulário | POST /api/org/inscricoes/{atividade_id}/importar com o CSV das respostas do Google Forms no corpo (ou `python -m app.importar inscricoes <atividade> respostas.csv`) | {pessoas, inscricoes}; quem ainda não entrou no app ganha o cadastro pela matrícula e acha a inscrição no primeiro login; quem já tem inscrição no grupo fica como está |
| Salvar atividade | POST /api/eu/agenda/{atividade_id} | ok; idempotente; minicurso e oficina: 409 (inscrição no SUAP) |
| Remover atividade | DELETE /api/eu/agenda/{atividade_id} | ok; idempotente; minicurso e oficina: 409 |
| Registrar leitura | POST /api/presenca com qr | credentialed, newCredential, activity, session (atividade confirmada ou nulo na recepção), attendanceDate, alreadyPresent, time e left |
| Publicar aviso | POST /api/org/avisos | Aviso criado, HTTP 201 |
| Trocar sala | PATCH /api/org/atividades/{atividade_id}/sala | Atividade atualizada; aviso por padrão |
| Numerar ambientes | PUT /api/org/salas | Mapa completo de andar:zona para número |
| Entrar com matrícula e senha do SUAP | POST /api/auth/suap/senha com {matricula, senha} | {ok: true} e cookie de sessão; 401 "Matrícula ou senha incorreta."; 503 se o SUAP não responder; 502 se não vier matrícula; 429 acima de 8 por minuto |

As respostas seguem o formato do app, com campos como title, time e room. A validação dos corpos usa Pydantic. Os esquemas de resposta só aparecem onde declarados pela implementação; o Swagger não deve ser interpretado como um modelo de resposta mais detalhado do que o código fornece.

## Sessão e identidade

Cookie etal_sessao assinado, HttpOnly, SameSite=Lax, com duração de 30 dias. Secure depende da configuração do ambiente. A lista ETAL_ORGANIZACAO (fixa, no servidor) e a equipe adicionada pelo painel (tabela equipe, rotas /api/org/equipe) definem quem tem papel de organização; quem já entrou ganha ou perde o acesso na hora.

OAuth2 usa state e redirecionamento ao SUAP: a senha é digitada lá. Se /api/eu/ do SUAP responder 404, o retorno OAuth2 tenta /api/rh/eu/. A rota separada POST /api/auth/suap/senha (limite de 8 por minuto) recebe matrícula e senha, pede o token JWT em {ETAL_SUAP_API_URL}/api/token/pair, lê /api/rh/eu/ com Bearer, cria ou atualiza a pessoa e abre a sessão; senha e tokens não são persistidos. Os dois caminhos usam a função _pessoa_suap, e foto relativa do SUAP vira URL completa. O servidor local SuaPy é outro caminho, em prototipo/server.py. Não confundir essas três implementações.

Visitantes recebem link válido por 30 minutos e de uso único; o banco guarda SHA-256 do token. Envio real depende de SMTP. O modo de teste pode devolver um link na resposta quando SMTP não está configurado.

## Presença

```json
{
  "qr": "URL ou token assinado de homologação"
}
```

A API confere assinatura, sessão, atividade e janela. QR do evento só credencia. QR da atividade também registra presença. O par pessoa / atividade não pode se repetir.

O QR da atividade aceita entrada e saída durante todo o dia agendado, no fuso do campus. Uma nova leitura após a entrada registra a saída e libera a avaliação. A resposta traz left (hora da saída ou null), exitFrom (null) e rated. Sem a janela de presença (demonstração), a segunda leitura já é a saída. Não exige atividade salva na agenda e não registra frequência automaticamente no SUAP.

| Código | Significado principal |
|---|---|
| 400 | QR inválido |
| 401 | Falta sessão ou credenciais incorretas |
| 403 | Falta papel de organização ou código de teste incorreto |
| 404 | Recurso inexistente; modo de teste desativado |
| 409 | Vagas esgotadas ou QR fora da janela |
| 422 | Corpo não atende ao esquema |
| 429 | Limite de tentativas atingido |
| 503 | Serviço externo indisponível ou e-mail sem configuração |

Erros normalmente usam detail. As permissões das rotas não implicam que o Swagger ofereça um botão de autorização completo para a sessão por cookie.

## Atualizações ao vivo

SSE em /api/ao-vivo envia aviso, sala, numeros e lotacao. O canal é mantido na memória do processo. Na configuração Vercel, o cliente consulta avisos e programação a cada minuto, só com a aba visível (respostas 304 quando nada mudou). Notificação push de servidor não está implementada.

## Configuração e importação

As variáveis ETAL_* estão em backend/app/config.py e deploy/.env.example: banco, segredo, origens, cookies, SUAP, SMTP, organização e janela de presença. Não incluir valores reais na documentação.

```sh
python -m app.importar programacao seed/programacao.json
python -m app.importar inscritos inscritos.csv
python -m app.importar inscritos-por-nome listas.json
```

Importação de programação atualiza pelo id. Importação de inscritos cria pessoas novas por matrícula ou e-mail e, na coluna opcional `atividades` (IDs separados por espaço ou `|`), registra os minicursos em que cada pessoa se inscreveu no SUAP. Importar de novo não duplica. Com `ETAL_SUAP_INSCRICOES_URL` (padrão: a página de inscrição do VII ETAL), o servidor lê a página pública do evento no SUAP: `GET /api/eu` devolve `inscricoes` (atividades em que o nome da pessoa está na lista) e já as põe na agenda, e `GET /api/programacao` usa as vagas reais dos minicursos. Vazio desliga. Depois do fim das inscrições a página fica sem os nomes: aí a agenda não muda, e as listas baixadas do SUAP entram com `inscritos-por-nome` (ver 10-painel-do-professor.md). Não substitui uma integração institucional de presença ou certificado.

## Painel do professor

`GET /api/professor/painel` devolve as turmas do professor (lidas do SUAP no login) com os alunos, as presenças, os horários das leituras, os alertas, as inscrições no SUAP e os favos. Professor vê só os próprios alunos; a organização vê também os participantes por curso; outras contas recebem 403. `GET /api/professor/planilha` devolve as mesmas informações em `.xlsx` (todas as turmas, `?turma=<id>` ou `?separadas=true` para um `.zip` por turma). `GET /api/eu` traz `teacher: true` para quem tem turmas e para a organização (que vê o cartão do painel na home). Cada aluno do painel traz `ministrou` (atividades que ministrou). Detalhes em 10-painel-do-professor.md.

`GET /api/org/suap/importacao` (organização) devolve a planilha para importar no evento do SUAP quem credenciou no app e está fora do evento lá: sem cabeçalho, nas colunas CPF (em branco, preenchido pela organização), Nome, E-mail, Perfil e Telefone. `GET /api/org/suap` traz a contagem em `foraDoEvento` e o resumo da rodada traz `inscricoes` (feitas e lotadas).
