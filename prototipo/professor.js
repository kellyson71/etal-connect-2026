/* Painel do professor do ETAL Connect (professor.html).
   Os alunos dos diários do professor no SUAP (lidos no login) e o que cada um fez no evento: presenças com os horários
   das leituras do QR, alertas, situação no SUAP e favos da colmeia. Tudo vem de /api/professor/painel
   (backend/app/professor.py); a página organiza, busca e filtra. Cada leitura tem uma classe de confiança
   (backend/app/confianca.py) e o professor pode decidir por cima dela: vale ou não vale (/api/professor/decisoes).
   Quem tem sinal de suspeita fica em Revisar, com o grau no alerta, até um professor conferir; o painel mostra quem. */
(() => {
  'use strict';
  const API = window.ETAL_API;
  const D = window.DATA || {};
  const APP = window.MARCA?.app.nome || 'ETAL Connect';
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const raiz = $('#raiz');

  /* ---------- ícones (traço 24 × 24, os mesmos do app) ---------- */
  const IC = {
    ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.7L16.5 9.5"/>',
    alerta:
      '<path d="M10.3 4.3 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z"/><path d="M12 9.5v4M12 17v.01"/>',
    erro: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>',
    faltou: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4M10 13l4 4M14 13l-4 4"/>',
    semApp: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18.5h2M3 3l18 18"/>',
    nada: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
    busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    chev: '<path d="m9 6 6 6-6 6"/>',
    sair: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
    entrar: '<path d="M9 4H5v16h4M14 8l4 4-4 4M18 12H8"/>',
    relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pessoas:
      '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
    livro:
      '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5Z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20M8 7h8"/>',
    cracha:
      '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="12" r="2.5"/><path d="M14 10h4M14 14h4"/>',
    cal: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/>',
    laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    mesa: '<circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="7" r="2.5"/><path d="M2 21v-2a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v2M12 21v-2a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v2"/>',
    trofeu:
      '<path d="M8 4h8v5a4 4 0 0 1-8 0Z"/><path d="M8 6H4v1a3 3 0 0 0 4 3M16 6h4v1a3 3 0 0 1-4 3M12 13v4M8 20h8M9 17h6"/>',
    tela: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
    ordem: '<path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/>',
    atualizar: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
    baixar: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    planilha: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M3 9h18M3 15h18M9 3v18"/>',
    pasta:
      '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M12 11v5M9.5 13.5 12 16l2.5-2.5"/>',
    mel: '<path d="M12 2.5 20.2 7.3v9.4L12 21.5l-8.2-4.8V7.3Z"/>',
    perfil: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    lapis: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>',
    qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2M20 14v6h-4"/>',
  };
  const ic = (n, cls = 'i') =>
    `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || IC.cal}</svg>`;
  const iconeTipo = (tipo) =>
    ({
      Minicurso: 'laptop',
      Oficina: 'laptop',
      Palestra: 'mic',
      'Mesa-redonda': 'mesa',
      'Mesa Redonda': 'mesa',
      'Roda de conversa': 'mesa',
      Campeonato: 'trofeu',
      Competição: 'trofeu',
      Apresentação: 'tela',
    })[tipo] || 'cal';

  /* ---------- situações ---------- */
  const SIT = {
    confirmar: { rotulo: 'Presente', classe: 'ok', icone: 'ok', dica: 'Leu o QR das atividades; a presença conta' },
    conferido: {
      rotulo: 'Conferido',
      classe: 'conferido',
      icone: 'ok',
      dica: 'Um professor conferiu e a presença conta',
    },
    revisar: {
      rotulo: 'Revisar',
      classe: 'atencao',
      icone: 'alerta',
      dica: 'Tem leitura com sinal de suspeita: QRs de salas diferentes em poucos minutos, vários minicursos no mesmo horário ou leitura fora do horário',
    },
    'nao-conta': {
      rotulo: 'Não vale',
      classe: 'erro',
      icone: 'erro',
      dica: 'Leu QRs, mas nenhuma leitura vale: à noite, fora do turno ou em várias salas ao mesmo tempo',
    },
    faltou: { rotulo: 'Faltou', classe: 'neutro', icone: 'faltou', dica: 'Inscrito no SUAP, não leu o QR da sala' },
    'sem-presenca': { rotulo: 'Não foi', classe: 'apagado', icone: 'nada', dica: 'Entrou no app e não leu nenhum QR' },
    'sem-app': { rotulo: 'Sem app', classe: 'apagado', icone: 'semApp', dica: `Não entrou no ${APP}` },
  };
  const situacao = (a) =>
    !a.usouApp && !a.faltas.length
      ? 'sem-app'
      : a.veredito === 'confirmar' && a.revisores?.length
        ? 'conferido'
        : a.veredito;
  const GRAVIDADE = ['revisar', 'nao-conta', 'confirmar', 'conferido', 'faltou', 'sem-presenca', 'sem-app'];
  /* Confiança de cada leitura (sugestão do painel) e a decisão do professor por cima dela. */
  const CLASSE = {
    confirmado: {
      rotulo: 'Confirmado',
      classe: 'ok',
      icone: 'ok',
      dica: 'Ficou até o fim ou publicou foto da atividade',
    },
    provavel: {
      rotulo: 'Provável',
      classe: 'neutro',
      icone: 'relogio',
      dica: 'Leu o QR no horário, sem a saída no fim',
    },
    revisar: { rotulo: 'Em dúvida', classe: 'atencao', icone: 'alerta', dica: 'Leitura em dúvida: confira e decida' },
    'nao-conta': {
      rotulo: 'Improvável',
      classe: 'erro',
      icone: 'erro',
      dica: 'Leitura que não vale pelo horário ou pela sala',
    },
    validado: { rotulo: 'Vale', classe: 'conferido', icone: 'ok', dica: 'Um professor validou esta leitura' },
    recusado: { rotulo: 'Não vale', classe: 'erro', icone: 'erro', dica: 'Um professor recusou esta leitura' },
  };
  const estadoLeitura = (p) => CLASSE[p.decisao || p.classe] || CLASSE.provavel;
  const pendentes = (a) => a.presencas.filter((p) => p.pendente);
  /* Grau de suspeita do aluno: os pontos (0 a 100) somados dos sinais das leituras. Todos ficam em Revisar até alguém
     conferir; o grau só muda o alerta. */
  const GRAU = {
    baixa: {
      rotulo: 'Suspeita leve',
      tag: 'Suspeita leve',
      curto: 'Leves',
      dica: 'Um sinal fraco: leitura fora do horário, saída à noite',
    },
    media: {
      rotulo: 'Suspeito',
      tag: 'Suspeito',
      curto: 'Suspeitos',
      dica: 'Sinais que pedem atenção: QRs em sequência, minicursos juntos',
    },
    alta: {
      rotulo: 'Quase certeza de burla',
      tag: 'Quase certeza',
      curto: 'Quase certeza',
      dica: 'Vários sinais juntos: muitos minicursos do mesmo horário, QRs de várias salas em minutos, leitura à noite',
    },
  };
  const grau = (a) => GRAU[a.nivelSuspeita] || GRAU.baixa;
  const nivel = (a) => (GRAU[a.nivelSuspeita] ? a.nivelSuspeita : 'baixa');
  const primeiroNome = (n) => {
    const p = nomeBonito(String(n)).split(/\s+/);
    return p.length > 1 ? `${p[0]} ${p[p.length - 1]}` : p[0];
  };
  const quemConferiu = (r) => (r.eu ? 'Você' : primeiroNome(r.professor));
  /* "Não foi" recusa só as leituras em dúvida: o aluno pode continuar com outras que valem. */
  /* Situação no SUAP (envio feito pela organização): rótulo curto e o detalhe no ⓘ. */
  const SUAP = {
    confirmado: { rotulo: 'No SUAP', classe: 'ok', icone: 'ok', dica: 'Presença confirmada no SUAP' },
    'fora-do-evento': {
      rotulo: 'Fora do SUAP',
      classe: 'apagado',
      icone: 'info',
      dica: 'Não se inscreveu no evento pelo SUAP; credenciou no dia',
    },
    'vagas-lotadas': {
      rotulo: 'Lotado',
      classe: 'apagado',
      icone: 'info',
      dica: 'Foi ao minicurso, mas as vagas no SUAP estavam lotadas',
    },
    'sem-inscricao': {
      rotulo: 'Sem inscrição',
      classe: 'apagado',
      icone: 'info',
      dica: 'Sem inscrição neste minicurso no SUAP',
    },
    pendente: { rotulo: 'A enviar', classe: 'neutro', icone: 'relogio', dica: 'Ainda não enviado ao SUAP' },
  };
  const FORA = ['fora-do-evento', 'vagas-lotadas', 'sem-inscricao'];
  /* A pior situação do aluno no SUAP, entre o credenciamento e as presenças em minicurso. */
  const noSuap = (a) => {
    const todas = [a.suapEvento, ...a.presencas.map((p) => p.suap)];
    return [...FORA, 'pendente', 'confirmado'].find((s) => todas.includes(s)) || null;
  };
  const motivosSuap = (a) =>
    [
      ...(FORA.includes(a.suapEvento) ? [SUAP[a.suapEvento].dica] : []),
      ...a.presencas.filter((p) => FORA.includes(p.suap)).map((p) => `${atv(p.atividade).curto}: ${SUAP[p.suap].dica}`),
    ].join('\n');
  /* Cartões do topo: as três situações que o professor decide. "Fora do SUAP" continua no selo de cada aluno. */
  const FILTROS = {
    revisar: { ...SIT.revisar, rotulo: 'Revisar' },
    'nao-conta': { ...SIT['nao-conta'], rotulo: 'Recusados', dica: 'Nenhuma leitura vale: recusadas por um professor' },
    confirmar: { ...SIT.confirmar, rotulo: 'Aprovados', dica: 'Têm leitura que vale e nada em dúvida' },
  };
  const naSituacao = (a, f) =>
    f === 'confirmar' ? ['confirmar', 'conferido'].includes(situacao(a)) : situacao(a) === f;
  const selo = (s) => {
    const x = SIT[s] || SIT['sem-presenca'];
    return `<span class="pf-selo ${x.classe}" title="${esc(x.dica)}">${ic(x.icone)}${x.rotulo}</span>`;
  };
  /* Conquista extra: quem ministrou um minicurso no ETAL. */
  const seloMinistrou = (a) =>
    a.ministrou?.length
      ? `<span class="pf-selo mel" title="${esc(`Ministrou ${a.ministrou.map((id) => atv(id).titulo).join(' e ')}`)}">${ic('mic')}Ministrou</span>`
      : '';
  const seloSuap = (s, dica = '') => {
    const x = SUAP[s];
    return x ? `<span class="pf-suap ${x.classe}" title="${esc(dica || x.dica)}">${ic(x.icone)}${x.rotulo}</span>` : '';
  };

  const estado = {
    turma: 'todos',
    filtro: null,
    grau: null,
    busca: '',
    ordem: 'situacao',
    aberto: null,
    recusar: false,
    parecer: null, // matrícula do aluno cujo parecer está sendo escrito
  };
  let dados = null;
  let porMatricula = {};
  let turmasDoAluno = {};

  /* ---------- formatação ---------- */
  const SEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const dia = (iso) => {
    const d = new Date(`${iso}T12:00:00`);
    return `${SEM[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  };
  const dur = (m) => {
    m = Math.abs(m);
    return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`;
  };
  const doInicio = (m) =>
    Math.abs(m) <= 2 ? 'no início' : m > 0 ? `${dur(m)} depois do início` : `${dur(m)} antes do início`;
  const horas = (h) => `${String(Math.round(h * 10) / 10).replace('.', ',')} h`;
  const iniciais = (nome) => {
    const p = String(nome).trim().split(/\s+/);
    return ((p[0]?.[0] || '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
  };
  const PARTICULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
  /* Nome em caixa alta, em caixa baixa ou com a inicial minúscula (como vem às vezes do SUAP): iniciais maiúsculas,
     menos nas partículas (da, de, dos). */
  const nomeBonito = (n) => {
    const igual = n === n.toUpperCase() || n === n.toLowerCase();
    return n
      .split(/\s+/)
      .map((p, i) => {
        const q = igual ? p.toLowerCase() : p;
        return i && PARTICULAS.has(q.toLowerCase()) ? q.toLowerCase() : q.charAt(0).toUpperCase() + q.slice(1);
      })
      .join(' ');
  };
  /* Foto guardada pela API (/api/...): no mesmo endereço da API, que pode não ser o da página. */
  const urlFoto = (u) => (u && u.startsWith('/') && API ? API.url(u) : u);
  const atv = (id) => dados.atividades[id] || { curto: id, titulo: id, tipo: '' };

  /* ---------- busca: sem acento, sem caixa, todas as palavras ---------- */
  const semAcento = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const termos = () => semAcento(estado.busca).split(/\s+/).filter(Boolean);
  const textoDoAluno = (a) =>
    semAcento(
      [
        a.nome,
        a.matricula,
        a.curso,
        ...a.presencas.flatMap((p) => [atv(p.atividade).curto, atv(p.atividade).titulo]),
        ...a.faltas.flatMap((id) => [atv(id).curto, atv(id).titulo]),
        ...(turmasDoAluno[a.matricula] || []).flatMap((t) => [t.sigla, t.nome]),
        ...(a.ministrou || []).flatMap((id) => ['ministrou', atv(id).curto, atv(id).titulo]),
        ...(a.pareceres || []).map((x) => x.texto),
      ].join(' '),
    );
  /* Destaca os trechos buscados, mesmo com acento no texto e sem acento na busca. */
  function marcar(texto, ts = termos()) {
    texto = String(texto ?? '');
    if (!ts.length) return esc(texto);
    const norm = [...texto].map((c) => semAcento(c)[0] || c).join('');
    const on = new Array(texto.length).fill(false);
    for (const t of ts) {
      let i = norm.indexOf(t);
      while (i >= 0) {
        for (let k = i; k < i + t.length; k++) on[k] = true;
        i = norm.indexOf(t, i + 1);
      }
    }
    let out = '';
    let aberto = false;
    [...texto].forEach((c, i) => {
      if (on[i] && !aberto) {
        out += '<mark>';
        aberto = true;
      } else if (!on[i] && aberto) {
        out += '</mark>';
        aberto = false;
      }
      out += esc(c);
    });
    return out + (aberto ? '</mark>' : '');
  }

  /* ---------- favos (os mesmos da colmeia do app, data.js e app/10-colmeia.js) ---------- */
  const HEX = 'M0-15.3 13.25-7.65V7.65L0 15.3-13.25 7.65V-7.65Z';
  const COMB_POS = [
    [0, 0],
    [14, -24.2],
    [28, 0],
    [14, 24.2],
    [-14, 24.2],
    [-28, 0],
    [-14, -24.2],
  ];
  const GLIFOS = {
    cred: IC.cracha,
    minicurso: IC.laptop,
    'agentes-de-ia':
      '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4.5V8"/><circle cx="12" cy="3.5" r="1"/><circle cx="9.5" cy="13" r="1.2"/><circle cx="14.5" cy="13" r="1.2"/>',
    'tres-atividades':
      '<path d="m4.5 6.5 1.5 1.5 2.8-2.8M4.5 12.5l1.5 1.5 2.8-2.8M4.5 18.5l1.5 1.5 2.8-2.8"/><path d="M12 7h7.5M12 13h7.5M12 19h7.5"/>',
    palestra: IC.mic,
    'dois-dias': IC.cal,
    rate: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1.1 5.8L12 16.8l-5.3 2.8 1.1-5.8-4.3-4.1 5.9-.8Z"/>',
    publicou:
      '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  };
  const favosDe = (a) => {
    const got = new Set(a.favos);
    return (D.combs || [])
      .map((c) => (c.troca && !got.has(c.id) ? c.troca : c))
      .map((c) => ({ ...c, on: got.has(c.id) }));
  };
  const colmeia = (a, cls = '') =>
    `<svg class="pf-colmeia ${cls}" viewBox="-44 -42 88 84" aria-hidden="true">${favosDe(a)
      .map(
        (c, i) =>
          `<g class="${c.on ? 'on' : ''}" transform="translate(${COMB_POS[i][0]} ${COMB_POS[i][1]})"><path d="${HEX}"/><g transform="scale(.56) translate(-12 -12)">${GLIFOS[c.id] || IC.mel}</g></g>`,
      )
      .join('')}</svg>`;
  const nFavos = (a) => favosDe(a).filter((c) => c.on).length;

  /* ---------- turmas e filtros ---------- */
  const turmaAtual = () => dados.turmas.find((t) => t.id === estado.turma);
  const daTurma = () => {
    const t = turmaAtual();
    return (t ? t.alunos : Object.keys(porMatricula)).map((m) => porMatricula[m]).filter(Boolean);
  };
  const buscando = () => termos().length > 0;
  function visiveis() {
    const ts = termos();
    let lista = buscando() ? Object.values(porMatricula) : daTurma();
    if (ts.length) lista = lista.filter((a) => ts.every((t) => a._texto.includes(t)));
    if (estado.filtro) lista = lista.filter((a) => naSituacao(a, estado.filtro));
    if (estado.filtro === 'revisar' && estado.grau) lista = lista.filter((a) => nivel(a) === estado.grau);
    const porNome = (x, y) => x.nome.localeCompare(y.nome, 'pt-BR');
    const suspeitaSeRevisar = (x, y) =>
      situacao(x) === 'revisar' && situacao(y) === 'revisar' ? (y.suspeita || 0) - (x.suspeita || 0) : 0;
    return lista.sort(
      estado.ordem === 'situacao'
        ? (x, y) =>
            GRAVIDADE.indexOf(situacao(x)) - GRAVIDADE.indexOf(situacao(y)) || suspeitaSeRevisar(x, y) || porNome(x, y)
        : estado.ordem === 'suspeita'
          ? (x, y) => (y.suspeita || 0) - (x.suspeita || 0) || porNome(x, y)
          : porNome,
    );
  }

  function navTurmas() {
    const meus = dados.turmas.filter((t) => !t.id.startsWith('curso:'));
    const cursos = dados.turmas.filter((t) => t.id.startsWith('curso:'));
    const revisar = (ms) => ms.filter((m) => porMatricula[m]?.veredito === 'revisar').length;
    const item = (id, sigla, nome, sub, n, rev, icone) =>
      `<li><button class="pf-turma ${estado.turma === id && !buscando() ? 'on' : ''}" data-turma="${esc(id)}">
        <span class="pf-sigla">${icone ? ic(icone) : esc(sigla || '?')}</span>
        <span class="pf-turma-tx"><b>${esc(nome)}</b><small>${ic('pessoas')}<span>${n} ${n === 1 ? 'aluno' : 'alunos'}${sub ? ` · ${esc(sub)}` : ''}</span></small></span>
        ${rev ? `<em title="${rev} para revisar">${ic('alerta')}${rev}</em>` : ''}</button></li>`;
    const todos = Object.keys(porMatricula);
    return `<nav class="pf-turmas" aria-label="Turmas">
      <ul>${item('todos', '', 'Todos os alunos', '', todos.length, revisar(todos), 'pessoas')}</ul>
      ${meus.length ? `<h2>${ic('livro')}Turmas</h2><ul>${meus.map((t) => item(t.id, t.sigla, t.nome, '', t.alunos.length, revisar(t.alunos))).join('')}</ul>` : ''}
      ${cursos.length ? `<h2>${ic('pessoas')}Cursos</h2><ul>${cursos.map((t) => item(t.id, t.sigla, t.nome, '', t.alunos.length, revisar(t.alunos))).join('')}</ul>` : ''}
      ${!meus.length && !cursos.length ? `<p class="pf-vazio">${ic('info')}Nenhum diário seu foi encontrado no SUAP.</p>` : ''}
    </nav>`;
  }

  /* ---------- linha do aluno ---------- */
  const PALESTRAS = new Set(['Palestra', 'Mesa-redonda', 'Roda de conversa']);
  const FORA_DO_RESUMO = new Set(['Credenciamento', 'Intervalo']);
  /* Uma leitura entra no resumo se vale ou se ainda está em dúvida; recusada não entra. */
  const conta = (p) => p.vale === true || p.pendente;
  /* O sinal que mais pesa numa leitura (ou num aluno). */
  const peso = (al) => al.pontos || 0;
  const sinalDe = (ps) =>
    ps
      .flatMap((p) => (p.pendente || p.decisao ? p.alertas.filter((al) => al.forte) : []))
      .sort((x, y) => peso(y) - peso(x))[0];
  const chip = (icone, texto, ps, extra = '', dica = '') => {
    const s = ps.some((p) => p.pendente) && sinalDe(ps.filter((p) => p.pendente));
    const titulo = [dica, s ? `⚠ ${s.texto}` : ''].filter(Boolean).join('\n');
    return `<span class="pf-chip ${extra}${s ? ' suspeita' : ''}"${titulo ? ` title="${esc(titulo)}"` : ''}>${ic(icone)}${texto}${s ? ic('alerta', 'i pf-chip-alerta') : ''}</span>`;
  };
  /* O que o aluno fez, em poucas fichas: os minicursos (o inscrito em destaque), as palestras, o resto e os dias. Ficha
     com leitura em dúvida ganha o ⚠; o porquê fica no detalhe. */
  function resumoAluno(a) {
    const ev = dados.evento || {};
    const ps = a.presencas.filter(conta);
    const fichas = [];
    /* Minicursos: um por horário (o principal). Se não foi, fica riscado; os outros QRs lidos no mesmo horário viram
       uma pílula apagada ao lado, só com o número. */
    for (const { p, extras } of horariosDeMinicurso(a)) {
      const x = atv(p.atividade);
      const nao = p.vale === false;
      fichas.push(
        chip(
          nao ? 'erro' : 'laptop',
          `<span class="pf-chip-nome">${marcar(x.curto)}</span>${p.inscrito ? '<em>inscrito</em>' : ''}`,
          [p],
          `mini${p.inscrito && !nao ? ' destaque' : ''}${nao ? ' nao-foi' : ''}`,
          `${x.titulo}${nao ? '\nNão foi a este minicurso' : ''}`,
        ) + pilulaExtras(extras),
      );
    }
    /* recusadas por um professor: um ✗ com o número, no fim da ficha */
    const recusadas = (f) => {
      const n = a.presencas.filter((p) => p.decisao === 'recusado' && !p.extra && f(atv(p.atividade))).length;
      return n
        ? `<small class="pf-chip-nao" title="${n} recusada${n > 1 ? 's' : ''} por um professor">${ic('erro')}${n}</small>`
        : '';
    };
    const pal = ps.filter((p) => PALESTRAS.has(atv(p.atividade).tipo));
    if (pal.length) {
      const todas = pal.length >= (ev.palestras || 99);
      fichas.push(
        chip(
          'mic',
          `${todas ? 'Todas as palestras' : `${pal.length} de ${ev.palestras || pal.length} palestras`}${recusadas((x) => PALESTRAS.has(x.tipo))}`,
          pal,
          todas ? 'mel' : '',
          pal.map((p) => atv(p.atividade).titulo).join('\n'),
        ),
      );
    }
    const outras = ps.filter((p) => {
      const t = atv(p.atividade).tipo;
      return !p.comInscricao && !PALESTRAS.has(t) && !FORA_DO_RESUMO.has(t);
    });
    if (outras.length)
      fichas.push(
        chip(
          'trofeu',
          `${outras.length} ${outras.length === 1 ? 'outra atividade' : 'outras atividades'}${recusadas((x) => !x.comInscricao && !PALESTRAS.has(x.tipo) && !FORA_DO_RESUMO.has(x.tipo))}`,
          outras,
          '',
          outras.map((p) => atv(p.atividade).titulo).join('\n'),
        ),
      );
    const porDia = {};
    for (const p of ps) (porDia[p.data] ||= []).push(p);
    if (a.credenciadoEm) porDia[a.credenciadoEm.slice(0, 10)] ||= [];
    const dias = Object.keys(porDia).filter((d) => !(ev.dias || []).length || ev.dias.includes(d));
    /* Um dia só "suspeito" se tudo o que o aluno fez nele está em dúvida. */
    const soDuvida = dias
      .filter((d) => porDia[d].length && porDia[d].every((p) => p.pendente))
      .flatMap((d) => porDia[d]);
    if (dias.length)
      fichas.push(
        chip(
          'cal',
          `${dias.length > 1 && dias.length >= (ev.dias || []).length ? `Nos ${dias.length} dias` : `Só ${dia(dias.sort()[0])}`}${a.horas ? ` · ${horas(a.horas)}` : ''}`,
          soDuvida,
          dias.length > 1 ? 'dias' : '',
        ),
      );
    for (const id of a.faltas)
      fichas.push(chip('faltou', `${marcar(atv(id).curto)} <small>faltou</small>`, [], 'falta', atv(id).titulo));
    return fichas.length ? `<span class="pf-chips">${fichas.join('')}</span>` : '';
  }
  /* Os minicursos do aluno por horário: o principal (o que vale, o que está em dúvida ou o recusado que não é extra) e
     os extras, QRs de outros minicursos do mesmo horário lidos só pela conquista. */
  function horariosDeMinicurso(a) {
    const g = {};
    for (const p of a.presencas.filter((q) => q.comInscricao))
      (g[`${p.data} ${atv(p.atividade).inicio}`] ||= []).push(p);
    return Object.entries(g)
      .sort(([x], [y]) => x.localeCompare(y))
      .map(([chave, ps]) => {
        const p =
          ps.find((q) => q.vale === true) ||
          ps.find((q) => q.pendente) ||
          ps.find((q) => !q.extra) ||
          [...ps].sort((x, y) => x.entrada.localeCompare(y.entrada))[0];
        return { chave, p, extras: ps.filter((q) => q !== p).sort((x, y) => x.entrada.localeCompare(y.entrada)) };
      });
  }
  const pilulaExtras = (extras) =>
    extras.length
      ? `<span class="pf-extras" title="${esc(`Leu também o QR de ${extras.length === 1 ? 'outro minicurso' : `mais ${extras.length} minicursos`} do mesmo horário (não valem):\n${extras.map((q) => `${atv(q.atividade).curto} · ${q.entrada}`).join('\n')}`)}">${ic('qr')}+${extras.length}</span>`
      : '';
  const seloGrau = (a) => {
    const s = sinalDe(a.presencas.filter((p) => p.pendente));
    return `<span class="pf-selo g-${nivel(a)}" title="${esc([grau(a).dica, s?.texto].filter(Boolean).join('\n'))}">${ic('alerta')}${grau(a).tag} <b>${a.suspeita || 0}%</b></span>`;
  };
  /* Foto do professor que decidiu (ou as iniciais). */
  const avatar = (r, cls = '') =>
    r.foto
      ? `<img class="pf-av ${cls}" src="${esc(urlFoto(r.foto))}" alt="" title="${esc(nomeBonito(r.professor))}" data-ini="${esc(iniciais(r.professor))}" loading="lazy" referrerpolicy="no-referrer">`
      : `<span class="pf-av ${cls}" title="${esc(nomeBonito(r.professor))}">${esc(iniciais(r.professor))}</span>`;
  /* Foto (do professor ou do aluno) que não carrega (SUAP fora do ar, link vencido): fica com as iniciais. */
  document.addEventListener(
    'error',
    (e) => {
      const img = e.target;
      if (!(img instanceof HTMLImageElement) || !img.matches('.pf-av, .pf-foto')) return;
      const span = Object.assign(document.createElement('span'), { className: img.className, title: img.title });
      if (img.classList.contains('pf-foto')) span.classList.add('pf-ini');
      span.textContent = img.dataset.ini || '';
      img.replaceWith(span);
    },
    true,
  );
  /* Quem conferiu o aluno, com foto: "Ana aprovou", "Bruno recusou". Professores que discordam aparecem em âmbar:
     vale a sua decisão ou, sem ela, a mais recente. */
  /* A decisão de outro professor é só sugestão: a pílula dele fica discreta (sem fundo, borda tracejada). */
  /* Pílula de um professor: foto, nome e o que decidiu, em partes: "foi" (verde) e o que recusou (vermelho, por grupo),
     para "não foi ao minicurso" não parecer "não foi ao evento". Só recusou e o aluno não tem nada que vale: "não foi". */
  const GRUPO = {
    minicursos: ['minicurso', 'minicursos'],
    palestras: ['palestra', 'palestras'],
    outras: ['atividade', 'atividades'],
  };
  function revisor(r, foiAoEvento) {
    const nao = Object.entries(r.recusou || {}).filter(([, n]) => n);
    const foi = r.resumo === 'foi' || (foiAoEvento && nao.length);
    const partes = [
      foi ? `<i class="r-sim">${ic('ok')}foi</i>` : '',
      ...nao.map(([g, n]) => `<i class="r-nao">${ic('erro')}${n > 1 ? `${n} ${GRUPO[g][1]}` : GRUPO[g][0]}</i>`),
      !foi && !nao.length ? `<i class="r-nao">${ic('erro')}não foi</i>` : '',
    ].filter(Boolean);
    const dica = `${r.eu ? 'Você' : `Sugestão de ${nomeBonito(r.professor)}`}: ${foi ? 'foi ao evento' : 'não foi'}${nao.length ? `; não foi a ${nao.map(([g, n]) => `${n} ${GRUPO[g][n > 1 ? 1 : 0]}`).join(', ')}` : ''}${r.eu ? '' : '. Só a sua decisão vale para você.'}`;
    return `<span class="pf-revisor${r.eu ? '' : ' sugere'}" title="${esc(dica)}">${avatar(r)}<b>${esc(quemConferiu(r))}${r.eu ? '' : ' sugere'}</b>${partes.join('')}</span>`;
  }
  const conferidoPor = (a) => {
    if (!a.revisores?.length) return '';
    const diverge = new Set(a.revisores.map((r) => r.resumo)).size > 1;
    const foiAoEvento = a.veredito === 'confirmar' || a.presencas.some((p) => p.vale === true);
    return `<span class="pf-conferido${diverge ? ' diverge' : ''}"${diverge ? ' title="Os professores discordam: para você, vale só a sua decisão"' : ''}>${diverge ? ic('alerta') : ''}${a.revisores.map((r) => revisor(r, foiAoEvento)).join('')}</span>`;
  };
  /* Parecer do professor: um balão com a leitura que fez das presenças e a foto de quem escreveu no canto. No card, só
     o primeiro (o seu ou o mais recente), em duas linhas; no detalhe, todos, inteiros. */
  const balao = (x, inteiro = false) =>
    `<span class="pf-parecer${inteiro ? ' inteiro' : ''}${x.eu ? '' : ' sugere'}" title="${esc(`${x.eu ? 'Seu parecer' : `Parecer de ${nomeBonito(x.professor)}`}: ${x.texto}`)}"><span class="pf-parecer-tx">${esc(x.texto)}</span>${inteiro ? `<small>— ${esc(quemConferiu(x))}</small>` : ''}${avatar(x, 'canto')}</span>`;
  const parecerCurto = (a) => (a.pareceres?.length ? balao(a.pareceres[0]) : '');
  function pareceres(a) {
    if (estado.parecer === a.matricula) {
      const meu = a.pareceres?.find((x) => x.eu);
      return `<form class="pf-parecer-form" data-parecer="${esc(a.matricula)}">
        <label for="parecer-texto">${ic('lapis')}Seu parecer sobre ${esc(nomeBonito(a.nome).split(' ')[0])}</label>
        <textarea id="parecer-texto" name="texto" maxlength="600" rows="3" placeholder="Ex.: Veio nos dois dias, mas não ficou no minicurso.">${esc(meu?.texto || '')}</textarea>
        <span><button class="pf-btn" type="submit">Salvar</button><button class="pf-link" type="button" data-act="parecer-cancelar">Cancelar</button></span>
      </form>`;
    }
    const meu = a.pareceres?.some((x) => x.eu);
    const botao = `<button class="pf-link" data-act="parecer" data-mat="${esc(a.matricula)}">${ic('lapis')}${meu ? 'Editar o seu parecer' : 'Escrever parecer'}</button>`;
    return `<div class="pf-pareceres">${(a.pareceres || []).map((x) => balao(x, true)).join('')}${botao}</div>`;
  }
  /* Foi / Não foi direto na linha, para quem está em Revisar. "Foi" valida as leituras em dúvida, menos os minicursos
     do mesmo horário: fica um (o inscrito ou o de mais evidência). */
  function acoesLinha(a) {
    const pend = pendentes(a);
    if (!pend.length) return '';
    const vale = pend.filter((p) => p.seFoi === 'validado').map((p) => atv(p.atividade).curto);
    const nao = pend.filter((p) => p.seFoi === 'recusado').map((p) => atv(p.atividade).curto);
    const dicaFoi = [
      'Foi:',
      vale.length ? `vale ${vale.join(', ')}` : '',
      nao.length ? `não vale ${nao.join(', ')}` : '',
    ]
      .filter(Boolean)
      .join(' ');
    return `<div class="pf-acoes">
      <button class="pf-dec sim" data-rapido="foi" data-mat="${esc(a.matricula)}" title="${esc(dicaFoi)}">${ic('ok')}Foi</button>
      <button class="pf-dec nao" data-rapido="nao-foi" data-mat="${esc(a.matricula)}" title="Não foi: nenhuma leitura em dúvida vale">${ic('erro')}Não foi</button>
    </div>`;
  }
  function linhaAluno(a) {
    const aberto = estado.aberto === a.matricula;
    const sit = situacao(a);
    const turmas = buscando() ? (turmasDoAluno[a.matricula] || []).filter((t) => !t.id.startsWith('curso:')) : [];
    const cor = sit === 'revisar' ? `g-${nivel(a)}` : `s-${SIT[sit].classe}`;
    return `<li class="pf-aluno ${aberto ? 'aberto' : ''} ${cor}">
      <div class="pf-aluno-topo">
      <button class="pf-linha" data-aluno="${esc(a.matricula)}" aria-expanded="${aberto}">
        ${a.foto ? `<img class="pf-foto" data-ini="${esc(iniciais(a.nome))}" src="${esc(urlFoto(a.foto))}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="pf-foto pf-ini">${esc(iniciais(a.nome))}</span>`}
        <span class="pf-corpo">
          <span class="pf-nome"><b>${marcar(nomeBonito(a.nome))}</b>${seloMinistrou(a)}${sit === 'revisar' ? seloGrau(a) : selo(sit)}${FORA.includes(noSuap(a)) ? seloSuap(noSuap(a), motivosSuap(a)) : ''}</span>
          <span class="pf-meta">${ic('cracha')}${marcar(a.matricula)}${a.curso ? `<span>·</span>${marcar(a.curso)}` : ''}${turmas.map((t) => `<span class="pf-tag">${esc(t.sigla)}</span>`).join('')}</span>
          ${resumoAluno(a)}
          ${conferidoPor(a)}
          ${aberto ? '' : parecerCurto(a)}
        </span>
        ${a.usouApp ? `<span class="pf-favos" title="${nFavos(a)} de ${favosDe(a).length} favos na colmeia">${colmeia(a, 'mini')}<b>${nFavos(a)}<small>/${favosDe(a).length}</small></b></span>` : '<span class="pf-favos"></span>'}
        ${ic('chev', 'i pf-seta')}
      </button>
      ${acoesLinha(a)}
      </div>
      ${aberto ? detalhe(a) : ''}
    </li>`;
  }

  /* ---------- detalhe ---------- */
  /* Botões ✓ / ✗ de uma leitura em dúvida (ou já decidida) e o selo da situação, com quem decidiu. */
  const botoes = (p, a) => {
    if (!p.duvida && !p.decisao) return '';
    const meu = !!p.revisoes?.[0]?.eu;
    const b = (v, icone, rotulo) =>
      `<button class="pf-mini ${v === 'validado' ? 'sim' : 'nao'}" data-decidir="${v}" data-mat="${esc(a.matricula)}" data-atv="${esc(p.atividade)}" aria-pressed="${p.decisao === v && meu}" title="${rotulo}" aria-label="${rotulo}: ${esc(atv(p.atividade).curto)}">${ic(icone)}</button>`;
    return b('validado', 'ok', 'Vale') + b('recusado', 'erro', 'Não vale');
  };
  const seloLeitura = (p) => {
    const s = estadoLeitura(p);
    const quem = p.revisoes?.[0];
    return `<span class="pf-leit-sit"><span class="pf-selo ${s.classe}" title="${esc(quem ? r(quem) : s.dica)}">${ic(s.icone)}${s.rotulo}</span>${quem ? avatar(quem, `mini${quem.eu ? '' : ` sugere ${quem.decisao}`}`) : ''}</span>`;
  };
  const dicaHora = (p, extra = []) =>
    [
      `Entrada ${p.entrada}, ${doInicio(p.minutosDoInicio)}`,
      p.saida ? `Saída ${p.saida}, ${dur(p.duracao)} depois` : 'Sem leitura na saída',
      ...extra,
    ].join('\n');
  /* Uma leitura numa linha: atividade, horário lido e situação. Em dúvida, só o motivo principal, em uma frase, e os
     botões ✓ / ✗. O resto (outros sinais, observações) fica no ⓘ. Num minicurso, os outros QRs lidos no mesmo horário
     vêm embaixo, em pílulas riscadas: em destaque fica o que o aluno fez de fato. */
  function leitura(p, a, juntos = []) {
    const x = atv(p.atividade);
    const s = estadoLeitura(p);
    const sinal = p.pendente || p.decisao ? sinalDe([p]) : null;
    const outros = p.alertas.filter((al) => al.texto !== sinal?.texto).map((al) => al.texto);
    return `<li class="pf-leit ${s.classe}">
      <span class="pf-leit-ic">${ic(iconeTipo(x.tipo))}</span>
      <span class="pf-leit-tx"><b class="${p.vale === false ? 'riscado' : ''}">${esc(x.curto || x.titulo)}</b>${p.inscrito ? '<em class="pf-inscrito">inscrito</em>' : ''}
        <small>${x.inicio}–${x.fim}${x.sala ? ` · ${esc(x.sala)}` : ''}</small>
        ${sinal ? `<span class="pf-leit-motivo">${ic('alerta')}${esc(sinal.texto)}</span>` : ''}</span>
      <span class="pf-leit-hora" title="${esc(dicaHora(p, outros))}">${p.entrada}${p.saida ? `–${p.saida}` : ''}</span>
      ${seloLeitura(p)}
      <span class="pf-leit-dec">${botoes(p, a)}</span>
      ${
        juntos.length
          ? `<div class="pf-juntos" title="Leu também estes QRs no mesmo horário: não valem">${ic('qr')}${juntos
              .map(
                (q) =>
                  `<span class="pf-junto${q.vale === true ? ' vale' : ''}" title="${esc(dicaHora(q))}">${esc(atv(q.atividade).curto)}<small>${q.entrada}</small></span>`,
              )
              .join('')}</div>`
          : ''
      }
    </li>`;
  }
  const r = (q) =>
    `${q.eu ? 'Você decidiu' : `${nomeBonito(q.professor)} sugere`}: ${q.decisao === 'validado' ? 'vale' : 'não vale'}`;
  /* Topo do detalhe de quem tem algo em dúvida ou já foi conferido: uma frase com o porquê e quem conferiu. */
  function porque(a) {
    const s = sinalDe(a.presencas);
    const meu = a.presencas.some((p) => p.revisoes?.[0]?.eu);
    const seguir = pendentes(a).some((p) => p.sugestao);
    if (!s && !a.revisores?.length) return '';
    return `<p class="pf-porque">${s ? `${ic('alerta')}<span class="pf-porque-tx">${esc(s.texto)}</span>` : ''}${conferidoPor(a)}${seguir ? `<button class="pf-link" data-act="seguir" data-mat="${esc(a.matricula)}">Seguir a sugestão</button>` : ''}${meu ? `<button class="pf-link" data-desfazer data-mat="${esc(a.matricula)}">Desfazer a minha</button>` : ''}</p>`;
  }
  function detalhe(a) {
    const porDia = {};
    /* Os minicursos ficam num bloco por horário (só houve manhã e tarde), no lugar do horário de início: o principal e,
       embaixo, os extras. O resto, pela hora da leitura. */
    const itens = a.presencas
      .filter((p) => !p.comInscricao)
      .map((p) => ({ k: p.data + p.entrada, d: p.data, html: leitura(p, a) }));
    for (const { p, extras } of horariosDeMinicurso(a)) {
      const x = atv(p.atividade);
      const turno = x.inicio < '12:00' ? 'manhã' : 'tarde';
      itens.push({
        k: p.data + x.inicio,
        d: p.data,
        html: `<li class="pf-turno"><p class="pf-turno-tit">${ic('laptop')}Minicurso da ${turno}<small>${x.inicio}–${x.fim}</small></p><ul>${leitura(p, a, extras)}</ul></li>`,
      });
    }
    for (const { d, html } of itens.sort((x, y) => x.k.localeCompare(y.k))) (porDia[d] ||= []).push(html);
    for (const id of a.faltas) {
      const x = atv(id);
      (porDia[x.data] ||= []).push(
        `<li class="pf-leit neutro"><span class="pf-leit-ic">${ic(iconeTipo(x.tipo))}</span><span class="pf-leit-tx"><b>${esc(x.curto || x.titulo)}</b><small>${x.inicio}–${x.fim}</small></span><span class="pf-leit-hora">—</span>${selo('faltou')}<span class="pf-leit-dec"></span></li>`,
      );
    }
    const dias = Object.keys(porDia).sort();
    const f = favosDe(a);
    const perfil = a.perfil || {};
    const tags = [...(perfil.areas || []), ...(perfil.langs || [])];
    return `<div class="pf-detalhe">
      <div class="pf-leituras">${porque(a)}${pareceres(a)}${
        dias.length
          ? dias.map((d) => `<h3>${ic('cal')}${dia(d)}</h3><ul>${porDia[d].join('')}</ul>`).join('')
          : `<p class="pf-fraco">${ic('info')}${a.usouApp ? 'Nenhuma presença registrada.' : 'Não usou o app.'}</p>`
      }</div>
      ${
        a.usouApp
          ? `<aside class="pf-lado">
        <section><h3>${ic('mel')}Colmeia · ${nFavos(a)} de ${f.length}</h3><div class="pf-colmeia-box">${colmeia(a, 'grande')}<ul>${(a.ministrou || []).map((id) => `<li class="on extra">${ic('mic')}Ministrou ${esc(atv(id).curto)}</li>`).join('')}${f.map((c) => `<li class="${c.on ? 'on' : ''}">${ic(c.on ? 'ok' : 'nada')}${esc(c.title)}</li>`).join('')}</ul></div></section>
        <section><h3>${ic('relogio')}No evento</h3><dl class="pf-resumo">
          <div><dt>Credenciamento</dt><dd>${a.credenciadoEm ? `${dia(a.credenciadoEm.slice(0, 10))}, ${a.credenciadoEm.slice(11, 16)}` : 'Não leu o QR da recepção'}</dd></div>
          ${a.suapEvento ? `<div><dt>No evento do SUAP</dt><dd>${seloSuap(a.suapEvento)}${FORA.includes(a.suapEvento) ? `<small>${esc(SUAP[a.suapEvento].dica)}</small>` : ''}</dd></div>` : ''}
          <div><dt>Atividades</dt><dd>${a.presencas.length}</dd></div>
          <div><dt>Tempo em atividades</dt><dd>${horas(a.horas)}</dd></div></dl></section>
        ${perfil.bio || tags.length ? `<section><h3>${ic('perfil')}Perfil no app</h3>${perfil.bio ? `<p>${esc(perfil.bio)}</p>` : ''}${tags.length ? `<p class="pf-tags">${tags.map((t) => `<span>${esc(t)}</span>`).join('')}</p>` : ''}</section>` : ''}
      </aside>`
          : ''
      }
    </div>`;
  }

  /* ---------- conteúdo ---------- */
  function conteudo() {
    const t = turmaAtual();
    const base = buscando()
      ? Object.values(porMatricula).filter((a) => termos().every((x) => a._texto.includes(x)))
      : daTurma();
    const conta = (s) => base.filter((a) => naSituacao(a, s)).length;
    const revisar = base.filter((a) => naSituacao(a, 'revisar'));
    const graus = { alta: 0, media: 0, baixa: 0 };
    revisar.forEach((a) => graus[nivel(a)]++);
    const lista = visiveis();
    const titulo = buscando()
      ? `<h1>${base.length} ${base.length === 1 ? 'resultado' : 'resultados'} para “${esc(estado.busca.trim())}”</h1>`
      : `<h1>${esc(t ? t.nome : 'Todos os alunos')}</h1><p class="pf-cab-meta">${
          t
            ? [
                t.codigo && `${ic('livro')}${esc(t.codigo)}`,
                t.nivel && esc(t.nivel),
                ...(t.horarios || []).map((h) => `${ic('relogio')}${esc(h)}`),
                `${ic('pessoas')}${t.alunos.length} alunos`,
              ]
                .filter(Boolean)
                .join('<span class="sep"></span>')
            : ''
        }</p>`;
    const semApp = conta('sem-app');
    const pend = base.flatMap((a) => pendentes(a).map((p) => [a, p]));
    const recusar = pend.length
      ? `<button class="pf-btn ${estado.recusar ? 'perigo' : ''}" data-act="recusar">${ic('erro')}${estado.recusar ? `Confirmar: recusar ${pend.length} ${pend.length === 1 ? 'leitura' : 'leituras'}` : `Recusar as ${pend.length} em dúvida`}</button>${estado.recusar ? '<button class="pf-link" data-act="cancelar-recusa">Cancelar</button>' : ''}`
      : '';
    const minhas = dados.turmas.length;
    const opcao = (modo, icone, rotulo, tipo) =>
      `<button role="menuitem" data-act="baixar" data-modo="${modo}">${ic(icone)}<span>${rotulo}</span><em>${tipo}</em></button>`;
    const baixar = `<details class="pf-baixar">
        <summary class="pf-btn primario">${ic('baixar')}Baixar planilha</summary>
        <div class="pf-menu" role="menu">
          ${opcao('todas', 'planilha', minhas > 1 ? 'Todas as turmas, uma aba por turma' : 'Planilha da turma', '.xlsx')}
          ${t && minhas > 1 ? opcao('turma', 'planilha', `Só ${esc(t.sigla || t.nome)}`, '.xlsx') : ''}
          ${minhas > 1 ? opcao('separadas', 'pasta', 'Cada turma num arquivo', '.zip') : ''}
        </div>
      </details>`;
    return `<header class="pf-cab"><div class="pf-cab-tx">${titulo}</div>${baixar}</header>
      <div class="pf-cartoes-resumo" role="group" aria-label="Filtrar pela situação">
        ${Object.entries(FILTROS)
          .map(
            ([s, f]) =>
              `<button class="pf-resumo-btn ${f.classe} ${estado.filtro === s ? 'on' : ''}" data-filtro="${s}" title="${esc(f.dica)}" aria-pressed="${estado.filtro === s}"><span class="pf-resumo-ic">${ic(f.icone)}</span><span class="pf-resumo-tx"><b class="num">${conta(s)}</b><strong>${f.rotulo}</strong>${s === 'revisar' && graus.alta + graus.media ? `<small>${[graus.alta && `${graus.alta} quase certeza`, graus.media && `${graus.media} suspeitos`].filter(Boolean).join(' · ')}</small>` : ''}</span></button>`,
          )
          .join('')}
      </div>
      ${
        estado.filtro === 'revisar'
          ? `<div class="pf-graus" role="group" aria-label="Grau de suspeita">${[
              [null, 'Todos', revisar.length],
              ...['alta', 'media', 'baixa'].map((n) => [n, GRAU[n].curto, graus[n]]),
            ]
              .map(
                ([n, r, q]) =>
                  `<button class="pf-grau-btn ${n ? `g-${n}` : ''} ${estado.grau === n ? 'on' : ''}" data-grau="${n || ''}" aria-pressed="${estado.grau === n}">${r}<b>${q}</b></button>`,
              )
              .join('')}</div>`
          : ''
      }
      <details class="pf-como"><summary>${ic('info')}Como a situação de cada aluno é decidida</summary>
        <ul>
          <li><span class="pf-selo ok">${ic('ok')}Presente</span>Leu o QR no horário e nada nas leituras levanta suspeita. Quem ficou até o fim ou publicou foto da atividade tem a leitura confirmada.</li>
          <li><span class="pf-selo g-baixa">${ic('alerta')}Suspeita leve</span>Um sinal fraco: leitura um pouco fora do horário, saída lida à noite.</li>
          <li><span class="pf-selo g-media">${ic('alerta')}Suspeito</span>QRs de salas diferentes em poucos minutos, saídas juntas ou dois minicursos do mesmo horário sem um claro.</li>
          <li><span class="pf-selo g-alta">${ic('alerta')}Quase certeza</span>Vários sinais juntos: QR de 3 ou mais minicursos que aconteciam ao mesmo tempo, leitura à noite, rajada de salas.</li>
          <li><span class="pf-selo conferido">${ic('ok')}Conferido</span>Um professor já decidiu. A decisão de um vale para todos; a sua passa na frente da dos outros.</li>
        </ul>
        <p>A porcentagem soma os sinais de suspeita do aluno (até 100). Todo aluno com algum sinal fica em Revisar até alguém conferir. “Foi” valida as leituras em dúvida, mas de minicursos no mesmo horário fica só um: o inscrito ou o de mais evidência. “Não foi” recusa as leituras em dúvida. Leituras sem dúvida continuam valendo.</p>
      </details>
      <div class="pf-barra-lista">
        ${recusar ? `<p class="pf-recusar">${recusar}</p>` : ''}
        <p>${estado.filtro ? `<button class="pf-limpar" data-filtro="${estado.filtro}">${(FILTROS[estado.filtro] || SIT[estado.filtro]).rotulo} · ${lista.length}${ic('x')}</button>` : semApp ? `<button class="pf-link" data-filtro="sem-app">${ic('semApp')}${semApp} sem o app</button>` : ''}</p>
        <label class="pf-ordem">${ic('ordem')}<span class="sr">Ordenar</span><select id="ordem"><option value="nome" ${estado.ordem === 'nome' ? 'selected' : ''}>Por nome</option><option value="situacao" ${estado.ordem === 'situacao' ? 'selected' : ''}>Revisar primeiro, mais suspeitos no topo</option><option value="suspeita" ${estado.ordem === 'suspeita' ? 'selected' : ''}>Mais suspeitos primeiro</option></select></label>
      </div>
      ${
        lista.length
          ? `<ul class="pf-alunos">${lista.map(linhaAluno).join('')}</ul>`
          : `<div class="pf-vazio-grande">${ic(buscando() ? 'busca' : 'pessoas')}<p>${buscando() ? `Nenhum aluno encontrado para “${esc(estado.busca.trim())}”.` : base.length ? 'Nenhum aluno nesta situação.' : 'Esta turma não tem alunos no SUAP.'}</p>${buscando() || estado.filtro ? '<button class="pf-btn" data-act="limpar">Limpar busca e filtros</button>' : ''}</div>`
      }`;
  }

  function renderTurmas() {
    $('#turmas').innerHTML = navTurmas();
  }
  function renderConteudo() {
    $('#conteudo').innerHTML = conteudo();
  }
  function montar() {
    raiz.innerHTML = `<div class="pf-grade"><div id="turmas"></div><section id="conteudo" class="pf-conteudo" aria-live="polite"></section></div>`;
    renderTurmas();
    renderConteudo();
  }

  /* ---------- topo ---------- */
  function topo() {
    $('#topo-busca').hidden = false;
    $('#quem').innerHTML =
      `<span class="pf-quem-tx"><b>${esc(dados.professor.nome)}</b></span><a class="pf-btn fino" href="telao.html" target="_blank" rel="noopener">${ic('qr')}<span>QR da sala</span></a><button class="pf-btn fino" data-act="sair">${ic('sair')}<span>Sair</span></button>`;
  }

  /* ---------- entrada ---------- */
  function telaEntrar(msg = '') {
    $('#quem').innerHTML = '';
    $('#topo-busca').hidden = true;
    /* Como no app (login.modo "pagina_e_reserva"): a página do SUAP é a entrada; matrícula e senha só como reserva,
       quando a página não está cadastrada ou não respondeu (?login=suap-indisponivel). */
    const SISTEMA = window.MARCA?.login?.nome || 'SUAP';
    const modo = window.MARCA?.login?.modo || 'pagina_e_reserva';
    const reserva = modo !== 'pagina_e_reserva' || /login=(suap-indisponivel|erro)/.test(location.search) || msg;
    const formulario = `<form id="entrar" class="pf-form">
        <label>Matrícula<input name="matricula" autocomplete="username" required inputmode="numeric"></label>
        <label>Senha do ${esc(SISTEMA)}<input name="senha" type="password" autocomplete="current-password" required></label>
        <p class="pf-erro" role="alert">${msg ? `${ic('erro')}${esc(msg)}` : ''}</p>
        <button class="pf-btn primario" type="submit">${ic('entrar')}Entrar</button>
      </form>`;
    const pagina = `<a class="pf-btn primario pf-entrar-pagina" href="${esc(API.url('/api/auth/suap?volta=professor'))}">${ic('entrar')}Entrar pela página do ${esc(SISTEMA)}</a>`;
    raiz.innerHTML = `<section class="pf-entrar">
      <img class="pf-entrar-logo" src="${esc(window.MARCA?.app?.icone || 'assets/icon.svg')}" alt="" width="52" height="52">
      <h1>Painel do professor</h1>
      ${reserva ? `${formulario}<a class="pf-link pf-entrar-alt" href="${esc(API.url('/api/auth/suap?volta=professor'))}">Tentar a página do ${esc(SISTEMA)}</a>` : `${pagina}<p class="pf-entrar-nota">A senha é digitada no próprio ${esc(SISTEMA)}.</p>`}
    </section>`;
  }
  function telaAviso(titulo, msg, botao) {
    raiz.innerHTML = `<section class="pf-entrar"><span class="pf-entrar-ic">${ic('info')}</span><h1>${esc(titulo)}</h1><p>${esc(msg)}</p>${botao}</section>`;
  }

  function preparar() {
    porMatricula = Object.fromEntries(dados.alunos.map((a) => [a.matricula, a]));
    turmasDoAluno = {};
    dados.turmas.forEach((t) => t.alunos.forEach((m) => (turmasDoAluno[m] ||= []).push(t)));
    dados.alunos.forEach((a) => (a._texto = textoDoAluno(a)));
  }
  /* Grava as decisões e relê o painel (horas, favos e situação vêm do servidor). */
  async function decidir(itens, aviso) {
    if (!itens.length) return;
    try {
      await API.post('/api/professor/decisoes', { itens });
      dados = await API.get('/api/professor/painel');
      preparar();
      renderTurmas();
      renderConteudo();
      if (aviso) toast(aviso);
    } catch (erro) {
      toast(erro.message || 'Não foi possível salvar a decisão.');
    }
  }

  async function carregar() {
    if (!API)
      return telaAviso(
        'Painel do professor',
        `O painel precisa do servidor do ${APP}.`,
        '<a class="pf-btn" href="./?origem=painel">Voltar ao app</a>',
      );
    try {
      dados = await API.get('/api/professor/painel');
    } catch (e) {
      if (e.status === 401) return telaEntrar();
      $('#topo-busca').hidden = true;
      if (e.status === 403)
        return telaAviso(
          'Sem turmas para mostrar',
          `${e.message} Se você é professor e já tinha entrado pelo app, saia e entre de novo para o painel ler os seus diários.`,
          `<button class="pf-btn" data-act="sair">${ic('sair')}Sair</button>`,
        );
      return telaAviso(
        'Não foi possível carregar',
        e.message,
        `<button class="pf-btn" data-act="recarregar">${ic('atualizar')}Tentar de novo</button>`,
      );
    }
    preparar();
    if (estado.turma !== 'todos' && !dados.turmas.some((t) => t.id === estado.turma)) estado.turma = 'todos';
    if (estado.turma === 'todos' && dados.turmas.length === 1) estado.turma = dados.turmas[0].id;
    topo();
    montar();
  }

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove('show'), 3200);
  }

  /* ---------- eventos ---------- */
  const campo = $('#busca');
  function buscar(valor) {
    estado.busca = valor;
    estado.aberto = null;
    $('#limpar-busca').hidden = !valor;
    if (!dados) return;
    renderTurmas();
    renderConteudo();
  }
  campo.addEventListener('input', () => buscar(campo.value));
  campo.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      campo.value = '';
      buscar('');
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && !$('#topo-busca').hidden) {
      e.preventDefault();
      campo.focus();
    }
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'ordem') {
      estado.ordem = e.target.value;
      renderConteudo();
    }
  });
  async function baixar(modo, botao) {
    const t = turmaAtual();
    const q = modo === 'turma' ? `?turma=${encodeURIComponent(t.id)}` : modo === 'separadas' ? '?separadas=true' : '';
    const padrao =
      modo === 'separadas'
        ? 'etal-turmas.zip'
        : modo === 'turma'
          ? `etal-${semAcento(t.sigla || t.nome).replace(/[^a-z0-9]+/g, '-')}.xlsx`
          : 'etal-todas-as-turmas.xlsx';
    botao.disabled = true;
    try {
      const r = await fetch(API.url(`/api/professor/planilha${q}`), { credentials: 'include' });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || 'Não foi possível gerar a planilha.');
      const url = URL.createObjectURL(await r.blob());
      const a = Object.assign(document.createElement('a'), {
        href: url,
        download: (r.headers.get('content-disposition') || '').match(/filename="([^"]+)"/)?.[1] || padrao,
      });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast(modo === 'separadas' ? 'Planilhas baixadas' : 'Planilha baixada');
    } catch (erro) {
      toast(erro.message);
    } finally {
      botao.disabled = false;
    }
  }
  document.addEventListener('click', async (e) => {
    if (!e.target.closest('.pf-baixar')) document.querySelectorAll('.pf-baixar[open]').forEach((d) => (d.open = false));
    const el = e.target.closest(
      '[data-decidir],[data-rapido],[data-desfazer],[data-grau],[data-turma],[data-filtro],[data-aluno],[data-act],#limpar-busca',
    );
    if (!el) return;
    if (el.dataset.rapido) {
      const a = porMatricula[el.dataset.mat];
      const foi = el.dataset.rapido === 'foi';
      el.disabled = true;
      await decidir(
        pendentes(a).map((p) => ({
          matricula: a.matricula,
          atividade: p.atividade,
          decisao: foi ? p.seFoi || 'validado' : 'recusado',
        })),
        `${nomeBonito(a.nome).split(' ')[0]}: ${foi ? 'foi' : 'não foi'}`,
      );
    } else if ('desfazer' in el.dataset) {
      const a = porMatricula[el.dataset.mat];
      await decidir(
        a.presencas
          .filter((p) => p.revisoes?.[0]?.eu)
          .map((p) => ({ matricula: a.matricula, atividade: p.atividade, decisao: null })),
        'Sua conferência foi desfeita',
      );
    } else if ('grau' in el.dataset) {
      estado.grau = el.dataset.grau || null;
      renderConteudo();
    } else if ('decidir' in el.dataset) {
      const a = porMatricula[el.dataset.mat];
      const v = el.dataset.decidir || null;
      const alvo = el.dataset.atv ? a.presencas.filter((p) => p.atividade === el.dataset.atv) : pendentes(a);
      const ja = el.dataset.atv && alvo[0]?.decisao === v && alvo[0]?.revisoes?.[0]?.eu;
      el.disabled = true;
      await decidir(
        alvo.map((p) => ({ matricula: a.matricula, atividade: p.atividade, decisao: ja ? null : v })),
        v === 'validado'
          ? 'Marcado como presente'
          : v === 'recusado'
            ? 'Marcado como não vale'
            : 'Voltou à sugestão do painel',
      );
    } else if (el.dataset.act === 'recusar') {
      if (!estado.recusar) {
        estado.recusar = true;
        return renderConteudo();
      }
      estado.recusar = false;
      const base = buscando()
        ? Object.values(porMatricula).filter((a) => termos().every((x) => a._texto.includes(x)))
        : daTurma();
      const itens = base.flatMap((a) =>
        pendentes(a).map((p) => ({ matricula: a.matricula, atividade: p.atividade, decisao: 'recusado' })),
      );
      await decidir(itens, `${itens.length} ${itens.length === 1 ? 'leitura recusada' : 'leituras recusadas'}`);
    } else if (el.dataset.act === 'cancelar-recusa') {
      estado.recusar = false;
      renderConteudo();
    } else if (el.dataset.act === 'baixar') {
      el.closest('details').open = false;
      baixar(el.dataset.modo, el);
    } else if (el.id === 'limpar-busca') {
      campo.value = '';
      buscar('');
      campo.focus();
    } else if (el.dataset.turma) {
      estado.turma = el.dataset.turma;
      estado.aberto = null;
      estado.filtro = null;
      if (estado.busca) {
        campo.value = '';
        estado.busca = '';
        $('#limpar-busca').hidden = true;
      }
      renderTurmas();
      renderConteudo();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (el.dataset.filtro) {
      estado.filtro = estado.filtro === el.dataset.filtro ? null : el.dataset.filtro;
      estado.grau = null;
      estado.aberto = null;
      renderConteudo();
    } else if (el.dataset.aluno) {
      estado.aberto = estado.aberto === el.dataset.aluno ? null : el.dataset.aluno;
      estado.parecer = null;
      renderConteudo();
      $(`[data-aluno="${CSS.escape(el.dataset.aluno)}"]`)?.focus({ preventScroll: true });
    } else if (el.dataset.act === 'sair') {
      await API.post('/api/auth/sair').catch(() => {});
      dados = null;
      telaEntrar();
    } else if (el.dataset.act === 'limpar') {
      estado.filtro = null;
      campo.value = '';
      buscar('');
    } else if (el.dataset.act === 'seguir') {
      const a = porMatricula[el.dataset.mat];
      el.disabled = true;
      await decidir(
        pendentes(a)
          .filter((p) => p.sugestao)
          .map((p) => ({ matricula: a.matricula, atividade: p.atividade, decisao: p.sugestao.decisao })),
        'Sugestão seguida: agora é a sua decisão',
      );
    } else if (el.dataset.act === 'parecer') {
      estado.parecer = el.dataset.mat;
      renderConteudo();
      $('#parecer-texto')?.focus();
    } else if (el.dataset.act === 'parecer-cancelar') {
      estado.parecer = null;
      renderConteudo();
    } else if (el.dataset.act === 'recarregar') carregar();
  });
  document.addEventListener('submit', async (e) => {
    if (e.target.dataset.parecer) {
      e.preventDefault();
      const botao = e.target.querySelector('[type=submit]');
      botao.disabled = true;
      try {
        await API.post('/api/professor/pareceres', {
          matricula: e.target.dataset.parecer,
          texto: new FormData(e.target).get('texto'),
        });
        estado.parecer = null;
        dados = await API.get('/api/professor/painel');
        preparar();
        renderConteudo();
        toast('Parecer salvo');
      } catch (erro) {
        botao.disabled = false;
        toast(erro.message || 'Não foi possível salvar o parecer.');
      }
      return;
    }
    if (e.target.id !== 'entrar') return;
    e.preventDefault();
    const f = new FormData(e.target);
    const botao = e.target.querySelector('button');
    botao.disabled = true;
    botao.textContent = 'Entrando e lendo suas turmas…';
    try {
      await API.post('/api/auth/suap/senha', { matricula: f.get('matricula'), senha: f.get('senha') });
      await carregar();
      toast('Turmas atualizadas com o SUAP');
    } catch (erro) {
      telaEntrar(erro.message);
    }
  });

  if (new URLSearchParams(location.search).has('login')) history.replaceState(null, '', location.pathname);
  carregar();
})();
