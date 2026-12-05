# Painel do professor

Página `professor.html` (em produção, `/professor`). Mostra ao professor os alunos dos diários dele no SUAP e o que cada um fez no ETAL: presenças, horários das leituras do QR, inscrição no SUAP, alertas e favos da colmeia. O objetivo é apoiar a confirmação de presença no SUAP, que continua sendo feita pela organização.

## Na tela

- À esquerda, "Todos os alunos" e as turmas do SUAP, com o número de alunos para revisar em cada uma.
- No alto, quatro cartões que também filtram a lista: prontos para confirmar, revisar horários, sem inscrição no SUAP e inscritos que faltaram.
- Cada aluno aparece com foto, matrícula, curso, situação, as atividades com a hora das leituras, o primeiro alerta e a colmeia. Ao abrir, cada presença mostra uma linha do tempo com o horário da atividade, a entrada e a saída.
- A busca do topo procura em todas as turmas por nome, matrícula, curso, atividade ou turma, sem diferença de acento ou maiúscula, e destaca o trecho encontrado. Atalho: `/`. `Esc` limpa.

## Como as turmas chegam

1. O professor entra com o SUAP (matrícula e senha, ou pela página do SUAP com `?volta=professor`).
2. Se `GET /api/rh/eu/` diz que a conta é de servidor (`tipo_usuario` começando por "Servidor"), o servidor lê `GET /api/ensino/meus-diarios/` com o mesmo token. Sem diário aberto, tenta o período letivo mais recente (`meus-periodos-letivos` e `meus-diarios/{ano}/{periodo}/`). Diário sem `participantes` busca os alunos em `diarios/{id}/alunos/` (até 20).
3. Cada diário vira uma turma (código, disciplina, sigla, curso, nível, horários e alunos com matrícula, nome e foto) e fica em `turmas_professor`. A leitura se repete a cada entrada. Uma falha do SUAP nesse passo não impede o login.

Conta de aluno não gera chamada aos diários. O token do SUAP não é guardado.

## Planilha

O botão "Baixar planilha", no alto do painel, oferece três formatos (`GET /api/professor/planilha`):

- Todas as turmas: um `.xlsx` com a aba Resumo (contagem por situação em cada turma e legenda), uma aba por turma (um aluno por linha, com a situação colorida) e a aba Presenças (uma linha por atividade de cada aluno, com horários, inscrição no SUAP, situação e alertas, pronta para filtrar e conferir no SUAP).
- Só a turma aberta (`?turma=<id>`).
- Cada turma num arquivo (`?separadas=true`): um `.zip` com uma planilha por turma.

As abas têm cabeçalho fixo, filtros e impressão em paisagem ajustada à largura da folha.

## Formato real das respostas do SUAP

A cada entrada de professor, o servidor guarda em `suap_formatos` o formato do que o SUAP respondeu: uma linha por endpoint (`/api/rh/eu/`, `/api/ensino/meus-diarios/`, `/api/ensino/meus-periodos-letivos/`, `/api/ensino/diarios/{n}/alunos/`) com os status HTTP, as chaves, os tipos, os campos que às vezes vêm nulos ou faltam e o tamanho das listas. Os formatos de professores diferentes são somados. Valores não são guardados, só exemplos de campos que descrevem a turma (disciplina, horário, período, tipo de usuário). Serve de referência para outros projetos que usem a API do SUAP.

```sh
docker compose exec -T api python -m app.suap_formatos
```

## Veredito

O veredito parte da inscrição no SUAP: num minicurso, só quem estava inscrito pode ter a presença confirmada lá.

| Veredito | Quando |
|---|---|
| Pode confirmar | Presença com inscrição (ou atividade sem inscrição prévia) e nenhum alerta forte |
| Revisar | Algum alerta forte |
| Sem inscrição no SUAP | Presença num minicurso ou oficina sem inscrição |
| Inscrição sem presença | Inscrito no SUAP, sem leitura do QR |
| Sem presença / Não usou o app | Nada a confirmar |

O veredito do aluno é o pior entre as presenças dele.

A inscrição vem de duas fontes: as listas de inscritos do SUAP guardadas em `inscritos_suap` (comparadas pelo nome, como na página pública do evento) e, para quem usa o app, os minicursos na agenda (que só entram pela inscrição).

## Alertas

Calculados em `backend/app/professor.py` (`analisar_presencas`) com a hora da entrada (`presencas.em`), da saída (`presencas.saida_em`) e o horário da atividade.

| Alerta | Regra | Forte |
|---|---|---|
| Entrada e saída seguidas | Menos de 10 min entre as duas leituras | Sim |
| Depois do fim | Entrada depois do fim da atividade | Sim |
| Antes do início | Entrada mais de 30 min antes do início (o QR vale o dia todo) | Sim |
| Mesmo horário | Presença em outra atividade com horário sobreposto | Sim |
| Em sequência | QR de outra atividade lido com menos de 5 min de diferença | Sim |
| Atraso | Entrada mais de 30 min depois do início | Não |
| Saída cedo | Saída mais de 30 min antes do fim | Não |
| Sem internet / manual | Leitura guardada no aparelho e enviada depois; presença registrada pela organização | Não |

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
