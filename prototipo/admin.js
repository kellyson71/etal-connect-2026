/* Painel da organização do ETAL Connect, para computador.
   Lê a mesma programação e a mesma planta do app (data.js, plan-data.js). Participantes e números são simulados.
   Avisos, trocas de sala e credenciamentos ficam em localStorage (etal-org) e chegam ao app aberto no mesmo navegador. */
(() => {
  'use strict';
  const { localStorage, sessionStorage, chave } = window.ETAL_EVENTO;
  const D = window.DATA,
    P = window.PLAN;
  /* Nomes do evento, da instituição e do grupo (backend/app/marca.json, gerada em marca.js). */
  const EVT = window.MARCA.evento.sigla,
    INST = window.MARCA.instituicao.sigla,
    GRUPO = window.MARCA.grupo?.sigla || '';
  /* Módulos que o evento usa (marca.json → modulos). O que estiver desligado some do menu. */
  const MOD = {
    mapa: true,
    campeonatos: true,
    publicacoes: true,
    avaliacoes: true,
    suap: true,
    ...(window.MARCA.modulos || {}),
  };
  if (window.MARCA.login?.metodos?.instituicao === false) MOD.suap = false;
  const SECAO_MOD = {
    planta: 'mapa',
    salas: 'mapa',
    campeonatos: 'campeonatos',
    comunidade: 'publicacoes',
    avaliacoes: 'avaliacoes',
    suap: 'suap',
  };
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const view = $('#view');

  /* ---------- ícones ---------- */
  const IC = {
    open: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z"/>',
    map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><path d="M9 4v14M15 6v14"/>',
    cal: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/>',
    users:
      '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    file: '<path d="M6 3h8l5 5v13H6Z"/><path d="M14 3v5h5"/>',
    link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1"/><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
    route:
      '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    alert: '<path d="M12 3 2 20h20Z"/><path d="M12 10v4M12 17v.01"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>',
    trophy:
      '<path d="M8 4h8v5a4 4 0 0 1-8 0Z"/><path d="M8 6H4v1a3 3 0 0 0 4 3M16 6h4v1a3 3 0 0 1-4 3M12 13v4M8 20h8M9 17h6"/>',
    pulse: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9Z"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    sheet: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M3 9h18M3 15h18M9 3v18"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="2.5"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  };
  const ic = (n) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;

  /* ---------- relógio do evento e salas ---------- */
  const toMin = (t) => {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  };
  const nowMin = () => toMin(D.now.time);
  const dayOf = (n) => D.days.find((d) => d.day === n);
  const floorLabel = (l) => P.floors[l].label;
  const isNow = (x) => x.day === D.now.day && toMin(x.time) <= nowMin() && nowMin() < toMin(x.end);
  const isPast = (x) => x.day < D.now.day || (x.day === D.now.day && toMin(x.end) <= nowMin());
  const roomName = (z) =>
    z.name ||
    (!z.roomNumber
      ? z.label
      : z.kind === 'laboratory'
        ? `Lab ${z.roomNumber}`
        : z.kind === 'staff'
          ? `Sala dos professores ${z.roomNumber}`
          : `Sala ${z.roomNumber}`);
  const roomsAll = () =>
    P.floors.flatMap((f) =>
      f.zones.filter((z) => z.numeravel).map((z) => ({ floor: f.level, zone: z.id, name: roomName(z) })),
    );
  const editavel = (z) => z.w && (z.numeravel || ['auditorium', 'reception', 'lounge'].includes(z.kind));
  const placesAll = () =>
    P.floors.flatMap((f) => f.zones.filter(editavel).map((z) => ({ floor: f.level, zone: z.id, name: roomName(z) })));
  const where = (x) => (x.floor === undefined ? x.room : `${x.room} · ${floorLabel(x.floor)}`);
  /* Quem está na sala: com servidor, a contagem real de presenças (/api/lotacao e o evento "lotacao"); sem ele, estimativa. */
  const PRES = {};
  const PULSO = {};
  const present = (x) =>
    window.ETAL_API ? PRES[x.id] || 0 : x.seats ? Math.min(x.seats, Math.round(x.taken * 0.86 + 1)) : 0;

  /* ---------- estado compartilhado com o app ---------- */
  const KEY = 'etal-org';
  const load = () => {
    try {
      return { notices: [], moves: {}, creds: {}, rooms: {}, ...JSON.parse(localStorage.getItem(KEY)) };
    } catch (_) {
      return { notices: [], moves: {}, creds: {}, rooms: {} };
    }
  };
  let ORG = load();
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(ORG));
    } catch (_) {
      /* sem armazenamento */
    }
  };
  /* Atividades criadas ou editadas no painel sem servidor (etal-org.atividades, id → atividade no formato do app). */
  const applyActivities = () =>
    Object.values(ORG.atividades || {}).forEach((a) => {
      const x = D.sessions.find((s) => s.id === a.id);
      if (x) Object.assign(x, a);
      else D.sessions.push({ learn: [], materials: [], taken: 0, ...a });
    });
  applyActivities();
  const applyMoves = () =>
    Object.entries(ORG.moves).forEach(([id, m]) => {
      const x = D.sessions.find((s) => s.id === id);
      if (x) Object.assign(x, m);
    });
  /* Números e nomes das salas definidos pela organização (ORG.rooms e ORG.roomNames, chave "andar:zona"). Igual ao app. */
  function applyRooms() {
    const rooms = ORG.rooms || {};
    const names = ORG.roomNames || {};
    P.floors.forEach((f) =>
      f.zones.forEach((z) => {
        const k = `${f.level}:${z.id}`;
        if (z.name0 === undefined) [z.name0, z.label0, z.num0] = [z.name || '', z.label, z.roomNumber];
        const nome = (names[k] || '').trim();
        const n = (z.numeravel && (rooms[k] || '').trim()) || z.num0;
        z.orgNumber = !!z.numeravel && n !== z.num0;
        if (nome === (z.orgName ? z.name : '') && n === z.roomNumber) return;
        z.orgName = !!nome;
        z.name = nome || z.name0 || undefined;
        if (n !== z.roomNumber) {
          z.roomNumber = n;
          const re = new RegExp(`(data-num="${f.level}:${z.id}"[^>]*>)[^<]*<`, 'g');
          f.svg = f.svg.replace(re, `$1${esc(n || '')}<`);
          f.svgDark = f.svgDark.replace(re, `$1${esc(n || '')}<`);
        }
        z.label = z.name || (z.roomNumber ? roomName(z) : z.label0);
      }),
    );
    D.sessions.forEach((x) => {
      if (x.floor === undefined) return;
      const z = P.floors[x.floor].zones.find((q) => q.id === x.zone);
      if (z && (z.numeravel || z.orgName || z.name0 !== (z.name || ''))) x.room = roomName(z);
    });
  }
  /* nome que a sala tem sem a mudança da organização ("Sala 104", "Auditório"...) */
  const nomePadrao = (z) => roomName({ ...z, name: z.name0 || undefined, roomNumber: z.num0 });
  applyMoves();
  applyRooms();
  window.addEventListener('storage', (e) => {
    if (e.key === window.COMMUNITY.key && current() === 'comunidade') {
      render();
      return;
    }
    if (e.key === chave(KEY)) {
      ORG = load();
      applyMoves();
      applyRooms();
      render();
    }
  });

  /* ---------- participantes simulados (sempre os mesmos) ---------- */
  const rng = (seed) => () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const FIRST = [
    'Ana',
    'João',
    'Maria',
    'Pedro',
    'Lucas',
    'Júlia',
    'Gabriel',
    'Larissa',
    'Rafael',
    'Beatriz',
    'Mateus',
    'Camila',
    'Davi',
    'Letícia',
    'Thiago',
    'Isabela',
    'Felipe',
    'Yasmin',
    'Caio',
    'Bianca',
    'Vitor',
    'Sofia',
    'Heitor',
    'Lívia',
    'Samuel',
    'Clara',
    'Enzo',
    'Alice',
    'Ruan',
    'Emanuelly',
    'Arthur',
    'Lara',
  ];
  const LAST = [
    'Silva',
    'Souza',
    'Oliveira',
    'Fernandes',
    'Medeiros',
    'Costa',
    'Pereira',
    'Lima',
    'Rocha',
    'Dantas',
    'Nunes',
    'Queiroz',
    'Carvalho',
    'Freitas',
    'Morais',
    'Bezerra',
    'Holanda',
    'Maia',
    'Pinto',
    'Rêgo',
  ];
  const COURSES = [
    'Informática',
    'Informática',
    'Análise e Desenvolvimento de Sistemas',
    'Edificações',
    'Apicultura',
    'Alimentos',
    'Meio Ambiente',
    'Química',
    'Gestão Ambiental',
  ];
  const CITIES = [
    ['Mossoró', 9],
    ['São Miguel', 7],
    ['Alexandria', 5],
    ['Encanto', 5],
    ['Rafael Fernandes', 4],
    ['Portalegre', 4],
    ['Marcelino Vieira', 3],
    ['Cajazeiras', 3],
    ['Natal', 2],
    ['Pau dos Ferros', 8],
  ];
  const KINDS = ['Estudante', 'Estudante', 'Estudante', 'Profissional', 'Professor(a)', 'Comunidade'];
  const PEOPLE = (() => {
    const r = rng(2026);
    const pick = (a) => a[Math.floor(r() * a.length)];
    const cityBag = CITIES.flatMap(([c, w]) => Array(w).fill(c));
    const hours = D.org.porHora.flatMap(([h, n]) => Array(n).fill(h));
    const out = [];
    for (let i = 0; i < D.org.inscritos; i++) {
      const name = `${pick(FIRST)} ${pick(LAST)} ${pick(LAST)}`;
      const ifrn = r() < 0.76;
      const p = {
        id: ifrn ? `2023109${String(40000 + i * 37).padStart(7, '0')}` : `VIS${String(100000 + i * 911).slice(-6)}`,
        name,
        ifrn,
        email: `${name.split(' ')[0].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')}.${i}@exemplo.com`,
      };
      if (ifrn) p.course = pick(COURSES);
      else {
        p.kind = pick(KINDS);
        p.city = pick(cityBag);
      }
      out.push(p);
    }
    /* Credenciados na ordem das horas do painel: os números batem com o gráfico. */
    const order = out
      .map((_, i) => i)
      .sort(() => r() - 0.5)
      .slice(0, hours.length);
    order.forEach((idx, k) => {
      const h = hours[k];
      out[idx].cred = `${String(h).padStart(2, '0')}:${String(Math.floor(r() * 60)).padStart(2, '0')}`;
    });
    /* A conta de visitante criada neste aparelho aparece no topo. */
    try {
      const g = JSON.parse(localStorage.getItem('etal-visitante'));
      if (g)
        out.unshift({ id: g.id, name: g.name, ifrn: false, kind: g.year, city: g.campus, email: g.email, here: true });
    } catch (_) {
      /* sem conta */
    }
    return out;
  })();
  const credOf = (p) => ORG.creds[p.id] || p.cred || null;
  const credCount = () => pessoas().filter(credOf).length;
  /* Demonstração: agenda, presenças, saídas, avaliações e perfil simulados (sempre os mesmos), para os filtros, os
     números do público e o ranking das avaliações funcionarem sem servidor. */
  const SIM_LANGS = ['Python', 'JavaScript', 'Java', 'C', 'PHP', 'TypeScript', 'C#', 'Kotlin', 'SQL', 'GDScript'];
  const SIM_AREAS = ['Web', 'Mobile', 'Jogos', 'IA', 'Dados', 'Redes', 'Segurança', 'Design e UX', 'Robótica'];
  const SIM_OPEN = ['Estágio', 'Projetos de pesquisa', 'Grupo de estudo', 'Hackathons', 'Monitoria'];
  const RAPIDOS = [
    'Didática clara',
    'Conteúdo prático',
    'Bom ritmo',
    'Material útil',
    'Tirou minhas dúvidas',
    'Quero mais',
    'Rápido demais',
    'Faltou prática',
    'Difícil de acompanhar',
    'Problema técnico',
    'Sala desconfortável',
  ];
  const SIM_COMENT = [
    'Gostei muito da parte prática, deu para sair com o projeto rodando.',
    'O conteúdo foi bom, mas o tempo ficou curto para os exercícios.',
    'Professor explicou muito bem, queria uma continuação.',
    'A internet do laboratório caiu algumas vezes.',
    'Poderia ter mais exemplos para quem está começando.',
    'Melhor atividade do evento até agora!',
  ];
  const SIM_NOTAS = {};
  /* avaliação no fim: aula, palestra, mesa e oficina (abertura, encerramento e campeonato não têm) */
  const AVALIAVEIS = ['Minicurso', 'Palestra', 'Mesa-redonda', 'Oficina'];
  (() => {
    const r = rng(77);
    const comVaga = D.sessions.filter((x) => x.seats || ['Palestra', 'Mesa-redonda'].includes(x.type));
    const pickN = (a, n) => [...a].sort(() => r() - 0.5).slice(0, n);
    PEOPLE.forEach((p) => {
      p.saved = pickN(comVaga, 1 + Math.floor(r() * 3)).map((x) => x.id);
      p.present = credOf(p) ? p.saved.filter(() => r() < 0.8) : [];
      p.left = p.present.filter(() => r() < 0.75);
      p.rated = p.left.filter((id) => AVALIAVEIS.includes(D.sessions.find((x) => x.id === id)?.type) && r() < 0.7);
      p.profile = r() < 0.55;
      p.nadic = p.profile ? (r() < 0.14 ? 'bolsista' : r() < 0.1 ? 'ex' : 'nao') : '';
      p.langs = p.profile ? pickN(SIM_LANGS, 1 + Math.floor(r() * 3)) : [];
      p.areas = p.profile ? pickN(SIM_AREAS, 1 + Math.floor(r() * 2)) : [];
      p.open = p.profile && r() < 0.6 ? pickN(SIM_OPEN, 1 + Math.floor(r() * 2)) : [];
      p.rated.forEach((aid) => {
        const n = Math.min(5, Math.max(1, Math.round(3.6 + r() * 2 - (aid.length % 3) * 0.5)));
        (SIM_NOTAS[aid] = SIM_NOTAS[aid] || []).push({
          n,
          quick: pickN(n >= 4 ? RAPIDOS.slice(0, 6) : RAPIDOS.slice(6), 1 + Math.floor(r() * 2)),
          text: r() < 0.3 ? SIM_COMENT[Math.floor(r() * SIM_COMENT.length)] : '',
        });
      });
    });
  })();
  /* Com servidor, os participantes de verdade (GET /api/org/participantes), no mesmo formato dos simulados. */
  let REAIS = null;
  let reaisBuscando = false;
  const pessoas = () => REAIS || PEOPLE;
  async function pessoasCarregar() {
    if (reaisBuscando) return;
    reaisBuscando = true;
    try {
      const lista = await window.ETAL_API.get('/api/org/participantes');
      REAIS = lista.map((p) => ({
        id: String(p.id),
        code: p.matricula || p.email || '',
        name: p.name,
        ifrn: p.source !== 'visitante',
        email: p.email || '',
        course: p.course || '',
        kind: p.source === 'visitante' ? 'Visitante' : '',
        city: p.city || p.institution || '',
        cred: p.credentialedAt ? p.credentialedAt.slice(11, 16) : null,
        saved: p.saved,
        present: p.present,
        left: p.left,
        rated: p.rated,
        profile: p.profile,
        nadic: p.nadic,
        langs: p.langs,
        areas: p.areas,
        open: p.open,
      }));
      if (['participantes', 'dados', 'visao'].includes(current())) render();
    } catch (x) {
      toast(x.message);
    } finally {
      reaisBuscando = false;
    }
  }
  const atividade = (id) => D.sessions.find((x) => x.id === id);
  /* Participantes por categoria: tipo, credenciamento, atividade (e a situação nela), NADIC, curso e linguagem. */
  const SITUACOES = [
    ['inscritos', 'Inscritos ou presentes', (p, a) => p.saved.includes(a) || p.present.includes(a)],
    ['presentes', 'Presentes', (p, a) => p.present.includes(a)],
    ['fim', 'Ficaram até o fim', (p, a) => (p.left || []).includes(a)],
    ['avaliaram', 'Avaliaram', (p, a) => (p.rated || []).includes(a)],
    ['faltaram', 'Inscritos que faltaram', (p, a) => p.saved.includes(a) && !p.present.includes(a)],
  ];
  function filtrados() {
    const q = state.q.trim().toLowerCase();
    const sit = SITUACOES.find(([k]) => k === state.fsit) || SITUACOES[0];
    return pessoas().filter(
      (p) =>
        (state.ptype === 'todos' || (state.ptype === 'ifrn') === p.ifrn) &&
        (state.pstat === 'todos' || (state.pstat === 'cred') === !!credOf(p)) &&
        (!state.fativ || sit[2](p, state.fativ)) &&
        (!state.fnadic || (state.fnadic === 'sem' ? !p.profile : p.nadic === state.fnadic)) &&
        (!state.fcurso || p.course === state.fcurso) &&
        (!state.flang || (p.langs || []).includes(state.flang) || (p.areas || []).includes(state.flang)) &&
        (!q || `${p.name} ${p.id} ${p.code || ''} ${p.email}`.toLowerCase().includes(q)),
    );
  }
  function filtrosHTML() {
    const todos = pessoas();
    const conta = (id) => todos.filter((p) => p.saved.includes(id) || p.present.includes(id)).length;
    const porTipo = {};
    D.sessions
      .filter((x) => x.type?.toLowerCase() !== 'credenciamento')
      .forEach((x) => (porTipo[x.type] = porTipo[x.type] || []).push(x));
    const opt = (v, t, sel) => `<option value="${esc(v)}" ${sel === v ? 'selected' : ''}>${esc(t)}</option>`;
    const cursos = [...new Set(todos.map((p) => p.course).filter(Boolean))].sort();
    const langs = [...new Set(todos.flatMap((p) => [...(p.langs || []), ...(p.areas || [])]))].sort();
    return `<label class="fld">Atividade<select data-filtro="fativ"><option value="">Todas as atividades</option>${Object.entries(
      porTipo,
    )
      .map(
        ([tipo, xs]) =>
          `<optgroup label="${esc(tipo)}">${xs.map((x) => opt(x.id, `${x.short} · ${x.day}/11 ${x.time} (${conta(x.id)})`, state.fativ)).join('')}</optgroup>`,
      )
      .join('')}</select></label>
      <label class="fld">Situação na atividade<select data-filtro="fsit" ${state.fativ ? '' : 'disabled'}>${SITUACOES.map(([k, t]) => opt(k, t, state.fsit)).join('')}</select></label>
      ${
        GRUPO
          ? `<label class="fld">${GRUPO}<select data-filtro="fnadic">${[
              ['', 'Todos'],
              ['bolsista', 'Bolsistas'],
              ['ex', 'Ex-bolsistas'],
              ['nao', `Não são do ${GRUPO}`],
              ['sem', 'Sem perfil preenchido'],
            ]
              .map(([v, t]) => opt(v, t, state.fnadic))
              .join('')}</select></label>`
          : ''
      }
      <label class="fld">Curso<select data-filtro="fcurso"><option value="">Todos</option>${cursos.map((c) => opt(c, c, state.fcurso)).join('')}</select></label>
      <label class="fld">Interesse ou linguagem<select data-filtro="flang"><option value="">Todos</option>${langs.map((c) => opt(c, c, state.flang)).join('')}</select></label>`;
  }
  /* barras horizontais de contagens [[rótulo, n, ...], ...] */
  function barras(lista, unidade, tip) {
    if (!lista.length) return '<p class="sub">Sem dados ainda.</p>';
    const max = Math.max(...lista.map((v) => v[1])) || 1;
    return `<ul class="hbars">${lista
      .slice(0, 10)
      .map(
        (v) =>
          `<li data-tip="${esc(tip ? tip(v) : `${v[0]}: ${v[1]} ${unidade}`)}"><span>${esc(v[0])}</span><span class="track"><i style="width:${(v[1] / max) * 100}%"></i></span><b>${v[1]}</b></li>`,
      )
      .join('')}</ul>`;
  }
  const contar = (itens) =>
    Object.entries(itens.reduce((m, x) => ((m[x] = (m[x] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);
  /* Dados do público: com servidor, GET /api/org/dados; sem ele, das pessoas simuladas e das publicações deste navegador. */
  let DADOS = null;
  let dadosBuscando = false;
  async function dadosCarregar() {
    if (dadosBuscando) return;
    dadosBuscando = true;
    try {
      DADOS = await window.ETAL_API.get('/api/org/dados');
      if (current() === 'dados') render();
    } catch (x) {
      toast(x.message);
    } finally {
      dadosBuscando = false;
    }
  }
  function dadosLocais() {
    const ps = PEOPLE;
    const perfis = ps.filter((p) => p.profile);
    const v = window.COMMUNITY.read();
    const posts = (v.posts || []).filter((x) => !x.hidden);
    const pres = contar(ps.flatMap((p) => p.present));
    const fim = contar(ps.flatMap((p) => p.left));
    return {
      pessoas: ps.length,
      ifrn: ps.filter((p) => p.ifrn).length,
      visitantes: ps.filter((p) => !p.ifrn).length,
      perfis: perfis.length,
      perfisPublicos: Math.round(perfis.length * 0.9),
      nadic: contar(perfis.map((p) => p.nadic)),
      langs: contar(perfis.flatMap((p) => p.langs)),
      areas: contar(perfis.flatMap((p) => p.areas)),
      open: contar(perfis.flatMap((p) => p.open)),
      cursos: contar(ps.map((p) => p.course).filter(Boolean)),
      cidades: contar(ps.map((p) => p.city).filter(Boolean)),
      presencas: pres.map(([a, n]) => [a, n, (fim.find(([b]) => b === a) || [0, 0])[1]]),
      publicacoes: {
        posts: posts.length,
        comentarios: posts.reduce((n, x) => n + (x.comments || []).length, 0),
        mensagens: (v.messages || []).length,
        assuntos: contar(posts.map((x) => x.topic || x.assunto).filter(Boolean)),
      },
    };
  }
  /* Avaliações: com servidor, GET /api/org/avaliacoes; sem ele, as notas simuladas. */
  let AVAL = null;
  let avalBuscando = false;
  async function avalCarregar() {
    if (avalBuscando) return;
    avalBuscando = true;
    try {
      AVAL = await window.ETAL_API.get('/api/org/avaliacoes');
      if (current() === 'avaliacoes') render();
    } catch (x) {
      toast(x.message);
    } finally {
      avalBuscando = false;
    }
  }
  function avalLocais() {
    return Object.entries(SIM_NOTAS).map(([aid, vs]) => {
      const notas = vs.map((v) => v.n);
      return {
        activity: aid,
        count: vs.length,
        avg: notas.reduce((a, b) => a + b, 0) / notas.length,
        dist: [1, 2, 3, 4, 5].map((n) => notas.filter((x) => x === n).length),
        present: PEOPLE.filter((p) => p.present.includes(aid)).length,
        left: PEOPLE.filter((p) => p.left.includes(aid)).length,
        quick: contar(vs.flatMap((v) => v.quick)),
        comments: vs.filter((v) => v.text).map((v) => ({ n: v.n, text: v.text })),
      };
    });
  }
  /* Link para planilha (Google Sheets lê com =IMPORTDATA e atualiza sozinho). O filtro de atividade vai no endereço. */
  async function planilhaDialog(novo = false) {
    const dlg = $('#dlg');
    dlg.className = '';
    if (!API) {
      dlg.innerHTML = `<form method="dialog"><h2>Planilha no Google Sheets</h2><p>Com o servidor ligado, o painel gera um endereço que o Google Sheets lê sozinho e mantém atualizado durante o evento. Nesta demonstração sem servidor, use <b>Planilha (CSV)</b> e importe o arquivo.</p><div class="acts"><button class="btn primary" value="ok">Entendi</button></div></form>`;
      dlg.showModal();
      return;
    }
    let url;
    try {
      url = (novo ? await API.post('/api/org/planilha/novo') : await API.get('/api/org/planilha')).url;
    } catch (x) {
      toast(x.message);
      return;
    }
    const sit = { presentes: 'presentes', fim: 'presentes', avaliaram: 'avaliaram' }[state.fsit] || '';
    const filtro = state.fativ ? `?atividade=${encodeURIComponent(state.fativ)}${sit ? `&situacao=${sit}` : ''}` : '';
    const final = url + filtro;
    const formula = `=IMPORTDATA("${final}")`;
    dlg.innerHTML = `<form method="dialog" class="planilha"><h2>${ic('sheet')}Planilha no Google Sheets</h2>
      <p>Cole a fórmula na célula A1 de uma planilha nova. O Google atualiza sozinho a cada hora (ou ao reabrir).${state.fativ ? ` Filtrada em <b>${esc(atividade(state.fativ)?.short || '')}</b>.` : ''}</p>
      <label class="fld">Fórmula<input readonly value="${esc(formula)}" data-copiar></label>
      <label class="fld">Só o endereço (Excel: Dados → Da Web)<input readonly value="${esc(final)}" data-copiar></label>
      <p class="sis-alerta">Quem tiver o endereço lê nomes, matrículas e e-mails. Compartilhe só com a comissão. Se vazar, gere um novo: o antigo para de funcionar na hora.</p>
      <div class="acts"><button class="btn ghost" type="button" data-act="planilhanovo">Gerar novo endereço</button><button class="btn soft" type="button" data-act="copiar">${ic('copy')}Copiar fórmula</button><button class="btn primary" value="ok">Fechar</button></div></form>`;
    if (!dlg.open) dlg.showModal();
    if (novo) toast('Endereço novo gerado; o anterior não funciona mais');
  }

  /* Importar a programação de uma planilha: cola as linhas (com o cabeçalho) ou escolhe um CSV. O cabeçalho pode vir
     com os nomes que a comissão já usa (Atividade, Horário, Ministrante…). A linha com o id de uma atividade, ou com o
     mesmo título no mesmo dia, atualiza a que já existe; as outras viram atividades novas. */
  const semAcento = (t) =>
    String(t || '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
  const COLUNAS = {
    id: ['id', 'codigo'],
    titulo: ['titulo', 'atividade', 'nome', 'tema', 'evento'],
    curto: ['curto', 'nomecurto'],
    tipo: ['tipo', 'categoria', 'formato', 'modalidade'],
    data: ['data', 'dia'],
    inicio: ['inicio', 'horario', 'hora', 'comeco', 'horainicio'],
    fim: ['fim', 'termino', 'ate', 'final', 'horafim'],
    sala: ['local', 'sala', 'lugar'],
    palestrante: ['palestrante', 'quemconduz', 'ministrante', 'responsavel', 'convidado', 'instrutor', 'professor'],
    papel: ['papel', 'cargo', 'instituicao'],
    vagas: ['vagas', 'limite', 'limitedevagas'],
    descricao: ['descricao', 'sobre', 'resumo', 'ementa'],
    requisitos: ['requisitos', 'oquelevar', 'prerequisitos'],
  };
  function lerTabela(texto) {
    const t = texto.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const l1 = t.split('\n')[0];
    const sep = l1.includes('\t') ? '\t' : (l1.match(/;/g) || []).length >= (l1.match(/,/g) || []).length ? ';' : ',';
    const linhas = [];
    let lin = [],
      cel = '',
      aspas = false;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (aspas) {
        if (c === '"' && t[i + 1] === '"') ((cel += '"'), i++);
        else if (c === '"') aspas = false;
        else cel += c;
      } else if (c === '"' && !cel) aspas = true;
      else if (c === sep) (lin.push(cel), (cel = ''));
      else if (c === '\n') (lin.push(cel), linhas.push(lin), (lin = []), (cel = ''));
      else cel += c;
    }
    lin.push(cel);
    linhas.push(lin);
    return linhas.map((l) => l.map((c) => c.trim())).filter((l) => l.some(Boolean));
  }
  const hora = (v) => {
    const m = String(v || '').match(/(\d{1,2})\s*(?:[:h]\s*(\d{2}))?/i);
    return m && +m[1] < 24 ? `${m[1].padStart(2, '0')}:${m[2] || '00'}` : v || '';
  };
  function dataISO(v) {
    const ano =
      (D.sessions.find((s) => s.date)?.date || '').slice(0, 4) || String(D.event?.year || new Date().getFullYear());
    const s = String(v || '').trim();
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[0];
    m = s.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
    if (m)
      return `${m[3] ? (m[3].length === 2 ? '20' + m[3] : m[3]) : ano}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    m = s.match(/\d{1,2}/); // "3", "Qui 3": dia do evento
    const d = m && D.days.find((x) => x.day === +m[0]);
    return d?.date || (m ? `${ano}-${(D.days[0]?.date || '').slice(5, 7) || '01'}-${m[0].padStart(2, '0')}` : s);
  }
  function linhasDaTabela(tab) {
    const [cab, ...resto] = tab;
    const campo = cab.map((c) => Object.keys(COLUNAS).find((k) => COLUNAS[k].includes(semAcento(c))) || null);
    if (!campo.includes('titulo')) return { erro: 'Falta a coluna com o nome da atividade (Título ou Atividade).' };
    const lugares = placesAll();
    const linhas = resto.map((l) => {
      const b = {};
      campo.forEach((k, i) => {
        if (k && !(k in b)) b[k] = l[i] || '';
      });
      /* "14:00–16:00" ou "14h às 16h" numa coluna só */
      const faixa = !b.fim && (b.inicio || '').split(/\s*[-–—]\s*|\s+(?:às|as|a|até|ate)\s+/i);
      if (faixa && faixa.length === 2 && faixa.every((x) => /\d/.test(x))) [b.inicio, b.fim] = faixa;
      const o = { titulo: b.titulo, data: dataISO(b.data || state.day), inicio: hora(b.inicio), fim: hora(b.fim) };
      const tipo =
        b.tipo &&
        [...new Set([...TIPOS_ATIV, ...D.sessions.map((s) => s.type)])].find((t) => semAcento(t) === semAcento(b.tipo));
      o.tipo = tipo || (b.tipo ? b.tipo[0].toUpperCase() + b.tipo.slice(1) : 'Palestra');
      if (b.id) o.id = b.id;
      for (const k of ['curto', 'palestrante', 'papel', 'descricao', 'requisitos']) if (k in b) o[k] = b[k] || null;
      if ('vagas' in b) o.vagas = parseInt(b.vagas, 10) || null;
      if ('sala' in b) {
        const r = b.sala && lugares.find((q) => semAcento(q.name) === semAcento(b.sala));
        Object.assign(o, { sala: r ? r.name : b.sala || null, andar: r ? r.floor : null, zona: r ? r.zone : null });
      }
      return o;
    });
    return { linhas, colunas: cab.filter((_, i) => campo[i]), ignoradas: cab.filter((c, i) => c && !campo[i]) };
  }
  /* sem servidor, a prévia é feita aqui: mesmas regras do /api/org/programacao */
  function previaLocal(linhas) {
    return linhas.map((o, i) => {
      if (!o.titulo || o.titulo.length < 2) return { linha: i + 1, erro: 'Falta o título.' };
      if (!/^\d{4}-\d{2}-\d{2}$/.test(o.data))
        return { linha: i + 1, erro: 'Data que não deu para ler (use 03/12/2026).' };
      if (!/^\d{2}:\d{2}$/.test(o.inicio) || !/^\d{2}:\d{2}$/.test(o.fim))
        return { linha: i + 1, erro: 'Horário inválido (use 14:00).' };
      if (o.inicio >= o.fim) return { linha: i + 1, erro: 'O fim precisa ser depois do início.' };
      const x =
        (o.id && D.sessions.find((s) => s.id === o.id)) ||
        D.sessions.find((s) => s.date === o.data && semAcento(s.title) === semAcento(o.titulo));
      return { linha: i + 1, acao: x ? 'atualiza' : 'nova', id: x?.id, titulo: o.titulo };
    });
  }
  const IMP = { linhas: [], previa: [] };
  function importarDialog() {
    const dlg = $('#dlg');
    dlg.className = 'largo';
    dlg.innerHTML = `<form method="dialog" data-form="importar" class="importar"><h2>${ic('sheet')}Importar programação</h2>
      <p>Na planilha, selecione as linhas <b>com o cabeçalho</b>, copie e cole aqui. Colunas que o painel entende: Título (ou Atividade), Tipo, Data, Início, Fim (ou Horário “14:00–16:00”), Local, Palestrante, Vagas, Descrição.</p>
      <label class="fld">Linhas da planilha<textarea name="tabela" rows="6" placeholder="Título&#9;Data&#9;Início&#9;Fim&#9;Local&#10;Oficina de Arduino&#9;03/12&#9;14:00&#9;16:00&#9;Lab 56"></textarea></label>
      <div class="imp-bts"><label class="btn soft sm">${ic('file')}Escolher CSV<input type="file" name="arquivo" accept=".csv,.tsv,.txt,text/csv" hidden></label>
        <button class="btn ghost sm" type="button" data-act="csv" data-v="programacao">${ic('download')}Baixar a programação atual como modelo</button></div>
      <div class="imp-previa" aria-live="polite"></div>
      <div class="acts"><button class="btn soft" type="button" data-act="close">Cancelar</button><button class="btn primary" type="submit" disabled>${ic('check')}Importar</button></div></form>`;
    dlg.showModal();
    IMP.linhas = [];
    IMP.previa = [];
  }
  let impVez = 0;
  async function importarPrevia(f, texto) {
    const box = f.querySelector('.imp-previa');
    const ok = f.querySelector('[type=submit]');
    ok.disabled = true;
    const vez = ++impVez;
    if (!texto.trim()) return void (box.innerHTML = '');
    const r = linhasDaTabela(lerTabela(texto));
    if (r.erro) return void (box.innerHTML = `<p class="sis-alerta">${esc(r.erro)}</p>`);
    box.innerHTML = '<p>Conferindo…</p>';
    let previa;
    try {
      previa = API ? (await API.post('/api/org/programacao?previa=true', r.linhas)).linhas : previaLocal(r.linhas);
    } catch (x) {
      if (vez === impVez) box.innerHTML = `<p class="sis-alerta">${esc(x.message)}</p>`;
      return;
    }
    if (vez !== impVez) return;
    IMP.linhas = r.linhas;
    IMP.previa = previa;
    const conta = (a) => previa.filter((p) => p.acao === a).length;
    const erros = previa.filter((p) => p.erro).length;
    const validas = previa.length - erros;
    box.innerHTML = `<p class="imp-resumo"><b>${conta('nova')}</b> novas · <b>${conta('atualiza')}</b> atualizadas${erros ? ` · <b class="imp-erro">${erros} com erro</b> (ficam de fora)` : ''}${r.ignoradas.length ? `<br><small>Colunas ignoradas: ${esc(r.ignoradas.join(', '))}</small>` : ''}</p>
      <div class="tbl-wrap"><table><thead><tr><th></th><th>Dia</th><th>Horário</th><th>Atividade</th><th>Local</th></tr></thead><tbody>${r.linhas
        .map((o, i) => {
          const p = previa[i] || {};
          return `<tr class="${p.erro ? 'imp-ruim' : ''}"><td>${p.erro ? '<span class="pill full">Erro</span>' : p.acao === 'nova' ? '<span class="pill ok">Nova</span>' : '<span class="pill ifrn">Atualiza</span>'}</td>
            <td class="num">${esc(o.data.split('-').reverse().slice(0, 2).join('/'))}</td><td class="num">${esc(o.inicio)}–${esc(o.fim)}</td>
            <td class="title"><b>${esc(o.titulo || '—')}</b>${p.erro ? `<small class="imp-erro">${esc(p.erro)}</small>` : o.palestrante ? `<small>${esc(o.palestrante)}</small>` : ''}</td>
            <td>${esc(o.sala || '')}${o.zona ? ' <small>no mapa</small>' : ''}</td></tr>`;
        })
        .join('')}</tbody></table></div>`;
    ok.disabled = !validas;
    ok.innerHTML = `${ic('check')}Importar ${validas} ${validas === 1 ? 'atividade' : 'atividades'}`;
  }
  async function importarConfirmar(f) {
    const ok = f.querySelector('[type=submit]');
    ok.disabled = true;
    const boas = IMP.linhas.filter((_, i) => !IMP.previa[i]?.erro);
    let lista;
    if (API) {
      try {
        lista = (await API.post('/api/org/programacao', boas)).atividades;
      } catch (x) {
        ok.disabled = false;
        toast(x.message);
        return;
      }
    } else {
      lista = boas.map((o) => {
        const id =
          (o.id && D.sessions.find((s) => s.id === o.id)?.id) ||
          D.sessions.find((s) => s.date === o.data && semAcento(s.title) === semAcento(o.titulo))?.id;
        const old = id && D.sessions.find((s) => s.id === id);
        /* coluna que não veio na planilha fica como estava */
        const antes = old
          ? {
              curto: old.short,
              sala: old.room,
              andar: old.floor,
              zona: old.zone,
              palestrante: old.speaker,
              papel: old.role,
              descricao: old.description,
              requisitos: old.requirements,
              vagas: old.seats,
            }
          : {};
        const materiais = (old?.materials || []).map((m) => ({
          tipo: m.kind,
          nome: m.name,
          url: m.url,
          detalhe: m.meta,
        }));
        const a = activityLocal({ ...antes, ...o, dia: +o.data.slice(8), materiais }, id);
        ORG.atividades = { ...(ORG.atividades || {}), [a.id]: a };
        /* as próximas linhas já enxergam esta (o mesmo título em dois dias, por exemplo) */
        if (old) D.sessions.splice(D.sessions.indexOf(old), 1, { ...old, ...a });
        else D.sessions.push(a);
        return a;
      });
      save();
    }
    for (const x of lista) {
      const i = D.sessions.findIndex((s) => s.id === x.id);
      if (i >= 0) D.sessions[i] = { ...D.sessions[i], ...x };
      else D.sessions.push(x);
    }
    if (API && !window.ETAL_CONFIG?.demo) API.calendario(D, D.sessions);
    const novas = IMP.previa.filter((p) => p.acao === 'nova').length;
    $('#dlg').close();
    if (lista[0] && D.days.some((d) => d.day === lista[0].day)) state.day = lista[0].day;
    render();
    toast(`${novas} ${novas === 1 ? 'atividade nova' : 'atividades novas'}, ${lista.length - novas} atualizadas`);
  }

  /* ---------- navegação ---------- */
  const SECTIONS = [
    ['visao', 'Visão geral', 'home'],
    ['planta', 'Planta ao vivo', 'map'],
    ['salas', 'Nomes e números das salas', 'edit'],
    ['programacao', 'Programação', 'cal'],
    ['participantes', 'Participantes', 'users'],
    ['dados', 'Dados do público', 'chart'],
    ['avaliacoes', 'Avaliações', 'star'],
    ['campeonatos', 'Campeonatos', 'trophy'],
    ['avisos', 'Avisos', 'bell'],
    ['comunidade', 'Moderação', 'alert'],
    ['contingencia', 'Plano B', 'file'],
    ['suap', 'Presenças no SUAP', 'check'],
    ['equipe', 'Equipe e monitores', 'users'],
    ['sistema', 'Servidor', 'pulse'],
    ['configuracoes', 'Configurações do evento', 'gear'],
  ].filter(([id]) => !SECAO_MOD[id] || MOD[SECAO_MOD[id]]);
  const state = {
    day: D.now.day,
    ptype: 'todos',
    pstat: 'todos',
    q: '',
    limit: 40,
    floor: 2,
    room: null,
    /* filtros de participantes por categoria */
    fativ: '',
    fsit: 'inscritos',
    fnadic: '',
    fcurso: '',
    flang: '',
    /* avaliações */
    aordem: 'melhor',
    atipo: '',
  };
  const current = () => (SECTIONS.find(([k]) => `#${k}` === location.hash) || SECTIONS[0])[0];
  /* No celular a barra lateral vira uma barra de abas embaixo: as quatro seções do dia a dia e "Mais" (as outras). */
  const PRINCIPAIS = ['visao', 'planta', 'programacao', 'participantes'].filter((id) =>
    SECTIONS.some(([k]) => k === id),
  );
  const CURTO = { visao: 'Início', planta: 'Planta', programacao: 'Agenda', participantes: 'Pessoas' };
  function nav() {
    const k = current();
    const extra = !PRINCIPAIS.includes(k);
    $('#nav').innerHTML =
      SECTIONS.map(
        ([id, t, i]) =>
          `<a href="#${id}" class="${PRINCIPAIS.includes(id) ? '' : 'extra'}" ${id === k ? 'aria-current="page"' : ''}>${ic(i)}<span data-curto="${CURTO[id] || t}">${t}</span>${id === 'avisos' && ORG.notices.length ? `<em>${ORG.notices.length}</em>` : id === 'planta' ? `<em title="atividades acontecendo agora">${D.sessions.filter(isNow).length}</em>` : ''}</a>`,
      ).join('') +
      `<button type="button" class="mais ${extra ? 'on' : ''}" data-act="mais">${ic('more')}<span>Mais</span></button>`;
    $('#title').textContent = SECTIONS.find(([id]) => id === k)[1];
  }
  function maisSheet() {
    const dlg = $('#dlg');
    dlg.className = 'sheet';
    dlg.innerHTML = `<nav class="mais-lista">${SECTIONS.filter(([id]) => !PRINCIPAIS.includes(id))
      .map(([id, t, i]) => `<a href="#${id}" data-act="close">${ic(i)}${t}</a>`)
      .join('')}<a href="./?origem=painel" target="_blank" rel="noopener">${ic('open')}Abrir o app</a></nav>`;
    dlg.showModal();
    dlg.addEventListener(
      'click',
      (e) => {
        if (e.target === dlg) dlg.close();
      },
      { once: true },
    );
  }
  /* Tema: o mesmo do app (etal-ui), com um botão no topo para trocar. */
  const temaEscuro = () => {
    try {
      const m = JSON.parse(localStorage.getItem('etal-ui'))?.mode;
      return m === 'escuro' || ((!m || m === 'auto') && matchMedia('(prefers-color-scheme: dark)').matches);
    } catch (_) {
      return matchMedia('(prefers-color-scheme: dark)').matches;
    }
  };
  function aplicarTema() {
    const d = temaEscuro();
    document.documentElement.dataset.theme = d ? 'dark' : 'light';
    const b = $('#tema');
    if (b) {
      b.innerHTML = ic(d ? 'sun' : 'moon');
      b.setAttribute('aria-label', d ? 'Usar o tema claro' : 'Usar o tema escuro');
    }
  }
  function trocarTema() {
    let u = {};
    try {
      u = JSON.parse(localStorage.getItem('etal-ui')) || {};
    } catch (_) {
      /* vazio */
    }
    u.mode = temaEscuro() ? 'claro' : 'escuro';
    try {
      localStorage.setItem('etal-ui', JSON.stringify(u));
    } catch (_) {
      /* opcional */
    }
    aplicarTema();
  }
  aplicarTema();
  /* Tabelas no celular viram cartões: cada célula ganha o nome da coluna (CSS mostra quando a tela é estreita). */
  function rotularTabelas() {
    view.querySelectorAll('table').forEach((t) => {
      const hs = [...t.querySelectorAll('thead th')].map((h) => h.textContent.trim());
      t.querySelectorAll('tbody tr').forEach((tr) =>
        [...tr.children].forEach((td, i) => {
          if (td.tagName === 'TD' && hs[i]) td.dataset.l = hs[i];
        }),
      );
    });
  }
  /* antes do evento, quanto falta; depois, encerrado; durante, o dia e a hora */
  const relogio = () => {
    const dia = `${dayOf(D.now.day)?.week || ''} ${D.now.day} ${dayOf(D.now.day)?.mes || 'nov'}`;
    let txt = `${dia} · ${D.now.time}`;
    if (D.now.fixo === '00:00' && D.days[0]?.date) {
      const n = Math.round((new Date(`${D.days[0].date}T00:00`) - new Date(new Date().toDateString())) / 864e5);
      txt = `${n <= 1 ? 'Começa amanhã' : `Começa em ${n} dias`} · ${dia}`;
    } else if (D.now.fixo) txt = 'Evento encerrado';
    $('#clock').textContent = txt;
  };
  relogio();

  /* ---------- gráficos ---------- */
  const tip = $('#tip');
  document.addEventListener('pointermove', (e) => {
    const g = e.target.closest('[data-tip]');
    if (!g) {
      tip.classList.remove('on');
      return;
    }
    tip.textContent = g.dataset.tip;
    tip.style.left = `${e.clientX}px`;
    tip.style.top = `${e.clientY - 12}px`;
    tip.classList.add('on');
  });
  document.addEventListener('focusin', (e) => {
    const g = e.target.closest('[data-tip]');
    if (!g) return;
    const r = g.getBoundingClientRect();
    tip.textContent = g.dataset.tip;
    tip.style.left = `${r.left + r.width / 2}px`;
    tip.style.top = `${r.top - 6}px`;
    tip.classList.add('on');
  });
  document.addEventListener('focusout', () => tip.classList.remove('on'));

  /* Credenciamentos por hora: os simulados mais os feitos neste painel. */
  function hourRows() {
    /* com servidor, só os credenciamentos de verdade; sem ele, a curva de exemplo */
    const rows = API ? [] : D.org.porHora.map(([h, v]) => [h, v]);
    if (API)
      pessoas().forEach((p) => {
        if (!p.cred) return;
        const h = +p.cred.split(':')[0];
        const r = rows.find((q) => q[0] === h);
        if (r) r[1] += 1;
        else rows.push([h, 1]);
      });
    Object.values(ORG.creds).forEach((t) => {
      const h = +t.split(':')[0];
      const r = rows.find((q) => q[0] === h);
      if (r) r[1] += 1;
      else rows.push([h, 1]);
    });
    return rows.sort((a, b) => a[0] - b[0]);
  }
  /* Barras verticais, uma série: credenciamento por hora. Valor só no pico; o resto vem na dica. */
  function hourChart(rows) {
    if (!rows.length)
      return '<p class="empty">Ninguém credenciado ainda. O gráfico aparece com os primeiros credenciamentos.</p>';
    const W = 560,
      H = 230,
      L = 34,
      T = 16,
      B = 196;
    const max = Math.max(...rows.map((r) => r[1]));
    const top = Math.ceil(max / 25) * 25;
    const bw = (W - L - 8) / rows.length;
    const y = (v) => B - ((B - T) * v) / top;
    const ticks = [0, top / 2, top]
      .map(
        (v) =>
          `<path class="grid-l" d="M${L} ${y(v) + 0.5}H${W}"/><text class="axis" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`,
      )
      .join('');
    const bars = rows
      .map(([h, v]) => {
        const x = L + bw * rows.findIndex((q) => q[0] === h) + 4,
          w = bw - 8,
          yy = y(v);
        return `<g tabindex="0" data-tip="${h}h às ${h + 1}h · ${v} credenciamentos"><rect class="hit" x="${x - 4}" y="${T}" width="${bw}" height="${B - T + 24}"/>
        <path class="m" fill="var(--s-ifrn)" d="M${x} ${B}V${yy + 4}a4 4 0 0 1 4-4h${w - 8}a4 4 0 0 1 4 4V${B}Z"/>
        ${v === max ? `<text class="val" x="${x + w / 2}" y="${yy - 7}" text-anchor="middle">${v}</text>` : ''}<text class="axis" x="${x + w / 2}" y="${B + 18}" text-anchor="middle">${h}h</text></g>`;
      })
      .join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Credenciamentos por hora: ${rows.map(([h, v]) => `${h} horas, ${v}`).join('; ')}">${ticks}${bars}</svg>`;
  }
  /* Composição em duas categorias: IFRN e visitantes, com rótulo direto em cada parte. */
  function originRows() {
    if (!pessoas().length) return '<p class="empty">Ainda sem participantes no app.</p>';
    const row = (label, list) => {
      if (!list.length) return `<div class="stack-row"><span>${label}</span><small>nenhum ainda</small></div>`;
      const a = list.filter((p) => p.ifrn).length,
        b = list.length - a;
      const pa = Math.round((a / list.length) * 100);
      return `<div class="stack-row"><span>${label}</span><div class="stack" role="img" aria-label="${label}: ${a} do ${INST}, ${b} visitantes">
        <div style="flex:${a};background:var(--s-ifrn)" data-tip="${label} do ${INST}: ${a} (${pa}%)" tabindex="0">${a} · ${pa}%</div>
        <div style="flex:${b};background:var(--s-vis)" data-tip="${label} visitantes: ${b} (${100 - pa}%)" tabindex="0">${b}</div></div></div>`;
    };
    return `<ul class="legend"><li><i style="background:var(--s-ifrn)"></i>${INST}</li><li><i style="background:var(--s-vis)"></i>Visitantes</li></ul>
      ${row(API ? 'No app' : 'Inscritos', pessoas())}${row('Credenciados', pessoas().filter(credOf))}`;
  }
  function cityBars() {
    const n = {};
    pessoas()
      .filter((p) => !p.ifrn && p.city)
      .forEach((p) => {
        n[p.city] = (n[p.city] || 0) + 1;
      });
    const list = Object.entries(n)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    const max = list[0]?.[1] || 1;
    if (!list.length) return '<p class="empty">Nenhum visitante ainda.</p>';
    return `<ul class="hbars">${list.map(([c, v]) => `<li data-tip="${c}: ${v} visitantes"><span>${esc(c)}</span><span class="track"><i style="width:${(v / max) * 100}%"></i></span><b>${v}</b></li>`).join('')}</ul>`;
  }
  const meter = (x) => {
    const pc = Math.round((x.taken / x.seats) * 100);
    return `<div class="meter ${pc >= 90 ? 'full' : ''}"><span class="track"><i style="width:${pc}%"></i></span><b>${x.taken}/${x.seats}</b></div>`;
  };
  const statusOf = (x) =>
    isNow(x)
      ? '<span class="pill live">Agora</span>'
      : isPast(x)
        ? '<span class="pill wait">Encerrada</span>'
        : '<span class="pill ifrn">Próxima</span>';

  /* ---------- seções ---------- */
  let socialModFilter = 'pending';
  /* Com servidor, a moderação lê e grava em /api/publicacoes (vale para todos); sem, fica neste navegador. */
  let socialV = null;
  let socialBuscando = false;
  async function socialCarregar() {
    if (socialBuscando) return;
    socialBuscando = true;
    try {
      const v = await window.ETAL_API.get('/api/publicacoes');
      for (const p of v.posts) for (const img of p.images || []) img.src = window.ETAL_API.url(img.src);
      socialV = v;
      if (current() === 'comunidade') render();
    } catch (x) {
      toast(x.message);
    } finally {
      socialBuscando = false;
    }
  }
  /* Equipe e monitores (GET/POST/DELETE /api/org/equipe): acesso de organização pela matrícula ou e-mail, sem mexer
     no servidor. Quem já entrou no app ganha o acesso na hora; quem não entrou, no primeiro login. */
  let equipeV = null;
  let equipeErro = '';
  let equipeResultado = '';
  async function equipeCarregar() {
    try {
      equipeV = await window.ETAL_API.get('/api/org/equipe');
      equipeErro = '';
    } catch (x) {
      equipeErro = x.message;
    }
    if (current() === 'equipe') render();
  }
  /* Servidor: números dos últimos 10 minutos (GET /api/org/sistema), atualizados a cada 10 s com a seção aberta. */
  let sis = null;
  let sisErro = '';
  async function sisCarregar() {
    try {
      sis = await window.ETAL_API.get('/api/org/sistema');
      sisErro = '';
    } catch (x) {
      sisErro = x.message;
    }
    if (current() === 'sistema') render();
  }
  const ms = (v) => (v == null ? '—' : v < 1000 ? `${Math.round(v)} ms` : `${(v / 1000).toFixed(1)} s`);
  const linhaSis = (rotulo, valor, alerta = false) =>
    `<tr><td>${rotulo}</td><td class="${alerta ? 'sis-alerta' : ''}"><b>${valor}</b></td></tr>`;
  /* Presenças no SUAP (backend/app/suap_sincronia.py): credenciamento e minicursos repassados com a sessão de um
     organizador. Palestras não existem como atividade no SUAP e ficam de fora. */
  let suapS = null;
  let suapErro = '';
  let suapUltimo = null;
  let suapBuscando = false;
  async function suapCarregar() {
    if (suapBuscando) return;
    suapBuscando = true;
    try {
      suapS = await window.ETAL_API.get('/api/org/suap');
      suapErro = '';
    } catch (x) {
      suapErro = x.message;
    } finally {
      suapBuscando = false;
    }
    if (current() === 'suap') render();
  }
  const quando = (iso) =>
    iso ? new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—';
  function suapResumo(r) {
    if (!r) return '';
    if (!r.ok) return `<p class="sis-alerta">${esc(r.erro || 'A rodada falhou.')}</p>`;
    const n = (o) =>
      `${o.confirmados} ${r.teste ? 'a confirmar' : 'confirmadas agora'} · ${o.ja_estavam} já estavam · ${o.falharam} falharam`;
    const insc = r.inscricoes
      ? linhaSis(
          'Inscrição em minicurso',
          `${r.inscricoes.feitas} ${r.teste ? 'a inscrever' : 'inscritas agora'} · ${r.inscricoes.lotadas} com vagas lotadas`,
          r.inscricoes.lotadas > 0,
        )
      : '';
    return `<table class="sis">${linhaSis('Credenciamento', n(r.evento), r.evento.falharam > 0)}${linhaSis('Minicursos', n(r.minicursos), r.minicursos.falharam > 0)}${insc}</table>`;
  }
  /* Plano B (docs/contingencia.md): listas em papel para imprimir e o lançamento delas depois. */
  let papelResultado = '';
  let inscImportResultado = '';
  /* ---------- Configurações do evento ----------
     Nome, logo, cor, formas de entrar e módulos. Salvar guarda no servidor (PUT /api/org/configuracoes) e neste
     navegador; o app e os painéis aplicam por cima do marca.json ao abrir (marca-ajustes.js). Sem servidor, fica só
     neste navegador, para demonstração. */
  const CFG_METODOS = [
    ['instituicao', 'SUAP', 'Botão do SUAP primeiro; matrícula e senha só de reserva.'],
    ['email', 'Link no e-mail', 'Para quem não tem conta nas outras.'],
    ['google', 'Google', 'Qualquer conta; o domínio diz se é aluno ou servidor.'],
    ['microsoft', 'Microsoft', 'Precisa da chave do Azure no servidor.'],
    ['sigaa', 'SIGAA', 'Precisa da chave da universidade.'],
    ['cafe', 'CAFe', 'Precisa da adesão da instituição à RNP.'],
  ];
  const CFG_MODULOS = [
    ['mapa', 'Mapa e planta', 'Mapa do campus no app e planta ao vivo no painel.'],
    ['publicacoes', 'Publicações', 'Mural de fotos e recados entre participantes.'],
    ['campeonatos', 'Campeonatos', 'Chaves, inscrições e resultados.'],
    ['avaliacoes', 'Avaliações', 'Nota e comentário depois de cada atividade.'],
    ['suap', 'Presenças no SUAP', 'Envio das presenças para o SUAP.'],
  ];
  let cfgS = null;
  let cfgErro = '';
  let cfgBuscando = false;
  let cfgRasc = null;
  const cfgClone = (o) => JSON.parse(JSON.stringify(o || {}));
  const cfgDoArquivo = () => {
    const B = window.MARCA_BASE || window.MARCA;
    return {
      app: {
        nome: B.app.nome,
        curto: B.app.curto,
        palavra: B.app.palavra,
        complemento: B.app.complemento || '',
        cor: B.app.cor,
        icone: B.app.icone || '',
      },
      login: {
        metodos: {
          instituicao: true,
          email: true,
          google: true,
          microsoft: false,
          sigaa: false,
          cafe: false,
          ...(B.login?.metodos || {}),
        },
      },
      modulos: { mapa: true, campeonatos: true, publicacoes: true, avaliacoes: true, suap: true, ...(B.modulos || {}) },
      visual: { horizonte: B.visual?.horizonte || 'serra' },
    };
  };
  const cfgMesclar = (a, b) => {
    for (const [k, v] of Object.entries(b || {}))
      if (v && typeof v === 'object' && a[k] && typeof a[k] === 'object') cfgMesclar(a[k], v);
      else a[k] = v;
    return a;
  };
  async function cfgCarregar() {
    if (cfgBuscando) return;
    cfgBuscando = true;
    try {
      if (window.ETAL_API) {
        const r = await window.ETAL_API.get('/api/org/configuracoes');
        cfgS = {
          arquivo: cfgMesclar(cfgDoArquivo(), r.arquivo),
          ajustes: r.ajustes || {},
          atualizadoEm: r.atualizadoEm,
        };
      } else {
        const g = window.MARCA_AJUSTES?.atual;
        cfgS = { arquivo: cfgDoArquivo(), ajustes: g?.ajustes || {}, atualizadoEm: g?.atualizadoEm || null };
      }
      cfgRasc = cfgMesclar(cfgClone(cfgS.arquivo), cfgClone(cfgS.ajustes));
      cfgErro = '';
    } catch (x) {
      cfgErro = x.message;
    } finally {
      cfgBuscando = false;
    }
    if (current() === 'configuracoes') render();
  }
  /* só o que difere do arquivo vira ajuste */
  const cfgDiferenca = (rasc, arq) => {
    const out = {};
    for (const [k, v] of Object.entries(rasc)) {
      if (v && typeof v === 'object') {
        const d = cfgDiferenca(v, arq?.[k] || {});
        if (Object.keys(d).length) out[k] = d;
      } else if (v !== arq?.[k] && !(v === '' && !arq?.[k])) out[k] = v;
    }
    return out;
  };
  const cfgGet = (cam) => cam.split('.').reduce((o, k) => o?.[k], cfgRasc);
  const cfgSet = (cam, v) => {
    const ks = cam.split('.');
    const fim = ks.pop();
    ks.reduce((o, k) => (o[k] = o[k] || {}), cfgRasc)[fim] = v;
  };
  const cfgTg = (grupo, chave, rotulo, nota) => {
    const on = !!cfgGet(`${grupo}.${chave}`);
    return `<label class="cfg-tg"><span><b>${esc(rotulo)}</b><small>${esc(nota)}</small></span><input type="checkbox" data-cfg="${grupo}.${chave}" ${on ? 'checked' : ''}><i aria-hidden="true"></i></label>`;
  };
  const cfgPrevia = () => {
    const a = cfgRasc.app;
    const logo = window.ETAL_EVENTO.url(a.icone) || 'assets/icon.svg';
    const metodos = CFG_METODOS.filter(([k]) => cfgRasc.login.metodos[k]);
    return `<div class="cfg-previa" style="--p:${esc(a.cor)}">
        <div class="cfg-previa-topo"><img src="${esc(logo)}" alt=""><b>${esc(a.palavra)}</b> ${esc(a.complemento || '')}</div>
        <p>Entrar no ${esc(a.nome)}</p>
        ${metodos.map(([k, t], i) => `<span class="cfg-previa-bt ${i ? '' : 'p'}">Entrar com ${esc(k === 'email' ? 'link no e-mail' : t)}</span>`).join('') || '<em>Nenhuma forma de entrar ligada.</em>'}
      </div>`;
  };
  const Views = {
    configuracoes() {
      if (!cfgS) {
        setTimeout(cfgCarregar);
        return `<section class="card"><h2>Configurações do evento</h2><p>${cfgErro ? esc(cfgErro) : 'Carregando…'}</p></section>`;
      }
      const a = cfgRasc.app;
      const mudou = Object.keys(cfgDiferenca(cfgRasc, cfgS.arquivo)).length > 0;
      const salvo = cfgS.atualizadoEm
        ? `Salvo em ${new Date(cfgS.atualizadoEm).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}.`
        : 'Ainda igual ao arquivo da marca.';
      const semServidor = window.ETAL_API ? '' : ' Sem servidor, fica só neste navegador.';
      return `<p class="cfg-sub">Tudo aqui vale para o app, o painel e a tela do QR. ${salvo}${semServidor}</p>
        <form class="cfg" data-form="configuracoes">
          <div class="grid g-2">
            <section class="card"><h2>Marca</h2>
              <div class="cfg-campos">
                <label class="fld">Nome do app<input name="app.nome" value="${esc(a.nome)}" maxlength="40" required></label>
                <label class="fld">Nome curto<input name="app.curto" value="${esc(a.curto)}" maxlength="20" required></label>
                <label class="fld">Palavra do topo<input name="app.palavra" value="${esc(a.palavra)}" maxlength="20" required></label>
                <label class="fld">Complemento<input name="app.complemento" value="${esc(a.complemento || '')}" maxlength="20"></label>
                <label class="fld">Cor principal<span class="cfg-cor"><input type="color" name="app.cor" value="${esc(a.cor)}"><code>${esc(a.cor)}</code></span></label>
                <label class="fld">Topo da tela inicial<select name="visual.horizonte">
                  <option value="serra" ${cfgRasc.visual.horizonte === 'serra' ? 'selected' : ''}>Serra (serve para qualquer lugar)</option>
                  <option value="campus" ${cfgRasc.visual.horizonte === 'campus' ? 'selected' : ''}>Prédio do campus de Pau dos Ferros</option>
                </select></label>
              </div>
              <div class="cfg-logo"><img src="${esc(window.ETAL_EVENTO.url(a.icone) || 'assets/icon.svg')}" alt="Logo atual">
                <span><b>Logo</b><small>PNG, JPG ou WebP, até 2 MB. Fica quadrada, até 512 px.</small></span>
                <label class="btn soft sm">Trocar<input type="file" accept="image/png,image/jpeg,image/webp" data-cfg-logo hidden></label>
                ${a.icone ? '<button type="button" class="btn ghost sm" data-act="cfg-sem-logo">Usar a do arquivo</button>' : ''}
              </div>
            </section>
            <section class="card"><h2>Como fica a entrada</h2>${cfgPrevia()}</section>
            <section class="card"><h2>Formas de entrar</h2>
              ${CFG_METODOS.map(([k, t, n]) => cfgTg('login.metodos', k, t, n)).join('')}
            </section>
            <section class="card"><h2>Módulos</h2>
              ${CFG_MODULOS.map(([k, t, n]) => cfgTg('modulos', k, t, n)).join('')}
            </section>
          </div>
          <div class="cfg-acoes">
            <button type="submit" class="btn primary" ${mudou || Object.keys(cfgS.ajustes).length ? '' : 'disabled'}>Salvar e aplicar</button>
            <button type="button" class="btn soft" data-act="cfg-padrao" ${Object.keys(cfgS.ajustes).length || mudou ? '' : 'disabled'}>Voltar ao arquivo da marca</button>
          </div>
        </form>`;
    },
    contingencia() {
      const API = window.ETAL_API;
      if (!API)
        return '<section class="card"><h2>Plano B</h2><p>As listas em papel e o lançamento delas usam o servidor. Nesta demonstração, sem servidor, elas não aparecem.</p></section>';
      const link = (href, texto, cls = 'soft') =>
        `<a class="btn ${cls} sm" target="_blank" rel="noopener" href="${API.url(href)}">${texto}</a>`;
      return `<div class="grid g-2">
          <section class="card"><h2>Imprimir antes de cada dia</h2>
            <p>Se o app, a internet ou o servidor caírem, a equipe passa a lista em papel na sala e na recepção. Cada folha já vem com quem salvou a atividade na agenda, mais linhas em branco.</p>
            <div class="cont-acoes">${D.days.map((d) => link(`/api/org/listas-papel?dia=${d.day}`, `${ic('download')}Listas do dia ${d.day}`)).join('')}${link('/api/org/qrs', `${ic('grid')}QRs das salas`)}<a class="btn primary sm" target="_blank" rel="noopener" href="telao.html">${ic('grid')}Tela de QR da sala</a></div>
            <h2 class="mt">Guardar uma cópia agora</h2>
            <p>Para ter os dados mesmo se o servidor sair do ar.</p>
            <div class="cont-acoes">${link('/api/org/presencas.csv', `${ic('download')}Presenças (CSV)`)}${link('/api/org/credenciados.csv', `${ic('download')}Credenciados (CSV)`)}</div>
          </section>
          <section class="card"><h2>Lançar lista em papel</h2>
            <form data-form="papel" class="cont-form">
              <label class="fld">Lista<select name="atividade"><option value="">Credenciamento (recepção)</option>${D.sessions
                .filter((x) => x.type?.toLowerCase() !== 'credenciamento')
                .map((x) => `<option value="${esc(x.id)}">${esc(x.short)} · ${x.day}/11 ${x.time}</option>`)
                .join('')}</select></label>
              <label class="fld">Matrículas ou e-mails<textarea name="pessoas" rows="7" required placeholder="Um por linha, como estão na folha"></textarea><small>Quem ainda não estava credenciado é credenciado junto. A presença fica marcada como manual.</small></label>
              <button class="btn primary" type="submit">${ic('check')}Lançar</button>
            </form>
            <div class="cont-res" aria-live="polite">${papelResultado}</div>
          </section>
          <section class="card"><h2>Inscrições nas competições</h2>
            <p>CTF e Competição de Programação: a inscrição é feita no app. As listas saem aqui, com curso, turno, equipe e contato.</p>
            <div class="cont-acoes">${link('/api/org/inscricoes.csv?atividade=capture-the-flag', `${ic('download')}Inscritos no CTF (CSV)`)}${link('/api/org/inscricoes.csv', `${ic('download')}Todas as competições (CSV)`)}</div>
            <h2 class="mt">Trazer inscritos de um formulário</h2>
            <form data-form="insc-importar" class="cont-form">
              <label class="fld">Competição<select name="atividade">${D.sessions
                .filter((x) => x.inscricao)
                .map((x) => `<option value="${esc(x.id)}">${esc(x.short)}</option>`)
                .join('')}</select></label>
              <label class="fld">Respostas do Google Forms (CSV)<input type="file" name="arquivo" accept=".csv,text/csv" required><small>No formulário: Respostas → ⋮ → Baixar respostas (.csv). Quem ainda não entrou no app acha a inscrição no primeiro login, pela matrícula; quem já se inscreveu no app fica como está.</small></label>
              <button class="btn primary" type="submit">${ic('check')}Trazer para o app</button>
            </form>
            <div class="cont-res" aria-live="polite">${inscImportResultado}</div>
          </section>
        </div>`;
    },
    suap() {
      if (!window.ETAL_API)
        return '<section class="card"><h2>Presenças no SUAP</h2><p>Precisa do servidor.</p></section>';
      if (!suapS) {
        /* com erro não pede de novo aqui (a tela se redesenha ao falhar e virava um laço de pedidos); o intervalo de 10 s
           tenta outra vez */
        if (!suapErro) suapCarregar();
        return `<section class="card"><p>${suapErro ? `${esc(suapErro)} Tentando de novo em alguns segundos.` : 'Carregando…'}</p></section>`;
      }
      const s = suapS;
      const sessao = {
        ok: ['Ativa', false],
        salva: ['Salva, ainda não conferida nesta execução', false],
        expirada: ['Expirou: cole uma nova', true],
        ausente: ['Nenhuma sessão salva', true],
        login: ['Nenhuma ainda: o servidor entra sozinho na próxima rodada', false],
      }[s.sessao] || [s.sessao, true];
      return `${suapErro ? `<p class="sis-alerta">Sem resposta agora: ${esc(suapErro)}</p>` : ''}
        <div class="grid g-kpi">
          <section class="card kpi"><b>${s.enviados.evento}</b><span>credenciamentos confirmados no SUAP</span></section>
          <section class="card kpi"><b>${s.enviados.minicursos}</b><span>presenças em minicurso confirmadas no SUAP</span></section>
          <section class="card kpi"><b class="${s.pendentes.evento ? 'sis-alerta' : ''}">${s.pendentes.evento}</b><span>credenciamentos esperando</span></section>
          <section class="card kpi"><b class="${s.pendentes.minicursos ? 'sis-alerta' : ''}">${s.pendentes.minicursos}</b><span>presenças em minicurso esperando</span></section>
        </div>
        <div class="grid g-2 mt">
          <section class="card"><h2>Sessão do SUAP</h2><table class="sis">${[
            linhaSis('Situação', sessao[0], sessao[1]),
            linhaSis('Última conferência', quando(s.verificadaEm)),
            linhaSis(
              'Entrada automática',
              !s.loginAuto
                ? 'Desligada (sem usuário e senha no .env)'
                : s.loginErro
                  ? `Falhou${s.loginFalhas >= 3 ? ' 3 vezes, parada até colar um cookie' : ''}: ${esc(s.loginErro)}`
                  : s.loginEm
                    ? `Ligada · última entrada às ${quando(s.loginEm)}`
                    : 'Ligada',
              !s.loginAuto || !!s.loginErro,
            ),
            linhaSis(
              'Envio automático',
              s.auto
                ? s.falhasSeguidas
                  ? `Ligado, mas o SUAP falhou ${s.falhasSeguidas}× seguidas: próxima em ${Math.round(s.esperaAtual / 60)} min`
                  : `Ligado, a cada ${Math.round(s.intervalo / 60)} min`
                : 'Desligado',
              !s.auto || s.falhasSeguidas > 0,
            ),
            linhaSis('Última rodada', s.rodando ? 'Rodando agora…' : quando(s.ultima)),
          ].join('')}</table>
            <form class="suap-sessao" data-form="suap-sessao">
              <label class="fld">Cookie <code>sessionid</code> do SUAP<input name="sessionid" autocomplete="off" spellcheck="false" required minlength="20" placeholder="Cole aqui"><small>No SUAP, entre com a conta de organizador do evento e abra Ferramentas do desenvolvedor → Aplicativo → Cookies → suap.ifrn.edu.br → <code>sessionid</code>. O valor fica só no servidor e nunca volta para a tela.</small></label>
              <div class="acts"><button class="btn primary" type="submit">${ic('check')}Conferir e salvar</button>${s.sessao !== 'ausente' ? `<button class="btn ghost" type="button" data-act="suap-apagar">Apagar sessão</button>` : ''}</div>
            </form></section>
          <section class="card"><h2>Enviar</h2>
            <p class="sub">Credenciamento no app → inscrição e presença confirmadas no evento. QR de minicurso → presença marcada na lista do minicurso; quem foi sem inscrição é inscrito se ainda houver vaga. Depois de cada envio o SUAP é relido e só conta o que aparece confirmado lá. Nada é desmarcado e nenhum e-mail é disparado.</p>
            <div class="acts">
              <button class="btn soft" type="button" data-act="suap-rodar" data-teste="1" ${s.sessao === 'ausente' || s.rodando ? 'disabled' : ''}>Simular (só lê)</button>
              <button class="btn primary" type="button" data-act="suap-rodar" ${s.sessao === 'ausente' || s.rodando ? 'disabled' : ''}>Enviar agora</button>
              <button class="btn ${s.auto ? 'ghost' : 'soft'}" type="button" data-act="suap-auto" ${s.sessao === 'ausente' ? 'disabled' : ''}>${s.auto ? 'Desligar envio automático' : 'Ligar envio automático'}</button>
            </div>
            ${suapUltimo ? `<h3>${suapUltimo.teste ? 'Simulação' : 'Envio'} agora</h3>${suapResumo(suapUltimo)}` : s.resumo ? `<h3>Última rodada (${quando(s.ultima)})</h3>${suapResumo(s.resumo)}` : ''}
          </section>
        </div>
        ${
          s.foraDoEvento
            ? `<section class="card mt"><h2>Fora do evento no SUAP <small>${s.foraDoEvento}</small></h2><p class="sub">Credenciaram no app e não se inscreveram no evento pelo SUAP. O formulário da home preenche os dados enviados pelo participante. Confira as linhas ainda sem CPF antes de importar em Participantes → Importar. Depois, Enviar agora confirma a presença.</p><div class="acts"><a class="btn soft" href="${window.ETAL_API.url('/api/org/suap/importacao')}">${ic('download')}Baixar lista para importar</a></div></section>`
            : ''
        }
        ${
          s.problemas.length
            ? `<section class="card mt"><h2>Não deu para confirmar <small>${s.problemas.length}</small></h2><p class="sub">Resolva à mão no SUAP (inscrever no evento ou no minicurso) e a próxima rodada tenta de novo.</p><table class="sis">${s.problemas.map((p) => linhaSis(esc(p.pessoa), esc(p.motivo), true)).join('')}</table></section>`
            : ''
        }`;
    },
    equipe() {
      if (!window.ETAL_API)
        return '<section class="card"><h2>Equipe e monitores</h2><p>Este painel está sem servidor (demonstração). A equipe é cadastrada quando o app roda com a API.</p></section>';
      if (!equipeV && !equipeErro) equipeCarregar();
      const membros = equipeV ? equipeV.membros : [];
      const linha = (m) =>
        `<tr><td>${m.nome ? `<b>${esc(m.nome)}</b>` : '<span class="muted">Ainda não entrou no app</span>'}<br><small>${esc(m.id)}</small></td><td>${
          m.fixo
            ? '<small title="Definido em ETAL_ORGANIZACAO, no servidor">fixo no servidor</small>'
            : `<button class="btn ghost sm" type="button" data-act="equipe-tirar" data-id="${esc(m.id)}">${ic('x')}Tirar acesso</button>`
        }</td></tr>`;
      return `<div class="grid g-2">
          <section class="card"><h2>Adicionar à equipe</h2>
            <form data-form="equipe" class="cont-form">
              <label class="fld">Matrículas ou e-mails<textarea name="ids" rows="5" required placeholder="Uma por linha (ou separadas por vírgula)"></textarea><small>Dá o mesmo acesso da organização: painel, leitura de QRs e presença manual. Quem já entrou no app recebe o acesso na hora; quem ainda não entrou, ao entrar pelo SUAP.</small></label>
              <button class="btn primary" type="submit">${ic('plus')}Adicionar</button>
            </form>
            <div class="cont-res" aria-live="polite">${equipeResultado}</div>
          </section>
          <section class="card"><h2>Quem tem acesso <small>${membros.length}</small></h2>${
            equipeErro
              ? `<p class="sis-alerta">${esc(equipeErro)}</p>`
              : !equipeV
                ? '<p>Carregando a equipe…</p>'
                : `<table class="sis">${membros.map(linha).join('')}</table>`
          }</section>
        </div>`;
    },
    sistema() {
      if (!window.ETAL_API)
        return '<section class="card"><h2>Servidor</h2><p>Este painel está sem servidor (demonstração). Os números aparecem quando o app roda com a API.</p></section>';
      if (!sis) {
        if (!sisErro) sisCarregar(); // mesmo cuidado do SUAP: sem laço de pedidos quando o servidor falha
        return `<section class="card"><p>${sisErro ? esc(sisErro) : 'Carregando os números do servidor…'}</p></section>`;
      }
      const r = sis.requisicoes;
      const lento = (r.p95_ms || 0) > 1500;
      return `${sisErro ? `<p class="sis-alerta">Sem resposta agora: ${esc(sisErro)} (mostrando a última leitura)</p>` : ''}
        <div class="grid g-kpi">
          <section class="card kpi"><b>${r.ultimo_minuto}</b><span>requisições no último minuto</span></section>
          <section class="card kpi"><b class="${lento ? 'sis-alerta' : ''}">${ms(r.p95_ms)}</b><span>95% respondem em até (10 min)</span></section>
          <section class="card kpi"><b class="${r.erros_5xx ? 'sis-alerta' : ''}">${r.erros_5xx}</b><span>erros do servidor (10 min)</span></section>
          <section class="card kpi"><b>${sis.ao_vivo.conectados}</b><span>celulares recebendo ao vivo</span></section>
        </div>
        <div class="grid g-2 mt">
          <section class="card"><h2>Entrada</h2><table class="sis">${[
            linhaSis('Entradas (10 min, aproximado)', r.entradas),
            linhaSis(
              'Conversando com o SUAP agora',
              `${sis.suap.em_uso} de ${sis.suap.simultaneos}`,
              sis.suap.em_uso >= sis.suap.simultaneos,
            ),
            linhaSis('Esperando a vez no SUAP', sis.suap.esperando, sis.suap.esperando > 20),
            linhaSis('Fila cheia, app tentou de novo (10 min)', r.fila_cheia_503, r.fila_cheia_503 > 0),
            linhaSis('Barrados por limite (10 min)', r.limites_429, r.limites_429 > 20),
          ].join('')}</table></section>
          <section class="card"><h2>Movimento</h2><table class="sis">${[
            linhaSis('Pessoas cadastradas', sis.movimento.pessoas),
            linhaSis('Credenciadas', sis.movimento.credenciadas),
            linhaSis('Presenças nos últimos 10 min', sis.movimento.presencas_10_min),
            linhaSis('Publicações nos últimos 10 min', sis.movimento.publicacoes_10_min),
          ].join('')}</table></section>
        </div>
        <div class="grid g-2 mt">
          <section class="card"><h2>Tempo de resposta (10 min)</h2><table class="sis">${[
            linhaSis('Metade responde em até', ms(r.mediana_ms)),
            linhaSis('95% em até', ms(r.p95_ms), lento),
            linhaSis('99% em até', ms(r.p99_ms)),
            linhaSis('Atendendo agora', r.em_andamento),
            linhaSis(
              'Banco',
              `${ms(sis.banco.ms)}${sis.banco.conexoes_max ? ` · ${sis.banco.conexoes_em_uso} de ${sis.banco.conexoes_max} conexões` : ''}`,
            ),
            linhaSis('Por minuto (do mais recente)', r.por_minuto.join(' · ')),
          ].join('')}</table></section>
          <section class="card"><h2>Rotas mais lentas</h2>${
            r.mais_lentas.length
              ? `<table class="sis">${r.mais_lentas.map((x) => linhaSis(`<code>${esc(x.rota)}</code> <small>${x.n}×</small>`, ms(x.p95_ms), x.p95_ms > 1500)).join('')}</table>`
              : '<p>Pouco movimento para medir.</p>'
          }<p class="sis-nota">Processo no ar há ${sis.processo.no_ar_min} min · memória (pico) ${sis.processo.memoria_pico_mb} MB. Detalhes de cada requisição: <code>docker compose logs -f api</code>.</p></section>
        </div>`;
    },
    comunidade() {
      if (!window.ETAL_API) return window.COMMUNITY.moderationHTML(window.COMMUNITY.read(), socialModFilter);
      if (!socialV) {
        socialCarregar();
        return '<p class="social-empty">Carregando as publicações…</p>';
      }
      return window.COMMUNITY.moderationHTML(socialV, socialModFilter);
    },
    visao() {
      if (API && !REAIS) pessoasCarregar();
      const now = D.sessions.filter((x) => isNow(x) && x.seats);
      const inRooms = now.reduce((n, x) => n + present(x), 0);
      const cred = credCount();
      const todos = pessoas().length;
      const vis = pessoas().filter((p) => !p.ifrn).length;
      return `<div class="grid g-kpi">
          <section class="card kpi"><b>${cred}</b><span>credenciados de ${todos}${API ? ' no app' : ''}</span><span class="bar"><i style="width:${todos ? (cred / todos) * 100 : 0}%"></i></span></section>
          <section class="card kpi"><b>${inRooms}</b><span>em sala agora</span></section>
          <section class="card kpi"><b>${vis}</b><span>visitantes</span></section>
          <section class="card kpi"><b>${ORG.notices.length}</b><span>avisos enviados</span></section>
        </div>
        <div class="grid g-2 mt">
          <section class="card"><h2>Credenciamento por hora</h2>${hourChart(hourRows())}</section>
          <section class="card"><h2>De onde vem o público</h2>${originRows()}<h2 class="mt">Cidades dos visitantes</h2>${cityBars()}</section>
        </div>
        <div class="grid g-2 mt">
          <section class="card"><h2>Acontecendo agora</h2>${nowTable(now)}</section>
          <section class="card"><h2>Últimos avisos <small><button class="btn ghost" data-act="compose" type="button">Enviar aviso</button></small></h2>${feed(4)}</section>
        </div>`;
    },
    /* Tela simples para dar nome e número às salas: zoom na planta, clique na sala, digita e salva. */
    salas() {
      const f = P.floors[state.floor];
      const vb = salasVB();
      const num = f.zones.filter((z) => z.numeravel);
      const nomes = f.zones
        .filter((z) => z.w && z.orgName)
        .map(
          (z) =>
            `<text class="sl-nome" x="${z.x + z.w / 2}" y="${z.y + z.h - 7}" text-anchor="middle">${esc(z.name.length > 22 ? `${z.name.slice(0, 21).trim()}…` : z.name)}</text>`,
        )
        .join('');
      const alvos = f.zones
        .filter(editavel)
        .map(
          (z) =>
            `<rect class="sl-alvo" tabindex="0" role="button" data-act="sala-editar" data-k="${f.level}:${z.id}" aria-label="Editar ${esc(roomName(z))}" x="${z.x + 2}" y="${z.y + 2}" width="${z.w - 4}" height="${z.h - 4}" rx="7"><title>${esc(roomName(z))}</title></rect>`,
        )
        .join('');
      return `<section class="card salas"><div class="toolbar"><div class="seg" role="group" aria-label="Andar">${P.floors.map((q) => `<button type="button" data-act="floor" data-v="${q.level}" aria-pressed="${q.level === state.floor}">${q.label}</button>`).join('')}</div>
          <span class="count">${num.filter((z) => z.roomNumber).length} de ${num.length} com número</span>
          <span class="sl-zoom" role="group" aria-label="Zoom"><button class="btn ghost sm" type="button" data-act="sl-zoom" data-v="out" aria-label="Diminuir zoom">−</button><button class="btn ghost sm" type="button" data-act="sl-zoom" data-v="in" aria-label="Aumentar zoom">+</button><button class="btn ghost sm" type="button" data-act="sl-zoom" data-v="0">Andar todo</button></span></div>
        <p class="sl-dica">Aproxime com dois dedos (ou no +) e toque na sala para mudar o nome e o número. Arraste para mover.</p>
        <div class="plan sl-planta"><svg viewBox="${vb.join(' ')}" role="img" aria-label="Planta do ${f.label}">${P.defs}${f.svg}${nomes}${alvos}</svg></div></section>`;
    },
    planta() {
      const f = P.floors[state.floor];
      const today = D.sessions.filter((x) => x.day === D.now.day && x.floor === state.floor);
      const RAMP = ['#dbe6fb', '#b3c9f2', '#86a7e6', '#5a82d3', '#3b63b8'];
      const overlays = f.zones
        .filter((z) => z.w)
        .map((z) => {
          const live = today.find((x) => isNow(x) && x.zone === z.id);
          const later = today.find((x) => !isNow(x) && !isPast(x) && x.zone === z.id);
          if (!live && !later) return '';
          const g = 4;
          const cx = z.x + z.w / 2,
            cy = z.y + z.h / 2;
          if (!live)
            return `<g class="occ" tabindex="0" data-act="room" data-zone="${z.id}" data-tip="${esc(later.short)} às ${later.time}"><rect x="${z.x + g}" y="${z.y + g}" width="${z.w - 2 * g}" height="${z.h - 2 * g}" rx="8" fill="#fff" fill-opacity=".55" stroke="#3b63b8" stroke-dasharray="5 4" stroke-width="2"/><text x="${cx}" y="${cy + 18}" text-anchor="middle" font-size="11" font-weight="600" fill="#3b63b8">às ${later.time}</text></g>`;
          const n = live.seats ? present(live) : 0;
          const pc = live.seats ? n / live.seats : 0.5;
          const full = pc >= 0.9;
          const fill = full ? '#c4492f' : RAMP[Math.min(4, Math.floor(pc * 5))];
          const ink = full || pc >= 0.6 ? '#fff' : '#1f2f57';
          const pulso = PULSO[live.id] > Date.now() - 2500;
          return `<g class="occ${pulso ? ' pulso' : ''}" tabindex="0" data-act="room" data-zone="${z.id}" data-tip="${esc(live.short)} · ${live.seats ? `${n} de ${live.seats} lugares` : 'sem limite de vagas'}">${pulso ? `<rect class="onda" x="${z.x + g}" y="${z.y + g}" width="${z.w - 2 * g}" height="${z.h - 2 * g}" rx="8"/><text class="mais1" x="${cx}" y="${z.y + 20}" text-anchor="middle">+1</text>` : ''}<rect x="${z.x + g}" y="${z.y + g}" width="${z.w - 2 * g}" height="${z.h - 2 * g}" rx="8" fill="${fill}"/>
          <text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="15" font-weight="700" fill="${ink}" font-family="Geologica">${live.seats ? `${n}/${live.seats}` : 'Agora'}</text><text x="${cx}" y="${cy + 15}" text-anchor="middle" font-size="10.5" font-weight="600" fill="${ink}">${full ? 'lotada' : esc(live.short.length > 17 ? `${live.short.slice(0, 16).trim()}…` : live.short)}</text></g>`;
        })
        .join('');
      const alvos = f.zones
        .filter(editavel)
        .map(
          (z) =>
            `<rect class="alvo${state.room === z.id ? ' on' : ''}" tabindex="0" data-act="room" data-zone="${z.id}" data-tip="${esc(roomName(z))}" x="${z.x + 3}" y="${z.y + 3}" width="${z.w - 6}" height="${z.h - 6}" rx="8"/>`,
        )
        .join('');
      const sel =
        state.room &&
        D.sessions
          .filter((x) => x.floor === state.floor && x.zone === state.room)
          .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
      const zr = state.room && f.zones.find((z) => z.id === state.room);
      const zname = zr && (zr.roomNumber ? roomName(zr) : zr.label);
      return `<section class="card"><div class="toolbar"><div class="seg" role="group" aria-label="Andar">${P.floors.map((q) => `<button type="button" data-act="floor" data-v="${q.level}" aria-pressed="${q.level === state.floor}">${q.label}</button>`).join('')}</div>
          <span class="count">${today.filter(isNow).length} agora</span></div>
        <div class="plan-wrap"><div><div class="plan"><svg viewBox="${P.viewBox || '0 0 900 430'}" role="img" aria-label="Planta do ${f.label} com a lotação das salas">${P.defs}${f.svg}${alvos}${overlays}</svg></div>
          <div class="plan-legend"><span>Lotação</span><span class="ramp">${RAMP.map((c) => `<i style="background:${c}"></i>`).join('')}</span><span>vazia → cheia</span><span class="pill full">${ic('alert')}90% ou mais</span><span class="pill ifrn">Tracejado: mais tarde</span></div></div>
          <aside class="room-panel">${
            zr
              ? (() => {
                  const k = `${state.floor}:${zr.id}`;
                  const KIND = {
                    classroom: 'Sala de aula',
                    laboratory: 'Laboratório',
                    staff: 'Professores',
                    office: 'Setor',
                    auditorium: 'Auditório',
                    reception: 'Recepção',
                    lounge: 'Área de descanso',
                  };
                  return `<h3>${esc(zname)}</h3><p>${f.label} · ${esc(zr.name && zr.roomNumber ? zr.name : KIND[zr.kind] || zr.kind)}</p>
            ${zr.numeravel ? `<label class="fld rp-num">Número na porta<span class="rp-num-in"><input class="num-in" data-room-num="${k}" value="${esc(zr.roomNumber)}" maxlength="12" aria-label="Número de ${esc(zname)}">${ORG.rooms[k] ? `<button class="btn ghost sm" type="button" data-act="roomreset" data-k="${k}">Apagar</button>` : ''}</span><small>${zr.orgNumber ? 'Definido pela organização' : zr.roomNumber ? 'Conferido no local' : 'Sem número · digite e saia do campo para salvar'}</small></label>` : ''}
            <div class="rp-h"><b>Atividades aqui</b><button class="btn primary sm" type="button" data-act="ativ" data-sala="${state.floor}|${zr.id}">${ic('plus')}Cadastrar</button></div>
            ${sel.length ? `<ul>${sel.map((x) => `<li><b>${esc(x.short)}</b>${dayOf(x.day).week} ${x.day} · ${x.time} às ${x.end} · ${statusOf(x)}${x.seats && x.day === D.now.day ? `<div class="mt"><small>Inscritos</small>${meter(x)}${isNow(x) ? `<small>${present(x)} em sala agora</small>` : ''}</div>` : ''}<div class="mt rp-acts"><button class="btn soft sm" data-act="ativ" data-id="${x.id}" type="button">${ic('edit')}Editar</button>${!isPast(x) ? `<button class="btn soft sm" data-act="move" data-id="${x.id}" type="button">${ic('route')}Trocar sala</button>` : ''}</div></li>`).join('')}</ul>` : '<p class="rp-vazio">Nenhuma atividade nesta sala.</p>'}`;
                })()
              : `<h3>Toque numa sala</h3><p>Para mudar o número, ver o que acontece nela ou cadastrar uma atividade.</p>`
          }</aside></div></section>`;
    },
    programacao() {
      const list = D.sessions.filter((x) => x.day === state.day).sort((a, b) => a.time.localeCompare(b.time));
      return `<section class="card"><div class="toolbar"><div class="seg" role="group" aria-label="Dia">${D.days.map((d) => `<button type="button" data-act="day" data-v="${d.day}" aria-pressed="${d.day === state.day}">${d.week} ${d.day}</button>`).join('')}</div>
        <span class="count">${list.length} atividades</span><button class="btn soft sm" data-act="csv" data-v="programacao" type="button">${ic('download')}Exportar CSV</button><button class="btn soft sm" data-act="importar" type="button">${ic('sheet')}Importar planilha</button><button class="btn primary sm" data-act="ativ" type="button">${ic('plus')}Nova atividade</button></div>
        <div class="tbl-wrap"><table><thead><tr><th>Horário</th><th>Atividade</th><th>Tipo</th><th>Local</th><th>Inscritos</th><th>Situação</th><th></th></tr></thead><tbody>
        ${list
          .map(
            (
              x,
            ) => `<tr><td class="num">${x.time}–${x.end}</td><td class="title"><b>${esc(x.title)}</b><small>${esc(x.speaker || 'Organização')}</small></td><td>${esc(x.type)}</td><td>${esc(where(x))}</td><td>${x.seats ? meter(x) : '<small>sem limite</small>'}</td><td>${statusOf(x)}</td>
          <td class="r"><span class="row-acts"><button class="btn ghost sm" data-act="ativ" data-id="${x.id}" type="button">${ic('edit')}Editar</button>${x.floor !== undefined && !isPast(x) ? `<button class="btn ghost sm" data-act="move" data-id="${x.id}" type="button">Trocar sala</button>` : ''}</span></td></tr>`,
          )
          .join('')}
        </tbody></table></div></section>`;
    },
    participantes() {
      if (API && !REAIS) {
        pessoasCarregar();
        return '<p class="empty">Carregando os participantes…</p>';
      }
      const list = filtrados();
      const seg = (k, opts) =>
        `<div class="seg" role="group">${opts.map(([v, t]) => `<button type="button" data-act="${k}" data-v="${v}" aria-pressed="${state[k] === v}">${t}</button>`).join('')}</div>`;
      const x = state.fativ && atividade(state.fativ);
      const ativTxt = (p) => {
        const n = (p.present || []).length;
        return x
          ? `<span class="pill ${(p.rated || []).includes(x.id) ? 'ok' : (p.present || []).includes(x.id) ? 'ifrn' : 'wait'}">${(p.rated || []).includes(x.id) ? 'Avaliou' : (p.left || []).includes(x.id) ? 'Até o fim' : (p.present || []).includes(x.id) ? 'Presente' : 'Inscrito'}</span>`
          : `<small>${(p.saved || []).length} na agenda · ${n} ${n === 1 ? 'presença' : 'presenças'}</small>`;
      };
      const perfilTxt = (p) =>
        p.profile
          ? `${p.nadic === 'bolsista' ? `<span class="pill ifrn">${GRUPO}</span> ` : p.nadic === 'ex' ? `<span class="pill vis">Ex-${GRUPO}</span> ` : ''}<small>${esc([...(p.langs || []), ...(p.areas || [])].slice(0, 3).join(' · '))}</small>`
          : '<small class="muted">Sem perfil</small>';
      return `<section class="card"><div class="toolbar">${seg('ptype', [
        ['todos', 'Todos'],
        ['ifrn', INST],
        ['vis', 'Visitantes'],
      ])}${seg('pstat', [
        ['todos', 'Todos'],
        ['cred', 'Credenciados'],
        ['pend', 'Pendentes'],
      ])}</div>
        <div class="filtros">${filtrosHTML()}</div>
        <div class="toolbar"><span class="count">${list.length} ${list.length === 1 ? 'pessoa' : 'pessoas'}${x ? ` · ${esc(x.short)}` : ''}${state.q ? ` para “${esc(state.q)}”` : ''}</span>
          ${state.fativ || state.fnadic || state.fcurso || state.flang ? `<button class="btn ghost sm" data-act="flimpar" type="button">${ic('x')}Limpar filtros</button>` : ''}
          <span class="acts-dir"><button class="btn soft sm" data-act="csv" data-v="participantes" type="button">${ic('download')}Planilha (CSV)</button><button class="btn soft sm" data-act="planilha" type="button">${ic('sheet')}Google Sheets</button></span></div>
        ${
          list.length
            ? `<div class="tbl-wrap"><table><thead><tr><th>Nome</th><th>Perfil</th><th>Matrícula ou código</th><th>${x ? 'Na atividade' : 'Atividades'}</th><th>Interesses</th><th>Credenciamento</th><th></th></tr></thead><tbody>
        ${list
          .slice(0, state.limit)
          .map((p) => {
            const c = credOf(p);
            return `<tr><td class="title"><b>${esc(p.name)}${p.here ? ' <span class="pill vis">neste aparelho</span>' : ''}</b><small>${esc(p.email)}</small></td>
          <td>${p.ifrn ? `<span class="pill ifrn">${INST}</span> ${esc(p.course)}` : `<span class="pill vis">Visitante</span> ${esc(p.kind || '')}${p.city ? ` · ${esc(p.city)}` : ''}`}</td><td class="num">${esc(p.code || p.id)}</td>
          <td>${ativTxt(p)}</td><td>${perfilTxt(p)}</td>
          <td>${c ? `<span class="pill ok">${ic('check')}às ${c}</span>` : '<span class="pill wait">Pendente</span>'}</td>
          <td class="r">${API ? `<button class="btn soft sm" data-act="presenca-individual" data-id="${esc(p.id)}">Registrar presença</button>` : ''}${c ? '' : `<button class="btn soft sm" data-act="cred" data-id="${esc(p.id)}" type="button">Credenciar</button>`}</td></tr>`;
          })
          .join('')}
        </tbody></table></div>${list.length > state.limit ? `<p class="empty"><button class="btn soft" data-act="more" type="button">Mostrar mais ${Math.min(40, list.length - state.limit)}</button></p>` : ''}`
            : `<p class="empty">Ninguém com esses filtros. Confira o nome, a matrícula ou o e-mail, ou limpe os filtros.</p>`
        }</section>`;
    },
    dados() {
      const d = API ? DADOS : dadosLocais();
      if (!d) {
        dadosCarregar();
        return '<p class="empty">Carregando os números do público…</p>';
      }
      const pc = (a, b) => (b ? Math.round((a / b) * 100) : 0);
      const nadic = Object.fromEntries(d.nadic);
      return `<div class="grid g-kpi">
          <section class="card kpi"><b>${d.pessoas}</b><span>pessoas no app</span><small>${d.ifrn} do ${INST} · ${d.visitantes} visitantes</small></section>
          <section class="card kpi"><b>${pc(d.perfis, d.pessoas)}%</b><span>preencheram o perfil</span><span class="bar"><i style="width:${pc(d.perfis, d.pessoas)}%"></i></span><small>${d.perfis} perfis · ${d.perfisPublicos} visíveis</small></section>
          ${GRUPO ? `<section class="card kpi"><b>${nadic.bolsista || 0}</b><span>bolsistas do ${GRUPO}</span><small>${nadic.ex || 0} ex-bolsistas · ${nadic.nao || 0} não são</small></section>` : ''}
          <section class="card kpi"><b>${d.publicacoes.posts}</b><span>publicações</span><small>${d.publicacoes.comentarios} comentários · ${d.publicacoes.mensagens} mensagens no chat</small></section>
        </div>
        <div class="grid g-2 mt">
          <section class="card"><h2>Linguagens que o público usa</h2>${barras(d.langs, 'pessoas')}</section>
          <section class="card"><h2>Interesses</h2>${barras(d.areas, 'pessoas')}</section>
          <section class="card"><h2>O que o público procura</h2>${barras(d.open, 'pessoas')}<p class="sub mt">Bom para convidar empresas (estágio) e professores (pesquisa) na próxima edição.</p></section>
          <section class="card"><h2>Cursos</h2>${barras(d.cursos, 'pessoas')}</section>
          <section class="card"><h2>Presença por atividade</h2>${barras(
            d.presencas.slice(0, 10).map(([a, n, fim]) => [atividade(a)?.short || a, n, fim]),
            'presentes',
            (v) => `${v[1]} presentes · ${v[2]} até o fim`,
          )}</section>
          <section class="card"><h2>Assuntos das publicações</h2>${d.publicacoes.assuntos.length ? barras(d.publicacoes.assuntos, 'publicações') : '<p class="sub">Ainda sem publicações com assunto.</p>'}</section>
        </div>
        <p class="sub mt">${API ? 'Contagens dos perfis preenchidos no app. Quem não preencheu não entra nas barras.' : 'Números simulados para a demonstração. Com o servidor, vêm dos perfis de verdade.'}</p>`;
    },
    avaliacoes() {
      const rows = API ? AVAL : avalLocais();
      if (!rows) {
        avalCarregar();
        return '<p class="empty">Carregando as avaliações…</p>';
      }
      const tipos = [...new Set(rows.map((r) => atividade(r.activity)?.type).filter(Boolean))];
      const lista = rows
        .filter((r) => !state.atipo || atividade(r.activity)?.type === state.atipo)
        .sort((a, b) =>
          state.aordem === 'pior' ? a.avg - b.avg || b.count - a.count : b.avg - a.avg || b.count - a.count,
        );
      const seg = (k, opts) =>
        `<div class="seg" role="group">${opts.map(([v, t]) => `<button type="button" data-act="${k}" data-v="${v}" aria-pressed="${state[k] === v}">${t}</button>`).join('')}</div>`;
      const estrelas = (m) =>
        `<span class="estrelas" style="--m:${(m / 5) * 100}%" role="img" aria-label="${m.toFixed(1)} de 5"></span>`;
      const total = rows.reduce((n, r) => n + r.count, 0);
      const media = total ? rows.reduce((n, r) => n + r.avg * r.count, 0) / total : 0;
      return `<div class="grid g-kpi">
          <section class="card kpi"><b>${total}</b><span>avaliações</span><small>em ${rows.length} atividades</small></section>
          <section class="card kpi"><b>${media.toFixed(1)}</b><span>média geral</span>${estrelas(media)}</section>
          <section class="card kpi"><b>${esc(lista[0] ? atividade(lista[0].activity)?.short || '' : '—')}</b><span>${state.aordem === 'pior' ? 'precisa de atenção' : 'mais bem avaliada'}</span></section>
        </div>
        <section class="card mt"><div class="toolbar">${seg('aordem', [
          ['melhor', 'Mais bem avaliadas'],
          ['pior', 'Menos avaliadas'],
        ])}${seg('atipo', [['', 'Todas'], ...tipos.map((t) => [t, t])])}<span class="count">Notas de quem leu o QR na entrada e na saída. Os comentários chegam sem o nome.</span></div>
        ${
          lista.length
            ? `<div class="aval-lista">${lista
                .map((r, i) => {
                  const x = atividade(r.activity) || { short: r.activity, type: '' };
                  const resp = r.left ? Math.round((r.count / r.left) * 100) : 0;
                  return `<details class="aval"><summary><span class="aval-pos">${i + 1}</span><span class="aval-tt"><b>${esc(x.short)}</b><small>${esc(x.type)}${x.speakerShort ? ` · ${esc(x.speakerShort)}` : ''}</small></span><span class="aval-nota"><b>${r.avg.toFixed(1)}</b>${estrelas(r.avg)}</span><span class="aval-n"><b>${r.count}</b><small>${resp ? `${resp}% de quem ficou até o fim` : 'avaliações'}</small></span>${ic('more')}</summary>
                    <div class="aval-corpo"><div class="aval-dist">${[5, 4, 3, 2, 1].map((n) => `<div><span>${n}★</span><span class="track"><i style="width:${r.count ? (r.dist[n - 1] / r.count) * 100 : 0}%"></i></span><b>${r.dist[n - 1]}</b></div>`).join('')}</div>
                    <div><h3>Comentários rápidos</h3>${r.quick.length ? `<div class="aval-tags">${r.quick.map(([t, n]) => `<span class="${RAPIDOS.indexOf(t) >= 6 ? 'ruim' : ''}">${esc(t)} <b>${n}</b></span>`).join('')}</div>` : '<p class="sub">Nenhum.</p>'}
                    <h3>Comentários</h3>${r.comments.length ? `<ul class="aval-com">${r.comments.map((c) => `<li><span class="estrelas sm" style="--m:${c.n * 20}%"></span>${esc(c.text)}</li>`).join('')}</ul>` : '<p class="sub">Ninguém deixou comentário aberto.</p>'}</div></div></details>`;
                })
                .join('')}</div>`
            : '<p class="empty">Ainda não há avaliações. Elas aparecem quando o público lê o QR da sala no fim da atividade.</p>'
        }</section>`;
    },
    campeonatos() {
      if (!D.tournaments.length && window.JOGOS?.chaves) {
        return window.JOGOS.jogos
          .filter((jogo) => window.JOGOS.chaves[jogo.id]?.length)
          .map((jogo) => {
            if (API)
              return `<details class="card" data-jogo="${esc(jogo.id)}"><summary><strong>${esc(jogo.nome)}</strong></summary><div class="chave-resultados">Carregando partidas…</div></details>`;
            const blocos = window.JOGOS.chaves[jogo.id].map(({ titulo, dia, turno, nota, partidas }) => {
              const linhas = partidas.map(([partida, horario, a, b]) => {
                const confronto = Array.isArray(a) ? a.map(esc).join('<br>') : esc(a) + ' × ' + esc(b);
                return `<tr><td>${esc(partida)}</td><td>${esc(horario)}</td><td>${confronto}</td></tr>`;
              });
              return `<h3>${esc(titulo)} · ${dia}/12, ${esc(turno)}</h3>${nota ? `<p>${esc(nota)}</p>` : ''}<table><thead><tr><th>Partida</th><th>Horário</th><th>Participantes</th></tr></thead><tbody>${linhas.join('')}</tbody></table>`;
            });
            return `<details class="card"><summary><strong>${esc(jogo.nome)}</strong></summary>${blocos.join('')}</details>`;
          })
          .join('');
      }
      if (!D.tournaments.length)
        return '<section class="card"><h2>Campeonatos</h2><p class="sub">Ainda sem chaves para os jogos desta edição. As competições estão na programação.</p></section>';
      return D.tournaments.map(tourCard).join('');
    },
    avisos() {
      const opts = D.sessions.filter((x) => x.day === D.now.day && !isPast(x) && x.seats);
      return `<div class="grid g-2"><section class="card"><h2>Enviar aviso</h2>
          <form class="compose" data-form="notice"><label class="fld">Título<input name="title" maxlength="70" required placeholder="Ex.: Palestra de encerramento às 17:00"></label>
          <label class="fld">Texto<textarea name="text" rows="3" maxlength="200" placeholder="Detalhes para quem está no evento"></textarea></label>
          <label class="fld">Para quem<select name="to"><option value="">Todos os participantes</option>${opts.map((x) => `<option value="${x.id}">Inscritos em ${esc(x.short)} (${x.taken})</option>`).join('')}</select></label>
          <div><button class="btn primary" type="submit">${ic('bell')}Enviar aviso</button></div></form></section>
        <section class="card"><h2>Enviados e programados</h2>${feed()}</section></div>`;
    },
  };
  /* ---------- campeonatos ----------
     Tudo num clique: clicar no jogador marca quem venceu (clicar de novo desfaz); os campos salvam ao sair.
     O estado fica em ORG.torneios e o app aberto neste navegador atualiza na hora. */
  const T = window.TOUR;
  const tourOf = (id) => D.tournaments.find((t) => t.id === id);
  function tourSet(id, fn) {
    const st = T.state(tourOf(id), ORG);
    fn(st);
    /* resultado que ficou sem os dois jogadores deixa de valer */
    const R = T.rounds(st);
    [...R.q, ...R.s, R.f].forEach((m) => {
      if (m.w === null) delete st.res[m.k];
    });
    ORG.torneios = {
      ...(ORG.torneios || {}),
      [id]: { ...((ORG.torneios || {})[id] || {}), open: st.open, players: st.players, res: st.res },
    }; // mantém as regras editadas no celular
    save();
    render();
  }
  const ini = (name) =>
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || '?';
  function tourCard(t) {
    const st = T.state(t, ORG);
    const R = T.rounds(st);
    const [k, label] = T.status(st);
    const side = (m, i) => {
      const p = i ? m.b : m.a;
      const ready = m.a && m.b;
      return p
        ? `<button type="button" class="tm-p ${m.w === i ? 'win' : m.w === null ? '' : 'lose'}" ${ready ? `data-act="twin" data-id="${t.id}" data-k="${m.k}" data-v="${i}"` : 'disabled'} title="${ready ? (m.w === i ? 'Clique para desfazer' : 'Clique para marcar como vencedor') : 'Falta o adversário'}"><i>${esc(p[2])}</i><b>${esc(p[0])}</b>${m.w === i ? ic('check') : ''}</button>`
        : `<span class="tm-p none">${m.k[0] === 'q' ? 'Vaga aberta' : 'A definir'}</span>`;
    };
    const match = (m, title) =>
      `<div class="tm ${m.w !== null ? 'done' : ''}"><small>${title}</small>${side(m, 0)}${side(m, 1)}</div>`;
    const row = (p, i) => `<tr><td class="num">${i + 1}</td>
      <td><input data-tp="${t.id}:${i}:0" value="${esc(p ? p[0] : '')}" placeholder="Apelido" maxlength="14" aria-label="Apelido da vaga ${i + 1}"></td>
      <td><input data-tp="${t.id}:${i}:1" value="${esc(p ? p[1] : '')}" placeholder="Nome completo" maxlength="40" aria-label="Nome da vaga ${i + 1}"></td>
      <td><input data-tp="${t.id}:${i}:3" value="${esc(p ? p[3] || '' : '')}" placeholder="${esc(t.pickLabel)}" maxlength="20" list="picks-${t.id}" aria-label="${esc(t.pickLabel)} da vaga ${i + 1}"></td>
      <td>${p ? `${p[4] ? '<span class="pill vis">pelo app</span>' : ''}<button type="button" class="btn ghost" data-act="tdel" data-id="${t.id}" data-v="${i}" title="Tirar da chave">Tirar</button>` : '<span class="pill wait">vaga</span>'}</td></tr>`;
    return `<section class="card tour-adm">
      <h2>${esc(t.name)} <span class="pill ${k === 'live' ? 'live' : k === 'open' ? 'ok' : 'wait'}">${label}</span>
        <small>${dayOf(t.day).week} ${t.day} · ${t.time} · ${esc(t.place)}</small></h2>
      <div class="toolbar">
        <button type="button" class="btn ${st.open ? 'primary' : 'soft'}" data-act="topen" data-id="${t.id}" aria-pressed="${st.open}">${st.open ? 'Inscrições abertas' : 'Inscrições fechadas'}</button>
        <button type="button" class="btn soft" data-act="tshuffle" data-id="${t.id}" ${R.played ? 'disabled title="Zere os resultados para sortear de novo"' : ''}>Sortear confrontos</button>
        <button type="button" class="btn soft" data-act="tclear" data-id="${t.id}" ${R.played ? '' : 'disabled'}>Zerar resultados</button>
        ${R.champ ? `<button type="button" class="btn primary" data-act="tannounce" data-id="${t.id}">${ic('bell')}Avisar o campeão</button>` : ''}
        <button type="button" class="btn ghost" data-act="treset" data-id="${t.id}">Restaurar o exemplo</button>
      </div>
      <div class="tour-grid">
        <div><h3>Jogadores <small>${8 - st.free} de 8 · digite e saia do campo para salvar</small></h3>
          <div class="tbl-wrap"><table class="tplayers"><thead><tr><th></th><th>Apelido</th><th>Nome</th><th>${esc(t.pickLabel)}</th><th></th></tr></thead><tbody>${st.players.map(row).join('')}</tbody></table></div>
          <datalist id="picks-${t.id}">${t.picks.map((x) => `<option value="${esc(x)}">`).join('')}</datalist></div>
        <div><h3>Chave <small>clique em quem venceu</small></h3>
          <div class="tm-cols"><div>${R.q.map((m, i) => match(m, `Quartas ${i + 1} · ${t.times[i]}`)).join('')}</div>
            <div class="mid">${R.s.map((m, i) => match(m, `Semifinal ${i + 1}`)).join('')}</div>
            <div class="mid">${match(R.f, 'Final')}${R.champ ? `<p class="tm-champ">${ic('trophy')}<b>${esc(R.champ[0])}</b> é o campeão</p>` : ''}</div></div></div>
      </div></section>`;
  }

  function nowTable(now) {
    if (!now.length) return '<p class="empty">Nenhuma atividade com vagas acontecendo agora.</p>';
    return `<div class="tbl-wrap"><table><thead><tr><th>Atividade</th><th>Local</th><th>Em sala</th><th></th></tr></thead><tbody>${now
      .map((x) => {
        const n = present(x);
        const pc = Math.round((n / x.seats) * 100);
        return `<tr><td class="title"><b>${esc(x.short)}</b><small>${x.time} às ${x.end}</small></td><td>${esc(where(x))}</td><td><div class="meter ${pc >= 90 ? 'full' : ''}"><span class="track"><i style="width:${pc}%"></i></span><b>${n}/${x.seats}</b></div></td><td class="r"><button class="btn ghost sm" data-act="move" data-id="${x.id}" type="button">Trocar sala</button></td></tr>`;
      })
      .join('')}</tbody></table></div>`;
  }
  function feed(limit) {
    /* com servidor, só os avisos enviados (os de D.notices são do exemplo de 2025) */
    const list = [...ORG.notices.map((n) => ({ ...n, org: true })), ...(API ? [] : D.notices)].slice(0, limit || 99);
    if (!list.length) return '<p class="empty">Nenhum aviso enviado ainda.</p>';
    return `<ul class="feed">${list.map((n) => `<li class="${n.org ? 'org' : ''}"><time>${n.time}</time><span><b>${esc(n.title)}</b><small>${esc(n.text)}${n.to ? ` · para ${esc(n.to)}` : ''}</small></span></li>`).join('')}</ul>`;
  }

  /* ---------- ações ---------- */
  const toast = (m) => {
    const t = $('#toast');
    t.textContent = m;
    t.classList.add('on');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove('on'), 2400);
  };
  const stamp = () => D.now.time;
  const API = window.ETAL_API; // null: painel de demonstração, tudo neste navegador
  function sendNotice(title, text, to, activity) {
    if (API) {
      API.post('/api/org/avisos', {
        titulo: title,
        texto: text || `Aviso da organização do ${EVT}.`,
        atividade: activity || null,
      })
        .then(() => toast('Aviso enviado para todos'))
        .catch((x) => toast(x.message));
      return;
    }
    ORG.notices.unshift({
      id: `n${Date.now()}`,
      time: stamp(),
      title,
      text: text || `Aviso da organização do ${EVT}.`,
      to: to || '',
    });
    save();
    render();
    toast('Aviso enviado');
  }
  /* ---------- nomes e números das salas: zoom e janela de edição ---------- */
  const salasBase = () => (P.viewBox || '0 0 900 430').split(/[\s,]+/).map(Number);
  const salasVB = () => (state.slVB && state.slVB[state.floor]) || salasBase();
  /* a janela visível tem sempre a proporção da caixa na tela: assim 1 px do dedo é 1 px da planta */
  function salasJanela(svg) {
    const r = svg.getBoundingClientRect();
    let [x, y, w, h] = salasVB();
    const prop = r.height / r.width;
    const u = Math.max(w / r.width, h / r.height);
    [x, y, w, h] = [x + (w - u * r.width) / 2, y + (h - u * r.height) / 2, u * r.width, u * r.height];
    return { r, prop, vb: [x, y, w, h] };
  }
  function salasPor(svg, [x, y, w, h]) {
    const [bx, by, bw, bh] = salasBase();
    /* maior que a planta: centraliza; menor: não deixa sair dela */
    const dentro = (v, tam, ini, total) =>
      tam >= total ? ini + (total - tam) / 2 : Math.min(Math.max(v, ini), ini + total - tam);
    const vb = [dentro(x, w, bx, bw), dentro(y, h, by, bh), w, h];
    state.slVB = { ...(state.slVB || {}), [state.floor]: vb };
    svg.setAttribute('viewBox', vb.join(' '));
  }
  /* aproxima `fator` vezes em torno do ponto (de) da tela e leva esse ponto para (para) */
  function salasGesto(fator, de, para = de) {
    const svg = $('.sl-planta svg');
    if (!svg) return;
    const { r, prop, vb } = salasJanela(svg);
    const [, , bw, bh] = salasBase();
    const maximo = Math.max(bw, bh / prop);
    const w = Math.min(maximo, Math.max(bw / 9, vb[2] / fator));
    const px = vb[0] + ((de.x - r.left) / r.width) * vb[2];
    const py = vb[1] + ((de.y - r.top) / r.height) * vb[3];
    salasPor(svg, [px - ((para.x - r.left) / r.width) * w, py - ((para.y - r.top) / r.height) * w * prop, w, w * prop]);
  }
  function salasZoom(fator) {
    const svg = $('.sl-planta svg');
    if (!svg) return;
    if (!fator) {
      delete state.slVB?.[state.floor];
      svg.setAttribute('viewBox', salasBase().join(' '));
      return;
    }
    const r = svg.getBoundingClientRect();
    salasGesto(fator, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
  }
  /* um dedo (ou o mouse) arrasta, dois dedos aproximam; um arrasto não conta como clique na sala */
  const toques = new Map();
  let arrastou = false;
  let percurso = 0;
  const meio = () => {
    const ps = [...toques.values()].slice(0, 2);
    const x = ps.reduce((s, q) => s + q.x, 0) / ps.length;
    const y = ps.reduce((s, q) => s + q.y, 0) / ps.length;
    return { x, y, d: ps.length > 1 ? Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y) : 0 };
  };
  document.addEventListener(
    'wheel',
    (e) => {
      if (!e.target.closest('.sl-planta')) return;
      e.preventDefault();
      salasGesto(e.deltaY > 0 ? 1 / 1.18 : 1.18, { x: e.clientX, y: e.clientY });
    },
    { passive: false },
  );
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.sl-planta')) return;
    if (e.isPrimary) {
      toques.clear();
      arrastou = false;
      percurso = 0;
    }
    toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (toques.size > 1) arrastou = true;
  });
  document.addEventListener('pointermove', (e) => {
    if (!toques.has(e.pointerId)) return;
    const antes = meio();
    const p0 = toques.get(e.pointerId);
    percurso += Math.hypot(e.clientX - p0.x, e.clientY - p0.y);
    toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
    /* o dedo treme no toque: só vira arrasto depois de alguns pixels */
    if (!arrastou && percurso < 8) return;
    arrastou = true;
    const agora = meio();
    salasGesto(antes.d && agora.d ? agora.d / antes.d : 1, antes, agora);
  });
  const soltar = (e) => toques.delete(e.pointerId);
  document.addEventListener('pointerup', soltar);
  document.addEventListener('pointercancel', soltar);
  /* Safari do iPhone: sem isto a pinça aproxima a página inteira em vez da planta */
  ['touchmove', 'gesturestart', 'gesturechange'].forEach((tipo) =>
    document.addEventListener(
      tipo,
      (e) => {
        if (e.target.closest?.('.sl-planta')) e.preventDefault();
      },
      { passive: false },
    ),
  );
  document.addEventListener(
    'click',
    (e) => {
      if (arrastou && e.target.closest('.sl-planta')) {
        arrastou = false;
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true,
  );
  function salaDialog(k) {
    const [fl, id] = k.split(':');
    const z = P.floors[+fl].zones.find((q) => q.id === id);
    if (!z) return;
    const dlg = $('#dlg');
    dlg.className = 'sl-dlg';
    const padrao = nomePadrao(z);
    dlg.innerHTML = `<form method="dialog" data-form="sala" data-k="${k}"><h2>${esc(roomName(z))}</h2><p>${esc(floorLabel(+fl))}</p>
      <label class="fld">Nome da sala<input name="nome" maxlength="60" autocomplete="off" value="${esc(z.orgName ? z.name : '')}" placeholder="${esc(padrao)}"><small>Vazio: fica “${esc(padrao)}”.</small></label>
      ${z.numeravel ? `<label class="fld mt">Número na porta<input name="numero" maxlength="12" autocomplete="off" inputmode="text" value="${esc(z.roomNumber || '')}" placeholder="Ex.: 104"><small>${z.num0 ? `Na planta: ${esc(z.num0)}.` : 'A planta ainda não tem o número.'}</small></label>` : ''}
      <div class="acts"><button class="btn soft" value="cancel" type="button" data-act="close">Cancelar</button><button class="btn primary" type="submit">${ic('check')}Salvar</button></div></form>`;
    dlg.showModal();
    const campo = $('[name=nome]', dlg);
    campo.focus();
    campo.select();
  }
  function moveDialog(id) {
    const x = D.sessions.find((s) => s.id === id);
    const dlg = $('#dlg');
    dlg.className = '';
    const busy = new Set(
      D.sessions
        .filter(
          (s) =>
            s.id !== id &&
            s.day === x.day &&
            s.floor !== undefined &&
            toMin(s.time) < toMin(x.end) &&
            toMin(x.time) < toMin(s.end),
        )
        .map((s) => `${s.floor}|${s.zone}`),
    );
    dlg.innerHTML = `<form method="dialog" data-form="move" data-id="${id}"><h2>Trocar sala</h2><p>${esc(x.title)} · hoje em ${esc(where(x))}, das ${x.time} às ${x.end}.</p>
      <label class="fld">Nova sala<select name="room">${roomsAll()
        .map((r) => {
          const k = `${r.floor}|${r.zone}`;
          return `<option value="${k}" ${busy.has(k) || (r.zone === x.zone && r.floor === x.floor) ? 'disabled' : ''}>${r.name} · ${floorLabel(r.floor)}${busy.has(k) ? ' (ocupada no horário)' : ''}</option>`;
        })
        .join('')}</select></label>
      <label class="fld mt"><span><input type="checkbox" name="warn" checked> Avisar os ${x.taken || ''} inscritos pelo app</span></label>
      <div class="acts"><button class="btn soft" value="cancel" type="button" data-act="close">Cancelar</button><button class="btn primary" type="submit">${ic('route')}Trocar sala</button></div></form>`;
    dlg.showModal();
  }
  /* Cadastro e edição de atividade, com a lista de materiais. Com servidor vai para /api/org/atividades; sem ele, para
     etal-org.atividades, que o app também lê. */
  const TIPOS_ATIV = ['Palestra', 'Minicurso', 'Oficina', 'Mesa-redonda', 'Apresentação', 'Abertura', 'Encerramento'];
  /* Materiais: link (GitHub, YouTube, site) ou arquivo anexado (PDF, imagem, ZIP, slides). Anexos já enviados ficam como estão. */
  const MAT_TIPOS = { pdf: 'PDF', imagem: 'Imagem', zip: 'ZIP', slides: 'Slides', texto: 'Texto', link: 'Link' };
  const ACEITA = '.pdf,.png,.jpg,.jpeg,.webp,.zip,.ppt,.pptx,.txt';
  const matRow = (m = {}) => {
    const anexo =
      m.file ||
      (m.url && (m.url.startsWith('data:') || m.url.startsWith('/api/arquivos/') || m.url.startsWith('assets/')));
    if (anexo)
      return `<div class="mat-row anexo" data-file="${esc(m.file || '')}" data-url="${esc(m.url || '')}" data-kind="${esc(m.kind || 'pdf')}" data-mime="${esc(m.mime || '')}" data-meta="${esc(m.meta || '')}">
      <span class="mat-ic k-${esc(m.kind || 'pdf')}">${ic('file')}</span><input name="mname" maxlength="120" value="${esc(m.name || '')}" aria-label="Nome do material"><small>${esc(m.meta || MAT_TIPOS[m.kind] || 'Arquivo')}</small>
      <button type="button" class="btn ghost sm icon-only" data-act="matdel" aria-label="Remover material">${ic('x')}</button></div>`;
    if (m.novo)
      return `<div class="mat-row novo"><span class="mat-ic k-pdf">${ic('file')}</span><input name="mname" placeholder="Nome (ex.: Slides da aula)" maxlength="120"><label class="mat-pick">${ic('plus')}<span>Escolher arquivo</span><input type="file" name="mfile" accept="${ACEITA}" hidden></label>
      <button type="button" class="btn ghost sm icon-only" data-act="matdel" aria-label="Remover material">${ic('x')}</button></div>`;
    return `<div class="mat-row link"><span class="mat-ic k-link">${ic('link')}</span><input name="mname" placeholder="Nome (ex.: Repositório no GitHub)" maxlength="120" value="${esc(m.name || '')}"><input name="murl" type="url" placeholder="https://github.com/…" maxlength="500" value="${esc(m.url || '')}">
      <button type="button" class="btn ghost sm icon-only" data-act="matdel" aria-label="Remover material">${ic('x')}</button></div>`;
  };
  const tipoDoArquivo = (f) =>
    /pdf/.test(f.type)
      ? 'pdf'
      : /^image\//.test(f.type)
        ? 'imagem'
        : /zip/.test(f.type)
          ? 'zip'
          : /presentation|powerpoint/.test(f.type)
            ? 'slides'
            : 'texto';
  const tamanho = (n) =>
    n >= 1048576 ? `${(n / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
  const lerDataURL = (f) =>
    new Promise((ok, no) => {
      const r = new FileReader();
      r.onload = () => ok(r.result);
      r.onerror = no;
      r.readAsDataURL(f);
    });
  function activityDialog(id, salaPre) {
    const x = id ? D.sessions.find((s) => s.id === id) : null;
    const dlg = $('#dlg');
    dlg.className = 'wide';
    const v = (k, d = '') => esc(x?.[k] ?? d);
    const req = Array.isArray(x?.prerequisites) ? x.prerequisites.join('\n') : x?.requirements || '';
    const salaSel = x && x.floor !== undefined ? `${x.floor}|${x.zone}` : salaPre || '';
    dlg.innerHTML = `<form method="dialog" data-form="ativ" ${id ? `data-id="${esc(id)}"` : ''}><h2>${id ? 'Editar atividade' : 'Nova atividade'}</h2>
      <label class="fld">Título<input name="titulo" required minlength="2" maxlength="300" value="${v('title')}"></label>
      <div class="row mt"><label class="fld">Tipo<select name="tipo">${[...new Set([...(x ? [x.type] : []), ...TIPOS_ATIV])].map((t) => `<option ${x?.type === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
        <label class="fld">Nome curto<input name="curto" maxlength="120" placeholder="Opcional" value="${v('short')}"></label></div>
      <div class="row mt"><label class="fld">Dia<select name="dia">${D.days.map((d) => `<option value="${d.day}" ${(x ? x.day : state.day) === d.day ? 'selected' : ''}>${d.week} ${d.day}</option>`).join('')}</select></label>
        <label class="fld">Início<input name="inicio" type="time" required value="${v('time', '14:00')}"></label><label class="fld">Fim<input name="fim" type="time" required value="${v('end', '15:00')}"></label></div>
      <div class="row mt"><label class="fld">Sala<select name="sala"><option value="">Outro local</option>${placesAll()
        .map(
          (r) =>
            `<option value="${r.floor}|${r.zone}" ${salaSel === `${r.floor}|${r.zone}` ? 'selected' : ''}>${esc(r.name)} · ${floorLabel(r.floor)}</option>`,
        )
        .join('')}</select></label>
        <label class="fld">Outro local<input name="local" maxlength="120" placeholder="Ex.: Pátio coberto" value="${x && x.floor === undefined ? v('room') : ''}"></label></div>
      <div class="row mt"><label class="fld">Quem conduz<input name="palestrante" maxlength="200" value="${v('speaker')}"></label><label class="fld">Vagas<input name="vagas" type="number" min="1" max="5000" placeholder="Sem limite" value="${x?.seats || ''}"></label></div>
      <label class="fld mt">Sobre<textarea name="descricao" rows="3" maxlength="4000">${v('description')}</textarea></label>
      <label class="fld mt">O que levar<textarea name="requisitos" rows="2" maxlength="1000">${esc(req)}</textarea></label>
      <div class="mats-ed mt"><div class="mats-h"><b>${ic('file')}Materiais</b><span class="mats-bts"><button type="button" class="btn soft sm" data-act="matfile">${ic('file')}Anexar arquivo</button><button type="button" class="btn soft sm" data-act="matadd">${ic('link')}Adicionar link</button></span></div>
        <div class="mats-list">${(x?.materials || []).map(matRow).join('') || '<p class="mats-vazio">Nenhum material ainda.</p>'}</div></div>
      <div class="acts"><button class="btn soft" type="button" data-act="close">Cancelar</button><button class="btn primary" type="submit">${ic('check')}${id ? 'Salvar' : 'Cadastrar'}</button></div></form>`;
    dlg.showModal();
  }
  function activityForm(f) {
    const d = new FormData(f);
    const t = (k) => String(d.get(k) || '').trim();
    const [fl, zone] = t('sala') ? t('sala').split('|') : [];
    const r = zone ? placesAll().find((q) => q.zone === zone && q.floor === +fl) : null;
    const mats = [...f.querySelectorAll('.mat-row:not(.novo)')]
      .map((row) => {
        const nome = row.querySelector('[name=mname]').value.trim();
        if (row.classList.contains('anexo'))
          return {
            tipo: row.dataset.kind,
            nome: nome || 'Material',
            arquivo: row.dataset.file || null,
            url: row.dataset.file ? null : row.dataset.url,
            mime: row.dataset.mime || null,
            detalhe: row.dataset.meta || null,
          };
        const url = row.querySelector('[name=murl]').value.trim();
        return url ? { tipo: 'link', nome: nome || url.replace(/^https?:\/\//, '').slice(0, 60), url } : null;
      })
      .filter(Boolean);
    const novos = [...f.querySelectorAll('.mat-row.novo')]
      .map((row) => ({
        arquivo: row.querySelector('[name=mfile]').files[0],
        nome: row.querySelector('[name=mname]').value.trim(),
      }))
      .filter((x) => x.arquivo);
    const dia = +t('dia');
    const base = (D.sessions.find((s) => s.date) || {}).date || '2025-11-26';
    return {
      titulo: t('titulo'),
      curto: t('curto') || null,
      tipo: t('tipo'),
      data: `${base.slice(0, 8)}${String(dia).padStart(2, '0')}`,
      dia,
      inicio: t('inicio'),
      fim: t('fim'),
      sala: r ? r.name : t('local') || null,
      andar: r ? r.floor : null,
      zona: r ? r.zone : null,
      palestrante: t('palestrante') || null,
      descricao: t('descricao') || null,
      requisitos: t('requisitos') || null,
      vagas: t('vagas') ? +t('vagas') : null,
      materiais: mats,
      novos,
    };
  }
  /* sem servidor: monta a atividade no formato do app */
  function activityLocal(b, id) {
    const old = id ? D.sessions.find((s) => s.id === id) : null;
    const slug =
      b.titulo
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48) || 'atividade';
    let nid = id || slug;
    for (let k = 2; !id && D.sessions.some((s) => s.id === nid); k++) nid = `${slug}-${k}`;
    const ws = (b.palestrante || '').split(/\s+/).filter(Boolean);
    const a = {
      id: nid,
      type: b.tipo,
      title: b.titulo,
      short: b.curto || b.titulo.slice(0, 120),
      day: b.dia,
      date: b.data,
      time: b.inicio,
      end: b.fim,
      room: b.sala || 'A definir',
      speaker: b.palestrante || undefined,
      speakerShort: ws.length ? (ws.length > 1 ? `${ws[0]} ${ws[ws.length - 1]}` : ws[0]) : undefined,
      initials: ws.length ? (ws[0][0] + (ws.length > 1 ? ws[ws.length - 1][0] : '')).toUpperCase() : undefined,
      description: b.descricao || '',
      requirements: b.requisitos || '',
      seats: b.vagas || undefined,
      floor: b.andar ?? undefined,
      zone: b.zona || undefined,
      materials: b.materiais.map((m) => ({
        kind: m.tipo,
        name: m.nome,
        url: m.url,
        meta: m.detalhe || MAT_TIPOS[m.tipo],
      })),
      learn: old?.learn || [],
      taken: old?.taken || 0,
    };
    if (old) {
      delete old.floor;
      delete old.zone;
      delete old.prerequisites;
    }
    return a;
  }
  function csv(kind) {
    const rows =
      kind === 'programacao'
        ? [
            /* as mesmas colunas que o Importar planilha lê: exportar, editar e importar de volta */
            [
              'id',
              'data',
              'inicio',
              'fim',
              'titulo',
              'tipo',
              'local',
              'palestrante',
              'vagas',
              'descricao',
              'inscritos',
            ],
            ...[...D.sessions]
              .sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.time.localeCompare(b.time))
              .map((x) => [
                x.id,
                x.date ? x.date.split('-').reverse().join('/') : x.day,
                x.time,
                x.end,
                x.title,
                x.type,
                x.room || '',
                x.speaker || '',
                x.seats || '',
                x.description || '',
                x.taken || '',
              ]),
          ]
        : [
            [
              'nome',
              'perfil',
              'curso_ou_cidade',
              'matricula_ou_codigo',
              'email',
              'credenciado_as',
              'nadic',
              'linguagens',
              'interesses',
              'inscricoes',
              'presencas',
              'ate_o_fim',
              'avaliou',
            ],
            ...filtrados().map((p) => [
              p.name,
              p.ifrn ? INST : 'Visitante',
              p.ifrn ? p.course : p.city,
              p.code || p.id,
              p.email,
              credOf(p) || '',
              p.nadic || '',
              (p.langs || []).join(', '),
              (p.areas || []).join(', '),
              p.saved.map((a) => atividade(a)?.short || a).join(', '),
              p.present.map((a) => atividade(a)?.short || a).join(', '),
              (p.left || []).map((a) => atividade(a)?.short || a).join(', '),
              (p.rated || []).map((a) => atividade(a)?.short || a).join(', '),
            ]),
          ];
    const text = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv' }));
    a.download = `etal-${kind}${kind === 'participantes' && state.fativ ? `-${state.fativ}` : ''}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Arquivo CSV baixado');
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const a = el.dataset.act;
    if (a === 'suap-rodar' || a === 'suap-auto' || a === 'suap-apagar') {
      el.disabled = true;
      const feito =
        a === 'suap-rodar'
          ? API.post('/api/org/suap/sincronizar', { teste: !!el.dataset.teste }).then((r) => {
              suapUltimo = r;
              toast(r.ok ? (r.teste ? 'Simulação pronta' : 'Envio ao SUAP concluído') : r.erro || 'A rodada falhou');
            })
          : a === 'suap-auto'
            ? API.put('/api/org/suap/auto', { ligado: !suapS.auto })
            : API.del('/api/org/suap/sessao');
      feito.catch((x) => toast(x.message)).finally(() => suapCarregar());
      return;
    }
    if (a === 'cfg-padrao') {
      el.disabled = true;
      cfgSalvar({}).catch((x) => toast(x.message));
      return;
    }
    if (a === 'cfg-sem-logo') {
      cfgSet('app.icone', cfgS.arquivo.app.icone || '');
      render();
      return;
    }
    if (a === 'sala-editar') {
      salaDialog(el.dataset.k);
      return;
    }
    if (a === 'equipe-tirar') {
      el.disabled = true;
      window.ETAL_API.del(`/api/org/equipe/${encodeURIComponent(el.dataset.id)}`)
        .then((v) => {
          equipeV = v;
          equipeResultado = '';
          toast(`Acesso retirado: ${el.dataset.id}`);
          render();
        })
        .catch((x) => {
          el.disabled = false;
          toast(x.message);
        });
      return;
    }
    if (a === 'sl-zoom') {
      salasZoom(el.dataset.v === 'in' ? 1.5 : el.dataset.v === 'out' ? 1 / 1.5 : 0);
      return;
    }
    if (a === 'social-mod-filter') {
      socialModFilter = el.dataset.filter;
      render();
      return;
    }
    if (a === 'social-mod') {
      const note = el.closest('[data-mod-target]')?.querySelector('[data-mod-note]')?.value || '';
      if (API) {
        API.post('/api/publicacoes/moderar', { alvo: el.dataset.target, acao: el.dataset.action, nota: note })
          .then(() => {
            toast('Revisão salva');
            return socialCarregar();
          })
          .catch((x) => toast(x.message));
        return;
      }
      try {
        window.COMMUNITY.write((v) =>
          window.COMMUNITY.moderate(v, el.dataset.target, el.dataset.action, 'Organização · painel local', note),
        );
        render();
        toast('Revisão salva neste navegador');
      } catch (error) {
        toast(error.message);
      }
      return;
    }
    if (a === 'mais') {
      maisSheet();
      return;
    }
    if (a === 'tema') {
      trocarTema();
      return;
    }
    if (a === 'compose') {
      location.hash = '#avisos';
      setTimeout(() => $('[name=title]')?.focus(), 60);
    }
    if (a === 'floor') {
      state.floor = +el.dataset.v;
      state.room = null;
      render();
    }
    if (a === 'roomreset') {
      if (API) {
        API.put('/api/org/salas', { [el.dataset.k]: '' }).catch((x) => toast(x.message));
        return;
      }
      delete ORG.rooms[el.dataset.k];
      save();
      applyRooms();
      render();
      toast('Número restaurado');
    }
    if (a === 'room') {
      state.room = el.dataset.zone;
      render();
    }
    if (a === 'day') {
      state.day = +el.dataset.v;
      render();
    }
    if (a === 'aordem' || a === 'atipo') {
      state[a] = el.dataset.v;
      render();
    }
    if (a === 'flimpar') {
      Object.assign(state, { fativ: '', fsit: 'inscritos', fnadic: '', fcurso: '', flang: '', limit: 40 });
      render();
    }
    if (a === 'planilha') planilhaDialog();
    if (a === 'importar') importarDialog();
    if (a === 'planilhanovo') planilhaDialog(true);
    if (a === 'copiar') {
      const inp = el.closest('form').querySelector('[data-copiar]');
      navigator.clipboard?.writeText(inp.value).then(
        () => toast('Fórmula copiada'),
        () => {
          inp.select();
          toast('Selecione e copie a fórmula');
        },
      );
    }
    if (a === 'ptype' || a === 'pstat') {
      state[a] = el.dataset.v;
      state.limit = 40;
      render();
    }
    if (a === 'more') {
      state.limit += 40;
      render();
    }
    if (a === 'move') moveDialog(el.dataset.id);
    if (a === 'ativ') activityDialog(el.dataset.id, el.dataset.sala);
    if (a === 'matadd' || a === 'matfile') {
      const l = el.closest('form').querySelector('.mats-list');
      l.querySelector('.mats-vazio')?.remove();
      l.insertAdjacentHTML('beforeend', matRow(a === 'matfile' ? { novo: true } : {}));
      const row = l.lastElementChild;
      if (a === 'matfile') row.querySelector('[name=mfile]').click();
      else row.querySelector('[name=murl]').focus();
    }
    if (a === 'matdel') el.closest('.mat-row').remove();
    if (a === 'close') $('#dlg').close();
    if (a === 'csv') csv(el.dataset.v);
    /* campeonatos */
    const tid = el.dataset.id;
    if (a === 'twin')
      tourSet(tid, (st) => {
        const k = el.dataset.k,
          v = +el.dataset.v;
        if (st.res[k] === v) delete st.res[k];
        else st.res[k] = v;
        if (k[0] === 'q') {
          delete st.res[`s${Math.floor(+k[1] / 2)}`];
          delete st.res.f;
        }
        if (k[0] === 's') delete st.res.f;
      });
    if (a === 'topen') {
      tourSet(tid, (st) => {
        st.open = !st.open;
      });
      toast(T.state(tourOf(tid), ORG).open ? 'Inscrições abertas' : 'Inscrições fechadas');
    }
    if (a === 'tdel')
      tourSet(tid, (st) => {
        st.players[+el.dataset.v] = null;
      });
    if (a === 'tclear') {
      tourSet(tid, (st) => {
        st.res = {};
      });
      toast('Resultados zerados');
    }
    if (a === 'tshuffle') {
      tourSet(tid, (st) => {
        const ps = st.players.filter(Boolean);
        for (let i = ps.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [ps[i], ps[j]] = [ps[j], ps[i]];
        }
        st.players = [...ps, ...Array(8 - ps.length).fill(null)];
      });
      toast('Confrontos sorteados');
    }
    if (a === 'treset') {
      delete (ORG.torneios || {})[tid];
      save();
      render();
      toast('Exemplo restaurado');
    }
    if (a === 'tannounce') {
      const t = tourOf(tid);
      const c = T.rounds(T.state(t, ORG)).champ;
      sendNotice(
        `${c[0]} venceu o campeonato de ${t.name}`,
        `Parabéns, ${c[1]}! Obrigado a quem jogou e a quem veio torcer.`,
        '',
      );
    }
    if (a === 'presenca-individual' && REAIS) {
      const p = REAIS.find((q) => q.id === el.dataset.id);
      const dlg = $('#dlg');
      dlg.className = '';
      const opts = D.sessions
        .filter((s) => s.type?.toLowerCase() !== 'credenciamento')
        .map(
          (s) =>
            `<option value="${esc(s.id)}" ${s.id === state.fativ ? 'selected' : ''}>${esc(s.date || s.day)} · ${esc(s.time)} · ${esc(s.title)}</option>`,
        );
      dlg.innerHTML = `<form data-form="presenca-individual" data-id="${esc(p.id)}"><h2>Registrar presença</h2><p>${esc(p.name)} · ${esc(p.code)}</p><label class="fld">Atividade<select name="atividade" required><option value="">Escolha a atividade</option>${opts.join('')}</select></label><div class="acts"><button type="button" class="btn soft" data-act="close">Cancelar</button><button class="btn primary" type="submit">Confirmar presença</button></div></form>`;
      dlg.showModal();
      return;
    }
    if (a === 'cred' && REAIS) {
      API.post(`/api/org/credenciar/${encodeURIComponent(el.dataset.id)}`)
        .then((r) => {
          const p = REAIS.find((q) => q.id === el.dataset.id);
          if (p) p.cred = r.credentialedAt ? r.credentialedAt.slice(11, 16) : stamp();
          render();
          toast(`Credenciamento de ${r.name.split(' ')[0]} confirmado`);
        })
        .catch((x) => toast(x.message));
      return;
    }
    if (a === 'cred') {
      const p = PEOPLE.find((q) => q.id === el.dataset.id);
      ORG.creds[p.id] = stamp();
      save();
      render();
      toast(`Credenciamento de ${p.name.split(' ')[0]} confirmado às ${stamp()}`);
    }
  });
  document.addEventListener('change', (e) => {
    const k = e.target.dataset?.filtro;
    if (!k) return;
    state[k] = e.target.value;
    state.limit = 40;
    render();
  });
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.occ')) {
      e.preventDefault();
      e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  });
  /* Configurações do evento: os campos mudam o rascunho; a prévia acompanha sem redesenhar a tela inteira. */
  const cfgAtualizarPrevia = () => {
    const box = document.querySelector('.cfg-previa');
    if (box) box.outerHTML = cfgPrevia();
    const mudou = Object.keys(cfgDiferenca(cfgRasc, cfgS.arquivo)).length > 0 || Object.keys(cfgS.ajustes).length > 0;
    document.querySelectorAll('.cfg-acoes .btn').forEach((b) => (b.disabled = !mudou));
  };
  document.addEventListener('input', (e) => {
    const f = e.target.closest('form[data-form="configuracoes"]');
    if (!f || !e.target.name) return;
    cfgSet(e.target.name, e.target.value);
    if (e.target.type === 'color') e.target.nextElementSibling.textContent = e.target.value;
    cfgAtualizarPrevia();
  });
  document.addEventListener('change', (e) => {
    const cam = e.target.dataset?.cfg;
    if (cam) {
      cfgSet(cam, e.target.checked);
      cfgAtualizarPrevia();
      return;
    }
    if (!e.target.matches('[data-cfg-logo]')) return;
    const arq = e.target.files?.[0];
    if (!arq) return;
    if (arq.size > 2 * 1024 * 1024) return toast('Logo grande demais (até 2 MB)');
    const leitor = new FileReader();
    leitor.onload = async () => {
      try {
        const url = window.ETAL_API
          ? (await window.ETAL_API.post('/api/org/configuracoes/logo', { dados: leitor.result })).url
          : leitor.result;
        cfgSet('app.icone', url);
        render();
      } catch (x) {
        toast(x.message);
      }
    };
    leitor.readAsDataURL(arq);
  });
  async function cfgSalvar(ajustes) {
    let r = { ajustes, atualizadoEm: new Date().toISOString() };
    if (window.ETAL_API) {
      const s = await window.ETAL_API.put('/api/org/configuracoes', ajustes);
      r = { ajustes: s.ajustes, atualizadoEm: s.atualizadoEm };
    }
    window.MARCA_AJUSTES?.guardar(r);
    try {
      sessionStorage.setItem(
        'cfg-aviso',
        Object.keys(ajustes).length ? 'Configurações aplicadas' : 'De volta ao arquivo da marca',
      );
    } catch (_) {
      /* sem armazenamento */
    }
    location.reload();
  }
  try {
    const aviso = sessionStorage.getItem('cfg-aviso');
    if (aviso) {
      sessionStorage.removeItem('cfg-aviso');
      setTimeout(() => toast(aviso), 300);
    }
  } catch (_) {
    /* sem armazenamento */
  }
  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (f.dataset.form === 'configuracoes') {
      e.preventDefault();
      f.querySelectorAll('.cfg-acoes .btn').forEach((b) => (b.disabled = true));
      cfgSalvar(cfgDiferenca(cfgRasc, cfgS.arquivo)).catch((x) => {
        toast(x.message);
        cfgAtualizarPrevia();
      });
      return;
    }
    if (f.dataset.form === 'presenca-individual') {
      e.preventDefault();
      const btn = f.querySelector('[type=submit]');
      btn.disabled = true;
      API.post('/api/org/presenca-individual/' + encodeURIComponent(f.dataset.id), {
        atividade: f.elements.atividade.value,
      })
        .then((r) => {
          if (f.isConnected) $('#dlg').close();
          toast(r.nova ? 'Presença registrada' : 'Presença já registrada');
          pessoasCarregar();
        })
        .catch((x) => toast(x.message))
        .finally(() => {
          btn.disabled = false;
        });
      return;
    }
    if (f.dataset.form === 'sala') {
      e.preventDefault();
      const k = f.dataset.k;
      const z = P.floors[+k.split(':')[0]].zones.find((q) => q.id === k.split(':')[1]);
      const d = new FormData(f);
      const nome = String(d.get('nome') || '').trim();
      const v = String(d.get('numero') ?? '').trim();
      const numero = z.numeravel && v && v !== z.num0 ? v : '';
      $('#dlg').close();
      if (API) {
        API.put(`/api/org/salas/${encodeURIComponent(k)}`, { nome, numero })
          .then((rooms) => {
            ORG.rooms = rooms;
            ORG.roomNames = { ...(ORG.roomNames || {}), [k]: nome };
            if (!nome) delete ORG.roomNames[k];
            applyRooms();
            render();
            toast(`Salvo: ${nome || nomePadrao(z)}${z.numeravel && v ? ` · ${v}` : ''}`);
          })
          .catch((x) => toast(x.message));
        return;
      }
      ORG.roomNames = { ...(ORG.roomNames || {}) };
      if (nome) ORG.roomNames[k] = nome;
      else delete ORG.roomNames[k];
      if (numero) ORG.rooms[k] = numero;
      else delete ORG.rooms[k];
      save();
      applyRooms();
      render();
      toast('Salvo neste navegador');
      return;
    }
    if (f.dataset.form === 'suap-sessao') {
      e.preventDefault();
      const botao = f.querySelector('button[type="submit"]');
      botao.disabled = true;
      API.put('/api/org/suap/sessao', { sessionid: String(new FormData(f).get('sessionid') || '').trim() })
        .then((s) => {
          suapS = s;
          toast('Sessão do SUAP conferida e salva');
          render();
        })
        .catch((x) => {
          botao.disabled = false;
          toast(x.message);
        });
      return;
    }
    if (f.dataset.form === 'equipe') {
      e.preventDefault();
      const ids = [
        ...new Set(
          String(new FormData(f).get('ids') || '')
            .split(/[\s,;]+/)
            .map((x) => x.trim())
            .filter(Boolean),
        ),
      ];
      if (!ids.length) return;
      const botao = f.querySelector('button[type="submit"]');
      botao.disabled = true;
      (async () => {
        const ok = [];
        const erros = [];
        for (const id of ids) {
          try {
            equipeV = await window.ETAL_API.post('/api/org/equipe', { identificador: id });
            ok.push(id);
          } catch (x) {
            erros.push(`${id} (${x.message})`);
          }
        }
        equipeResultado = `${ok.length ? `<p><b>${ok.length} com acesso.</b> ${ok.map(esc).join(', ')}</p>` : ''}${erros.length ? `<p class="sis-alerta"><b>Não deu:</b> ${erros.map(esc).join(', ')}</p>` : ''}`;
        if (ok.length) toast(`${ok.length} adicionado(s) à equipe`);
        botao.disabled = false;
        render();
      })();
      return;
    }
    if (f.dataset.form === 'papel') {
      e.preventDefault();
      const d = new FormData(f);
      const botao = f.querySelector('button[type="submit"]');
      botao.disabled = true;
      window.ETAL_API.post('/api/org/presenca-manual', {
        atividade: d.get('atividade') || null,
        pessoas: d.get('pessoas'),
      })
        .then((r) => {
          const nomes = (l) => l.map(esc).join(', ');
          papelResultado = `<p><b>${r.lancadas.length} lançada(s).</b>${r.lancadas.length ? ` ${nomes(r.lancadas)}` : ''}</p>${r.ja_tinham.length ? `<p>${r.ja_tinham.length} já tinha(m): ${nomes(r.ja_tinham)}</p>` : ''}${r.nao_encontradas.length ? `<p class="sis-alerta"><b>Sem cadastro no app (${r.nao_encontradas.length}):</b> ${nomes(r.nao_encontradas)}. Confira se a matrícula está certa; quem nunca entrou no app precisa entrar uma vez (ou entrar como convidado) para ser lançado.</p>` : ''}`;
          toast(`Lista lançada: ${r.lancadas.length} presença(s)`);
          render();
        })
        .catch((x) => toast(x.message))
        .finally(() => (botao.disabled = false));
      return;
    }
    if (f.dataset.form === 'insc-importar') {
      e.preventDefault();
      const d = new FormData(f);
      const arquivo = d.get('arquivo');
      if (!arquivo || !arquivo.size) return;
      const botao = f.querySelector('button[type="submit"]');
      botao.disabled = true;
      window.ETAL_API.enviar(`/api/org/inscricoes/${encodeURIComponent(d.get('atividade'))}/importar`, arquivo)
        .then((r) => {
          inscImportResultado = `<p><b>${r.inscricoes} inscrição(ões) trazida(s) para o app.</b> ${r.pessoas} pessoa(s) ainda não tinham entrado no app e já ficam com a inscrição esperando.</p>`;
          toast(`${r.inscricoes} inscrição(ões) trazida(s)`);
          render();
        })
        .catch((x) => toast(x.message))
        .finally(() => (botao.disabled = false));
      return;
    }
    if (f.dataset.form === 'notice') {
      e.preventDefault();
      const d = new FormData(f);
      const to = D.sessions.find((x) => x.id === d.get('to'));
      sendNotice(d.get('title').trim(), d.get('text').trim(), to ? `inscritos em ${to.short}` : '', to ? to.id : null);
    }
    if (f.dataset.form === 'importar') {
      e.preventDefault();
      importarConfirmar(f);
      return;
    }
    if (f.dataset.form === 'ativ') {
      e.preventDefault();
      const id = f.dataset.id;
      const b = activityForm(f);
      if (b.inicio >= b.fim) {
        toast('O fim precisa ser depois do início.');
        return;
      }
      const grande = b.novos.find((x) => x.arquivo.size > (API ? 15 : 2) * 1048576);
      if (grande) {
        toast(API ? 'Arquivo acima de 15 MB.' : 'Sem servidor, anexe arquivos de até 2 MB.');
        return;
      }
      const { dia, novos, ...corpo } = b;
      const btn = f.querySelector('[type=submit]');
      btn.disabled = true;
      const fim = (x, msg) => {
        $('#dlg').close();
        const i = D.sessions.findIndex((s) => s.id === x.id);
        if (i >= 0) D.sessions[i] = x;
        else D.sessions.push(x);
        state.day = x.day;
        render();
        toast(msg);
      };
      if (API) {
        (async () => {
          let x = await (id
            ? API.patch(`/api/org/atividades/${encodeURIComponent(id)}`, corpo)
            : API.post('/api/org/atividades', corpo));
          for (const n of novos) {
            toast(`Enviando ${n.arquivo.name}…`);
            x = await API.enviar(
              `/api/org/atividades/${encodeURIComponent(x.id)}/arquivos?nome=${encodeURIComponent(n.nome || n.arquivo.name.replace(/\.[^.]+$/, ''))}`,
              n.arquivo,
            );
          }
          fim(x, id ? 'Atividade atualizada' : 'Atividade cadastrada');
        })().catch((x2) => {
          btn.disabled = false;
          toast(x2.message);
        });
        return;
      }
      (async () => {
        for (const n of novos)
          corpo.materiais.push({
            tipo: tipoDoArquivo(n.arquivo),
            nome: n.nome || n.arquivo.name.replace(/\.[^.]+$/, ''),
            url: await lerDataURL(n.arquivo),
            detalhe: `${MAT_TIPOS[tipoDoArquivo(n.arquivo)]} · ${tamanho(n.arquivo.size)}`,
          });
        const a = activityLocal({ ...corpo, dia }, id);
        ORG.atividades = { ...(ORG.atividades || {}), [a.id]: a };
        try {
          save();
        } catch (_) {
          /* cheio */
        }
        applyActivities();
        fim(a, id ? 'Atividade atualizada' : 'Atividade cadastrada');
      })().catch(() => {
        btn.disabled = false;
        toast('Não foi possível ler o arquivo.');
      });
      return;
    }
    if (f.dataset.form === 'move') {
      e.preventDefault();
      const x = D.sessions.find((s) => s.id === f.dataset.id);
      const d = new FormData(f);
      const [fl, zone] = String(d.get('room')).split('|');
      const r = roomsAll().find((q) => q.zone === zone && q.floor === +fl);
      const from = where(x);
      if (API) {
        $('#dlg').close();
        API.patch(`/api/org/atividades/${encodeURIComponent(x.id)}/sala`, {
          andar: r.floor,
          zona: r.zone,
          sala: r.name,
          avisar: !!d.get('warn'),
        })
          .then(() => toast(d.get('warn') ? 'Sala trocada e inscritos avisados' : 'Sala trocada'))
          .catch((x2) => toast(x2.message));
        return;
      }
      ORG.moves[x.id] = { floor: r.floor, zone: r.zone, room: r.name };
      Object.assign(x, ORG.moves[x.id]);
      $('#dlg').close();
      if (d.get('warn'))
        sendNotice(
          'Mudança de sala',
          `${x.short}: agora em ${r.name}, ${floorLabel(r.floor)}. Antes era ${from}.`,
          `inscritos em ${x.short}`,
        );
      else {
        save();
        render();
        toast('Sala trocada');
      }
    }
  });
  document.addEventListener('change', (e) => {
    const inp = e.target;
    if (inp.name !== 'mfile' || !inp.files[0]) return;
    const f = inp.files[0];
    const row = inp.closest('.mat-row');
    const k = tipoDoArquivo(f);
    row.querySelector('.mat-pick span').textContent = `${f.name} · ${tamanho(f.size)}`;
    row.querySelector('.mat-pick').classList.add('ok');
    row.querySelector('.mat-ic').className = `mat-ic k-${k}`;
    const nome = row.querySelector('[name=mname]');
    if (!nome.value.trim()) nome.value = f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
  });
  /* Importar programação: confere a cada colagem ou digitação (com uma pausa curta) e ao escolher o arquivo. */
  let impPausa;
  document.addEventListener('input', (e) => {
    const f = e.target.closest('form[data-form=importar]');
    if (!f || e.target.name !== 'tabela') return;
    clearTimeout(impPausa);
    impPausa = setTimeout(() => importarPrevia(f, e.target.value), 350);
  });
  document.addEventListener('change', (e) => {
    const f = e.target.closest('form[data-form=importar]');
    if (!f || e.target.name !== 'arquivo' || !e.target.files[0]) return;
    e.target.files[0].text().then((t) => {
      f.tabela.value = t;
      importarPrevia(f, t);
    });
  });
  /* Número de sala: salva ao sair do campo ou com Enter. */
  /* Jogador do campeonato: salva ao sair do campo. Apelido vazio tira a pessoa da chave. */
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (!el.matches('[data-tp]')) return;
    const [id, i, f] = el.dataset.tp.split(':');
    const v = el.value.trim();
    tourSet(id, (st) => {
      const p = st.players[+i] ? [...st.players[+i]] : ['', '', '', ''];
      p[+f] = v;
      if (!p[0] && +f === 1 && v) p[0] = v.split(' ')[0].slice(0, 14);
      if (!p[0]) {
        st.players[+i] = null;
        return;
      }
      p[2] = ini(p[1] || p[0]);
      st.players[+i] = p;
    });
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (!el.matches('[data-room-num]')) return;
    const k = el.dataset.roomNum;
    const v = el.value.trim().slice(0, 12);
    const z = P.floors[+k.split(':')[0]].zones.find((q) => q.id === k.split(':')[1]);
    if (API) {
      API.put('/api/org/salas', { [k]: v && v !== z.num0 ? v : '' })
        .then(() => toast(v && v !== z.num0 ? `Agora é ${v}` : 'Número restaurado'))
        .catch((x) => toast(x.message));
      return;
    }
    if (!v || v === z.num0) delete ORG.rooms[k];
    else ORG.rooms[k] = v;
    save();
    applyRooms();
    render();
    toast(v && v !== z.num0 ? `Agora é ${roomName(z)}` : 'Número restaurado');
  });
  $('#q').addEventListener('input', (e) => {
    state.q = e.target.value;
    state.limit = 40;
    if (current() !== 'participantes') location.hash = '#participantes';
    else render();
  });

  view.addEventListener(
    'toggle',
    (e) => {
      if (e.target.open && e.target.dataset.jogo) {
        window.abrirChave(e.target.querySelector('.chave-resultados'), e.target.dataset.jogo, true, esc);
      }
    },
    true,
  );
  function render() {
    nav();
    document.body.dataset.sec = current();
    view.innerHTML = Views[current()]();
    rotularTabelas();
  }
  window.addEventListener('hashchange', () => {
    if ($('#dlg').open) $('#dlg').close();
    render();
    view.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  });
  /* Com o servidor ligado: só a organização entra; programação, numeração e avisos vêm da API e se atualizam ao vivo. */
  async function apiStart() {
    let me = null;
    try {
      me = await API.get('/api/eu');
    } catch (_) {
      /* não entrou */
    }
    if (!me) {
      /* Sem entrar: vai para a entrada do ETAL e volta para cá depois. */
      location.replace(`./?voltar=${encodeURIComponent(location.pathname + location.search + location.hash)}`);
      return;
    }
    if (!me.person.org) {
      $('#nav').innerHTML = '';
      $('#title').textContent = 'Painel da organização';
      view.innerHTML = `<section class="card"><h2>Só para a organização do ${EVT}</h2><p class="sub">Você entrou como ${esc(me.person.name)}, que não está na lista da organização. Se deveria estar, peça para incluírem a sua matrícula ou o seu e-mail e entre de novo.</p><a class="btn primary" href="./?origem=painel">Voltar ao ETAL</a></section>`;
      return;
    }
    const sync = async () => {
      const prog = await API.get('/api/programacao');
      D.sessions.length = 0;
      prog.sessions.forEach((x) => D.sessions.push(x));
      /* dias e "agora" pela programação do servidor */
      if (!window.ETAL_CONFIG?.demo && API.calendario(D, D.sessions)) {
        if (!D.days.some((d) => d.day === state.day)) state.day = D.now.day;
        D.tournaments.splice(0, D.tournaments.length, ...D.tournaments.filter((t) => dayOf(t.day)));
        relogio();
      }
      ORG.rooms = prog.rooms || {};
      ORG.roomNames = prog.roomNames || {};
      applyRooms();
      try {
        Object.assign(PRES, await API.get('/api/lotacao'));
      } catch (_) {
        /* sem lotação: mostra zero */
      }
      ORG.notices = (await API.get('/api/avisos')).map((n) => ({
        id: `a${n.id}`,
        time: n.time,
        title: n.title,
        text: n.text,
        to: n.activity ? `inscritos em ${(D.sessions.find((x) => x.id === n.activity) || {}).short || ''}` : '',
      }));
      render();
    };
    await sync().catch((x) => {
      console.error(x);
      toast('Sem conexão com o servidor.');
    });
    setInterval(() => {
      if (current() === 'sistema' && !document.hidden) sisCarregar();
      if (current() === 'suap' && !document.hidden && !$('.suap-sessao input:focus')) suapCarregar();
    }, 10000);
    API.live({
      publicacoes: (d) => {
        if (socialV && d.versao !== socialV.versao) socialCarregar();
      },
      aviso: () => sync(),
      sala: () => sync(),
      numeros: () => sync(),
      nomes: () => sync(),
      atividade: () => sync(),
      lotacao: (m) => {
        if (!m || !m.activity) {
          sync();
          return;
        }
        const antes = PRES[m.activity] || 0;
        PRES[m.activity] = m.present;
        if (m.present > antes) {
          PULSO[m.activity] = Date.now();
          const x = D.sessions.find((s) => s.id === m.activity);
          toast(`Presença em ${x ? x.short : 'atividade'}: ${m.present} na sala`);
        }
        if (['planta', 'visao'].includes(current())) render();
      },
    });
  }
  /* /demo-admin: o painel de demonstração com a programação de verdade (só lida do servidor); o resto fica neste
     navegador, junto com o /demo. */
  async function demoProgramacao() {
    try {
      const r = await fetch(window.ETAL_EVENTO.url('/api/programacao'), { credentials: 'omit' });
      const prog = r.ok ? await r.json() : null;
      if (prog?.sessions?.length) {
        D.sessions.splice(0, D.sessions.length, ...prog.sessions.map((x) => ({ ...x })));
        if (window.etalCalendario?.(D, D.sessions)) {
          state.day = D.now.day;
          if (D.now.fixo === '00:00') Object.assign(D.now, { fixo: null, time: '08:00' }); // como o /demo: 8h do 1º dia
          relogio();
        }
      }
    } catch (_) {
      /* sem rede: fica a programação de exemplo */
    }
    render();
  }
  if (API) {
    window.COMMUNITY.usarServidor();
    apiStart();
  } else if (window.ETAL_DEMO) {
    render();
    demoProgramacao();
  } else render();
})();
