# Plataforma de eventos

Uma instalação passa a atender vários eventos. Este documento é o contrato entre a API, o painel, a página de inscrição
e a página de apresentação.

## Decisões

1. **Pessoa é da plataforma; participação é do evento.** Uma conta entra em vários eventos. Papel, credenciamento e
   inscrição ficam em `participacoes` (pessoa + evento).
2. **O evento vem do endereço**, nunca do corpo do pedido. Três formas, na ordem em que a API procura:
   - caminho: `/e/<slug>/` (sempre funciona, sem DNS). O servidor web tira o prefixo dos arquivos; na API, o middleware
     tira o prefixo de `/e/<slug>/api/...` e de `/e/<slug>/q/...`;
   - domínio próprio conferido: `semana.ifrn.edu.br`;
   - subdomínio: `<slug>.<ETAL_DOMINIO_BASE>`.
   Sem nenhuma delas, vale o evento padrão (o ETAL que já existe): links, QRs e apps instalados continuam valendo.
   Um slug desconhecido responde 404; nunca cai no evento padrão.
3. **Nada vaza entre eventos.** Toda tabela do evento tem `evento_id`; a sessão do banco filtra e preenche sozinha.
4. **Cada ajuste mora num lugar só.** Nome, datas e local são do evento; a marca deriva deles.
5. **Situação do evento:** `rascunho` → `publicado` → `encerrado`. "Ao vivo" é calculado pelas datas, não é salvo.
   Rascunho só abre para a equipe.
6. **Quem cria:** qualquer pessoa com identidade confirmada cria rascunhos. Publica direto quem é servidor de
   instituição (`vinculo == 'servidor'`) ou administra a plataforma (`ETAL_ORGANIZACAO`); as demais pedem publicação e a
   administração aprova (`publicacao_pedida_em`).
7. **Papéis no evento:** `dono` (tudo, inclusive domínio e excluir), `organizacao` (gerencia), `monitor` (só dia do
   evento: QR, credenciar, presença). Papel por e-mail só vale para e-mail confirmado (link, OAuth ou SUAP).

## Tabelas novas

- `eventos`: `id`, `slug` (único, `[a-z0-9-]{3,40}`), `nome`, `sigla`, `resumo`, `descricao`, `inicio` e `fim` (datas),
  `hora_inicio`, `hora_fim`, `fuso`, `local`, `cidade`, `modalidade` (presencial | online | hibrido), `link_online`,
  `situacao`, `padrao` (bool), `ajustes` (JSON da marca, no formato de configuracao_evento), `inscricao` (JSON, abaixo),
  `dominio` (único, nulo), `dominio_token`, `dominio_situacao` (pendente | conferido | erro), `dominio_erro`,
  `dominio_conferido_em`, `publicacao_pedida_em`, `criado_por`, `criado_em`, `atualizado_em`.
- `participacoes`: `pessoa_id` + `evento_id` (chave), `papel`, `credenciado_em`, `inscrito_em`, `situacao`
  (confirmada | espera | cancelada, nula para quem só entrou), `respostas` (JSON), `criada_em`.

## API da plataforma (sem evento)

| Rota | O que faz |
| --- | --- |
| `GET /api/plataforma` | `{nome, dominioBase, podeCriar, podePublicar, administra, pessoa}`; `pessoa` nula sem sessão |
| `GET /api/eventos` | Eventos em que a pessoa é da equipe: lista de Evento com `papel` e `numeros {inscritos, credenciados, atividades}` |
| `POST /api/eventos` | `{nome, sigla?, slug?, inicio, fim, horaInicio?, horaFim?, local?, cidade?, modalidade?, cor?}` → 201 Evento |
| `GET /api/eventos/endereco?slug=` | `{slug, livre, motivo, sugestao}` |
| `GET/PATCH /api/eventos/{slug}` | Lê e muda o evento (organização) |
| `POST /api/eventos/{slug}/publicar` | Publica, ou registra o pedido. Volta o Evento |
| `POST /api/eventos/{slug}/{despublicar,encerrar,reabrir}` | Muda a situação |
| `POST /api/eventos/{slug}/duplicar` | `{nome, slug?, inicio}`: copia marca, formulário e atividades (datas deslocadas), nunca pessoas |
| `DELETE /api/eventos/{slug}` | Só rascunho sem inscritos, só dono |

**Evento** no JSON: `{slug, nome, sigla, resumo, descricao, inicio, fim, horaInicio, horaFim, fuso, local, cidade,
modalidade, linkOnline, situacao, fase, padrao, cor, logo, url, urlCaminho, dominio, publicacaoPedidaEm, papel, numeros,
faltas}`. `fase`: rascunho | antes | aovivo | depois. `url` é o melhor endereço que funciona agora. `faltas` lista o que
impede publicar: `[{campo, texto}]`.

## API do evento (com `/e/<slug>` na frente)

| Rota | O que faz |
| --- | --- |
| `GET /api/pagina` | Página pública: evento, inscrição (perguntas, vagas, prazo, situação), atividades e a minha inscrição |
| `POST /api/eu/inscricao` | `{respostas, atividades: [id]}` → inscreve no evento e nas atividades, numa transação só |
| `DELETE /api/eu/inscricao` | Cancela; chama a próxima pessoa da espera |
| `GET/PUT /api/org/inscricao` | Configuração da inscrição do evento |
| `GET /api/org/inscritos` | `?q=&situacao=&atividade=&pagina=` → `{total, itens}`; `.csv` para baixar |
| `PATCH /api/org/inscritos/{pessoa_id}` | `{situacao}` |
| `PUT /api/org/atividades/{id}/inscricao` | Inscrição de uma atividade: `{aberta, vagas, abre, fecha, grupo, perguntas}` |
| `GET/PUT/DELETE /api/org/dominio`, `POST /api/org/dominio/conferir` | Domínio próprio (só dono muda) |
| `GET /api/org/integracoes` | `[{id, nome, situacao: pronta\|desligada\|falta_configurar\|erro, detalhe, quemResolve: voce\|servidor\|instituicao}]` |
| `POST /api/org/integracoes/{id}/testar` | Testa sem mudar nada: `{ok, detalhe}` |

**Inscrição do evento** (`eventos.inscricao`): `{modo: "app"|"externa"|"livre", link, abre, fecha, vagas, espera,
aprovacao, perguntas: [Pergunta], mensagem}`.
**Pergunta**: `{id, rotulo, ajuda, tipo: "texto"|"longo"|"escolha"|"varias"|"sim_nao"|"numero"|"telefone",
obrigatoria, opcoes: []}`. Nome, e-mail, matrícula e curso vêm da conta e nunca viram pergunta.

## Domínio próprio

O painel pede só o domínio e mostra dois registros prontos para copiar: `CNAME <domínio> → <ETAL_DOMINIO_ALVO>` e
`TXT _evento.<domínio> → <token>`. "Conferir" consulta o DNS e diz qual dos dois falta e o que encontrou no lugar. O
certificado sai na primeira visita: o Caddy pergunta em `GET /api/plataforma/tls?domain=` e só recebe 200 para domínio
conferido, subdomínio de evento publicado ou o próprio endereço da plataforma.

Entrada por OAuth volta sempre para o endereço principal (é o único cadastrado nos provedores) e dali segue para o
domínio do evento com um passe de uso único, preso ao domínio de destino e válido por 60 segundos.

## SUAP, SIGAA e celular

O Supaco fala com o SUAP pelo navegador e guarda o token no aparelho. Aqui o celular nunca fala com o SUAP: a API faz a
conversa e o app recebe só o cookie da sessão, igual no navegador, no PWA e num app Android.
O login pelo SUAP usa a suapy (`suapy.web.OAuthWeb`, com PKCE e state no servidor). O SIGAA não tem uma API única: cada
universidade libera a sua, por isso aparece como integração que depende da instituição.
