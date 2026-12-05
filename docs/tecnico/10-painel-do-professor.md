# Painel do professor

Página `professor.html` (em produção, `/professor`). Mostra ao professor os alunos dos diários dele no SUAP e o que cada um fez no ETAL: presenças, horários das leituras do QR, situação no SUAP, alertas e favos da colmeia. A planilha responde direto o que o professor precisa: quem foi ao ETAL e quantas horas fez.

## Na tela

- À esquerda, "Todos os alunos" e as turmas do SUAP, com o número de alunos para revisar em cada uma.
- No alto, quatro cartões que também filtram a lista: Presentes, Revisar, Fora do SUAP e Faltaram.
- Os selos são curtos (Presente, Revisar, Faltou, Não foi, Sem app; No SUAP, Fora do SUAP, Lotado, Sem inscrição, A enviar). O motivo aparece ao passar o mouse e, ao abrir o aluno, escrito ao lado do selo.
- Cada aluno aparece com foto, matrícula, curso, situação, as atividades com a hora das leituras, o primeiro alerta e a colmeia. Ao abrir, cada presença mostra uma linha do tempo com o horário da atividade, a entrada e a saída.
- Quem ministrou um minicurso ganha o selo "Ministrou", uma conquista extra que também aparece na colmeia do detalhe e na planilha ("Ministrou ..." em Atividades, com as horas do minicurso). A lista é por matrícula, guardada no banco (`configuracoes`, chaves `ministrantes:<atividade>`), porque o nome da programação nem sempre bate com o do SUAP: `python -m app.importar ministrantes ministrantes.json`, com `{"id-da-atividade": ["matrícula"]}`.
- A busca do topo procura em todas as turmas por nome, matrícula, curso, atividade ou turma, sem diferença de acento ou maiúscula, e destaca o trecho encontrado. Atalho: `/`. `Esc` limpa.

## Como as turmas chegam

1. O professor entra com o SUAP (matrícula e senha, ou pela página do SUAP com `?volta=professor`).
2. Se `GET /api/rh/eu/` diz que a conta é de servidor (`tipo_usuario` começando por "Servidor"), o servidor lê `GET /api/ensino/meus-diarios/` com o mesmo token. Sem diário aberto, tenta o período letivo mais recente (`meus-periodos-letivos` e `meus-diarios/{ano}/{periodo}/`). Diário sem `participantes` busca os alunos em `diarios/{id}/alunos/` (até 20).
3. Cada diário vira uma turma (código, disciplina, sigla, curso, nível, horários e alunos com matrícula, nome e foto) e fica em `turmas_professor`. A leitura se repete a cada entrada. Uma falha do SUAP nesse passo não impede o login.

Conta de aluno não gera chamada aos diários. O token do SUAP não é guardado.

## Planilha

O botão "Baixar planilha", no alto do painel, oferece três formatos (`GET /api/professor/planilha`):

- Todas as turmas: um `.xlsx` com a aba Resumo (quantos foram ao ETAL em cada turma e a média de horas), uma aba por turma e a aba Presenças.
- Só a turma aberta (`?turma=<id>`).
- Cada turma num arquivo (`?separadas=true`): um `.zip` com uma planilha por turma.

A aba de cada turma tem um aluno por linha: Aluno, Matrícula, Foi ao ETAL (Sim ou Não), Dias, Horas e Atividades. "Foi ao ETAL" é Sim para quem credenciou na recepção ou leu o QR de alguma atividade; conta tudo o que o app registrou, sem pedir conferência. As horas somam a duração das atividades, sem contar duas vezes o mesmo horário. A aba Presenças traz uma linha por atividade com os horários das leituras e, só quando há, uma observação (QRs de salas diferentes em sequência, ou entrada mais de 3 h depois do fim).

As abas têm cabeçalho fixo, filtros e impressão em paisagem ajustada à largura da folha.

## Formato real das respostas do SUAP

A cada entrada de professor, o servidor guarda em `suap_formatos` o formato do que o SUAP respondeu: uma linha por endpoint (`/api/rh/eu/`, `/api/ensino/meus-diarios/`, `/api/ensino/meus-periodos-letivos/`, `/api/ensino/diarios/{n}/alunos/`) com os status HTTP, as chaves, os tipos, os campos que às vezes vêm nulos ou faltam e o tamanho das listas. Os formatos de professores diferentes são somados. Valores não são guardados, só exemplos de campos que descrevem a turma (disciplina, horário, período, tipo de usuário). Serve de referência para outros projetos que usem a API do SUAP.

```sh
docker compose exec -T api python -m app.suap_formatos
```

## Regras das presenças

As mesmas no painel, na planilha e no envio ao SUAP (`backend/app/professor.py`: `analisar_presencas`, `escondidas` e `vale_no_suap`). Usam a hora da entrada (`presencas.em`), da saída (`presencas.saida_em`) e o horário da atividade. Foram combinadas com a organização depois do VIII ETAL: minicurso atrasou, QR foi liberado depois do começo e houve quem lesse o QR duas vezes sem querer.

| Situação | Regra | Pede revisão |
|---|---|---|
| Em sequência | QR de outra atividade lido com menos de 5 min de diferença | Sim |
| Muito depois do fim | Entrada mais de 3 h depois do fim | Sim |
| Depois do fim | Entrada até 3 h depois do fim | Não |
| QR lido duas vezes | Menos de 10 min entre entrada e saída | Não |
| Antes do início | Entrada mais de 30 min antes do início | Não |
| Atraso / saída cedo | Mais de 30 min depois do início / antes do fim | Não |
| Mesmo horário (outros tipos) | Presença em outra atividade sobreposta que não é minicurso | Não |
| Sem internet | Leitura guardada no aparelho e enviada depois | Não |

Minicursos no mesmo horário: fica um só. Ganha o que já vale no SUAP ou tem inscrição; sem isso, o de mais tempo entre entrada e saída. Os outros não aparecem no painel nem na planilha, e não vão ao SUAP.

O veredito da presença é Presente ou Revisar; o do aluno é o pior entre as presenças. Sem presença, o aluno fica como Faltou (inscrito no SUAP), Não foi (usou o app) ou Sem app.

## Situação no SUAP

Cada presença em minicurso e o credenciamento mostram a situação do envio ao SUAP (`suap_envios` e `suap_situacoes`, gravados pela sincronia):

| Selo | Quando |
|---|---|
| No SUAP | Presença confirmada no SUAP |
| Fora do SUAP | Não se inscreveu no evento pelo SUAP; credenciou no dia. O SUAP só adiciona participante com CPF: a organização baixa a lista no painel da organização (`GET /api/org/suap/importacao`), preenche o CPF e importa |
| Lotado | Foi ao minicurso, mas as vagas no SUAP acabaram. As vagas nunca são aumentadas |
| Sem inscrição | Está no evento, sem inscrição no minicurso, e a presença pede revisão |
| A enviar | Ainda não enviado (ou o SUAP não confirmou; vai de novo na próxima rodada) |

Na sincronia, quem foi a um minicurso sem inscrição e tem a presença válida pelas regras acima é inscrito pelo "Inscrever em atividades" do SUAP, mantendo as inscrições que já tinha, e a presença é marcada em seguida. Se o SUAP recusa por falta de vaga, fica Lotado e as rodadas automáticas não tentam de novo; "Enviar agora" tenta.

A inscrição vem de duas fontes: as listas de inscritos do SUAP guardadas em `inscritos_suap` (comparadas pelo nome, como na página pública do evento) e, para quem usa o app, os minicursos na agenda (que só entram pela inscrição).

## Quem vê o quê

- Professor: só os alunos dos próprios diários.
- Organização: também todos os participantes do evento (credenciados ou com presença), separados pelo curso informado no cadastro.
- Qualquer outra conta recebe 403.

Do perfil montado no app vão só bio, áreas e linguagens, e só se a pessoa publicou o perfil. Contatos não aparecem.

## Listas de inscritos do SUAP

Depois do fim das inscrições, a página pública do evento no SUAP continua no ar, mas sem os nomes. As listas são baixadas pela organização (lista de presença de cada atividade, só os nomes) e importadas:

```sh
python -m app.importar inscritos-por-nome listas.json   # {"id-da-atividade": ["Nome", ...]}
```

A lista de cada atividade do arquivo substitui a guardada, e quem já usa o app recebe o minicurso na agenda. Ninguém é criado. O arquivo com os nomes não vai para o Git.

## Testes

`backend/tests/test_professor.py`: leitura dos diários com um SUAP falso (paginação, diário sem alunos), conta de aluno sem chamadas, falha do SUAP sem efeito no login, vereditos e alertas, acesso do professor e da organização. Para ver a página sem uma conta de professor, `POST /api/auth/dev` com `"professor": true` (só com `ETAL_LOGIN_DEV=1`) cria duas turmas de teste com as pessoas do banco.
