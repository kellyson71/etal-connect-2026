/* Painel do professor do ETAL Connect (professor.html).
   Os alunos dos diários do professor no SUAP (lidos no login) e o que cada um fez no evento: presenças com os horários
   das leituras do QR, alertas, situação no SUAP e favos da colmeia. Tudo vem de /api/professor/painel
   (backend/app/professor.py); a página só organiza, busca e filtra. */
(() => {
  'use strict';
  const API = window.ETAL_API;
  const D = window.DATA || {};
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
    revisar: {
      rotulo: 'Revisar',
      classe: 'atencao',
      icone: 'alerta',
      dica: 'Sem inscrição em nenhum minicurso, leu o QR de vários ao mesmo tempo ou em sequência',
    },
    faltou: { rotulo: 'Faltou', classe: 'neutro', icone: 'faltou', dica: 'Inscrito no SUAP, não leu o QR da sala' },
    'sem-presenca': { rotulo: 'Não foi', classe: 'apagado', icone: 'nada', dica: 'Entrou no app e não leu nenhum QR' },
    'sem-app': { rotulo: 'Sem app', classe: 'apagado', icone: 'semApp', dica: 'Não entrou no ETAL Connect' },
  };
  const situacao = (a) => (a.usouApp || a.faltas.length ? a.veredito : 'sem-app');
  const GRAVIDADE = ['revisar', 'confirmar', 'faltou', 'sem-presenca', 'sem-app'];
  /* Situação no SUAP (envio feito pela organização): rótulo curto e o detalhe no ⓘ. */
  const SUAP = {
    confirmado: { rotulo: 'No SUAP', classe: 'ok', icone: 'ok', dica: 'Presença confirmada no SUAP' },
    'fora-do-evento': {
      rotulo: 'Fora do SUAP',
      classe: 'erro',
      icone: 'info',
      dica: 'Não se inscreveu no evento pelo SUAP; credenciou no dia',
    },
    'vagas-lotadas': {
      rotulo: 'Lotado',
      classe: 'erro',
      icone: 'info',
      dica: 'Foi ao minicurso, mas as vagas no SUAP estavam lotadas',
    },
    'sem-inscricao': {
      rotulo: 'Sem inscrição',
      classe: 'erro',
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
  const FILTROS = {
    confirmar: { ...SIT.confirmar, rotulo: 'Presentes' },
    revisar: SIT.revisar,
    'fora-suap': {
      rotulo: 'Fora do SUAP',
      classe: 'erro',
      icone: 'info',
      dica: 'Presença que conta e não está no SUAP: fora do evento, sem inscrição ou com vagas lotadas',
    },
    faltou: { ...SIT.faltou, rotulo: 'Faltaram' },
  };
  const naSituacao = (a, f) => (f === 'fora-suap' ? FORA.includes(noSuap(a)) : situacao(a) === f);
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

  const estado = { turma: 'todos', filtro: null, busca: '', ordem: 'nome', aberto: null };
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
  const minutos = (hhmm) => {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  };
  const iniciais = (nome) => {
    const p = String(nome).trim().split(/\s+/);
    return ((p[0]?.[0] || '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
  };
  const PARTICULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
  const nomeBonito = (n) =>
    n === n.toUpperCase() || n === n.toLowerCase()
      ? n
          .toLowerCase()
          .split(/\s+/)
          .map((p, i) => (i && PARTICULAS.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
          .join(' ')
      : n;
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
    const porNome = (x, y) => x.nome.localeCompare(y.nome, 'pt-BR');
    return lista.sort(
      estado.ordem === 'situacao'
        ? (x, y) => GRAVIDADE.indexOf(situacao(x)) - GRAVIDADE.indexOf(situacao(y)) || porNome(x, y)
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
  function pilulaAtividade(p) {
    const x = atv(p.atividade);
    const s = SIT[p.veredito];
    const suap = SUAP[p.suap];
    return `<span class="pf-ativ ${s.classe}" title="${esc([x.titulo, s.rotulo, suap?.rotulo].filter(Boolean).join(' · '))}">${ic(iconeTipo(x.tipo))}<span class="pf-ativ-nome">${marcar(x.curto)}</span><span class="pf-ativ-hora">${p.entrada}${p.saida ? `–${p.saida}` : ''}</span></span>`;
  }
  function linhaAluno(a) {
    const aberto = estado.aberto === a.matricula;
    const sit = situacao(a);
    const alerta = a.presencas.flatMap((p) => p.alertas.filter((al) => al.forte).map((al) => ({ ...al, p })))[0];
    const totalAlertas = a.presencas.reduce((n, p) => n + p.alertas.filter((al) => al.forte).length, 0);
    const turmas = buscando() ? (turmasDoAluno[a.matricula] || []).filter((t) => !t.id.startsWith('curso:')) : [];
    return `<li class="pf-aluno ${aberto ? 'aberto' : ''} s-${SIT[sit].classe}">
      <button class="pf-linha" data-aluno="${esc(a.matricula)}" aria-expanded="${aberto}">
        ${a.foto ? `<img class="pf-foto" src="${esc(a.foto)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="pf-foto pf-ini">${esc(iniciais(a.nome))}</span>`}
        <span class="pf-corpo">
          <span class="pf-nome"><b>${marcar(nomeBonito(a.nome))}</b>${seloMinistrou(a)}${selo(sit)}${FORA.includes(noSuap(a)) ? seloSuap(noSuap(a), motivosSuap(a)) : ''}</span>
          <span class="pf-meta">${ic('cracha')}${marcar(a.matricula)}${a.curso ? `<span>·</span>${marcar(a.curso)}` : ''}${turmas.map((t) => `<span class="pf-tag">${esc(t.sigla)}</span>`).join('')}</span>
          ${
            a.presencas.length || a.faltas.length
              ? `<span class="pf-ativs">${a.presencas.map(pilulaAtividade).join('')}${a.faltas.map((id) => `<span class="pf-ativ falta" title="${esc(atv(id).titulo)}: inscrito, não leu o QR">${ic('faltou')}<span class="pf-ativ-nome">${marcar(atv(id).curto)}</span><span class="pf-ativ-hora">faltou</span></span>`).join('')}</span>`
              : ''
          }
          ${alerta ? `<span class="pf-alerta-linha">${ic('alerta')}${esc(alerta.texto)}${totalAlertas > 1 ? ` <em>+${totalAlertas - 1}</em>` : ''}</span>` : ''}
        </span>
        ${a.usouApp ? `<span class="pf-favos" title="${nFavos(a)} de ${favosDe(a).length} favos na colmeia">${colmeia(a, 'mini')}<b>${nFavos(a)}<small>/${favosDe(a).length}</small></b></span>` : '<span class="pf-favos"></span>'}
        ${ic('chev', 'i pf-seta')}
      </button>
      ${aberto ? detalhe(a) : ''}
    </li>`;
  }

  /* ---------- detalhe ---------- */
  /* Barra do tempo: o horário da atividade e onde caíram a entrada e a saída. */
  function barraTempo(p, x) {
    /* Posições em minutos desde o início da atividade (a leitura pode ser de outro dia). Fora de uma margem de 2 h,
       o marco fica na ponta da barra. */
    const fim = minutos(x.fim) - minutos(x.inicio);
    const ent = p.minutosDoInicio;
    const sai = p.saida ? ent + p.duracao : null;
    const margem = 120;
    const de = Math.max(-margem, Math.min(0, ent)) - 15;
    const ate = Math.min(fim + margem, Math.max(fim, ent, sai ?? ent)) + 15;
    const lim = (m) => Math.min(ate - 6, Math.max(de + 6, m));
    const pos = (m) => `${(((lim(m) - de) / (ate - de)) * 100).toFixed(2)}%`;
    const fora = (m) => (m < de + 6 || m > ate - 6 ? ' fora' : '');
    return `<div class="pf-barra" aria-hidden="true">
      <span class="pf-barra-ativ" style="left:${pos(0)};right:calc(100% - ${pos(fim)})"><small class="l">${x.inicio}</small><small class="r">${x.fim}</small></span>
      ${sai !== null ? `<span class="pf-barra-ficou" style="left:${pos(ent)};right:calc(100% - ${pos(sai)})"></span>` : ''}
      <span class="pf-marco ent${fora(ent)}" style="left:${pos(ent)}" title="Entrada ${p.entrada}"></span>
      ${sai !== null ? `<span class="pf-marco sai${fora(sai)}" style="left:${pos(sai)}" title="Saída ${p.saida}"></span>` : ''}
    </div>`;
  }
  function cartaoPresenca(p) {
    const x = atv(p.atividade);
    /* No celular não há "passar o mouse": no detalhe, o motivo aparece escrito ao lado do selo. */
    const insc = p.suap
      ? `<p class="pf-insc">${seloSuap(p.suap)}${FORA.includes(p.suap) ? `<small>${esc(SUAP[p.suap].dica)}</small>` : ''}</p>`
      : '';
    return `<article class="pf-cartao ${SIT[p.veredito].classe}">
      <header><span class="pf-cartao-ic">${ic(iconeTipo(x.tipo))}</span><div><h4>${esc(x.titulo)}</h4><p>${esc(x.tipo)} · ${dia(x.data)} · ${x.inicio} às ${x.fim}${x.sala ? ` · ${esc(x.sala)}` : ''}</p></div>${selo(p.veredito)}</header>
      ${barraTempo(p, x)}
      <dl class="pf-horas">
        <div><dt><i class="pf-bola ent"></i>Entrada</dt><dd><b>${p.entrada}</b>${doInicio(p.minutosDoInicio)}</dd></div>
        <div><dt><i class="pf-bola sai"></i>Saída</dt><dd>${p.saida ? `<b>${p.saida}</b>${dur(p.duracao)} depois da entrada` : '<b>—</b>não leu o QR na saída'}</dd></div>
      </dl>
      ${insc}
      ${p.alertas.length ? `<ul class="pf-alertas">${p.alertas.map((al) => `<li class="${al.forte ? 'forte' : ''}">${ic(al.forte ? 'alerta' : 'info')}${esc(al.texto)}</li>`).join('')}</ul>` : ''}
    </article>`;
  }
  function detalhe(a) {
    const cartoes = [
      ...a.presencas.map(cartaoPresenca),
      ...a.faltas.map((id) => {
        const x = atv(id);
        return `<article class="pf-cartao neutro"><header><span class="pf-cartao-ic">${ic(iconeTipo(x.tipo))}</span><div><h4>${esc(x.titulo)}</h4><p>${esc(x.tipo)} · ${dia(x.data)} · ${x.inicio} às ${x.fim}</p></div>${selo('faltou')}</header><p class="pf-fraco">Inscrito no SUAP, não leu o QR da sala.</p></article>`;
      }),
    ];
    const f = favosDe(a);
    const perfil = a.perfil || {};
    const tags = [...(perfil.areas || []), ...(perfil.langs || [])];
    return `<div class="pf-detalhe">
      <div class="pf-cartoes">${cartoes.join('') || `<p class="pf-fraco">${ic('info')}${a.usouApp ? 'Nenhuma presença registrada.' : 'Não usou o app.'}</p>`}</div>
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
              `<button class="pf-resumo-btn ${f.classe} ${estado.filtro === s ? 'on' : ''}" data-filtro="${s}" title="${esc(f.dica)}" aria-pressed="${estado.filtro === s}"><span class="pf-resumo-ic">${ic(f.icone)}</span><b class="num">${conta(s)}</b><strong>${f.rotulo}</strong></button>`,
          )
          .join('')}
      </div>
      <div class="pf-barra-lista">
        <p>${estado.filtro ? `<button class="pf-limpar" data-filtro="${estado.filtro}">${(FILTROS[estado.filtro] || SIT[estado.filtro]).rotulo} · ${lista.length}${ic('x')}</button>` : semApp ? `<button class="pf-link" data-filtro="sem-app">${ic('semApp')}${semApp} sem o app</button>` : ''}</p>
        <label class="pf-ordem">${ic('ordem')}<span class="sr">Ordenar</span><select id="ordem"><option value="nome" ${estado.ordem === 'nome' ? 'selected' : ''}>Por nome</option><option value="situacao" ${estado.ordem === 'situacao' ? 'selected' : ''}>Pendências primeiro</option></select></label>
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
      `<span class="pf-quem-tx"><b>${esc(dados.professor.nome)}</b></span><button class="pf-btn fino" data-act="sair">${ic('sair')}<span>Sair</span></button>`;
  }

  /* ---------- entrada ---------- */
  function telaEntrar(msg = '') {
    $('#quem').innerHTML = '';
    $('#topo-busca').hidden = true;
    raiz.innerHTML = `<section class="pf-entrar">
      <img class="pf-entrar-logo" src="assets/icon.svg" alt="" width="52" height="52">
      <h1>Painel do professor</h1>
      <form id="entrar" class="pf-form">
        <label>Matrícula<input name="matricula" autocomplete="username" required inputmode="numeric"></label>
        <label>Senha do SUAP<input name="senha" type="password" autocomplete="current-password" required></label>
        <p class="pf-erro" role="alert">${msg ? `${ic('erro')}${esc(msg)}` : ''}</p>
        <button class="pf-btn primario" type="submit">${ic('entrar')}Entrar</button>
      </form>
      <a class="pf-link pf-entrar-alt" href="${esc(API.url('/api/auth/suap?volta=professor'))}">Entrar pela página do SUAP</a>
    </section>`;
  }
  function telaAviso(titulo, msg, botao) {
    raiz.innerHTML = `<section class="pf-entrar"><span class="pf-entrar-ic">${ic('info')}</span><h1>${esc(titulo)}</h1><p>${esc(msg)}</p>${botao}</section>`;
  }

  async function carregar() {
    if (!API)
      return telaAviso(
        'Painel do professor',
        'O painel precisa do servidor do ETAL Connect.',
        '<a class="pf-btn" href="./">Voltar ao app</a>',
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
    porMatricula = Object.fromEntries(dados.alunos.map((a) => [a.matricula, a]));
    turmasDoAluno = {};
    dados.turmas.forEach((t) => t.alunos.forEach((m) => (turmasDoAluno[m] ||= []).push(t)));
    dados.alunos.forEach((a) => (a._texto = textoDoAluno(a)));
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
    const el = e.target.closest('[data-turma],[data-filtro],[data-aluno],[data-act],#limpar-busca');
    if (!el) return;
    if (el.dataset.act === 'baixar') {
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
      estado.aberto = null;
      renderConteudo();
    } else if (el.dataset.aluno) {
      estado.aberto = estado.aberto === el.dataset.aluno ? null : el.dataset.aluno;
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
    } else if (el.dataset.act === 'recarregar') carregar();
  });
  document.addEventListener('submit', async (e) => {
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
