# Marca e white label

O app serve a outro evento ou a outra instituição trocando um arquivo: `backend/app/marca.json`. A API lê esse arquivo e o
`npm run app` gera a partir dele o `prototipo/marca.js`, o `manifest.webmanifest` e os trechos marcados das páginas
(`<!-- marca:cabecalho -->`, `<!-- marca:rodape -->` e os títulos). O padrão é o VIII ETAL no IFRN Campus Pau dos Ferros.

## O que vai na marca

| Parte | Campos | Onde aparece |
| --- | --- | --- |
| `app` | `nome`, `palavra` e `complemento` (o "etal" e o "connect" do cabeçalho), `descricao`, `url`, `imagem`, `cor`, `cores`, `corNome`, `simbolo`, `icone` | Título da aba, instalação do app, prévia do link, cabeçalho, cor de todas as telas (app, painel, professor e telão). `cores` é opcional: sem ela, os tons claro, escuro e do tema noturno saem de `cor`. `simbolo: "hexagonos"` desenha os hexágonos do ETAL; outro valor usa a logo do evento. `icone` (padrão `assets/icon.svg`) é o ícone da aba e dos cabeçalhos do painel e do professor; os ícones do app instalado (`assets/pwa/*.png`) ainda precisam ser trocados à mão |
| `evento` | `sigla`, `nome`, `edicao`, `ano`, `periodo`, `logo`, `sobre`, `areas`, `formatos`, `edicoes`, `site`, `portal`, `inscricao` | Textos do app ("Agora no ETAL"), tela "O que é o ETAL", retrospectiva, QRs impressos, planilha do professor |
| `instituicao` | `sigla`, `nome`, `curto`, `cidade`, `regiao`, `lugar`, `site`, `cidades` | Crachá, rodapé, painel da organização (participantes da instituição x visitantes), sugestões de cidade do visitante |
| `login` | `nome`, `url`, `modo`, `membros`, `visitantes` | Tela de entrada. `url` é o SUAP da instituição |
| `presenca` | `qr`, `passo`, `semInternet`, `atrasoRevisar`, `monitorLe` | Como a presença é registrada no evento (ver Presença, abaixo) |
| `visual` | `perfil`, `horizonte` | `perfil` escolhe um visual pronto de `backend/app/perfis.json` (cores, cores dos gráficos e topo); o que a marca disser por cima vale mais. O ETAL usa `"pau-dos-ferros"`, o visual validado no VIII ETAL. `horizonte` é o desenho no topo da tela inicial: `"serra"` (padrão, só serra, mata e carnaúbas, serve para qualquer lugar), `"campus"` (o prédio do IFRN Pau dos Ferros, que vem do perfil) ou o endereço de uma foto ou desenho do campus da instituição (`"assets/horizonte.png"`) |
| `graficos` | `membros`, `membrosNoite`, `visitantes` | Cores dos gráficos do painel (quem é da instituição e visitantes). Sem elas, saem de `app.cor` e do perfil |
| `modulos` | `mapa`, `campeonatos`, `publicacoes`, `avaliacoes`, `suap` | Liga ou desliga cada parte. Desligada some do app e do painel |
| `grupo` | `sigla`, `nome`, `logo`, `sobre`, `numeros`, `coordenacao`, `site`, `email`, `areas`, `projetos` | Tela do grupo que realiza (NADIC), selo de bolsista e a pergunta do perfil. Sem `grupo`, tudo isso some |

## Entrada pelo SUAP

`login.modo` diz como quem é da instituição entra:

- `pagina_e_reserva` (padrão): o botão que abre a página de login do SUAP (OAuth2, pela biblioteca suapy). A matrícula e
  a senha digitadas no app só aparecem como reserva: quando a página não está cadastrada no servidor, está mal
  cadastrada ou não respondeu (o app volta com `?login=suap-indisponivel`).
- `senha_e_pagina`: matrícula e senha e, abaixo, "Entrar pela página do SUAP".
- `pagina`: só o botão da página. `senha`: só matrícula e senha.

A entrada pela página do SUAP precisa de uma aplicação OAuth2 registrada pela TI da instituição, com o retorno
`https://DOMINIO/api/auth/suap/retorno`, e das variáveis `ETAL_SUAP_CLIENT_ID` e `ETAL_SUAP_CLIENT_SECRET`. Os endereços
de autorização, token e perfil saem de `ETAL_SUAP_API_URL` (padrão: `login.url` da marca); só é preciso definir
`ETAL_SUAP_AUTHORIZE_URL`, `ETAL_SUAP_TOKEN_URL` ou `ETAL_SUAP_USERINFO_URL` se o SUAP da instituição usar outros caminhos.

Quem entrou por Google, e-mail ou outra forma pode ligar a conta do SUAP depois, no Perfil ("Ligar minha conta do
SUAP", `/api/auth/suap?ligar=1`): a conta passa a ter matrícula, curso e foto do SUAP e guarda o e-mail. Se aquela
matrícula já for de outra conta do app, o app avisa e não junta as duas.

## Formas de entrar

`login.metodos` liga ou desliga cada forma de entrar no evento. Uma forma desligada some da tela e a API recusa. Uma
forma ligada só aparece quando o servidor tem as credenciais dela (`/api/auth/metodos`).

| Forma | Para quem | Precisa no servidor |
| --- | --- | --- |
| `email` | Todo mundo: link de entrada no e-mail, sem senha | SMTP (`ETAL_SMTP_*`). Sem SMTP, entra direto sem confirmar o e-mail |
| `google` | Todo mundo | `ETAL_GOOGLE_CLIENT_ID` e `ETAL_GOOGLE_CLIENT_SECRET` |
| `microsoft` | Todo mundo (conta pessoal, escolar ou do trabalho) | `ETAL_MICROSOFT_CLIENT_ID` e `ETAL_MICROSOFT_CLIENT_SECRET` (Microsoft Entra) |
| `instituicao` | Quem tem SUAP (IFs) | Ver Entrada pelo SUAP |
| `sigaa` | Universidades com SIGAA que liberam a API (padrão: UFRN) | `ETAL_SIGAA_CLIENT_ID`, `ETAL_SIGAA_CLIENT_SECRET` e `ETAL_SIGAA_API_KEY` |
| `cafe` | Instituições da federação CAFe (RNP) | Um proxy OpenID Connect da federação e `ETAL_CAFE_CLIENT_ID`/`_SECRET` |

- `login.provedores.<forma>` troca nome, sigla e endereços (`autorizar`, `token`, `perfil`, `escopo`). Na Microsoft,
  `tenant` (padrão `common`) limita a uma organização. No SIGAA, `sigla` vai na frente da matrícula (`UFRN-ana.souza`).
  A CAFe é SAML: o app não fala SAML, então os endereços do proxy (SATOSA ou o serviço da RNP) vão em
  `login.provedores.cafe`.
- `login.vinculos` marca o vínculo pelo domínio do e-mail, em qualquer forma de entrar:
  `{"escolar.ifrn.edu.br": "aluno", "ifrn.edu.br": "servidor"}`. Vale o domínio mais longo. Conta comum (Gmail) fica
  como visitante. Na CAFe, o vínculo vem da federação (`eduPersonAffiliation`).
- `login.google.dominios` limita o Google a alguns domínios; vazio (padrão) aceita qualquer conta Google verificada.
- `login.pedirMatricula`: `{"ligado": true, "rotulo": "Matrícula", "para": ["aluno"]}` faz o app pedir a matrícula uma
  vez, no primeiro acesso, a quem entrou sem ela. `para` diz para quais vínculos (vazio = todos). A matrícula digitada
  não é conferida no SUAP.
- Outras instituições com SUAP: `login.outras` é uma lista de `{"sigla": "IFPB", "nome": "IFPB", "url": "https://suap.ifpb.edu.br"}`.
  A tela mostra um campo Instituição e a matrícula fica salva como `IFPB-20231234`, para não colidir com a da casa.
  Nesse caso troque `login.membros` por algo como "Tenho SUAP".

## Perfis de visual

`backend/app/perfis.json` guarda visuais prontos. Cada perfil tem `nome`, `app.cor`, `app.cores`, `graficos` e `visual`.
Para outra instituição, crie um perfil com as cores dela (ou só ponha `app.cor` na marca, e os tons saem da cor) e
aponte `visual.perfil` para ele. Os tons do perfil só valem quando a marca usa a mesma `app.cor` do perfil; outra cor
gera os próprios tons.

## Presença

- `qr`: `"muda"` (o QR na tela da sala troca a cada `passo` segundos e uma foto dele chega vencida), `"fixo"` (o QR
  impresso de sempre) ou `"os_dois"` (aceita os dois). Cada evento escolhe se aceita QR impresso.
- `semInternet`: o que acontece com a leitura guardada no celular sem internet e enviada depois. `"contar"` (padrão):
  conta direto e só vai para Revisar se chegou mais de `atrasoRevisar` minutos depois de lida (padrão 120), porque a
  hora vem do relógio do celular. `"revisar"`: sempre vai para Revisar. `"aceitar"`: conta sem revisão. `"recusar"`:
  não vale.
- `monitorLe` (padrão `true`): monitores e organização também registram a presença lendo o QR do crachá do
  participante. No app, em Organização → QRs, o botão "Ler QR do crachá" abre a câmera para a atividade escolhida; cada
  crachá lido registra a presença (via `monitor`) e a câmera segue aberta para o próximo. O QR do crachá leva um código
  assinado que vale 24 horas e se renova quando o app abre.
- A tela do QR da sala (`telao.html`) abre para a organização, para os monitores (que entram pela equipe do painel) e
  para os professores, pelo botão "QR da sala" no painel do professor (`/api/sala/*`).

## Trocar de evento

1. Copie `backend/app/marca.json`, troque os textos e ponha as logos em `prototipo/assets/`.
2. Gere o app com a nova marca: `MARCA=/caminho/marca.json npm run app && npm run pwa`.
3. Na API, aponte `ETAL_MARCA=/caminho/marca.json`. Com o arquivo no próprio repositório, basta editar o padrão.
4. Ajuste as variáveis do evento no SUAP: `ETAL_SUAP_EVENTO`, `ETAL_SUAP_TIPO_PARTICIPANTE` e `ETAL_SUAP_INSCRICOES_URL`.

## O que ainda é do campus de Pau dos Ferros

Ficam para uma segunda etapa, porque dependem de levantamento de cada lugar: o mapa 3D e a planta dos blocos
(`campus-data.js`, `plan-data.js`, `mapa3d/`), o céu do Alto Oeste na tela inicial, os dados de demonstração
(`data.js` e `backend/app/demo.py`) e o ícone do app instalado (`prototipo/assets/icon.svg`).
