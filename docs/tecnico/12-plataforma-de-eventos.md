# Plataforma de eventos

Uma instalação passa a atender vários eventos. Este documento é o contrato entre a API, o painel, a página de inscrição
e a página de apresentação.

## Decisões

1. **Pessoa é da plataforma; participação é do evento.** Uma conta entra em vários eventos. Papel, credenciamento e
   inscrição ficam em `participacoes` (pessoa + evento). A inscrição aberta cria uma pessoa avulsa com acesso
   exclusivo ao evento, sem identidade na plataforma.
2. **O evento vem do endereço**, nunca do corpo do pedido. Três formas, na ordem em que a API procura:
   - caminho: `/e/<slug>/` (sempre funciona, sem DNS). O servidor web tira o prefixo dos arquivos; na API, o middleware
     tira o prefixo de `/e/<slug>/api/...` e de `/e/<slug>/q/...`;
   - domínio próprio conferido: `semana.ifrn.edu.br`;
   - subdomínio: `<slug>.<ETAL_DOMINIO_BASE>`.
   Sem nenhuma delas, a raiz é a plataforma: mostra a apresentação. Na API, vale o evento padrão (o ETAL que já existe).
   A raiz leva a `/e/etal/` os links antigos, os QRs impressos e os apps instalados (`?qr=`, `?abrir=`, `?origem=app`...).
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

- `eventos`: `id`, `slug` (único, `[a-z0-9-]{3,40}`, exceto `novo` e `convite` para novos eventos), `nome`, `sigla`, `resumo`, `descricao`, `inicio` e `fim` (datas),
  `hora_inicio`, `hora_fim`, `fuso`, `local`, `cidade`, `modalidade` (presencial | online | hibrido), `link_online`,
  `situacao`, `padrao` (bool), `ajustes` (JSON da marca, no formato de configuracao_evento), `inscricao` (JSON, abaixo),
  `dominio` (único, nulo), `dominio_token`, `dominio_situacao` (pendente | conferido | erro), `dominio_erro`,
  `dominio_conferido_em`, `publicacao_pedida_em`, `criado_por`, `criado_em`, `atualizado_em`.
- `participacoes`: `pessoa_id` + `evento_id` (chave), `papel`, `credenciado_em`, `inscrito_em`, `situacao`
  (confirmada | espera | cancelada, nula para quem só entrou), `respostas` e `dados` (JSON), `criada_em`.
- `credenciais` usa a chave composta de `provedor` e `evento_id`. Guarda `cifrada` e `atualizada_em`.
- `convites` guarda `id`, `evento_id`, `papel`, `token_hash` único, `criado_por` e `expira_em`.
- A revisão `0022` acrescenta também `pessoas.origem_cafe`, identificador opcional do perfil no proxy do evento.
  Voltar à `0021` descarta os complementos, as credenciais, os vínculos com esses proxies e os links de convite.
- A revisão `0023` cria `acessos_inscricao` com `pessoa_id`, `evento_id`, `token_hash`, `expira_em` e os hashes
  opcionais `chave_hash` e `pedido_hash`. A chave de reenvio é única por evento. O downgrade preserva as
  participações e elimina os acessos avulsos e o controle de reenvio.

## API da plataforma (sem evento)

| Rota | O que faz |
| --- | --- |
| `GET /api/plataforma` | `{nome, dominioBase, podeCriar, podePublicar, administra, pessoa}`; `pessoa` nula sem sessão |
| `GET /api/plataforma/entradas` | Instituições e disponibilidade de entrada no contexto atual |
| `GET /api/convites/{token}` | Público, limitado por IP. Devolve `{evento:{nome,cor,slug,logo}, papel, quem}` |
| `POST /api/convites/{token}/aceitar` | Exige conta confirmada. Devolve `{slug, papel}` |
| `GET /api/eventos` | Eventos em que a pessoa é da equipe: lista de Evento com `papel` e `numeros {inscritos, credenciados, atividades}` |
| `POST /api/eventos` | `{nome, sigla?, slug?, inicio, fim, horaInicio?, horaFim?, local?, cidade?, modalidade?, cor?}` → 201 Evento |
| `GET /api/eventos/endereco?slug=` | `{slug, livre, motivo, sugestao}` |
| `GET /api/eventos/{slug}` | Lê o evento para a equipe, inclusive monitor |
| `PATCH /api/eventos/{slug}` | Dono e organização alteram os campos enviados. `horaInicio` e `horaFim` aceitam `HH:MM` ou `null`. Para online e híbrido, `linkOnline` é obrigatório ao publicar |
| `POST /api/eventos/{slug}/publicar` | Publica, ou registra o pedido. Volta o Evento |
| `POST /api/eventos/{slug}/{despublicar,encerrar,reabrir}` | Volta o Evento. Não se pode despublicar o evento padrão. Transição inválida devolve 409 |
| `POST /api/eventos/{slug}/duplicar` | `{nome, slug?, inicio}`: copia marca, formulário e atividades (datas deslocadas), nunca pessoas, convites ou credenciais |
| `DELETE /api/eventos/{slug}` | Só rascunho sem inscritos, só dono |

**Evento** no JSON: `{slug, nome, sigla, resumo, descricao, inicio, fim, horaInicio, horaFim, fuso, local, cidade,
modalidade, linkOnline, situacao, fase, padrao, cor, logo, url, urlCaminho, dominio, publicacaoPedidaEm, papel, numeros,
faltas}`. `fase`: rascunho | antes | aovivo | depois. `url` é o melhor endereço que funciona agora. `faltas` lista o que
impede publicar: `[{campo, texto}]`.
`urlCaminho` termina em `/e/<slug>/` e pode incluir a origem. As ferramentas do painel anterior abrem em
`<urlCaminho>admin.html#<seção>`. Em `numeros`, `inscritos` conta só as inscrições confirmadas.

## API do evento (com `/e/<slug>` na frente)

| Rota | O que faz |
| --- | --- |
| `GET /api/pagina` | Página pública: evento, inscrição (perguntas, vagas, prazo, situação), atividades, `meusDados` e a minha inscrição |
| `POST /api/eu/inscricao` | `{dados?, respostas, atividades: [id], formularios: {<id>: {respostas}}}` → inscreve no evento e nas atividades, numa transação só. Cada formulário deve ser de uma atividade escolhida |
| `POST /api/inscricao/aberta` | Sem sessão. Recebe `{nome, dados?, respostas?, atividades?, formularios?, idempotencia?}` e devolve a inscrição com `linkVolta` |
| `GET /api/inscricao/voltar?t=<token>` | Abre a sessão avulsa e redireciona para a inscrição no mesmo evento |
| `DELETE /api/eu/inscricao` | Cancela; chama a próxima pessoa da espera |
| `GET/PUT /api/org/inscricao` | Configuração da inscrição do evento |
| `GET /api/org/inscritos` | `?q=&situacao=&atividade=&pagina=1&todos=1` → `{total, itens}`. Páginas de 50. Sem `todos`, só inscrições, inclusive canceladas |
| `GET /api/org/inscritos/por-dia` | `[{dia: "AAAA-MM-DD", n}]` em ordem crescente. Conta confirmadas e em espera, sem as canceladas |
| `GET /api/org/inscritos.csv`, `GET /api/org/presencas.csv` | Planilhas da organização. A primeira aceita `q`, `situacao` e `atividade` e inclui as respostas do evento. A segunda traz as presenças por atividade |
| `GET /api/org/inscritos/{pessoa_id}` | Detalhe da inscrição para a organização, com os campos visíveis e conflitos |
| `PATCH /api/org/inscritos/{pessoa_id}` | `{situacao}` |
| `PUT /api/org/atividades/{id}/inscricao` | Inscrição de uma atividade: `{aberta, vagas, abre, fecha, grupo, perguntas}` |
| `DELETE /api/org/atividades/{id}` | Apaga a atividade e suas inscrições. Devolve 204 sem corpo, 404 se não existe neste evento ou 409 se já houve presença |
| `GET/PUT /api/org/configuracoes` | `{arquivo, ajustes, emUso, atualizadoEm}`. O PUT recebe diretamente os ajustes completos, inclusive `app`, `login.metodos` e `modulos` |
| `POST /api/org/configuracoes/logo` | `{dados}` com a imagem em data URL → `{url}` para salvar em `app.icone`. A leitura usa o prefixo do evento |
| `GET/POST /api/org/equipe`, `DELETE /api/org/equipe/{identificador}` | Volta `{membros}`. O POST recebe `{identificador, papel}` para dar acesso de organização ou monitor |
| `GET/POST /api/org/convites`, `DELETE /api/org/convites/{id}` | Lista, cria ou revoga links da equipe |
| `GET /api/org/credenciais`, `PUT/DELETE /api/org/credenciais/{provedor}` | Só o dono gerencia as credenciais do evento |
| `POST /api/org/credenciar/{pessoa_id}` | Registra a chegada. Também disponível para monitor |
| `POST /api/org/avisos` | `{titulo, texto, atividade}` com id ou `null` → 201. Em `GET /api/avisos` cada aviso traz `id`, `title`, `text`, `activity`, `time` e `at` |
| `GET/PUT/DELETE /api/org/dominio`, `POST /api/org/dominio/conferir` | Domínio próprio (só dono muda) |
| `GET /api/org/integracoes` | `[{id, nome, situacao: pronta\|desligada\|falta_configurar\|erro, detalhe, quemResolve: voce\|servidor\|instituicao}]` |
| `POST /api/org/integracoes/{id}/testar` | Testa sem mudar nada: `{ok, detalhe}` |

**Inscrição do evento** (`eventos.inscricao`): `{modo: "app"|"externa"|"livre", link, abre, fecha, vagas, espera,
aprovacao, campos, perguntas: [Pergunta], mensagem}`.
`abre` e `fecha` são datas e horas locais do evento ou `null` para deixar o limite em aberto.
Em `/pagina`, `inscricao.situacao` pode ser `antes`, `aberta`, `espera`, `esgotada`, `fechada`, `externa` ou `livre`.
Quando as vagas acabam, `espera` permite entrar na fila. Com aprovação manual, a inscrição da pessoa também fica
em `espera` até a equipe confirmar, mesmo com vagas. Nesse caso, uma desistência não promove ninguém automaticamente.
Na atividade, `inscricao.ocupadas` é só de leitura. O PUT preserva os campos omitidos.

### Dados da inscrição

O nome do crachá vem da conta e é obrigatório. O painel escolhe os demais campos em `inscricao.campos`.
A leitura de um formulário antigo devolve os valores abaixo, sem tornar os campos obrigatórios.

```json
{"email": true, "matricula": true, "curso": true, "instituicao": true, "telefone": false}
```

Um PUT sem `campos` mantém a configuração anterior, inclusive a ausência dela. Enviar `campos`, mesmo com os
valores acima, ativa a exigência. Em `/pagina`, `meusDados` traz nome, e-mail, matrícula, curso e instituição da
conta ou é nulo sem sessão. A matrícula confirmada tem preferência sobre a informada no perfil.

Em `POST /api/eu/inscricao`, `dados` completa o que estiver ligado e faltar na conta. Os limites são 254 caracteres
para e-mail válido, 40 para matrícula, 200 para curso ou instituição e 24 para telefone. Se faltar um valor, a API
devolve 422 com `Falta informar: ...`. Só os complementos pedidos ficam em `participacoes.dados`. Eles nunca alteram
a conta, confirmam identidade, concedem acesso ou servem para registrar presença por matrícula. Desligar um campo
o retira da busca, da lista, do detalhe e das colunas das planilhas, inclusive em inscrições anteriores.

**Lista de pessoas.** Cada item traz `{pessoa: {id, nome, matricula?, email?, curso?, instituicao?, telefone?}, situacao, respostas,
inscritoEm, credenciadoEm, atividades: [id]}`. Com `todos=1` entram também participantes que só abriram o app
(`situacao: null`). A equipe só aparece se tiver inscrição ou chegada. O filtro `credenciada` busca por chegada.
Monitor precisa de pelo menos dois caracteres em `q` e recebe `respostas: {}`. E-mail e telefone, quando ligados, chegam nulos para monitor.

**Pergunta**: `{id, rotulo, ajuda, tipo: "texto"|"longo"|"escolha"|"varias"|"sim_nao"|"numero"|"telefone",
obrigatoria, opcoes: []}`. Nome, e-mail, matrícula e curso têm campos próprios.

### Inscrição sem login

Para receber inscrições só por formulário, envie os seis métodos desligados em `PUT /api/org/configuracoes`.
O PUT continua substituindo os ajustes completos. Preserve os outros ajustes que o evento usa.

```json
{
  "login": {
    "metodos": {
      "instituicao": false, "email": false, "google": false,
      "microsoft": false, "sigaa": false, "cafe": false
    }
  }
}
```

`GET /api/pagina` informa `inscricao.semLogin`. Basta um método ligado, mesmo sem credencial, para esse
indicador ser falso. A equipe continua usando a conta da plataforma no painel. Se o próprio evento padrão
desligar tudo, a raiz `/api/auth` usa os métodos do arquivo e as credenciais do servidor. O caminho explícito
`/e/etal/api/auth` respeita os métodos desligados.

`POST /api/inscricao/aberta` aceita pedidos somente com `semLogin: true`, evento publicado e modo `app`.
Nos demais casos devolve 409 ou 404 para um rascunho oculto. O limite é de 60 envios por hora por IP e evento.
O nome é obrigatório e tem até 200 caracteres. Os demais dados seguem `campos`, inclusive a regra dos eventos
antigos sem configuração salva. Para pedir só o nome, desligue também os cinco campos da inscrição.
Valem os mesmos prazos, perguntas, vagas, fila, aprovação e regras das atividades da inscrição com login.
O servidor grava pessoa, participação, atividades e acesso em uma transação.

Cada envio novo cria uma pessoa avulsa. O nome vai para o crachá. A matrícula e o e-mail digitados ficam
na participação, sem vínculo com logins ou permissões de equipe, mesmo se coincidirem com uma conta real.
O cookie HttpOnly da inscrição vale só no evento e convive com o cookie da plataforma. Permite consultar
`/api/eu` e `/api/pagina`, inclusive o crachá e `minhaInscricao`. A equipe usa o cookie da plataforma.

A resposta inclui `linkVolta` para abrir a inscrição em outro aparelho. O link pessoal permite acesso a quem
o possuir. Guarde-o em local privado. O banco conserva apenas o hash do token aleatório. O link é reutilizável
por 30 dias a partir da inscrição, enquanto o evento estiver publicado e a inscrição estiver confirmada ou
em espera. O redirecionamento remove o token do endereço. A sessão vence no mesmo prazo.

A chave opcional `idempotencia` (também aceita como `chaveIdempotencia`, de 1 a 128 caracteres) deve ser
gerada uma vez por envio e repetida em novas tentativas. Com a mesma sessão e os mesmos dados, o servidor
devolve a inscrição existente com o link. Sem essa sessão ou com outro conteúdo, devolve 409 sem conceder
acesso nem ocupar outra vaga. Uma mesma chave pode ser usada em eventos diferentes.

## Convites de equipe

Dono e organização enviam `{papel: "organizacao"|"monitor"}`. O POST devolve 201 com
`{id, papel, url, expiraEm}`. Só essa resposta inclui a URL, no formato
`<url_publica>/painel/convite/<token>`. O token aleatório usa 64 caracteres hexadecimais minúsculos.
Durante o login ele fica em cookie temporário HttpOnly no navegador de origem. O banco só guarda o hash.
O GET da organização lista os links ativos sem URL nem token. O DELETE devolve 204 e preserva quem já entrou.

O link vale sete dias (vencimento em UTC) e pode ser usado por várias pessoas, inclusive para um rascunho.
A consulta pública informa em `quem` o nome de quem convidou. O limite é de 60 pedidos por IP por minuto,
somando consulta e aceite. Convite vencido, revogado ou de outro evento devolve 404. O aceite exige a mesma
confirmação de identidade que a criação de evento, preserva o papel mais alto e nunca concede o de dono.
A organização remove o acesso individual em `/org/equipe`.

## Credenciais e entradas

O GET do dono devolve uma lista de `{provedor, configurada, clientId, atualizadaEm, retorno}`. O identificador
aparece mascarado. `configurada` indica a credencial local. `retorno` é a URL principal a cadastrar no provedor.
O PUT substitui todos os campos daquele provedor e devolve o mesmo resumo. O DELETE devolve 204.

| Provedor | Campos do PUT |
| --- | --- |
| `suap` | `clientId`, `clientSecret` |
| `sigaa` | `clientId`, `clientSecret`, `apiKey` |
| `cafe` | `clientId`, `clientSecret`, `autorizar`, `token`, `perfil` |
| `google`, `microsoft` | `clientId`, `clientSecret` |

Para habilitar a gravação, o servidor precisa de `cryptography` (dependência opcional em
`backend/requirements-credenciais.txt`) e de `ETAL_CHAVE_CREDENCIAIS`, chave Fernet de 32 bytes aleatórios
em base64 URL-safe. A imagem do backend inclui a dependência. Guarde a chave fora do banco e compartilhe-a entre as instâncias. Sem a biblioteca ou a
chave, a gravação e a leitura de material cifrado devolvem 503. A chave anterior é necessária para ler o que
foi salvo com ela. A configuração completa é cifrada e fica fora de `ajustes` e dos passes.

A entrada, `/auth/metodos`, `/plataforma/entradas` e `/org/integracoes` usam primeiro o conjunto do evento.
Na ausência dele vale o do servidor. Os botões respeitam `login.metodos`. Alterar a instituição apaga a
credencial SUAP local. O endereço vem de `instituicoes.json`. Com credencial local, `pagina` fica disponível
e tanto OAuth quanto senha usam a sigla na matrícula, por exemplo `IFAL-2023001`.

Os três endereços CAFe precisam de HTTPS e nome DNS público. A API confere o DNS ao salvar e ao usar, recusa
IPs literais ou destinos internos, fixa o IP validado nas conexões e não segue redirecionamentos. O proxy
escolhido pelo evento identifica um perfil de visitante próprio. Seus dados não confirmam e-mail, vínculo
institucional ou acesso a outra conta da plataforma.

### Apresentação

`ETAL_SIMULAR_ENTRADAS=1` exige `ETAL_LOGIN_DEV=1` na inicialização. Cada entrada habilitada sem credencial
abre `/api/auth/simulada`, com três pessoas fictícias. A escolha usa o estado, o navegador, o destino e o passe
de uso único da entrada normal. O e-mail entra imediatamente sem SMTP. As contas usam `@exemplo.test`,
ficam sem identidade confirmada e não podem assumir contas reais nem obter acesso de equipe.

## Domínio próprio

O painel pede só o domínio e mostra dois registros prontos para copiar: `CNAME <domínio> → <ETAL_DOMINIO_ALVO>` e
`TXT _evento.<domínio> → <token>`. "Conferir" consulta o DNS e diz qual dos dois falta e o que encontrou no lugar. O
certificado sai na primeira visita: o Caddy pergunta em `GET /api/plataforma/tls?domain=` e só recebe 200 para domínio
conferido, subdomínio de evento publicado ou o próprio endereço da plataforma.

Entrada por OAuth volta sempre para o endereço principal (é o único cadastrado nos provedores) e dali segue para o
domínio do evento com um passe de uso único, preso ao domínio de destino e válido por 60 segundos.
Na abertura do OAuth, `volta` indica a página de destino. Aceita `inscricao`, `professor` ou `painel.html` com
fragmento opcional, como `painel.html#/feira/pessoas`. Também aceita `painel/convite/<token>`. O cliente codifica o valor inteiro na consulta.
O servidor preserva o prefixo do evento e põe `?login=ok` antes do fragmento. Outros destinos voltam à raiz do evento.

## SUAP, SIGAA e celular

O Supaco fala com o SUAP pelo navegador e guarda o token no aparelho. Aqui o celular nunca fala com o SUAP: a API faz a
conversa e o app recebe só o cookie da sessão, igual no navegador, no PWA e num app Android.
O login pelo SUAP usa a suapy (`suapy.web.OAuthWeb`, com PKCE e state no servidor). O SIGAA não tem uma API única: cada
universidade libera a sua, por isso aparece como integração que depende da instituição.
