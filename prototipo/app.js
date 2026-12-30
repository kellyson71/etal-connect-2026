/* ETAL Connect · app do participante.
   GERADO por scripts/app/montar-app.mjs a partir de prototipo/app/ (um arquivo por assunto): não editar aqui. */
(() => {
  'use strict';

/* ===== app/00-base.js ===== */
/* app/00-base.js · dados, utilitários e ícones.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
const EVENTO = window.ETAL_EVENTO;
const { localStorage, sessionStorage } = EVENTO;
const D = window.DATA;
/* Marca do app: nomes do evento, da instituição, do login e do grupo (backend/app/marca.json, gerada em marca.js). */
const M = window.MARCA;
const EVT = M.evento.sigla;
const INST = M.instituicao;
const LOGIN = M.login;
/* Formas de entrar ligadas neste evento (marca.json, login.metodos). */
/* Módulos que o evento usa. Desligado some da navegação (app e painel). */
const MOD = { mapa: true, campeonatos: true, publicacoes: true, avaliacoes: true, suap: true, ...(M.modulos || {}) };
const METODOS = {
  instituicao: true,
  email: true,
  google: false,
  microsoft: false,
  sigaa: false,
  cafe: false,
  ...(LOGIN.metodos || {}),
};
/* Com servidor, o que está mesmo pronto para usar (ligado na marca e com as credenciais): /api/auth/metodos. */
let METODOS_SERVIDOR = null;
/* A página do SUAP não abriu (ou não está cadastrada): mostra a matrícula e a senha como reserva. */
let suapReserva = false;
/* Grupo que realiza o app (o NADIC, no ETAL). Sem grupo na marca, a tela, o selo e a pergunta do perfil somem. */
const GRUPO = M.grupo || null;
/* Nome do app em duas partes, como no cabeçalho: "etal" em negrito e "connect" ao lado. */
/* Marca sem os hexágonos do ETAL: o crachá perde o desenho de favos do canto (a pessoa ainda pode escolher a colmeia). */
document.documentElement.dataset.simbolo = M.app.simbolo === 'hexagonos' ? 'hexagonos' : 'logo';
const wordmark = () => `<b>${M.app.palavra}</b><span>${M.app.complemento}</span>`;
const P = window.PLAN;
const $ = (s, el = document) => el.querySelector(s);
const osReduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let reduce = osReduce;
const byId = (id) => D.sessions.find((s) => s.id === id);
const dayOf = (n) => D.days.find((d) => d.day === n);
/* "3 dez", "26 a 28 nov", "3 e 4 de dezembro de 2026": os dias vêm de D.days (com servidor, da programação). */
const diaMes = (n) => `${n} ${dayOf(n)?.mes || 'nov'}`;
const periodoEvento = (longo) => {
  const ds = D.days;
  if (!ds.length) return '';
  const a = ds[0];
  const b = ds[ds.length - 1];
  const mes = longo ? `de ${a.mesLongo || 'novembro'}` : a.mes || 'nov';
  const ano = longo ? ` de ${(a.date || '2025').slice(0, 4)}` : '';
  return ds.length === 1 ? `${a.day} ${mes}${ano}` : `${a.day} ${ds.length === 2 ? 'e' : 'a'} ${b.day} ${mes}${ano}`;
};

/* ---------------- ícones ---------------- */
const ICONS = {
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h4v4h-4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z"/>',
  cal: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/>',
  map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><path d="M9 4v14M15 6v14"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  stairs: '<path d="M3 20h5v-5h5v-5h5V5h3"/>',
  nav: '<path d="m3 11 18-8-8 18-2-8-8-2Z"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  bookmark: '<path d="M6 3h12v18l-6-4-6 4Z"/>',
  flash: '<path d="M13 2 4 14h7l-1 8 9-12h-7Z"/>',
  file: '<path d="M14 3H6v18h12V7Z"/><path d="M14 3v4h4"/>',
  pdf: '<path d="M14 3H6v18h12V7Z"/><path d="M14 3v4h4M9 13h6M9 17h4"/>',
  zip: '<path d="M14 3H6v18h12V7Z"/><path d="M14 3v4h4M11 6h1M11 9h1M11 12h1v3h-1z"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  trophy:
    '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0Z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
  id: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="12" r="2.5"/><path d="M14 10h4M14 14h4"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h9"/>',
  share: '<path d="M12 3v13M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
  download: '<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>',
  open: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  route:
    '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/>',
  swords:
    '<path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2"/><path d="M9.5 6.5 6 3H3v3l3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2"/>',
  ball: '<circle cx="12" cy="12" r="9"/><path d="m12 7 4 3-1.5 5h-5L8 10Z"/><path d="M12 3v4M21 10l-5 0M17 20l-2.5-5M7 20l2.5-5M3 10h5"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.500-2.900-5.500 2.900 1-6.200L3 9.600l6.200-.900Z"/>',
  award: '<circle cx="12" cy="9" r="6"/><path d="m8.500 14-1.500 8 5-3 5 3-1.500-8"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>',
  flag: '<path d="M5 21V4c5-4 9 4 14 0v11c-5 4-9-4-14 0"/>',
  pencil: '<path d="m15 4 5 5M4 20l5-1L21 7a2.1 2.1 0 0 0-4-4L5 15Z"/>',
  heart:
    '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  chat: '<path d="M21 12a8 8 0 0 1-8 8H4l2-3.500A8 8 0 1 1 21 12Z"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  moon: '<path d="M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400"/>',
  text: '<path d="M4 19 9 6l5 13M5.800 15h6.400M15 19l3-7 3 7M16 17h4"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  phone: '<rect x="6" y="2.500" width="12" height="19" rx="2.500"/><path d="M10.500 18.500h3"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.500"/><path d="m4 7 8 6 8-6"/>',
  code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
  github:
    '<path fill="currentColor" stroke="none" d="M12 .3a12 12 0 0 0-3.8 23.38c.6.12.82-.26.82-.57v-2.04c-3.34.72-4.04-1.61-4.04-1.61-.55-1.39-1.33-1.76-1.33-1.76-1.09-.74.08-.73.08-.73 1.2.08 1.84 1.24 1.84 1.24 1.07 1.83 2.8 1.3 3.49 1 .1-.78.42-1.3.76-1.6-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.14-.3-.54-1.52.1-3.18 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.28-1.55 3.29-1.23 3.29-1.23.64 1.66.24 2.88.12 3.18a4.65 4.65 0 0 1 1.23 3.22c0 4.61-2.8 5.62-5.48 5.92.43.37.81 1.1.81 2.22v3.29c0 .32.22.7.83.58A12 12 0 0 0 12 .3"/>',
  play: '<rect x="2.500" y="5" width="19" height="14" rx="4"/><path d="m10 9 5 3-5 3Z" fill="currentColor"/>',
  contact: '<circle cx="9" cy="8" r="3.500"/><path d="M3 20a6 6 0 0 1 12 0M18 8v6M15 11h6"/>',
  alarm: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.300 21a1.900 1.900 0 0 0 3.400 0"/>',
  drop: '<path d="M12 3c4 5 6.500 8.200 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 11.200 8 8 12 3Z"/>',
  wc: '<circle cx="7.500" cy="5" r="2"/><path d="M5 22v-7H4l1.500-7h4L11 15h-1v7"/><circle cx="16.500" cy="5" r="2"/><path d="M15 22V9h3v13"/>',
  sofa: '<path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3"/><path d="M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3Z"/><path d="M6 18v2M18 18v2"/>',
  sliders:
    '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  rotate:
    '<path d="M4 12a8 8 0 0 1 13.700-5.700L20 8.600M20 4v4.600h-4.600"/><path d="M20 12a8 8 0 0 1-13.700 5.700L4 15.400M4 20v-4.600h4.600"/>',
  expand: '<path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/>',
  building: '<path d="M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M15 10h4a1 1 0 0 1 1 1v10M2 21h20M8 8h3M8 12h3M8 16h3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
  users:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
  /* Atividades com desenho próprio (campo "icon" na programação): bandeira com o prompt do terminal (Capture the
     Flag), chaves com um raio (desafio de programação), controle (jogos), nota (apresentação cultural) e o hexágono do
     ETAL com código (NADIC). */
  ctf: '<path d="M5 21V3.5"/><path d="M5 4.500h12.500L15 8l2.500 3.500H5"/><path d="m11 15.500 2.500 2.250L11 20M15.500 20H19"/>',
  desafio:
    '<path d="M8 3.500c-2 0-2.500 1-2.500 3V9c0 1.500-.8 2.500-2 3 1.200.5 2 1.500 2 3v2.500c0 2 .5 3 2.500 3M16 3.500c2 0 2.500 1 2.500 3V9c0 1.500.8 2.500 2 3-1.200.5-2 1.500-2 3v2.500c0 2-.5 3-2.500 3"/><path d="m13 7-3 5h4l-3 5"/>',
  gamepad:
    '<path d="M7 7.500h10a4.500 4.500 0 0 1 4.400 5.400l-.7 3.600a2.600 2.600 0 0 1-4.500 1.200L14.500 16h-5l-1.700 1.700a2.600 2.600 0 0 1-4.500-1.200l-.7-3.600A4.500 4.500 0 0 1 7 7.500Z"/><path d="M8 10.500v3.500M6.250 12.250h3.500M15.500 11.250v.01M17.500 13.250v.01"/>',
  musica:
    '<path d="M9 17.500V5.500l10.500-2.200v12"/><circle cx="6.500" cy="17.500" r="2.500"/><circle cx="17" cy="15.300" r="2.500"/><path d="M9 9.300l10.500-2.200"/>',
  nadic:
    '<path d="M12 2.500 20.200 7.250v9.500L12 21.500l-8.200-4.750v-9.500Z"/><path d="m9.500 10-2 2 2 2M14.500 10l2 2-2 2"/>',
};
const ic = (n, c = 'i') =>
  `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;
const st = (i) => `style="--i:${i}"`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/* Marca: três hexágonos do ETAL. O "E" em pixels fica no vermelho. */
const hexPath = 'M0-15 13-7.500V7.500L0 15-13 7.500V-7.500Z';
/* Com outra marca (simbolo diferente de hexagonos), entra a logo do evento no lugar dos hexágonos; sem logo, só o nome. */
const mark = (cls = 'mark') =>
  M.app.simbolo !== 'hexagonos'
    ? M.evento.logo
      ? `<img class="${cls}" src="${M.evento.logo}" alt="" aria-hidden="true">`
      : ''
    : `<svg class="${cls}" viewBox="1 -3 44 78" aria-hidden="true">
    <g class="hx hx1" transform="translate(16 36)"><path d="${hexPath}" fill="#d6332c"/><path d="M-5-7h10v2.800h-6.800v2.800h5.400v2.800h-5.400v2.800h6.800V7H-5Z" fill="#fff"/></g>
    <g class="hx hx2" transform="translate(30 13)"><path d="${hexPath}" fill="#65b32e"/><path d="M0-7a4.600 4.600 0 0 1 2.700 8.300V3h-5.400V1.300A4.600 4.600 0 0 1 0-7ZM-2 5.200h4" fill="none" stroke="#fff" stroke-width="1.800" stroke-linecap="round"/></g>
    <g class="hx hx3" transform="translate(30 59)"><path d="${hexPath}" fill="#65b32e"/><rect x="-6.500" y="-5" width="13" height="9" rx="1.500" fill="none" stroke="#fff" stroke-width="1.800"/><path d="M-1.600-2.800V1.800L2.400-.500Z" fill="#fff"/><path d="M-3 6.500h6" stroke="#fff" stroke-width="1.800" stroke-linecap="round"/></g></svg>`;
const meAv = (cls = 'av') =>
  D.person.photo
    ? `<span class="${cls} has-photo"><img src="${esc(assetUrl(D.person.photo))}" alt=""></span>`
    : `<span class="${cls}">${esc(D.person.initials)}</span>`;
const TINTS = [
  '#dfe8fa,#22386f',
  '#e6f3dc,#2f6f12',
  '#fde8e6,#a5302a',
  '#fff1d6,#8a5200',
  '#e7e4fb,#46389a',
  '#d9f1f1,#116466',
];
const spAv = (s, big = false) => {
  const photo = s.speakerPhoto || (s.self && D.person.photo);
  if (photo) return `<span class="ava${big ? ' lg' : ''} has-photo"><img src="${esc(assetUrl(photo))}" alt=""></span>`;
  const ini = s.initials || (s.speakerShort || '?').slice(0, 2).toUpperCase();
  const [bg, fg] = TINTS[(ini.charCodeAt(0) + (ini.charCodeAt(1) || 0)) % TINTS.length].split(',');
  return `<span class="ava${big ? ' lg' : ''}" style="background:${bg};color:${fg}">${esc(ini)}</span>`;
};
const goOf = (x) =>
  x.tournament ? `data-go="tournament" data-id="${x.tournament}"` : `data-go="activity" data-id="${x.id}"`;
const mapAct = (x) =>
  x.place
    ? `data-act="openplace" data-id="${x.place}"`
    : `data-act="openmap" data-floor="${x.floor}" data-zone="${x.zone}"`;
/* Tipos de atividade: cada um tem cor (classe tp-*), ícone, card próprio na agenda e um bloco próprio no detalhe.
     g é o filtro da agenda (oficina anda junto com minicurso: as duas são mão na massa). Tipos novos entram aqui;
     os demais continuam como cartões completos, com ícone de calendário. */
const TIPOS = {
  Palestra: { k: 'pal', g: 'pal', icon: 'mic', plural: 'Palestras', formato: 'Uma pessoa fala; perguntas no fim' },
  'Mesa-redonda': {
    k: 'mesa',
    g: 'mesa',
    icon: 'chat',
    plural: 'Mesas',
    formato: 'Conversa entre convidados; a plateia pergunta',
  },
  Minicurso: { k: 'mini', g: 'mini', icon: 'laptop', plural: 'Minicursos', formato: 'Aula prática, no computador' },
  Oficina: { k: 'ofi', g: 'mini', icon: 'laptop', plural: 'Oficinas', formato: 'Mão na massa, em grupo' },
  Campeonato: { k: 'camp', g: 'camp', icon: 'trophy', plural: 'Campeonatos', formato: 'Chave eliminatória' },
  Abertura: { k: 'pal', g: 'pal', icon: 'mic', plural: 'Aberturas', formato: 'Abertura do encontro' },
  Apresentação: { k: 'mesa', g: 'out', icon: 'star', formato: 'Apresentação cultural' },
  Encerramento: { k: 'mesa', g: 'out', icon: 'award', formato: 'Encerramento e premiações' },
  Credenciamento: { k: 'mini', g: 'out', icon: 'id', formato: 'Recepção dos participantes' },
  Competição: { k: 'camp', g: 'camp', icon: 'trophy', plural: 'Competições', formato: 'Desafio com placar' },
  'Roda de conversa': {
    k: 'mesa',
    g: 'mesa',
    icon: 'chat',
    plural: 'Rodas de conversa',
    formato: 'Conversa aberta em grupos',
  },
  Confraternização: { k: 'mesa', g: 'out', icon: 'star', formato: 'Encontro de fim de evento' },
};
const TIPOS_G = new Set(['pal', 'mesa', 'mini', 'camp']);
const tipoDe = (x) => TIPOS[x.type] || { k: 'out', g: 'out', icon: 'cal', formato: '' };
/* O desenho da própria atividade (campo "icon" da programação), quando existe; senão, o do tipo. */
const iconeDe = (x) => (x.icon && ICONS[x.icon] ? x.icon : tipoDe(x).icon);
/* Competições com identidade própria: o topo da atividade vira um cartão ilustrado, com um terminal de mentira. */
const TEMAS = {
  ctf: {
    rot: 'Segurança',
    tela: ['<i>$</i> ssh operador@initium', 'fase 01 · SIGILO', '<em>integridade</em> 100%'],
  },
  desafio: {
    rot: 'Programação',
    tela: ['<i>$</i> ./desafio --hackerrank', 'prova individual', '<em>while</em> (!resolvido) tentar();'],
  },
};
const temaDe = (x) => TEMAS[x.icon] || null;
/* Minicurso e oficina têm vaga limitada e a inscrição é feita no SUAP: no app não se salvam. No SUAP a inscrição é por
   atividade (minicurso, palestra, mesa...), feita antes do evento; o servidor acha a pessoa nas listas de inscritos e
   manda essas atividades em S.inscricoes. Sem servidor, os minicursos da agenda de exemplo contam como inscritos. */
const comInscricao = (x) => tipoDe(x).g === 'mini' && !inscDireta();
/* competições com inscrição no próprio app (app/17-inscricao-competicoes.js) também contam */
const inscrito = (x) =>
  !!x &&
  (S.inscricoes.has(x.id) ||
    (comInscricao(x) && S.saved.has(x.id)) ||
    (!!x.inscricao && S.compInsc?.[x.inscricao.grupo || x.id]?.activity === x.id));
const linkInscricao = (x) => x.inscricao || x.link || '';
const vagasLivres = (x) => (x.seats ? Math.max(0, x.seats - (x.taken || 0)) : null);
/* Com servidor, as vagas preenchidas de um minicurso vêm da página do SUAP (vagasSuap) ou da lista de inscritos
   importada; sem nenhuma das duas, o app só sabe o total e não diz quantas restam. */
const contagemReal = (x) =>
  !API || !!window.ETAL_CONFIG?.demo || !comInscricao(x) || !!x.vagasSuap || (x.taken || 0) > 0;
/* vagas preenchidas, discreto: barrinha e "26 de 30" (cheio vira "Esgotado") */
const vagasLinha = (x) =>
  !x.seats
    ? ''
    : !contagemReal(x)
      ? `<span class="vagas-linha"><small>${x.seats} vagas</small></span>`
      : `<span class="vagas-linha ${vagasLivres(x) === 0 ? 'cheio' : vagasLivres(x) <= 5 ? 'pouca' : ''}">${seatBar(x)}<small>${vagasLivres(x) === 0 ? 'Esgotado' : `${Math.min(x.taken || 0, x.seats)} de ${x.seats} vagas`}</small></span>`;
const duracao = (x) => {
  if (!x.end) return '';
  const [a, b] = [x.time, x.end].map((t) => {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  });
  const d = b - a;
  return d >= 60 ? `${Math.floor(d / 60)}h${d % 60 ? String(d % 60).padStart(2, '0') : ''}` : `${d} min`;
};
const pessoasDe = (x) =>
  [
    { name: x.speakerShort, initials: x.initials, role: x.speakerBio || x.role, speakerPhoto: x.speakerPhoto },
    ...(x.guests || []),
  ].filter((p) => p.name);
const whereOf = (x) => (x.floor === undefined ? x.room || 'Local a definir' : `${x.room} · ${floorOf(x.floor).label}`);
const isNow = (x) => x.day === D.now.day && x.time <= D.now.time && D.now.time < x.end;
/* Mapa novo: a rota sai da sala da atividade em que a pessoa está inscrita acontecendo agora; sem ela, da portaria. */
const origemAgora = () => {
  const x = D.sessions.find((q) => S.saved.has(q.id) && isNow(q) && Number.isInteger(q.floor) && q.zone);
  return x ? { floor: x.floor, zone: x.zone, titulo: x.room || x.short || x.title } : null;
};
/* a próxima atividade em que a pessoa está inscrita (a de agora conta até acabar); o mapa mostra só ela, numa pílula */
const proximaMinha = () => {
  const nowMin = (() => {
    const [h, m] = D.now.time.split(':').map(Number);
    return h * 60 + m;
  })();
  const fim = (x) => {
    const [h, m] = x.end.split(':').map(Number);
    return h * 60 + m;
  };
  const x = D.sessions
    .filter(
      (q) =>
        S.saved.has(q.id) &&
        Number.isInteger(q.floor) &&
        q.zone &&
        q.end &&
        (q.day > D.now.day || (q.day === D.now.day && fim(q) > nowMin)),
    )
    .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time))[0];
  if (!x) return null;
  const dia = x.day === D.now.day ? (isNow(x) ? 'agora' : x.time) : `${dayOf(x.day).week} ${x.time}`;
  return { id: x.id, title: x.short || x.title, time: x.time, floor: x.floor, zone: x.zone, quando: dia };
};
const speakersList = () => {
  const seen = new Set();
  return D.sessions.filter((x) => x.speakerShort && !seen.has(x.speakerShort) && seen.add(x.speakerShort));
};
/* Em minutos, para a soma não acumular resto de ponto flutuante (1,5 h virava 1.4999999999999982). */
const hoursOf = (s) => {
  const [a, b] = [s.time, s.end].map((t) => {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  });
  return (b - a) / 60;
};
const horasTxt = (h) => (Math.round(h * 10) / 10).toLocaleString('pt-BR');
const seatBar = (s) =>
  !s.seats
    ? ''
    : `<span class="seats ${s.taken >= s.seats ? 'full' : ''}"><i style="width:${Math.round((s.taken / s.seats) * 100)}%"></i></span>`;
/* Ilustrações dos estados vazios: colmeia em traço fino, sempre com o motivo da tela. */
/* Favo sendo preenchido: a célula do meio traz o motivo da tela, e as outras acendem em sequência. */
function illo(kind) {
  const hexP = 'M0-22 19-11V11L0 22-19 11V-11Z';
  const glyph = {
    file: '<path d="M-8-11H3l6 6V11H-8ZM3-11v6h6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/>',
    mark: '<path d="M-7-11H7V11L0 6-7 11Z" fill="#fff"/>',
    people:
      '<circle cy="-4" r="4.800" fill="none" stroke="#fff" stroke-width="2.200"/><path d="M-9 11a9 9 0 0 1 18 0" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/>',
    bell: '<path d="M-8 6c1.500-2 1.500-4 1.500-7a6.500 6.500 0 0 1 13 0c0 3 0 5 1.500 7ZM-2 10h4" fill="none" stroke="#fff" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round"/>',
  }[kind];
  const CELLS = [
    [-19, -33, 'honey'],
    [19, -33, 'line'],
    [-38, 0, 'line'],
    [38, 0, 'honey2'],
    [-19, 33, 'honey2'],
    [19, 33, 'line'],
  ];
  return `<svg class="illo" viewBox="-66 -62 132 124" aria-hidden="true">${CELLS.map(([x, y, k], i) => `<g transform="translate(${x} ${y})"><path class="il-c ${k}" style="--i:${i}" d="${hexP}"/></g>`).join('')}
      <g class="il-main"><path d="${hexP}" fill="var(--navy)"/>${glyph}</g></svg>`;
}
const buzz = (p) => {
  try {
    navigator.vibrate?.(p);
  } catch (_) {
    /* sem suporte */
  }
};
const SAVE_KEY = 'etal-perfil';
const API = window.ETAL_API; // null: só dados de exemplo
/* Na exportação em arquivo único, as imagens vêm embutidas em ASSET_DATA. */
const assetUrl = (p) => window.ASSET_DATA?.[p] || (API && !p.startsWith('blob:') ? API.url(p) : p);
const linkAtividade = (id) => new URL(`?abrir=${encodeURIComponent(id)}`, location.href).href;
/* /demo (ou ?demo=1): ferramentas de teste, como os botões que simulam a leitura dos QRs. */
const DEMO = /^\/(demo|homologacao)(\/|$)/.test(EVENTO.caminho) || new URLSearchParams(location.search).has('demo');
const DEMO_PERSON = { ...D.person };
const store = {
  get(k) {
    try {
      return JSON.parse(sessionStorage.getItem(k));
    } catch (_) {
      return null;
    }
  },
  set(k, v) {
    try {
      sessionStorage.setItem(k, JSON.stringify(v));
    } catch (_) {
      /* opcional */
    }
  },
  del(k) {
    try {
      sessionStorage.removeItem(k);
    } catch (_) {
      /* opcional */
    }
  },
};
const prefs = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch (_) {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch (_) {
      /* opcional */
    }
  },
};
const REM_KEY = 'etal-lembretes';
const LEAD = 10;
const remSaved = () => {
  try {
    return JSON.parse(localStorage.getItem(REM_KEY)) || [];
  } catch (_) {
    return [];
  }
};

/* Ações dos elementos com data-act: cada assunto registra as suas aqui (arquivos 25-acoes-*.js). */
const ACOES = Object.create(null);

/* Copia o texto e diz se deu certo. Fora do HTTPS o navegador não libera a área de transferência: copia pela seleção. */
async function copiarTexto(texto) {
  if (window.isSecureContext && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(texto);
      return true;
    } catch (_) {
      /* sem permissão: tenta pela seleção */
    }
  }
  const campo = document.createElement('textarea');
  campo.value = texto;
  campo.readOnly = true;
  campo.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
  document.body.append(campo);
  campo.focus({ preventScroll: true });
  campo.select();
  let foi = false;
  try {
    foi = document.execCommand('copy');
  } catch (_) {
    /* o navegador recusou */
  }
  campo.remove();
  return foi;
}

/* ===== app/01-personalizacao.js ===== */
/* app/01-personalizacao.js · temas, cores e preferências da interface (etal-ui).
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---------------- personalização ---------------- */
const THEMES = {
  etal: { name: EVT, desc: M.app.corNome || 'Cor do evento', accent: M.app.cor, hue: null },
  mel: { name: 'Mel', desc: 'Da apicultura', accent: '#8a5300', hue: 38 },
  mandacaru: { name: 'Mandacaru', desc: 'Verde da caatinga', accent: '#22633a', hue: 140 },
  sertao: { name: 'Sertão', desc: 'Terra e telha', accent: '#9c3f1f', hue: 18 },
  entardecer: { name: 'Entardecer', desc: 'Céu do fim de tarde', accent: '#55368f', hue: 265 },
};
const ACCENTS = [
  ...new Set([M.app.cor, '#22386f', '#1f6fb2', '#0f766e', '#2f7d32', '#8a5300', '#b4372f', '#b0307a', '#55368f']),
].slice(0, 8);
const UI_DEFAULT = {
  mapa: 'novo',
  theme: 'etal',
  accent: null,
  mode: 'claro',
  badge: 'solido',
  corners: 'suaves',
  font: 'padrao',
  text: 'normal',
  motion: 'completas',
  sky: true,
  mapHour: true,
  layers: { labels: true, shadows: true, trees: true, cars: true },
  view: '3d',
  home: {
    atalhos: true,
    live: true,
    colmeia: true,
    agenda: true,
    palestrantes: true,
    campeonatos: true,
    avisos: true,
  },
};
const HOME_PARTS = [
  ['atalhos', 'Atalhos'],
  ['live', 'Campus ao vivo'],
  ['colmeia', 'Sua colmeia'],
  ['agenda', 'Sua agenda'],
  ['palestrantes', 'Palestrantes'],
];
const uiLoad = () => {
  try {
    const v = JSON.parse(localStorage.getItem('etal-ui'));
    return v
      ? {
          ...UI_DEFAULT,
          ...v,
          home: { ...UI_DEFAULT.home, ...(v.home || {}) },
          layers: { ...UI_DEFAULT.layers, ...(v.layers || {}) },
        }
      : null;
  } catch (_) {
    return null;
  }
};
let UI = uiLoad() || JSON.parse(JSON.stringify(UI_DEFAULT));
const uiSave = () => {
  try {
    localStorage.setItem('etal-ui', JSON.stringify(UI));
  } catch (_) {
    /* opcional */
  }
};
/* Cores: tudo é derivado do destaque, garantindo contraste. */
const toRGB = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c) =>
  `#${c
    .map((v) =>
      Math.round(Math.max(0, Math.min(255, v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
const toHSL = ([r, g, b]) => {
  r /= 255;
  g /= 255;
  b /= 255;
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b),
    d = mx - mn,
    l = (mx + mn) / 2;
  if (!d) return [0, 0, l];
  const sat = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, sat, l];
};
const hsl = (h, sat, l) => {
  const a = sat * Math.min(l, 1 - l);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return toHex([f(0), f(8), f(4)]);
};
const lumOf = (hex) => {
  const c = toRGB(hex).map((v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => {
  const [x, y] = [lumOf(a), lumOf(b)].sort((u, v) => v - u);
  return (x + 0.05) / (y + 0.05);
};
/* Escurece ou clareia até atingir o contraste pedido. */
const fit = (h, sat, l, against, min, step) => {
  let v = Math.max(0.03, Math.min(0.97, l));
  let out = hsl(h, sat, v);
  while (contrast(out, against) < min && v > 0.02 && v < 0.98) {
    v += step;
    out = hsl(h, sat, v);
  }
  return out;
};
function tokensOf(dark) {
  const t = THEMES[UI.theme] || THEMES.etal;
  const accent = UI.accent || t.accent;
  const [h, sat0] = toHSL(toRGB(accent));
  const sat = Math.max(sat0, 0.28);
  const out = {};
  if (t.hue !== null) {
    const n = t.hue;
    Object.assign(
      out,
      dark
        ? {
            '--bg': hsl(n, 0.34, 0.1),
            '--card': hsl(n, 0.3, 0.16),
            '--ink': hsl(n, 0.4, 0.94),
            '--ink-2': hsl(n, 0.26, 0.82),
            '--muted': hsl(n, 0.2, 0.68),
            '--line': hsl(n, 0.24, 0.24),
            '--line-2': hsl(n, 0.22, 0.34),
            '--tab': hsl(n, 0.3, 0.13),
            '--seg': hsl(n, 0.3, 0.16),
          }
        : {
            '--bg': hsl(n, 0.3, 0.955),
            '--card': '#ffffff',
            '--ink': hsl(n, 0.42, 0.18),
            '--ink-2': hsl(n, 0.24, 0.28),
            '--muted': hsl(n, 0.14, 0.4),
            '--line': hsl(n, 0.24, 0.9),
            '--line-2': hsl(n, 0.22, 0.8),
            '--tab': '#ffffff',
            '--seg': hsl(n, 0.22, 0.9),
          },
    );
  }
  if (UI.accent || t.hue !== null) {
    const bg = out['--bg'] || (dark ? '#0e1932' : '#f4f6fa');
    if (dark) {
      const strong = fit(h, sat, 0.42, '#ffffff', 4.6, -0.01);
      Object.assign(out, {
        '--navy': strong,
        '--navy-2': strong,
        '--brand': strong,
        '--blue': fit(h, sat, 0.72, bg, 4.5, 0.01),
        '--blue-50': hsl(h, Math.min(sat, 0.5), 0.2),
        '--accent-ink': hsl(h, Math.min(sat + 0.2, 0.9), 0.84),
      });
    } else {
      const strong = fit(h, sat, toHSL(toRGB(accent))[2], '#ffffff', 5, -0.01);
      Object.assign(out, {
        '--navy': strong,
        '--navy-2': strong,
        '--brand': strong,
        '--accent-ink': strong,
        '--blue': fit(h, sat, 0.42, bg, 4.5, -0.01),
        '--blue-50': fit(h, Math.min(sat, 0.62), 0.925, strong, 4.6, 0.004),
      });
    }
  }
  return out;
}
let tokenNames = [];
const LOADED_FONTS = new Set();
const FONTS = {
  arredondada: ['Nunito:wght@400;600;700;800', "'Nunito',system-ui,sans-serif"],
  leitura: ['Atkinson+Hyperlegible:wght@400;700', "'Atkinson Hyperlegible',system-ui,sans-serif"],
};
function applyUI(opts = {}) {
  const root = document.documentElement;
  const dark = opts.forceTheme
    ? opts.forceTheme === 'dark'
    : UI.mode === 'escuro' || (UI.mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  root.dataset.theme = dark ? 'dark' : 'light';
  document.dispatchEvent(new Event('etal:tema')); // o mapa (iframe) acompanha
  root.dataset.badge = UI.badge;
  root.dataset.motion = UI.motion;
  root.style.setProperty('--rk', { retos: 0.3, suaves: 1, redondos: 1.4 }[UI.corners] || 1);
  tokenNames.forEach((k) => root.style.removeProperty(k));
  const tk = tokensOf(dark);
  tokenNames = Object.keys(tk);
  tokenNames.forEach((k) => root.style.setProperty(k, tk[k]));
  const fontInfo = FONTS[UI.font];
  if (fontInfo && !LOADED_FONTS.has(UI.font)) {
    LOADED_FONTS.add(UI.font);
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = `https://fonts.googleapis.com/css2?family=${fontInfo[0]}&display=swap`;
    document.head.appendChild(l);
  }
  if (fontInfo) {
    root.style.setProperty('--ui', fontInfo[1]);
    root.style.setProperty('--display', fontInfo[1]);
  } else {
    root.style.removeProperty('--ui');
    root.style.removeProperty('--display');
  }
  const dv = document.getElementById('device');
  if (dv) {
    dv.classList.toggle('text-lg', UI.text === 'grande');
    dv.classList.toggle('text-xl', UI.text === 'maior');
  }
  reduce = osReduce || UI.motion === 'reduzidas';
  const C = window.Campus3D;
  if (C) {
    C.setReduced?.(reduce);
    C.setAccent?.(tk['--navy'] || M.app.cor);
    C.redraw?.();
  }
}
const uiSeg = (key, list) =>
  `<div class="mini-seg wide" role="radiogroup">${list.map(([v, t]) => `<button class="${UI[key] === v ? 'on' : ''}" role="radio" aria-checked="${UI[key] === v}" data-act="ui" data-k="${key}" data-v="${v}">${t}</button>`).join('')}</div>`;

/* ===== app/02-estado.js ===== */
/* app/02-estado.js · estado do app, armazenamento local e QR de exemplo.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---------------- estado ---------------- */
const fresh = () => ({
  auth: false,
  credAt: null,
  attendanceDays: new Set(),
  present: {},
  saved: new Set(D.enrolled),
  /* atividades em que a pessoa está inscrita no SUAP (vem do servidor; ficam na agenda e não saem pelo app) */
  inscricoes: new Set(),
  tab: 'home',
  stacks: {
    community: [{ s: 'community' }],
    home: [{ s: 'home' }],
    agenda: [{ s: 'agenda' }],
    map: [{ s: 'map' }],
    profile: [{ s: 'profile' }],
  },
  agendaDay: 26,
  agendaFilter: 'all',
  mapView: 'evento',
  campusPlace: null,
  mapFloor: null,
  mapZone: null,
  mapRoute: false,
  mapVia: null,
  pending: false,
  journeying: false,
  tourTab: 'chave',
  reminders: new Set(remSaved()),
  votes: new Set(),
  /* avaliações: id → { n, quick: [], text } (nota de 1 a 5, comentários rápidos e comentário aberto) */
  ratings: {},
  /* saída: segunda leitura do QR da sala, no fim da atividade; libera a avaliação */
  left: {},
  asked: {},
  contacts: [],
});
let S = fresh();
/* Mapa: na primeira visita, uma entrada de longe que termina no evento; nas próximas, uma aproximação curta
     até a vista, o modo (Evento ou Campus) e o 3D/2D em que a pessoa estava. Guardado em etal-mapa. */
const MAP_KEY = 'etal-mapa';
const mapSaved = (() => {
  try {
    return JSON.parse(localStorage.getItem(MAP_KEY)) || null;
  } catch (_) {
    return null;
  }
})();
let mapIntro = mapSaved && mapSaved.seen && !new URLSearchParams(location.search).get('intro') ? 'short' : 'full';
if (mapIntro === 'full') S.mapView = 'campus';
else if (['evento', 'campus'].includes(mapSaved.mode)) S.mapView = mapSaved.mode;
function saveMap() {
  const C = window.Campus3D;
  if (!C || S.mapView === 'bloco' || S.journeying || C.inStack?.()) return;
  try {
    localStorage.setItem(MAP_KEY, JSON.stringify({ seen: true, mode: S.mapView, flat: C.isFlat(), cam: C.getView() }));
  } catch (_) {
    /* opcional */
  }
}
setInterval(() => {
  if (S.tab === 'map' && !mapIntro) saveMap();
}, 2500);
window.addEventListener('pagehide', () => {
  if (S.tab === 'map' && !mapIntro) saveMap();
});

/* ---------------- QR fictício ---------------- */
function qr(seed = 11, n = 25) {
  let x = seed;
  const rnd = () => (x = (x * 9301 + 49297) % 233280) / 233280;
  let d = '';
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      const inF = (c < 8 && r < 8) || (c > n - 9 && r < 8) || (c < 8 && r > n - 9);
      if (!inF && rnd() < 0.47) d += `M${c} ${r}h1v1h-1z`;
    }
  const f = (a, b) =>
    `<rect x="${a}" y="${b}" width="7" height="7" rx="1.4"/><rect x="${a + 1}" y="${b + 1}" width="5" height="5" rx=".9" fill="#fff"/><rect x="${a + 2}" y="${b + 2}" width="3" height="3" rx=".6"/>`;
  return `<svg viewBox="-1 -1 ${n + 2} ${n + 2}" class="qrcode" shape-rendering="crispEdges" fill="#1f2f57"><rect x="-1" y="-1" width="${n + 2}" height="${n + 2}" fill="#fff"/><path d="${d}"/>${f(0, 0)}${f(n - 7, 0)}${f(0, n - 7)}</svg>`;
}

/* ===== app/02-medicao.js ===== */
/* app/02-medicao.js · Google Analytics (GA4).
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). Só liga quando a produção informa o ID em config.js (ETAL_CONFIG.ga, vindo de
   ETAL_GA_ID no deploy); sem ele, nada é carregado. Mede as visitas e as inscrições nas competições, sem nome,
   matrícula ou e-mail. */
const GA_ID = /^G-[A-Z0-9]{4,}$/.test(window.ETAL_CONFIG?.ga || '') ? window.ETAL_CONFIG.ga : '';
if (GA_ID) {
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    window.dataLayer.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('set', { page_location: location.origin + '/', page_referrer: '' });
  window.gtag('config', GA_ID, {
    send_page_view: false,
    ...(new URLSearchParams(location.search).get('ga_debug') === '1' && { debug_mode: true }),
  });
  const tag = document.createElement('script');
  tag.async = true;
  tag.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(tag);
}
const medir = (evento, params = {}) => {
  if (GA_ID) window.gtag('event', evento, params);
};

let ultimaPaginaGA = '';
let ultimaAtividadeGA;
function medirTela(entry) {
  if (!GA_ID) return;
  const tela = entry.s;
  const aba = S.tab;
  const pagina = location.origin + '/' + aba + '/' + tela;
  const atividade = tela === 'activity' ? byId(entry.p?.id)?.id : undefined;
  if (pagina === ultimaPaginaGA && atividade === ultimaAtividadeGA) return;
  const contexto = { page_location: pagina, page_title: tela, page_referrer: ultimaPaginaGA };
  window.gtag('set', contexto);
  medir('page_view', { ...contexto, tela, aba });
  ultimaPaginaGA = pagina;
  ultimaAtividadeGA = atividade;
  if (atividade) medir('atividade_aberta', { atividade });
  if (tela === 'cartao' || tela === 'credential') medir('cracha_aberto');
}

/* ===== app/03-planta.js ===== */
/* app/03-planta.js · desenho da planta do bloco (SVG) usado nas fichas.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---------------- mapa ---------------- */
const isDark = () => document.documentElement.dataset.theme === 'dark';
const floorOf = (lvl) => P.floors.find((f) => f.level === lvl);
const zoneOf = (lvl, id) => floorOf(lvl).zones.find((z) => z.id === id);
const zoneName = (z) =>
  z.name
    ? z.name
    : z.roomNumber
      ? `${z.kind === 'laboratory' ? 'Lab' : z.kind === 'staff' ? 'Sala dos professores' : 'Sala'} ${z.kind === 'staff' ? '' : z.roomNumber}`.trim()
      : z.label;

/* ===== app/04-telas-base.js ===== */
/* app/04-telas-base.js · registro de telas e sobreposições, crachá, perfil e galerias.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---------------- telas ---------------- */
const Screens = {};
const Overlays = {};

const header = (title, { back = true, right = '' } = {}) => `
    <header class="bar">${back ? `<button class="iconbtn" data-act="back" aria-label="Voltar">${ic('back')}</button>` : '<span class="iconbtn ghost"></span>'}
    <h1 class="bar-title">${title}</h1>${right || '<span class="iconbtn ghost"></span>'}</header>`;

/* Perfil visual local: nunca altera os dados de identificação no SUAP/API. */
const profileLocalKey = (id) => `etal-perfil-visual:${id}`;
const profileLocal = (id) => {
  try {
    return JSON.parse(localStorage.getItem(profileLocalKey(id))) || {};
  } catch (_) {
    return {};
  }
};
const PROFILE_AVATARS = [
  'assets/community/avatar-ana.svg',
  'assets/community/avatar-lucas.svg',
  'assets/community/avatar-julia.svg',
];
let profileEditDraft = null;
let profilePhotoBusy = false;
/* O nome de exibição e a foto mudam; o nome do SUAP (ou do cadastro de visitante) e a matrícula continuam ligados à conta. */
const officialName = (p = D.person) => p.officialName || p.name;
const isGuest = (p = D.person) => p.source === 'visitante';
const linkLine = (p = D.person) =>
  `${ic('lock')}<span><b>${esc(officialName(p))}</b><small>${isGuest(p) ? 'Cadastro de visitante' : 'Nome no SUAP'} · ${isGuest(p) ? esc(p.email || p.id) : `Matrícula ${esc(p.id)}`}</small></span>`;

/* Cartão de contato: opcional, fica neste aparelho e só aparece para quem trocar contato pelo QR do crachá. */
/* O que o perfil pergunta vem do evento (painel, Ajustes, Perfil). `areas`, `langs`, `open`, `nadic`, `contato` e `bio`
   têm lugar próprio no cartão; as perguntas que o evento cria ficam em `respostas`. */
const PERFIL = M.perfil || { pedir: true, titulo: 'Monte seu perfil', texto: '', perguntas: [] };
const CARD_PROPRIAS = ['areas', 'langs', 'open', 'nadic', 'contato', 'bio'];
const CARD_PERGUNTAS = PERFIL.perguntas.filter((q) => q.id !== 'nadic' || GRUPO || q.etiquetas?.length);
const CARD_NOVAS = CARD_PERGUNTAS.filter((q) => !CARD_PROPRIAS.includes(q.id));
const cardTem = (id) => CARD_PERGUNTAS.some((q) => q.id === id);
/* Bolsista do NADIC: a logo do NADIC ao lado do nome (cartão, crachá, Início e publicações). */
const nadicSelo = (bolsista) =>
  bolsista && GRUPO
    ? `<img class="nadic-selo" src="${esc(GRUPO.logo)}" alt="Bolsista do ${esc(GRUPO.sigla)}" title="Bolsista do ${esc(GRUPO.sigla)}">`
    : '';
const souBolsista = () => !!GRUPO && cardGet()?.nadic === 'bolsista';
const CARD_NADIC = ['bolsista', 'ex', 'nao'];
const nadicOriginal = !!GRUPO && !CARD_PERGUNTAS.find((q) => q.id === 'nadic')?.etiquetas?.length;
const imagemDoEvento = (src) => (/^\/api\/marca\/logo\/[a-f0-9]{32}$/.test(src) ? esc(assetUrl(src)) : '');
const arteDoCracha = imagemDoEvento(M.cracha?.arte);
/* Onde fica cada coisa na arte, na folha de 1024 por 1440: as mesmas posições do painel e do PDF da gráfica. */
const LUGARES_CRACHA = M.cracha?.posicoes || {
  foto: { x: 512, y: 500, l: 340, forma: 'redonda' },
  nome: { x: 512, y: 790, l: 860, a: 130, cor: '#141b2b', lado: 'centro' },
  linha: { x: 512, y: 898, l: 860, a: 54, cor: '#4a5468', lado: 'centro' },
  qr: { x: 512, y: 1140, l: 280 },
};
function etiquetaDoCartao(e) {
  const cor = /^#[a-f0-9]{6}$/i.test(e.cor) ? e.cor : '#22386f';
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(cor.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const tinta = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000' : '#fff';
  const logo = imagemDoEvento(e.logo);
  return `<span class="ct-etiqueta" style="background:${cor};color:${tinta}">${logo ? `<img src="${logo}" alt="">` : ''}${esc(e.texto)}</span>`;
}
/* A resposta continua no formulário e no progresso. Só sai da lista de detalhes. */
function detalhesDoCartao(c) {
  const selos = [];
  const restantes = new Map();
  for (const q of CARD_PERGUNTAS) {
    let v = CARD_PROPRIAS.includes(q.id) ? c[q.id] : c.respostas?.[q.id];
    if (q.id === 'nadic') v = q.opcoes[CARD_NADIC.indexOf(v)];
    const separar = (valor) => {
      const e = q.etiquetas?.find((x) => x.opcao === valor);
      if (e) selos.push(etiquetaDoCartao(e));
      return !e;
    };
    restantes.set(q.id, Array.isArray(v) ? v.filter(separar) : separar(v) ? v : undefined);
  }
  const lista = (id) => restantes.get(id) ?? c[id] ?? [];
  const etiquetas = selos.length ? `<span class="ct-etiquetas">${selos.join('')}</span>` : '';
  return { etiquetas, restantes, tags: [...lista('langs'), ...lista('areas')], aberto: lista('open') };
}
const cardKey = (id) => `etal-cartao:${id}`;
const cardGet = (id = D.person.id) => {
  try {
    return JSON.parse(localStorage.getItem(cardKey(id))) || null;
  } catch (_) {
    return null;
  }
};
/* O convite para preencher o perfil abre uma vez por pessoa neste aparelho: preencheu, pulou ou só fechou, não volta.
   Dá para completar depois em Perfil. Com servidor, o perfil salvo lá também conta como preenchido. */
const cardSkipped = (id = D.person.id) => prefs.get(`etal-cartao-pulado:${id}`) === '1';
const cardSkip = (id = D.person.id) => {
  prefs.set(`etal-cartao-pulado:${id}`, '1');
  if (API) API.post('/api/eu/convite-perfil').catch(() => {}); // vale também em outro aparelho
};
const cardAsk = () =>
  PERFIL.pedir !== false && CARD_PERGUNTAS.length > 0 && S.auth && D.person.id && !cardGet() && !cardSkipped();
const cardIntro = (ms) =>
  setTimeout(() => {
    if (cardAsk() && !ov.classList.contains('open') && S.tab === 'home' && top().s !== 'cartao') {
      cardSkip();
      push('cartao', { intro: 1 });
    }
  }, ms);
/* Erro de rede vira frase em português; os do servidor já vêm explicados. */
const erroDeEnvio = (x) =>
  !x?.status || /fetch|network|load failed/i.test(x?.message || '')
    ? 'sem conexão com o servidor.'
    : x.message || 'o servidor não respondeu.';
/* Com servidor, só conta como salvo quando o servidor confirma; devolve '' ou a mensagem de erro. */
async function cardSave(v) {
  if (API) {
    try {
      await API.put('/api/eu/cartao', v);
    } catch (x) {
      return erroDeEnvio(x);
    }
  }
  try {
    localStorage.setItem(cardKey(D.person.id), JSON.stringify({ ...v, at: Date.now() }));
  } catch (_) {
    if (!API) return 'Não foi possível salvar neste aparelho. Libere espaço no navegador.';
  }
  return '';
}
/* Quanto do perfil está preenchido: o convite mostra o progresso para dar vontade de completar. */
const cardTemResposta = (v) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length);
const CARD_PARTES = CARD_PERGUNTAS.map((q) => [
  q.id,
  q.id === 'contato'
    ? (c) => !!(c.phone || c.email || c.link)
    : (c) => cardTemResposta(CARD_PROPRIAS.includes(q.id) ? c[q.id] : c.respostas?.[q.id]),
]);
const cardProgresso = (c) =>
  CARD_PARTES.length ? Math.round((CARD_PARTES.filter(([, f]) => f(c)).length / CARD_PARTES.length) * 100) : 100;
/* Fundos do crachá: o participante escolhe um e ele aparece quando mostra o crachá a alguém. */
const CRACHA_TEMAS = [
  ['', EVT],
  ['noite', 'Noite'],
  ['favo', 'Favo'],
  ['codigo', 'Código'],
  ['por-do-sol', 'Pôr do sol'],
  ['mata', 'Caatinga'],
];
const personAv = (p) =>
  p.photo
    ? `<span class="av has-photo"><img src="${esc(assetUrl(p.photo))}" alt=""></span>`
    : `<span class="av">${esc(p.initials || '?')}</span>`;
function taughtActivity(person) {
  return D.sessions.find((a) =>
    a.speakerId
      ? a.speakerId === String(person.id)
      : a.speaker && fold(a.speaker) === fold(person.officialName || person.name || ''),
  );
}
function taughtActivityCard(person) {
  const activity = taughtActivity(person);
  if (!activity) return '';
  return `<button class="speaker-offer" ${goOf(activity)}>${spAv(activity, true)}<span><small>${ic(iconeDe(activity))}${esc(activity.type)} no ${EVT}</small><b>${esc(activity.title)}</b><em>${diaMes(activity.day)} · ${activity.time}–${activity.end} · ${esc(activity.room)}</em></span>${ic('chev')}</button>`;
}
function cardPreview(c = {}, p = D.person, { own = p === D.person, taught = true } = {}) {
  const priv = !own && c.publish === false;
  if (priv) c = {};
  const nadic = !nadicOriginal ? '' : c.nadic === 'bolsista' ? 'Bolsista' : c.nadic === 'ex' ? 'Ex-bolsista' : '';
  const { etiquetas, restantes, tags, aberto } = detalhesDoCartao(c);
  const rows = [
    ['phone', c.phone],
    ['mail', c.email],
    ['link', c.link],
  ].filter(([, v]) => v);
  const extras = CARD_NOVAS.filter((q) => cardTemResposta(restantes.get(q.id))).map((q) => {
    const v = restantes.get(q.id);
    return [q.rotulo, v === true ? 'Sim' : v === false ? 'Não' : Array.isArray(v) ? v.join(', ') : v];
  });
  const nada = !extras.length && !c.bio && !tags.length && !aberto.length && !rows.length && !nadic && !etiquetas;
  const vazio = (i, t, sub) =>
    `<div class="ct-empty">${ic(i)}<span><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</span></div>`;
  return `<div class="ct-card${!own && c.publish === false ? ' off' : ''}"><i class="ct-glow"></i>
      <div class="ct-top">${personAv(p)}<div><b>${esc(p.name)}${nadicSelo(nadicOriginal && c.nadic === 'bolsista')}</b>${etiquetas}<small>${esc(p.course || p.role || '')}</small></div>${nadic ? `<span class="ct-nadic"><img src="${esc(GRUPO.logo)}" alt="${esc(GRUPO.sigla)}">${nadic}</span>` : ''}</div>
      <p class="ct-real">${ic('lock')}${p.source === 'speaker' ? `Ministrante do ${esc(EVT)}` : officialName(p) !== p.name ? esc(officialName(p)) : isGuest(p) ? 'Cadastro de visitante confirmado' : 'Nome confirmado pelo SUAP'}</p>
      ${
        priv
          ? vazio('eye', 'Perfil privado', 'Esta pessoa preferiu não mostrar os detalhes')
          : nada
            ? p.source === 'speaker'
              ? ''
              : own
                ? '<div class="ct-tags empty"><span>Seus interesses aparecem aqui</span></div>'
                : vazio('user', 'Perfil ainda não personalizado', 'Nenhuma informação extra cadastrada')
            : `
      ${c.bio ? `<p class="ct-bio">${esc(c.bio)}</p>` : ''}
      ${
        tags.length
          ? `<div class="ct-tags">${tags
              .slice(0, 8)
              .map((t) => `<span>${esc(t)}</span>`)
              .join('')}${tags.length > 8 ? `<span>+${tags.length - 8}</span>` : ''}</div>`
          : own
            ? '<div class="ct-tags empty"><span>Seus interesses aparecem aqui</span></div>'
            : ''
      }
      ${aberto.length ? `<p class="ct-open">${ic('flag')}Aberto a ${esc(aberto.join(', ').replace(/, ([^,]*)$/, ' e $1'))}</p>` : ''}
      ${extras.length ? `<dl class="ct-extras">${extras.map(([t, v]) => `<div><dt>${esc(t)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
      ${rows.length ? `<ul class="ct-rows">${rows.map(([i, v]) => `<li>${ic(i)}<span>${esc(v)}</span></li>`).join('')}</ul>` : `<p class="ct-none">${ic('contact')}${own ? 'Nenhum contato adicionado' : 'Sem contato público'}</p>`}`
      }
      ${taught ? taughtActivityCard(p) : ''}
      ${own && c.publish === false ? `<span class="ct-hidden">${ic('eye')}Oculto</span>` : ''}</div>`;
}
/* Os autores do mural chegam com o identificador público p<número>, sem o cartão. */
async function cartaoDoAutor(page, id) {
  if (!API || !/^p[0-9]+$/.test(id) || !CARD_PERGUNTAS.some((q) => q.etiquetas?.length)) return;
  try {
    const p = await API.get(`/api/pessoas/${id.slice(1)}`);
    const anterior = $('.social-card .ct-card', page);
    if (anterior) anterior.outerHTML = cardPreview(p.card || {}, p, { own: false });
  } catch (_) {
    /* Sem conexão, mantém o nome e a foto da publicação. */
  }
}
/* Perfil público de outra pessoa: dados de exemplo da comunidade ou colegas de teste. */
const otherProfile = (id) => (window.DATA.demoProfiles || {})[id] || D.peers.find((x) => x.id === id) || null;
const cardUma = (name, list, on) =>
  `<div class="ct-chips">${list.map(([v, t]) => `<label class="ct-chip"><input type="radio" name="${esc(name)}" value="${esc(v)}" ${on === v ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>`;
const cardChips = (name, list, on) =>
  `<div class="ct-chips">${list.map((v) => `<label class="ct-chip"><input type="checkbox" name="${esc(name)}" value="${esc(v)}" ${on?.includes(v) ? 'checked' : ''}><span>${esc(v)}</span></label>`).join('')}</div>`;
/* Só muda o que está na tela: o que o evento não pergunta continua como a pessoa deixou em outro. */
function cardRead(f) {
  const d = new FormData(f);
  const t = (k, n) =>
    String(d.get(k) || '')
      .trim()
      .slice(0, n);
  const c = cardGet() || {};
  const lido = {
    publish: d.get('publish') === 'on',
    phone: c.phone || '',
    email: c.email || '',
    link: c.link || '',
    nadic: c.nadic || '',
    langs: c.langs || [],
    areas: c.areas || [],
    open: c.open || [],
    bio: c.bio || '',
    tema: arteDoCracha ? c.tema || '' : t('tema', 20),
    respostas: {},
  };
  if (cardTem('contato')) Object.assign(lido, { phone: t('phone', 20), email: t('email', 80), link: t('link', 80) });
  if (cardTem('nadic')) lido.nadic = t('nadic', 10);
  if (cardTem('bio')) lido.bio = t('bio', 140);
  for (const k of ['langs', 'areas', 'open']) if (cardTem(k)) lido[k] = d.getAll(k);
  for (const q of CARD_NOVAS) {
    const k = `r-${q.id}`;
    const v = q.tipo === 'varias' ? d.getAll(k) : t(k, q.tipo === 'longo' ? 5000 : 500);
    if (!cardTemResposta(v)) continue;
    lido.respostas[q.id] = q.tipo === 'sim_nao' ? v === 's' : q.tipo === 'numero' ? Number(v) : v;
  }
  return lido;
}

function profileEditOpen() {
  if (!S.auth && !lgPending) return;
  profileEditDraft = { name: D.person.name, photo: D.person.photo || null };
  openOverlay(
    `<form class="sheet profile-editor" data-form="profile-edit" role="dialog" aria-modal="true" aria-labelledby="profile-edit-title"><i class="grab"></i><header><h2 id="profile-edit-title">Foto e nome</h2><button type="button" class="iconbtn" data-act="closeov" aria-label="Fechar edição">${ic('x')}</button></header>
      <div class="profile-edit-photo"></div><label class="btn soft community-file">${ic('image')}Escolher foto<input id="profile-photo" type="file" accept="image/jpeg,image/png,image/webp"></label>
      <div class="profile-presets" aria-label="Avatares ilustrados">${PROFILE_AVATARS.map((src, i) => `<button type="button" data-act="profile-preset" data-index="${i}" aria-label="Usar avatar ilustrado ${i + 1}"><img src="${esc(src)}" alt=""></button>`).join('')}</div>
      <button class="profile-remove" type="button" data-act="profile-remove-photo">Remover foto</button>
      <label class="field" for="profile-name"><span>Nome de exibição</span><input id="profile-name" name="name" maxlength="80" value="${esc(D.person.name)}" autocomplete="nickname" required></label>
      <div class="profile-link">${linkLine()}</div><button class="btn primary big" type="submit">Salvar alterações</button></form>`,
    'ask',
  );
  profileEditRefresh();
}
function profileEditRefresh() {
  const target = $('.profile-edit-photo', ov);
  if (!target || !profileEditDraft) return;
  target.innerHTML = `<span class="av">${profileEditDraft.photo ? `<img src="${esc(assetUrl(profileEditDraft.photo))}" alt="Prévia da foto de perfil">` : esc(D.person.initials)}</span>`;
  const save = $('[data-form="profile-edit"] button[type="submit"]', ov);
  if (save) save.disabled = profilePhotoBusy;
  const remove = $('[data-act="profile-remove-photo"]', ov);
  if (remove) remove.hidden = !profileEditDraft.photo;
}
document.addEventListener('change', async (e) => {
  if (e.target.id !== 'profile-photo' || !e.target.files?.[0] || profilePhotoBusy) return;
  const draft = profileEditDraft;
  profilePhotoBusy = true;
  profileEditRefresh();
  try {
    const photo = await readLocalPhoto(e.target.files[0], 512, true);
    if (profileEditDraft === draft && e.target.isConnected) draft.photo = photo;
  } catch (error) {
    toast(error.message || 'Não foi possível abrir essa foto.');
  } finally {
    profilePhotoBusy = false;
    profileEditRefresh();
  }
});

/* Carrosséis: navegação nativa por toque, sem avanço automático. */
const galleryPositions = {};
const communityPhotos = (p) => (p.images?.length ? p.images : p.image ? [{ src: p.image, alt: p.alt }] : []);
function communityGallery(p) {
  const photos = communityPhotos(p);
  if (!photos.length) return '';
  return `<section class="community-gallery ${photos.length > 1 ? 'multi' : 'single'}" data-gallery="${esc(p.id)}" aria-label="Fotos da publicação de ${esc(p.name)}" aria-roledescription="carrossel">
      <span class="gallery-count" aria-live="polite">1 / ${photos.length}</span>
      <div class="gallery-track" tabindex="0" aria-label="Fotos; deslize ou use as setas para navegar">${photos.map((img, i) => `<figure class="gallery-slide" role="group" aria-label="Foto ${i + 1} de ${photos.length}"><img src="${esc(img.src)}" alt="${esc(img.alt || `Foto ${i + 1} compartilhada no evento`)}" loading="lazy">${img.caption ? `<figcaption>${esc(img.caption)}</figcaption>` : ''}</figure>`).join('')}</div>
      ${photos.length > 1 ? `<div class="gallery-controls"><button type="button" class="gallery-prev" data-act="gallery-step" data-index="0" aria-label="Foto anterior">${ic('back')}</button><div class="gallery-dots">${photos.map((_, i) => `<button type="button" data-act="gallery-step" data-index="${i}" aria-label="Ver foto ${i + 1}" aria-current="${i === 0}"></button>`).join('')}</div><button type="button" class="gallery-next" data-act="gallery-step" data-index="1" aria-label="Próxima foto">${ic('arrow')}</button></div>` : ''}</section>`;
}
function mountGalleries(page) {
  page.querySelectorAll('.community-gallery').forEach((gallery) => {
    const track = $('.gallery-track', gallery);
    const slides = [...track.children];
    const key = gallery.dataset.gallery;
    const showIndex = () => {
      const stride = slides.length > 1 ? slides[1].offsetLeft - slides[0].offsetLeft : 1;
      const i = Math.min(slides.length - 1, Math.max(0, Math.round(track.scrollLeft / stride)));
      galleryPositions[key] = i;
      $('.gallery-count', gallery).textContent = `${i + 1} / ${slides.length}`;
      gallery
        .querySelectorAll('.gallery-dots button')
        .forEach((dot, n) => dot.setAttribute('aria-current', String(n === i)));
      const prev = $('.gallery-prev', gallery);
      const next = $('.gallery-next', gallery);
      if (prev) {
        prev.dataset.index = Math.max(0, i - 1);
        prev.disabled = i === 0;
      }
      if (next) {
        next.dataset.index = Math.min(slides.length - 1, i + 1);
        next.disabled = i === slides.length - 1;
      }
    };
    let frame;
    track.addEventListener(
      'scroll',
      () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(showIndex);
      },
      { passive: true },
    );
    track.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key) || e.target !== track) return;
      e.preventDefault();
      const i = Math.max(
        0,
        Math.min(slides.length - 1, (galleryPositions[key] || 0) + (e.key === 'ArrowRight' ? 1 : -1)),
      );
      track.scrollTo({ left: slides[i].offsetLeft - slides[0].offsetLeft, behavior: reduce ? 'instant' : 'smooth' });
    });
    requestAnimationFrame(() => {
      const i = Math.min(slides.length - 1, galleryPositions[key] || 0);
      track.scrollLeft = slides[i].offsetLeft - slides[0].offsetLeft;
      showIndex();
    });
  });
}

const profileShortcut = () =>
  `<button class="iconbtn profile-shortcut" data-act="tab" data-tab="profile" aria-label="Abrir perfil">${meAv()}</button>`;

/* ===== app/05-comunidade.js ===== */
/* app/05-comunidade.js · publicações, comentários, menções, chat e moderação.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---------------- comunidade (no aparelho, ou no servidor: 05-publicacoes-servidor.js) ---------------- */
const SOCIAL = window.COMMUNITY;
const COMMUNITY_KEY = SOCIAL.key;
const communityRead = () => (API ? pubEstado() : SOCIAL.read());
/* Com servidor, só o que é do aparelho passa por aqui (menções já vistas); o resto vira chamada à API. */
const communityWrite = (change) => {
  if (API) {
    try {
      change(pubEstado());
      pubGuardarVistas();
      return true;
    } catch (error) {
      toast(error.message);
      return false;
    }
  }
  try {
    SOCIAL.write(change);
    return true;
  } catch (error) {
    toast(error.message || 'Não foi possível salvar. Libere espaço no navegador.');
    return false;
  }
};
/* Publicar, comentar, curtir e denunciar: com o QR da recepção ou, com servidor, fora do horário do evento (antes do
   primeiro dia a conversa já pode começar). O chat geral é aberto a quem entrou. */
const communityPode = () => S.auth && (!!S.credAt || (API && !!PUB.v?.semCredencial));
const canModerateCommunity = () => S.auth && (API ? !!D.person.org : !!orgDe());
const communitySeeds = window.COMMUNITY.seeds;
let communityMode = 'feed';
const communityDraft = {
  post: '',
  message: '',
  comments: {},
  images: [],
  activity: '',
  day: D.now.day,
  tag: 'No evento',
  contextReady: false,
  activityManual: false,
};
let communityImageBusy = false;
const communityAuthor = () => ({
  author: String(D.person.id),
  name: D.person.name,
  initials: D.person.initials,
  photo: D.person.photo || null,
  role: D.person.course || 'Participante',
});
const communityTime = (p) =>
  p.time || new Date(p.created).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const communityAvatar = (p) => {
  const own = p.author === String(D.person.id);
  const photo = own ? D.person.photo : p.photo;
  return `<span class="community-avatar">${photo ? `<img src="${esc(assetUrl(photo))}" alt="" loading="lazy">` : esc(own ? D.person.initials : p.initials || '?')}</span>`;
};
const communityPosts = (v) => SOCIAL.posts(v);
const communityGate = () =>
  `<div class="community-gate">${ic('lock')}<span>Para participar, leia o QR Code da recepção.</span><button data-act="scan">Ler QR Code</button></div>`;
let communityDay = 'all';
let communityActivity = 'all';
let communityModFilter = 'pending';
const communityEmpty = (text) => `<p class="social-empty">${esc(text)}</p>`;
/* Quem foi achado na busca do "Marcar pessoas": qualquer participante do servidor (GET /api/pessoas?q=) ou, no /demo,
   o nome digitado. Entram na lista de quem dá para marcar, ao lado de quem já publicou. */
const communityFound = new Map();
function communityPeople(v = communityRead()) {
  const rows = [...communitySeeds, communityAuthor(), ...SOCIAL.contents(v), ...communityFound.values()];
  const people = new Map();
  const handles = new Set();
  for (const row of rows) {
    if (!row.author || people.has(String(row.author))) continue;
    const own = String(row.author) === String(D.person.id);
    const person = own ? communityAuthor() : row;
    let handle =
      row.handle ||
      SOCIAL.contents(v).find((p) => p.author === row.author && p.handle)?.handle ||
      person.name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.|\.$/g, '') ||
      'participante';
    const base = handle;
    let n = 2;
    while (handles.has(handle)) handle = `${base}.${n++}`;
    handles.add(handle);
    people.set(String(row.author), { ...person, id: String(row.author), handle });
  }
  return [...people.values()];
}
const mentionPattern = () => /(^|[^\w@])@([a-z0-9]+(?:[._-][a-z0-9]+)*)/gi;
function communityMentions(text, v = communityRead()) {
  const handles = [...String(text).matchAll(mentionPattern())].map((m) => m[2].toLowerCase());
  return communityPeople(v).filter((p) => handles.includes(p.handle));
}
function communityText(text, v) {
  const raw = String(text || '');
  const people = communityPeople(v);
  let html = '';
  let offset = 0;
  for (const match of raw.matchAll(mentionPattern())) {
    html += esc(raw.slice(offset, match.index) + match[1]);
    const person = people.find((p) => p.handle === match[2].toLowerCase());
    html += person
      ? `<button class="social-mention" data-go="communityPerson" data-id="${esc(person.id)}">@${esc(person.handle)}</button>`
      : esc(`@${match[2]}`);
    offset = match.index + match[0].length;
  }
  return html + esc(raw.slice(offset));
}
function communityMentionRows(v) {
  return SOCIAL.contents(v).filter(
    (item) =>
      !SOCIAL.hidden(v, item.target) &&
      (!item.postId || !SOCIAL.hidden(v, SOCIAL.postKey(item.postId))) &&
      (item.mentions || []).some((id) => id === String(D.person.id)) &&
      item.author !== String(D.person.id),
  );
}
const communityPersonButton = (person, inputId) =>
  `<button type="button" data-act="community-insert-mention" data-input="${esc(inputId)}" data-handle="${esc(person.handle)}">${communityAvatar(person)}<span><b>${esc(person.name)}</b><small>@${esc(person.handle)}</small></span></button>`;
let communityBuscaT = 0;
function communityBuscarPessoas(input) {
  clearTimeout(communityBuscaT);
  const q = input.value.trim();
  if (q.length < 2) return;
  communityBuscaT = setTimeout(async () => {
    try {
      if (API) {
        const lista = await API.get(`/api/pessoas?q=${encodeURIComponent(q)}`);
        lista.forEach((p) =>
          communityFound.set(`p${p.id}`, {
            author: `p${p.id}`,
            name: p.name,
            initials: p.initials,
            photo: p.photo || null,
            role: p.course || 'Participante',
          }),
        );
      } else if (window.ETAL_DEMO) {
        const nome = q.replace(/\s+/g, ' ').replace(/(^|\s)\S/g, (c) => c.toUpperCase());
        const partes = nome.split(' ');
        communityFound.set(`demo-${fold(nome)}`, {
          author: `demo-${fold(nome)}`,
          name: nome,
          initials: (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase(),
          role: 'Participante',
        });
      }
    } catch (_) {
      return; // sem rede ou limite de buscas: fica a lista de antes
    }
    if (!input.isConnected || input.value.trim() !== q) return;
    const caixa = input.closest('.social-people-picker')?.querySelector('.social-people-results');
    if (!caixa) return;
    const alvo = fold(q);
    const achados = communityPeople().filter(
      (p) => String(p.author) !== String(D.person.id) && fold(`${p.name} ${p.handle}`).includes(alvo),
    );
    caixa.innerHTML = achados.length
      ? achados.map((p) => communityPersonButton(p, 'community-post')).join('')
      : '<p class="social-empty">Ninguém com esse nome.</p>';
  }, 280);
}
/* clicar fora do "Marcar pessoas" fecha a lista */
document.addEventListener(
  'click',
  (e) => {
    document.querySelectorAll('.social-people-picker[open]').forEach((d) => {
      if (!d.contains(e.target)) d.removeAttribute('open');
    });
  },
  true,
);
function communityMentionHints(input) {
  const existing = input.parentElement.querySelector('.social-mention-hints');
  existing?.remove();
  const before = input.value.slice(0, input.selectionStart);
  const match = /(?:^|\s)@([a-z0-9._-]*)$/i.exec(before);
  if (!match) return;
  const people = communityPeople()
    .filter((p) => p.handle.startsWith(match[1].toLowerCase()))
    .slice(0, 5);
  if (!people.length) return;
  if (!input.id) input.id = 'social-mention-input';
  const list = document.createElement('div');
  list.className = 'social-mention-hints';
  list.setAttribute('aria-label', 'Sugestões de pessoas');
  list.innerHTML = people
    .map(
      (p) =>
        `<button type="button" data-act="community-insert-mention" data-input="${esc(input.id)}" data-handle="${esc(p.handle)}">${communityAvatar(p)}<span><b>${esc(p.name)}</b><small>@${esc(p.handle)}</small></span></button>`,
    )
    .join('');
  input.after(list);
}
function communityAddMention(input, handle) {
  if (!input) return;
  const cursor = input.selectionStart;
  const before = input.value.slice(0, cursor);
  const match = /(?:^|\s)@([a-z0-9._-]*)$/i.exec(before);
  const start = match ? cursor - match[1].length - 1 : cursor;
  const separator = !match && start > 0 && !/\s/.test(input.value[start - 1]) ? ' ' : '';
  input.setRangeText(`${separator}@${handle} `, start, cursor, 'end');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.parentElement.querySelector('.social-mention-hints')?.remove();
  input.focus();
}
function communityActivityCard(p) {
  const activity = byId(p.activity);
  if (!activity) return '';
  return `<button class="social-activity" data-go="activity" data-id="${esc(activity.id)}">${ic('cal')}<span><b>${esc(activity.short)}</b><small>${diaMes(activity.day)} · ${esc(activity.time)} · ${esc(activity.room)}</small></span>${ic('chev')}</button>`;
}
function communityToolbar(v) {
  if (communityMode === 'chat') return '';
  const unread = communityMentionRows(v).filter(
    (m) => !(v.mentionSeen[String(D.person.id)] || []).includes(m.target),
  ).length;
  return `<nav class="social-tabs" aria-label="Explorar publicações">${[
    ['feed', 'Feed'],
    ['wall', 'Fotos'],
    ['saved', 'Salvos'],
    ['mentions', `Menções${unread ? ` · ${unread}` : ''}`],
  ]
    .map(
      ([id, label]) =>
        `<button data-act="community-mode" data-v="${id}" aria-pressed="${communityMode === id}">${label}</button>`,
    )
    .join('')}</nav>`;
}
function communityWall(v) {
  const posts = communityPosts(v).filter(
    (p) =>
      (communityDay === 'all' || +p.day === +communityDay) &&
      (communityActivity === 'all' || p.activity === communityActivity),
  );
  const photos = posts.flatMap((p) => communityPhotos(p).map((photo, index) => ({ p, photo, index })));
  return `<div class="social-wall"><div class="social-wall-filters"><label>Dia<select data-community-filter="day"><option value="all">Todos os dias</option>${D.days.map((d) => `<option value="${d.day}" ${String(d.day) === communityDay ? 'selected' : ''}>${esc(d.week)} · ${diaMes(d.day)}</option>`).join('')}</select></label><label>Atividade<select data-community-filter="activity"><option value="all">Todas as atividades</option>${D.sessions.map((a) => `<option value="${esc(a.id)}" ${a.id === communityActivity ? 'selected' : ''}>${esc(a.short)}</option>`).join('')}</select></label></div>
      ${photos.length ? `<div class="social-photo-grid">${photos.map(({ p, photo, index }) => `<button data-act="community-photo-open" data-id="${esc(p.id)}" data-index="${index}" aria-label="Ver foto ${index + 1} da publicação de ${esc(p.name)}"><img src="${esc(photo.src)}" alt="${esc(photo.alt || 'Foto no mural')}" loading="lazy"><span>${esc(p.name.split(' ')[0])} · ${p.day ? diaMes(p.day) : '—'}</span></button>`).join('')}</div>` : communityEmpty('Nenhuma foto para estes filtros.')}</div>`;
}
function communityReportOpen(target) {
  if (!communityPode()) {
    toast('Leia o QR Code da recepção para participar.');
    return;
  }
  const v = communityRead();
  if (!SOCIAL.find(v, target) || SOCIAL.hidden(v, target)) {
    toast('Este conteúdo não está mais disponível.');
    return;
  }
  openOverlay(
    `<form class="sheet social-report" data-form="community-report" data-target="${esc(target)}" role="dialog" aria-modal="true" aria-labelledby="social-report-title"><i class="grab"></i><header><h2 id="social-report-title">Denunciar conteúdo</h2><button class="iconbtn" type="button" data-act="closeov" aria-label="Fechar denúncia">${ic('x')}</button></header><label class="field">Motivo<select name="reason" required><option value="">Selecione o motivo</option>${SOCIAL.reasons.map((r) => `<option>${esc(r)}</option>`).join('')}</select></label><label class="field">Detalhes<textarea name="detail" rows="3" maxlength="500" placeholder="Conte o que a equipe precisa saber (opcional)"></textarea></label><p class="community-muted">${API ? 'A denúncia vai para a organização revisar. Quem publicou não fica sabendo quem denunciou.' : 'A denúncia fica neste navegador para revisão da organização.'}</p><button class="btn primary big" type="submit">Enviar denúncia</button></form>`,
    'ask',
  );
}
Screens.communityPerson = ({ id }) => {
  const v = communityRead();
  const person = communityPeople(v).find((p) => p.id === id);
  if (!person) return { html: `${header('Participante')}${communityEmpty('Este perfil não está disponível.')}` };
  const posts = communityPosts(v).filter((p) => p.author === person.id);
  const own = person.id === String(D.person.id);
  const prof = own ? null : otherProfile(person.id);
  const card = own ? cardGet() || {} : prof?.card || {};
  const who = own ? D.person : { ...person, ...(prof || {}), name: person.name, photo: person.photo };
  return {
    mount: own ? undefined : (page) => cartaoDoAutor(page, person.id),
    html: `${header(own ? 'Seu perfil' : 'Participante')}<div class="pad social-card">${cardPreview(card, who, { own })}<div class="social-card-acts">${own ? `<button class="btn soft" data-go="cartao">${ic('pencil')}Editar perfil</button>` : communityPode() ? `<button class="btn soft" data-act="community-mention-person" data-id="${esc(person.id)}">${ic('contact')}Marcar na publicação</button>` : ''}</div></div><div class="community-feed">${posts.map((p) => communityPost(p, v)).join('') || communityEmpty('Ainda não há publicações.')}</div>`,
  };
};
Screens.orgCommunity = () =>
  canModerateCommunity()
    ? {
        html: `${header('Moderação')}<div class="pad">${orgDe() || D.person.org ? `<button class="oq-atalho" data-go="orgQrs">${ic('qr')}<span><b>QR Codes das salas</b><small>Para quando o impresso rasga ou não lê</small></span>${ic('chev')}</button>` : ''}${SOCIAL.moderationHTML(communityRead(), communityModFilter)}</div>`,
      }
    : semAcesso();

function communityPost(p, v, detail = false) {
  const liked = (v.likes[p.id] || []).includes(String(D.person.id));
  const comments = SOCIAL.comments(v, p.id);
  const bookmarked = (v.bookmarks[String(D.person.id)] || []).includes(p.id);
  return `<article class="community-post">
      <header><button class="social-who" data-go="communityPerson" data-id="${esc(String(p.author))}" aria-label="Ver perfil">${communityAvatar(p)}</button><div><b data-go="communityPerson" data-id="${esc(String(p.author))}">${esc(p.author === String(D.person.id) ? D.person.name : p.name)}${nadicSelo(p.author === String(D.person.id) ? souBolsista() : p.nadic)}</b><small>${esc(p.role)} · ${esc(communityTime(p))}</small></div>${p.author === String(D.person.id) || canModerateCommunity() ? `<button class="iconbtn social-delete-button" data-act="community-delete" data-id="${esc(p.id)}" aria-label="${p.author === String(D.person.id) ? 'Excluir minha publicação' : `Excluir publicação de ${esc(p.name)}`}" title="Excluir publicação">${ic('trash')}</button>` : `<button class="iconbtn social-report-button" data-act="community-report" data-target="${esc(SOCIAL.postKey(p.id))}" aria-label="Denunciar publicação">${ic('flag')}</button>`}</header>
      ${p.text ? `<p class="community-text">${communityText(p.text, v)}</p>` : ''}
      ${communityActivityCard(p)}
      ${communityGallery(p)}
      <footer><button class="${liked ? 'liked' : ''}" data-act="community-like" data-id="${esc(p.id)}" aria-pressed="${liked}" aria-label="Curtir publicação de ${esc(p.name)}">${ic('heart')}<span>${(p.likes || 0) + (v.likes[p.id] || []).length}</span></button><button data-go="communityPost" data-id="${esc(p.id)}">${ic('chat')}<span>${comments.length ? `${comments.length} comentário${comments.length === 1 ? '' : 's'}` : 'Comentar'}</span></button><button class="social-save ${bookmarked ? 'on' : ''}" data-act="community-save" data-id="${esc(p.id)}" aria-pressed="${bookmarked}" aria-label="${bookmarked ? 'Remover dos salvos' : 'Salvar publicação'}">${ic('bookmark')}</button></footer>
      ${
        detail
          ? `<section class="community-comments"><h2>Comentários</h2>${comments.length ? comments.map((c) => `<div class="community-comment"><button class="social-who" data-go="communityPerson" data-id="${esc(String(c.author))}" aria-label="Ver perfil">${communityAvatar(c)}</button><div><b data-go="communityPerson" data-id="${esc(String(c.author))}">${esc(c.author === String(D.person.id) ? D.person.name : c.name)}</b><p class="community-text">${communityText(c.text, v)}</p></div><button class="iconbtn social-report-button" data-act="community-report" data-target="${esc(SOCIAL.commentKey(p.id, c.id))}" aria-label="Denunciar comentário">${ic('flag')}</button></div>`).join('') : '<p class="community-muted">Comece essa conversa.</p>'}
      ${communityPode() ? `<form data-form="community-comment" data-id="${esc(p.id)}" class="community-reply"><label class="sr-only" for="community-reply">Seu comentário</label><textarea id="community-reply" name="text" data-community-draft="comment" data-id="${esc(p.id)}" maxlength="1000" rows="2" placeholder="Escreva um comentário…" required>${esc(communityDraft.comments[p.id] || '')}</textarea><button class="iconbtn" type="submit" aria-label="Enviar comentário">${ic('arrow')}</button></form>` : communityGate()}</section>`
          : ''
      }
    </article>`;
}
Screens.community = () => {
  const v = communityRead();
  const chat = communityMode === 'chat';
  return {
    html: `<header class="community-bar"><div class="community-brand">${mark('mark xs')}<h1>${chat ? 'Chat geral' : 'Publicações'}</h1></div><div class="hd-acts"><button class="iconbtn ${chat ? 'on' : ''}" data-act="community-mode" data-v="${chat ? 'feed' : 'chat'}" aria-label="${chat ? 'Voltar às publicações' : 'Abrir chat geral'}" aria-pressed="${chat}">${ic(chat ? 'list' : 'chat')}</button>${profileShortcut()}</div></header>

      ${communityToolbar(v)}
      ${
        chat
          ? `<div class="community-chat"><div class="community-messages" role="log" aria-label="Mensagens do chat geral">${SOCIAL.messages(
              v,
            )
              .map(
                (m) =>
                  `<div class="community-message ${m.author === String(D.person.id) ? 'mine' : ''}"><div class="community-chat-author"><button class="social-who" data-go="communityPerson" data-id="${esc(String(m.author))}" aria-label="Ver perfil">${communityAvatar(m)}</button><b data-go="communityPerson" data-id="${esc(String(m.author))}">${esc(m.author === String(D.person.id) ? D.person.name : m.name)}</b><button class="iconbtn social-report-button" data-act="community-report" data-target="${esc(SOCIAL.messageKey(m.id))}" aria-label="Denunciar mensagem">${ic('flag')}</button></div><p class="community-text">${communityText(m.text, v)}</p><time>${esc(communityTime(m))}</time></div>`,
              )
              .join('')}</div>
      ${S.auth ? `<form data-form="community-message" class="community-reply community-chat-form"><label class="sr-only" for="community-message">Sua mensagem</label><textarea id="community-message" data-community-draft="message" name="text" rows="2" maxlength="1000" placeholder="Mande um oi para a galera…" required>${esc(communityDraft.message)}</textarea><button class="iconbtn" type="submit" aria-label="Enviar mensagem">${ic('arrow')}</button></form>` : communityGate()}</div>`
          : communityMode === 'wall'
            ? communityWall(v)
            : communityMode === 'mentions'
              ? `<div class="social-mentions">${
                  communityMentionRows(v)
                    .map(
                      (item) =>
                        `<button class="social-mention-row" data-act="community-mention-open" data-target="${esc(item.target)}">${communityAvatar(item)}<span><b>${esc(item.name)} marcou você</b><small>${esc(item.type)} · ${esc(item.text.slice(0, 110))}</small></span>${ic('chev')}</button>`,
                    )
                    .join('') || communityEmpty('Quando alguém marcar você, a menção aparece aqui.')
                }</div>`
              : `<div class="community-feed">${communityMode === 'feed' && communityPode() ? `<div class="community-start"><button class="community-start-text" data-act="community-compose">${meAv()}<span>Compartilhe algo do evento…</span></button><div class="community-start-actions"><button data-act="community-compose" data-photo="1">${ic('image')}Foto / imagem</button><button data-act="community-compose">${ic('plus')}Publicar</button></div></div>` : communityMode === 'feed' ? communityGate() : ''}${(() => {
                  const posts = communityPosts(v).filter(
                    (p) => communityMode !== 'saved' || (v.bookmarks[String(D.person.id)] || []).includes(p.id),
                  );
                  return (
                    posts.map((p) => communityPost(p, v)).join('') ||
                    communityEmpty(
                      communityMode === 'saved'
                        ? 'Salve publicações pelo marcador para encontrá-las aqui.'
                        : 'Ainda não há publicações.',
                    )
                  );
                })()}</div>`
      }`,
    mount(el) {
      if (chat) $('.community-chat-form', el)?.scrollIntoView({ block: 'end' });
    },
  };
};
Screens.communityPost = ({ id }) => {
  const v = communityRead();
  const p = communityPosts(v).find((x) => x.id === id);
  return {
    html: `${header('Publicação')}<div class="community-feed">${p ? communityPost(p, v, true) : '<p class="community-muted">Esta publicação foi excluída.</p>'}</div>`,
  };
};
/* depois de publicar, comentar ou mandar mensagem: limpa o rascunho e volta */
function communityLimparRascunho(kind, postId, aviso) {
  if (kind === 'community-post') {
    communityDraft.post = '';
    communityDraft.cursor = 0;
    communityDraft.images = [];
    communityDraft.activity = '';
    communityDraft.day = D.now.day;
    communityDraft.tag = 'No evento';
    communityDraft.contextReady = false;
    communityDraft.activityManual = false;
    communityMode = 'feed';
    navBack();
    toast(aviso);
  } else {
    if (kind === 'community-message') communityDraft.message = '';
    else delete communityDraft.comments[postId];
    rerender();
  }
}
const communityCheckinKey = () => `etal-atividade-atual:${D.person.id}`;
function communityCheckin(id) {
  if (byId(id)?.type !== 'Credenciamento') store.set(communityCheckinKey(), { id, at: Date.now() });
}
function prepareCommunityContext() {
  if (communityDraft.contextReady) return;
  const context = SOCIAL.currentActivity({
    sessions: D.sessions,
    day: D.now.day,
    time: D.now.time,
    saved: [...S.saved],
    present: S.present,
    lastCheckin: store.get(communityCheckinKey()),
  });
  communityDraft.activity = context?.activity.id || '';
  communityDraft.day = context?.activity.day || D.now.day;
  communityDraft.contextReason = context?.reason || '';
  communityDraft.contextReady = true;
}
function updateComposerState() {
  const button = $('.page:not(.leaving) .compose-submit');
  if (button) button.disabled = communityImageBusy || (!communityDraft.post.trim() && !communityDraft.images.length);
  const counter = $('#compose-count');
  if (counter) counter.textContent = `${communityDraft.post.length}/2000`;
}
Screens.communityCompose = () => {
  prepareCommunityContext();
  const activity = byId(communityDraft.activity);
  const canPost = !communityImageBusy && (communityDraft.post.trim() || communityDraft.images.length);
  return {
    html: `${header('Nova publicação', { right: communityPode() ? `<button class="compose-submit" type="submit" form="community-post-form" ${canPost ? '' : 'disabled'}>Publicar</button>` : '' })}
      <div class="community-compose">${
        communityPode()
          ? `<form id="community-post-form" class="post-editor" data-form="community-post">
        <div class="community-identity">${meAv()}<div><b>${esc(D.person.name)}</b><small>${esc(D.event?.name || EVT)}</small></div></div>
        <details class="compose-context"><summary>${ic(activity ? 'pin' : 'cal')}<span><b>${esc(activity?.short || 'Adicionar atividade')}</b><small>${activity ? `${diaMes(activity.day)} · ${esc(activity.room)}` : 'Opcional'}${activity && communityDraft.contextReason === 'qr' ? ' · Check-in realizado' : activity && communityDraft.contextReason === 'agenda' ? ' · Na sua agenda agora' : ''}</small></span>${ic('chev')}</summary>
          <div class="compose-context-fields"><label>Atividade<select name="activity" data-community-draft="activity"><option value="">Sem atividade vinculada</option>${D.sessions
            .filter((a) => a.type !== 'Credenciamento')
            .map(
              (a) =>
                `<option value="${esc(a.id)}" ${communityDraft.activity === a.id ? 'selected' : ''}>${esc(a.short)} · ${diaMes(a.day)}</option>`,
            )
            .join('')}</select></label>
          <div class="compose-secondary"><label>Dia<select name="day" data-community-draft="day" ${activity ? 'disabled' : ''}>${D.days.map((d) => `<option value="${d.day}" ${+communityDraft.day === d.day ? 'selected' : ''}>${d.day} de ${d.mesLongo || 'novembro'}</option>`).join('')}</select></label><label>Assunto<select name="tag" data-community-draft="tag">${['No evento', 'Conexões', 'Projetos', 'Dicas'].map((t) => `<option ${communityDraft.tag === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div></div>
        </details>
        <div class="compose-writing"><label class="sr-only" for="community-post">Texto da publicação</label><textarea id="community-post" name="text" data-community-draft="post" rows="6" maxlength="2000" placeholder="Como está sendo o seu ETAL?">${esc(communityDraft.post)}</textarea><small id="compose-count">${communityDraft.post.length}/2000</small></div>
        ${communityDraft.images.length ? `<div class="community-upload-grid">${communityDraft.images.map((img, i) => `<div class="community-upload"><img src="${esc(img.src)}" alt="Prévia da foto ${i + 1}"><button type="button" data-act="community-remove-image" data-index="${i}" aria-label="Remover foto ${i + 1}">${ic('x')}</button><details class="compose-photo-alt"><summary>Descrição da foto</summary><label class="sr-only" for="image-alt-${i}">Descrição da foto ${i + 1}</label><input id="image-alt-${i}" name="${i ? `alt-${i}` : 'alt'}" data-image-alt="${i}" maxlength="240" value="${esc(img.alt || '')}" placeholder="O que aparece nesta foto?"></details></div>`).join('')}</div>` : ''}
        <div class="compose-tools">${communityDraft.images.length < 6 ? `<label class="compose-tool compose-file">${ic('image')}<span>Fotos</span><input type="file" id="community-image" aria-label="Adicionar fotos" accept="image/jpeg,image/png,image/webp" multiple></label>` : ''}
          <details class="social-people-picker compose-mentions"><summary>${ic('contact')}Marcar pessoas</summary><div class="compose-people-panel"><label class="sr-only" for="community-people-search">Buscar participante</label><input id="community-people-search" placeholder="Buscar participante"><div class="social-people-results">${communityPeople()
            .map(
              (person) =>
                `<button type="button" data-act="community-insert-mention" data-input="community-post" data-handle="${esc(person.handle)}">${communityAvatar(person)}<span><b>${esc(person.name)}</b><small>@${esc(person.handle)}</small></span></button>`,
            )
            .join(
              '',
            )}</div></div></details><small class="compose-photo-count">${communityDraft.images.length}/6 fotos</small>
        </div>
      </form>`
          : communityGate()
      }</div>`,
    mount: (page) => {
      updateComposerState();
      const input = $('#community-post', page);
      if (input) {
        const cursor = Math.min(communityDraft.cursor ?? input.value.length, input.value.length);
        input.setSelectionRange(cursor, cursor);
      }
    },
  };
};
document.addEventListener('input', (e) => {
  if (e.target.hasAttribute('data-image-alt')) {
    const img = communityDraft.images[+e.target.dataset.imageAlt];
    if (img) img.alt = e.target.value;
    return;
  }
  if (e.target.id === 'community-people-search') {
    const q = e.target.value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    e.target
      .closest('.social-people-picker')
      .querySelectorAll('[data-handle]')
      .forEach((button) => {
        button.hidden = !button.textContent
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .includes(q);
      });
    communityBuscarPessoas(e.target);
    return;
  }
  if (e.target.matches('textarea[data-community-draft]')) communityMentionHints(e.target);
  const k = e.target.dataset.communityDraft;
  if (!k) return;
  if (k === 'comment') communityDraft.comments[e.target.dataset.id] = e.target.value;
  else communityDraft[k] = e.target.value;
  if (k === 'post') {
    communityDraft.cursor = e.target.selectionStart;
    updateComposerState();
  }
});
document.addEventListener('change', (e) => {
  const f = e.target.dataset.communityFilter;
  if (f === 'day') {
    communityDay = e.target.value;
    rerender();
  }
  if (f === 'activity') {
    communityActivity = e.target.value;
    rerender();
  }
  if (e.target.dataset.communityDraft === 'activity') {
    communityDraft.activity = e.target.value;
    communityDraft.activityManual = true;
    communityDraft.contextReason = '';
    const activity = byId(e.target.value);
    if (activity) communityDraft.day = activity.day;
    rerender();
  }
  if (e.target.dataset.communityDraft === 'day') communityDraft.day = +e.target.value;
});
async function readLocalPhoto(file, size = 1200, square = false) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024)
    throw new Error('Escolha uma foto JPG, PNG ou WebP de até 10 MB.');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = square ? size : Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = square ? size : Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (square) {
    const side = Math.min(bitmap.width, bitmap.height);
    ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  } else ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.78);
}
document.addEventListener('change', async (e) => {
  if (e.target.id !== 'community-image') return;
  const files = [...(e.target.files || [])];
  if (!files.length || communityImageBusy) return;
  const available = 6 - communityDraft.images.length;
  if (files.length > available) {
    toast(`Você pode adicionar mais ${available} foto${available === 1 ? '' : 's'}.`);
    e.target.value = '';
    return;
  }
  communityImageBusy = true;
  updateComposerState();
  const owner = String(D.person.id);
  e.target.disabled = true;
  try {
    const photos = [];
    for (const file of files) photos.push({ src: await readLocalPhoto(file), alt: '' });
    if (!S.auth || String(D.person.id) !== owner) return;
    communityDraft.images.push(...photos);
    if (top().s === 'communityCompose') rerender();
  } catch (error) {
    toast(error.message || 'Não foi possível abrir essa foto. Tente outra.');
  } finally {
    communityImageBusy = false;
    e.target.disabled = false;
    e.target.value = '';
    updateComposerState();
  }
});
window.addEventListener('storage', (e) => {
  if (e.key === COMMUNITY_KEY && S.auth && (S.tab === 'community' || top().s === 'orgCommunity')) rerender();
});

/* ===== app/05-publicacoes-servidor.js ===== */
/* app/05-publicacoes-servidor.js · publicações com servidor.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* Com API, as publicações vêm de /api/publicacoes no mesmo formato do community.js (as telas não mudam) e cada ação
   vira uma chamada ao servidor. Sem API, nada daqui roda: tudo fica no aparelho, como na demonstração.
   Ao vivo: o servidor avisa só o número da versão; o app busca de novo apenas se a versão mudou e se a tela de
   publicações estiver aberta (senão, quando ela abrir), com um atraso aleatório para os celulares não pedirem juntos. */
const PUB = { v: null, dono: null, buscando: null, deNovo: false, velho: false, timer: 0, em: 0 };
if (API) SOCIAL.usarServidor({ exemplos: DEMO });
/* /demo com servidor: as publicações e a mensagem de exemplo aparecem junto com as de verdade. Elas não existem no
   servidor, então curtir, salvar, comentar, denunciar e moderar nelas fica neste aparelho. */
const PUB_EXEMPLOS = 'etal-exemplos-demo';
const pubExemplo = (id) => DEMO && SOCIAL.seeds.some((p) => p.id === id);
function pubAlvoExemplo(alvo) {
  const [tipo, id] = String(alvo).split(':');
  return tipo === 'message' ? DEMO && SOCIAL.seedMessages.some((m) => m.id === id) : pubExemplo(id);
}
function pubExemplos() {
  try {
    return {
      likes: {},
      bookmarks: {},
      comments: {},
      moderation: {},
      ...JSON.parse(localStorage.getItem(PUB_EXEMPLOS)),
    };
  } catch (_) {
    return { likes: {}, bookmarks: {}, comments: {}, moderation: {} };
  }
}
function pubExemplosAplicar(v) {
  if (!DEMO || !v) return;
  const ex = pubExemplos();
  const me = String(D.person.id);
  for (const p of SOCIAL.seeds) {
    v.likes[p.id] = ex.likes[p.id] || [];
    v.comments[p.id] = ex.comments[p.id] || [];
  }
  v.bookmarks[me] = [...(v.bookmarks[me] || []).filter((id) => !pubExemplo(id)), ...(ex.bookmarks[me] || [])];
  for (const [alvo, m] of Object.entries(ex.moderation)) if (pubAlvoExemplo(alvo)) v.moderation[alvo] = m;
}
function pubExemplosMudar(change) {
  const ex = pubExemplos();
  change(ex, String(D.person.id));
  try {
    localStorage.setItem(PUB_EXEMPLOS, JSON.stringify(ex));
  } catch (_) {
    /* sem armazenamento: vale até recarregar */
  }
  pubExemplosAplicar(PUB.v);
  rerender();
}
const PUB_TELAS = ['communityPost', 'communityPerson', 'orgCommunity', 'communityCompose'];
const pubNaTela = () => S.auth && (S.tab === 'community' || PUB_TELAS.includes(top().s));
const pubVistasKey = () => `etal-mencoes-vistas:${D.person.id}`;
const pubVazio = () => ({
  versao: 0,
  posts: [],
  messages: [],
  comments: {},
  likes: {},
  bookmarks: {},
  reports: [],
  moderation: {},
  audit: [],
  mentionSeen: {},
});
/* o que a tela lê (communityRead): o último estado do servidor, e busca se ainda não tem ou se ficou velho */
function pubEstado() {
  if (PUB.dono !== D.person.id) {
    PUB.v = null;
    PUB.dono = D.person.id;
  }
  /* também confere com a tela aberta, caso um aviso ao vivo se perca: a cada 20 s, ou a cada 60 s sem conexão
     contínua (Vercel). Com a mesma versão, o servidor responde só "igual" */
  if (!PUB.v || PUB.velho || Date.now() - PUB.em > (window.ETAL_CONFIG?.vivo === 'consulta' ? 60000 : 20000)) {
    PUB.velho = false;
    pubCarregar();
  }
  return PUB.v || pubVazio();
}
/* menções já vistas ficam no aparelho (não precisam ir ao servidor) */
function pubGuardarVistas() {
  try {
    localStorage.setItem(pubVistasKey(), JSON.stringify(PUB.v?.mentionSeen[String(D.person.id)] || []));
  } catch (_) {
    /* opcional */
  }
}
const pubDigitando = () => document.activeElement?.matches?.('textarea, input, select');
function pubCarregar() {
  if (!API || !S.auth) return Promise.resolve();
  if (PUB.buscando) {
    PUB.deNovo = true;
    return PUB.buscando;
  }
  PUB.em = Date.now();
  const versao = PUB.v ? `?versao=${PUB.v.versao}` : '';
  PUB.buscando = API.get('/api/publicacoes' + versao)
    .then((v) => {
      if (v.igual) {
        if (PUB.v && PUB.v.semCredencial !== v.semCredencial) {
          PUB.v.semCredencial = v.semCredencial;
          if (pubNaTela() && !pubDigitando() && !ov.classList.contains('open')) rerender();
        }
        return;
      }
      for (const p of v.posts) for (const img of p.images || []) img.src = API.url(img.src);
      let vistas = [];
      try {
        vistas = JSON.parse(localStorage.getItem(pubVistasKey())) || [];
      } catch (_) {
        /* sem armazenamento */
      }
      v.mentionSeen = { [String(D.person.id)]: vistas };
      pubExemplosAplicar(v);
      PUB.v = v;
      if (pubNaTela() && !pubDigitando() && !ov.classList.contains('open')) rerender();
    })
    .catch((e) => {
      if (pubNaTela()) toast(e.status ? e.message : 'Sem internet: as publicações aparecem quando a conexão voltar.');
    })
    .finally(() => {
      PUB.buscando = null;
      if (PUB.deNovo) {
        PUB.deNovo = false;
        pubCarregar();
      }
    });
  return PUB.buscando;
}
/* aviso ao vivo do servidor: { versao } */
function pubAviso(d) {
  if (!PUB.v || d.versao === PUB.v.versao) return;
  if (!pubNaTela()) {
    PUB.velho = true;
    return;
  }
  clearTimeout(PUB.timer);
  PUB.timer = setTimeout(pubCarregar, 500 + Math.random() * 2500);
}
/* uma ação no servidor: avisa o erro; depois busca o estado novo (a resposta do servidor é quem manda) */
async function pubFazer(promessa) {
  try {
    const r = await promessa;
    await pubCarregar();
    return r || true;
  } catch (e) {
    toast(e.message);
    await pubCarregar();
    return null;
  }
}
const pubIdDoAlvo = (alvo) => String(alvo).split(':').pop();
/* curtir e salvar mudam na hora na tela; se o servidor recusar, o estado volta na próxima busca */
function pubAlternar(lista, id) {
  return lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id];
}
function pubCurtir(id) {
  const me = String(D.person.id);
  if (pubExemplo(id)) {
    pubExemplosMudar((ex) => (ex.likes[id] = pubAlternar(ex.likes[id] || [], me)));
    return;
  }
  if (PUB.v) PUB.v.likes[id] = pubAlternar(PUB.v.likes[id] || [], me);
  rerender();
  pubFazer(API.post(`/api/publicacoes/${encodeURIComponent(id)}/curtir`));
}
function pubSalvar(id) {
  const me = String(D.person.id);
  let salvou = false;
  if (pubExemplo(id)) {
    pubExemplosMudar((ex) => {
      salvou = !(ex.bookmarks[me] || []).includes(id);
      ex.bookmarks[me] = pubAlternar(ex.bookmarks[me] || [], id);
    });
    toast(salvou ? 'Publicação salva' : 'Removida dos salvos');
    return;
  }
  if (PUB.v) {
    const antes = PUB.v.bookmarks[me] || [];
    salvou = !antes.includes(id);
    PUB.v.bookmarks[me] = pubAlternar(antes, id);
  }
  rerender();
  toast(salvou ? 'Publicação salva' : 'Removida dos salvos');
  pubFazer(API.post(`/api/publicacoes/${encodeURIComponent(id)}/salvar`));
}
async function pubApagar(id) {
  if (pubExemplo(id)) {
    pubExemplosMudar((ex) => (ex.moderation[SOCIAL.postKey(id)] = { hidden: true }));
    if (top().s === 'communityPost') navBack();
    toast('Publicação tirada do ar (fica no histórico da moderação)');
    return;
  }
  const r = await pubFazer(API.del(`/api/publicacoes/${encodeURIComponent(id)}`));
  if (!r) return;
  if (top().s === 'communityPost') navBack();
  else rerender();
  toast(r.resultado === 'oculta' ? 'Publicação tirada do ar (fica no histórico da moderação)' : 'Publicação excluída');
}
async function pubModerar(alvo, acao, nota) {
  if (pubAlvoExemplo(alvo)) {
    if (acao !== 'dismiss') pubExemplosMudar((ex) => (ex.moderation[alvo] = { hidden: acao === 'hide' }));
    toast('Revisão salva');
    return;
  }
  if (await pubFazer(API.post('/api/publicacoes/moderar', { alvo, acao, nota }))) {
    rerender();
    toast('Revisão salva');
  }
}
async function pubDenunciar(alvo, motivo, detalhe) {
  if (pubAlvoExemplo(alvo)) {
    closeOverlay(() => toast('Denúncia registrada para revisão'));
    return;
  }
  const r = await pubFazer(
    API.post(`/api/publicacoes/${encodeURIComponent(pubIdDoAlvo(alvo))}/denunciar`, { motivo, detalhe }),
  );
  if (r)
    closeOverlay(() =>
      toast(
        r.oculta ? 'Denúncia enviada. O conteúdo saiu do ar até a revisão.' : 'Denúncia enviada para a organização',
      ),
    );
}
/* publicação, comentário ou mensagem; devolve true se o servidor aceitou */
let pubEnviando = false;
async function pubEnviar(kind, text, postId) {
  if (pubEnviando) return false;
  const mencoes = communityMentions(text).map((p) => p.id);
  if (kind === 'community-comment' && pubExemplo(postId)) {
    const novo = { ...communityAuthor(), id: SOCIAL.uid(), created: Date.now(), text, mentions: mencoes };
    pubExemplosMudar((ex) => (ex.comments[postId] = [...(ex.comments[postId] || []), novo]));
    return true;
  }
  pubEnviando = true;
  const botao = $('.page:not(.leaving) .compose-submit');
  if (botao) botao.disabled = true;
  try {
    const pedido =
      kind === 'community-post'
        ? API.post('/api/publicacoes', {
            texto: text,
            atividade: byId(communityDraft.activity)?.id || null,
            dia: byId(communityDraft.activity)?.day || +communityDraft.day || D.now.day,
            assunto: communityDraft.tag,
            mencoes,
            fotos: communityDraft.images.map((img) => ({ dados: img.src, alt: img.alt || '' })),
          })
        : kind === 'community-message'
          ? API.post('/api/publicacoes/mensagens', { texto: text, mencoes })
          : API.post(`/api/publicacoes/${encodeURIComponent(postId)}/comentarios`, { texto: text, mencoes });
    return !!(await pubFazer(pedido));
  } finally {
    pubEnviando = false;
    if (botao) botao.disabled = false;
  }
}

/* ===== app/06-entrada.js ===== */
/* app/06-entrada.js · entrada pelo crachá: SUAP, visitante e abertura do app.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---------------- entrada: o crachá ----------------
     Um crachá em branco pendurado no cordão. Enquanto a pessoa digita, os dados aparecem nele; ao entrar,
     o cartão vira e mostra o crachá preenchido. Para abrir o app, puxa-se o crachá para baixo e a tela desce.
     Padrão dos apps de evento: o ingresso é um QR no app (Web Summit) e a conta serve ao credenciamento (Doity). */
const guestSaved = () => {
  try {
    return JSON.parse(localStorage.getItem('etal-visitante'));
  } catch (_) {
    return null;
  }
};
const GUEST_KINDS = [
  ['estudante', 'Estudante'],
  ['professor', 'Professor(a)'],
  ['profissional', 'Profissional'],
  ['comunidade', 'Comunidade'],
];
let lgPending = null;
let lgPhys = null;

function suapFields() {
  /* /demo: ambiente de teste, sem servidor; não pede (nem envia) a senha do SUAP */
  if (window.ETAL_DEMO)
    return `<div class="login-form">
        <p class="lg-nota">Ambiente de demonstração: dados de exemplo, nada vai para o servidor nem para o SUAP.</p>
        <button class="btn primary big" type="button" data-act="demo"><span>Entrar com dados de exemplo</span></button>
      </div>`;
  /* A matrícula e a senha só aparecem quando a página do SUAP (OAuth) não está cadastrada ou não respondeu. */
  const reserva =
    API && suapReserva
      ? `<p class="lg-nota">A página do ${LOGIN.nome} não respondeu. Entre com a matrícula e a senha.</p>`
      : '';
  /* Outras instituições com SUAP (login.outras): a pessoa escolhe de onde é antes da matrícula. */
  const outras = LOGIN.outras || [];
  const onde = outras.length
    ? `<label class="field" for="linst"><span>Instituição</span><select id="linst">${[{ sigla: INST.sigla, nome: INST.nome }, ...outras].map((o) => `<option value="${esc(o.sigla)}">${esc(o.nome || o.sigla)}</option>`).join('')}</select></label>`
    : '';
  return `<form class="login-form" data-form="login" novalidate>
        ${reserva}${onde}<label class="field" for="mat"><span>Matrícula</span><input id="mat" inputmode="numeric" autocomplete="username" placeholder="Sua matrícula do ${LOGIN.nome}" required></label>
        <label class="field" for="pwd"><span>Senha</span><div class="pwd"><input id="pwd" type="password" autocomplete="current-password" placeholder="A mesma senha do ${LOGIN.nome}" required><button type="button" class="iconbtn sm" data-act="togglepwd" aria-label="Mostrar senha">${ic('eye')}</button></div></label>
        <p class="lg-err" id="lgerr" role="alert" hidden></p>
        <button class="btn primary big" type="submit"><span>Entrar com o ${LOGIN.nome}</span><i class="spin"></i></button>
${API ? '' : '<button class="btn ghost" type="button" id="lgdemo" data-act="demo" hidden>Entrar com dados de exemplo</button>'}
        ${voltarBtn()}
      </form>`;
}
/* Uma forma de entrar aparece se está ligada na marca e, com servidor, se o servidor diz que está pronta. Sem servidor
   (protótipo), aparece para mostrar como fica, e o toque só avisa que é exemplo. */
const pronto = (m) => !!METODOS[m] && (!API || !METODOS_SERVIDOR || !!METODOS_SERVIDOR[m]);
const NOME_EXTERNO = { microsoft: 'Microsoft', sigaa: 'SIGAA', cafe: 'CAFe' };
const nomeExterno = (m) => METODOS_SERVIDOR?.nomes?.[m] || LOGIN.provedores?.[m]?.nome || NOME_EXTERNO[m];
/* Só a palavra da logo, na cor do texto: o slogan embaixo dela não se lê num botão. */
const SUAP_NOME =
  '<svg class="suap-nome" viewBox="0 0 3476 1742" role="img" aria-label="SUAP" fill="currentColor"><g transform="translate(0 1804) scale(.5 -.5)"><path d="M643 3605 c-44 -2 -97 -10 -149 -23 -13 -4 -26 -7 -29 -8 -20 -6 -26 -8 -40 -14 -148 -54 -263 -154 -323 -281 -10 -21 -11 -24 -16 -35 -26 -65 -38 -138 -35 -213 1 -32 2 -42 7 -68 28 -144 134 -270 307 -366 41 -23 109 -55 158 -74 240 -92 318 -145 362 -245 16 -38 25 -113 17 -152 -1 -6 -3 -16 -4 -22 -18 -88 -89 -162 -188 -194 -30 -9 -48 -13 -97 -20 -21 -3 -119 -3 -142 0 -41 5 -49 7 -78 12 -42 9 -79 19 -124 34 -18 6 -22 7 -48 17 -37 15 -93 41 -121 57 -19 11 -18 11 -26 -12 -3 -12 -8 -26 -10 -32 -2 -6 -8 -26 -14 -44 -6 -18 -15 -46 -20 -63 -5 -16 -12 -36 -14 -44 -2 -8 -7 -22 -10 -32 -10 -27 -11 -25 33 -47 54 -27 118 -53 170 -67 39 -11 52 -14 86 -21 16 -4 64 -12 82 -14 10 -1 24 -3 31 -4 50 -7 198 -7 252 0 111 14 191 37 271 75 166 80 278 226 303 396 1 8 3 20 4 28 3 18 3 119 0 139 -6 39 -6 41 -13 71 -33 138 -130 253 -293 343 -21 12 -89 46 -91 46 0 0 -7 3 -14 6 -7 3 -14 6 -14 6 0 0 -7 3 -13 6 -7 3 -18 7 -24 9 -29 11 -76 30 -88 35 -6 3 -13 6 -13 6 0 0 -7 3 -14 6 -7 3 -13 6 -14 6 -1 0 -30 14 -56 26 -123 59 -181 120 -201 209 -4 16 -4 80 0 96 20 91 72 151 163 187 19 8 42 14 80 20 19 4 120 4 143 0 43 -6 54 -8 74 -12 54 -12 97 -26 151 -49 9 -5 69 -35 78 -40 4 -2 7 -3 8 -2 3 2 83 244 82 246 -2 4 -27 18 -59 33 -28 14 -34 16 -43 20 -3 1 -7 3 -9 4 -16 6 -42 15 -60 20 -5 1 -11 3 -14 4 -20 6 -60 15 -86 20 -7 1 -17 3 -22 4 -5 1 -17 3 -26 4 -9 1 -24 3 -33 4 -16 2 -142 4 -174 3z M3989 3605 c-51 -2 -125 -12 -191 -25 -34 -6 -82 -19 -118 -30 -38 -11 -93 -31 -121 -44 -4 -2 -12 -6 -18 -8 -33 -15 -73 -36 -97 -51 -4 -3 -8 -5 -8 -6 0 0 5 -14 11 -32 6 -18 20 -59 31 -91 30 -89 35 -104 37 -106 1 -1 6 1 12 5 19 13 99 55 104 55 0 0 7 3 14 6 7 3 14 6 16 6 1 0 3 1 4 1 2 3 60 23 85 29 61 17 100 24 173 32 30 4 154 4 177 0 44 -6 58 -9 89 -19 101 -30 173 -95 218 -197 4 -10 16 -47 19 -59 1 -5 3 -13 4 -17 9 -35 15 -96 14 -144 l-1 -35 -25 0 c-45 -1 -152 -5 -179 -7 -100 -6 -205 -21 -291 -40 -4 -1 -11 -3 -17 -4 -5 -1 -17 -4 -26 -6 -9 -2 -19 -5 -23 -6 -4 -1 -10 -3 -14 -4 -5 -1 -11 -3 -14 -4 -42 -11 -106 -34 -140 -49 -209 -94 -333 -223 -388 -406 -7 -25 -14 -62 -20 -106 -3 -24 -3 -123 0 -144 13 -83 27 -130 60 -193 49 -95 128 -173 226 -222 38 -19 72 -32 120 -44 59 -16 135 -22 217 -18 25 1 52 3 59 4 45 7 60 10 94 19 150 38 288 127 371 239 11 14 15 18 18 18 5 -1 4 4 17 -98 1 -9 3 -23 4 -30 1 -7 3 -20 4 -29 1 -9 3 -23 4 -32 1 -9 3 -23 4 -31 1 -8 3 -15 4 -17 3 -3 302 -5 308 -1 3 2 2 23 -2 49 -5 33 -12 117 -16 188 -5 99 -6 191 -6 576 0 262 -1 418 -2 435 -3 40 -6 72 -8 85 -6 39 -7 47 -13 78 -5 22 -7 31 -9 39 -1 4 -3 14 -6 22 -36 139 -116 262 -218 338 -24 18 -33 24 -58 39 -38 22 -98 47 -148 61 -5 1 -11 3 -14 4 -3 1 -8 2 -12 3 -4 1 -10 2 -14 3 -29 6 -55 11 -77 14 -9 1 -23 3 -32 4 -15 2 -159 4 -192 3z m463 -1146 c0 -119 0 -179 -2 -194 -19 -182 -190 -349 -386 -379 -8 -1 -22 -3 -30 -4 -20 -3 -99 -3 -118 0 -153 25 -237 111 -262 266 -2 16 -3 98 0 111 1 6 3 16 4 24 15 90 69 169 152 224 61 41 141 72 227 91 4 1 12 3 17 4 5 1 14 3 20 4 6 1 16 3 22 4 6 1 15 2 19 3 4 1 14 2 21 3 35 5 71 9 123 12 21 1 38 3 39 3 0 1 35 1 77 1 l76 -1 1 -172z M1476 3021 c0 -299 0 -572 0 -607 0 -35 1 -73 2 -86 4 -46 8 -81 12 -105 5 -27 6 -35 11 -59 3 -14 6 -27 6 -30 1 -3 3 -11 5 -19 2 -8 5 -18 6 -22 79 -286 286 -457 569 -471 43 -2 124 0 147 4 6 1 18 3 26 4 8 1 19 3 23 4 4 1 17 4 27 6 176 40 343 159 437 312 7 11 13 20 14 20 3 0 5 -13 7 -56 1 -18 3 -47 4 -65 1 -18 3 -45 4 -62 1 -16 3 -45 4 -63 3 -56 4 -62 9 -63 9 -2 300 -1 303 2 1 1 1 11 0 27 -11 163 -14 291 -14 746 0 189 -1 519 -1 735 l-2 391 -172 0 -172 -1 -1 -604 c-1 -333 -2 -607 -3 -610 -1 -3 -2 -12 -3 -20 -21 -172 -163 -341 -331 -395 -85 -28 -183 -31 -266 -10 -151 39 -246 158 -285 359 -5 26 -9 55 -12 81 -1 10 -3 28 -4 39 -2 15 -3 158 -3 586 -1 311 -1 568 -2 571 l-1 4 -172 0 -172 0 0 -543z"/><path d="M6074 3605 c-25 -1 -69 -6 -95 -11 -68 -13 -125 -29 -165 -48 -6 -2 -14 -6 -19 -8 -13 -6 -42 -20 -51 -25 -17 -10 -22 -13 -32 -19 -20 -13 -60 -42 -77 -56 -63 -54 -113 -113 -159 -187 -12 -20 -13 -17 -16 30 -4 64 -10 171 -16 261 l-1 21 -156 1 -156 0 2 -25 c14 -264 13 -236 14 -1916 l0 -1496 170 -1 c94 0 172 0 175 1 l4 1 0 895 c0 582 1 895 2 895 1 0 8 -9 16 -21 77 -115 208 -209 343 -245 143 -38 275 -42 413 -12 20 4 25 6 40 10 283 77 501 302 588 606 1 5 3 12 5 16 1 4 2 9 3 12 1 3 4 13 6 23 8 34 11 48 14 65 1 7 3 17 4 22 5 29 10 67 16 129 3 28 3 201 0 227 -5 50 -8 76 -12 101 -4 23 -6 36 -8 44 -1 4 -3 13 -4 20 -4 21 -17 69 -23 89 -49 155 -118 276 -216 376 -60 61 -140 120 -205 150 -24 12 -38 18 -39 18 -1 0 -5 2 -10 4 -17 8 -67 25 -89 30 -20 5 -24 6 -32 8 -20 4 -35 7 -72 12 -15 2 -128 4 -162 3z m-7 -275 c175 -11 307 -87 405 -233 9 -14 16 -25 16 -26 0 -1 2 -4 4 -7 4 -5 26 -49 34 -66 16 -36 33 -87 43 -129 12 -49 17 -75 25 -143 11 -89 0 -255 -22 -347 -1 -4 -3 -12 -4 -17 -7 -31 -21 -78 -34 -109 -45 -112 -106 -195 -191 -259 -58 -44 -143 -80 -219 -92 -7 -1 -18 -3 -25 -4 -20 -3 -88 -5 -117 -2 -46 4 -58 6 -111 20 -3 1 -11 3 -18 6 -7 2 -16 6 -21 7 -19 6 -74 35 -97 50 -108 72 -184 175 -219 297 -7 25 -11 41 -14 60 -1 7 -3 19 -4 27 -3 20 -5 386 -2 425 2 31 3 38 12 85 1 7 3 16 4 21 2 14 13 52 18 63 1 2 5 12 8 21 59 153 187 277 339 326 44 15 73 21 124 25 17 1 31 3 32 3 1 0 17 -1 34 -2z"/></g></svg>';
const LOGO_CONTA = {
  google:
    '<svg viewBox="0 0 18 18" width="20" height="20" aria-hidden="true"><path fill="#4285F4" d="M17.6 9.2c0-.6-.1-1.2-.2-1.8H9v3.4h4.8a4.1 4.1 0 0 1-1.8 2.7v2.2h2.9c1.7-1.6 2.7-3.9 2.7-6.5z"/><path fill="#34A853" d="M9 18c2.4 0 4.5-.8 6-2.2l-2.9-2.2c-.8.5-1.8.9-3.1.9-2.4 0-4.4-1.6-5.1-3.8H.9v2.3A9 9 0 0 0 9 18z"/><path fill="#FBBC05" d="M3.9 10.7a5.4 5.4 0 0 1 0-3.4V5H.9a9 9 0 0 0 0 8z"/><path fill="#EA4335" d="M9 3.6c1.3 0 2.5.5 3.5 1.4l2.6-2.6A9 9 0 0 0 .9 5l3 2.3C4.6 5.2 6.6 3.6 9 3.6z"/></svg>',
  microsoft:
    '<svg viewBox="0 0 18 18" width="19" height="19" aria-hidden="true"><path fill="#F25022" d="M1 1h7.5v7.5H1z"/><path fill="#7FBA00" d="M9.5 1H17v7.5H9.5z"/><path fill="#00A4EF" d="M1 9.5h7.5V17H1z"/><path fill="#FFB900" d="M9.5 9.5H17V17H9.5z"/></svg>',
};
/* As outras formas de entrar, em grade, embaixo do botão da instituição. O e-mail abre os campos na própria tela. */
function outrasContas() {
  const externas = ['google', 'microsoft', 'sigaa', 'cafe'].filter(pronto).map((m) => {
    const nome = m === 'google' ? 'Google' : esc(nomeExterno(m));
    const act = m === 'google' ? 'data-act="googleoauth"' : `data-act="externo" data-v="${m}"`;
    return `<button class="lg-conta" type="button" ${act} aria-label="Entrar com ${nome}">${LOGO_CONTA[m] || ic('id')}<span>${nome}</span></button>`;
  });
  if (METODOS.email || comFormulario())
    externas.push(
      `<button class="lg-conta" type="button" data-act="lgmode" data-v="guest">${ic('mail')}<span>${externas.length ? 'E-mail' : 'Entrar com e-mail'}</span></button>`,
    );
  return externas;
}
/* A primeira tela: a conta da instituição em destaque e o resto embaixo. */
function lgOpcoes() {
  const contas = outrasContas();
  const suap = METODOS.instituicao
    ? `<button class="btn primary big lg-suap" type="button" data-act="suapoauth"><span>Entrar com ${/^suap$/i.test(LOGIN.nome) ? SUAP_NOME : esc(LOGIN.nome)}</span></button>`
    : '';
  return `<div class="login-form">
        <p class="lg-err" id="lgerr" role="alert" hidden></p>
        ${suap}${suap && contas.length ? '<p class="lx-or">ou</p>' : ''}
        ${contas.length ? `<div class="lg-contas">${contas.join('')}</div>` : ''}
        ${comFormulario() ? '<div class="lg-pe"><a href="./inscricao?como=formulario">Criar conta</a></div>' : ''}
      </div>`;
}
/* Só o e-mail ligado: não há o que escolher, os campos já aparecem. */
const soEmail = () => !METODOS.instituicao && outrasContas().length < 2 && (METODOS.email || comFormulario());
const voltarBtn = () =>
  window.ETAL_DEMO || soEmail()
    ? ''
    : `<div class="lg-pe"><button type="button" data-act="lgmode">${ic('back')}Outras formas de entrar</button></div>`;
const lgCampos = (mode) =>
  mode === 'guest' || soEmail() ? guestFields() : mode === 'suap' || window.ETAL_DEMO ? suapFields() : lgOpcoes();
/* Quem é de fora cria a conta no cadastro do evento, com e-mail e senha, e depois entra por aqui. */
const comFormulario = () => !!METODOS_SERVIDOR?.formulario;
const comSenha = () => !!API && !!METODOS_SERVIDOR && (comFormulario() || METODOS.email);
const olhoDaSenha = () =>
  `<button type="button" class="iconbtn sm" data-act="togglepwd" aria-label="Mostrar senha">${ic('eye')}</button>`;
function senhaForm() {
  const esqueci = S.lgSenha === 'esqueci';
  const criar = comFormulario()
    ? '<a href="./inscricao?como=formulario">Criar conta</a>'
    : '<button type="button" data-act="lgsenha" data-v="criar">Criar conta</button>';
  return `<form class="login-form" data-form="senha" novalidate>
        <label class="field" for="semail"><span>E-mail</span><input id="semail" type="email" inputmode="email" autocomplete="username" required></label>
        ${esqueci ? '' : `<label class="field" for="pwd"><span>Senha</span><div class="pwd"><input id="pwd" type="password" autocomplete="current-password" required>${olhoDaSenha()}</div></label>`}
        <p class="lg-err" id="lgerr" role="alert" hidden></p>
        <button class="btn primary big" type="submit"><span>${esqueci ? 'Receber o link' : 'Entrar'}</span><i class="spin"></i></button>
        <div class="lg-pe">${esqueci ? '<button type="button" data-act="lgsenha">Voltar</button>' : `${criar}<button type="button" data-act="lgsenha" data-v="esqueci">Esqueci a senha</button>`}</div>
      </form>`;
}
function guestFields() {
  if (comSenha() && S.lgSenha !== 'criar') return senhaForm() + voltarBtn();
  const saved = guestSaved();
  return `${saved ? `<button class="lx-resume" type="button" data-act="guestresume"><span class="lx-ic">${esc(saved.initials)}</span><span><b>Continuar como ${esc(saved.first)}</b><small>Conta de visitante neste aparelho</small></span>${ic('chev')}</button><p class="lx-or">ou crie outra conta</p>` : ''}
      <form class="login-form guest-form" data-form="guest" novalidate>
        <label class="field" for="gname"><span>Nome completo</span><input id="gname" autocomplete="name" placeholder="Como vai aparecer no crachá" required></label>
        <label class="field" for="gmail"><span>E-mail</span><input id="gmail" type="email" inputmode="email" autocomplete="email" placeholder="Para receber o certificado" required></label>
        ${comSenha() ? `<label class="field" for="pwd"><span>Crie uma senha</span><div class="pwd"><input id="pwd" type="password" autocomplete="new-password" placeholder="8 caracteres ou mais" required>${olhoDaSenha()}</div></label>` : ''}
        <fieldset class="g-kind"><legend>Você é</legend>${GUEST_KINDS.map(([v, t], i) => `<label><input type="radio" name="gkind" value="${v}" ${i ? '' : 'checked'}><span>${t}</span></label>`).join('')}</fieldset>
        <div class="g-two">
          <label class="field" for="ginst"><span>Instituição</span><input id="ginst" autocomplete="organization" placeholder="Opcional"></label>
          <label class="field" for="gcity"><span>Cidade</span><input id="gcity" list="gcities" autocomplete="address-level2" placeholder="Sua cidade" required></label>
        </div>
        <datalist id="gcities">${(INST.cidades || []).map((c) => `<option value="${c}">`).join('')}</datalist>
        <label class="g-ok"><input type="checkbox" id="gok" required><span>Concordo que o ${EVT} use estes dados só para o credenciamento e os certificados.</span></label>
        <p class="lg-err" id="lgerr" role="alert" hidden></p>
        <button class="btn primary big" type="submit"><span>Criar conta</span><i class="spin"></i></button>
        ${comSenha() ? '<div class="lg-pe"><button type="button" data-act="lgsenha">Já tenho conta</button></div>' : ''}
      </form>${voltarBtn()}`;
}
/* Frente do crachá. Sem perfil, é o cartão em branco que vai se preenchendo enquanto a pessoa digita. */
const bxClip =
  '<svg class="bx-clip" viewBox="0 0 40 44" aria-hidden="true"><circle cx="20" cy="7" r="5.200" fill="none" stroke="#98a2b3" stroke-width="2.800"/><rect x="13" y="11" width="14" height="15" rx="3.500" fill="#c4cbd7"/><rect x="15.500" y="13" width="3.500" height="11" rx="1.750" fill="#eef1f6"/><rect x="4" y="27" width="32" height="12" rx="3.500" fill="rgba(255,255,255,.6)" stroke="rgba(110,125,150,.55)"/></svg>';
function badgeFace(p) {
  const blank = !p;
  const av = blank
    ? `<span class="bx-av ph">${ic('user')}</span>`
    : p.photo
      ? `<span class="bx-av"><img src="${esc(assetUrl(p.photo))}" alt=""></span>`
      : `<span class="bx-av ini">${esc(p.initials)}</span>`;
  const role = blank ? ['ph', 'Credencial'] : p.source === 'visitante' ? ['guest', 'Visitante'] : ['', 'Participante'];
  return `<i class="bx-slot"></i>
      <div class="bx-head"><span class="bx-ed">${INST.curto}</span><span class="bx-brand">${mark('mark')}<b>${M.app.palavra}</b></span>${blank ? '' : '<i class="bx-holo"></i>'}</div>
      <span class="bx-photo">${av}${blank ? '' : `<button class="badge-photo-edit" data-act="profile-edit" aria-label="Editar nome e foto do crachá">${ic('pencil')}</button>`}</span>
      <div class="bx-body">
        ${
          blank
            ? `<b class="bx-name ph" data-live="name">Seu nome</b><span class="bx-sub" data-live="sub">${S.lgMode === 'suap' ? 'Matrícula do SUAP' : 'Participante'}</span>`
            : `<b class="bx-name">${esc(p.name)}</b>${officialName(p) !== p.name ? `<small class="bx-real">${ic('lock')}${esc(officialName(p))}</small>` : ''}<span class="bx-sub">${esc(p.course || '')}</span><small class="bx-sub2">${esc([p.year, p.campus].filter(Boolean).join(' · '))}</small>`
        }
        <div class="bx-row">${
          blank
            ? `<span class="bx-qr ph">${ic('qr')}</span><small data-live="state">Seu QR aparece aqui depois de entrar</small>`
            : `<span class="bx-qr">${qrPerfil(p)}</span><small><span>Seu código</span><b>${esc(p.id)}</b></small>`
        }</div>
      </div>
      <div class="bx-role ${role[0]}"><b>${role[1]}</b><span>${periodoEvento()}</span></div>
      <i class="bx-sheen"></i>`;
}
const yardText = `${M.app.palavra} · ${M.app.complemento} · `.toUpperCase().repeat(16);

Screens.login = () => {
  if (suapReserva && !S.lgMode && METODOS.instituicao) S.lgMode = 'suap';
  const guest = S.lgMode === 'guest' || soEmail();
  return {
    chrome: false,
    mount: (el) => mountBadgeLogin(el),
    html: `<div class="login lx lx-cracha${guest ? ' guest-mode' : ''}">
        <header class="lx-brand dark">${mark('mark xs')}${wordmark()}</header>
        <div class="lx-hang" id="lxhang">
          <svg class="lx-yard" aria-hidden="true">${['lyA', 'lyB'].map((id) => `<g class="ly"><path class="ly-e"/><path class="ly-m" id="${id}"/><text dy="2.600"><textPath href="#${id}">${yardText}</textPath></text></g>`).join('')}</svg>
          <div class="lx-card" aria-hidden="true"><div class="bx">${bxClip}<div class="bx-flip"><div class="bx-face blank">${badgeFace(null)}</div><div class="bx-face filled"></div></div></div></div>
        </div>
        <p class="lx-pull" aria-hidden="true"><span class="lx-arrow">${ic('chev')}</span><span class="t1">Puxe o crachá para baixo</span><span class="t2">Solte para abrir</span></p>
        <div class="lx-bottom">
          <div class="lx-start">
            <div class="lx-form">${lgCampos(S.lgMode)}</div>
          </div>
          <div class="lx-done" role="status">
            <h2 class="lx-q" data-live="hello">Tudo certo!</h2>
            <button class="btn ghost badge-edit" data-act="profile-edit" type="button">${ic('pencil')}Editar nome e foto</button>
            <button class="btn primary big" data-act="lgenter" type="button">Entrar no ${EVT}</button>
            <button class="btn ghost" data-act="lgredo" type="button">Não sou eu</button>
          </div>
        </div>
      </div>`,
  };
};

/* Física do crachá. O cartão pende do cordão como um pêndulo de mola: segue o dedo com resistência elástica,
     balança com o movimento e volta quicando. Depois de entrar, o cordão tem uma folga; passou dela, o cordão
     estica e puxa a própria tela, que desce e mostra o app já montado por baixo. */
function mountBadgeLogin(el) {
  const lg = $('.login', el);
  const hang = $('#lxhang', el);
  const piv = $('.lx-card', el);
  const bx = $('.bx', el);
  const yard = [...el.querySelectorAll('.ly')].map((g) => [...g.querySelectorAll('path')]);
  const P = {
    x: 0,
    y: 0,
    a: reduce ? 0 : 0.32,
    vx: 0,
    vy: 0,
    va: 0,
    cv: 0,
    vc: 0,
    drag: null,
    app: null,
    going: false,
    raf: 0,
    last: 0,
    until: 0,
    touch: 0,
    filledAt: 0,
    ready: false,
  };
  lgPhys = P;
  const SLACK = 64;
  const OPEN = 120;
  const rb = (d, c) => c * (1 - 1 / ((d / c) * 0.55 + 1));
  const rbs = (d, c) => (d < 0 ? -rb(-d, c) : rb(d, c));
  const live = (k, v) => {
    const n = $(`[data-live="${k}"]`, el);
    if (n) {
      n.textContent = v;
      n.classList.toggle('typed', true);
    }
  };

  function draw() {
    const W = hang.clientWidth;
    const L = parseFloat(getComputedStyle(lg).getPropertyValue('--L')) || 46;
    piv.style.setProperty('--px', `${P.x.toFixed(2)}px`);
    piv.style.setProperty('--py', `${P.y.toFixed(2)}px`);
    piv.style.setProperty('--pa', `${P.a.toFixed(4)}rad`);
    bx.style.setProperty('--tilt', P.a.toFixed(3));
    const px = W / 2 + P.x;
    const py = L + P.y;
    const tp = -110;
    const ends = [
      [W / 2 - 46, px - 3.5],
      [W / 2 + 46, px + 3.5],
    ];
    yard.forEach(([e, m], i) => {
      const d = `M${ends[i][0].toFixed(1)} ${tp}L${ends[i][1].toFixed(1)} ${py.toFixed(1)}`;
      e.setAttribute('d', d);
      m.setAttribute('d', d);
    });
    if (P.app && !P.going) {
      const k = Math.min(1, P.cv / Math.max(1, el.clientHeight));
      el.style.transform = P.cv > 0.3 ? `translate3d(0,${P.cv.toFixed(1)}px,0)` : '';
      P.app.style.transform = `scale(${(0.92 + 0.08 * k).toFixed(4)})`;
      P.app.style.filter = `brightness(${(0.7 + 0.3 * k).toFixed(3)})`;
      el.classList.toggle('lx-moving', P.cv > 0.3);
    }
  }
  function step(t) {
    P.raf = 0;
    if (!el.isConnected) return;
    const dt = Math.min(0.033, Math.max(0.001, (t - (P.last || t - 16)) / 1000));
    P.last = t;
    if (!P.drag) {
      P.vx += (-240 * P.x - 13 * P.vx) * dt;
      P.vy += (-240 * P.y - 13 * P.vy) * dt;
      P.x += P.vx * dt;
      P.y += P.vy * dt;
      if (P.app && !P.going) {
        P.vc += (-280 * P.cv - 26 * P.vc) * dt;
        P.cv += P.vc * dt;
        if (P.cv < 0) {
          P.cv = 0;
          P.vc = 0;
        }
      }
    }
    /* O cartão atrasa em relação ao ponto de pendurar: quem anda para a direita faz ele girar para a esquerda. */
    const aT = Math.max(-0.75, Math.min(0.75, -P.vx * 0.00085));
    P.va += (-70 * (P.a - aT) - 3.2 * P.va) * dt;
    P.a += P.va * dt;
    draw();
    const motion =
      Math.abs(P.x) +
      Math.abs(P.y) +
      Math.abs(P.vx) * 0.05 +
      Math.abs(P.vy) * 0.05 +
      Math.abs(P.a) * 200 +
      Math.abs(P.va) * 60 +
      P.cv +
      Math.abs(P.vc) * 0.05;
    if (motion > 0.25 || P.drag || P.going || t < P.until) wake();
    else {
      P.last = 0;
      P.x = P.y = P.a = 0;
      draw();
    }
  }
  function wake(ms) {
    if (ms) P.until = Math.max(P.until, performance.now() + ms);
    if (!P.raf) P.raf = requestAnimationFrame(step);
  }
  P.kick = (vx = 0, vy = 0, va = 0, ms = 0) => {
    if (reduce) {
      wake(ms);
      return;
    }
    P.vx += vx;
    P.vy += vy;
    P.va += va;
    wake(ms);
  };

  /* O app é montado por baixo assim que a pessoa começa a puxar; se ela desistir, ele fica lá esperando. */
  function arm() {
    if (P.app || !lgPending) return;
    navReset();
    S.auth = true;
    S.tab = 'home';
    el.style.animation = 'none';
    el.classList.remove('in-fade', 'in-push', 'in-pop');
    const app = build(top());
    app.classList.add('lx-under');
    vp.insertBefore(app, el);
    if (app._mount) app._mount(app);
    P.app = app;
    draw();
  }
  P.disarm = () => {
    if (!P.app) return;
    P.app.remove();
    P.app = null;
    S.auth = false;
    P.cv = P.vc = 0;
    el.style.transform = '';
    el.classList.remove('lx-moving');
  };
  P.commit = (v = 0) => {
    if (P.going) return;
    arm();
    if (!P.app) return;
    const prof = lgPending;
    lgPending = null;
    P.going = true;
    S.lgMode = null;
    const app = P.app;
    const H = el.clientHeight + 60;
    const dur = reduce ? 1 : Math.round(Math.max(260, Math.min(600, (H - P.cv) / Math.max(1.5, v / 1000))));
    setChrome(app);
    el.classList.add('lx-moving');
    el.style.transition = `transform ${dur}ms cubic-bezier(.3,.6,.25,1)`;
    app.style.transition = `transform ${dur}ms cubic-bezier(.2,.7,.2,1), filter ${dur}ms ease-out`;
    void el.offsetWidth;
    el.style.transform = `translate3d(0,${H}px,0)`;
    app.style.transform = 'none';
    app.style.filter = 'none';
    P.kick(0, 420, 0.9);
    buzz([10, 30, 18]);
    setTimeout(() => {
      el.remove();
      app.style.transition = app.style.transform = app.style.filter = '';
      app.classList.remove('lx-under');
      if (!abrirLinkPendente()) {
        qrPendente();
        cardIntro(660);
      }
    }, dur + 40);
    if (prof.source === 'visitante')
      setTimeout(
        () =>
          notify(
            `Boas-vindas, ${prof.first}!`,
            'Sua conta de visitante está pronta. Mostre o QR do crachá na recepção.',
          ),
        dur + 350,
      );
  };

  el.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'mat') live('sub', t.value.trim() ? `Matrícula ${t.value.trim()}` : 'Matrícula do SUAP');
    if (t.id === 'gname') live('name', t.value.trim() || 'Seu nome');
    if (t.id === 'gcity' || t.name === 'gkind') {
      const kind = (GUEST_KINDS.find(([v]) => v === ($('[name=gkind]:checked', el) || {}).value) || GUEST_KINDS[0])[1];
      live('sub', ['Visitante', kind, $('#gcity', el)?.value.trim()].filter(Boolean).join(' · '));
    }
    if (/^(mat|gname|gcity)$/.test(t.id) || t.name === 'gkind') P.kick(0, 0, (Math.random() - 0.5) * 0.7);
  });
  el.addEventListener('change', (e) => {
    if (e.target.name === 'gkind') e.target.dispatchEvent(new Event('input', { bubbles: true }));
  });

  let samples = [];
  hang.addEventListener('pointerdown', (e) => {
    if (P.going || e.button > 0 || e.target.closest('button')) return;
    P.drag = { x0: e.clientX, y0: e.clientY, bx: P.x, by: P.y + P.cv, moved: false };
    samples = [{ t: e.timeStamp, x: e.clientX, y: e.clientY }];
    P.vc = 0;
    P.touch = performance.now();
    hang.setPointerCapture(e.pointerId);
    lg.classList.add('pulling');
    wake();
  });
  hang.addEventListener('pointermove', (e) => {
    const d = P.drag;
    if (!d) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) > 5) d.moved = true;
    samples.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
    while (samples.length > 2 && e.timeStamp - samples[0].t > 90) samples.shift();
    const s0 = samples[0];
    const sdt = Math.max(10, e.timeStamp - s0.t);
    P.vx = ((e.clientX - s0.x) / sdt) * 1000;
    P.vy = ((e.clientY - s0.y) / sdt) * 1000;
    P.x = d.bx + rbs(dx, 70);
    const yy = d.by + dy;
    if (lgPending) {
      if (yy > SLACK * 0.4) arm();
      if (yy <= SLACK) {
        P.y = yy < 0 ? -rb(-yy, 28) : yy;
        P.cv = 0;
      } else {
        const ex = yy - SLACK;
        const st = rb(ex, 22);
        P.y = SLACK + st;
        P.cv = ex - st;
      }
      const rdy = P.cv > OPEN;
      if (rdy !== P.ready) {
        P.ready = rdy;
        lg.classList.toggle('ready', rdy);
        buzz(rdy ? 14 : 6);
      }
    } else P.y = rbs(yy, yy > 0 ? 80 : 28);
    P.touch = performance.now();
  });
  const release = () => {
    const d = P.drag;
    if (!d) return;
    P.drag = null;
    lg.classList.remove('pulling');
    if (!d.moved) {
      P.kick(0, 0, (Math.random() < 0.5 ? -1 : 1) * 1.8);
      return;
    }
    if (lgPending && (P.cv > OPEN || (P.vy > 650 && P.cv > 14))) {
      P.commit(P.vy);
      return;
    }
    if (P.cv > 0) {
      P.vc = Math.min(0, P.vy) * 0.4;
      P.vy = 0;
    }
    P.ready = false;
    lg.classList.remove('ready');
    wake();
  };
  hang.addEventListener('pointerup', release);
  hang.addEventListener('pointercancel', release);
  hang.addEventListener('keydown', (e) => {
    if (e.target.closest('button')) return;
    if (lgPending && (e.key === 'ArrowDown' || e.key === 'Enter')) P.commit();
  });

  /* Até a pessoa mexer, o crachá dá um puxãozinho sozinho para mostrar que dá para puxar. */
  const nudge = setInterval(() => {
    if (!el.isConnected) {
      clearInterval(nudge);
      return;
    }
    const now = performance.now();
    if (lgPending && !P.drag && !P.going && now - P.touch > 2600 && now - P.filledAt > 1500) P.kick(0, 520, 0, 0);
  }, 2800);
  new ResizeObserver(() => wake(50)).observe(hang);
  wake(reduce ? 50 : 400);
}
/* Entrou: o cartão vira e mostra o crachá preenchido. */
function lgFilled(prof) {
  if (API && irParaDestino()) return;
  prof.officialName = prof.officialName || prof.name;
  Object.assign(prof, profileLocal(prof.id));
  applyProfile(prof);
  lgPending = prof;
  const lg = $('.login');
  if (!lg) return;
  $('.bx-face.filled', lg).innerHTML = badgeFace(prof);
  $('.lx-card', lg).removeAttribute('aria-hidden');
  $('.bx-face.blank', lg).setAttribute('aria-hidden', 'true');
  $('[data-live="hello"]', lg).textContent = `Tudo certo, ${prof.first}!`;
  lg.classList.add('filled');
  buzz([14, 40, 14]);
  if (lgPhys) {
    lgPhys.filledAt = performance.now();
    lgPhys.kick(0, 0, 1.3, 1400);
  }
  setTimeout(() => $('[data-act="lgenter"]', lg)?.focus({ preventScroll: true }), 700);
  /* Quem chegou pelo QR da porta já é credenciado: mostra o crachá e entra sem pedir outro toque. */
  if (API && localStorage.getItem('etal-qr')) setTimeout(lgOpenApp, 1100);
}
/* A tela de entrada desce e o app aparece por trás. */
function lgOpenApp() {
  if (lgPending && lgPhys) lgPhys.commit(0);
}
function lgShake(msg) {
  lgPhys?.kick(950, 0, 0.6);
  buzz(40);
  const s = $('[data-live="state"]');
  if (s) s.textContent = msg || 'Confira os dados abaixo';
}
/* Conta de visitante: só o necessário para o crachá e o certificado. */
function guestProfile(f) {
  const name = f.name.replace(/\s+/g, ' ').trim();
  const parts = name.split(' ');
  const kind = (GUEST_KINDS.find(([v]) => v === f.kind) || GUEST_KINDS[0])[1];
  let h = 0;
  for (const ch of f.email.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return {
    name,
    first: parts[0],
    initials: (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : parts[0][1] || '')).toUpperCase(),
    course: 'Visitante',
    courseFull: `Visitante · ${kind}${f.inst ? ` · ${f.inst}` : ''}`,
    year: kind,
    campus: f.city,
    id: `VIS${String(h % 1000000).padStart(6, '0')}`,
    email: f.email,
    institution: f.inst || '',
    source: 'visitante',
    photo: null,
  };
}

function badge() {
  const ok = !!S.credAt;
  const pinsSvg =
    '<svg class="pins" viewBox="0 0 60 20" aria-hidden="true"><path d="M8 20V9M30 20V9M52 20V9"/><circle cx="8" cy="5.500" r="3.400"/><circle cx="30" cy="5.500" r="3.400"/><circle cx="52" cy="5.500" r="3.400"/></svg>';
  return `<section class="badge st" ${st(0)}>
      <div class="flip ${S.flipSeen ? '' : 'hint'}" data-act="flip" role="button" tabindex="0" aria-label="Virar crachá. Toque duas vezes para abrir Meu QR">
        <div class="flip-in">
          <div class="face front">
            <div class="b-top"><span class="b-mark">${mark('mark xs')}${esc(M.app.palavra)}</span>${pinsSvg}</div>
            <div class="b-id">${meAv('av')}<span class="b-name"><strong>${esc(D.person.name)}${nadicSelo(souBolsista())}</strong><span>${esc(D.person.course)}</span><small>${esc([D.person.year, D.person.campus].filter(Boolean).join(' · '))}</small></span></div>
            <span class="flip-tip">${ic('qr')}Dois toques: Meu QR</span>
          </div>
          <div class="face back">
            <div class="back-qr ${ok ? '' : 'locked-qr'}">${qrPerfil()}${ok ? '' : `<i>${ic('lock')}</i>`}</div>
            <div class="back-tx"><b>${ok ? 'Seu código' : 'Código bloqueado'}</b><span>${ok ? 'Mostre quando a organização pedir.' : 'Libera depois da leitura na recepção.'}</span><small>${esc(D.person.id)}</small></div>
          </div>
        </div>
      </div>
      ${
        ok
          ? `<button class="b-strip ok" data-go="credential">${ic('check', 'i dot')}<span><b>Credenciamento confirmado</b><small>Entrada às ${S.credAt} na recepção</small></span>${ic('chev')}</button>`
          : `<button class="b-strip pend" data-act="scan">${ic('qr', 'i dot')}<span><b>Credenciamento pendente</b><small>Leia o QR da recepção</small></span>${ic('chev')}</button>`
      }
    </section>`;
}

/* ===== app/07-inicio-e-agenda.js ===== */
/* app/07-inicio-e-agenda.js · início e agenda.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* linha da agenda na home: minicurso inscrito ganha o selo "Inscrito" (a inscrição é no SUAP) */
const nextRow = (n) =>
  `<li data-go="activity" data-id="${n.id}"><span class="date"><small>${dayOf(n.day).week}</small><b>${n.day}</b></span><span class="next-tx"><b>${n.short}</b><small>${n.time} · ${n.room}</small>${inscrito(n) ? `<em class="selo-inscrito">${ic('check')}Inscrito</em>` : ''}</span>
            <button class="remind ${S.reminders.has(n.id) ? 'on' : ''}" data-act="remind" data-id="${n.id}" aria-pressed="${S.reminders.has(n.id)}" aria-label="Lembrar 10 minutos antes">${ic('alarm')}</button></li>`;
/* Destaque da home, junto com a agenda: a atividade da pessoa (minicurso em que está inscrita ou atividade que salvou)
   que está acontecendo; senão, a próxima dela; sem nada dela, o que acontece agora (ou a seguir) aberto a todos. */
const acabou = (x) => x.day < D.now.day || (x.day === D.now.day && x.end <= D.now.time);
const emOrdem = (a, b) => a.day - b.day || a.time.localeCompare(b.time);
function destaqueHome() {
  const validas = D.sessions.filter((x) => !x.simple && !acabou(x)).sort(emOrdem);
  const minhas = validas.filter((x) => S.saved.has(x.id) || S.present[x.id]);
  const s =
    minhas.find((x) => S.present[x.id] && isNow(x)) ||
    minhas.find(isNow) ||
    minhas[0] ||
    validas.find((x) => isNow(x) && !comInscricao(x)) ||
    validas.find((x) => !comInscricao(x)) ||
    validas[0];
  if (!s) return { s: null, titulo: '', minhas };
  const minha = minhas.includes(s);
  const titulo = isNow(s)
    ? minha
      ? 'Agora'
      : `Agora no ${EVT}`
    : minha
      ? 'Sua próxima atividade'
      : `A seguir no ${EVT}`;
  return { s, titulo, minhas: minhas.filter((x) => x !== s) };
}
/* Ao lado do título do Início: antes do evento, quanto falta; durante, o dia e a hora; depois, encerrado. */
function quandoAgora() {
  if (D.now.fixo === '00:00' && D.days[0]?.date) {
    const hoje = new Date(new Date().toDateString());
    const n = Math.round((new Date(`${D.days[0].date}T00:00`) - hoje) / 864e5);
    return n <= 1 ? 'Começa amanhã' : `Começa em ${n} dias`;
  }
  if (D.now.fixo && !D.now.demo) return 'Evento encerrado';
  return `${dayOf(D.now.day).week}, ${diaMes(D.now.day)} · <span id="nowclock">${skyClock()}</span>`;
}
function destaqueCard(s) {
  const here = S.present[s.id];
  const agora = isNow(s);
  const selo = here
    ? `<span class="tag ok">${ic('check')}Presente</span>`
    : inscrito(s)
      ? `<span class="tag ok">${ic('check')}Inscrito</span>`
      : S.saved.has(s.id)
        ? `<span class="tag salva">${ic('bookmark')}Na sua agenda</span>`
        : comInscricao(s) && !inscApp(s)
          ? `<span class="tag">Inscrição no SUAP</span>`
          : inscApp(s)
            ? `<span class="tag">Inscrição pelo app</span>`
            : `<span class="tag aberta">Aberto a todos</span>`;
  const comoChegar = semMapa(s)
    ? ''
    : `<button class="btn primary" data-act="openmap" data-floor="${s.floor}" data-zone="${s.zone}">Como chegar</button>`;
  const segundo = agora
    ? `<button class="btn soft" data-act="scan">${ic('qr')}Presença</button>`
    : comInscricao(s) && !inscApp(s) && !inscrito(s) && linkInscricao(s)
      ? `<a class="btn soft" href="${esc(linkInscricao(s))}" target="_blank" rel="noopener">${ic('open')}Inscrever-se</a>`
      : inscAberta(s) && !inscMinha(s)
        ? `<button class="btn soft" ${inscDireta() ? 'data-act="insc-ja"' : 'data-go="inscricao"'} data-id="${s.id}">${ic('id')}Inscrever-se</button>`
        : !comInscricao(s) && !S.saved.has(s.id)
          ? `<button class="btn soft" data-act="save" data-id="${s.id}">${ic('bookmark')}Salvar</button>`
          : `<button class="btn soft remind-btn ${S.reminders.has(s.id) ? 'on' : ''}" data-act="remind" data-id="${s.id}" aria-pressed="${S.reminders.has(s.id)}">${ic('alarm')}${S.reminders.has(s.id) ? 'Lembrete ligado' : 'Lembrar'}</button>`;
  return `<article class="now st" ${st(3)} data-go="activity" data-id="${s.id}">
            <div class="now-top"><span class="kind">${s.type}</span>${selo}</div>
            <h3>${s.title}</h3>
            ${s.speakerShort ? `<div class="now-sp">${spAv(s)}<span>${s.speakerShort}</span></div>` : ''}
            <p class="m">${ic('clock')}${agora ? '' : `${dayOf(s.day).week}, ${diaMes(s.day)} · `}${s.time} às ${s.end}</p>
            <p class="m">${ic('pin')}${whereOf(s)}</p>
            <div class="now-actions">${here ? `<button class="btn primary" data-go="activity" data-id="${s.id}">Abrir aula</button>` : comoChegar + segundo}</div>
          </article>`;
}
function inscricaoEvento(pagina) {
  if (pagina?.inscricao?.modo !== 'app') return '';
  const minha = pagina.minhaInscricao ?? pagina.minha;
  const texto = {
    confirmada: 'Inscrição confirmada',
    espera: 'Inscrição na lista de espera',
    cancelada: 'Inscrição cancelada',
  }[minha?.situacao ?? minha];
  return `<a class="org-cta" href="inscricao">${ic('id')}<span><b>${texto || 'Inscreva-se no evento'}</b><small>${texto ? 'Ver inscrição' : 'Abrir formulário'}</small></span>${ic('chev')}</a>`;
}

Screens.home = () => {
  const d = destaqueHome();
  const speakers = speakersList();
  /* atalhos numa fileira só; Mapa e Avisos já estão na barra de baixo e no sino */
  const actions = [
    ['cal', 'Programação', 'data-act="programacao"'],
    ['mic', 'Palestrantes', 'data-go="speakers"'],
    ['file', 'Materiais', 'data-go="materials"'],
    ['award', 'Certificados', 'data-go="certificates"'],
    ['contact', 'Contatos', 'data-go="network"'],
    MOD.campeonatos && ['trophy', 'Campeonatos', 'data-go="games"'],
  ].filter(Boolean);
  return {
    sky: UI.sky,
    mount: mountHome,
    html: `<section class="${UI.sky ? 'hm-sky' : 'hm-plain'}">${UI.sky ? skyArt() : ''}
          <header class="apphead"><span class="wm ${UI.sky ? 'on-sky' : ''}">${mark('mark xs')}${wordmark()}</span>
          <span class="hd-acts"><button class="iconbtn ${UI.sky ? 'on-sky' : ''}" data-act="tema" aria-label="${isDark() ? 'Usar o tema claro' : 'Usar o tema escuro'}">${ic(isDark() ? 'sun' : 'moon')}</button>
          <button class="iconbtn ${UI.sky ? 'on-sky' : ''}" data-go="notices" aria-label="Avisos, ${D.notices.filter((n) => n.fresh).length} novos">${ic('bell')}${D.notices.some((n) => n.fresh) ? `<u class="badge-num">${D.notices.filter((n) => n.fresh).length}</u>` : ''}</button>${profileShortcut()}</span></header>
        </section>
        <div class="pad stack home">
          ${badge()}
          ${S.inscricaoEvento || formularioEventoSuap()}
          ${inscBanner()}
          ${S.professor ? `<a class="org-cta hm-prof st" ${st(1)} href="professor.html">${ic('list')}<span><small>Seus alunos no ${EVT}</small><b>Painel do professor</b></span>${ic('chev')}</a>` : ''}
          ${UI.home.live ? `<button class="hm-live st" ${st(1)} aria-live="polite"><span class="hm-live-tag"><i></i>${D.now.fixo === '00:00' ? 'Em breve' : D.now.fixo && !D.now.demo ? 'Encerrado' : 'Ao vivo'}</span><span class="hm-live-row"><span class="hm-live-msg"></span></span>${ic('chev')}</button>` : ''}

          ${
            d.s
              ? `<div class="sec st" ${st(2)}><h2>${d.titulo}</h2>${d.minhas.length || S.saved.size ? '<button data-act="mine">Minha agenda</button>' : `<span>${quandoAgora()}</span>`}</div>
          ${destaqueCard(d.s)}
          ${
            UI.home.agenda
              ? d.minhas.length
                ? `<p class="next-cap rv">Depois, na sua agenda</p><ul class="next rv">${d.minhas.map(nextRow).join('')}</ul>`
                : S.saved.size
                  ? ''
                  : `<button class="next-vazio rv" data-act="programacao">${ic('bookmark')}<span><b>Monte sua agenda</b><small>Na programação, salve palestras e mesas. Minicursos entram quando você se inscreve no SUAP.</small></span>${ic('chev')}</button>`
              : ''
          }`
              : ''
          }
          ${UI.home.atalhos ? `<nav class="quick rv" aria-label="Atalhos">${actions.map(([i, t, a], n) => `<button ${a} style="--n:${n}"><span>${ic(i)}</span><em>${t}</em></button>`).join('')}</nav>` : ''}

          ${!standalone() && !prefs.get('etal-instalar-oculto') ? `<div class="instalar rv"><button class="inst-main" data-act="install">${ic('download')}<span><b>Instale o ${esc(M.app.nome)}</b><small>${MOD.mapa ? 'Lembretes no celular e mapa sem internet' : 'Lembretes no celular e programação sem internet'}</small></span></button><button class="inst-x" data-act="instalar-fechar" aria-label="Agora não">${ic('x')}</button></div>` : ''}
          ${UI.home.colmeia ? combCard() : ''}

          ${
            UI.home.palestrantes
              ? `<div class="sec rv"><h2>Palestrantes</h2><button data-go="speakers">Ver todos</button></div>
          <div class="people rv">${speakers.map((o) => `<button data-go="speaker" data-id="${o.id}">${spAv(o, true)}<b>${o.speakerShort.split(' ')[0]}</b><small>${o.type}</small></button>`).join('')}</div>`
              : ''
          }

          <footer class="made rv">
            ${
              GRUPO
                ? `<div><small>Desenvolvido por</small><button data-go="nadic" aria-label="Sobre o ${GRUPO.sigla}"><img src="${GRUPO.logo}" alt="${GRUPO.sigla}" width="64" height="28"></button></div>
            <i></i>`
                : ''
            }
            ${
              INST.site
                ? `<div><small>Em parceria com</small><span><a href="${INST.site}" target="_blank" rel="noopener" aria-label="${INST.nome}, abre em nova aba" class="made-ifrn">${INST.sigla}</a><button data-go="etal" aria-label="O que é o ${EVT}">${mark('mark xs')}<b>${M.app.palavra}</b></button></span></div>`
                : ''
            }
          </footer>
        </div>`,
  };
};

function savedEmpty(day) {
  const d = dayOf(day);
  const week = d.long.split(',')[0].toLowerCase();
  const others = D.days
    .filter((x) => x.day !== day)
    .map((x) => [x, D.sessions.filter((q) => q.day === x.day && S.saved.has(q.id)).length])
    .filter(([, n]) => n);
  const ideas = D.sessions.filter((q) => q.day === day && !q.simple && !comInscricao(q)).slice(0, 3);
  return `<div class="empty-saved">
      ${illo('mark')}
      <h3 class="st" ${st(1)}>Nada salvo na ${week}</h3>
      <p class="st" ${st(2)}>Toque no marcador de uma palestra ou mesa e ela entra na sua agenda. Atividades em que você se inscreveu no SUAP aparecem aqui sozinhas.</p>
      ${others.length ? `<div class="es-days st" ${st(3)}>${others.map(([x, n]) => `<button data-act="day" data-day="${x.day}">${x.week} ${x.day}<b>${n} ${n === 1 ? 'salva' : 'salvas'}</b></button>`).join('')}</div>` : ''}
      ${ideas.length ? `<section class="es-ideas st" ${st(4)}><h4>Sugestões para esse dia</h4><ul>${ideas.map((q) => `<li ${goOf(q)}><time>${q.time}</time><span><b>${q.short}</b><small>${q.type} · ${q.room}</small></span><button class="bm" data-act="save" data-id="${q.id}" aria-label="Salvar ${q.short}">${ic('bookmark')}</button></li>`).join('')}</ul></section>` : ''}
      <button class="btn soft st" ${st(5)} data-act="filter" data-f="all">Ver toda a programação</button>
    </div>`;
}
Screens.agenda = () => {
  const day = S.agendaDay,
    f = S.agendaFilter;
  let list = D.sessions.filter((s) => s.day === day);
  if (['pal', 'mesa', 'mini', 'camp'].includes(f)) list = list.filter((s) => tipoDe(s).g === f);
  if (f === 'saved') list = list.filter((s) => S.saved.has(s.id) || s.speakerId === String(D.person.id));
  /* vindo do mapa: só as atividades de um lugar (prédio, auditório, pátio) */
  const lugar = S.agendaLugar;
  if (lugar) list = list.filter((s) => lugar.ids.includes(s.id));
  const slots = [...new Set(list.map((s) => s.time))];
  const idx = D.days.findIndex((d) => d.day === day);
  const filters = [
    ['all', 'Tudo'],
    ['saved', 'Minha agenda'],
    ['pal', 'Palestras'],
    ['mesa', 'Mesas'],
    ['mini', 'Minicursos'],
    ['camp', 'Campeonatos'],
  ].filter(([k]) => !TIPOS_G.has(k) || D.sessions.some((x) => tipoDe(x).g === k));
  /* Cada tipo tem a sua cor (a mesma do filtro) e a fileira é curta: tipo e até que horas, título, quem e onde, vagas. */
  const tp = (k) => (TIPOS_G.has(k) ? k : 'out');
  /* Card no padrão dos apps de evento (Whova, Sched, Google I/O): título forte, uma linha só com quem e onde, o
       marcador à direita. O tipo aparece no hexágono colorido (as cores são as dos hexágonos do logo do ETAL), não em
       texto; a legenda das cores são os filtros logo acima. Vagas só aparecem quando acabando ou esgotadas. */
  const bm = (s) =>
    inscDireta() && inscPede(s)
      ? inscNaAgenda(s)
      : comInscricao(s) || inscrito(s)
        ? ''
        : `<button class="bm ${S.saved.has(s.id) ? 'on' : ''}" data-act="save" data-id="${s.id}" aria-label="${S.saved.has(s.id) ? 'Remover dos salvos' : 'Salvar'}">${ic('bookmark')}</button>`;
  const hexa = (s) =>
    `<span class="ses-hex" role="img" aria-label="${s.type}"><svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="M0-18.5 16-9.25v18.5L0 18.5-16 9.25v-18.5Z"/></svg>${ic(iconeDe(s))}</span>`;
  const selo = (s) => {
    /* minicurso: inscrito no SUAP, ou as vagas preenchidas (discreto) */
    if (inscrito(s)) return `<span class="ses-selo inscrito">${ic('check')}Inscrito</span>`;
    if (comInscricao(s) || (inscDireta() && inscPede(s))) return vagasLinha(s);
    if (s.emBreve) return '<span class="ses-selo breve">Detalhes em breve</span>';
    /* "agora" já aparece na linha do tempo */ if (!s.seats) return '';
    const n = s.seats - s.taken;
    return n <= 0
      ? '<span class="ses-selo cheio">Esgotado</span>'
      : n <= 5
        ? `<span class="ses-selo pouca">${n === 1 ? 'Última vaga' : `Últimas ${n}`}</span>`
        : '';
  };
  const rosto = (s) => {
    if (!s.initials && !s.speakerShort) return '';
    const ps = pessoasDe(s);
    return ps.length > 1
      ? `<span class="ses-rostos">${ps
          .slice(0, 4)
          .map((p) => spAv(p))
          .join('')}${ps.length > 4 ? `<span class="ava">+${ps.length - 4}</span>` : ''}</span>`
      : spAv(s);
  };
  /* minicurso em sala comum (sem computadores): quem vai leva o próprio notebook */
  const leveNotebook = `<span class="ses-selo notebook">${ic('laptop')}Leve notebook</span>`;
  const card = (s, quem) =>
    `<li class="ses tp-${tipoDe(s).k} ${S.saved.has(s.id) || s.speakerId === String(D.person.id) ? 'mine' : ''}" ${goOf(s)}>${hexa(s)}<div class="ses-tx"><h4>${s.title}</h4><p class="ses-meta">${rosto(s)}${quem ? `<span class="ses-quem">${quem}</span>` : ''}<span class="ses-onde">${s.room}</span></p>${s.notebook ? `<span class="ses-selos">${selo(s)}${leveNotebook}</span>` : selo(s)}</div>${bm(s)}</li>`;
  /* selo curto do campeonato: só o que importa para decidir (vagas, ao vivo, fim) */
  const chipCurto = (stt) => {
    const [k, l] = window.TOUR.status(stt);
    const curto = (l.match(/\d+ vagas?/) || [l.split(' · ')[0]])[0];
    return `<span class="t-chip ${k}">${k === 'live' ? '<i></i>' : ''}${curto}</span>`;
  };
  const CARDS = {
    pal: (s) => card(s, s.speakerShort),
    mesa: (s) => card(s, ''), // os rostos já dizem quem conversa
    mini: (s) => card(s, s.speakerShort),
    /* campeonato: a arte do jogo (o banner do FIFA, a do Mortal Kombat) é o card */
    camp: (s) => {
      const t = D.tournaments.find((x) => x.id === s.tournament);
      if (!t) return CARDS.out(s);
      const stt = tourSt(t);
      const me = tourMine(stt) >= 0;
      return `<li class="ses-camp ${t.theme}" ${goOf(s)}>${gameArt(t)}<span class="ses-camp-tx">${titleOf(t)}<small>${s.room} · ${t.format}</small></span><span class="ses-camp-chip">${me ? `<span class="t-chip me">${ic('check')}Na chave</span>` : chipCurto(stt)}</span></li>`;
    },
    out: (s) => card(s, s.speakerShort || s.type),
  };
  const row = (s) => (CARDS[tipoDe(s).g] || CARDS.out)(s);
  const agora = list.filter(isNow).length;
  const meus = D.sessions.filter((x) => x.day === day && S.saved.has(x.id)).length;
  const dia = dayOf(day);
  return {
    html: `<header class="apphead"><h1 class="title">${f === 'saved' ? 'Minha agenda' : 'Programação'}</h1><button class="iconbtn" data-act="finder" aria-label="Buscar">${ic('search')}</button></header>
      <div class="pad stack agenda">
        <div class="days st" style="--i:0;--k:${idx};--n:${D.days.length}"><i class="days-ind"></i>${D.days.map((d) => `<button class="${d.day === day ? 'on' : ''}" data-act="day" data-day="${d.day}">${d.week}<b>${d.day}</b></button>`).join('')}</div>
        <p class="ag-resumo st" ${st(1)}><b>${dia.long ? dia.long.split(',')[0] : dia.week}</b><span>${list.length} ${list.length === 1 ? 'atividade' : 'atividades'}${agora ? ` · <em>${agora} agora</em>` : ''}${meus ? ` · ${meus} ${meus === 1 ? 'sua' : 'suas'}` : ''}</span></p>
        ${inscAte() ? `<p class="ag-prazo st" ${st(1)}>${ic('clock')}<span>Inscrições até <b>${inscAte()}</b></span></p>` : ''}
        ${lugar ? `<p class="ag-lugar st" ${st(1)}>${ic('map')}<span>Só no <b>${lugar.nome}</b></span><button data-act="agendaLugar" aria-label="Mostrar todos os lugares">${ic('x')}</button></p>` : ''}
        <div class="chips ag-chips st" ${st(1)}>${filters.map(([k, t]) => `<button class="${k === f ? 'on' : ''} f-${tp(k)}" data-act="filter" data-f="${k}">${TIPOS_G.has(k) ? '<i></i>' : ''}${k === 'saved' ? ic('bookmark') : ''}${t}</button>`).join('')}</div>
        <div class="agenda-list ag-trilho" data-swap>
        ${
          slots.length
            ? slots
                .map((t, si) => {
                  const noSlot = list.filter((s) => s.time === t);
                  const vivo = noSlot.some(isNow);
                  return `<div class="slot st ${vivo ? 'now' : ''}" ${st(2 + si)}><time>${t}${vivo ? '<em>agora</em>' : ''}</time><div>${noSlot.filter((s) => S.saved.has(s.id)).length > 1 ? `<p class="clash">${ic('info')}Você salvou mais de uma atividade neste horário.</p>` : ''}<ul class="ag">${noSlot.map(row).join('')}</ul></div></div>`;
                })
                .join('')
            : f === 'saved'
              ? savedEmpty(day)
              : `<div class="empty st" ${st(2)}>${illo('mark')}<h3>Nada neste dia</h3><p>Escolha outro filtro para ver mais atividades.</p><button class="btn soft" data-act="filter" data-f="all">Ver tudo</button></div>`
        }
        </div>

      </div>`,
  };
};

/* Materiais: arquivos enviados (PDF, imagem, ZIP, slides) e links (GitHub, YouTube, Drive, sites). Tocar abre o
     visualizador dentro do app; o GitHub vira um cartão com os dados públicos do repositório. */
const GH = /github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#]|$)/i;
const YT = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([\w-]{6,})/i;

function formularioEventoSuap() {
  const cadastro = S.cadastroSuap;
  if (!S.auth || !cadastro || cadastro.pessoa !== D.person.serverId) return '';
  if (cadastro.enviado)
    return '<section class="card"><b>Inscrição no SUAP</b><p>Dados enviados à organização. Aguarde a importação no SUAP.</p></section>';
  return `<button type="button" class="org-cta" data-abrir-suap aria-haspopup="dialog"><span><b>Sua inscrição no SUAP está pendente</b><small>Preencher cadastro do evento</small></span>${ic('chev')}</button><dialog class="suap-modal" aria-labelledby="suap-titulo">
    <header><img src="assets/suap-logo.svg" alt="SUAP"><button type="button" data-fechar-suap aria-label="Fechar">×</button></header>
    <h2 id="suap-titulo">Complete sua inscrição</h2>
    <form data-form="cadastro-evento-suap"><p>Falta só o seu CPF. A equipe do ${EVT} envia seus dados ao SUAP.</p>
    <dl class="suap-conta"><dt>Nome</dt><dd>${esc(cadastro.nome)}</dd>${cadastro.email ? `<dt>E-mail</dt><dd>${esc(cadastro.email)}</dd>` : ''}</dl>
    <label>CPF<input placeholder="000.000.000-00" name="cpf" required inputmode="numeric" maxlength="14" autocomplete="off"></label>
    ${cadastro.email ? '' : '<label>E-mail<input name="email" type="email" required maxlength="254" autocomplete="email"></label>'}
    <button class="btn primary" type="submit">Enviar para a organização</button><p role="status"></p></form></dialog>`;
}

document.addEventListener('click', (event) => {
  const abrir = event.target.closest('[data-abrir-suap]');
  if (abrir) abrir.nextElementSibling.showModal();
  const fechar = event.target.closest('[data-fechar-suap]');
  if (fechar) fechar.closest('dialog').close();
});

/* ===== app/08-atividade.js ===== */
/* app/08-atividade.js · atividade, palestrante, materiais e perguntas.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
function matInfo(m) {
  const u = m.url || '';
  if (m.kind === 'link' || /^https?:/.test(u)) {
    if (GH.test(u)) {
      const [, o, r] = GH.exec(u);
      return { tipo: 'github', icon: 'github', cls: 'gh', rot: `GitHub · ${o}/${r}` };
    }
    if (YT.test(u)) return { tipo: 'youtube', icon: 'play', cls: 'yt', rot: 'Vídeo no YouTube' };
    if (/(drive|docs)\.google\./.test(u)) return { tipo: 'link', icon: 'file', cls: 'gd', rot: 'Google Drive' };
    let host = '';
    try {
      host = new URL(u).hostname.replace(/^www\./, '');
    } catch (_) {
      /* link inválido */
    }
    return { tipo: 'link', icon: 'link', cls: 'link', rot: host || 'Link' };
  }
  const k = m.kind === 'link' ? 'pdf' : m.kind;
  return {
    tipo: k === 'pdf' ? 'pdf' : k === 'imagem' ? 'imagem' : 'arquivo',
    icon: k === 'zip' ? 'zip' : k === 'imagem' ? 'image' : 'pdf',
    cls: k,
    rot: m.meta || { pdf: 'PDF', zip: 'ZIP', slides: 'Slides', texto: 'Texto' }[k] || 'Arquivo',
  };
}
function materialRow(m, i) {
  const inf = matInfo(m);
  return `<li class="mat st" ${st(6 + i)} data-act="mat-abrir" data-url="${esc(m.url || '')}" data-kind="${esc(m.kind || '')}" data-name="${esc(m.name)}" data-meta="${esc(m.meta || '')}" role="button" tabindex="0"><span class="mat-ic ${inf.cls}">${ic(inf.icon)}</span><span class="mat-tx"><b>${esc(m.name)}</b><small>${m.fresh ? `<em>${m.fresh}</em>` : esc(inf.tipo === 'link' || inf.tipo === 'github' || inf.tipo === 'youtube' ? inf.rot : m.meta || inf.rot)}</small></span>${ic('chev', 'i mat-go')}</li>`;
}
const ghCache = {};
async function ghRepo(o, r) {
  const k = `${o}/${r}`;
  if (ghCache[k]) return ghCache[k];
  const res = await fetch(`https://api.github.com/repos/${encodeURIComponent(o)}/${encodeURIComponent(r)}`, {
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (!res.ok) throw new Error('GitHub indisponível');
  return (ghCache[k] = await res.json());
}
const numK = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace('.', ',')} mil` : String(n));
async function matAbrir(m) {
  const inf = matInfo(m);
  let url = assetUrl(m.url);
  if (!url) {
    toast('Este material ainda não tem arquivo nem link.');
    return;
  }
  if (url.startsWith('data:')) {
    try {
      url = URL.createObjectURL(await (await fetch(url)).blob());
    } catch (_) {
      /* fica o data: */
    }
  }
  const baixar = m.url && m.url.startsWith('/api/') ? `${url}${url.includes('?') ? '&' : '?'}baixar=true` : url;
  let corpo;
  if (inf.tipo === 'pdf') corpo = `<iframe class="mv-doc" src="${esc(url)}#view=FitH" title="${esc(m.name)}"></iframe>`;
  else if (inf.tipo === 'imagem') corpo = `<div class="mv-img"><img src="${esc(url)}" alt="${esc(m.name)}"></div>`;
  else if (inf.tipo === 'youtube')
    corpo = `<div class="mv-vid"><iframe src="https://www.youtube-nocookie.com/embed/${esc(YT.exec(m.url)[1])}" title="${esc(m.name)}" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`;
  else if (inf.tipo === 'github')
    corpo = `<div class="mv-gh" data-gh="${esc(m.url)}"><div class="gh-card carregando">${ic('github')}<b>${esc(GH.exec(m.url)[1])}/${esc(GH.exec(m.url)[2])}</b><small>Carregando o repositório…</small></div></div>`;
  else
    corpo = `<div class="mv-card"><span class="mat-ic ${inf.cls} big">${ic(inf.icon)}</span><b>${esc(m.name)}</b><small>${esc(inf.rot)}</small></div>`;
  const acoes =
    inf.tipo === 'github'
      ? `<a class="btn primary" href="${esc(url)}" target="_blank" rel="noopener">${ic('github')}Abrir no GitHub</a><button class="btn soft" data-act="mv-clone" data-url="${esc(m.url.replace(/\/$/, ''))}.git">${ic('copy')}Copiar git clone</button>`
      : inf.tipo === 'link' || inf.tipo === 'youtube'
        ? `<a class="btn primary" href="${esc(url)}" target="_blank" rel="noopener">${ic('open')}Abrir ${inf.tipo === 'youtube' ? 'no YouTube' : 'o link'}</a>`
        : `<a class="btn soft" href="${esc(url)}" target="_blank" rel="noopener">${ic('open')}Nova aba</a><a class="btn primary" href="${esc(baixar)}" download="${esc(m.name)}">${ic('download')}Baixar</a>`;
  openOverlay(
    `<div class="mv" role="dialog" aria-label="${esc(m.name)}"><header><span class="mat-ic ${inf.cls}">${ic(inf.icon)}</span><span><b>${esc(m.name)}</b><small>${esc(inf.rot)}</small></span><button class="iconbtn" data-act="closeov" aria-label="Fechar">${ic('x')}</button></header><div class="mv-corpo">${corpo}</div><footer>${acoes}</footer></div>`,
    'matview',
  );
  if (inf.tipo === 'github') {
    const [, o, r] = GH.exec(m.url);
    const alvo = $('.mv-gh', ov);
    try {
      const g = await ghRepo(o, r);
      if (!alvo?.isConnected) return;
      alvo.innerHTML = `<div class="gh-card"><header><img src="${esc(g.owner?.avatar_url || '')}" alt=""><span><small>${esc(g.owner?.login || o)}</small><b>${esc(g.name || r)}</b></span>${ic('github')}</header>
          ${g.description ? `<p>${esc(g.description)}</p>` : ''}
          <ul><li>${ic('star')}<b>${numK(g.stargazers_count || 0)}</b><small>estrelas</small></li><li>${ic('route')}<b>${numK(g.forks_count || 0)}</b><small>forks</small></li>${g.language ? `<li>${ic('code')}<b>${esc(g.language)}</b><small>linguagem</small></li>` : ''}</ul>
          <small class="gh-at">Atualizado em ${new Date(g.pushed_at || g.updated_at).toLocaleDateString('pt-BR')}${g.license?.spdx_id && g.license.spdx_id !== 'NOASSERTION' ? ` · ${esc(g.license.spdx_id)}` : ''}</small></div>`;
    } catch (_) {
      if (alvo?.isConnected)
        alvo.innerHTML = `<div class="gh-card">${ic('github')}<b>${esc(o)}/${esc(r)}</b><small>Sem conexão com o GitHub agora. O link abre normalmente.</small></div>`;
    }
  }
}

function questionsOf(id) {
  const list = [...(S.asked[id] || []), ...(D.questions[id] || [])].sort(
    (a, b) => b.votes + S.votes.has(b.id) - (a.votes + S.votes.has(a.id)),
  );
  if (!list.length) return '<p class="desc">Nenhuma pergunta ainda. Envie a primeira.</p>';
  return `<ul class="qa">${list.map((q) => `<li><button class="vote ${S.votes.has(q.id) ? 'on' : ''}" data-act="vote" data-q="${q.id}" aria-pressed="${S.votes.has(q.id)}" aria-label="Apoiar pergunta">${ic('up')}<b>${q.votes + (S.votes.has(q.id) ? 1 : 0)}</b></button><div><p>${esc(q.text)}</p><small>${esc(q.who)}</small></div></li>`).join('')}</ul>`;
}

/* Prévia em 3D: uma imagem parada do andar, com a sala em destaque. Lugar ainda sem marcação no mapa: sem prévia. */
const semMapa = (x) => !MOD.mapa || (!x.place && x.zone == null);
const thumb = (x, i) =>
  semMapa(x)
    ? ''
    : `<button class="mapthumb st" ${st(i)} ${mapAct(x)} aria-label="Ver ${esc(x.room || 'local')} no mapa"><canvas class="thumb3d"></canvas><span>Ver no mapa ${ic('arrow')}</span></button>`;
const mountThumb = (x) => (page) => {
  const cv = $('canvas.thumb3d', page);
  if (!cv) return;
  const draw = () => {
    if (!cv.isConnected) return;
    const ready = window.Campus3D.preview(cv, x.place ? { place: x.place } : { floor: x.floor, zone: x.zone });
    if (!ready) setTimeout(draw, 600);
  };
  setTimeout(draw, reduce ? 30 : 460);
};

/* Capa das competições com identidade própria (TEMAS): o desenho grande num hexágono, a área e um terminal de enfeite. */
const capaTema = (s) => {
  const tm = temaDe(s);
  if (!tm) return '';
  return `<div class="capa-tema capa-${s.icon} st" ${st(2)}><span class="ct-hex" aria-hidden="true">${ic(s.icon)}</span><span class="ct-tx"><small>${tm.rot}</small>${s.emBreve ? '<b>Detalhes em breve</b>' : ''}<code class="ct-tela" aria-hidden="true">${tm.tela.map((l) => `<span>${esc(l)}</span>`).join('')}</code></span></div>`;
};

/* O que a pessoa ministra (cada um ministra uma atividade): a foto escolhida para ela e os dados completos. */
function taughtShow(x) {
  const d = dayOf(x.day);
  const req = x.prerequisites || (x.requirements ? [x.requirements] : []);
  const vagas = x.seats && contagemReal(x) ? Math.max(0, x.seats - (x.taken || 0)) : null;
  return `<h2 class="h st" ${st(1)}>Ministrando no ${EVT}</h2>
      <article class="mc-show st" ${st(2)}>
        <div class="mc-photo">${x.speakerPhoto ? `<img src="${esc(assetUrl(x.speakerPhoto))}" alt="${esc(x.speaker)}">` : spAv(x, true)}<span class="mc-kind">${ic(iconeDe(x))}${esc(x.type)}</span></div>
        <div class="mc-body"><h3>${esc(x.title)}</h3>
          <ul class="mc-meta"><li>${ic('cal')}${d.long} · ${x.time} às ${x.end}</li><li>${ic('pin')}${esc(whereOf(x))}</li>${vagas !== null ? `<li>${ic('users')}${vagas} de ${x.seats} vagas</li>` : x.seats ? `<li>${ic('users')}${x.seats} vagas</li>` : ''}</ul>
          ${x.description ? `<p class="mc-desc">${esc(x.description)}</p>` : ''}
          ${req.length ? `<h4>Pré-requisitos</h4><ul class="mc-req">${req.map((r) => `<li>${ic('check')}<span>${esc(r)}</span></li>`).join('')}</ul>` : ''}
          ${x.learn?.length ? `<h4>O que você vai fazer</h4><ol class="mc-learn">${x.learn.map((l, i) => `<li><b>${i + 1}</b><span>${esc(l)}</span></li>`).join('')}</ol>` : ''}
          <div class="mc-acts"><button class="btn primary" ${goOf(x)}>Ver ${esc(x.type.toLowerCase())}</button>${semMapa(x) ? '' : `<button class="btn soft" ${mapAct(x)}>${ic('route')}Como chegar</button>`}</div>
        </div></article>`;
}
/* Todos os palestrantes e ministrantes ("Ver todos" e o atalho do Início), na ordem em que se apresentam. */
Screens.speakers = () => {
  const lista = speakersList().sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
  return {
    html: `${header('Palestrantes')}<div class="pad stack">
        <ul class="splist st" ${st(0)}>${lista
          .map(
            (o) =>
              `<li data-go="speaker" data-id="${esc(o.id)}">${spAv(o)}<span><b>${esc(o.speaker)}</b><small>${esc(o.role || o.type)}</small><em>${esc(o.short)} · ${dayOf(o.day)?.week || ''} ${o.time}</em></span>${ic('chev', 'i chev')}</li>`,
          )
          .join('')}</ul>
      </div>`,
  };
};
Screens.speaker = ({ id }) => {
  const base = byId(id);
  if (!base.speaker && !base.speakerShort) return Screens.activity({ id });
  if (base.speakerId) {
    const own = base.speakerId === String(D.person.id);
    const profile = own
      ? D.person
      : otherProfile(base.speakerId) || communityPeople().find((p) => p.id === base.speakerId) || {};
    const extra = own ? cardGet() || {} : profile.card || {};
    const person = {
      ...profile,
      id: base.speakerId,
      name: base.speaker,
      officialName: base.speaker,
      initials: profile.initials || base.initials,
      photo: (own ? D.person.photo : profile.photo) || null,
      role: base.role,
      source: 'speaker',
    };
    return {
      html: `${header('Ministrante')}<div class="pad stack speaker"><div class="sp-card st" ${st(0)}>${cardPreview(extra, person, { own, taught: false })}<span class="sp-badge">${ic('mic')}Palestrante</span></div>${taughtShow(base)}</div>`,
    };
  }
  const list = D.sessions.filter((x) => (x.speakerShort || x.speaker) === (base.speakerShort || base.speaker));
  return {
    html: `${header('')}<div class="pad stack speaker">
        ${base.self ? `<div class="sp-card st" ${st(0)}>${cardPreview(cardGet() || { publish: true }, D.person)}<span class="sp-badge">${ic('mic')}Palestrante</span></div>` : `<section class="sp-hero st" ${st(0)}>${spAv(base, true)}<h1>${esc(base.speaker || base.speakerShort)}</h1>${base.role ? `<p>${esc(base.role)}</p>` : ''}</section>`}
        <h2 class="h st" ${st(1)}>${list.length === 1 ? 'Atividade' : 'Atividades'} no ${EVT}</h2>
        <ul class="splist st" ${st(2)}>${list.map((x) => `<li ${goOf(x)}><span class="date"><small>${dayOf(x.day).week}</small><b>${x.day}</b></span><span><b>${x.short}</b><small>${x.type}</small><em>${x.time} às ${x.end}${x.room ? ` · ${esc(x.room)}` : ''}</em></span>${ic('chev', 'i chev')}</li>`).join('')}</ul>
        ${
          list.some((x) => x.learn?.length)
            ? `<h2 class="h st" ${st(3)}>Assuntos</h2><ul class="learn st" ${st(4)}>${list
                .flatMap((x) => x.learn || [])
                .slice(0, 5)
                .map((l) => `<li>${ic('check')}<span>${esc(l)}</span></li>`)
                .join('')}</ul>`
            : ''
        }

      </div>`,
  };
};

Screens.activity = ({ id }) => {
  const s = byId(id);
  const here = S.present[id];
  const d = dayOf(s.day);
  const t = Object.hasOwn(TIPOS, s.type) ? tipoDe(s) : tipoDe({ type: '' });
  const icone = t.k === 'out' ? t.icon : iconeDe(s);
  const capa = s.cover
    ? `<img class="foto-atividade st" ${st(2)} src="${esc(assetUrl(s.cover))}" alt="" onerror="this.remove()">`
    : t.k === 'out'
      ? ''
      : capaTema(s);
  const sobre = s.description
    ? `<section class="sobre st" ${st(6)}><h2 class="h">Sobre</h2><p class="desc clamp" data-act="lermais">${esc(s.description)}</p></section>`
    : '';
  const assuntos = (s.learn || []).filter(Boolean);
  const levar = s.requirements ? s.requirements.split(/\n/).filter(Boolean) : s.prerequisites || [];
  const extra = [
    assuntos.length
      ? `<section class="st" ${st(7)}><h2 class="h">O que vai ter</h2><ol class="passos-aula">${assuntos.map((l) => `<li>${esc(l)}</li>`).join('')}</ol></section>`
      : '',
    levar.length
      ? `<section class="levar st" ${st(8)}><h2 class="h">${ic('laptop')}${esc(s.requirementsTitle || 'O que levar')}</h2><ul>${levar.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></section>`
      : '',
  ].join('');
  const nome = s.speakerShort || s.speaker;
  const mesa = t.g === 'mesa';
  const pessoas = mesa ? pessoasDe({ ...s, speakerShort: nome }) : (s.guests || []).filter((p) => p.name);
  const principal =
    nome && !mesa
      ? `<button class="teacher ${t.g === 'pal' ? 'quem-fala' : ''} st" ${st(2)} data-go="speaker" data-id="${id}">${spAv(s, t.g === 'pal')}<span><b>${esc(nome)}</b>${s.role ? `<small>${esc(s.role)}</small>` : ''}</span>${ic('chev', 'i card-chev')}</button>`
      : '';
  const quem =
    principal +
    (pessoas.length
      ? `<section class="roda ${mesa ? '' : 'convidados'} st" ${st(2)}>${mesa ? '<h2 class="h">Quem conversa</h2>' : ''}<ul>${pessoas
          .map(
            (p) =>
              `<li>${spAv(p)}<span><b>${esc(p.name)}</b>${p.role ? `<small class="clamp" data-act="lermais">${esc(p.role)}</small>` : ''}</span></li>`,
          )
          .join('')}</ul></section>`
      : '');
  const materiais = s.materials || [];
  const lista =
    here && materiais.length
      ? `<section class="st" ${st(4)}><h2 class="h">Materiais</h2></section><ul class="mats">${materiais.map(materialRow).join('')}</ul>`
      : '';
  const bloqueio = materiais.length
    ? `<p class="locked st" ${st(9)}>${ic('lock')}${materiais.length} ${materiais.length === 1 ? 'material' : 'materiais'} depois da presença</p>`
    : '';
  if (s.simple) {
    return {
      mount: mountThumb(s),
      html: `${header('')}<div class="pad stack detail detalhe-v2">
          <span class="kind kind-tp tp-${t.k} st" ${st(0)}>${ic(icone)}${esc(s.type)}</span>
          <h1 class="title-lg st" ${st(1)}>${esc(s.title)}</h1>
          <ul class="info st" ${st(2)}><li>${ic('cal')}${d.long} · ${s.time} às ${s.end}</li>${s.room ? `<li>${ic('pin')}${esc(whereOf(s))}</li>` : ''}</ul>
          ${thumb(s, 3)}
          ${capa}${quem}${sobre}${extra}${here ? lista : bloqueio}
        </div>
        ${semMapa(s) ? '' : `<div class="cta-bar"><button class="btn primary big" ${mapAct(s)}>${ic('route')}Como chegar</button></div>`}`,
    };
  }
  if (here) {
    return {
      html: `${header('', { right: `<button class="iconbtn" data-act="share" data-id="${id}" aria-label="Enviar para o computador">${ic('laptop')}</button>` })}
        <div class="pad stack class-open detalhe-v2">
          <div class="co-head st" ${st(0)}><span class="tag ok">${ic('check')}${S.left[id] ? `Das ${here} às ${S.left[id]}` : `Presença às ${here}`}</span><span class="kind">${ic(icone)}${esc(s.type)}${s.room ? ` · ${esc(s.room)}` : ''}</span></div>
          <h1 class="title-lg st" ${st(1)}>${esc(s.title)}</h1>
          ${capa}
          <div class="co-rapido st" ${st(1)}>${materiais.length ? `<button data-act="rolar" data-alvo=".mats">${ic('file')}Materiais <em>${materiais.length}</em></button>` : ''}<button data-act="ask" data-id="${id}">${ic('chat')}Perguntar</button><button data-act="${S.left[id] ? 'avaliar' : 'rolar'}" data-id="${id}" data-alvo=".rate-lock">${ic('star')}${notaDe(id) ? `${notaDe(id)}/5` : 'Avaliar'}</button></div>
          ${quem}
          <button class="sendpc st" ${st(3)} data-act="share" data-id="${id}"><span class="sp-ic">${ic('laptop')}</span><span><b>Abrir no computador</b><small>${esc(linkAtividade(id))}</small></span>${ic('chev')}</button>
          ${lista}${sobre}${extra}
          <section class="block st" ${st(12)}><div class="sec"><h2>Perguntas</h2><button data-act="ask" data-id="${id}">Perguntar</button></div>${questionsOf(id)}</section>
          <div class="st" ${st(13)}>${rateBlock(id)}</div>
        </div>`,
    };
  }
  const lembrete = S.reminders.has(id);
  const vagasRestam = s.seats && contagemReal(s) ? Math.max(0, s.seats - (s.taken || 0)) : null;
  const blocos = `<div class="glance st" ${st(3)}>
        <div class="gl-quando"><small>${d.week} · ${diaMes(s.day)}</small><b>${s.time}</b><span>até ${s.end}${duracao(s) ? ` · ${duracao(s)}` : ''}</span></div>
        ${s.seats && vagasRestam == null ? `<div class="gl-vagas"><small>Vagas</small><b>${s.seats}</b><span>no total</span></div>` : ''}
        ${vagasRestam == null ? '' : `<div class="gl-vagas ${vagasRestam === 0 ? 'cheio' : vagasRestam <= 5 ? 'pouca' : ''}"><small>Vagas</small><b>${vagasRestam === 0 ? 'Esgotado' : vagasRestam}</b>${vagasRestam ? `<span>de ${s.seats}</span>` : ''}${seatBar(s)}</div>`}
      </div>`;
  /* minicurso: a inscrição é no SUAP (vaga limitada); o app mostra se a pessoa já está inscrita ou leva até lá */
  const link = inscApp(s) ? '' : linkInscricao(s);
  const inscricao =
    inscApp(s)?.aberta === false
      ? ''
      : inscApp(s)
        ? inscBloco(s)
        : inscrito(s)
          ? `<div class="inscricao ok st" ${st(3)}>${ic('check')}<span><b>Inscrição feita</b><small>Você se inscreveu pelo SUAP. Chegue no horário para registrar a presença.</small></span></div>`
          : !comInscricao(s)
            ? ''
            : `<div class="inscricao st" ${st(3)}>${ic('id')}<span><b>${vagasRestam === 0 ? 'Vagas esgotadas' : 'Inscrição pelo SUAP'}</b><small>${vagasRestam === 0 ? 'Confira no SUAP se abriu alguma vaga.' : 'Vagas limitadas: a inscrição é feita no SUAP, pelo botão abaixo. Cada pessoa se inscreve em um minicurso só.'}</small></span></div>`;
  const lugar =
    semMapa(s) && !s.room && !s.notebook
      ? ''
      : semMapa(s)
        ? `<div class="lugar sem-mapa st" ${st(4)}><span class="lg-tx"><b>${esc(s.room || 'Local a confirmar')}</b><small>${s.notebook ? 'Leve seu próprio notebook' : 'Ainda sem marcação no mapa'}</small></span></div>`
        : `<button class="lugar st" ${st(4)} ${mapAct(s)} aria-label="Ver ${esc(s.room || 'local')} no mapa"><canvas class="thumb3d"></canvas><span class="lg-tx"><b>${esc(s.room || 'Local a confirmar')}</b><small>${s.notebook ? 'Leve seu próprio notebook' : Number.isInteger(s.floor) ? floorOf(s.floor).label : ''}</small></span><span class="lg-ir">${ic('route')}Como chegar</span></button>`;
  const lembrar = `<button class="remindrow st ${lembrete ? 'on' : ''}" ${st(5)} data-act="remind" data-id="${id}" aria-pressed="${lembrete}">${ic('alarm')}<span>${lembrete ? `Lembrete às ${hhmm(toMin(s.time) - LEAD)}` : `Lembrar ${LEAD} min antes`}</span><i class="switch"></i></button>`;
  /* competição de jogos sem chave publicada: os jogos do ano (tela Campeonatos) e a inscrição pelo formulário */
  const jogos = t.g === 'camp' && !s.tournament && s.type === 'Campeonato' ? jogosAno() : null;
  const prazo = jogos && prazoJogos(jogos);
  const blocoJogos = jogos
    ? `<section class="jg-ativ st" ${st(6)}><div class="sec"><h2>Os jogos</h2><button data-go="games">Inscrição e regras</button></div><div class="jg-trilho">${jogos.jogos
        .map(
          (g) =>
            `<button data-go="jogoRegras" data-id="${g.id}"><img src="${assetUrl(g.arte)}" style="object-position:${g.foco || '50% 50%'}" alt="" loading="lazy" onerror="this.remove()"><b>${esc(g.nome)}</b><small>${g.esgotado ? 'Esgotado' : `${g.vagas} vagas`}</small></button>`,
        )
        .join(
          '',
        )}</div><p class="jg-sub">${prazo.t}. A vaga é pedida no formulário dos jogos, à parte do SUAP.</p></section>`
    : '';
  const perguntas =
    t.g === 'pal' || t.g === 'mesa'
      ? `<section class="block st" ${st(7)}><div class="sec"><h2>Perguntas</h2><button data-act="ask" data-id="${id}">Perguntar</button></div>${questionsOf(id)}</section>`
      : '';
  return {
    mount: mountThumb(s),
    html: `${header('', { right: comInscricao(s) || inscrito(s) || (inscDireta() && inscPede(s)) ? '' : `<button class="iconbtn bm ${S.saved.has(id) ? 'on' : ''}" data-act="save" data-id="${id}" aria-label="${S.saved.has(id) ? 'Remover da agenda' : 'Salvar na agenda'}">${ic('bookmark')}</button>` })}
      <div class="pad stack detail detalhe-v2">
        <span class="kind kind-tp tp-${t.k} st" ${st(0)}>${ic(icone)}${esc(s.type)}</span>
        <h1 class="title-lg st" ${st(1)}>${esc(s.title)}</h1>
        ${capa}
        ${API && pendenteDe(id) ? `<p class="leitura-pendente st" ${st(1)}>${ic('qr')}<span><b>Leitura guardada, ainda sem valer.</b> O app envia a presença quando a internet voltar.</span></p>` : ''}
        ${mesa ? '' : quem}
        ${blocos}
        ${inscricao}
        ${lugar}
        ${mesa ? quem : ''}
        ${lembrar}
        ${DEMO && lembrete ? `<button class="remindtest st" ${st(5)} data-act="remindtest" data-id="${id}">${ic('bell')}Ver como o lembrete chega</button>` : ''}
        ${sobre}
        ${blocoJogos}
        ${extra}
        ${perguntas}
        ${bloqueio}
      </div>
      <div class="cta-bar">${
        comInscricao(s) && !inscrito(s) && link
          ? `<a class="btn ${vagasRestam === 0 ? 'soft' : 'primary'} big" href="${esc(link)}" target="_blank" rel="noopener">${ic('open')}${vagasRestam === 0 ? 'Ver no SUAP' : 'Inscrever-se no SUAP'}</a>`
          : prazo?.k === 'aberta'
            ? botaoFormulario(jogos)
            : inscAberta(s) || inscPodeSair(s)
              ? inscBotao(s)
              : `<button class="btn primary big" data-act="scan">${ic('qr')}Registrar presença</button>`
      }</div>`,
  };
};

const searchBtn = () =>
  `<button class="search" data-act="finder">${ic('search')}<span>Buscar sala, atividade, banheiro…</span></button>`;
/* Parte de baixo do mapa: controles à direita, abas e busca perto do polegar e, por último, a folha do lugar. */
const mapBottom = (sheet, extra = '') =>
  `<div class="map-bottom ${/class="sheet-card[^"]*detail/.test(sheet) ? 'has-detail' : ''}">${camCtrl()}<div class="map-dock">${extra}${viewSeg()}${!window.ASSET_DATA && new URLSearchParams(location.search).get('mapa') === 'novo' ? `<button class="btn soft" data-act="mapanovo">Explorar novo mapa 3D</button>` : ''}${searchBtn()}</div>${sheet}</div>`;
const MAP_TABS = [
  ['evento', 'Evento'],
  ['bloco', 'Andares'],
  ['campus', 'Campus'],
];
const viewSeg = () =>
  `<div class="seg" style="--k:${MAP_TABS.findIndex(([v]) => v === S.mapView)}"><i class="seg-ind"></i>${MAP_TABS.map(([v, t]) => `<button class="${S.mapView === v ? 'on' : ''}" data-act="mapview" data-v="${v}">${t}</button>`).join('')}</div>`;
const dimToggle = () => {
  if (!window.Campus3D.canUse3D()) return '';
  const f = window.Campus3D.isFlat();
  return `<div class="dim" role="group" aria-label="Tipo de vista" style="--k:${f ? 1 : 0}"><i></i><button class="${f ? '' : 'on'}" data-act="dim" data-v="3d" aria-pressed="${!f}">3D</button><button class="${f ? 'on' : ''}" data-act="dim" data-v="2d" aria-pressed="${f}">2D</button></div>`;
};
const EVENT_PLACES = ['principal', 'auditorio', 'cantina', 'patio'];

/* ===== app/09-campus-e-mapa.js ===== */
/* app/09-campus-e-mapa.js · ficha do campus, tela grande do computador e mapa embutido.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
function campusSheet() {
  const id = S.campusPlace;
  if (!id) return '';
  const p = D.places[id];
  /* Sol nas fachadas (cartas solares da dissertação de 2012) e, com a luz do horário ligada, o sol de agora. */
  const sunLine = () => {
    const FAC = { norte: 'do auditório', oeste: 'da frente', leste: 'dos fundos', sul: 'da rampa' };
    const s = window.Campus3D.sunInfo?.(skyHour);
    if (!s || !s.up) return '';
    const lados = Object.keys(s.facades)
      .filter((k) => s.facades[k])
      .map((k) => FAC[k]);
    return lados.length ? `<p class="sh-src">☀ Sol agora no lado ${lados.join(' e no lado ')}.</p>` : '';
  };
  const on = window.Campus3D.routeOn(id);
  return `<div class="sheet-card campus-sheet detail"><i class="grab"></i>
      <div class="sh-top"><div><strong>${p.name}</strong></div><button class="iconbtn sm" data-act="placeclose" aria-label="Fechar">${ic('x')}</button></div>
      <p class="sh-text">${p.text}</p>
      ${p.sun ? sunLine() : ''}
      ${p.projeto ? `<p class="sh-src">${p.projeto}</p>` : ''}
      <div class="sh-btns">
        ${!window.Campus3D.hasRoute(id) ? '' : `<button class="btn ${p.floors || p.link || p.plan ? 'soft' : 'primary'}" data-act="placeroute" data-id="${id}">${ic('route')}${on ? 'Rota no mapa' : 'Como chegar'}</button>`}
        ${p.floors ? `<button class="btn primary" data-act="enterbloco">${ic('building')}Ver os andares</button>` : ''}
        ${p.link && GRUPO ? `<button class="btn primary" data-go="${p.link}">Sobre o ${GRUPO.sigla}</button>` : ''}
        ${p.plan ? `<button class="btn primary" data-act="openmap" data-floor="${p.plan[0]}" data-zone="${p.plan[1]}">${ic('building')}Ver na planta</button>` : ''}
      </div>
    </div>`;
}

/* Mapa padrão: o novo (mapa3d/, WebGL), embutido na aba Mapa. O mapa anterior do app (campus3d.js, Canvas) continua
     guardado como "Mapa clássico": Perfil → Personalizar → Mapa, ou ?mapa=classico. A exportação em arquivo único
     (index.html da raiz) e a qualidade "2D" usam sempre o clássico. */
const mapaEscolhido = () => {
  const q = new URLSearchParams(location.search).get('mapa');
  return q === 'novo' || q === 'classico' ? q : UI.mapa || 'novo';
};
const mapaNovoOn = () =>
  !window.ASSET_DATA && mapaEscolhido() === 'novo' && window.Campus3D?.quality?.().setting !== 'simples';
/* ---- computador: sem moldura de celular. O app fica numa coluna à esquerda e o mapa ocupa o resto da tela, no modo
     Evento (o passeio virou segredo do mapa). "Ver como celular" volta para a moldura; a escolha fica em etal-moldura. ---- */
const wideMq = matchMedia('(min-width: 1000px) and (pointer: fine)');
let palcoFrame = null,
  palcoPronto = false,
  palcoFila = null;
const dadosMapa = (extra = {}) => ({
  type: 'etal:mapa:abrir',
  ...extra,
  tema: isDark() ? 'escuro' : 'claro',
  proxima: proximaMinha(),
  origem: origemAgora(),
  foto: assetUrl(D.person.photo) || null,
  nome: D.person.name || '',
  hour: skyHour,
  reduced: reduce,
  agora: { day: D.now.day, time: D.now.time },
  sessions: D.sessions.map((x) => ({
    id: x.id,
    title: x.title,
    time: x.time,
    end: x.end,
    day: x.day,
    week: dayOf(x.day)?.week,
    mes: dayOf(x.day)?.mes,
    type: x.type,
    room: x.room,
    place: x.place,
    tournament: x.tournament,
    floor: x.floor,
    zone: x.zone,
  })),
  rooms: Object.fromEntries(
    P.floors.flatMap((f) => f.zones.filter((z) => z.roomNumber).map((z) => [`${f.level}:${z.id}`, z.roomNumber])),
  ),
});
/* "Ver na programação" no cartão de um lugar do mapa: a Agenda abre só com as atividades dele */
window.addEventListener('message', (e) => {
  if (e.origin !== location.origin || e.data?.type !== 'etal:mapa:programacao') return;
  const frames = [palcoFrame, mapaFixo?.querySelector('iframe')].filter(Boolean);
  if (!frames.some((f) => f.contentWindow === e.source)) return;
  const ids = Array.isArray(e.data.ids) ? e.data.ids.filter((id) => D.sessions.some((x) => x.id === id)) : [];
  if (!ids.length) return;
  S.agendaLugar = { nome: String(e.data.nome || 'Este lugar').slice(0, 60), ids };
  S.agendaFilter = 'all';
  if (D.days.some((d) => d.day === e.data.dia)) S.agendaDay = e.data.dia;
  switchTab('agenda', true);
});
window.addEventListener('message', (e) => {
  if (e.origin !== location.origin || e.data?.type !== 'etal:mapa:atividade') return;
  const frames = [palcoFrame, mapaFixo?.querySelector('iframe')].filter(Boolean);
  if (!frames.some((f) => f.contentWindow === e.source)) return;
  const activity = D.sessions.find((x) => x.id === e.data.id);
  if (activity) push(activity.tournament ? 'tournament' : 'activity', { id: activity.tournament || activity.id });
});
const palcoOn = () => document.documentElement.classList.contains('wide');
function palcoEnviar(extra) {
  if (!palcoFrame) return;
  if (!palcoPronto) {
    palcoFila = extra;
    return;
  }
  palcoFrame.contentWindow.postMessage(dadosMapa(extra), location.origin);
  palcoFrame.focus();
}
function telaGrande() {
  const q = new URLSearchParams(location.search);
  const on = wideMq.matches && !q.has('moldura') && localStorage.getItem('etal-moldura') !== '1' && mapaNovoOn();
  document.documentElement.classList.toggle('wide', on);
  const host = $('#palco'),
    bt = $('#moldura-btn');
  if (bt) {
    bt.hidden = !wideMq.matches;
    bt.textContent = on ? 'Ver como celular' : 'Usar a tela toda';
    bt.onclick = () => {
      localStorage.setItem('etal-moldura', on ? '1' : '0');
      location.reload();
    };
  }
  if (!host) return;
  if (on && !palcoFrame) {
    palcoFrame = document.createElement('iframe');
    palcoFrame.title = 'Mapa do campus em tela grande';
    palcoFrame.allow = 'fullscreen';
    palcoFrame.src = `mapa3d/index.html?aba=1&tema=${isDark() ? 'escuro' : 'claro'}`;
    document.addEventListener('etal:tema', () => palcoEnviar({}));
    host.append(palcoFrame);
    host.hidden = false;
  }
  if (!on && palcoFrame) {
    palcoFrame.remove();
    palcoFrame = null;
    palcoPronto = false;
    host.hidden = true;
  }
}
/* o mapa avisa quando entra e sai do passeio: no celular ele fica com a tela toda */
window.addEventListener('message', (e) => {
  if (e.origin === location.origin && e.data?.type === 'etal:mapa:passeio' && !palcoOn())
    document.documentElement.classList.toggle('passeio-cheio', !!e.data.on);
});
window.addEventListener('message', (e) => {
  if (
    !palcoFrame ||
    e.origin !== location.origin ||
    e.source !== palcoFrame.contentWindow ||
    e.data?.type !== 'etal:mapa:pronto'
  )
    return;
  palcoPronto = true;
  palcoFrame.contentWindow.postMessage(dadosMapa(palcoFila || {}), location.origin);
  palcoFila = null;
});
/* na tela grande, a aba Mapa do app só comanda o mapa ao lado */
const telaMapaAoLado = () => ({
  html: `${header('Mapa')}<div class="pad stack lado-mapa">
      <p class="lado-tx st" ${st(0)}>O mapa está aberto ao lado, em tela grande. Escolha como quer ver:</p>
      <button class="lado-op st" ${st(1)} data-act="palco" data-mode="evento">${ic('map')}<span><b>Ver o evento e buscar salas</b><small>Busca, rotas e as partes do evento em cores</small></span>${ic('chev')}</button>
      <button class="lado-op st" ${st(2)} data-act="palco" data-mode="campus">${ic('pin')}<span><b>Campus inteiro</b><small>Todos os prédios, o bairro e o bloco por dentro</small></span>${ic('chev')}</button>
      <button class="lado-op st" ${st(3)} data-act="palco" data-mode="andares">${ic('building')}<span><b>Andares do bloco principal</b><small>O prédio aberto, andar por andar</small></span>${ic('chev')}</button>
      <div class="sec st" ${st(4)}><h2>Como chegar</h2></div>
      <ul class="next st" ${st(5)}>${D.sessions
        .filter((x) => Number.isInteger(x.floor) && x.zone && D.enrolled.includes(x.id))
        .slice(0, 4)
        .map(
          (n) =>
            `<li data-act="openmap" data-floor="${n.floor}" data-zone="${n.zone}"><span class="date"><small>${dayOf(n.day).week}</small><b>${n.day}</b></span><span class="next-tx"><b>${n.short}</b><small>${n.time} · ${n.room}</small></span>${ic('chev')}</li>`,
        )
        .join('')}</ul>
    </div>`,
});
/* O mapa 3D fica num iframe só, criado na primeira vez e nunca removido: trocar de aba apenas o esconde. Antes ele
     era recriado a cada abertura da aba Mapa e o campus inteiro era montado de novo (vários segundos no celular). */
let mapaFixo = null,
  mapaPronto = false,
  mapaFila = null;
const dadosAba = (type, pedida = {}) => ({
  type,
  ...pedida,
  tema: isDark() ? 'escuro' : 'claro',
  proxima: proximaMinha(),
  origem: origemAgora(),
  foto: assetUrl(D.person.photo) || null,
  nome: D.person.name || '',
  hour: skyHour,
  reduced: reduce,
  agora: { day: D.now.day, time: D.now.time },
  sessions: D.sessions.map((x) => ({
    id: x.id,
    title: x.title,
    time: x.time,
    end: x.end,
    day: x.day,
    week: dayOf(x.day)?.week,
    mes: dayOf(x.day)?.mes,
    type: x.type,
    room: x.room,
    place: x.place,
    tournament: x.tournament,
    floor: x.floor,
    zone: x.zone,
  })),
  rooms: Object.fromEntries(
    P.floors.flatMap((f) => f.zones.filter((z) => z.roomNumber).map((z) => [`${f.level}:${z.id}`, z.roomNumber])),
  ),
});
function mapaFixoEnviar(type, pedida) {
  if (!mapaPronto) {
    mapaFila = pedida;
    return;
  }
  mapaFixo.querySelector('iframe').contentWindow.postMessage(dadosAba(type, pedida), location.origin);
}
function mapaFixoCriar() {
  if (mapaFixo) return mapaFixo;
  mapaFixo = document.createElement('div');
  mapaFixo.className = 'mapa-fixo';
  mapaFixo.hidden = true;
  mapaFixo.innerHTML = `<iframe title="Mapa do campus" allow="fullscreen" src="mapa3d/index.html?aba=1&tema=${isDark() ? 'escuro' : 'claro'}"></iframe>`;
  /* trocou o tema no app: o mapa acompanha */
  document.addEventListener('etal:tema', () => {
    if (mapaPronto) mapaFixoEnviar('etal:mapa:sincronizar', {});
  });
  vp.appendChild(mapaFixo);
  const frame = mapaFixo.querySelector('iframe');
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.source !== frame.contentWindow || e.data?.type !== 'etal:mapa:pronto') return;
    mapaPronto = true;
    frame.contentWindow.postMessage(dadosAba('etal:mapa:abrir', mapaFila || {}), location.origin);
    mapaFila = null;
  });
  return mapaFixo;
}
/* mostra o mapa só quando a tela visível é a do mapa (chamado por setChrome a cada troca de tela) */
const mapaFixoVer = (el) => {
  if (!mapaFixo) return;
  const ver = !!el?.querySelector('[data-mapa-fixo]');
  const voltou = ver && mapaFixo.hidden;
  mapaFixo.hidden = !ver;
  if (voltou) mapaFixoRedesenhar();
};
/* O mapa 3D só desenha quando algo muda. Escondido (display: none), o Chrome descarta a imagem já desenhada; na volta
   ficavam só os nomes dos lugares até alguém mexer no mapa. Um "resize" lá dentro faz ele desenhar de novo. */
function mapaFixoRedesenhar() {
  const w = mapaFixo?.querySelector('iframe')?.contentWindow;
  [0, 150, 450].forEach((ms) =>
    setTimeout(() => {
      try {
        w?.dispatchEvent(new Event('resize'));
      } catch (_) {
        /* ainda carregando */
      }
    }, ms),
  );
}
const telaMapaNovo = () =>
  palcoOn()
    ? telaMapaAoLado()
    : {
        html: '<div class="map-screen mapa-aba" data-mapa-fixo></div>',
        mount: () => {
          const novo = !mapaFixo;
          mapaFixoCriar();
          mapaFixo.hidden = false;
          if (!novo) mapaFixoRedesenhar();
          /* rota pedida por "Como chegar" (atividade ou sala) vai junto, uma vez; sem pedido, só sincroniza (salas, foto, hora) */
          const pedida =
            S.mapRoute && Number.isInteger(S.mapFloor) && S.mapZone
              ? { floor: S.mapFloor, zone: S.mapZone, via: S.mapVia || null }
              : S.mapPlace
                ? { place: S.mapPlace }
                : null;
          S.mapRoute = false;
          S.mapPlace = null;
          if (pedida) mapaFixoEnviar('etal:mapa:abrir', pedida);
          else if (!novo && mapaPronto) mapaFixoEnviar('etal:mapa:sincronizar', {});
        },
      };
Screens.campus = () =>
  mapaNovoOn()
    ? telaMapaNovo()
    : {
        html: `<div class="map-screen campus">
      <canvas class="campus3d" tabindex="0" role="application" aria-label="Mapa do ${INST.lugar} ${INST.nome}, com a área do evento em destaque. Arraste para mover e use os botões para aproximar."></canvas>
      ${fpsHud()}
      ${mapBottom(campusSheet())}
    </div>`,
        mount: mountCampus,
      };

/* ===== app/10-colmeia.js ===== */
/* app/10-colmeia.js · conquistas (colmeia).
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---- colmeia ---- */
const TIPOS_PALESTRA = ['Palestra', 'Mesa-redonda', 'Roda de conversa'];
/* Tudo o que a pessoa já conquistou, inclusive os favos que entram no lugar de outro (troca, em data.js). */
function combGanhos() {
  const got = new Set();
  if (S.credAt) got.add('cred');
  const presentes = Object.keys(S.present)
    .map((k) => byId(k))
    .filter(Boolean);
  presentes.forEach((x) => got.add(x.id)); // o favo do minicurso de agentes de IA tem o id da atividade
  if (presentes.some((x) => x.type === 'Minicurso')) got.add('minicurso');
  if (presentes.some((x) => TIPOS_PALESTRA.includes(x.type))) got.add('palestra');
  if (new Set(presentes.map((x) => x.day)).size >= Math.min(2, D.days.length || 2)) got.add('dois-dias');
  if (presentes.length >= 3) got.add('tres-atividades');
  if (Object.keys(S.ratings).length) got.add('rate');
  try {
    if (communityPosts(communityRead()).some((p) => String(p.author) === String(D.person.id))) got.add('publicou');
  } catch (_) {
    /* publicações ainda não carregadas */
  }
  return got;
}
/* Os favos desta pessoa: o de um minicurso específico só fica para quem foi a ele; os outros veem a troca. */
function combLista(got = combGanhos()) {
  return D.combs.map((c) => (c.troca && !got.has(c.id) ? c.troca : c));
}
function combEarned() {
  const got = combGanhos();
  return combLista(got)
    .filter((c) => got.has(c.id))
    .map((c) => c.id);
}
/* Favo de 7 células: a chegada no centro e as outras em volta. */
const COMB_POS = [
  [0, 0],
  [14, -24.2],
  [28, 0],
  [14, 24.2],
  [-14, 24.2],
  [-28, 0],
  [-14, -24.2],
];
/* Desenho de cada conquista (traço em 24 × 24), feito para caber no favo. */
const COMB_ICONS = {
  cred: '<path d="M8 3l4 5 4-5"/><rect x="5.5" y="8" width="13" height="12.5" rx="2.5"/><circle cx="12" cy="13" r="2"/><path d="M8.8 18c.7-1.400 1.800-2 3.200-2s2.500.6 3.200 2"/>',
  'react-native':
    '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><ellipse cx="12" cy="11.5" rx="3.8" ry="1.5" transform="rotate(-30 12 11.5)"/><ellipse cx="12" cy="11.5" rx="3.8" ry="1.5" transform="rotate(30 12 11.5)"/><path d="M11 18.5h2"/>',
  'react-next': '<path d="M8.5 7.500 4 12l4.500 4.500M15.500 7.500 20 12l-4.500 4.500M13.500 5l-3 14"/>',
  'saude-mental':
    '<path d="M12 20s-7.500-4.400-7.500-10A4.300 4.300 0 0 1 12 7.300 4.300 4.300 0 0 1 19.500 10c0 5.600-7.500 10-7.500 10Z"/><path d="M7.500 12.500h2.300l1.200-2.300 2 4.300 1.200-2h2.300"/>',
  'agentes-de-ia':
    '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4.500V8"/><circle cx="12" cy="3.500" r="1"/><circle cx="9.500" cy="13" r="1.200"/><circle cx="14.500" cy="13" r="1.200"/><path d="M9.500 16.300h5"/>',
  ask: '<path d="M4 6.500A2.500 2.500 0 0 1 6.500 4h11A2.500 2.500 0 0 1 20 6.500v8a2.500 2.500 0 0 1-2.500 2.500H11l-4.500 3.500V17A2.500 2.500 0 0 1 4 14.500Z"/><path d="M10 8.800a2.100 2.100 0 1 1 3.100 1.900c-.7.4-1.100.8-1.100 1.600"/><path d="M12 14.300v.1"/>',
  rate: '<path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1.100 5.800L12 16.800l-5.300 2.800 1.100-5.800-4.300-4.100 5.900-.8Z"/>',
  'tres-atividades':
    '<path d="m4.500 6.500 1.500 1.500 2.800-2.800M4.500 12.500l1.500 1.500 2.800-2.800M4.500 18.500l1.500 1.500 2.800-2.800"/><path d="M12 7h7.500M12 13h7.500M12 19h7.500"/>',
  contact:
    '<circle cx="8" cy="8.5" r="2.8"/><circle cx="16" cy="8.5" r="2.8"/><path d="M3 19c.5-3 2.400-4.800 5-4.800 1.600 0 3 .7 4 2 1-1.300 2.400-2 4-2 2.600 0 4.500 1.800 5 4.800"/>',
};
const combGlyph = (c) => COMB_ICONS[c.id] || ICONS[c.icon] || '';
const HEX = 'M0-15.300 13.250-7.650V7.650L0 15.300-13.250 7.650V-7.650Z';
/* Degradês do mel e da cera, uma vez só no documento (os favos de qualquer tela apontam para eles). */
function combDefs() {
  if (document.getElementById('cb-defs')) return;
  const d = document.createElement('div');
  d.id = 'cb-defs';
  d.setAttribute('aria-hidden', 'true');
  d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  d.innerHTML = `<svg width="0" height="0"><defs>
      <linearGradient id="cb-honey" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd761"/><stop offset=".55" stop-color="#f4ab1c"/><stop offset="1" stop-color="#d98507"/></linearGradient>
      <radialGradient id="cb-honey-in" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="#ffe58c"/><stop offset=".6" stop-color="#f7b524"/><stop offset="1" stop-color="#e7960d"/></radialGradient>
      <linearGradient id="cb-wax" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0b83a" stop-opacity=".16"/><stop offset="1" stop-color="#f0b83a" stop-opacity=".05"/></linearGradient>
      <clipPath id="cb-clip"><path d="${HEX}"/></clipPath>
    </defs></svg>`;
  document.body.appendChild(d);
}
function comb(cls = '', all = false) {
  combDefs();
  const lista = all ? D.combs : combLista();
  const got = all ? lista.map((c) => c.id) : combEarned();
  return `<svg class="hm-comb ${cls}" viewBox="-44 -42 88 84" aria-hidden="true">${lista
    .map((c, i) => {
      const on = got.includes(c.id);
      const [x, y] = COMB_POS[i];
      /* célula: borda de cera, fundo (mel cheio ou cera vazia), brilho no alto e o desenho da conquista */
      return `<g class="cell ${on ? 'on' : ''} ${S.newComb === c.id ? 'pop' : ''}" style="--n:${i}" transform="translate(${x} ${y})"><g class="cell-in"><path class="hx-rim" d="${HEX}"/><path class="hx-in" d="${HEX}" transform="scale(.8)"/>${on ? `<path class="hx-gloss" d="M-8.6-6.400 0-11.400 8.600-6.400C5-7.600-5-7.600-8.600-6.400Z"/><g clip-path="url(#cb-clip)"><rect class="hx-shine" x="-30" y="-18" width="9" height="36" transform="skewX(-20)"/></g>` : ''}<g class="glyph" transform="scale(.56) translate(-12 -12)" fill="none" stroke="currentColor" stroke-width="2.100" stroke-linecap="round" stroke-linejoin="round">${combGlyph(c)}</g></g></g>`;
    })
    .join('')}</svg>`;
}
/* Um favo só, para as linhas da lista. */
const combHex = (c, on) =>
  `<svg class="hm-hex ${on ? 'on' : ''}" viewBox="-16 -17 32 34" aria-hidden="true"><path class="hx-rim" fill="${on ? '#efa922' : 'none'}" stroke="#cb851c" d="${HEX}"/><path class="hx-in" fill="${on ? '#ffd264' : 'none'}" d="${HEX}" transform="scale(.8)"/>${on ? '<path class="hx-gloss" fill="#fff0ad" d="M-8.600-6.400 0-11.400 8.600-6.400C5-7.600-5-7.600-8.600-6.400Z"/>' : ''}<g class="glyph" color="${on ? '#5b3600' : 'currentColor'}" transform="scale(.56) translate(-12 -12)" fill="none" stroke="currentColor" stroke-width="2.100" stroke-linecap="round" stroke-linejoin="round">${combGlyph(c)}</g></svg>`;
function combCard() {
  const got = combEarned();
  const lista = combLista();
  const next = lista.find((c) => !got.includes(c.id));
  return `<button class="hm-combcard rv" data-go="colmeia">${comb()}<span class="hm-combtx"><b>Sua colmeia</b><strong>${got.length} de ${lista.length} favos</strong><span class="hm-combbar" aria-hidden="true">${lista.map((c) => `<i class="${got.includes(c.id) ? 'on' : ''}"></i>`).join('')}</span><small>${next ? `Próximo: ${next.how.charAt(0).toLowerCase()}${next.how.slice(1)}` : 'Colmeia completa!'}</small></span>${ic('chev')}</button>`;
}
Screens.colmeia = () => {
  const got = combEarned();
  const lista = combLista();
  const done = got.length === lista.length;
  return {
    html: `${header('Sua colmeia')}<div class="pad stack hm-colmeia">
        <div class="hm-bigcomb st" ${st(0)}><i class="hm-halo"></i>${comb('big')}</div>
        <p class="hm-count st" ${st(1)}><b>${got.length}</b> de ${lista.length} favos${done ? '. Colmeia completa!' : ''}</p>
        <ul class="hm-combs st" ${st(2)}>${lista
          .map((c, i) => {
            const on = got.includes(c.id);
            return `<li class="${on ? 'on' : ''}" style="--n:${i}">${combHex(c, on)}<span><b>${c.title}</b><small>${on ? 'Conquistado' : c.how}</small></span>${on ? ic('check', 'i hm-ok') : ''}</li>`;
          })
          .join('')}</ul>
        ${got.length ? `<button class="btn soft big st" ${st(3)} data-act="colmeia-compartilhar">${ic('share')}Compartilhar minha colmeia</button>` : ''}
      </div>`,
    /* a imagem fica pronta antes do toque: o navegador só abre o compartilhamento logo depois do gesto */
    mount: () => {
      if (got.length) colmeiaImagem().catch(() => {});
    },
  };
};
/* ---- imagem da colmeia para compartilhar (1080 × 1350, desenhada em SVG e passada para PNG) ---- */
const COLMEIA_FONTE = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
function colmeiaArte() {
  const got = combEarned();
  const lista = combLista();
  const celulas = lista
    .map((c, i) => {
      const on = got.includes(c.id);
      const [x, y] = COMB_POS[i];
      const borda = on
        ? `fill="url(#cs-mel)" stroke="#cf8108" stroke-width="1.3"`
        : `fill="#ffffff" fill-opacity=".07" stroke="#ffffff" stroke-opacity=".36" stroke-width="1.3"`;
      const miolo = on
        ? `fill="url(#cs-mel-in)" stroke="#fff3c4" stroke-width=".5"`
        : `fill="none" stroke="#ffffff" stroke-opacity=".2" stroke-width=".7"`;
      return `<g transform="translate(${x} ${y})"><path d="${HEX}" ${borda} stroke-linejoin="round"/><path d="${HEX}" transform="scale(.8)" ${miolo} stroke-linejoin="round"/>${on ? '<path d="M-8.6-6.4 0-11.4 8.6-6.4C5-7.6-5-7.6-8.6-6.4Z" fill="#fff" fill-opacity=".34"/>' : ''}<g transform="scale(.56) translate(-12 -12)" fill="none" stroke="${on ? '#5b3600' : '#ffffff'}" stroke-opacity="${on ? 1 : 0.42}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${combGlyph(c)}</g></g>`;
    })
    .join('');
  const evento = [D.event?.name || EVT, periodoEvento(true)].filter(Boolean).join(' · ');
  const nome = D.person?.name || '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
    <defs>
      <linearGradient id="cs-fundo" x1="0" y1="0" x2=".55" y2="1"><stop offset="0" stop-color="#243b73"/><stop offset=".8" stop-color="#1c2c55"/><stop offset="1" stop-color="#192849"/></linearGradient>
      <radialGradient id="cs-halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#f4ab1c" stop-opacity=".3"/><stop offset="1" stop-color="#f4ab1c" stop-opacity="0"/></radialGradient>
      <linearGradient id="cs-mel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd761"/><stop offset=".55" stop-color="#f4ab1c"/><stop offset="1" stop-color="#d98507"/></linearGradient>
      <radialGradient id="cs-mel-in" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="#ffe58c"/><stop offset=".6" stop-color="#f7b524"/><stop offset="1" stop-color="#e7960d"/></radialGradient>
    </defs>
    <rect width="1080" height="1350" fill="url(#cs-fundo)"/>
    <circle cx="540" cy="590" r="420" fill="url(#cs-halo)"/>
    <g font-family="${COLMEIA_FONTE}">
      <text x="80" y="130" fill="#ffcf58" font-size="34" font-weight="700" letter-spacing="6">MINHA COLMEIA</text>
      <text x="80" y="182" fill="#ffffff" fill-opacity=".72" font-size="30" font-weight="500">${esc(evento)}</text>
      <g transform="translate(540 590) scale(7.4)">${celulas}</g>
      <text x="540" y="1075" text-anchor="middle" fill="#ffffff" font-size="72" font-weight="700"><tspan fill="#ffcf58">${got.length}</tspan> de ${lista.length} favos</text>
      <text x="540" y="1140" text-anchor="middle" fill="#ffffff" fill-opacity=".88" font-size="38" font-weight="600">${esc(nome)}</text>
      <text x="540" y="1270" text-anchor="middle" fill="#ffffff" fill-opacity=".5" font-size="26" font-weight="500" letter-spacing="1">${esc(M.app.nome)} · ${esc(INST.nome)}</text>
    </g>
  </svg>`;
}
/* PNG da colmeia, guardado enquanto os favos e o nome não mudam. */
let colmeiaPng = null;
function colmeiaImagem() {
  const chave = `${combEarned().join(',')}|${D.person?.name || ''}`;
  if (colmeiaPng?.chave === chave) return colmeiaPng.blob;
  const blob = (async () => {
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(colmeiaArte())}`;
    await img.decode();
    const tela = document.createElement('canvas');
    tela.width = 1080;
    tela.height = 1350;
    tela.getContext('2d').drawImage(img, 0, 0, 1080, 1350);
    const png = await new Promise((ok) => tela.toBlob(ok, 'image/png'));
    if (!png) throw new Error('sem imagem');
    return png;
  })();
  colmeiaPng = { chave, blob };
  blob.catch(() => {
    if (colmeiaPng?.blob === blob) colmeiaPng = null;
  });
  return blob;
}
function baixarArquivo(blob, nome) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
let combSeen = null;
/* Favo recém-ganho. Quem mostrar primeiro (tela de resultado ou aviso) consome, para não repetir. */
function takeNewComb() {
  const got = combEarned();
  if (combSeen === null) {
    combSeen = got;
    return null;
  }
  const fresh = got.find((g) => !combSeen.includes(g));
  combSeen = got;
  if (!fresh) return null;
  S.newComb = fresh;
  setTimeout(() => {
    if (S.newComb === fresh) S.newComb = null;
  }, 6000);
  return combLista().find((x) => x.id === fresh);
}
function checkCombs() {
  const c = takeNewComb();
  if (c) setTimeout(() => combToast(c), 900);
}
/* Linha "novo favo" dentro das telas de resultado. */
function combRow(c) {
  const n = combEarned().length;
  return `<div class="res-comb">${comb('rc')}<span><small>Novo favo na colmeia</small><b>${esc(c.title)}</b></span><em><b>${n}</b>/${combLista().length}</em></div>`;
}
/* Aviso de favo novo: cai do topo com a colmeia e o favo acendendo. Tocar abre a colmeia. */
let combT;
function combToast(c) {
  let n = $('#combtoast');
  if (!n) {
    n = document.createElement('button');
    n.type = 'button';
    n.id = 'combtoast';
    n.className = 'combtoast';
    n.dataset.go = 'colmeia';
    n.addEventListener('click', () => n.classList.remove('show'));
    $('.screen').appendChild(n);
  }
  const got = combEarned();
  const lista = combLista();
  n.innerHTML = `<span class="ct-comb">${comb('ct')}</span>
      <span class="ct-tx"><small>${ic('star')}Novo favo na sua colmeia</small><b>${esc(c.title)}</b>
      <span class="ct-bar">${lista.map((x) => `<i class="${got.includes(x.id) ? 'on' : ''}${x.id === c.id ? ' new' : ''}"></i>`).join('')}</span></span>
      <span class="ct-n"><b>${got.length}</b>de ${lista.length}</span><i class="ct-shine"></i>`;
  n.classList.remove('show');
  void n.offsetWidth;
  n.classList.add('show');
  buzz([12, 30, 12]);
  clearTimeout(combT);
  combT = setTimeout(() => n.classList.remove('show'), 4800);
}

/* ===== app/11-ceu.js ===== */
/* app/11-ceu.js · céu do Alto Oeste pelo horário e silhueta do campus.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---- céu do Alto Oeste: muda com o horário, sem imagem nenhuma ---- */
/* visual.horizonte: "campus" (prédio do campus de Pau dos Ferros, vem do perfil "pau-dos-ferros"), "serra" (só serra e
   mata, o padrão para outras instituições) ou o endereço de uma foto ou desenho do campus da instituição. */
const HORIZONTE = M.visual?.horizonte || 'serra';
const SKY_KEYS = [
  [5, '#111a3d', '#343b6c', '#a8685e'],
  [6.25, '#3d5c9f', '#e6a174', '#fbd7a6'],
  [8.5, '#3f86d8', '#8bc1ee', '#d8eefa'],
  [14, '#2c7bd3', '#68afed', '#cfe9f8'],
  [16.75, '#4a74bd', '#efae6d', '#fbdb9b'],
  [18, '#34396f', '#c9644e', '#f4a15b'],
  [19, '#141d40', '#2b2f63', '#6d4a6e'],
  [22, '#0b1230', '#141d45', '#232c5c'],
];
const hex2 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mixC = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const css = (c) => `rgb(${c.join(',')})`;
/* Relógio do app: segue a hora do aparelho, minuto a minuto (céu, luz do mapa, "agora" da agenda e lembretes). Com
     servidor, os dias vêm da programação (ETAL_API.calendario); sem ele, continuam os do exemplo de 2025. ?ceu=<hora>, mexer no horário do céu
     ou no botão do sol fixa uma hora para demonstrar, até recarregar. */
const horaAparelho = () => {
  const d = new Date();
  return d.getHours() + d.getMinutes() / 60;
};
let skyHour = horaAparelho(),
  horaManual = false;
setInterval(() => {
  if (!horaManual && Math.abs(horaAparelho() - skyHour) > 0.5 / 60) {
    skyHour = horaAparelho();
    applySky();
    if (mapaPronto) mapaFixoEnviar('etal:mapa:sincronizar', {});
  }
}, 30000);
const skyClock = () => {
  const m = Math.round(skyHour * 60);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
/* O mapa 3D acompanha o horário do céu (noite, pôr do sol), a menos que a pessoa desligue em Personalizar. */
const syncMapHour = () => window.Campus3D?.setHour?.(UI.mapHour ? skyHour : null);
function applySky() {
  const h = skyHour;
  syncMapHour();
  let a = SKY_KEYS[0],
    b = SKY_KEYS[SKY_KEYS.length - 1];
  for (let i = 0; i < SKY_KEYS.length - 1; i++)
    if (h >= SKY_KEYS[i][0] && h <= SKY_KEYS[i + 1][0]) {
      a = SKY_KEYS[i];
      b = SKY_KEYS[i + 1];
      break;
    }
  const t = b === a ? 0 : Math.max(0, Math.min(1, (h - a[0]) / (b[0] - a[0])));
  const [c1, c2, c3] = [1, 2, 3].map((i) => mixC(hex2(a[i]), hex2(b[i]), t));
  const night = Math.max(0, Math.min(1, h < 6 ? (6 - h) / 0.8 : (h - 18.2) / 0.8));
  const navy = hex2(getComputedStyle(document.documentElement).getPropertyValue('--marca-escura').trim() || '#1b2d5c');
  const st_ = device.style;
  st_.setProperty('--sky-1', css(c1));
  st_.setProperty('--sky-2', css(c2));
  st_.setProperty('--sky-3', css(c3));
  st_.setProperty('--sil-near', css(mixC(navy, c1, 0.1 * (1 - night))));
  st_.setProperty('--sil-mid', css(mixC(navy, c2, 0.3 * (1 - night * 0.7))));
  st_.setProperty('--sil-far', css(mixC(navy, c3, 0.5 * (1 - night * 0.7))));
  st_.setProperty('--night', night.toFixed(3));
  const p = (h - 5.6) / (18.6 - 5.6);
  st_.setProperty('--sun-o', p > 0 && p < 1 ? '1' : '0');
  st_.setProperty('--sun-x', `${8 + Math.max(0, Math.min(1, p)) * 84}%`);
  st_.setProperty('--sun-y', `${74 - Math.sin(Math.max(0, Math.min(1, p)) * Math.PI) * 62}%`);
  st_.setProperty('--sun-c', p < 0.12 || p > 0.86 ? '#ffb765' : '#ffe9a8');
  const m = (h - 18.6) / 5;
  st_.setProperty('--moon-x', `${14 + Math.max(0, Math.min(1, m)) * 56}%`);
  st_.setProperty('--moon-y', `${56 - Math.sin(Math.max(0, Math.min(1, m)) * 2.2) * 40}%`);
  const clock = skyClock();
  D.now.time = D.now.fixo || clock; // o "agora" da agenda segue o mesmo relógio (fixo antes e depois do evento)
  document.querySelectorAll('[data-estado-qr]').forEach((el) => {
    const s = byId(el.dataset.estadoQr);
    if (s) el.textContent = estadoLeitura(s, !!el.dataset.entrada, !!el.dataset.saida);
  });
  const ck = $('#clock');
  if (ck) ck.textContent = clock;
  const nc = $('#nowclock');
  if (nc) nc.textContent = clock;
  const r = $('#skyr');
  if (r && document.activeElement !== r) r.value = h;
  const o = $('#skyo');
  if (o) o.textContent = clock;
  if (typeof checkReminders === 'function') checkReminders();
}
let skyAnim = 0;
function skyTo(target) {
  cancelAnimationFrame(skyAnim);
  horaManual = true;
  if (reduce) {
    skyHour = target;
    applySky();
    return;
  }
  const from = skyHour;
  const t0 = performance.now();
  const step = (n) => {
    const k = Math.min(1, (n - t0) / 1400);
    skyHour = from + (target - from) * (1 - (1 - k) ** 3);
    applySky();
    if (k < 1) skyAnim = requestAnimationFrame(step);
  };
  skyAnim = requestAnimationFrame(step);
}
/* O prédio do campus do ETAL fica só para a marca com visual.horizonte "campus" (o padrão). */
const predioArt = (predios, jan, copa) => `
      <g class="sl-b">${predios}</g><g class="sl-luz" fill="url(#sk-shade)">${predios}</g>
      <rect class="sl-plat" x="150" y="86" width="150" height="5.200"/><path class="sl-plat" d="M150 96h-32c-10 0-18 7-18 16v5.500c0-9 8-16.500 18-16.500h32Z"/><rect class="sl-plat" x="318" y="104" width="62" height="3.600"/><rect class="sl-plat" x="300" y="103" width="19" height="29" opacity=".35"/>
      <path class="sl-rim" d="M100 112c0-9 8-16 18-16h32M150 86h150M300 103h19M318 104h62M22 113.500q22-11 44 0"/>
      <g class="sl-win">${jan}<rect x="306" y="119" width="7" height="13" rx="1"/></g>
      <path class="sl-near" d="M174 120l54-7 54 7v2.200H174Z"/>${[180, 228, 276].map((x) => `<rect class="sl-near" x="${x}" y="121" width="1.500" height="12"/>`).join('')}
      <rect class="sl-near" x="236.300" y="100" width="3" height="33"/><rect class="sl-mark" x="236.800" y="103" width="2" height="4.500" rx=".6"/>
      ${copa(206, 122, 0.8)}${copa(262, 124, 0.7)}`;
/* Vista da rua, desenhada em camadas para ter profundidade: serras do Alto Oeste ao fundo, névoa, a linha de árvores,
     o campus (ginásio, auditório de fachada curva, bloco principal com as três fileiras de janelas, entrada, laboratórios,
     cobertura do pátio, obelisco), o muro e as carnaúbas na frente. As cores vêm do céu da hora. */
function skyline() {
  if (HORIZONTE !== 'campus' && HORIZONTE !== 'serra')
    return `<img class="hm-skyline hm-skyline-img" src="${esc(HORIZONTE)}" alt="">`;
  const R = (() => {
    let v = 7;
    return () => {
      v = (v * 16807) % 2147483647;
      return v / 2147483647;
    };
  })();
  /* copas em sequência, como mata vista de longe */
  const mata = (y, x0, x1, passo, amp) => {
    let d = `M${x0} 150V${y}`;
    for (let x = x0; x < x1; x += passo) {
      const h = amp * (0.45 + R() * 0.75),
        w = passo * (0.8 + R() * 0.5);
      d += `q${(w / 2).toFixed(1)} ${(-h).toFixed(1)} ${w.toFixed(1)} 0`;
      x += w - passo;
    }
    return d + `V150Z`;
  };
  const carnauba = (x, h, inc = 0) => {
    const top = [x + inc, 134 - h];
    let o = `<path class="sl-trunk" d="M${x} 136Q${x + inc * 0.2} ${134 - h * 0.5} ${top[0]} ${top[1]}"/>`;
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (1.08 + i * 0.105),
        L = 8.5 + (i % 2) * 2.2,
        ex = Math.cos(a) * L,
        ey = Math.sin(a) * L * 0.9;
      o += `<path class="sl-frond" d="M${top[0]} ${top[1]}q${(ex * 0.55).toFixed(1)} ${(ey * 0.9 - 2.2).toFixed(1)} ${ex.toFixed(1)} ${(ey + 3.4).toFixed(1)}"/>`;
    }
    return o;
  };
  const copa = (x, y, k = 1) =>
    `<path class="sl-near" d="M${x - 1} ${y + 12 * k}h2V${y}h-2Z"/><path class="sl-near" d="M${x - 9 * k} ${y}c${-4.5 * k} ${-1 * k} ${-5.5 * k} ${-7 * k} ${-1.5 * k} ${-9 * k} ${0.2 * k} ${-6 * k} ${7 * k} ${-8.5 * k} ${10.5 * k} ${-4.5 * k} ${4 * k} ${-3.2 * k} ${10 * k} ${0.3 * k} ${9 * k} ${5 * k} ${4.2 * k} ${1.2 * k} ${4.2 * k} ${7.3 * k} ${0} ${8.5 * k}Z"/>`;
  let jan = '';
  [97, 108, 119].forEach((y) => {
    for (let x = 158; x < 293; x += 11) jan += `<rect x="${x}" y="${y}" width="7" height="4.600" rx=".9"/>`;
  });
  for (let x = 109; x < 144; x += 9) jan += `<rect x="${x}" y="106" width="2.600" height="15" rx="1"/>`;
  for (let x = 326; x < 374; x += 10) jan += `<rect x="${x}" y="112" width="6" height="4" rx=".8"/>`;
  const predios = `<path d="M14 132v-15q30-17 60 0v15Z"/><rect x="318" y="104" width="62" height="28"/><path d="M150 132V96h-32c-10 0-18 7-18 16v20Z"/><rect x="150" y="86" width="150" height="46"/><rect x="300" y="103" width="19" height="29"/>`;
  return `<svg class="hm-skyline" viewBox="0 0 390 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs><linearGradient id="sk-haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".55"/></linearGradient>
      <linearGradient id="sk-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".17"/><stop offset="1" stop-color="#000" stop-opacity=".14"/></linearGradient></defs>
      <path class="sl-hill" d="M0 150V78c18-8 34-11 52-6 14 4 24 10 40 9 20-2 30-17 52-19 18-2 30 9 46 13 20 5 34-5 54-10 22-6 40-2 58 6 16 7 28 6 44 1s30-6 44-2V150Z"/>
      <path class="sl-far" d="M0 150V98c22-8 44-6 62 0 20 6 38 4 58-3 24-9 44-8 66-1 22 7 40 8 62 2 24-7 46-9 70-2 26 7 48 5 72-2V150Z"/>
      <rect class="sl-haze" x="0" y="80" width="390" height="46" fill="url(#sk-haze)"/>
      <path class="sl-mata" d="${mata(116, 0, 392, 9, 9)}"/>
      ${HORIZONTE === 'campus' ? predioArt(predios, jan, copa) : ''}
      <path class="sl-near" d="M0 150v-16.500h390V150Z"/><path class="sl-cap" d="M0 133.500h390"/>
      ${copa(28, 126, 1.15)}${copa(324, 127, 1)}${carnauba(64, 42, 2)}${carnauba(88, 31, -3)}${carnauba(352, 38, -2)}${carnauba(372, 27, 3)}
      <path class="sl-near" d="${mata(143, 0, 392, 13, 5)}"/>
    </svg>`;
}
const skyArt = () =>
  `<div class="hm-bg"><i class="hm-stars"></i><i class="hm-glow"></i><i class="hm-cloud c1"></i><i class="hm-cloud c2"></i><i class="hm-cloud c3"></i><button class="hm-sun" data-act="skycycle" aria-label="Mudar a hora do céu"></button><i class="hm-moon"></i><svg class="hm-birds" viewBox="0 0 60 24" aria-hidden="true"><path d="M2 12q5-6 9 0 4-6 9 0"/><path d="M26 5q4-5 7 0 3-5 7 0"/><path d="M40 17q3-4 6 0 3-4 6 0"/></svg>${skyline()}</div>`;

/* ===== app/12-inicio-ao-vivo.js ===== */
/* app/12-inicio-ao-vivo.js · campus ao vivo e montagem da tela de início.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---- campus ao vivo ---- */
let liveI = 0,
  liveTimer = 0,
  liveCred = D.liveBase.credenciados;
function liveMessages() {
  /* sai da programação carregada: um minicurso com vaga e o que está acontecendo agora (com servidor, a do ano) */
  const vaga = D.sessions.find((x) => comInscricao(x) && contagemReal(x) && x.seats > (x.taken || 0) && !acabou(x));
  const agora = D.sessions.find((x) => isNow(x) && !x.simple);
  const mk = D.tournaments[0];
  return [
    /* a contagem de credenciados é do exemplo; com servidor ela não é pública */
    (!API || window.ETAL_CONFIG?.demo) && { i: 'users', t: `${liveCred} pessoas credenciadas`, go: 'notices' },
    vaga && {
      i: 'pin',
      t: `${vaga.room} com ${vaga.seats - (vaga.taken || 0)} vagas: ${vaga.short}`,
      go: 'activity',
      id: vaga.id,
    },
    agora && { i: 'mic', t: `${agora.room}: ${agora.short} em andamento`, go: 'activity', id: agora.id },
    mk &&
      dayOf(mk.day) && {
        i: 'trophy',
        t: `${mk.name} começa ${dayOf(mk.day).week.toLowerCase()}, ${mk.time}`,
        go: 'games',
      },
    D.notices[0] && { i: 'bell', t: D.notices[0].title, go: 'notices' },
  ].filter(Boolean);
}
function mountHome(page) {
  /* o céu anda mais devagar que a página (profundidade) e as seções de baixo entram quando chegam na tela */
  const stateScroll = () => {
    device.classList.toggle('sky-past', page.scrollTop > 104);
    if (!reduce && page.scrollTop < 240) page.style.setProperty('--hp', Math.max(0, page.scrollTop).toFixed(0));
  };
  page.addEventListener('scroll', stateScroll, { passive: true });
  stateScroll();
  const rvs = [...page.querySelectorAll('.rv')];
  if (reduce || !('IntersectionObserver' in window)) rvs.forEach((e) => e.classList.add('in'));
  else {
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
        }),
      { root: page, rootMargin: '0px 0px -6% 0px', threshold: 0.08 },
    );
    rvs.forEach((e) => io.observe(e));
  }
  applySky();
  const box = $('.hm-live', page);
  if (!box) return;
  const row = $('.hm-live-msg', page);
  const paint = () => {
    const list = liveMessages();
    /* sem nada para mostrar (antes do evento, sem aviso nem campeonato), a faixa some em vez de quebrar a tela */
    box.hidden = !list.length;
    if (!list.length) return;
    const m = list[liveI % list.length];
    row.innerHTML = `${ic(m.i)}<span>${m.t}</span>`;
    box.dataset.go = m.go;
    if (m.id) box.dataset.id = m.id;
    else delete box.dataset.id;
  };
  paint();
  clearInterval(liveTimer);
  if (reduce) return;
  liveTimer = setInterval(() => {
    if (!box.isConnected) {
      clearInterval(liveTimer);
      return;
    }
    row.classList.add('out');
    setTimeout(() => {
      liveI += 1;
      liveCred += 1 + (liveI % 3);
      paint();
      row.classList.remove('out');
      row.classList.add('in');
      setTimeout(() => row.classList.remove('in'), 380);
    }, 240);
  }, 3800);
}

const FLOOR_DESC = [
  'Auditório, administração e recepção',
  'Salas de aula e laboratórios',
  'Laboratórios, professores e coordenação de ADS',
];
/* Controles do mapa na zona do polegar: coluna à direita, logo acima da busca. */
const camCtrl = () =>
  `<div class="map-side">${dimToggle()}<div class="map-ctrl cam-ctrl"><button class="iconbtn" data-act="cam" data-v="in" aria-label="Aproximar">${ic('plus')}</button><button class="iconbtn" data-act="cam" data-v="out" aria-label="Afastar">${ic('minus')}</button>${window.Campus3D.isFlat() ? '' : `<button class="iconbtn" data-act="cam" data-v="rot" aria-label="Girar a vista">${ic('rotate')}</button>`}<button class="iconbtn" data-act="cam" data-v="fit" aria-label="Enquadrar">${ic('expand')}</button><button class="iconbtn" data-act="mapcfg" aria-label="Ajustes do mapa" aria-expanded="false">${ic('sliders')}</button></div>${mapCfg()}</div>`;
/* Ajustes do mapa, para brincar: hora do dia, nomes, sombras, árvores e carros. */
const LAYER_NAMES = [
  ['labels', 'Nomes dos lugares'],
  ['shadows', 'Sombras'],
  ['trees', 'Árvores'],
  ['cars', 'Carros'],
];
const mapCfg = (cls = '') => `<div class="map-cfg ${cls}" role="dialog" aria-label="Ajustes do mapa">
      <label class="mc-hour"><span>Hora</span><input type="range" id="mapsky" min="5" max="22.5" step="0.25" value="${skyHour}"><b id="mapskyo">${skyClock()}</b></label>
      <button data-act="uimaphour" aria-pressed="${UI.mapHour}" class="${UI.mapHour ? 'on' : ''}"><span>Luz do horário</span><i class="switch"></i></button>
      ${LAYER_NAMES.map(([k, t]) => `<button data-act="maplayer" data-k="${k}" aria-pressed="${UI.layers[k]}" class="${UI.layers[k] ? 'on' : ''}"><span>${t}</span><i class="switch"></i></button>`).join('')}
    </div>`;

function routeSteps(lvl, z) {
  const r = window.Campus3D.routeInfo(lvl, z.id, S.mapVia);
  const lead = S.mapVia ? '' : 'Caminho mais rápido: ';
  const label = floorOf(lvl).label;
  const enter = `${lead}${lead ? 'entre' : 'Entre'} pela ${r.entrance}`;
  if (!r.via) return `${enter} e siga pelo corredor até a porta.`;
  /* Rampa em duas pistas de cerca de 22 m: uma volta sobe um andar (3,45 m), perto de 8% de inclinação. */
  const ramp =
    r.via === 'rampa'
      ? ` São ${lvl === 1 ? 'cerca de 45 m de rampa, numa volta' : `cerca de ${lvl * 45} m de rampa, em ${lvl} voltas`}, com inclinação suave, perto de 8%.`
      : '';
  return `${enter}, suba pela ${r.via} ${r.viaWhere} até o ${label} e siga pelo corredor até a porta.${ramp}`;
}

function blocoSheet() {
  const lvl = S.mapFloor;
  if (lvl === null) {
    return `<div class="sheet-card campus-sheet going"><i class="grab"></i><strong>Bloco principal</strong><small>Toque num andar para entrar</small></div>`;
  }
  const z = S.mapZone ? zoneOf(lvl, S.mapZone) : null;
  if (S.journeying)
    return `<div class="sheet-card campus-sheet going"><i class="grab"></i><strong>${z ? zoneName(z) : floorOf(lvl).label}</strong><small>${floorOf(lvl).label} · toque no mapa para pular</small></div>`;
  if (!z)
    return `<div class="sheet-card campus-sheet"><i class="grab"></i><div class="sh-top"><div><strong>${floorOf(lvl).label}</strong><small>${FLOOR_DESC[lvl]}</small></div></div><p class="sh-text">Toque numa sala para ver o que acontece nela.</p></div>`;
  const acts = D.sessions.filter((x) => x.floor === lvl && x.zone === z.id);
  const walkable = !['stairs', 'ramp', 'courtyard'].includes(z.kind);
  return `<div class="sheet-card campus-sheet detail"><i class="grab"></i>
      <div class="sh-top">${z.icon && window.Campus3D?.useIcons?.[z.icon] ? `<span class="sh-ic" aria-hidden="true"><svg viewBox="-12 -12 24 24"><path d="${window.Campus3D.useIcons[z.icon]}"/></svg></span>` : ''}<div><strong>${zoneName(z)}</strong><small>${z.name && z.roomNumber ? `Sala ${z.roomNumber} · ` : z.roomNumber && z.kind !== 'classroom' ? `${z.useLabel} · ` : ''}${floorOf(lvl).label}</small></div><button class="iconbtn sm" data-act="zoneclose" aria-label="Fechar">${ic('x')}</button></div>
      ${z.info ? `<p class="sh-text">${esc(z.info)}</p>` : ''}

      ${acts.length && !S.mapRoute ? `<ul class="sh-acts">${acts.map((x) => `<li data-go="activity" data-id="${x.id}"><span><b>${x.short}</b><small>${dayOf(x.day).week} ${x.day} · ${x.time}</small></span>${ic('chev')}</li>`).join('')}</ul>` : ''}
      ${
        walkable && lvl > 0 && S.mapRoute
          ? (() => {
              const v = S.mapVia || window.Campus3D.routeInfo(lvl, z.id, null).via;
              return `<div class="via" style="--k:${v === 'rampa' ? 1 : 0}"><i></i><button class="${v === 'escada' ? 'on' : ''}" data-act="via" data-v="escada">${ic('stairs')}Escada</button><button class="${v === 'rampa' ? 'on' : ''}" data-act="via" data-v="rampa">${ic('nav')}Rampa</button></div>`;
            })()
          : ''
      }
      ${S.mapRoute && walkable ? `<p class="sh-text steps">${routeSteps(lvl, z)}</p>` : walkable ? `<button class="btn primary" data-act="roomroute">${ic('route')}Como chegar</button>` : ''}
    </div>`;
}

/* ===== app/13-mapa-e-preferencias.js ===== */
/* app/13-mapa-e-preferencias.js · telas de mapa, NADIC, ETAL, desempenho e personalização.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
Screens.map = () => {
  if (mapaNovoOn()) return telaMapaNovo();
  if (S.mapView !== 'bloco') return Screens.campus();
  const idx = S.mapFloor === null ? 0 : S.mapFloor + 1;
  return {
    html: `<div class="map-screen campus">
        <canvas class="campus3d" tabindex="0" role="application" aria-label="Bloco principal em volume, com os três andares. Toque num andar ou numa sala."></canvas>
        ${fpsHud()}
        ${mapBottom(blocoSheet(), `<div class="seg ${window.Campus3D.canUse3D() ? 'four' : ''}" style="--k:${window.Campus3D.canUse3D() ? idx : idx - 1}"><i class="seg-ind"></i>${window.Campus3D.canUse3D() ? `<button class="${idx === 0 ? 'on' : ''}" data-act="floorsel" data-v="all">Todos</button>` : ''}${[0, 1, 2].map((l) => `<button class="${S.mapFloor === l ? 'on' : ''}" data-act="floorsel" data-v="${l}">${l === 0 ? 'Térreo' : `${l}º`}</button>`).join('')}</div>`)}
      </div>`,
    mount: mountCampus,
  };
};

Screens.nadic = () => {
  const n = D.nadic;
  if (!n) return Screens.etal();
  return {
    html: `${header(GRUPO.sigla)}<div class="pad stack about">
        <section class="ab-hero st" ${st(0)}>
          <svg class="ab-pins" viewBox="0 0 200 120" aria-hidden="true"><path d="M150 120V70M170 120V50M190 120V70M0 34H96l14 14h40"/><circle cx="150" cy="64" r="5"/><circle cx="170" cy="44" r="5"/><circle cx="190" cy="64" r="5"/><circle cx="156" cy="48" r="5"/></svg>
          <img src="${GRUPO.logo}" alt="${GRUPO.sigla}" width="170" height="74">
          <h1>${n.full}</h1>
          <p>${n.motto}</p>
        </section>
        <p class="desc st" ${st(1)}>${n.about}</p>
        <ul class="ab-tags st" ${st(2)}>${n.fields.map((f) => `<li>${f}</li>`).join('')}</ul>
        <dl class="nadic-stats st" ${st(3)}>${n.stats.map(([v, t]) => `<div><dd>${v}</dd><dt>${t}</dt></div>`).join('')}</dl>
        <h2 class="h st" ${st(4)}>Projetos</h2>
        <ul class="ab-list st" ${st(5)}>${n.projects.map(([a, b]) => `<li><b>${a}</b><small>${b}</small></li>`).join('')}</ul>
        <h2 class="h st" ${st(6)}>Contato</h2>
        <ul class="ab-list st" ${st(7)}>
          <li data-act="openmap" data-floor="1" data-zone="sala-nadic" class="tap"><b>Sala dos bolsistas</b><small>Bloco principal, 1º andar · ver no mapa</small>${ic('chev')}</li>
          <li><b>Coordenação</b><small>${n.lead}</small></li>
          <li><b>E-mail</b><small class="sel">${n.email}</small></li>
          <li><b>Endereço</b><small>${n.address}</small></li>
        </ul>
        <a class="btn primary big st" ${st(8)} href="${n.url}" target="_blank" rel="noopener">Abrir o site do ${GRUPO.sigla} ${ic('open')}</a>
        <p class="nadic-src st" ${st(9)}>${n.source}</p>
      </div>`,
  };
};

Screens.etal = () => {
  const e = D.etal;
  return {
    html: `${header(`O que é o ${EVT}`)}<div class="pad stack about">
        <div class="ab-logo st" ${st(0)}><img src="${M.evento.logo}" alt="${EVT}"></div>
        <h1 class="title-lg st" ${st(1)}>${e.full}</h1>
        <p class="desc st" ${st(2)}>${e.about}</p>
        <ul class="ab-tags st" ${st(3)}>${e.areas.map((f) => `<li>${f}</li>`).join('')}</ul>
        <ul class="ab-list st" ${st(4)}><li><b>Como acontece</b><small>${e.formats}</small></li><li><b>Onde</b><small>${e.place}</small></li></ul>
        <h2 class="h st" ${st(5)}>Edições</h2>
        <ol class="ab-time st" ${st(6)}>${e.editions.map(([y, n, d]) => `<li><time>${y}</time><span><b>${n}</b><small>${d}</small></span></li>`).join('')}</ol>
        <div class="ab-btns st" ${st(7)}><a class="btn primary" href="${e.site}" target="_blank" rel="noopener">Site do evento ${ic('open')}</a><a class="btn soft" href="${e.portal}" target="_blank" rel="noopener">Página no ${INST.sigla} ${ic('open')}</a></div>
        <p class="nadic-src st" ${st(8)}>${e.source}</p>
      </div>`,
  };
};

const TIER_LABEL = { alta: '3D completo', media: '3D médio', leve: '3D leve', simples: '2D simples' };
/* Medidor de quadros, em cima do mapa: toque para trocar de versão. */
let hudTimer = 0;
const fpsHud = () =>
  UI.fps
    ? '<button class="fps-hud" data-act="hudcycle" aria-label="Trocar a versão do mapa"><b>--</b><small></small></button>'
    : '';
function startHud(page) {
  clearInterval(hudTimer);
  const el = $('.fps-hud', page);
  if (!el) return;
  const paint = () => {
    if (!el.isConnected) {
      clearInterval(hudTimer);
      return;
    }
    const t = window.Campus3D.stats();
    el.querySelector('b').textContent = t.fps ? `${t.fps} fps` : '-- fps';
    el.classList.toggle('bad', t.fps > 0 && t.fps < 24);
    el.querySelector('small').textContent = `${TIER_LABEL[t.tier]} · ${t.cost} ms`;
  };
  paint();
  hudTimer = setInterval(paint, 500);
}
Screens.perf = () => {
  const r = S.perfResults || [];
  const best = bestOf(r);
  const q = window.Campus3D.quality();
  return {
    mount: mountPerf,
    html: `${header('Testar desempenho')}<div class="perf">
        <div class="perf-stage"><canvas class="campus3d" tabindex="-1" aria-label="Mapa durante o teste"></canvas>${fpsHudForce()}</div>
        <div class="pad stack">
          <p class="desc">O teste roda as quatro versões do mapa neste aparelho e mostra os quadros por segundo. Leva cerca de 40 segundos.</p>
          <button class="btn primary big" data-act="perfrun" ${S.perfBusy ? 'disabled' : ''}>${S.perfBusy ? `Testando: ${TIER_LABEL[S.perfBusy]}…` : r.length ? 'Testar de novo' : 'Iniciar teste'}</button>
          ${
            r.length
              ? `<ul class="perf-table">${r.map((x) => `<li class="${best === x ? 'best' : ''}"><button data-act="perfuse" data-v="${x.tier}"><b>${TIER_LABEL[x.tier]}${best === x ? '<em>Recomendado</em>' : ''}</b><span><i>Girar</i>${x.giro.fps} fps</span><span><i>Como chegar</i>${x.rota.fps} fps</span>${q.tier === x.tier ? ic('check', 'i') : ''}</button></li>`).join('')}</ul>
          <label class="sr" for="perfout">Resultado</label><textarea id="perfout" class="perf-out" rows="6" readonly>${perfText(r)}</textarea>`
              : ''
          }
          <p class="nadic-src">Em uso: ${TIER_LABEL[q.tier]}. Toque numa versão para usá-la.</p>
        </div>
      </div>`,
  };
};
const fpsHudForce = () => '<div class="fps-hud" aria-hidden="true"><b>--</b><small></small></div>';
/* A melhor versão que ficou fluida: 50 fps girando, sem tranco maior que 50 ms, e o "como chegar" liso.
     Em aparelho fraco, aceita a primeira que ainda anda; senão, o 2D. */
const bestOf = (r) =>
  r.find((x) => x.giro.fps >= 50 && x.giro.p95 <= 50 && x.rota.p95 <= 34) ||
  r.find((x) => x.tier !== 'simples' && x.rota.fps >= 30 && x.giro.fps >= 20) ||
  r.find((x) => x.tier === 'simples');
const perfText = (r) =>
  `${navigator.userAgent}\nnúcleos ${navigator.hardwareConcurrency || '?'} · memória ${navigator.deviceMemory || '?'} GB · tela ${screen.width}×${screen.height} @${window.devicePixelRatio}\n${r.map((x) => `${x.tier}: girar ${x.giro.fps} fps (pior ${x.giro.p95} ms), como chegar ${x.rota.fps} fps (pior ${x.rota.p95} ms)`).join('\n')}\nautomático: ${window.Campus3D.quality().tier} · ${window.Campus3D.quality().why} · teste rápido ${window.Campus3D.quality().info?.ms ?? '?'} ms`;
function mountPerf(page) {
  const cv = useMapCanvas(page);
  if (!cv) return;
  window.Campus3D.attach(cv, { top: 0, bottom: 0, onPick: () => {}, onQuality: () => {} });
  startHud(page);
}
async function perfRun() {
  if (S.perfBusy) return;
  const C = window.Campus3D;
  const out = [];
  for (const t of C.tiers()) {
    S.perfBusy = t;
    S.perfResults = out.slice();
    rerender();
    out.push(await C.benchTier(t));
  }
  const best = bestOf(out);
  C.useTested(best.tier);
  S.perfBusy = null;
  S.perfResults = out;
  rerender();
  toast(`Teste concluído: o automático agora usa ${TIER_LABEL[best.tier]}`);
}

Screens.personalizar = () => {
  const C = window.Campus3D;
  const q = C.quality();
  const LABEL = TIER_LABEL;
  return {
    html: `${header('Personalizar')}<div class="pad stack custom">
        <section class="cu-preview st" ${st(0)} aria-hidden="true">
          <div class="cu-badge"><span class="av">${esc(D.person.initials)}</span><span><b>${esc(D.person.first)}</b><small>${esc(D.person.course)}</small></span></div>
          <div class="cu-row"><span class="btn primary">Como chegar</span><span class="btn soft">Presença</span></div>
        </section>
        <h2 class="h">Tema</h2>
        <div class="cu-themes">${Object.entries(THEMES)
          .map(([k, t]) => {
            const dk = isDark();
            const n = t.hue;
            const bg = n === null ? (dk ? '#0e1932' : '#f4f6fa') : dk ? hsl(n, 0.34, 0.1) : hsl(n, 0.3, 0.955);
            return `<button class="${UI.theme === k && !UI.accent ? 'on' : ''}" data-act="theme" data-v="${k}" aria-pressed="${UI.theme === k}"><i style="background:${bg}"><u style="background:${t.accent}"></u></i><b>${t.name}</b><small>${t.desc}</small></button>`;
          })
          .join('')}</div>
        <h2 class="h">Cor de destaque</h2>
        <div class="cu-accents">${ACCENTS.map((a) => `<button class="${UI.accent === a ? 'on' : ''}" style="background:${a}" data-act="accent" data-v="${a}" aria-label="Usar a cor ${a}">${UI.accent === a ? ic('check') : ''}</button>`).join('')}<label class="cu-custom" aria-label="Escolher outra cor"><input type="color" id="accentpick" value="${UI.accent || (THEMES[UI.theme] || THEMES.etal).accent}">${ic('plus')}</label></div>
        <ul class="cu-opts">
          <li><span>Aparência</span>${uiSeg('mode', [
            ['claro', 'Claro'],
            ['escuro', 'Escuro'],
            ['auto', 'Automático'],
          ])}</li>
          <li><span>Crachá</span>${uiSeg('badge', [
            ['solido', 'Sólido'],
            ['degrade', 'Degradê'],
            ['colmeia', 'Colmeia'],
          ])}</li>
          <li><span>Cantos</span>${uiSeg('corners', [
            ['retos', 'Retos'],
            ['suaves', 'Suaves'],
            ['redondos', 'Redondos'],
          ])}</li>
          <li><span>Fonte</span>${uiSeg('font', [
            ['padrao', 'Padrão'],
            ['arredondada', 'Arredondada'],
            ['leitura', 'Leitura fácil'],
          ])}</li>
          <li><span>Texto</span>${uiSeg('text', [
            ['normal', 'Normal'],
            ['grande', 'Grande'],
            ['maior', 'Maior'],
          ])}</li>
          <li><span>Animações</span>${uiSeg('motion', [
            ['completas', 'Completas'],
            ['reduzidas', 'Reduzidas'],
          ])}</li>
        </ul>
        <h2 class="h">No início</h2>
        <ul class="cu-toggles">
          <li><button data-act="uisky" aria-pressed="${UI.sky}" class="${UI.sky ? 'on' : ''}"><span>Céu do Alto Oeste</span><i class="switch"></i></button></li>
          ${HOME_PARTS.map(([k, t]) => `<li><button data-act="uihome" data-k="${k}" aria-pressed="${UI.home[k]}" class="${UI.home[k] ? 'on' : ''}"><span>${t}</span><i class="switch"></i></button></li>`).join('')}
        </ul>
        <h2 class="h">Mapa</h2>
        <ul class="cu-opts">
          <li><span>Mapa</span>${uiSeg('mapa', [
            ['novo', 'Novo (3D)'],
            ['classico', 'Clássico'],
          ])}</li>
          ${
            C.canUse3D()
              ? `<li><span>Vista inicial</span>${uiSeg('view', [
                  ['3d', '3D'],
                  ['2d', '2D'],
                ])}</li>`
              : ''
          }
          <li><span>Qualidade</span><div class="mini-seg wide" role="radiogroup">${[
            ['auto', 'Auto'],
            ['alta', 'Completo'],
            ['media', 'Médio'],
            ['leve', 'Leve'],
            ['simples', '2D'],
          ]
            .map(
              ([v, t]) =>
                `<button class="${q.setting === v ? 'on' : ''}" role="radio" aria-checked="${q.setting === v}" data-act="quality" data-v="${v}">${t}</button>`,
            )
            .join(
              '',
            )}</div><small class="cu-note">Em uso: ${LABEL[q.tier]}${q.setting === 'auto' ? ` · ${q.why}` : ''}. </small></li>
          <li class="cu-row2"><button data-act="uimaphour" aria-pressed="${UI.mapHour}" class="${UI.mapHour ? 'on' : ''}"><span>Luz do mapa segue o horário</span><i class="switch"></i></button></li>
          <li class="cu-row2"><button data-act="uifps" aria-pressed="${!!UI.fps}" class="${UI.fps ? 'on' : ''}"><span>Mostrar FPS no mapa</span><i class="switch"></i></button></li>
          <li class="cu-row2"><button data-go="perf"><span>Testar desempenho neste aparelho</span>${ic('chev', 'i card-chev')}</button></li>
        </ul>
        <button class="btn ghost" data-act="uireset">Restaurar o padrão</button>
      </div>`,
  };
};

/* ===== app/14-retrospectiva-e-perfil.js ===== */
/* app/14-retrospectiva-e-perfil.js · retrospectiva, "mais" e perfil.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---- retrospectiva ---- */
function retroData(demo) {
  const ids = demo ? D.enrolled : Object.keys(S.present);
  const list = ids.map(byId).filter(Boolean);
  const dias = new Set(demo ? [] : [...S.attendanceDays].filter((data) => D.days.some((d) => d.date === data)));
  for (const s of list) {
    const dia = dayOf(s.day);
    if (dia && (demo || !API || !S.attendanceDays.size)) dias.add(dia.date || dia.day);
  }
  /* inscrição no SUAP: só se sabe com o servidor (lista do SUAP ou minicurso na agenda); na demonstração, tudo é inscrito */
  const minicursos = list.filter((s) => s.type === 'Minicurso').map((s) => ({ ...s, inscrito: demo || inscrito(s) }));
  const q = Object.values(S.asked).reduce((n, a) => n + a.length, 0);
  return {
    demo,
    list,
    dias,
    minicursos,
    sabeInscricao: demo || !!API,
    hours: list.reduce((n, x) => n + hoursOf(x), 0),
    learn: list.flatMap((x) => x.learn || []).slice(0, 5),
    people: list.filter((s) => s.speakerShort),
    questions: demo ? 2 : q,
    contacts: demo ? 3 : S.contacts.length,
    ratings: demo ? 3 : Object.keys(S.ratings).length,
  };
}
function retroSlides(r) {
  const tag = '';
  const ganhos = new Set(combEarned());
  const conquistas = r.demo ? D.combs : combLista().filter((c) => ganhos.has(c.id));
  const inscricao = (s) =>
    r.sabeInscricao
      ? `<em class="re-insc ${s.inscrito ? 'ok' : ''}">${ic(s.inscrito ? 'check' : 'info')}${s.inscrito ? 'Com inscrição no SUAP' : 'Sem inscrição no SUAP'}</em>`
      : '';
  const got = conquistas.length;
  const n = r.list.length;
  return [
    `<div class="re-c">${mark('mark re-mark')}${tag}<h1>Seu ${EVT}</h1><p>${esc(D.event?.name || M.evento.edicao)}, ${periodoEvento(true)}, em ${INST.cidade}.</p><strong>${esc(D.person.name)}</strong></div>`,
    `<div class="re-c re-participacao"><small>Sua participação</small><h1><span class="re-dias">${r.dias.size}</span> ${r.dias.size === 1 ? 'dia' : 'dias'} no ${EVT}</h1><p>${r.minicursos.length} ${r.minicursos.length === 1 ? 'minicurso frequentado' : 'minicursos frequentados'} · ${n} ${n === 1 ? 'atividade registrada' : 'atividades registradas'}</p><ul class="re-list">${r.minicursos.map((s) => `<li>${esc(s.short || s.title)}<small>${esc(dayOf(s.day)?.long || '')}</small>${inscricao(s)}</li>`).join('')}</ul><button class="re-salvar" data-act="retrosalvar">${ic('download')}Salvar imagem</button><footer class="re-assinatura">${meAv('re-avatar')}<div class="re-autoria"><strong>${esc(D.person.name)}</strong>${conquistas.length ? `<ul aria-label="Conquistas da Colmeia">${conquistas.map((c) => `<li title="${esc(c.title)}"><span class="sr">${esc(c.title)}</span>${combHex(c, true)}</li>`).join('')}</ul>` : ''}</div></footer></div>`,
    `<div class="re-c">${tag}<small>Tempo de aprendizado</small><b class="re-num" data-to="${r.hours}">0</b><p>em ${n} ${n === 1 ? 'atividade' : 'atividades'}.</p><ul class="re-list">${r.list.map((x) => `<li>${x.short}<small>${x.type}, ${x.room}</small></li>`).join('')}</ul></div>`,
    `<div class="re-c">${tag}<small>O que você aprendeu</small><ul class="re-learn">${r.learn.map((l) => `<li>${ic('check')}<span>${l}</span></li>`).join('')}</ul></div>`,
    `<div class="re-c">${tag}<small>Quem fez parte</small><div class="re-people">${r.people.map((x) => `<span><i>${x.initials}</i>${x.speakerShort}</span>`).join('')}</div><dl class="re-stats"><div><dd>${r.questions}</dd><dt>${r.questions === 1 ? 'pergunta' : 'perguntas'}</dt></div><div><dd>${r.contacts}</dd><dt>${r.contacts === 1 ? 'contato' : 'contatos'}</dt></div><div><dd>${r.ratings}</dd><dt>${r.ratings === 1 ? 'avaliação' : 'avaliações'}</dt></div></dl></div>`,
    `<div class="re-c">${tag}<small>Sua colmeia</small><div class="re-comb">${comb('big', r.demo)}</div><p>${got} de ${D.combs.length} favos.</p></div>`,
    `<div class="re-c">${tag}<small>O que é o ${EVT}</small><p class="re-long">${D.etal.about}</p><ol class="re-time">${D.etal.editions.map(([y, nm]) => `<li class="${y === String(D.event?.year || 2025) ? 'on' : ''}"><time>${y}</time>${nm}</li>`).join('')}</ol></div>`,
    `<div class="re-c re-end">${mark('mark re-mark')}${tag}<h1>Até o próximo ${EVT}</h1><p>${horasTxt(r.hours)} ${r.hours === 1 ? 'hora' : 'horas'}, ${n} ${n === 1 ? 'atividade' : 'atividades'} e ${got} ${got === 1 ? 'favo' : 'favos'}.</p><div class="re-actions"><button class="btn big re-primary" data-act="retroshare">${ic('share')}Compartilhar</button><button class="btn big re-ghost" data-act="retroclose">Fechar</button></div></div>`,
  ];
}
let retro = null;
const RETRO_MS = 6500;
function retroShow(i) {
  if (!retro) return;
  retro.i = Math.max(0, Math.min(retro.slides.length - 1, i));
  const root = $('.re-root', ov);
  if (!root) return;
  root.querySelector('.re-stage').innerHTML = `<article class="re-slide">${retro.slides[retro.i]}</article>`;
  root.querySelectorAll('.re-bars i').forEach((b, k) => {
    b.className = k < retro.i ? 'done' : k === retro.i ? 'run' : '';
  });
  const num = root.querySelector('.re-num');
  if (num) {
    const to = +num.dataset.to;
    const t0 = performance.now();
    const tick = (n) => {
      const k = reduce ? 1 : Math.min(1, (n - t0) / 900);
      num.textContent = `${k < 1 ? Math.round(to * (1 - (1 - k) ** 3)) : horasTxt(to)}h`;
      if (k < 1 && num.isConnected) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  clearTimeout(retro.t);
  if (!reduce && retro.i < retro.slides.length - 1) retro.t = setTimeout(() => retroShow(retro.i + 1), RETRO_MS);
}
Overlays.retro = (n) => `<div class="re-root" role="dialog" aria-label="Minha retrospectiva">
      <div class="re-bars">${Array.from({ length: n }, () => '<i></i>').join('')}</div>
      <button class="round re-close" data-act="retroclose" aria-label="Fechar">${ic('x')}</button>
      <div class="re-stage"></div>
      <button class="re-tap prev" data-act="retroprev" aria-label="Anterior"></button><button class="re-tap next" data-act="retronext" aria-label="Próximo"></button>
    </div>`;
Overlays.retroEmpty =
  () => `<div class="sheet" role="dialog" aria-label="Retrospectiva"><i class="grab"></i>${illo('mark')}
      <h2>Sua retrospectiva começa na primeira presença</h2><p class="sh-p">Registre presença numa atividade para ela ganhar conteúdo.</p>
      </div>`;
function retroOpen(demo) {
  const data = retroData(demo);
  if (!data.list.length && !data.dias.size) {
    openOverlay(Overlays.retroEmpty(), 'share');
    return;
  }
  retro = {
    i: 0,
    slides: retroSlides(data),
    t: 0,
    text: `Meu ${EVT}: ${horasTxt(data.hours)} horas em ${data.list.length} atividades e ${demo ? D.combs.length : combEarned().length} favos na colmeia.`,
  };
  openOverlay(Overlays.retro(retro.slides.length), 'retro');
  retroShow(0);
}

/* Tudo o que não é do dia a dia do evento fica aqui, fora da primeira tela do perfil. */
Screens.mais = () => ({
  html: `${header('Mais opções')}<div class="pad stack">
        <div class="sec st" ${st(0)}><h2>Aplicativo</h2></div>
        <ul class="menu st" ${st(1)}>
          <li data-go="personalizar">${ic('moon')}<span>Personalizar</span><em>${(THEMES[UI.theme] || THEMES.etal).name}</em>${ic('chev', 'i chev')}</li>
          ${standalone() ? '' : `<li data-act="install">${ic('download')}<span>Instalar o ${M.app.nome}</span><em>Sem internet</em>${ic('chev', 'i chev')}</li>`}
        </ul>
        ${
          orgDe()
            ? `<div class="sec st" ${st(2)}><h2>Organização</h2></div>
        <ul class="menu st" ${st(3)}>
          <li data-go="org">${ic('building')}<span>Painel da organização</span><em>${esc(orgDe().papel)}</em>${ic('chev', 'i chev')}</li>
        </ul>`
            : ''
        }
        <div class="sec st" ${st(4)}><h2>Sobre</h2></div>
        <ul class="menu st" ${st(5)}>
          <li data-go="etal">${ic('info')}<span>O que é o ${EVT}</span>${ic('chev', 'i chev')}</li>
          <li data-go="sobre">${ic('list')}<span>Sobre o aplicativo</span>${ic('chev', 'i chev')}</li>
          ${GRUPO ? `<li data-go="nadic">${ic('info')}<span>Sobre o ${GRUPO.sigla}</span>${ic('chev', 'i chev')}</li>` : ''}
          ${INST.site ? `<li data-act="link" data-url="${INST.site}">${ic('open')}<span>${INST.curto.replace(' · ', ' ')}</span></li>` : ''}
        </ul>
        <a class="dev-credito st" ${st(6)} href="https://github.com/kellyson71" target="_blank" rel="noopener"><img src="${esc(assetUrl('assets/credito/kellyson71.jpg'))}" alt="" loading="lazy"><span><small>Desenvolvido por</small><b>Kellyson Raphael</b><em>${ic('github')}kellyson71</em></span>${ic('open', 'i dc-ir')}</a>
      </div>`,
});
Screens.profile = () => ({
  html: `${header('Perfil')}
      <div class="pad stack">
        <section data-act="perfil-qr" class="profile-hero st" ${st(0)}><button class="profile-portrait" data-act="profile-edit" aria-label="Editar foto e nome">${meAv('av')}<span class="profile-pencil">${ic('pencil')}</span></button><h2>${esc(D.person.name)}</h2><div class="profile-link">${linkLine()}</div><p>${esc(D.person.courseFull || D.person.course || '')}</p><small>${esc([D.person.year, D.person.campus].filter(Boolean).join(' · '))}</small><button class="profile-edit-link" data-go="cartao">${ic('pencil')}Editar perfil</button><button class="profile-edit-link" data-act="scan" data-mode="meu">${ic('qr')}Meu QR</button></section>
        ${taughtActivityCard(D.person)}
        ${S.professor ? `<a class="org-cta st" ${st(1)} href="professor.html">${ic('list')}<span><small>Seus alunos no ${EVT}</small><b>Painel do professor</b></span>${ic('chev')}</a>` : ''}
        ${orgDe() ? `<button class="org-cta st" ${st(1)} data-go="org">${ic('building')}<span><small>Você é da organização · ${esc(orgDe().papel)}</small><b>Painel da organização</b></span>${ic('chev')}</button>` : ''}
        <button class="retro-cta st" ${st(1)} data-act="retro">${comb('tiny')}<span><b>Minha retrospectiva</b><small>O que você fez e aprendeu no ${EVT}</small></span>${ic('chev')}</button>
        <ul class="menu st" ${st(1)}>
          <li data-go="credential">${ic('id')}<span>Minha credencial</span><em>${S.credAt ? 'Ativa' : 'Pendente'}</em>${ic('chev', 'i chev')}</li>
          <li data-act="mine">${ic('list')}<span>Minha agenda</span><em>${S.saved.size}</em>${ic('chev', 'i chev')}</li>
          <li data-go="materials">${ic('file')}<span>Materiais</span><em>${Object.keys(S.present).reduce((n, k) => n + (byId(k)?.materials?.length || 0), 0)}</em>${ic('chev', 'i chev')}</li>
          <li data-go="suapEvents">${ic('cal')}<span>Meus eventos no SUAP</span>${ic('chev', 'i chev')}</li>
          <li data-go="certificates">${ic('award')}<span>Certificados</span>${ic('chev', 'i chev')}</li>
          <li data-go="network">${ic('contact')}<span>Contatos</span><em>${S.contacts.length}</em>${ic('chev', 'i chev')}</li>
          <li data-go="pessoas">${ic('search')}<span>Encontrar pessoas</span><em>Busca por nome</em>${ic('chev', 'i chev')}</li>
          <li data-go="cartao">${ic('id')}<span>Seu perfil e crachá</span><em>${cardGet() ? (cardGet().publish === false ? 'Oculto' : `${cardProgresso(cardGet())}%`) : 'Completar'}</em>${ic('chev', 'i chev')}</li>
        </ul>
        <ul class="menu st" ${st(2)}>
          <li data-go="games" class="games-row">${ic('trophy')}<span>Campeonatos</span><em>${(() => {
            const x = D.tournaments[0] || D.sessions.find((s) => tipoDe(s).g === 'camp');
            return x ? `${dayOf(x.day)?.week || ''} ${x.day}` : '';
          })()}</em>${ic('chev', 'i chev')}</li>
          <li data-go="mais">${ic('list')}<span>Mais opções</span><em>Aparência e sobre</em>${ic('chev', 'i chev')}</li>
        </ul>
        ${METODOS.instituicao && D.person.source === 'guest' && pronto('instituicao') ? `<ul class="menu st" ${st(4)}><li data-act="ligarsuap">${ic('id')}<span>Ligar minha conta do ${LOGIN.nome}</span><em>Traz curso e matrícula</em>${ic('chev', 'i chev')}</li></ul>` : ''}
        <ul class="menu danger st" ${st(5)}><li data-act="logout">${ic('logout')}<span>Sair</span></li></ul>
      </div>`,
});

/* ===== app/15-organizacao.js ===== */
/* app/15-organizacao.js · painel da organização no celular (por matrícula).
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---- painel da organização: números simulados para a demonstração ---- */
const roomsAll = () =>
  P.floors.flatMap((f) =>
    f.zones
      .filter((z) => z.numeravel)
      .map((z) => ({
        floor: f.level,
        zone: z.id,
        name: !z.roomNumber ? zoneName(z) : z.kind === 'laboratory' ? `Lab ${z.roomNumber}` : `Sala ${z.roomNumber}`,
      })),
  );
/* ---- Organização: por matrícula (D.organizadores + os acrescentados no painel, em etal-org.organizadores) ---- */
const organizadores = () => {
  const extra = orgRead().organizadores || [];
  return [...D.organizadores, ...extra.filter((o) => !D.organizadores.some((d) => d.matricula === o.matricula))];
};
/* Com servidor, quem é da organização diz a API (ETAL_ORGANIZACAO); a lista de matrículas é a do exemplo. */
const orgComServidor = () => API && !window.ETAL_CONFIG?.demo;
const orgDe = () =>
  orgComServidor()
    ? D.person.org
      ? { matricula: String(D.person.id || ''), papel: 'Organização' }
      : null
    : organizadores().find((o) => o.matricula === String(D.person.id || '')) ||
      /* no /demo todo mundo vê as telas da organização, para testar */
      (window.ETAL_DEMO ? { matricula: String(D.person.id || ''), papel: 'Organização (demonstração)' } : null);
const semAcesso = () => ({
  html: `${header('Painel da organização')}<div class="pad stack"><div class="empty st" ${st(0)}>${illo('mark')}<h3>Só para a organização</h3><p>O painel abre para as matrículas cadastradas como organizadoras do ${EVT}.</p></div></div>`,
});
/* Painel no celular: números do momento e atalhos para o que a equipe faz durante o evento. */
/* Galeria de QR Codes para a equipe: com servidor, os QRs assinados (/api/org/qrs/lista); sem servidor, os de teste
     (etal:<atividade>). Tocar abre em tela cheia, branco, para mostrar ao celular de quem não está conseguindo ler. */
let oqItens = [];
let oqI = 0;
async function oqCarregar() {
  if (API)
    return (await API.get('/api/org/qrs/lista')).map((q) => ({
      ...q,
      texto: EVENTO.qr(q.url || `/q/${q.token}`),
    }));
  const exemplo = (id) => (EVENTO.prefixo ? new URL(`?qr=etal:${id}`, location.href).href : `etal:${id}`);
  return [
    { id: null, title: 'Credenciamento', where: 'Recepção', texto: exemplo('recepcao') },
    ...D.sessions
      .filter((x) => x.type?.toLowerCase() !== 'credenciamento')
      .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time))
      .map((x) => ({ id: x.id, title: x.title, where: x.room, day: x.day, time: x.time, texto: exemplo(x.id) })),
  ];
}
const oqOnde = (q) => [q.where, q.day ? `${dayOf(q.day).week} ${q.day}` : '', q.time].filter(Boolean).join(' · ');
function oqTela(i) {
  oqI = (i + oqItens.length) % oqItens.length;
  const q = oqItens[oqI];
  const el = $('.oq-full', ov);
  if (!el) return;
  $('.oq-qr', el).innerHTML = window.QRCode.svg(q.texto, { margin: 2 });
  $('.oq-t', el).textContent = q.title;
  $('.oq-w', el).textContent = oqOnde(q);
  $('.oq-n', el).textContent = `${oqI + 1} / ${oqItens.length}`;
  oqMudar(q);
}
/* QR que muda (marca.json, presenca.qr = "muda"): em tela cheia, o QR troca sozinho pela janela do relógio do servidor,
   com os QRs dos próximos minutos que a API entrega de uma vez (/api/org/telao). */
const QR_MUDA = (M.presenca || {}).qr === 'muda';
/* Neste modo ninguém escaneia a tela: a equipe lê o crachá de cada pessoa (telao.html abre a câmera). */
const leCracha = () => (M.presenca || {}).qr === 'cracha';
let oqTimer = 0;
async function oqMudar(q) {
  clearInterval(oqTimer);
  if (!API || !QR_MUDA) return;
  let t;
  try {
    t = await API.get(`/api/org/telao${q.id ? `?atividade=${encodeURIComponent(q.id)}` : ''}`);
  } catch (_) {
    return;
  }
  const desvio = t.agora - Date.now();
  let mostrada = null;
  const quadro = () => {
    const el = $('.oq-full', ov);
    if (!el || oqItens[oqI] !== q) return clearInterval(oqTimer);
    const j = Math.floor((Date.now() + desvio) / 1000 / t.passo);
    if (j === mostrada) return;
    const x = t.qrs.find((k) => k.janela === j);
    if (!x) return clearInterval(oqTimer);
    $('.oq-qr', el).innerHTML = window.QRCode.svg(EVENTO.qr(x.url), { margin: 2 });
    mostrada = j;
  };
  quadro();
  oqTimer = setInterval(quadro, 500);
}
/* Baixar o QR como imagem (PNG), com o nome da atividade e o local embaixo, pronto para mandar ou imprimir. */
const oqArquivo = (q) =>
  `qr-${(q.title || 'etal')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}.png`;
async function oqPng(q) {
  const QR = window.QRCode;
  const svg = QR.svg(q.texto, { margin: 2 });
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  const img = new Image();
  await new Promise((ok, no) => {
    img.onload = ok;
    img.onerror = no;
    img.src = url;
  });
  const W = 1080;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = 1300;
  const cx = cv.getContext('2d');
  cx.fillStyle = '#fff';
  cx.fillRect(0, 0, W, cv.height);
  cx.imageSmoothingEnabled = false;
  cx.drawImage(img, 90, 70, 900, 900);
  URL.revokeObjectURL(url);
  const fam = getComputedStyle(document.body).fontFamily;
  cx.textAlign = 'center';
  cx.fillStyle = '#1f2f57';
  cx.font = `600 52px ${fam}`;
  const palavras = q.title.split(' ');
  const linhas = [''];
  palavras.forEach((w) => {
    const l = linhas[linhas.length - 1];
    if (cx.measureText(`${l} ${w}`).width > W - 140 && l) linhas.push(w);
    else linhas[linhas.length - 1] = l ? `${l} ${w}` : w;
  });
  linhas.slice(0, 2).forEach((l, i) => cx.fillText(l, W / 2, 1050 + i * 64));
  cx.fillStyle = '#6a7896';
  cx.font = `400 36px ${fam}`;
  cx.fillText(oqOnde(q), W / 2, 1060 + Math.min(linhas.length, 2) * 64);
  return new Promise((ok) => cv.toBlob(ok, 'image/png'));
}
async function oqBaixar(q) {
  const blob = await oqPng(q);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = oqArquivo(q);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
Screens.orgQrs = () => {
  if (!orgDe() && !D.person.org) return semAcesso();
  return {
    html: `${header('QR Codes das salas')}<div class="pad stack oq">
        <p class="oq-nota st" ${st(0)}>${ic('info')}<span>${leCracha() ? 'A equipe lê o crachá de cada pessoa.' : 'Toque num QR para mostrar em tela cheia.'} <a href="telao.html" target="_blank" rel="noopener">${leCracha() ? 'Abrir a câmera' : 'Abrir no telão'}</a></span></p>
        <label class="oq-busca st" ${st(1)}>${ic('search')}<input type="search" placeholder="Buscar atividade ou sala" aria-label="Buscar QR"></label>
        <div class="oq-lista st" ${st(2)}><p class="oq-vazio">Carregando os QR Codes…</p></div>
        <button class="btn soft st" ${st(3)} data-act="oq-baixar-todos">${ic('download')}Baixar todas as imagens</button>
        ${API ? `<a class="btn soft st" ${st(3)} href="${esc(API.url('/api/org/qrs'))}" target="_blank" rel="noopener">${ic('file')}Versão para imprimir</a>` : ''}
      </div>`,
    mount: async (page) => {
      const lista = $('.oq-lista', page);
      try {
        const itens = await oqCarregar();
        const QR = window.QRCode;
        oqItens = itens;
        const pinta = (f = '') => {
          const t = fold(f);
          lista.innerHTML =
            oqItens
              .map((q, i) => ({ q, i }))
              .filter(({ q }) => !t || fold(`${q.title} ${q.where}`).includes(t))
              .map(
                ({ q, i }) =>
                  `<button class="oq-item" data-act="oq-abrir" data-i="${i}"><span class="oq-mini">${QR.svg(q.texto, { margin: 1 })}</span><b>${esc(q.title)}</b><small>${esc(oqOnde(q))}</small></button>${API ? `<button class="btn soft" data-act="oq-manual" data-i="${i}">Credenciar alguém</button>` : ''}`,
              )
              .join('') || '<p class="oq-vazio">Nada encontrado.</p>';
        };
        pinta();
        $('.oq-busca input', page).addEventListener('input', (e) => pinta(e.target.value));
      } catch (x) {
        lista.innerHTML = `<p class="oq-vazio">${esc(x.message || 'Não foi possível carregar os QR Codes.')}</p>`;
      }
    },
  };
};
/* Com servidor, os números do painel são os reais (/api/org/resumo e /api/lotacao); sem ele, os do exemplo. */
let orgReal = null;
async function orgRealCarregar() {
  if (orgReal && Date.now() - orgReal.em < 30000) return;
  try {
    const [resumo, lotacao] = await Promise.all([API.get('/api/org/resumo'), API.get('/api/lotacao')]);
    orgReal = { resumo, lotacao, em: Date.now() };
    if (top().s === 'org') rerender();
  } catch (_) {
    /* fica o que já havia */
  }
}
Screens.org = () => {
  const eu = orgDe();
  if (!eu) return semAcesso();
  const now = D.sessions.filter((x) => isNow(x) && x.seats);
  const present = (x) =>
    orgComServidor() ? orgReal?.lotacao?.[x.id] || 0 : Math.min(x.seats, Math.round(x.taken * 0.86 + 1));
  const inRooms = now.reduce((n, x) => n + present(x), 0);
  const o = orgRead();
  const manuais = Object.keys(o.manuais || {}).length;
  /* aviso, sala, campeonatos, credenciamento e equipe aqui gravam só neste aparelho: com servidor, ficam no painel
     completo (admin.html), que fala com a API */
  const todas = [
    ['bell', 'Enviar aviso', 'Para todo mundo, na hora', 'orgAviso'],
    ['route', 'Trocar sala', 'E avisar os inscritos', 'orgSala'],
    MOD.campeonatos && ['trophy', 'Campeonatos', 'Resultados, regras e chave', 'orgJogos'],
    ['id', 'Credenciar', 'Cadastro manual de quem não consegue', 'orgCred'],
    [
      'users',
      'Equipe',
      orgComServidor()
        ? 'Dar acesso a monitores pela matrícula'
        : `${organizadores().length} matrículas na organização`,
      'orgEquipe',
    ],
    MOD.publicacoes && ['flag', 'Moderação', 'Denúncias e conteúdo da comunidade', 'orgCommunity'],
    ['qr', 'QR Codes das salas', 'Para quando o impresso rasga ou não lê', 'orgQrs'],
  ].filter(Boolean);
  const ferramentas = orgComServidor()
    ? todas.filter(([, , , go]) => ['orgCommunity', 'orgQrs', 'orgEquipe', 'orgJogos'].includes(go))
    : todas;
  return {
    html: `${header('Painel da organização')}<div class="pad stack org">
        <div class="org-eu st" ${st(0)}>${meAv('av')}<span><b>${esc(D.person.first || D.person.name)}</b><small>${esc(eu.papel)} · matrícula ${esc(eu.matricula)}</small></span></div>
        <div class="org-kpis st" ${st(1)}>
          ${
            orgComServidor()
              ? `<div><b>${orgReal ? orgReal.resumo.credenciados : '…'}</b><small>credenciados</small><em>de ${orgReal ? orgReal.resumo.pessoas : '…'} no app</em></div>`
              : `<div><b>${liveCred + manuais}</b><small>credenciados</small><em>de ${D.org.inscritos} inscritos</em></div>`
          }
          <div><b>${inRooms}</b><small>pessoas em sala</small><em>${now.length} atividades agora</em></div>
        </div>
        <div class="org-ferr st" ${st(2)}>${ferramentas.map(([i, t, sub, go]) => `<button data-go="${go}">${ic(i)}<b>${t}</b><small>${sub}</small></button>`).join('')}</div>
        ${
          now.length
            ? `<section class="org-card st" ${st(3)}><h2>Lotação agora</h2><ul class="org-rooms">${now
                .map((x) => {
                  const n = present(x);
                  const pc = Math.round((n / x.seats) * 100);
                  return `<li data-go="activity" data-id="${x.id}"><span><b>${esc(x.short)}</b><small>${esc(whereOf(x))}</small></span><span class="org-meter ${pc >= 90 ? 'full' : ''}"><i style="width:${pc}%"></i></span><em>${n}/${x.seats}</em></li>`;
                })
                .join('')}</ul></section>`
            : ''
        }
        <a class="org-desk st" ${st(4)} href="${window.ETAL_DEMO ? 'demo-admin' : 'admin.html'}" target="_blank" rel="noopener">${ic('laptop')}<span><b>Painel completo no computador</b><small>Planta ao vivo, participantes e CSV</small></span>${ic('open')}</a>

      </div>`,
    mount: () => {
      if (orgComServidor()) orgRealCarregar();
    },
  };
};
Screens.orgAviso = () =>
  orgDe()
    ? {
        html: `${header('Enviar aviso')}<div class="pad stack org">
      <form class="org-card st" ${st(0)} data-form="orgnotice">
        <label class="field" for="ontitle"><span>Título</span><input id="ontitle" maxlength="70" placeholder="Ex.: Palestra de encerramento às 17:00" required></label>
        <label class="field" for="ontext"><span>Texto</span><textarea id="ontext" rows="3" maxlength="180" placeholder="Detalhes para quem está no evento"></textarea></label>
        <button class="btn primary" type="submit">${ic('bell')}Enviar para todos</button>
      </form>
      ${
        (orgRead().notices || []).length
          ? `<section class="org-card st" ${st(1)}><h2>Enviados</h2><ul class="org-lista">${orgRead()
              .notices.slice(0, 6)
              .map((n) => `<li><b>${esc(n.title)}</b><small>${esc(n.time || '')} · ${esc(n.text || '')}</small></li>`)
              .join('')}</ul></section>`
          : ''
      }
    </div>`,
      }
    : semAcesso();
Screens.orgSala = () => {
  if (!orgDe()) return semAcesso();
  const ativ = D.sessions.filter((x) => x.floor !== undefined && x.zone && !x.simple);
  return {
    html: `${header('Trocar sala')}<div class="pad stack org">
      <form class="org-card st" ${st(0)} data-form="orgroom">
        <label class="field" for="orx"><span>Atividade</span><select id="orx">${ativ.map((x) => `<option value="${x.id}">${esc(dayOf(x.day).week)} ${x.time} · ${esc(x.short)} · ${esc(x.room)}</option>`).join('')}</select></label>
        <label class="field" for="ory"><span>Nova sala</span><select id="ory">${roomsAll()
          .map((r) => `<option value="${r.floor}|${r.zone}">${r.name} · ${floorOf(r.floor).label}</option>`)
          .join('')}</select></label>
        <button class="btn primary" type="submit">${ic('route')}Mudar e avisar os inscritos</button>
      </form></div>`,
  };
};
Screens.orgJogos = () =>
  orgDe()
    ? {
        html: `${header('Campeonatos')}<div class="pad stack org">${API ? window.JOGOS.jogos.map((g) => `<button class="btn soft" data-go="jogoRegras" data-id="${esc(g.id)}">${esc(g.nome)}</button>`).join('') : ''}${D.tournaments
          .map((t, i) => {
            const stt = tourSt(t);
            const [, l] = window.TOUR.status(stt);
            return `<button class="org-jogo st" ${st(i)} data-go="orgJogo" data-id="${t.id}"><span class="org-jogo-arte ${t.theme}">${gameArt(t)}</span><span><b>${esc(t.name)}</b><small>${l} · ${8 - stt.free}/8 na chave</small></span>${ic('chev')}</button>`;
          })
          .join('')}</div>`,
      }
    : semAcesso();
/* Um campeonato: quem ganhou cada partida (toque no vencedor), abrir ou fechar a chave, inscrever ou tirar alguém e editar as regras. */
Screens.orgJogo = ({ id }) => {
  if (!orgDe()) return semAcesso();
  const t = D.tournaments.find((x) => x.id === id);
  const stt = tourSt(t);
  const R = window.TOUR.rounds(stt);
  const partida = (m, nome) =>
    `<li class="org-partida">${nome ? `<small>${nome}</small>` : ''}<div>${[m.a, m.b].map((p, w) => (p ? `<button class="${m.w === w ? 'on' : m.w !== null ? 'fora' : ''}" ${m.a && m.b ? `data-act="orgres" data-t="${t.id}" data-k="${m.k}" data-w="${w}"` : 'disabled'}>${esc(p[0])}${m.w === w ? ic('check') : ''}</button>` : `<button disabled>—</button>`)).join('<i>×</i>')}${m.w !== null ? `<button class="desf" data-act="orgres" data-t="${t.id}" data-k="${m.k}" data-w="" aria-label="Desfazer resultado">${ic('rotate')}</button>` : ''}</div></li>`;
  return {
    html: `${header(t.name)}<div class="pad stack org">
      <button class="org-switch st ${stt.open ? 'on' : ''}" ${st(0)} data-act="orgopen" data-t="${t.id}" aria-pressed="${stt.open}">${ic('trophy')}<span><b>Inscrições ${stt.open ? 'abertas' : 'fechadas'}</b><small>${stt.free} ${stt.free === 1 ? 'vaga livre' : 'vagas livres'}</small></span><i class="switch"></i></button>
      <section class="org-card st" ${st(1)}><h2>Resultados</h2><p class="org-dica">Toque em quem ganhou. A chave e o app atualizam na hora.</p>
        <ul class="org-partidas">${R.q.map((m, i) => partida(m, `Quartas · ${t.times[i]}`)).join('')}${R.s.map((m, i) => partida(m, `Semifinal ${i + 1}`)).join('')}${partida(R.f, 'Final')}</ul></section>
      <section class="org-card st" ${st(2)}><h2>Jogadores</h2><ul class="org-lista">${stt.players.map((p, i) => (p ? `<li><b>${esc(p[0])}</b><small>${esc(p[1])}${p[3] ? ` · ${esc(p[3])}` : ''}</small>${R.played ? '' : `<button class="org-x" data-act="orgrmjog" data-t="${t.id}" data-i="${i}" aria-label="Tirar ${esc(p[0])} da chave">${ic('x')}</button>`}</li>` : '')).join('')}</ul>
        ${stt.free ? `<form class="org-mini" data-form="orgjog" data-t="${t.id}"><h3>Inscrever alguém</h3><input name="nick" maxlength="14" placeholder="Apelido na chave" required><input name="nome" maxlength="40" placeholder="Nome" required><select name="pick">${t.picks.map((x) => `<option>${esc(x)}</option>`).join('')}</select><button class="btn soft" type="submit">${ic('plus')}Pôr na chave</button></form>` : ''}</section>
      <form class="org-card st" ${st(3)} data-form="orgregra" data-t="${t.id}"><h2>Regras</h2><textarea name="regras" rows="5">${esc(stt.rules || t.rules)}</textarea><button class="btn soft" type="submit">Salvar regras</button></form>
    </div>`,
  };
};
Screens.orgCred = () => {
  if (!orgDe()) return semAcesso();
  const man = Object.entries(orgRead().manuais || {});
  return {
    html: `${header('Credenciar')}<div class="pad stack org">
      <form class="org-card st" ${st(0)} data-form="orgcred"><p class="org-dica">Para quem não consegue entrar no app: o credenciamento fica registrado pela organização.</p>
        <label class="field"><span>Nome</span><input name="nome" maxlength="60" required placeholder="Nome e sobrenome"></label>
        <label class="field"><span>Matrícula ou documento</span><input name="mat" maxlength="20" required inputmode="numeric" placeholder="Ex.: 20231094010012"></label>
        <button class="btn primary" type="submit">${ic('check')}Credenciar agora</button>
      </form>
      ${man.length ? `<section class="org-card st" ${st(1)}><h2>Credenciados pela organização</h2><ul class="org-lista">${man.map(([m, x]) => `<li><b>${esc(x.nome)}</b><small>${esc(m)} · ${esc(x.hora)}</small></li>`).join('')}</ul></section>` : ''}
    </div>`,
  };
};
/* Com servidor, a equipe vem da API (/api/org/equipe): dar e tirar o acesso pela matrícula, na hora. */
let equipeApp = null;
const equipeCarregar = () =>
  API.get('/api/org/equipe')
    .then((v) => {
      equipeApp = v.membros;
      rerender();
    })
    .catch((x) => toast(x.message));
const equipeServidor = () => {
  if (!equipeApp) equipeCarregar();
  return {
    html: `${header('Equipe')}<div class="pad stack org">
      <form class="org-card" data-form="orgequipe"><h2>Dar acesso</h2>
        <label class="field"><span>Matrícula ou e-mail</span><input name="mat" maxlength="254" required autocomplete="off"></label>
        <button class="btn soft" type="submit">${ic('plus')}Adicionar</button>
      </form>
      <section class="org-card"><h2>Quem tem acesso</h2>${
        !equipeApp
          ? '<p>Carregando…</p>'
          : `<ul class="org-lista">${equipeApp
              .map(
                (m) =>
                  `<li><b>${esc(m.nome || 'Ainda não entrou no app')}</b><small>${esc(m.id)}${m.fixo ? ' · fixo no servidor' : ''}</small>${m.fixo ? '' : `<button class="btn ghost" type="button" data-act="equipe-tirar" data-id="${esc(m.id)}">Tirar</button>`}</li>`,
              )
              .join('')}</ul>`
      }</section></div>`,
  };
};
Screens.orgEquipe = () =>
  orgDe() && orgComServidor()
    ? equipeServidor()
    : orgDe()
      ? {
          html: `${header('Equipe')}<div class="pad stack org">
      <section class="org-card st" ${st(0)}><h2>Organizadores</h2><ul class="org-lista">${organizadores()
        .map((o) => `<li><b>${esc(o.papel)}</b><small>matrícula ${esc(o.matricula)}</small></li>`)
        .join('')}</ul></section>
      <form class="org-card st" ${st(1)} data-form="orgequipe"><h2>Acrescentar</h2>
        <label class="field"><span>Matrícula</span><input name="mat" maxlength="20" required inputmode="numeric"></label>
        <label class="field"><span>Papel</span><input name="papel" maxlength="40" required placeholder="Ex.: Campeonatos, Recepção"></label>
        <button class="btn soft" type="submit">${ic('plus')}Dar acesso ao painel</button>
      </form></div>`,
        }
      : semAcesso();
/* Leitura pelo monitor (marca.json, presenca.monitorLe): a atividade em que cada crachá lido registra a presença.
   null = leitor comum. */
let monitorLe = null;
async function monitorRegistrar(texto, id) {
  if (!API) {
    const p = pessoasLocais().find((x) => String(x.id) === String(id));
    toast(`Exemplo sem servidor: presença de ${p ? p.name : 'participante'} em ${monitorLe.title}`);
    return;
  }
  try {
    const r = await API.post('/api/org/presenca-lida', { qr: texto, atividade: monitorLe.id });
    buzz(r.nova ? [20, 30, 20] : 10);
    toast(r.nova ? `Presença de ${r.nome} registrada` : `${r.nome} já estava com presença`);
  } catch (x) {
    toast(x.message || 'Não deu para registrar. Tente de novo.');
  }
}

/* ===== app/16-avaliacao-e-pessoas.js ===== */
/* app/16-avaliacao-e-pessoas.js · avaliação no fim da atividade, crachá para mostrar e busca de pessoas.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */

/* ---------------- avaliação ----------------
   Fluxo: a pessoa lê o QR da sala na entrada (presença) e de novo no fim (saída). A saída libera uma folha curta: nota
   em estrelas, comentários rápidos de um toque e um comentário aberto opcional. A organização vê tudo sem o nome. */
const RAPIDOS_BONS = [
  'Didática clara',
  'Conteúdo prático',
  'Bom ritmo',
  'Material útil',
  'Tirou minhas dúvidas',
  'Quero mais',
];
const RAPIDOS_RUINS = [
  'Rápido demais',
  'Faltou prática',
  'Difícil de acompanhar',
  'Problema técnico',
  'Sala desconfortável',
];
const NOTA_TXT = ['', 'Não gostei', 'Poderia ser melhor', 'Foi ok', 'Gostei', 'Amei'];
/* nota guardada: número (versões antigas) ou { n, quick, text } */
const notaDe = (id) => {
  const r = S.ratings[id];
  return typeof r === 'number' ? r : r?.n || 0;
};
const saidaAbre = (s) => hhmm(toMin(s.end) - 20);
const oQue = (s) => ({ mini: 'a aula', pal: 'a palestra', mesa: 'a mesa' })[tipoDe(s).g] || 'a atividade';

Overlays.avaliar = (id, pre = 0) => {
  const s = byId(id);
  const r = S.ratings[id] && typeof S.ratings[id] === 'object' ? S.ratings[id] : { n: notaDe(id), quick: [], text: '' };
  const n = pre || r.n || 0;
  const chip = (t) =>
    `<label class="av-chip"><input type="checkbox" name="quick" value="${esc(t)}" ${r.quick?.includes(t) ? 'checked' : ''}><span>${esc(t)}</span></label>`;
  return `<form class="sheet av-sheet" data-form="avaliar" data-id="${esc(id)}" role="dialog" aria-modal="true" aria-labelledby="av-tt"><i class="grab"></i>
      <header class="av-head">${hxBadge(`tp-${tipoDe(s).k}`)}<div><small>Você ficou até o fim</small><h2 id="av-tt">Como foi ${oQue(s)}?</h2><p>${esc(s.short)}</p></div></header>
      <fieldset class="av-stars" data-nota="${n}"><legend class="sr">Nota de 1 a 5</legend>${[1, 2, 3, 4, 5].map((k) => `<label><input type="radio" name="n" value="${k}" ${k === n ? 'checked' : ''}><span aria-label="${k} de 5">${ic('star')}</span></label>`).join('')}</fieldset>
      <p class="av-nota-tx" aria-live="polite">${n ? NOTA_TXT[n] : 'Toque nas estrelas'}</p>
      <div class="av-rapidos" ${n ? '' : 'hidden'}>
        <small class="av-rot">${n >= 4 ? 'O que você mais curtiu?' : 'O que pode melhorar?'}</small>
        <div class="av-chips">${(n >= 4 ? [...RAPIDOS_BONS, ...RAPIDOS_RUINS] : [...RAPIDOS_RUINS, ...RAPIDOS_BONS]).map(chip).join('')}</div>
        <label class="av-texto"><span class="sr">Comentário</span><textarea name="text" rows="2" maxlength="600" placeholder="Quer contar mais? (opcional)">${esc(r.text || '')}</textarea></label>
      </div>
      <button class="btn primary big" type="submit" ${n ? '' : 'disabled'}>${ic('check')}Enviar avaliação</button>
      <p class="av-anon">${ic('lock')}A organização vê as notas e os comentários sem o seu nome.</p>
    </form>`;
};
/* estrelas e chips vivos dentro da folha, sem redesenhar a folha inteira */
document.addEventListener('change', (e) => {
  const f = e.target.closest('[data-form="avaliar"]');
  if (!f || e.target.name !== 'n') return;
  const n = +e.target.value;
  $('.av-stars', f).dataset.nota = n;
  $('.av-nota-tx', f).textContent = NOTA_TXT[n];
  const box = $('.av-rapidos', f);
  const novo = box.hidden;
  box.hidden = false;
  $('.av-rot', f).textContent = n >= 4 ? 'O que você mais curtiu?' : 'O que pode melhorar?';
  /* na primeira nota, ordena os chips pelo tom (bons primeiro em nota alta); depois não mexe no que já foi tocado */
  if (novo) {
    const chips = $('.av-chips', f);
    const ordem = n >= 4 ? [...RAPIDOS_BONS, ...RAPIDOS_RUINS] : [...RAPIDOS_RUINS, ...RAPIDOS_BONS];
    ordem.forEach((t) => {
      const el = [...chips.children].find((c) => c.querySelector('input').value === t);
      if (el) chips.appendChild(el);
    });
  }
  $('[type="submit"]', f).disabled = false;
  buzz(8);
});
document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (f.dataset.form !== 'avaliar') return;
  e.preventDefault();
  const id = f.dataset.id;
  const d = new FormData(f);
  const v = {
    n: +d.get('n') || 0,
    quick: d.getAll('quick').slice(0, 6),
    text: String(d.get('text') || '')
      .trim()
      .slice(0, 600),
  };
  if (!v.n) return;
  const btn = $('[type="submit"]', f);
  if (API) {
    btn.disabled = true;
    try {
      await API.put(`/api/eu/avaliacoes/${encodeURIComponent(id)}`, {
        nota: v.n,
        rapidos: v.quick,
        comentario: v.text,
      });
    } catch (x) {
      btn.disabled = false;
      toast(x.message);
      return;
    }
  }
  S.ratings[id] = v;
  buzz(14);
  closeOverlay(() => {
    rerender();
    toast(v.n >= 4 ? 'Valeu! Avaliação enviada' : 'Obrigado pela sinceridade! Avaliação enviada');
  });
});
/* Cartão da saída no leitor: confirma a saída e chama para avaliar (ou mostra a nota já dada). */
function exitResult(q, { rated }) {
  const s = byId(q);
  const t = tipoDe(s);
  const n = notaDe(q);
  return `<div class="sr-hero">${hxBadge(`tp-${t.k}`)}<div><small class="sr-kick">Saída registrada às ${S.left[q]}</small><h2>${esc(s.short)}</h2><p>${esc(s.room)} · entrada às ${S.present[q]}</p></div></div>
      ${rated || n ? `<p class="sr-fim ok">${ic('check')}<span>Você avaliou com <b>${n} ${n === 1 ? 'estrela' : 'estrelas'}</b>. Dá para mudar até o fim do evento.</span></p>` : ''}
      <div class="sr-actions"><button class="btn primary big" data-act="avaliar" data-id="${q}">${ic('star')}${rated || n ? 'Mudar avaliação' : `Avaliar ${oQue(s)}`}</button><button class="btn soft" data-act="scanagain">${ic('qr')}Ler outro QR</button></div>`;
}
ACOES['avaliar'] = (el) => {
  const id = el.dataset.id;
  const abrir = () => openOverlay(Overlays.avaliar(id, +el.dataset.n || 0), 'ask');
  if (ov.classList.contains('open')) closeOverlay(abrir);
  else abrir();
};
/* Bloco de avaliação na tela da aula: trancado até a saída, com a hora em que libera. */
function rateBlock(id) {
  const s = byId(id);
  const n = notaDe(id);
  if (!S.left[id])
    return `<section class="block rate-lock"><span class="rl-ic">${ic('qr')}</span><span><b>Avalie no fim ${oQue(s) === 'a aula' ? 'da aula' : oQue(s) === 'a palestra' ? 'da palestra' : 'da atividade'}</b><small>A partir das ${saidaAbre(s)}, leia o QR da sala de novo. Isso registra a sua saída e libera a avaliação.</small></span></section>`;
  return `<section class="block rate"><h2 class="h">${n ? 'Sua avaliação' : 'Avalie esta atividade'}</h2><div class="stars" role="group" aria-label="Nota">${[1, 2, 3, 4, 5].map((k) => `<button class="${n >= k ? 'on' : ''}" data-act="avaliar" data-id="${id}" data-n="${k}" aria-label="${k} de 5">${ic('star')}</button>`).join('')}</div>${n ? `<small class="rate-tx">${NOTA_TXT[n]}${S.ratings[id]?.quick?.length ? ` · ${esc(S.ratings[id].quick.join(', '))}` : ''}</small>` : `<small class="rate-tx">Saída às ${S.left[id]}. Toque nas estrelas.</small>`}</section>`;
}

/* ---------------- crachá para mostrar ----------------
   O mesmo crachá da tela de entrada, com o fundo que a pessoa escolheu no perfil e o QR de verdade, grande, para o colega
   ler. Aparece em "Meu QR" e na credencial. */
function qrPerfil(p = D.person) {
  const id = API ? p.serverId : p.id;
  if (!id) return '';
  const url = new URL(location.pathname.replace(/\/index\.html$/, '/'), location.href);
  url.searchParams.set('perfil', id);
  /* com o código assinado, o monitor registra a presença lendo este QR (marca.json, presenca.monitorLe) */
  if (p === D.person && p.qrPresenca) url.searchParams.set('c', p.qrPresenca);
  return window.QRCode.svg(url.href, { margin: 4 }).replace('<svg ', '<svg class="qrcode" ');
}
function idPerfilQr(texto) {
  try {
    const url = new URL(texto);
    if (url.origin !== location.origin || url.pathname !== location.pathname.replace(/\/index\.html$/, '/'))
      return null;
    const id = url.searchParams.get('perfil') || '';
    return (API ? /^\d+$/ : /^[\w-]{1,80}$/).test(id) ? id : null;
  } catch (_) {
    return null;
  }
}
function abrirPerfilPendente() {
  const id = sessionStorage.getItem('etal-perfil-qr');
  if (!id || !S.auth) return false;
  sessionStorage.removeItem('etal-perfil-qr');
  push('pessoa', { id });
  return true;
}
const lugarNoCracha = ({ x, y, l, a = l }) =>
  `left:${(x - l / 2) / 10.24}%;top:${(y - a / 2) / 14.4}%;width:${l / 10.24}%;height:${a / 14.4}%`;
/* A maior letra que cabe na caixa, como no painel. */
function textoNoCracha(classe, texto, c, vezes) {
  const ctx = document.createElement('canvas').getContext('2d');
  const medir = (t, s) => {
    ctx.font = `700 ${s}px ${getComputedStyle(document.body).fontFamily}`;
    return ctx.measureText(t).width * 1.04;
  };
  let tam = Math.min(c.a * 0.92, 170);
  for (; tam > 24; tam -= 2) {
    const linhas = [''];
    for (const p of String(texto).trim().split(/\s+/)) {
      const i = linhas.length - 1;
      const junta = `${linhas[i]} ${p}`.trim();
      if (linhas[i] && linhas.length < vezes && medir(junta, tam) > c.l) linhas.push(p);
      else linhas[i] = junta;
    }
    if (linhas.every((l) => medir(l, tam) <= c.l) && linhas.length * tam * 1.06 <= c.a) break;
  }
  const cor = /^#[a-f0-9]{6}$/i.test(c.cor) ? c.cor : '#141b2b';
  return `<span class="cr-texto ${classe}" style="${lugarNoCracha(c)};color:${cor};font-size:${tam / 10.24}cqw;text-align:${c.lado === 'esquerda' ? 'left' : 'center'}"><span>${esc(texto)}</span></span>`;
}
function crachaGrande(p = D.person, c = cardGet() || {}, { qrHtml = qrPerfil(p), legenda = '' } = {}) {
  if (p !== D.person && c.publish === false) c = {};
  const av = p.photo
    ? `<span class="bx-av"><img src="${esc(assetUrl(p.photo))}" alt=""></span>`
    : `<span class="bx-av ini">${esc(p.initials || '?')}</span>`;
  const nadic = !nadicOriginal
    ? ''
    : c.nadic === 'bolsista'
      ? `Bolsista do ${GRUPO.sigla}`
      : c.nadic === 'ex'
        ? `Ex-bolsista do ${GRUPO.sigla}`
        : '';
  const detalhes = detalhesDoCartao(c);
  const tags = detalhes.tags.slice(0, 3);
  const nome = `<b class="cr-nome">${esc(p.name)}${nadicSelo(nadicOriginal && c.nadic === 'bolsista')}</b>
    <span class="cr-sub">${esc(p.course || p.role || (isGuest(p) ? 'Visitante' : ''))}</span>`;
  const etiquetas = nadic
    ? `<span class="cr-nadic"><img src="${esc(GRUPO.logo)}" alt="">${esc(nadic)}</span>${detalhes.etiquetas}`
    : detalhes.etiquetas;
  const rodape = legenda ? `<small class="cr-leg">${legenda}</small>` : '';
  if (arteDoCracha) {
    const { foto, nome: nm, linha, qr } = LUGARES_CRACHA;
    const sub = p.course || p.role || (isGuest(p) ? 'Visitante' : '');
    const raio = foto && { redonda: '50%', quadrada: '13%' }[foto.forma];
    return `<div class="cracha cr-proprio"><div class="cr-arte">
      <img class="cr-fundo" src="${arteDoCracha}" alt="">
      <i class="cr-furo"></i>
      ${foto ? `<span class="cr-foto" style="${lugarNoCracha(foto)};border-radius:${raio || 0}">${av}</span>` : ''}
      ${nm ? textoNoCracha('cr-nome', p.name, nm, 2) : ''}
      ${linha ? textoNoCracha('cr-sub', sub, linha, 1) : ''}
      ${qr ? `<span class="cr-qr" style="${lugarNoCracha(qr)}">${qrHtml || ic('contact')}</span>` : ''}
    </div>${etiquetas || rodape ? `<div class="cr-dados">${etiquetas}${rodape}</div>` : ''}</div>`;
  }
  return `<div class="cracha bxt-${esc(c.tema || 'etal')}">
      <i class="bx-slot"></i>
      <div class="bx-head"><span class="bx-ed">${esc(INST.curto || '')}</span><span class="bx-brand">${mark('mark')}<b>${esc(M.app.palavra)}</b></span><i class="bx-holo"></i></div>
      <span class="bx-photo">${av}</span>
      <div class="cr-body">
        ${nome}${etiquetas}
        ${tags.length ? `<span class="cr-tags">${tags.map((x) => `<i>${esc(x)}</i>`).join('')}</span>` : ''}
        ${qrHtml ? `<span class="cr-qr">${qrHtml}</span>` : ''}
        ${rodape}
      </div>
      <div class="cr-pe"><span>${isGuest(p) ? 'Visitante' : 'Participante'}</span><span>${periodoEvento()}</span></div>
    </div>`;
}

/* ---------------- pessoas ----------------
   Busca por nome e perfil de cada pessoa: o que ela mostrou no perfil, o que fez no ETAL (minicursos, palestras),
   o que conduziu e como foi nos campeonatos. Com servidor, vem de /api/pessoas; sem ele, das pessoas de exemplo. */
const pessoasCache = new Map();
function pessoasLocais() {
  const out = new Map();
  const nomes = new Set();
  /* a mesma pessoa pode vir de mais de uma fonte com códigos diferentes (perfil de exemplo e chave do campeonato) */
  const add = (p) => {
    if (!p?.id || !p.name || out.has(String(p.id)) || nomes.has(fold(p.name))) return;
    nomes.add(fold(p.name));
    out.set(String(p.id), p);
  };
  for (const [id, p] of Object.entries(D.demoProfiles || {})) add({ id, ...p });
  D.peers.forEach(add);
  communityPeople().forEach((p) => add({ ...p, ...(otherProfile(p.id) || {}), name: p.name, photo: p.photo }));
  for (const t of D.tournaments || [])
    for (const pl of t.players || []) if (pl?.[4]) add({ id: pl[4], name: pl[1], initials: pl[2] });
  return [...out.values()].filter((p) => String(p.id) !== String(D.person.id));
}
/* Colocação de alguém num campeonato, pelo id ou pelo nome do jogador na chave. */
function colocacao(t, pessoa) {
  const stt = tourSt(t);
  const pl = stt.players.find((x) => x && (String(x[4]) === String(pessoa.id) || fold(x[1]) === fold(pessoa.name)));
  if (!pl) return null;
  const R = window.TOUR.rounds(stt);
  if (R.champ === pl) return { k: 'ouro', t: 'Campeão' };
  if (R.f && R.f.w !== null && (R.f.a === pl || R.f.b === pl)) return { k: 'prata', t: 'Vice-campeão' };
  if (R.s.some((m) => m.w !== null && (m.a === pl || m.b === pl) && m.win !== pl))
    return { k: 'bronze', t: 'Semifinal' };
  if (R.q.some((m) => m.w !== null && (m.a === pl || m.b === pl) && m.win !== pl))
    return { k: '', t: 'Quartas de final' };
  return { k: '', t: stt.open ? 'Inscrito na chave' : 'Na disputa' };
}
const pessoaItem = (p) => {
  const c = p.card || {};
  const tags = c.publish === false ? [] : [...(c.areas || []), ...(c.langs || [])].slice(0, 3);
  return `<li class="ps-item" data-go="pessoa" data-id="${esc(p.id)}">${personAv(p)}<span><b>${esc(p.name)}</b><small>${esc(p.course || (p.source === 'visitante' ? 'Visitante' : ''))}${GRUPO && c.nadic === 'bolsista' ? ` · ${GRUPO.sigla}` : ''}</small>${tags.length ? `<em>${tags.map(esc).join(' · ')}</em>` : ''}</span>${ic('chev', 'i chev')}</li>`;
};
Screens.pessoas = () => ({
  html: `${header('Encontrar pessoas')}<div class="pad stack pessoas">
      <label class="ps-busca">${ic('search')}<input type="search" name="q" placeholder="Nome de quem você procura" autocomplete="off" enterkeyhint="search" aria-label="Buscar pessoa pelo nome"></label>
      <ul class="ps-lista" aria-live="polite"></ul>
    </div>`,
  mount: (page) => {
    const inp = $('.ps-busca input', page);
    const lista = $('.ps-lista', page);
    let t = null;
    let pedido = 0;
    const vazio = (titulo, sub) => `<li class="ps-vazio">${illo('people')}<b>${titulo}</b><small>${sub}</small></li>`;
    const mostrar = (rows, q) => {
      lista.innerHTML = rows.length
        ? rows.map(pessoaItem).join('')
        : q.length < 2
          ? vazio(
              'Procure pelo nome',
              'Digite pelo menos duas letras para achar um colega, um ministrante ou quem jogou no campeonato.',
            )
          : vazio('Ninguém com esse nome', 'Confira a grafia ou tente só o primeiro nome.');
    };
    const buscar = async () => {
      const q = inp.value.trim();
      const n = ++pedido;
      if (fold(q).length < 2) return mostrar([], q);
      if (!API)
        return mostrar(
          pessoasLocais()
            .filter((p) => fold(p.name).includes(fold(q)))
            .slice(0, 30),
          q,
        );
      try {
        const rows = await API.get(`/api/pessoas?q=${encodeURIComponent(q)}`);
        if (n !== pedido) return;
        rows.forEach((p) => pessoasCache.set(String(p.id), p));
        mostrar(
          rows.filter((p) => String(p.id) !== String(D.person.serverId)),
          q,
        );
      } catch (x) {
        if (n === pedido) lista.innerHTML = vazio('Não foi possível buscar', x.message);
      }
    };
    inp.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(buscar, API ? 280 : 60);
    });
    mostrar([], '');
    setTimeout(() => inp.focus({ preventScroll: true }), 420);
  },
});
function estadoLeitura(s, entrou, saiu) {
  if (saiu) return 'Entrada e saída registradas';
  if (!entrou) return 'QR de entrada não lido';
  const agora = Date.now();
  const relogioDoEvento = API && !window.ETAL_CONFIG?.demo && s.date;
  const passou = relogioDoEvento ? agora >= Date.parse(`${s.date}T${s.end}:00-03:00`) : acabou(s);
  if (passou && !['mini', 'pal', 'mesa'].includes(tipoDe(s).g)) return 'Entrada registrada';
  if (passou) return 'Esqueceu de escanear novamente · saída sem registro';
  const emAndamento = relogioDoEvento ? agora >= Date.parse(`${s.date}T${s.time}:00-03:00`) : isNow(s);
  return emAndamento ? 'Em andamento · entrada registrada' : 'Entrada registrada';
}
function linhaEstadoQr(s, entrou, saiu) {
  return `<small data-estado-qr="${esc(s.id)}" data-entrada="${entrou ? '1' : ''}" data-saida="${saiu ? '1' : ''}">${estadoLeitura(s, entrou, saiu)}</small>`;
}
function minhasLeituras() {
  const guardadas = new Set(pendentes().map((p) => p.q));
  const atividades = D.sessions
    .filter((s) => s.type?.toLowerCase() !== 'credenciamento' && s.type !== 'Intervalo')
    .sort(emOrdem);
  if (!atividades.length) return '';
  const linha = (s) =>
    `<li ${goOf(s)}><span class="ps-dia"><small>${esc(dayOf(s.day)?.week || '')}</small><b>${s.day}</b></span><span><b>${esc(s.short)}</b><small>${s.time}–${s.end}</small>${guardadas.has(s.id) ? '<small>Leitura guardada · aguardando envio</small>' : linhaEstadoQr(s, S.present[s.id], S.left[s.id])}</span>${ic('chev', 'i chev')}</li>`;
  const minhas = atividades.filter((s) => S.present[s.id] || S.saved.has(s.id) || inscrito(s) || guardadas.has(s.id));
  const outras = atividades.filter((s) => !minhas.includes(s));
  return `<section class="ps-bloco"><h2 class="h">Minhas leituras de QR</h2>${minhas.length ? `<ul class="splist">${minhas.map(linha).join('')}</ul>` : '<p class="note">Ainda sem leituras ou atividades na sua agenda.</p>'}${outras.length ? `<details><summary>Outras atividades sem leitura (${outras.length})</summary><ul class="splist">${outras.map(linha).join('')}</ul></details>` : ''}</section>`;
}
function pessoaConteudo(p, extra = {}) {
  const c = p.card || {};
  const priv = c.publish === false;
  const att = (extra.attended || []).map(byId).filter(Boolean);
  const fez = att.filter((x) => ['mini'].includes(tipoDe(x).g));
  const viu = att.filter((x) => ['pal', 'mesa'].includes(tipoDe(x).g));
  const outras = att.filter((x) => !fez.includes(x) && !viu.includes(x));
  const deu = (extra.taught || []).map(byId).filter(Boolean);
  const camps = (D.tournaments || []).map((t) => [t, colocacao(t, p)]).filter(([, r]) => r);
  const linha = (x) =>
    `<li ${goOf(x)}><span class="ps-dia"><small>${dayOf(x.day)?.week || ''}</small><b>${x.day}</b></span><span><b>${esc(x.short)}</b><small>${esc(x.type)} · ${esc(x.room || '')}</small>${att.includes(x) && Array.isArray(extra.left) ? linhaEstadoQr(x, true, extra.left.includes(x.id)) : ''}</span>${ic('chev', 'i chev')}</li>`;
  const bloco = (titulo, icone, itens) =>
    itens.length
      ? `<section class="ps-bloco"><h2 class="h">${ic(icone)}${titulo}</h2><ul class="splist">${itens.join('')}</ul></section>`
      : '';
  const semEntrada = Array.isArray(extra.attended)
    ? D.sessions
        .filter((s) => s.type?.toLowerCase() !== 'credenciamento' && s.type !== 'Intervalo' && !att.includes(s))
        .sort(emOrdem)
    : [];
  const nada = !fez.length && !viu.length && !outras.length && !deu.length && !camps.length;
  return `<div class="ps-cracha">${crachaGrande(p, priv ? {} : c, { qrHtml: arteDoCracha && !priv ? qrPerfil({ ...p, serverId: p.id }) : '' })}</div>
      ${priv ? '' : cardPreview(c, p, { own: false, taught: false })}
      ${
        priv
          ? `<div class="ct-empty">${ic('eye')}<span><b>Perfil privado</b><small>Esta pessoa preferiu não mostrar o que fez no evento.</small></span></div>`
          : `${bloco('Conduziu', 'mic', deu.map(linha))}
      ${bloco('Minicursos que fez', 'laptop', fez.map(linha))}
      ${bloco('Palestras e mesas', 'chat', viu.map(linha))}
      ${bloco('Outras atividades', 'cal', outras.map(linha))}
      ${bloco(
        'Campeonatos',
        'trophy',
        camps.map(
          ([t, r]) =>
            `<li data-go="tournament" data-id="${esc(t.id)}"><span class="ps-medalha ${r.k}">${ic('trophy')}</span><span><b>${esc(t.name)}</b><small>${r.t} · ${esc(t.place || '')}</small></span>${ic('chev', 'i chev')}</li>`,
        ),
      )}
      ${semEntrada.length ? `<details class="ps-bloco"><summary>Atividades sem leitura de entrada (${semEntrada.length})</summary><ul class="splist">${semEntrada.map(linha).join('')}</ul></details>` : ''}
      ${nada ? `<p class="note">${API ? `Ainda sem presenças registradas no ${EVT}.` : 'As atividades de cada pessoa aparecem aqui quando o app está ligado ao servidor.'}</p>` : ''}`
      }`;
}
Screens.pessoa = ({ id }) => {
  const base = pessoasCache.get(String(id)) ||
    (!API && String(id) === String(D.person.id) ? { ...D.person, card: cardGet() } : null) ||
    pessoasLocais().find((p) => String(p.id) === String(id)) || { id, name: 'Participante' };
  const local = !API
    ? { attended: [], taught: D.sessions.filter((a) => a.speakerId === String(id)).map((a) => a.id) }
    : null;
  return {
    html: `${header('Participante')}<div class="pad stack pessoa">${pessoaConteudo(base, local || {})}</div>`,
    mount: async (page) => {
      if (!API) return;
      try {
        const p = await API.get(`/api/pessoas/${encodeURIComponent(id)}`);
        pessoasCache.set(String(id), p);
        const box = $('.pessoa', page);
        if (box) box.innerHTML = pessoaConteudo(p, p);
      } catch (x) {
        toast(x.message);
      }
    },
  };
};

/* ===== app/16-sobre-e-cracha.js ===== */
/* app/16-sobre-e-cracha.js · sobre o protótipo, SUAP, certificados, cartão, contatos, avisos e materiais.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---- o que é real e o que é exemplo neste protótipo ---- */
Screens.sobre = () => ({
  html: `${header('Sobre o aplicativo')}<div class="pad stack sobre">
    <section class="sb-card"><h2>${esc(M.app.nome)}</h2><p>Programação, caminhos pelo campus e encontros em um só lugar.</p><p>${esc(D.event?.name || M.evento.edicao)} · ${esc(INST.nome)}<br>${periodoEvento(true)}</p></section>
    <ul class="menu"><li data-go="etal">${ic('cal')}<span>Conheça o ${EVT}</span>${ic('chev')}</li>${GRUPO ? `<li data-go="nadic">${ic('building')}<span>${GRUPO.sigla}</span>${ic('chev')}</li>` : ''}</ul>
    ${GA_ID ? '<p class="note">Usamos o Google Analytics para contar visitas às telas e o uso de recursos como lembretes e inscrições.</p>' : ''}
    <p class="note">Seu nome e sua foto podem ser personalizados no Perfil. As alterações não modificam sua conta do SUAP.</p>
    <a class="btn soft" href="${esc(D.etal.portal)}" target="_blank" rel="noopener">Página do evento ${ic('open')}</a>
  </div>`,
});

let suapSummary = null,
  suapLoading = false;
async function loadSuapSummary() {
  if (!API || suapLoading) return;
  suapLoading = true;
  try {
    suapSummary = await API.get('/api/eu/suap');
  } catch (error) {
    suapSummary = { connected: false, message: error.message, events: [], certificates: [] };
  } finally {
    suapLoading = false;
    if (top().s === 'suapEvents') rerender();
  }
}
Screens.suapEvents = () => ({
  html: `${header('Meus eventos no SUAP')}<div class="pad stack">
      <p class="note">Eventos e certificados da sua conta. A inscrição é concluída no portal oficial do SUAP.</p>
      ${API && !suapSummary ? '<p role="status">Consultando sua sessão…</p>' : suapSummary?.connected ? `<ul class="ab-list">${suapSummary.events.map((e) => `<li><b>${esc(e.name)}</b><a href="${esc(e.url)}" target="_blank" rel="noopener">Abrir no SUAP ${ic('open')}</a></li>`).join('') || '<li>Nenhum evento encontrado nesta sessão.</li>'}</ul><h2 class="h">Certificados disponíveis</h2><ul class="ab-list">${suapSummary.certificates.map((c) => `<li><b>${esc(c.name)}</b><a class="btn soft" href="${esc(API.url('/api/eu/suap/certificados/' + encodeURIComponent(c.id)))}" target="_blank" rel="noopener">${ic('download')}Baixar PDF</a></li>`).join('') || '<li>O SUAP não disponibilizou certificados nesta sessão.</li>'}</ul>` : `<p class="note">${esc(suapSummary?.message || 'Entre com sua matrícula e senha para consultar seus eventos e certificados.')}</p>`}
      <a class="btn primary" href="${LOGIN.url}/admin/eventos/evento/?tab=tab_participante" target="_blank" rel="noopener">Abrir meus eventos no SUAP ${ic('open')}</a>
      <a class="btn soft" href="${esc(D.etal.inscricao)}" target="_blank" rel="noopener">Inscrições do ${esc(M.evento.edicao)} no SUAP ${ic('open')}</a>
    </div>`,
  mount: () => {
    if (API && !suapSummary) loadSuapSummary();
  },
});

Screens.certificates = () => {
  const rows = D.enrolled.map(byId).filter(Boolean);
  const done = rows.filter((s) => S.present[s.id]);
  const hours = done.reduce((n, s) => n + hoursOf(s), 0);
  const total = rows.reduce((n, s) => n + hoursOf(s), 0);
  return {
    html: `${header('Certificados')}<div class="pad stack"><button class="btn soft" data-go="suapEvents">Consultar certificados no SUAP ${ic('open')}</button>
        <section class="cert-top st" ${st(0)}><span class="ring big" style="--p:${total ? Math.round((hours / total) * 100) : 0}"><b>${horasTxt(hours)}h</b></span><div><strong>${horasTxt(hours)} de ${horasTxt(total)} horas</strong><span>Acompanhe suas horas de participação e consulte os certificados no SUAP.</span></div></section>
        <ul class="certs st" ${st(1)}>${rows.map((s) => `<li class="${S.present[s.id] ? 'done' : ''}" data-go="activity" data-id="${s.id}"><i>${ic(S.present[s.id] ? 'check' : 'clock')}</i><span><b>${s.short}</b><small>${S.present[s.id] ? `Presença às ${S.present[s.id]} · ${horasTxt(hoursOf(s))}h` : `${dayOf(s.day).week} ${s.day}, ${s.time} · ${horasTxt(hoursOf(s))}h`}</small></span></li>`).join('')}</ul>
      </div>`,
  };
};

/* Editar perfil: foto e nome de exibição, mais o cartão de contato (o que aparece para quem ler o QR do seu crachá).
   Tudo opcional; na primeira entrada vem como convite, com "Pular" sempre à vista na barra de baixo. */
const cartaoEu = () =>
  `<button type="button" class="ct-eu" data-act="profile-edit">${meAv('av')}<span><b>${esc(D.person.name)}</b><small>Foto e nome de exibição</small></span><span class="ct-eu-edit">${ic('pencil')}Alterar</span></button>`;
/* Perfil em passos: cada passo é uma escolha rápida (toques, quase sem digitar), na ordem do que mais ajuda um colega a te
   achar. A barra de progresso e o crachá ao vivo no topo puxam para completar; na primeira vez, "Agora não" fica pequeno
   embaixo do botão principal, e o convite não volta depois. */
const ctPasso = (n, parte, titulo, dica, corpo, c) =>
  `<section class="ct-sec ct-passo ${CARD_PARTES.find(([k]) => k === parte)?.[1](c) ? 'feito' : ''}" data-parte="${esc(parte)}"><h3><span class="ct-n">${n}</span><span class="ct-tt"><b>${esc(titulo)}</b>${dica ? `<small>${esc(dica)}</small>` : ''}</span><i class="ct-ok">${ic('check')}</i></h3>${corpo}</section>`;
const ctProg = (c) => {
  const p = cardProgresso(c);
  const falta = CARD_PARTES.find(([, f]) => !f(c));
  const prox =
    {
      areas: 'Seus interesses são o que mais ajuda a te achar',
      open: 'Conte o que você procura no evento',
      contato: 'Deixe um jeito de falarem com você',
      bio: 'Uma frase sobre você e pronto',
    }[falta?.[0]] || CARD_PERGUNTAS.find((q) => q.id === falta?.[0])?.rotulo;
  return `<div class="ct-prog-bar" role="progressbar" aria-label="Perfil completo" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}"><i style="width:${p}%"></i></div><p><b>${p === 100 ? 'Perfil completo!' : `${p}% completo`}</b><small>${p === 100 ? 'Seu crachá está com a sua cara.' : esc(prox)}</small></p>`;
};
/* O corpo de cada pergunta. As do evento usam o prefixo r- para não se misturar com as de origem. */
const ctCorpo = (q, c) => {
  if (q.id === 'nadic')
    return `<div class="ct-seg ct-seg-big">${CARD_NADIC.map((v, i) => `<label><input type="radio" name="nadic" value="${v}" ${c.nadic === v ? 'checked' : ''}><span>${v === 'bolsista' && GRUPO?.logo ? `<img src="${esc(GRUPO.logo)}" alt="">` : ''}${esc(q.opcoes[i] || v)}</span></label>`).join('')}</div>`;
  if (q.id === 'contato')
    return `<label class="ct-field">${ic('phone')}<input name="phone" type="tel" inputmode="tel" maxlength="20" placeholder="WhatsApp ou telefone" value="${esc(c.phone || '')}" autocomplete="tel"></label>
          <label class="ct-field">${ic('mail')}<input name="email" type="email" maxlength="80" placeholder="E-mail" value="${esc(c.email || '')}" autocomplete="email"></label>
          <label class="ct-field">${ic('link')}<input name="link" maxlength="80" placeholder="GitHub, LinkedIn ou portfólio" value="${esc(c.link || '')}" autocomplete="url"></label>`;
  if (q.id === 'bio')
    return `<label class="ct-field area"><textarea name="bio" maxlength="140" rows="2" aria-label="${esc(q.rotulo)}">${esc(c.bio || '')}</textarea><em class="ct-count">${(c.bio || '').length}/140</em></label>`;
  if (CARD_PROPRIAS.includes(q.id)) return cardChips(q.id, q.opcoes, c[q.id]);
  const nome = `r-${q.id}`;
  const v = c.respostas?.[q.id];
  const texto = v === undefined || v === null ? '' : String(v);
  if (q.tipo === 'varias') return cardChips(nome, q.opcoes, v);
  if (q.tipo === 'escolha')
    return cardUma(
      nome,
      q.opcoes.map((o) => [o, o]),
      v,
    );
  if (q.tipo === 'sim_nao')
    return cardUma(
      nome,
      [
        ['s', 'Sim'],
        ['n', 'Não'],
      ],
      v === true ? 's' : v === false ? 'n' : '',
    );
  if (q.tipo === 'longo')
    return `<label class="ct-field area"><textarea name="${esc(nome)}" maxlength="5000" rows="3" aria-label="${esc(q.rotulo)}">${esc(texto)}</textarea></label>`;
  const tipo = q.tipo === 'telefone' ? 'tel' : q.tipo === 'numero' ? 'number' : 'text';
  return `<label class="ct-field"><input name="${esc(nome)}" type="${tipo}" ${tipo === 'number' ? 'step="any"' : ''} maxlength="${tipo === 'tel' ? 24 : 500}" aria-label="${esc(q.rotulo)}" value="${esc(texto)}"></label>`;
};
Screens.cartao = (pp = {}) => {
  const c = cardGet() || { publish: true, email: D.person.email || '', nadic: '', langs: [], areas: [], open: [] };
  const intro = !!pp.intro;
  const temas = `<div class="ct-temas">${CRACHA_TEMAS.map(([v, t]) => `<label class="ct-tema"><input type="radio" name="tema" value="${v}" ${(c.tema || '') === v ? 'checked' : ''}><span class="bxt-${v || 'etal'}"><i></i>${esc(t)}</span></label>`).join('')}</div>`;
  return {
    html: `${header(intro ? '' : 'Editar perfil')}
      <form class="ct-form pad ct-guiado" id="ct-form" data-form="cartao" novalidate>
        ${intro ? `<div class="ct-hello st" ${st(0)}><small>Leva 1 minuto</small><h2>${esc(PERFIL.titulo)}</h2>${PERFIL.texto ? `<p>${esc(PERFIL.texto)}</p>` : ''}</div>` : ''}
        <div class="ct-preview st" ${st(1)}>${cardPreview(c)}</div>
        <div class="ct-prog st" ${st(1)}>${ctProg(c)}</div>
        ${intro ? '' : `<div class="st" ${st(2)}>${cartaoEu()}</div>`}
        ${CARD_PERGUNTAS.map((q, i) => ctPasso(i + 1, q.id, q.rotulo, q.ajuda, ctCorpo(q, c), c)).join('')}
        ${arteDoCracha ? '' : `<section class="ct-sec ct-extra st"><h3><span class="ct-n">${ic('id')}</span><span class="ct-tt"><b>Fundo do crachá</b><small>Aparece quando você mostra o crachá</small></span></h3>${temas}</section>`}
        <label class="ct-switch st"><span><b>Perfil visível</b><small>Para quem buscar seu nome ou ler seu QR</small></span><input type="checkbox" name="publish" ${c.publish !== false ? 'checked' : ''}><i></i></label>
      </form>
      <div class="cta-bar ct-barra ${intro ? 'intro' : ''}"><button class="btn primary big" type="submit" form="ct-form">${ic('check')}Salvar perfil</button>${intro ? '<button class="ct-depois" type="button" data-act="cartao-pular">Agora não</button>' : ''}</div>`,
    mount: (page) => {
      const f = $('[data-form="cartao"]', page);
      if (!f) return;
      const live = () => {
        const v = cardRead(f);
        $('.ct-preview', page).innerHTML = cardPreview(v);
        const conta = $('.ct-count', page);
        if (conta) conta.textContent = `${v.bio.length}/140`;
        $('.ct-prog', page).innerHTML = ctProg(v);
        page
          .querySelectorAll('.ct-passo')
          .forEach((el) => el.classList.toggle('feito', !!CARD_PARTES.find(([k]) => k === el.dataset.parte)?.[1](v)));
      };
      f.addEventListener('input', live);
      f.addEventListener('change', live);
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const botao = $('.ct-barra .btn.primary', page);
        if (botao?.disabled) return;
        const v = cardRead(f);
        if (v.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) {
          toast('Confira o e-mail.');
          $('[name="email"]', f).focus();
          return;
        }
        const rotulo = botao?.innerHTML;
        if (botao) {
          botao.disabled = true;
          botao.classList.add('loading');
          botao.innerHTML = `<i class="spin"></i>Salvando…`;
        }
        const erro = await cardSave(v);
        if (botao?.isConnected) {
          botao.disabled = false;
          botao.classList.remove('loading');
          botao.innerHTML = rotulo;
        }
        if (erro) {
          /* fica na tela, com o que foi preenchido, para tentar de novo */
          toast(`Perfil não salvo: ${erro} Tente de novo.`);
          return;
        }
        buzz(14);
        const p = cardProgresso(v);
        toast(
          !v.publish ? 'Perfil salvo, mas oculto' : p === 100 ? 'Perfil completo!' : `Perfil salvo (${p}% completo)`,
        );
        navBack();
      });
    },
  };
};

Screens.peer = ({ id }) => {
  const p = D.peers.find((x) => x.id === id);
  return {
    html: `${header('Contato')}<div class="pad social-card">${p ? cardPreview(p.card || {}, p, { own: false }) : communityEmpty('Perfil indisponível.')}</div>`,
  };
};
Screens.network = () => ({
  html: `${header('Contatos')}<div class="pad stack">
      ${
        S.contacts.length
          ? `<ul class="splist">${S.contacts.map((c, i) => `<li class="st" ${st(i)} ${c.card ? `data-go="peer" data-id="${esc(c.id)}"` : ''}>${c.photo ? `<span class="ava lg has-photo"><img src="${esc(assetUrl(c.photo))}" alt=""></span>` : `<span class="ava lg">${c.initials}</span>`}<span><b>${c.name}</b><small>${c.course}${c.nadic ? ' · NADIC' : ''}</small><em>${[c.interest, ...(c.langs || [])].join(' · ')}</em></span></li>`).join('')}</ul>`
          : `<div class="empty st" ${st(0)}>${illo('people')}<h3>Nenhum contato ainda</h3><p>Leia o QR do crachá de um colega para trocar contatos.</p></div>`
      }
      <div class="net-actions st" ${st(1)}><button class="btn primary" data-act="scan" data-mode="ler">${ic('qr')}Ler QR de um colega</button><button class="btn soft" data-act="scan" data-mode="meu">Mostrar meu crachá</button><button class="btn soft" data-go="pessoas">${ic('search')}Encontrar pelo nome</button></div>
    </div>`,
});

Screens.credential = () => {
  const ok = !!S.credAt;
  return {
    html: `${header('Credencial')}
      <div class="pad stack cred">
        <section class="cred-cracha st ${ok ? '' : 'pending'}" ${st(0)}>${crachaGrande(D.person, cardGet() || {}, { qrHtml: `${qrPerfil()}${ok ? '' : `<span class="qr-lock">${ic('lock')}</span>`}`, legenda: ok ? `${ic('check')}Credenciado às ${esc(S.credAt)} · ${esc(D.person.id)}` : `Credenciamento pendente · ${esc(D.person.id)}` })}</section>
        ${
          ok
            ? `<p class="note st" ${st(1)}>Mostre este código quando a organização pedir.</p>`
            : `<button class="btn primary big st" ${st(1)} data-act="scan">${ic('qr')}Ler QR da recepção</button>`
        }
        ${minhasLeituras()}
      </div>`,
  };
};

Screens.notices = () => ({
  html: `${header('Avisos')}
      <div class="pad stack">${D.notices.length ? '' : `<div class="empty st" ${st(0)}>${illo('mark')}<h3>Nenhum aviso ainda</h3><p>Quando a organização mandar um recado, ele aparece aqui e no sino.</p></div>`}<ul class="notes">${D.notices.map((n, i) => `<li class="st ${n.fresh ? 'fresh' : ''}" ${st(i)}><time>${n.time}</time><h4>${esc(n.title)}${n.org ? '<em class="org-tag">Organização</em>' : ''}</h4><p>${esc(n.text)}</p></li>`).join('')}</ul></div>`,
});

Screens.materials = () => {
  const ids = Object.keys(S.present).filter(byId);
  return {
    html: `${header('Materiais')}
      <div class="pad stack">${
        ids.length
          ? ids
              .map((id, k) => {
                const s = byId(id);
                return `<section class="st" ${st(k)}><h2 class="h">${s.short}</h2></section><ul class="mats">${(s.materials || []).map(materialRow).join('')}</ul>`;
              })
              .join('')
          : `<div class="empty st" ${st(0)}>${illo('file')}<h3>Nenhum material ainda</h3><p>Os arquivos de cada aula aparecem aqui depois que você registrar presença na sala.</p><button class="btn soft" data-act="scan">${ic('qr')}Ler QR da sala</button></div>`
      }</div>`,
  };
};

/* ===== app/17-campeonatos.js ===== */
/* app/17-campeonatos.js · campeonatos: chave, elenco, regras e inscrição.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---- campeonatos ---- */
/* Banner: se existir assets/banner-mk.jpg ou banner-fifa.jpg, a imagem cobre a arte original. */
function gameArt(t) {
  return `${gameBase(t)}<img class="art art-photo" src="${assetUrl(t.banner || `assets/banner-${t.theme}.jpg`)}" alt="" onerror="this.remove()"><span class="art art-scrim"></span>`;
}
function gameBase(t) {
  return t.theme === 'mk'
    ? `<svg class="art" viewBox="0 0 300 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><radialGradient id="mkg" cx=".75" cy=".2" r=".9"><stop offset="0" stop-color="#8f2412"/><stop offset=".42" stop-color="#3f0b0c"/><stop offset="1" stop-color="#0c0406"/></radialGradient></defs><rect width="300" height="160" fill="url(#mkg)"/><g fill="none" stroke="#ffb199" stroke-opacity=".28"><path d="M-10 150 210 -10M30 170 250 10M70 190 290 30"/></g></svg>`
    : `<svg class="art" viewBox="0 0 300 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="ffg" x1="0" x2="1"><stop offset="0" stop-color="#1f7a35"/><stop offset="1" stop-color="#2f9b45"/></linearGradient></defs><rect width="300" height="160" fill="url(#ffg)"/><g fill="#ffffff" opacity=".06">${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${i * 50}" width="25" height="160"/>`).join('')}</g><g fill="none" stroke="#e9ffe9" stroke-opacity=".55" stroke-width="2"><rect x="12" y="12" width="276" height="136" rx="2"/><path d="M150 12v136"/><circle cx="150" cy="80" r="26"/><rect x="12" y="46" width="34" height="68"/><rect x="254" y="46" width="34" height="68"/></g><circle cx="150" cy="80" r="3" fill="#e9ffe9"/></svg>`;
}

const titleOf = (t, cls = '') =>
  t.logo
    ? `<img class="p-logo ${cls}" src="${esc(assetUrl(t.logo))}" alt="${t.name}">`
    : t.hideName
      ? `<span class="sr">${t.name}</span>`
      : `<span class="p-name">${t.name}</span>`;

/* Estado dos campeonatos: vem do painel (etal-org.torneios). Ver window.TOUR em data.js. */
const tourSt = (t) => window.TOUR.state(t, orgRead());
const tourMine = (st) => st.players.findIndex((p) => p && p[4] === D.person.id);
const tourChip = (st) => {
  const [k, l] = window.TOUR.status(st);
  return `<span class="t-chip ${k}">${k === 'live' ? '<i></i>' : ''}${l}</span>`;
};
const tourSession = (t) => D.sessions.find((x) => x.tournament === t.id);
const facesOf = (st) => {
  const ps = st.players.filter(Boolean);
  return `<span class="faces">${ps
    .slice(0, 4)
    .map((p) => `<i>${esc(p[2])}</i>`)
    .join('')}${ps.length > 4 ? `<i>+${ps.length - 4}</i>` : ''}</span>`;
};

/* Sem chaves publicadas (com servidor, a programação do ano ainda sem os jogos): mostra as competições da agenda. */
const competicoes = () => D.sessions.filter((x) => tipoDe(x).g === 'camp' && !x.tournament);
const gamesLead = () => {
  const t = D.tournaments[0];
  if (t) return `${dayOf(t.day)?.long || ''}, na ${esc(t.room)}. Entre na chave ou venha torcer.`;
  if (jogosAno())
    return `${jogosAno().jogos.length} jogos em dois dias: primeiras partidas na quinta às 7h30 e decisões na sexta a partir das 7h30.`;
  return 'As chaves e as regras aparecem aqui quando a organização publicar. Por enquanto, os horários:';
};
const listaCompeticoes = (n, so = () => true) =>
  `<ul class="splist st" ${st(n)}>${competicoes()
    .filter(so)
    .map(
      (x) =>
        `<li ${goOf(x)}><span class="date"><small>${dayOf(x.day)?.week || ''}</small><b>${x.day}</b></span><span><b>${esc(x.short)}</b><small>${esc(x.type)}</small><em>${x.time} às ${x.end} · ${esc(x.room || '')}</em></span>${ic('chev', 'i chev')}</li>`,
    )
    .join('')}</ul>`;

/* ---- jogos do ano (window.JOGOS, em data.js): antes das chaves, a inscrição, os jogos e as regras de cada um ---- */
const jogosAno = () => (!D.tournaments.length && window.JOGOS?.jogos?.length ? window.JOGOS : null);
const ehJogo = (x) => x.type === 'Campeonato';
const diaMesBr = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
/* fase da inscrição pelo relógio do aparelho, no fuso do campus: antes, aberta (e se é o último dia) ou encerrada */
function prazoJogos(j) {
  const agora = Date.now();
  const abre = Date.parse(`${j.abre}T00:00:00-03:00`);
  const fecha = Date.parse(`${j.fecha}T23:59:59-03:00`);
  if (agora < abre) return { k: 'antes', t: `Inscrições de ${diaMesBr(j.abre)} a ${diaMesBr(j.fecha)}` };
  if (agora > fecha) return { k: 'fim', t: 'Inscrições encerradas' };
  const ultimo = fecha - agora < 864e5;
  return { k: 'aberta', t: ultimo ? 'Último dia de inscrição' : `Inscrições abertas até ${diaMesBr(j.fecha)}`, ultimo };
}
const botaoFormulario = (j, cls = 'primary big') =>
  `<a class="btn ${cls}" href="${esc(j.formulario)}" target="_blank" rel="noopener">${ic('open')}Inscrever-se nos jogos</a>`;
const cartaoJogo = (g, i) =>
  `<button class="jg-card st ${g.esgotado ? 'esgotado' : ''}" ${st(5 + i)} data-go="jogoRegras" data-id="${g.id}">
      <span class="jg-arte"><img src="${assetUrl(g.arte)}" style="object-position:${g.foco || '50% 50%'}" alt="" loading="lazy" onerror="this.remove()">${g.esgotado ? '<em>Esgotado</em>' : ''}</span>
      <span class="jg-tx"><b>${esc(g.nome)}</b><small>${g.esgotado ? 'Vagas preenchidas' : `${g.vagas} vagas`} · ${esc(g.modo)}</small></span>
    </button>`;
function telaJogosAno(j) {
  const p = prazoJogos(j);
  const total = j.jogos.reduce((n, g) => n + g.vagas, 0);
  const esgotados = j.jogos.filter((g) => g.esgotado);
  const [a, b, c] = j.jogos.filter((g) => !g.esgotado);
  return `<section class="jg-topo st ${p.k}" ${st(1)}>
        <span class="jg-prazo">${p.k === 'aberta' ? '<i></i>' : ''}${p.t}</span>
        <h2>Competição de jogos</h2>
        <p>${j.jogos.length} jogos, ${total} vagas. Nos labs 109 e 113, as partidas começam na quinta, 3 de dezembro, às 7h30. FIFA e Clash Royale voltam às 13h. Na sexta, as decisões começam às 7h30.</p>
        ${esgotados.length ? `<p class="jg-aviso">${ic('info')}<span><b>${esgotados.map((g) => esc(g.nome)).join(', ')}:</b> todas as vagas já foram preenchidas.</span></p>` : ''}
        <div class="jg-acoes">${p.k === 'aberta' ? botaoFormulario(j, 'primary') : ''}<a class="btn soft" href="${esc(j.regulamentos)}" target="_blank" rel="noopener">${ic('file')}Regulamentos</a></div>
      </section>
      <section class="jg-sec st" ${st(2)}><h2 class="h">Como funciona a inscrição</h2><ol class="jg-passos">${j.inscricao
        .map(([i, t, s]) => `<li>${ic(i)}<span><b>${esc(t)}</b><small>${esc(s)}</small></span></li>`)
        .join('')}</ol></section>
      ${
        a && b && c
          ? `<section class="jg-prio st" ${st(3)}><h2 class="h">Se os horários baterem</h2>
        <p>Quando duas opções caem no mesmo horário, fica a de maior prioridade. Exemplo:</p>
        <ol><li class="ok"><i>1ª</i><b>${esc(a.nome)}</b><small>${ic('check')}Vale</small></li><li class="fora"><i>2ª</i><b>${esc(b.nome)}</b><small>${ic('x')}Mesmo horário da 1ª: sai</small></li><li class="ok"><i>3ª</i><b>${esc(c.nome)}</b><small>${ic('check')}Outro horário: vale</small></li></ol>
        <p class="jg-nota">E nunca mais de ${j.maximo} jogos diferentes por pessoa.</p></section>`
          : ''
      }
      <section class="jg-sec st" ${st(4)}><h2 class="h">Os jogos</h2><p class="jg-sub">Toque num jogo para ver ${j.chaves ? 'o chaveamento, os horários' : 'como funciona'} e as regras.</p></section>
      <div class="jg-grade">${j.jogos.map(cartaoJogo).join('')}</div>
      ${competicoes().some(ehJogo) ? `<section class="st" ${st(12)}><h2 class="h">Na programação</h2></section>${listaCompeticoes(13, ehJogo)}` : ''}`;
}
/* Chaveamento do jogo (window.JOGOS.chaves, em data.js): blocos por dia e turno, com duelos ou grupos. */
const vaga = (n) => (/^(venc|perd)\./.test(n) ? `<i>${esc(n)}</i>` : esc(n));
const chaveJogo = (blocos) =>
  blocos
    .map(
      (b) =>
        `<h3 class="jg-ch-t">${esc(b.titulo)} <small>${dayOf(b.dia)?.week || 'dia'} ${b.dia}, ${esc(b.turno)}</small></h3>${b.nota ? `<p class="jg-sub">${esc(b.nota)}</p>` : ''}<ul class="jg-ch">${b.partidas
          .map(
            ([p, h, a, c]) =>
              `<li><span><b>${esc(p)}</b><small>${esc(h)}</small></span><span>${Array.isArray(a) ? a.map(vaga).join('<br>') : `${vaga(a)}<em>×</em>${vaga(c)}`}</span></li>`,
          )
          .join('')}</ul>`,
    )
    .join('');
/* Um jogo: arte, números, como as fases levam até a final, o que pode desclassificar e as regras da partida. */
Screens.jogoRegras = ({ id }) => {
  const j = window.JOGOS;
  const g = j.jogos.find((x) => x.id === id);
  const p = prazoJogos(j);
  const quando = (f, i) => {
    const d = f.dia && dayOf(f.dia);
    return d
      ? `<span class="jg-dia"><small>${d.week}</small><b>${f.dia}</b></span>`
      : `<span class="jg-dia n"><b>${i + 1}</b></span>`;
  };
  const cta = g.esgotado
    ? `<a class="btn soft big" href="${esc(j.regulamentos)}" target="_blank" rel="noopener">${ic('file')}Regulamento completo</a>`
    : p.k === 'aberta'
      ? botaoFormulario(j)
      : `<button class="btn soft big" disabled>${p.t}</button>`;
  return {
    html: `${header('')}
      <div class="pad stack jg-det">
        <div class="jg-hero st" ${st(0)}><img src="${assetUrl(g.arte)}" style="object-position:${g.foco || '50% 50%'}" alt="${esc(g.nome)}" onerror="this.remove()"></div>
        <h1 class="title-lg st" ${st(1)}>${esc(g.nome)}</h1>
        <div class="jg-fatos st" ${st(2)}>
          <div class="${g.esgotado ? 'cheio' : ''}"><small>Vagas</small><b>${g.esgotado ? 'Esgotado' : g.vagas}</b><span>${g.esgotado ? `${g.vagas} preenchidas` : 'por ordem de inscrição'}</span></div>
          <div><small>Disputa</small><b>${esc(g.modo)}</b><span>${esc(g.formato)}</span></div>
          <div><small>Quando</small><b>${esc(g.dias)}</b><span>${g.fases.some((f) => f.dia) ? 'dia de cada fase abaixo' : 'dia e hora no sorteio'}</span></div>
        </div>
        ${g.esgotado ? `<p class="jg-aviso st" ${st(3)}>${ic('info')}<span><b>Todas as vagas do ${esc(g.nome)} já foram preenchidas.</b> Se alguém desistir, a vaga vai para o próximo da lista de espera do formulário.</span></p>` : p.k === 'aberta' ? `<p class="jg-prazo-linha st ${p.ultimo ? 'ultimo' : ''}" ${st(3)}>${ic('alarm')}${p.t}</p>` : ''}
        <section class="st" ${st(4)}><h2 class="h">Como funciona</h2><ol class="jg-fases">${g.fases
          .map((f, i) => `<li>${quando(f, i)}<span><b>${esc(f.nome)}</b><small>${esc(f.txt)}</small></span></li>`)
          .join(
            '',
          )}<li class="fim">${ic('trophy')}<span><b>Campeão</b><small>Premiação na sexta, no encerramento.</small></span></li></ol></section>
        ${j.chaves?.[g.id] ? `<section class="st" ${st(5)}><h2 class="h">Chaveamento</h2><div class="chave-resultados">${chaveJogo(j.chaves[g.id])}</div></section>` : ''}
        <section class="jg-olho st" ${st(5)}><h2 class="h">${ic('flag')}Fique de olho</h2><ul>${g.destaques.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>
        <section class="st" ${st(6)}><h2 class="h">Regras da partida</h2><ul class="jg-regras">${[
          ...g.regras,
          'Pontualidade, respeito e nada de comportamento antiesportivo (insultos, trapaça, provocação).',
          'O que o regulamento não prevê, a organização decide.',
        ]
          .map((x) => `<li>${ic('check')}<span>${esc(x)}</span></li>`)
          .join('')}</ul></section>
        <section class="levar st" ${st(7)}>${ic('file')}<span><b>No formulário</b><small>${esc(g.informar)}</small></span></section>
        <a class="jg-reg st" ${st(8)} href="${esc(j.regulamentos)}" target="_blank" rel="noopener">${ic('file')}<span><b>Regulamento completo</b><small>Os documentos da organização, no Google Drive</small></span>${ic('open')}</a>
      </div>
      <div class="cta-bar">${cta}</div>`,
    mount: (page) => {
      const alvo = $('.chave-resultados', page);
      if (alvo && API) window.abrirChave(alvo, id, Boolean(D.person.org), esc);
    },
  };
};

Screens.games = () => ({
  html: `${header('Campeonatos')}
      <div class="pad stack">
        <p class="games-lead st" ${st(0)}>${gamesLead()}</p>
        ${D.tournaments.length ? '' : jogosAno() ? telaJogosAno(jogosAno()) : listaCompeticoes(1)}
        ${D.tournaments
          .map((t, i) => {
            const stt = tourSt(t);
            const me = tourMine(stt) >= 0;
            return `
        <button class="poster ${t.theme} st" ${st(i + 1)} data-go="tournament" data-id="${t.id}">
          ${gameArt(t)}
          <span class="poster-tx">${titleOf(t)}<span class="p-tag">${t.tagline}</span></span>
          <span class="poster-chip">${me ? `<span class="t-chip me">${ic('check')}Você está na chave</span>` : tourChip(stt)}</span>
          <span class="poster-foot"><span>${dayOf(t.day).week} ${t.day} · ${t.time}</span>${facesOf(stt)}</span>
        </button>`;
          })
          .join('')}
      </div>`,
});

/* Cor de cada jogador (as mesmas em toda a tela): o jogador deixa de ser só iniciais laranja iguais às dos outros. */
const COR_JOG = ['#e8542b', '#3b82f6', '#16a34a', '#a855f7', '#f59e0b', '#ec4899', '#14b8a6', '#64748b'];
const corJog = (stt, p) => COR_JOG[Math.max(0, stt.players.indexOf(p)) % COR_JOG.length];
const avJog = (stt, p, cls = '') =>
  p
    ? `<span class="jg-av ${cls}" style="--c:${corJog(stt, p)}">${esc(p[2])}</span>`
    : `<span class="jg-av vazio ${cls}"></span>`;
/* Situação de cada jogador na chave: campeão, eliminado (em que fase), na disputa (e contra quem joga a seguir). */
function situacao(stt, R, p) {
  if (R.champ === p) return { k: 'champ', t: 'Campeão' };
  const fases = [
    ['nas quartas', R.q],
    ['na semifinal', R.s],
    ['na final', [R.f]],
  ];
  for (const [nome, ms] of fases)
    for (const m of ms) {
      if (m.a !== p && m.b !== p) continue;
      if (m.w !== null && m.win !== p) return { k: 'fora', t: `Eliminado ${nome}` };
      if (m.w === null) {
        const adv = m.a === p ? m.b : m.a;
        return { k: 'vivo', t: adv ? `Joga contra ${adv[0]}` : 'Aguardando adversário' };
      }
    }
  return { k: 'vivo', t: 'Na disputa' };
}
/* Chave em rodadas (padrão dos apps de torneio no celular): escolhe a fase e vê cada partida como um duelo. */
function bracket(t, stt) {
  const R = window.TOUR.rounds(stt);
  const mine = D.person.id;
  const fases = [
    ['q', 'Quartas', R.q],
    ['s', 'Semifinal', R.s],
    ['f', 'Final', [R.f]],
  ];
  const atual = fases.find(([, , ms]) => ms.some((m) => m.w === null && m.a && m.b))?.[0] || (R.champ ? 'f' : 'q');
  const fase = S.tourRound && fases.some((f) => f[0] === S.tourRound) ? S.tourRound : atual;
  const lado = (p, m, i) => {
    const res = m.w === null ? '' : m.w === i ? 'ganhou' : 'perdeu';
    return p
      ? `<div class="du-lado ${res} ${p[4] === mine ? 'eu' : ''}">${avJog(stt, p)}<b>${esc(p[0])}</b><small>${esc(p[3] || p[1])}</small>${m.w === i ? `<em>${ic('check')}Venceu</em>` : ''}</div>`
      : `<div class="du-lado vazio">${avJog(stt, null)}<b>${m.k[0] === 'q' ? 'Vaga aberta' : 'A definir'}</b><small>${m.k[0] === 'q' ? 'inscreva-se' : 'vencedor da anterior'}</small></div>`;
  };
  const hora = (m, i) => (m.k[0] === 'q' ? t.times[i] : '');
  const duelo = (m, i) => {
    const minha = [m.a, m.b].some((p) => p && p[4] === mine);
    return `<article class="duelo st ${minha ? 'minha' : ''} ${m.k === 'f' ? 'final' : ''}" ${st(3 + i)}>${minha ? '<span class="du-fita">Sua partida</span>' : ''}${lado(m.a, m, 0)}<div class="du-meio">${m.k === 'f' ? ic('trophy') : ''}<b>VS</b>${hora(m, i) ? `<time>${hora(m, i)}</time>` : ''}</div>${lado(m.b, m, 1)}</article>`;
  };
  const ms = fases.find((f) => f[0] === fase)[2];
  return `${R.champ ? `<div class="campeao st" ${st(2)}>${avJog(stt, R.champ, 'grande')}<span><small>${ic('trophy')}Campeão</small><b>${esc(R.champ[0])}</b><em>${esc(R.champ[1])}</em></span></div>` : ''}
      <div class="fases st" ${st(2)}>${fases
        .map(([k, nome, l]) => {
          const feitas = l.filter((m) => m.w !== null).length;
          return `<button class="${k === fase ? 'on' : ''}" data-act="tourround" data-k="${k}"><b>${nome}</b><small>${feitas}/${l.length}</small></button>`;
        })
        .join('')}</div>
      <div class="duelos">${ms.map(duelo).join('')}</div>`;
}
/* Jogadores: cor própria, escolha, situação na chave e o próximo adversário. */
function jogadores(t, stt, canJoin) {
  const R = window.TOUR.rounds(stt);
  return `<ul class="elenco">${stt.players
    .map((p, i) =>
      p
        ? (() => {
            const sit = situacao(stt, R, p);
            return `<li class="st ${p[4] === D.person.id ? 'eu' : ''} ${sit.k}" ${st(3 + i)} style="--c:${corJog(stt, p)}"><span class="el-num">${String(i + 1).padStart(2, '0')}</span>${avJog(stt, p, 'grande')}<span class="el-tx"><b>${esc(p[0])}${p[4] === D.person.id ? ' <u>você</u>' : ''}</b><small>${esc(p[1])}</small></span><span class="el-dir">${p[3] ? `<em>${esc(p[3])}</em>` : ''}<small class="el-sit">${sit.t}</small></span></li>`;
          })()
        : `<li class="st vazio" ${st(3 + i)}>${canJoin ? `<button data-act="tourform" data-v="1"><span class="el-num">${String(i + 1).padStart(2, '0')}</span>${avJog(stt, null, 'grande')}<span class="el-tx"><b>Vaga aberta</b><small>Toque para entrar na chave</small></span>${ic('plus')}</button>` : `<span class="el-num">${String(i + 1).padStart(2, '0')}</span>${avJog(stt, null, 'grande')}<span class="el-tx"><b>Vaga</b><small>sem inscrito</small></span>`}</li>`,
    )
    .join('')}</ul>`;
}
/* Regras: como funciona em passos, regras em tópicos, horários e prêmio. A organização pode editar o texto pelo painel. */
function regras(t, stt) {
  const texto = stt.rules || t.rules;
  const itens = texto
    .split(/(?<=\.)\s+/)
    .map((x) => x.trim())
    .filter(Boolean);
  const passos = [
    ['trophy', 'Inscreva-se', 'pelo app, até a chave fechar'],
    ['qr', 'Faça o check-in', `no QR da ${t.place.split(' · ')[0]}`],
    ['swords', 'Jogue sua partida', t.format.split(' · ').slice(1).join(' · ') || t.format],
    ['award', 'Quem vence avança', 'até a final'],
  ];
  return `<section class="st" ${st(3)}><h3 class="tr-h">Como funciona</h3><ol class="tr-passos">${passos.map(([i, b, sm]) => `<li>${ic(i)}<span><b>${b}</b><small>${esc(sm)}</small></span></li>`).join('')}</ol></section>
      <section class="st" ${st(4)}><h3 class="tr-h">Regras</h3><ul class="tr-regras">${itens.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>
      <section class="st" ${st(5)}><h3 class="tr-h">Horários das quartas</h3><div class="tr-horas">${t.times.map((h, i) => `<span><b>${h}</b><small>partida ${i + 1}</small></span>`).join('')}</div></section>
      <div class="tr-premio st" ${st(6)}>${ic('trophy')}<span><small>Prêmio</small><b>${esc(t.prize)}</b></span></div>`;
}

/* Inscrição: apelido, escolha (personagem ou time) e como a pessoa quer jogar. */
const TOUR_LEVELS = ['Só pela diversão', 'Jogo às vezes', 'Vim para ganhar'];
function tourForm(t, stt) {
  const f = S.tourForm || {};
  const nick = f.nick ?? D.person.first ?? '';
  return `<form class="t-form st" ${st(2)} data-form="tourjoin" data-id="${t.id}">
      <h3>Entrar na chave</h3>
      <label class="t-field"><span>Seu apelido na chave</span><input name="nick" maxlength="14" required autocomplete="off" value="${esc(nick)}" placeholder="Como vão te chamar"></label>
      <div class="t-field"><span>${t.pickLabel}</span><div class="t-chips">${t.picks.map((x) => `<button type="button" class="${(f.pick || t.picks[t.picks.length - 1]) === x ? 'on' : ''}" data-act="tourpick" data-k="pick" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>
      <div class="t-field"><span>Como você joga</span><div class="t-chips">${TOUR_LEVELS.map((x, i) => `<button type="button" class="${(f.level ?? 1) === i ? 'on' : ''}" data-act="tourpick" data-k="level" data-v="${i}">${x}</button>`).join('')}</div></div>
      <p class="t-note">${stt.free} ${stt.free === 1 ? 'vaga' : 'vagas'}. A ordem dos confrontos é definida pela organização.</p>
      <div class="t-row"><button type="button" class="btn t-ghost" data-act="tourform" data-v="0">Cancelar</button><button type="submit" class="btn t-cta">Confirmar inscrição</button></div>
    </form>`;
}

Screens.tournament = ({ id }) => {
  const t = D.tournaments.find((x) => x.id === id);
  const stt = tourSt(t);
  const R = window.TOUR.rounds(stt);
  const mi = tourMine(stt);
  const me = mi >= 0 ? stt.players[mi] : null;
  const ses = tourSession(t);
  const watching = ses && S.saved.has(ses.id);
  const tab = S.tourTab;
  const tabs = [
    ['chave', 'Chave'],
    ['jogadores', `Jogadores · ${8 - stt.free}`],
    ['regras', 'Regras'],
  ];
  const canJoin = stt.open && stt.free > 0 && !R.played && !me;
  const lvl = (p) => (p[5] !== undefined ? TOUR_LEVELS[p[5]] : '');
  const body = `<div class="tr-pad">${tab === 'chave' ? bracket(t, stt) : tab === 'jogadores' ? jogadores(t, stt, canJoin) : regras(t, stt)}</div>`;
  const cta =
    S.tourForm && canJoin
      ? tourForm(t, stt)
      : `<div class="t-actions st" ${st(1)}>
          ${
            me
              ? `<div class="t-in">${ic('check', 'i t-in-ok')}<span><b>Você está na chave como ${esc(me[0])}</b><small>${[me[3], lvl(me)].filter(Boolean).map(esc).join(' · ') || 'Inscrição confirmada'}</small></span>${R.played ? '' : `<button data-act="tourleave" data-id="${t.id}">Sair</button>`}</div>`
              : canJoin
                ? `<button class="btn t-cta" data-act="tourform" data-v="1">${ic('trophy')}Quero jogar</button>`
                : ''
          }
          <div class="t-row">
            ${
              ses
                ? `<button class="btn t-ghost ${watching ? 'on' : ''}" data-act="tourwatch" data-id="${ses.id}" aria-pressed="${!!watching}">${ic(watching ? 'check' : 'cal')}${watching ? 'Na sua agenda' : 'Vou assistir'}</button>
            ${semMapa(ses) ? '' : `<button class="btn t-ghost" data-act="openmap" data-floor="${ses.floor}" data-zone="${ses.zone}">${ic('pin')}Como chegar</button>`}`
                : ''
            }
          </div>
        </div>`;
  const facts = `<dl class="t-facts st" ${st(1)}><div><dt>Quando</dt><dd>${dayOf(t.day).week} ${t.day}<small>${t.time}</small></dd></div><div><dt>Onde</dt><dd>${t.place.split(' · ')[0]}<small>${t.place.split(' · ')[1] || ''}</small></dd></div><div><dt>Chave</dt><dd>${8 - stt.free}/8<small>${stt.free ? `${stt.free} ${stt.free === 1 ? 'vaga' : 'vagas'}` : 'completa'}</small></dd></div></dl>`;
  return {
    dark: true,
    html: `<div class="tour ${t.theme}">
        <div class="tour-hero">${gameArt(t)}
          <header class="bar on-dark"><button class="iconbtn" data-act="back" aria-label="Voltar">${ic('back')}</button><span></span><span class="iconbtn ghost"></span></header>
          <div class="tour-title st" ${st(0)}>${tourChip(stt)}${titleOf(t)}<span class="tour-meta">${t.tagline} ${t.format}.</span></div>
        </div>
        ${facts}
        ${cta}
        <div class="tour-tabs st" style="--i:1;--k:${tabs.findIndex((x) => x[0] === tab)}"><i class="seg-ind"></i>${tabs.map(([k, l]) => `<button class="${k === tab ? 'on' : ''}" data-act="tourtab" data-k="${k}">${l}</button>`).join('')}</div>
        <div class="tour-body">${body}</div>
      </div>`,
  };
};

/* ===== app/17-inscricao-competicoes.js ===== */
/* app/17-inscricao-competicoes.js · inscrição nas competições feita no app (CTF e competição de programação).
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). A atividade diz o que perguntar em `inscricao` (campos, cursos, turnos, grupo e
   regulamento); nome e matrícula vêm do login. Com servidor, a inscrição vai para /api/eu/inscricoes, que devolve
   também os links que só quem se inscreveu vê (HackerRank); sem servidor, fica neste aparelho. S.compInsc guarda as
   inscrições por grupo: atividades do mesmo grupo (os dois turnos da competição de programação) aceitam uma só. */
const INSC_LOCAL = 'etal-inscricoes';
S.compInsc = {};
/* Modo "Direto no app": quem entrou já deu os dados na inscrição do evento; aqui só as atividades com vaga limitada,
   com um toque e até o prazo. Vem de /api/pagina. */
let inscEvento = null;
const inscDireta = () => inscEvento?.inscricao.modo === 'agenda';
/* sem nada para responder, o toque já inscreve */
const inscUmToque = (x) => {
  const c = inscApp(x);
  return inscDireta() && !(c.campos || c.regulamento || c.perguntas?.length);
};
const inscDia = (iso) =>
  `${+iso.slice(8, 10)} ${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][+iso.slice(5, 7) - 1]}`;
/* "20 fev", enquanto o prazo do evento corre */
const inscAte = () =>
  inscDireta() && inscEvento.inscricao.situacao === 'aberta' && inscEvento.inscricao.fecha
    ? inscDia(inscEvento.inscricao.fecha)
    : '';
const inscPede = (x) => !!inscApp(x) && inscApp(x).aberta !== false;
const inscApp = (x) => (x && x.inscricao && typeof x.inscricao === 'object' ? x.inscricao : null);
const inscGrupo = (x) => inscApp(x)?.grupo || x.id;
const inscIrmas = (x) =>
  D.sessions
    .filter((y) => inscApp(y) && inscGrupo(y) === inscGrupo(x))
    .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
/* a inscrição da pessoa no grupo da atividade (em qualquer turno) */
const inscMinha = (x) => (inscApp(x) && S.compInsc[inscGrupo(x)]) || null;
const inscAberta = (x) =>
  !!inscApp(x) &&
  inscApp(x).aberta !== false &&
  !isNow(x) &&
  !acabou(x) &&
  (!inscDireta() || inscEvento.inscricao.situacao === 'aberta');
/* vagas que restam (null quando a competição não tem limite); `ocupadas` vem da programação do servidor */
const inscVagas = (x) => {
  const c = inscApp(x);
  return c && c.vagas > 0 ? Math.max(0, c.vagas - (c.ocupadas || 0)) : null;
};
const inscLotada = (x) => inscVagas(x) === 0 && inscMinha(x)?.activity !== x.id;
const inscVagasTxt = (x) => {
  const n = inscVagas(x);
  return n == null ? '' : n === 0 ? 'Esgotado' : `${n} ${n === 1 ? 'vaga' : 'vagas'}`;
};
const inscPessoas = (d) => 1 + ((d && d.integrantes) || []).length;
const inscHora = (h) => h.replace(/^0/, '').replace(':', 'h');
const inscTurno = (x) => `${dayOf(x.day).week} ${inscHora(x.time)}`;
/* matrícula de quem entrou pelo SUAP (o id da pessoa no app é a matrícula) */
const inscMatricula = () =>
  D.person.matricula || (/^\d{6,}$/.test(String(D.person.id || '')) ? String(D.person.id) : '');
/* curso do SUAP ("Tecnologia em Análise e Desenvolvimento de Sistemas") na lista curta do formulário ("ADS") */
const inscCursoSuap = (opcoes) => {
  const c = (D.person.courseFull || D.person.course || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (!c) return '';
  if (c.includes('analise e desenvolvimento') && opcoes.includes('ADS')) return 'ADS';
  return (
    opcoes.find((o) =>
      c.includes(
        o
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase(),
      ),
    ) || ''
  );
};

async function inscCarregar() {
  if (!API) {
    try {
      S.compInsc = JSON.parse(localStorage.getItem(INSC_LOCAL) || '{}') || {};
    } catch (_) {
      S.compInsc = {};
    }
    return;
  }
  try {
    const [r, ev] = await Promise.all([API.get('/api/eu/inscricoes'), API.get('/api/pagina').catch(() => null)]);
    inscEvento = ev;
    S.compInsc = Object.fromEntries((r.inscricoes || []).map((i) => [i.group, i]));
    if (S.auth && ['activity', 'inscricao', 'agenda', 'home'].includes(top().s)) rerender();
  } catch (_) {
    /* sem rede: fica o que já havia */
  }
}
function inscGuardarLocal() {
  try {
    localStorage.setItem(INSC_LOCAL, JSON.stringify(S.compInsc));
  } catch (_) {
    /* navegador sem espaço: a inscrição vale até fechar o app */
  }
}

/* "Equipe Os Recursivos · 3 pessoas", "ADS · Noturno", "Individual"... */
function inscResumo(i) {
  const d = i.data || {};
  if (d.modalidade === 'equipe')
    return `Equipe ${esc(d.equipe)} · ${1 + (d.integrantes || []).length} pessoas${i.role === 'integrante' ? `, inscrita por ${esc(i.by)}` : ''}`;
  if (d.modalidade === 'individual') return 'Individual';
  return [d.curso, d.turno].filter(Boolean).map(esc).join(' · ') || 'Individual';
}
const inscLinks = (i) =>
  (i.links || [])
    .map(
      (l) =>
        `<a class="btn primary" href="${esc(l.url)}" target="_blank" rel="noopener">${ic('open')}${esc(l.label || 'Abrir')}</a>`,
    )
    .join('');

/* Bloco da inscrição no detalhe da atividade */
function inscBloco(s) {
  const i = inscMinha(s);
  if (i && i.activity !== s.id) {
    const outra = byId(i.activity);
    return `<div class="inscricao st" ${st(3)}>${ic('id')}<span><b>Você se inscreveu ${outra ? `no turno de ${esc(inscTurno(outra))}` : 'em outro turno'}</b><small>Cada pessoa entra em uma inscrição só. Para trocar de turno, abra a inscrição.</small></span></div>`;
  }
  if (i)
    return `<div class="inscricao ok insc-feita st" ${st(3)}>${ic('check')}<span><b>Inscrição feita</b><small>${inscResumo(i)}</small></span></div>${
      i.links?.length || i.after
        ? `<section class="insc-depois st" ${st(3)}>${i.after ? `<p>${esc(i.after)}</p>` : ''}${inscLinks(i)}</section>`
        : ''
    }`;
  if (inscAberta(s) && inscLotada(s))
    return `<div class="inscricao st" ${st(3)}>${ic('id')}<span><b>Vagas esgotadas</b><small>Todas as vagas deste horário foram preenchidas.${inscIrmas(s).some((y) => y.id !== s.id && inscAberta(y) && !inscLotada(y)) ? ' Ainda há vagas no outro turno.' : ''}</small></span></div>`;
  if (inscDireta() && inscAberta(s)) return '';
  if (inscDireta() && !isNow(s) && !acabou(s)) {
    const c = inscEvento.inscricao;
    const antes = c.situacao === 'antes';
    return `<div class="inscricao st" ${st(3)}>${ic('id')}<span><b>${antes ? `Inscrições a partir de ${inscDia(c.abre)}` : 'Inscrições encerradas'}</b>${!antes && c.fecha ? `<small>O prazo foi até ${inscDia(c.fecha)}.</small>` : ''}</span></div>`;
  }
  return `<div class="inscricao st" ${st(3)}>${ic('id')}<span><b>${inscAberta(s) ? `Inscrição pelo app${inscVagas(s) != null ? ` · ${inscVagasTxt(s)}` : ''}` : 'Inscrições encerradas'}</b><small>${inscAberta(s) ? 'Nome e matrícula já vêm do seu login. Responda as perguntas e confirme; dá para mudar até a atividade começar.' : 'A atividade já começou.'}</small></span></div>`;
}

/* Botão de baixo no detalhe: inscrever-se ou ver a inscrição, enquanto as inscrições estão abertas */
const inscPodeSair = (s) =>
  inscDireta() &&
  inscMinha(s)?.activity === s.id &&
  inscMinha(s).role !== 'integrante' &&
  !isNow(s) &&
  !acabou(s) &&
  (!inscAberta(s) || (inscUmToque(s) && inscIrmas(s).length < 2));
const inscBotao = (s) =>
  inscPodeSair(s)
    ? `<button class="btn soft big" data-act="insc-cancelar" data-id="${s.id}">Cancelar inscrição</button>`
    : inscDireta() && inscAberta(s) && !inscMinha(s) && !inscLotada(s)
      ? `<button class="btn primary big" data-act="insc-ja" data-id="${s.id}">${ic('check')}Inscrever-se</button>`
      : inscAberta(s) && !(inscLotada(s) && !inscMinha(s))
        ? `<button class="btn ${inscMinha(s) ? 'soft' : 'primary'} big" data-go="inscricao" data-id="${s.id}">${ic('id')}${!inscMinha(s) ? 'Inscrever-se' : inscMinha(s).role === 'integrante' ? 'Ver inscrição' : 'Ver ou mudar inscrição'}</button>`
        : '';

/* Na agenda: inscrever direto do cartão. Já inscrito aparece no selo. */
const inscNaAgenda = (s) =>
  inscMinha(s) || isNow(s) || acabou(s)
    ? ''
    : !inscAberta(s)
      ? `<span class="insc-ja cheio">${inscEvento.inscricao.situacao === 'antes' ? `Abre ${inscDia(inscEvento.inscricao.abre)}` : 'Encerrada'}</span>`
      : inscLotada(s)
        ? '<span class="insc-ja cheio">Esgotado</span>'
        : `<button class="insc-ja" data-act="insc-ja" data-id="${s.id}" aria-label="Inscrever-se em ${esc(s.title)}">Inscrever</button>`;

/* Pergunta do evento ou da atividade, com o mesmo formato que o servidor confere */
function inscPergunta(p, de) {
  const n = `${de}:${p.id}`;
  const req = p.obrigatoria ? 'required' : '';
  const rot = `${esc(p.rotulo)}${p.obrigatoria ? '' : ' <small>(opcional)</small>'}`;
  const ops = (tipo, lista) =>
    `<fieldset class="insc-opcoes"><legend>${rot}</legend>${lista.map(([v, t]) => `<label><input type="${tipo}" name="${esc(n)}" value="${esc(v)}" ${tipo === 'radio' ? req : ''}><span><b>${esc(t)}</b></span></label>`).join('')}</fieldset>`;
  if (p.tipo === 'escolha' || p.tipo === 'varias')
    return ops(
      p.tipo === 'varias' ? 'checkbox' : 'radio',
      p.opcoes.map((o) => [o, o]),
    );
  if (p.tipo === 'sim_nao')
    return ops('radio', [
      ['sim', 'Sim'],
      ['nao', 'Não'],
    ]);
  if (p.tipo === 'longo')
    return `<label class="field"><span>${rot}</span><textarea name="${esc(n)}" rows="3" maxlength="5000" ${req}></textarea></label>`;
  const tipo = { numero: 'type="number" step="any"', telefone: 'type="tel" inputmode="tel" maxlength="24"' }[p.tipo];
  return `<label class="field"><span>${rot}</span><input name="${esc(n)}" ${tipo || 'maxlength="500"'} ${req}></label>`;
}
function inscRespostas(f, lista, de) {
  const out = {};
  (lista || []).forEach((p) => {
    const els = [...f.elements].filter((el) => el.name === `${de}:${p.id}`);
    const marcados = els.filter((el) => el.checked).map((el) => el.value);
    const v =
      p.tipo === 'varias'
        ? marcados
        : p.tipo === 'escolha'
          ? marcados[0]
          : p.tipo === 'sim_nao'
            ? marcados[0] && marcados[0] === 'sim'
            : els[0]?.value.trim();
    if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) return;
    out[p.id] = p.tipo === 'numero' ? Number(v) : v;
  });
  return out;
}

const inscCampoTxt = (id, rot, attrs = '') =>
  `<label class="field" for="${id}"><span>${rot}</span><input id="${id}" ${attrs}></label>`;

Screens.inscricao = ({ id }) => {
  const s = byId(id);
  const c = inscApp(s);
  if (!s || !c)
    return {
      html: `${header('Inscrição')}<div class="pad"><p class="vazio">Atividade sem inscrição pelo app.</p></div>`,
    };
  const i = inscMinha(s);
  const d = i?.data || {};
  const campos = c.campos || [];
  const irmas = inscIrmas(s).filter(inscAberta);
  const quem = `<p class="insc-quem st" ${st(1)}>${meAv('av')}<span>Você se inscreve como <b>${esc(D.person.name)}</b>${inscMatricula() ? `<small>Matrícula ${esc(inscMatricula())}</small>` : ''}</span></p>`;
  if (i?.role === 'integrante')
    return {
      html: `${header('Inscrição')}<div class="pad stack insc">
        <h1 class="title-lg st" ${st(0)}>${esc(s.title)}</h1>
        <div class="inscricao ok st" ${st(1)}>${ic('check')}<span><b>Você está numa equipe</b><small>${inscResumo(i)}. Para mudar algo, fale com quem fez a inscrição.</small></span></div>
        ${i.links?.length || i.after ? `<section class="insc-depois st" ${st(2)}>${i.after ? `<p>${esc(i.after)}</p>` : ''}${inscLinks(i)}</section>` : ''}
      </div>`,
    };
  const sel = (nome, rot, opcoes, atual) =>
    `<label class="field" for="insc-${nome}"><span>${rot}</span><select id="insc-${nome}" name="${nome}" required><option value="">Escolha</option>${opcoes
      .map((o) => `<option ${o === atual ? 'selected' : ''}>${esc(o)}</option>`)
      .join('')}</select></label>`;
  const equipe = d.modalidade === 'equipe';
  const integ = (n) => {
    const x = (d.integrantes || [])[n - 1] || {};
    return `<div class="insc-integrante"><b>${n + 1}ª pessoa${n === 2 ? ' <small>(se houver)</small>' : ''}</b>${inscCampoTxt(`insc-n${n}`, 'Nome completo', `name="nome${n}" maxlength="200" autocomplete="off" value="${esc(x.nome || '')}" ${n === 1 && equipe ? 'required' : ''}`)}${inscCampoTxt(`insc-m${n}`, 'Matrícula no SUAP (se tiver)', `name="matricula${n}" maxlength="32" inputmode="numeric" autocomplete="off" value="${esc(x.matricula || '')}"`)}</div>`;
  };
  const turnos =
    irmas.length > 1
      ? `<fieldset class="insc-opcoes st" ${st(2)}><legend>Turno</legend>${irmas
          .map(
            (x) =>
              `<label><input type="radio" name="atividade" value="${x.id}" ${(i ? i.activity === x.id : x.id === s.id && !inscLotada(x)) ? 'checked' : ''} ${inscLotada(x) ? 'disabled' : ''}><span><b>${x.time < '12:00' ? 'Matutino' : 'Vespertino'}</b><small>${esc(inscTurno(x))} às ${inscHora(x.end)}${inscVagas(x) != null ? ` · ${inscVagasTxt(x)}` : ''}</small></span></label>`,
          )
          .join('')}</fieldset>`
      : '';
  const form = `<form class="insc-form stack" data-form="inscricao" data-id="${s.id}" novalidate>
      ${turnos}
      ${(c.perguntas || []).map((p) => inscPergunta(p, 'ativ')).join('')}
      ${campos.includes('curso') ? sel('curso', 'Curso', c.cursos || [], d.curso || inscCursoSuap(c.cursos || [])) : ''}
      ${campos.includes('turno') ? sel('turno', 'Turno em que você estuda', c.turnos || [], d.turno) : ''}
      ${
        campos.includes('modalidade')
          ? `<fieldset class="insc-opcoes"><legend>Como vai participar</legend>
          <label><input type="radio" name="modalidade" value="individual" ${d.modalidade === 'individual' ? 'checked' : ''} required><span><b>Sozinho</b><small>Modalidade individual</small></span></label>
          <label><input type="radio" name="modalidade" value="equipe" ${equipe ? 'checked' : ''}><span><b>Em equipe</b><small>Até 3 pessoas, com você</small></span></label>
        </fieldset>
        <div class="insc-equipe stack" ${equipe ? '' : 'hidden'}>
          ${inscCampoTxt('insc-equipe', 'Nome da equipe', `name="equipe" maxlength="60" autocomplete="off" value="${esc(d.equipe || '')}" ${equipe ? 'required' : ''}`)}
          ${integ(1)}${integ(2)}
          <p class="insc-nota">Com a matrícula, a outra pessoa também vê a inscrição no app dela. Cada pessoa entra em uma equipe só.</p>
        </div>`
          : ''
      }
      ${campos.includes('contato') ? inscCampoTxt('insc-contato', 'WhatsApp ou e-mail para contato', `name="contato" maxlength="120" required value="${esc(d.contato || '')}" placeholder="É por aqui que avisamos quem ganhou"`) : ''}
      ${c.regulamento ? `<a class="insc-regulamento" href="${esc(assetUrl(c.regulamento))}" target="_blank" rel="noopener">${ic('open')}<span><b>Regulamento</b><small>Leia antes de confirmar</small></span></a>` : ''}
      ${c.campos || c.regulamento ? `<label class="insc-aceite"><input type="checkbox" name="aceite" ${i ? 'checked' : ''} required><span>Li o regulamento e aceito as regras</span></label>` : ''}
      <button class="btn primary big" type="submit">${ic('check')}${i ? 'Salvar mudanças' : 'Confirmar inscrição'}</button>
      ${i ? `<button class="btn soft insc-cancelar" type="button" data-act="insc-cancelar" data-id="${i.activity}">Cancelar inscrição</button>` : ''}
    </form>`;
  return {
    html: `${header('Inscrição')}<div class="pad stack insc">
      <span class="kind kind-tp tp-${tipoDe(s).k} st" ${st(0)}>${ic(iconeDe(s))}${esc(s.type)}</span>
      <h1 class="title-lg st" ${st(0)}>${esc(s.title)}</h1>
      ${quem}
      ${
        !inscAberta(s)
          ? `<div class="inscricao st" ${st(2)}>${ic('id')}<span><b>Inscrições encerradas</b><small>A atividade já começou.</small></span></div>`
          : !i && irmas.every(inscLotada)
            ? `<div class="inscricao st" ${st(2)}>${ic('id')}<span><b>Vagas esgotadas</b><small>Todas as vagas foram preenchidas.</small></span></div>`
            : form
      }
    </div>`,
  };
};

/* mostra ou esconde os campos da equipe conforme a modalidade */
document.addEventListener('change', (e) => {
  const f = e.target.closest('[data-form="inscricao"]');
  if (!f || e.target.name !== 'modalidade') return;
  const equipe = e.target.value === 'equipe';
  const box = $('.insc-equipe', f);
  box.hidden = !equipe;
  ['equipe', 'nome1'].forEach((n) => {
    const el = f.elements[n];
    if (el) el.required = equipe;
  });
});

/* Guarda a inscrição que voltou do servidor e acerta as vagas na tela */
function inscRegistrar(s, feita) {
  const grupo = inscGrupo(s);
  const antes = S.compInsc[grupo];
  const atividade = feita.activity;
  S.compInsc[grupo] = feita;
  if (antes) inscContar(antes.activity, -inscPessoas(antes.data));
  inscContar(atividade, inscPessoas(feita.data));
  if (antes && antes.activity !== atividade) S.saved.delete(antes.activity);
  S.saved.add(atividade);
}
function inscContar(id, delta) {
  const x = byId(id);
  const c = inscApp(x);
  if (!c) return;
  c.ocupadas = Math.max(0, (c.ocupadas || 0) + delta);
  if (inscDireta()) x.taken = Math.max(0, (x.taken || 0) + delta);
}
const inscAviso = (feita) =>
  feita.conflitos?.some((par) => par.includes(feita.activity))
    ? 'Inscrito. Há outra atividade neste horário'
    : 'Inscrição feita';

ACOES['insc-ja'] = async (el) => {
  const s = byId(el.dataset.id);
  if (!s || el.dataset.busy) return;
  if (!inscUmToque(s)) {
    push('inscricao', { id: s.id });
    return;
  }
  el.dataset.busy = '1';
  el.setAttribute('aria-busy', 'true');
  try {
    const feita = await API.put(`/api/eu/inscricoes/${encodeURIComponent(s.id)}`, {});
    inscRegistrar(s, feita);
    medir('inscricao_feita', { competicao: inscGrupo(s), atividade: s.id, modalidade: 'individual' });
    buzz?.([20, 40, 20]);
    toast(inscAviso(feita));
  } catch (x) {
    toast(x.message || 'Não foi possível fazer a inscrição.');
    inscCarregar();
  }
  rerender();
};

document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (f.dataset?.form !== 'inscricao') return;
  e.preventDefault();
  if (f.dataset.busy) return;
  const s = byId(f.dataset.id);
  const v = (n) => String(f.elements[n]?.value || '').trim();
  /* primeiro campo obrigatório vazio: foco nele e o motivo num aviso */
  const falta = [...f.elements].find(
    (el) =>
      el.required &&
      !el.closest('[hidden]') &&
      (el.type === 'radio'
        ? ![...f.elements[el.name]].some((r) => r.checked)
        : el.type === 'checkbox'
          ? !el.checked
          : !el.value.trim()),
  );
  if (falta) {
    falta.focus();
    toast(
      falta.name === 'aceite'
        ? 'Confirme que leu o regulamento.'
        : falta.name === 'modalidade'
          ? 'Escolha se participa sozinho ou em equipe.'
          : 'Preencha os campos que faltam.',
    );
    return;
  }
  const atividade = v('atividade') || s.id;
  const modalidade = v('modalidade');
  const corpo = {
    curso: v('curso'),
    turno: v('turno'),
    modalidade,
    equipe: modalidade === 'equipe' ? v('equipe') : '',
    integrantes:
      modalidade === 'equipe'
        ? [1, 2].map((n) => ({ nome: v(`nome${n}`), matricula: v(`matricula${n}`) })).filter((x) => x.nome)
        : [],
    contato: v('contato'),
    aceite: !!f.elements.aceite?.checked,
    respostas: inscRespostas(f, inscApp(s).perguntas, 'ativ'),
  };
  const grupo = inscGrupo(s);
  const antes = S.compInsc[grupo];
  let feita;
  f.dataset.busy = '1';
  try {
    if (API) feita = await API.put(`/api/eu/inscricoes/${encodeURIComponent(atividade)}`, corpo);
    else {
      const campos = inscApp(s).campos || [];
      const data = Object.fromEntries(
        Object.entries(corpo).filter(([k, val]) => campos.includes(k) && (Array.isArray(val) ? val.length : val)),
      );
      feita = {
        activity: atividade,
        group: grupo,
        role: 'titular',
        data,
        by: D.person.name,
        at: new Date().toISOString(),
        links: [],
        after: '',
      };
    }
  } catch (x) {
    delete f.dataset.busy;
    toast(x.message || 'Não foi possível fazer a inscrição.');
    return;
  }
  inscRegistrar(s, feita);
  if (!API) inscGuardarLocal();
  medir(antes ? 'inscricao_alterada' : 'inscricao_feita', {
    competicao: grupo,
    atividade,
    modalidade: modalidade || 'individual',
  });
  buzz?.([20, 40, 20]);
  toast(antes ? 'Inscrição atualizada' : inscAviso(feita));
  ACOES.back();
});

ACOES['insc-cancelar'] = async (el) => {
  if (!el.dataset.certeza) {
    el.dataset.certeza = '1';
    el.textContent = 'Toque de novo para cancelar';
    setTimeout(() => {
      if (el.isConnected) {
        delete el.dataset.certeza;
        el.textContent = 'Cancelar inscrição';
      }
    }, 4000);
    return;
  }
  const s = byId(el.dataset.id);
  try {
    if (API) await API.del(`/api/eu/inscricoes/${encodeURIComponent(s.id)}`);
  } catch (x) {
    toast(x.message || 'Não foi possível cancelar.');
    return;
  }
  const antes = S.compInsc[inscGrupo(s)];
  if (antes) inscContar(s.id, -inscPessoas(antes.data));
  delete S.compInsc[inscGrupo(s)];
  S.saved.delete(s.id);
  medir('inscricao_cancelada', { competicao: inscGrupo(s), atividade: s.id });
  if (!API) inscGuardarLocal();
  toast('Inscrição cancelada');
  if (top().s === 'inscricao') ACOES.back();
  else rerender();
};

/* No início, logo abaixo do crachá: as competições com inscrição aberta em que a pessoa ainda não entrou, no mesmo
   formato das outras seções (título, linhas no cartão). O ícone vai no hexágono da marca, na cor da competição. Cada
   linha leva direto ao formulário; a seção some quando a pessoa já se inscreveu em todas ou as inscrições fecham. */
function inscBanner() {
  const grupos = new Map();
  D.sessions.forEach((x) => {
    if (inscAberta(x) && !inscMinha(x) && !grupos.has(inscGrupo(x))) grupos.set(inscGrupo(x), x);
  });
  if (!grupos.size) return '';
  const direta = inscDireta();
  const linhas = [...grupos.values()].slice(0, direta ? 3 : undefined).map((x) => {
    const turnos = inscIrmas(x).filter((y) => inscAberta(y) && !inscLotada(y));
    const alvo = turnos[0] || x;
    const quando = turnos.length
      ? `${dayOf(x.day).week} ${turnos.map((y) => inscHora(y.time)).join(' ou ')}`
      : 'Vagas esgotadas';
    const vagas = turnos.reduce((n, y) => (inscVagas(y) == null ? n : (n ?? 0) + inscVagas(y)), null);
    return `<li><button class="cp-linha cp-${esc(x.icon || 'desafio')}" data-go="${direta ? 'activity' : 'inscricao'}" data-id="${alvo.id}" ${turnos.length ? '' : 'disabled'}>
        <span class="cp-hex" aria-hidden="true">${ic(iconeDe(x))}</span>
        <span class="cp-tx"><b>${esc(x.title.split(' · ')[0])}</b><small>${esc(quando)}${inscApp(x).chamada ? ` · ${esc(inscApp(x).chamada)}` : ''}</small>${vagas != null && turnos.length ? `<em>${vagas} ${vagas === 1 ? 'vaga' : 'vagas'}</em>` : ''}</span>
        <span class="cp-ir">${turnos.length ? 'Inscrever' : ''}</span>
      </button></li>`;
  });
  return `<section class="competicoes st" ${st(1)} aria-labelledby="cp-tit"><div class="sec"><h2 id="cp-tit">${direta ? (inscAte() ? `Inscrições até ${inscAte()}` : 'Inscrições abertas') : 'Competições'}</h2>${direta ? '<button data-act="tab" data-tab="agenda">Ver agenda</button>' : '<span>Inscrição pelo app</span>'}</div><ul class="cp-lista">${linhas.join('')}</ul></section>`;
}

/* Link do site (?inscrever=<id>): depois do login, o formulário abre direto, por cima do início; ao confirmar ou
   voltar, a pessoa cai no início e segue no app normalmente. */
function inscAbrirDireto(id) {
  const s = byId(id);
  if (!S.auth || !s || !inscApp(s)) return;
  if (ov.classList.contains('open')) closeOverlay();
  if (S.tab !== 'home' || S.stacks.home.length > 1) {
    S.tab = 'home';
    S.stacks.home = [{ s: 'home' }];
    show(build(top()), 'fade');
  }
  medir('inscricao_pelo_site', { competicao: inscGrupo(s), atividade: id });
  setTimeout(() => push('inscricao', { id }), 300);
}

/* ===== app/18-sobreposicoes.js ===== */
/* app/18-sobreposicoes.js · leitor de QR, boas-vindas, resultados da leitura e folhas.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---------------- overlays ---------------- */
/* Selo de confirmação: hexágono que estoura com favos coloridos. */
const HX_COLORS = ['#65b32e', '#d6332c', '#f2b230', '#8fdc5c', '#5d86dc'];
const hxBurst = (n = 14) =>
  `<span class="hx-burst" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i style="--a:${Math.round((i / n) * 360 + (i % 3) * 9)}deg;--d:${62 + ((i * 37) % 46)}px;--c:${HX_COLORS[i % 5]};--s:${(0.55 + ((i * 13) % 7) / 10).toFixed(2)};--t:${(i % 4) * 40}ms"></i>`).join('')}</span>`;
const hxBadge = (cls = '', inner = '<path class="hx-ck" d="M-17 1l11 11 23-24"/>') =>
  `<div class="hx-badge ${cls}"><i class="hx-ring"></i><i class="hx-ring r2"></i>${hxBurst()}<svg viewBox="-50 -50 100 100" aria-hidden="true"><path class="hx-bg" d="M0-44 38.100-22V22L0 44-38.100 22V-22Z"/>${inner}</svg></div>`;
const floorName = (f) => (f ? `${f}º andar` : 'Térreo');
const SPOTS = {
  recepcao: { name: 'Recepção', sign: 'Credenciamento', where: 'Térreo', icon: 'id', seed: 21 },
  'react-native': {
    get name() {
      return byId('react-native')?.room || 'Lab';
    },
    sign: 'React Native com Expo',
    where: '2º andar',
    icon: 'qr',
    seed: 34,
  }, // a sala segue a programação (o painel pode trocar)
  'saude-mental': { name: 'Auditório', sign: 'Saúde mental na era da IA', where: 'Térreo', icon: 'mic', seed: 47 },
  colega: { name: 'Colega', sign: 'Crachá de participante', where: 'Trocar contato', icon: 'contact', seed: 58 },
};
const placard = (k) => {
  const p = SPOTS[k];
  return `<div class="placard" data-k="${k}"><header>${mark('mark xs')}<b>${p.name}</b></header><div class="pl-qr">${qr(p.seed, 21)}</div><footer>${p.sign}</footer></div>`;
};
const scanHint = (k) => (k === 'recepcao' && !S.credAt ? 'Comece pelo QR da recepção' : 'Aponte para o QR');
/* botões que simulam a leitura de cada QR: no /demo para qualquer um; fora dele, só a organização */
const canDebugQr = () => (API ? !!D.person.org && !!window.ETAL_CONFIG?.demo : DEMO || !!orgDe());
Overlays.scan = (mode = 'ler') => {
  const spot = S.credAt ? 'react-native' : 'recepcao';
  return `<div class="scanner" data-mode="${mode}">
      <div class="scan-view">
        <div class="scene"><svg class="scene-bg" viewBox="0 0 400 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="wl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9dfe6"/><stop offset=".62" stop-color="#b9c1ca"/><stop offset=".62" stop-color="#7b8590"/><stop offset="1" stop-color="#59626d"/></linearGradient></defs><rect width="400" height="700" fill="url(#wl)"/><path d="M0 0 150 190V470L0 700Z" fill="#a6afb9"/><path d="M400 0 250 190V470L400 700Z" fill="#98a2ad"/><rect x="150" y="190" width="100" height="280" fill="#eef1f4"/><path d="M12 70 22 80V530L12 590Z M60 130 70 140V490L60 530Z" fill="#3a5a9b"/><path d="M388 70 378 80V530L388 590Z M340 130 330 140V490L340 530Z" fill="#4f6270"/><path d="M165 60h70l-8 40h-54Z M120 0h160l-20 30H140Z" fill="#fff"/></svg></div>
        <div class="placard-wrap">${API || monitorLe ? '' : placard(spot)}</div>
        <video class="scan-cam" playsinline muted aria-label="Imagem da câmera"></video><svg class="scan-track" aria-hidden="true"><polygon class="tk-poly"/><path class="tk-brk"/><g class="tk-ok"><g class="tk-okin"><circle r="24"/><path d="M-10 0l6 6 13-14"/></g></g></svg><span class="tk-tag" aria-hidden="true"></span>
        <div class="scan-mask"></div>
        <div class="frame"><i></i><i></i><i></i><i></i><span class="scanline"></span></div>
        <div class="torch-glow"></div>
        <div class="scan-top">
          <button class="round" data-act="closeov" aria-label="Fechar">${ic('x')}</button>
          ${monitorLe ? `<b class="scan-sala">${esc(monitorLe.title)}</b>` : `<div class="scan-seg" style="--k:${mode === 'meu' ? 1 : 0}"><i></i><button data-act="scanmode" data-v="ler">Ler QR</button><button data-act="scanmode" data-v="meu">Meu QR</button></div>`}
          <button class="round" data-act="torch" aria-label="Lanterna" aria-pressed="false">${ic('flash')}</button>
        </div>
        <p class="scan-hint" aria-live="polite"><span>${monitorLe ? 'Aponte para o QR do crachá do participante' : API ? `Aponte para o QR do ${EVT}` : scanHint(spot)}</span></p>
      </div>
      <div class="scan-dock cam-dock ${canDebugQr() ? 'with-debug' : ''}"><p id="camst">${monitorLe ? 'Cada crachá lido registra a presença nesta atividade. A câmera segue aberta para o próximo.' : 'Aponte a câmera para o QR da sala ou da recepção.'}</p><button class="btn soft" data-act="camstart" hidden>Abrir a câmera</button></div>
      ${
        canDebugQr() && !monitorLe
          ? `<details class="qr-debug"><summary>Debug · QR Codes</summary><div class="qr-debug-grid"><button type="button" data-act="simulate" data-q="recepcao">Credenciamento</button><button type="button" data-act="colega-teste"><b>Colega de teste</b><small>Crachá com perfil completo</small></button>${D.sessions
              .filter((x) => x.type?.toLowerCase() !== 'credenciamento')
              .map(
                (x) =>
                  `<button type="button" data-act="simulate" data-q="${esc(x.id)}"><b>${esc(x.title)}</b><small>${esc(x.type)} · ${esc(diaMes(x.day))} ${x.time} · ${esc(x.room)}</small></button>`,
              )
              .join('')}</div></details>`
          : ''
      }
      <div class="myqr" aria-hidden="${mode !== 'meu'}">
        <div class="myqr-cracha">${crachaGrande(D.person, cardGet() || {}, { legenda: 'Mostre para um colega ler e trocar contato' })}<div class="myqr-acts"><button class="btn soft sm" data-act="closeov" data-then="cartao">${ic('pencil')}Mudar fundo</button><button class="btn soft sm" data-act="closeov" data-then="pessoas">${ic('search')}Encontrar alguém</button></div></div>
      </div>
    </div>`;
};

Overlays.welcome = (c = null) => `<div class="wl">
      <div class="w-top">${hxBadge('big')}
        <p class="w-kick">Credenciamento</p>
        <h1>Participação confirmada</h1>
        <p class="w-sub">Boas-vindas ao ${EVT}, ${esc(D.person.first)}!</p>
      </div>
      <div class="w-ticket">
        <div class="wt-head">${meAv('av')}<span><b>${esc(D.person.name)}</b><small>${esc(D.person.course || '')}</small></span><span class="wt-ok">${ic('check')}Confirmado</span></div>
        <i class="wt-cut"></i>
        <dl class="wt-facts"><div><dt>Entrada</dt><dd>${S.credAt}</dd><small>${dayOf(D.now.day)?.week || ''}, ${diaMes(D.now.day)}</small></div><div><dt>Local</dt><dd>Recepção</dd><small>Térreo</small></div><div><dt>Na agenda</dt><dd>${S.saved.size}</dd><small>atividades</small></div></dl>
        ${c ? combRow(c) : ''}
      </div>
      <div class="w-actions"><button class="btn big w-main" data-act="closeov" data-then="credential">${ic('id')}Ver credencial</button><button class="btn ghost" data-act="closeov">Continuar</button></div>
    </div>`;

/* Resultado da leitura: um cartão sobe por cima da câmera. */
function scanSheet(html) {
  const root = $('.scanner', ov);
  if (!root) return;
  $('.scan-res', root)?.remove();
  const d = document.createElement('div');
  d.className = 'scan-res';
  d.setAttribute('role', 'status');
  d.innerHTML = `<div class="sr-card"><i class="grab"></i>${html}</div>`;
  root.appendChild(d);
  root.classList.add('has-res');
  requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('in')));
}
function scanAgain() {
  const root = $('.scanner', ov);
  if (!root) return;
  const d = $('.scan-res', root);
  d?.classList.remove('in');
  root.classList.remove('has-res', 'is-locked');
  delete root.dataset.busy;
  trackReset();
  $('.scan-hint span', ov).textContent = 'Aponte para o QR';
  setTimeout(() => d?.remove(), 400);
  if (API && root.dataset.mode !== 'meu') setTimeout(camStart, 300);
}
/* Resultado da leitura por tipo de atividade. Regra: momento de destaque vai para a tela toda (credenciamento e
     check-in no campeonato); presença em aula, palestra e mesa-redonda é uma folha que sobe sobre a câmera, com a cor do
     tipo e a ação que importa ali (abrir a aula, perguntar ao palestrante, perguntar à mesa). Leitura repetida é curta. */
const KICK = {
  mini: 'Presença na aula',
  pal: 'Presença na palestra',
  mesa: 'Presença na mesa-redonda',
  camp: 'Check-in no campeonato',
  out: 'Presença registrada',
};
function roomResult(q, { again, c, exitFrom }) {
  const s = byId(q);
  const t = tipoDe(s);
  const hora = again ? `desde ${S.present[q]}` : `às ${S.present[q]}`;
  const hero = `<div class="sr-hero">${hxBadge(again ? 'muted' : `tp-${t.k}`)}<div><small class="sr-kick">${again ? 'Presença já registrada' : KICK[t.g]}</small><h2>${esc(s.title || s.short)}</h2><p>${[s.room, Number.isInteger(s.floor) && floorName(s.floor), hora].filter(Boolean).map(esc).join(' · ')}</p></div></div>`;
  const outro = `<button class="btn soft" data-act="scanagain">${ic('qr')}Ler outro QR</button>`;
  /* aula, palestra e mesa: a segunda leitura, no fim, libera a avaliação */
  const fim = ['mini', 'pal', 'mesa'].includes(t.g)
    ? `<p class="sr-fim">${ic('star')}<span>${exitFrom ? `A partir das <b>${exitFrom}</b>, leia este QR de novo` : 'No fim, leia este QR de novo'} para avaliar ${t.g === 'mini' ? 'a aula' : t.g === 'pal' ? 'a palestra' : 'a mesa'}.</span></p>`
    : '';
  if (again)
    return `${hero}${fim}<div class="sr-actions"><button class="btn primary big" data-act="scanopen" data-q="${q}">Abrir a atividade</button>${outro}</div>`;
  const mats = s.materials?.length
    ? `<li>${ic('file')}<span><b>${s.materials.length} ${s.materials.length === 1 ? 'material' : 'materiais'}</b><small>liberados agora</small></span></li>`
    : '';
  const corpo =
    {
      mini: `<ul class="sr-facts">${mats}<li>${ic('clock')}<span><b>até ${s.end}</b><small>${duracao(s)} de aula</small></span></li></ul>`,
      pal: `<div class="sr-quem">${spAv(s)}<span><b>${esc(s.speakerShort)}</b><small>${esc(s.role)}</small></span></div>${mats ? `<ul class="sr-facts">${mats}</ul>` : ''}`,
      mesa: `<div class="sr-quem"><span class="ses-rostos">${pessoasDe(s)
        .map((p) => spAv(p))
        .join('')}</span><span><b>${pessoasDe(s).length} na conversa</b><small>${esc(
        pessoasDe(s)
          .map((p) => p.name)
          .join(', '),
      )}</small></span></div>`,
    }[t.g] || '';
  const acao =
    {
      mini: `<button class="btn primary big" data-act="scanopen" data-q="${q}">${ic('laptop')}Abrir a aula</button>`,
      pal: `<button class="btn primary big" data-act="scanask" data-q="${q}">${ic('chat')}Perguntar ao palestrante</button>`,
      mesa: `<button class="btn primary big" data-act="scanask" data-q="${q}">${ic('chat')}Perguntar à mesa</button>`,
    }[t.g] || `<button class="btn primary big" data-act="scanopen" data-q="${q}">Abrir a atividade</button>`;
  return `${hero}${corpo}${fim}${c ? combRow(c) : ''}<div class="sr-actions">${acao}${outro}</div>`;
}
/* Campeonato: tela toda com a arte do jogo; diz se a pessoa está na chave (e contra quem joga) ou na torcida. */
Overlays.jogo = (s, c) => {
  const t = D.tournaments.find((x) => x.id === s.tournament);
  const stt = tourSt(t);
  const i = tourMine(stt);
  const me = i >= 0;
  const adv = me ? stt.players[i ^ 1] : null;
  const hora = me ? (t.times || [])[Math.floor(i / 2)] || t.time : null;
  const linha = me
    ? adv
      ? `Sua partida: ${hora}, contra ${esc(adv[0])}`
      : `Você está na chave · ${hora}`
    : stt.open && stt.free
      ? `Você está na torcida. Ainda há ${stt.free} ${stt.free === 1 ? 'vaga' : 'vagas'} na chave.`
      : 'Você está na torcida.';
  const botao = me ? 'Ver a chave' : stt.open && stt.free ? 'Quero jogar' : 'Ver a chave';
  return `<div class="jogo ${t.theme}">${gameArt(t)}
      <div class="jg-top">${hxBadge('big tp-camp')}<p class="jg-kick">Check-in feito</p>${titleOf(t, 'jg-logo')}<p class="jg-sub">${linha}</p></div>
      <dl class="jg-facts"><div><dt>Sala</dt><dd>${esc(s.room)}</dd></div><div><dt>Formato</dt><dd>${esc(t.format.split(' · ')[0])}</dd></div><div><dt>Chave</dt><dd>${8 - stt.free}/8</dd></div></dl>
      ${c ? `<div class="jg-comb">${combRow(c)}</div>` : ''}
      <div class="w-actions"><button class="btn big w-main" data-act="closeov" data-then="tournament" data-then-id="${t.id}">${ic('trophy')}${botao}</button><button class="btn ghost" data-act="closeov">Continuar</button></div>
    </div>`;
};
function peerResult(p, { again, c }) {
  if (p.card)
    return `<small class="sr-kick sr-kick-card">${again ? 'Vocês já são contatos' : 'Contato adicionado'}</small><div class="sr-peer-card">${cardPreview(p.card, p, { own: false })}</div>
      ${c ? combRow(c) : ''}
      <div class="sr-actions"><button class="btn primary big" data-act="scanopen" data-q="colega">Ver meus contatos</button><button class="btn soft" data-act="scanagain">${ic('qr')}Ler outro QR</button></div>`;
  return `<div class="sr-hero"><span class="sr-peer"><b>${esc(p.initials)}</b><i>${ic('check')}</i></span><div><small class="sr-kick">${again ? 'Vocês já são contatos' : 'Contato adicionado'}</small><h2>${esc(p.name)}</h2><p>${esc(p.course)}</p></div></div>
      <div class="sr-tags"><span>${ic('star')}Interesse em ${esc(p.interest)}</span>${p.nadic && GRUPO ? `<span>${ic('flag')}Bolsista do ${GRUPO.sigla}</span>` : ''}${(p.langs || []).map((l) => `<span>${ic('code')}${esc(l)}</span>`).join('')}<span>${ic('contact')}Contato trocado agora</span></div>
      ${c ? combRow(c) : ''}
      <div class="sr-actions"><button class="btn primary big" data-act="scanopen" data-q="colega">Ver meus contatos</button><button class="btn soft" data-act="scanagain">${ic('qr')}Ler outro QR</button></div>`;
}
function credResult() {
  return `<div class="sr-hero">${hxBadge('muted')}<div><small class="sr-kick">Tudo certo</small><h2>Você já está credenciado</h2><p>Entrada às ${S.credAt} na recepção</p></div></div>
      <div class="sr-actions"><button class="btn primary big" data-act="scanopen" data-q="credential">Ver credencial</button><button class="btn soft" data-act="scanagain">${ic('qr')}Ler outro QR</button></div>`;
}

Overlays.share = (id) => {
  const link = esc(linkAtividade(id));
  return `<div class="sheet" role="dialog" aria-label="Abrir no computador"><i class="grab"></i>
      <h2>Abrir no computador</h2>
      <p class="sh-p">Digite este endereço no navegador do computador para ver todos os materiais da aula.</p>
      <div class="shortlink"><b>${link}</b><button class="btn soft sm" data-act="copy" data-text="${link}">${ic('copy')}<span>Copiar</span></button></div>
      <div class="share-row"><button data-act="link" data-url="mailto:?body=${encodeURIComponent(linkAtividade(id))}">${ic('laptop')}<span>Por e-mail</span></button><button data-act="compartilhar" data-id="${esc(id)}">${ic('share')}<span>Compartilhar</span></button></div>
    </div>`;
};

Overlays.ask = (id) => `<form class="sheet" data-form="ask" data-id="${id}"><i class="grab"></i><h2>Sua pergunta</h2>
      <label class="sr" for="qtext">Escreva a pergunta</label><textarea id="qtext" rows="3" maxlength="180" placeholder="O que você quer perguntar para ${byId(id).speakerShort}?" required></textarea>
      <button class="btn primary big" type="submit">Enviar pergunta</button></form>`;

/* ===== app/19-navegacao.js ===== */
/* app/19-navegacao.js · navegação: histórico, telas, abas, toasts e notificações.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---------------- motor de navegação ---------------- */
const vp = $('#viewport');
const tabbar = $('#tabbar');
const ov = $('#overlay');
const device = $('#device');
let busy = false;

/* Botão de voltar do celular: cada navegação entra no histórico do navegador. */
const navUndo = [];
let navSkip = 0;
const navQueue = [];
const navState = (n) => {
  try {
    history.pushState({ etal: n }, '');
  } catch (_) {
    /* opcional */
  }
};
function navPush(undo, tag) {
  if (navSkip) {
    navQueue.push([undo, tag]);
    return;
  }
  navUndo.push({ undo, tag });
  navState(navUndo.length);
}
const navTag = () => navUndo[navUndo.length - 1]?.tag;
/* Fechou pela tela: tira a entrada sem desfazer de novo. */
function navDrop() {
  if (!navUndo.length) return;
  navUndo.pop();
  navSkip += 1;
  try {
    history.back();
  } catch (_) {
    navSkip -= 1;
  }
}
function navBack() {
  if (navUndo.length) history.back();
}
window.addEventListener('popstate', (e) => {
  if (navSkip) {
    navSkip -= 1;
    if (!navSkip) {
      const q = navQueue.splice(0);
      q.forEach(([u, t]) => navPush(u, t));
    }
    return;
  }
  const target = (e.state && e.state.etal) || 0;
  while (navUndo.length > target) navUndo.pop().undo();
});
const snapStacks = () => Object.fromEntries(Object.entries(S.stacks).map(([k, v]) => [k, v.slice()]));
function snapshot() {
  const cur = vp.querySelector('.page:not(.leaving)');
  return {
    tab: S.tab,
    stacks: snapStacks(),
    scroll: cur ? cur.scrollTop : 0,
    mapView: S.mapView,
    mapFloor: S.mapFloor,
    mapZone: S.mapZone,
    mapRoute: S.mapRoute,
    campusPlace: S.campusPlace,
  };
}
function restore(sn) {
  const sameTab = sn.tab === S.tab;
  const before = top();
  Object.assign(S, {
    tab: sn.tab,
    stacks: sn.stacks,
    mapView: sn.mapView,
    mapFloor: sn.mapFloor,
    mapZone: sn.mapZone,
    mapRoute: sn.mapRoute,
    campusPlace: sn.campusPlace,
    pending: false,
    journeying: false,
    mapSync: true,
  });
  window.Campus3D.setMode(S.mapView === 'campus' ? 'campus' : 'evento');
  window.Campus3D.clearRoute();
  busy = false;
  const after = top();
  if (sameTab && before === after) {
    rerender();
  } else {
    show(build(after), sameTab ? 'pop' : 'fade');
  }
  const cur = vp.querySelector('.page:not(.leaving)');
  if (cur) cur.scrollTop = sn.scroll;
}
/* Marca o ponto atual: voltar retorna exatamente para cá. */
function navMark(tag) {
  const sn = snapshot();
  navPush(() => restore(sn), tag);
}

function build(entry) {
  checkCombs();
  const out = Screens[entry.s](entry.p || {});
  const el = document.createElement('section');
  el.className = 'page';
  el._entry = entry;
  el.innerHTML = out.html;
  el._mount = (page) => {
    mountGalleries(page);
    out.mount?.(page);
  };
  el._dark = !!out.dark;
  el._chrome = out.chrome !== false;
  el._navy = !!out.navy;
  el._sky = !!out.sky;
  return el;
}
function setChrome(el) {
  device.classList.toggle('dark-status', el._dark);
  device.classList.toggle('no-chrome', !el._chrome);
  device.classList.toggle('navy-status', el._navy);
  device.classList.toggle('sky-status', el._sky);
  if (!el._sky) device.classList.remove('sky-past');
  renderTabbar();
  mapaFixoVer(el);
}
function show(el, mode) {
  const old = vp.querySelector('.page:not(.leaving)');
  vp.appendChild(el);
  setChrome(el);
  medirTela(el._entry);
  if (el._mount) el._mount(el);
  if (!old) {
    el.classList.add('in-fade');
    return;
  }
  if (reduce || mode === 'none') {
    old.remove();
    return;
  }
  busy = true;
  old.classList.add('leaving', `out-${mode}`);
  el.classList.add(`in-${mode}`);
  const done = () => {
    old.remove();
    el.classList.remove(`in-${mode}`);
    busy = false;
  };
  setTimeout(done, mode === 'fade' ? 260 : 420);
}
const top = () => S.stacks[S.tab][S.stacks[S.tab].length - 1];
function push(s, p) {
  if (busy) return;
  navMark('screen');
  S.stacks[S.tab].push({ s, p });
  show(build(top()), 'push');
}
function rerender() {
  const cur = vp.querySelector('.page:not(.leaving)');
  const sc = cur ? cur.scrollTop : 0;
  const el = build(top());
  el.classList.add('still');
  if (cur) cur.replaceWith(el);
  else vp.appendChild(el);
  el.scrollTop = sc;
  setChrome(el);
  if (el._mount) el._mount(el);
}
/* Entre atividades: se uma atividade sua começa em até 10 minutos, o mapa já abre com a rota até a sala.
     Uma vez por atividade; a primeira visita ao mapa (a entrada completa) tem prioridade. */
const soonSeen = new Set();
function soonRoute() {
  if (mapIntro === 'full') return false;
  const now = Math.round(skyHour * 60);
  const x = D.sessions
    .filter((q) => D.enrolled.includes(q.id) && q.day === D.now.day && q.floor !== undefined && !soonSeen.has(q.id))
    .map((q) => ({ q, left: toMin(q.time) - now }))
    .filter((o) => o.left >= 0 && o.left <= 10)
    .sort((a, b) => a.left - b.left)[0];
  if (!x) return false;
  soonSeen.add(x.q.id);
  const w = walkMin(x.q);
  S.mapView = 'bloco';
  S.mapFloor = x.q.floor;
  S.mapZone = x.q.zone;
  S.mapRoute = true;
  S.pending = true;
  S.journeying = true;
  switchTab('map', true);
  toast(`${x.q.short}: começa ${x.left ? `em ${x.left} min` : 'agora'}${w ? ` · ${w} min a pé` : ''}`);
  return true;
}
function switchTab(t, reset = false) {
  if (busy) return;
  if ((t === 'map' && !MOD.mapa) || (t === 'community' && !MOD.publicacoes)) {
    toast(t === 'map' ? 'Este evento não usa o mapa.' : 'Este evento não usa as publicações.');
    return;
  }
  /* O convite "Monte seu perfil" abre por cima do Início. Saindo dele pela barra de abas conta como "Agora não": ele sai
     da pilha, senão reaparecia toda vez que a pessoa voltava ao Início. */
  const h = S.stacks.home;
  if (t !== 'home' && h.length > 1 && h[h.length - 1].s === 'cartao' && h[h.length - 1].p?.intro) h.pop();
  if (t !== S.tab || reset || S.stacks[t].length > 1) navMark('tab');
  if (reset) S.stacks[t] = [S.stacks[t][0]];
  if (t === S.tab && !reset) {
    if (S.stacks[t].length > 1) {
      S.stacks[t] = [S.stacks[t][0]];
      show(build(top()), 'pop');
    }
    return;
  }
  S.tab = t;
  show(build(top()), 'fade');
}
function renderTabbar() {
  /* Mapa e Publicações só aparecem se o evento usa esses módulos (marca.json → modulos). Para o botão do QR
     continuar no meio, o Perfil ocupa a vaga que sobrar; sem os dois, fica Início · QR · Programação. */
  const direita = [MOD.mapa && ['map', 'map', 'Mapa'], MOD.publicacoes && ['community', 'image', 'Publicações']].filter(
    Boolean,
  );
  if (direita.length === 1) direita.push(['profile', 'user', 'Perfil']);
  const tabs = direita.length
    ? [['home', 'home', 'Início'], ['agenda', 'cal', 'Programação'], null, ...direita]
    : [['home', 'home', 'Início'], null, ['agenda', 'cal', 'Programação']];
  tabbar.classList.toggle('t3', tabs.length === 3);
  tabbar.innerHTML = tabs
    .map((t) =>
      t
        ? `<button class="${S.tab === t[0] ? 'on' : ''}" data-act="tab" data-tab="${t[0]}">${ic(t[1])}<span>${t[2]}</span></button>`
        : `<button class="qrbtn" data-act="scan" aria-label="Ler QR">${ic('qr')}</button>`,
    )
    .join('');
}

let ovNav = false;
function openOverlay(html, kind) {
  if (!ovNav) {
    ovNav = true;
    navPush(() => closeOverlay(null, true), 'overlay');
  }
  ov.innerHTML = `<div class="ov-backdrop" data-act="closeov"></div><div class="ov-panel ${kind}">${html}</div>`;
  ov.className = 'overlay ' + kind;
  requestAnimationFrame(() => requestAnimationFrame(() => ov.classList.add('open')));
  device.classList.toggle('ov-dark', kind === 'scan');
  device.classList.toggle('ov-retro', kind === 'retro');
  device.classList.toggle('ov-navy', kind === 'welcome');
  device.classList.toggle('ov-dim', kind === 'share' || kind === 'ask' || kind === 'finder');
}
function closeOverlay(then, fromHistory = false) {
  camStop();
  kbTrack(false);
  if (ovNav) {
    ovNav = false;
    if (!fromHistory) navDrop();
  }
  ov.classList.remove('open');
  device.classList.remove('ov-dark', 'ov-light', 'ov-navy', 'ov-dim', 'ov-retro');
  if (retro) {
    clearTimeout(retro.t);
    retro = null;
  }
  setTimeout(
    () => {
      ov.innerHTML = '';
      ov.className = 'overlay';
      if (then) then();
    },
    reduce ? 0 : 380,
  );
}

let toastT;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.remove('show');
  void t.offsetWidth;
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 2200);
}

let pushT;
function notify(title, text, id) {
  const n = $('#notif');
  n.innerHTML = `${mark('mark xs')}<span><b>${esc(title)}</b><small>${esc(text)}</small></span><time>agora</time>`;
  if (id && S.auth) {
    n.dataset.go = 'activity';
    n.dataset.id = id;
  } else {
    delete n.dataset.go;
    delete n.dataset.id;
  }
  n.classList.add('show');
  buzz(30);
  clearTimeout(pushT);
  pushT = setTimeout(() => n.classList.remove('show'), 4200);
}

/* ===== app/20-lembretes.js ===== */
/* app/20-lembretes.js · lembretes antes das atividades.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---------------- lembretes ----------------
     O relógio do evento é o mesmo do "Horário do céu". Dez minutos antes de uma atividade com lembrete,
     o app avisa com a sala, o andar e o tempo a pé calculado pela rota do mapa. Com permissão,
     o aviso também sai como notificação do sistema, que abre a atividade. */
const toMin = (t) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const remFired = new Set();
const notifState = () => ('Notification' in window ? Notification.permission : 'unsupported');
async function askNotify() {
  if (notifState() !== 'default') return notifState();
  try {
    return await Notification.requestPermission();
  } catch (_) {
    return 'denied';
  }
}
function walkMin(x) {
  if (x.floor === undefined) return null;
  try {
    return Math.max(1, Math.round(window.Campus3D.routeInfo(x.floor, x.zone).cost / 75));
  } catch (_) {
    return null;
  }
}
function reminderText(x, test) {
  const left = toMin(x.time) - Math.round(skyHour * 60);
  const w = walkMin(x);
  const title =
    test || left > LEAD || left < 0
      ? `Começa às ${x.time}: ${x.short}`
      : left
        ? `Começa em ${left} min: ${x.short}`
        : `Começando agora: ${x.short}`;
  return { title, body: [whereOf(x), w ? `${w} min a pé da entrada` : ''].filter(Boolean).join(' · ') };
}
async function deliver(x, test) {
  if (!x) return;
  const { title, body } = reminderText(x, test);
  notify(title, body, x.id);
  if (notifState() !== 'granted') return;
  const opts = {
    body,
    icon: 'assets/pwa/icon-192.png',
    badge: 'assets/pwa/icon-192.png',
    tag: EVENTO.chave(`lembrete-${x.id}`),
    data: { id: x.id },
    vibrate: [60, 40, 60],
  };
  try {
    const reg = PWA.reg;
    if (reg) await reg.showNotification(title, opts);
    else new Notification(title, opts);
  } catch (_) {
    /* o aviso dentro do app já foi mostrado */
  }
}
function checkReminders() {
  const now = Math.round(skyHour * 60);
  S.reminders.forEach((id) => {
    const x = byId(id);
    if (!x || x.day !== D.now.day || remFired.has(id)) return;
    if (now >= toMin(x.time) - LEAD && now < toMin(x.time)) {
      remFired.add(id);
      deliver(x);
    }
  });
}
function openActivity(id) {
  if (!S.auth || !byId(id)) return;
  if (ov.classList.contains('open')) closeOverlay();
  if (S.tab !== 'home') {
    S.tab = 'home';
    S.stacks.home = [{ s: 'home' }];
    show(build(top()), 'fade');
  }
  push('activity', { id });
}

/* ===== app/21-pwa.js ===== */
/* app/21-pwa.js · app instalável e uso sem internet.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---------------- app instalável e sem internet ----------------
     O service worker (sw.js) guarda o app no aparelho. Só funciona em HTTPS ou no próprio computador. */
const PWA = { prompt: null, waiting: null, updating: false, ready: false, version: null };
const swAllowed =
  'serviceWorker' in navigator &&
  (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname));
if (swAllowed) {
  navigator.serviceWorker
    .register('sw.js', { scope: './' })
    .then((reg) => {
      PWA.reg = reg;
      const watch = (w) =>
        w &&
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' && reg.active) {
            PWA.waiting = w;
            offerUpdate();
          }
        });
      if (reg.waiting && reg.active) {
        PWA.waiting = reg.waiting;
        offerUpdate();
      }
      reg.addEventListener('updatefound', () => watch(reg.installing));
      if (reg.active) {
        PWA.ready = true;
        netState();
      }
    })
    .catch(() => {
      /* sem service worker, o app segue online */
    });
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.source?.scriptURL !== new URL('sw.js', location.href).href) return;
    if (e.data?.type === 'ready') {
      PWA.ready = true;
      PWA.version = e.data.version;
      if (!prefs.get('etal-offline')) {
        prefs.set('etal-offline', '1');
        toast('Pronto para usar sem internet');
      }
    }
    if (e.data?.type === 'open') openActivity(e.data.id);
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (PWA.updating) location.reload();
  });
}
function offerUpdate() {
  if (!standalone()) {
    PWA.updating = true;
    PWA.waiting?.postMessage({ type: 'skip' });
    return;
  }
  const b = $('#upd');
  if (!b) return;
  b.innerHTML = `<span><b>Nova versão do app</b><small>As mudanças entram ao atualizar.</small></span><button data-act="update">Atualizar</button>`;
  b.classList.add('show');
}
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  PWA.prompt = e;
  if (S.auth && (S.tab === 'profile' || S.tab === 'home')) rerender();
});
window.addEventListener('appinstalled', () => {
  medir('pwa_instalado');
  PWA.prompt = null;
  toast(`${M.app.nome} instalado`);
});
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
async function installApp() {
  if (PWA.prompt) {
    PWA.prompt.prompt();
    const r = await PWA.prompt.userChoice.catch(() => null);
    PWA.prompt = null;
    if (r?.outcome !== 'accepted') toast('Instalação cancelada');
    else askNotify();
    rerender();
    return;
  }
  if (isIOS()) {
    notify('Instalar no iPhone', 'Toque em Compartilhar e depois em "Adicionar à Tela de Início".');
    return;
  }
  notify(
    'Instalar o app',
    swAllowed
      ? 'Abra o menu do navegador e toque em "Instalar app".'
      : 'A instalação precisa de HTTPS. Pelo Wi-Fi local, o app abre só no navegador.',
  );
}
/* Sem internet: o app avisa e segue com a cópia guardada. */
function netState() {
  const bar = $('#netbar');
  if (!bar) return;
  if (navigator.onLine) {
    if (bar.classList.contains('show')) {
      bar.textContent = 'Conexão de volta';
      bar.classList.add('ok');
      setTimeout(() => bar.classList.remove('show', 'ok'), 1600);
    }
    return;
  }
  bar.classList.remove('ok');
  const n = S.auth && API ? pendentes().length : 0;
  bar.textContent =
    (PWA.ready ? 'Sem internet · usando a cópia salva no aparelho' : 'Sem internet') +
    (n ? ` · ${n} ${n === 1 ? 'leitura' : 'leituras'} para enviar` : '');
  bar.classList.add('show');
}
window.addEventListener('online', netState);
window.addEventListener('offline', netState);

function applyProfile(p) {
  Object.assign(D.person, p, { officialName: p.officialName || p.name }, profileLocal(p.id));
}
/* Troca entre IFRN e visitante sem refazer o crachá. */
function lgSwap(mode) {
  if (mode !== S.lgMode) S.lgSenha = null;
  S.lgMode = mode;
  const lg = $('.login');
  if (!lg) return;
  lg.classList.toggle('guest-mode', mode === 'guest');
  const box = $('.lx-form', lg);
  box.innerHTML = lgCampos(mode);
  box.classList.remove('swap');
  void box.offsetWidth;
  box.classList.add('swap');
  $('[data-live="name"]', lg).textContent = 'Seu nome';
  $('[data-live="sub"]', lg).textContent = mode === 'suap' ? 'Matrícula do SUAP' : 'Participante';
  lg.querySelectorAll('.typed').forEach((n) => n.classList.remove('typed'));
  lgPhys?.kick(0, 0, 0.5, 900);
}
function navReset() {
  const n = navUndo.length;
  navUndo.length = 0;
  if (n) {
    navSkip += 1;
    history.go(-n);
  }
}

/* ===== app/22-campus.js ===== */
/* app/22-campus.js · campus: lugares, salas e rotas.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---------------- campus ---------------- */
let mapCanvas = null;
/* O mesmo canvas é reaproveitado entre as telas, para não recriar memória de vídeo. */
function useMapCanvas(page) {
  const ph = $('canvas.campus3d', page);
  if (!ph) return null;
  if (!mapCanvas) mapCanvas = ph;
  else {
    mapCanvas.setAttribute('aria-label', ph.getAttribute('aria-label'));
    ph.replaceWith(mapCanvas);
  }
  return mapCanvas;
}
/* Modelo novo em uma superfície isolada: o app conserva atividade, scroll e câmera. */
function abrirMapaNovo(floor, zone, fallback) {
  /* Só com o mapa novo escolhido (padrão); com o clássico, "Como chegar" usa o mapa Canvas. */
  if (UI.view === '2d' || !mapaNovoOn()) return false;
  /* tela grande: a rota vai para o mapa ao lado, sem abrir outra janela por cima do app */
  if (palcoOn()) {
    palcoEnviar({ floor, zone, via: S.mapVia || null });
    toast('Caminho traçado no mapa ao lado');
    return true;
  }
  /* usa o mesmo mapa da aba Mapa (já carregado), com a rota pedida; antes abria outro mapa por cima, montado do zero */
  S.mapFloor = floor;
  S.mapZone = zone;
  S.mapRoute = true;
  switchTab('map', true);
  return true;
}
function runJourney() {
  const C = window.Campus3D;
  const [lvl, zone] = [S.mapFloor, S.mapZone];
  S.journeying = true;
  C.journey(lvl, zone, { via: S.mapVia }).then(() => {
    if (!S.journeying || S.mapFloor !== lvl || S.mapZone !== zone) return;
    S.journeying = false;
    rerender();
    C.reframe(lvl, zone);
  });
}
function mountCampus(page) {
  const cv = useMapCanvas(page);
  if (!cv) return;
  const C = window.Campus3D;
  startHud(page);
  C.attach(cv, {
    onQuality: (t) => {
      rerender();
      if (t === 'simples') toast('Mapa em 2D para ficar mais fluido');
    },
    top: 8,
    bottom: ($('.map-dock', page)?.offsetHeight || 0) + ($('.sheet-card', page)?.offsetHeight || 0),
    skipGrow: S.pending,
    onPick: (id) => {
      if (id === S.campusPlace) return;
      if (id) navMark('place');
      S.campusPlace = id;
      C.select(id);
      rerender();
      if (id) C.focus(id);
    },
    onFloor: (l) => {
      navMark('floor');
      S.mapFloor = l;
      S.mapZone = null;
      S.mapRoute = false;
      rerender();
      C.goFloor(l);
    },
    onRoom: (l, id) => {
      if (id) navMark('room');
      S.mapZone = id;
      S.mapRoute = false;
      rerender();
      C.room(l, id);
    },
  });
  if (S.mapView !== 'bloco' && mapIntro) {
    const kind = mapIntro;
    mapIntro = null;
    C.setMode(S.mapView === 'campus' ? 'campus' : 'evento');
    if (kind === 'short' && mapSaved.cam) C.setView(mapSaved.cam);
    if (kind === 'full') {
      /* A entrada é sempre em 3D: o botão 3D/2D acompanha na hora. */
      const dim = $('.dim', page);
      if (dim) {
        dim.style.setProperty('--k', 0);
        dim.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v !== '2d'));
      }
    }
    C.intro(kind).then(async () => {
      if (kind === 'full' && S.tab === 'map' && S.mapView === 'campus' && !S.campusPlace) {
        /* As abas acompanham a revelação na hora; a folha do evento entra no fim. */
        S.mapView = 'evento';
        const seg = $('.map-dock .seg[style*="--k"]:not(.four)', page) || $('.map-dock .seg', page);
        if (seg) {
          seg.style.setProperty(
            '--k',
            MAP_TABS.findIndex(([v]) => v === 'evento'),
          );
          seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === 'evento'));
        }
        await C.eventReveal();
        if (S.tab === 'map') rerender();
      }
      saveMap();
    });
    return;
  }
  if (S.mapView !== 'bloco') {
    const changed = C.setMode(S.mapView === 'campus' ? 'campus' : 'evento');
    const sync = S.mapSync;
    S.mapSync = false;
    if (C.inStack()) C.toCampus();
    else if (changed || (sync && !S.campusPlace)) C.fitAll();
    C.select(S.campusPlace);
    if (sync && S.campusPlace) C.focus(S.campusPlace);
    return;
  }
  if (S.mapSync) {
    S.mapSync = false;
    if (S.mapFloor === null) C.openStack();
    else if (S.mapZone) C.room(S.mapFloor, S.mapZone);
    else C.goFloor(S.mapFloor);
  } else if (S.pending) {
    S.pending = false;
    runJourney();
  } else if (!C.inStack()) {
    if (S.mapFloor === null && (C.isFlat() || !C.canUse3D())) {
      S.mapFloor = 0;
      rerender();
      return;
    }
    if (S.mapFloor === null) C.openStack();
    else C.goFloor(S.mapFloor);
  }
}

/* ===== app/23-busca.js ===== */
/* app/23-busca.js · busca.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---------------- busca ---------------- */
const fold = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/* Comodidades: a busca mostra as mais perto da entrada do campus primeiro. */
const AMENITIES = [
  {
    k: 'banheiro',
    t: 'Banheiro',
    icon: 'wc',
    tone: 'b',
    syn: ['banheiro', 'banheiros', 'wc', 'sanitario', 'toalete'],
  },
  { k: 'bebedouro', t: 'Bebedouro', icon: 'drop', tone: 'w', syn: ['bebedouro', 'bebedouros', 'agua', 'beber'] },
  {
    k: 'descanso',
    t: 'Descanso',
    icon: 'sofa',
    tone: 'g',
    syn: ['descanso', 'descansar', 'sofa', 'puff', 'sentar', 'relaxar'],
  },
  { k: 'recepcao', t: 'Recepção', icon: 'check', tone: 'y', syn: ['recepcao', 'credenciamento', 'credencial'] },
  { k: 'escada', t: 'Escada', icon: 'stairs', tone: 'n', syn: ['escada', 'escadas', 'subir'] },
  { k: 'rampa', t: 'Rampa', icon: 'nav', tone: 'n', syn: ['rampa', 'acessivel', 'acessibilidade', 'cadeira'] },
];
const minTo = (lvl, zone) => {
  try {
    return Math.max(1, Math.round(window.Campus3D.routeInfo(lvl, zone).cost / 75));
  } catch (_) {
    return null;
  }
};
function amenityItems(a) {
  const out = [];
  const room = (f, z, t, d) =>
    out.push({
      t,
      d,
      i: a.icon,
      tone: a.tone,
      min: minTo(f.level, z.id),
      a: `data-k="room" data-floor="${f.level}" data-zone="${z.id}"`,
    });
  P.floors.forEach((f) =>
    f.zones.forEach((z) => {
      if (a.k === 'banheiro' && z.kind === 'restroom' && !z.closed)
        room(f, z, z.name || 'Banheiros', `Bloco principal · ${f.label}`);
      if (a.k === 'descanso' && z.kind === 'lounge') room(f, z, z.name, `Bloco principal · ${f.label}`);
      if (a.k === 'recepcao' && z.kind === 'reception')
        room(f, z, 'Recepção', `Entrada principal do bloco · ${f.label}`);
      if (a.k === 'escada' && z.kind === 'stairs' && f.level === 0) room(f, z, 'Escada', 'Bloco principal · ala oeste');
      if (a.k === 'rampa' && z.kind === 'ramp' && f.level === 0)
        room(f, z, 'Rampa', 'Bloco principal · lado da entrada');
    }),
  );
  if (a.k === 'bebedouro')
    (window.Campus3D.pois?.() || [])
      .filter((q) => q.kind === 'agua')
      .forEach((q) =>
        out.push({
          t: 'Bebedouro',
          d: q.where,
          i: a.icon,
          tone: a.tone,
          min: q.min,
          a: `data-k="poi" data-id="${q.id}"`,
        }),
      );
  return out.sort((x, y) => (x.min ?? 99) - (y.min ?? 99));
}
/* Temas: a busca por "IA", "web", "dados"… traz as atividades do tema (palavras inteiras, não pedaços). */
const SEARCH_TOPICS = {
  ia: [
    'inteligencia artificial',
    'ia',
    'machine learning',
    'aprendizado de maquina',
    'llm',
    'chatgpt',
    'redes neurais',
  ],
  dados: ['dados', 'python', 'analise', 'estatistica', 'pandas'],
  web: ['web', 'react', 'next', 'frontend', 'front-end', 'html', 'css', 'javascript', 'site'],
  mobile: ['mobile', 'react native', 'expo', 'aplicativo', 'app', 'android'],
  design: ['design', 'interface', 'interfaces', 'ux', 'ui', 'figma', 'experiencia'],
  seguranca: ['seguranca', 'senha', 'hacker', 'privacidade', 'golpe'],
  carreira: ['carreira', 'mercado', 'emprego', 'estagio', 'interior'],
  jogos: ['jogos', 'games', 'campeonato', 'mortal kombat', 'fifa'],
};
const words = (t) => ` ${fold(t).replace(/[^a-z0-9]+/g, ' ')} `;
const hasWord = (text, w) => words(text).includes(` ${w} `) || (w.length > 3 && words(text).includes(` ${w}`));
const actText = (x) =>
  `${x.title} ${x.short} ${x.type} ${x.description || ''} ${(x.learn || []).join(' ')} ${x.speaker || ''} ${x.role || ''}`;
function finderGroups(q) {
  const n = fold(q.trim());
  const groups = [];
  const theme =
    n &&
    Object.entries(SEARCH_TOPICS).find(([k, syn]) => k === n || syn.includes(n) || (n.length > 3 && k.startsWith(n)));
  const hits = n ? AMENITIES.filter((a) => a.syn.some((w) => w.startsWith(n) || n.startsWith(w))) : [];
  if (hits.length) groups.push(['Mais perto da entrada', hits.flatMap(amenityItems).slice(0, 6)]);
  const actItem = (x) => ({
    t: x.short,
    d: `${dayOf(x.day).week} ${x.day} · ${x.time} · ${x.room}`,
    i: 'cal',
    tone: 'n',
    live: isNow(x),
    a: `data-k="act" data-id="${x.id}"`,
  });
  if (theme) {
    const list = D.sessions.filter((x) => theme[1].some((w) => hasWord(actText(x), w)));
    if (list.length)
      groups.push([
        `Tema: ${theme[0] === 'ia' ? 'IA' : theme[0][0].toUpperCase() + theme[0].slice(1)}`,
        list.slice(0, 6).map(actItem),
      ]);
  }
  const shown = new Set(groups.flatMap(([, l]) => l.map((i) => i.a)));
  const acts = D.sessions
    .filter(
      (x) =>
        (!n || (n.length <= 3 ? hasWord(actText(x), n) : fold(actText(x)).includes(n))) &&
        (n || D.enrolled.includes(x.id)),
    )
    .map(actItem)
    .filter((i) => !shown.has(i.a));
  if (acts.length) groups.push([n ? 'Atividades' : 'Suas atividades', acts.slice(0, 5)]);
  if (n && n.length > 2) {
    const seen = new Set();
    const people = [];
    D.sessions
      .filter((x) => x.speaker && fold(x.speaker).includes(n))
      .forEach((x) => {
        if (!seen.has(x.speaker)) {
          seen.add(x.speaker);
          people.push({
            t: x.speaker,
            d: `${x.role || 'Palestrante'} · ${x.short}`,
            i: 'mic',
            tone: 'y',
            a: `data-k="act" data-id="${x.id}"`,
          });
        }
      });
    if (people.length) groups.unshift(['Palestrantes', people.slice(0, 4)]);
  }
  if (n) {
    const rooms = [];
    P.floors.forEach((f) =>
      f.zones
        .filter(
          (z) =>
            ![
              'courtyard',
              'water',
              'wall',
              'ramp',
              'stairs',
              ...(hits.length ? ['restroom', 'lounge', 'reception'] : []),
            ].includes(z.kind),
        )
        .forEach((z) => {
          const rt = `${zoneName(z)} ${z.useLabel} ${z.roomNumber} ${z.name || ''}`;
          if (n.length <= 3 && !/^\d+$/.test(n) ? hasWord(rt, n) : fold(rt).includes(n))
            rooms.push({
              t: zoneName(z),
              d: `${z.name && z.roomNumber ? `Sala ${z.roomNumber} · ` : ''}${f.label}`,
              i: 'pin',
              tone: 'n',
              a: `data-k="room" data-floor="${f.level}" data-zone="${z.id}"`,
            });
        }),
    );
    if (rooms.length) groups.push(['Salas', rooms.slice(0, 6)]);
  }
  const places = D.placeOrder
    .filter((id) => !n || fold(D.places[id].name).includes(n))
    .map((id) => ({
      t: D.places[id].name,
      d: D.places[id].kind,
      i: 'building',
      tone: 'n',
      a: `data-k="place" data-id="${id}"`,
    }));
  if (places.length) groups.push([n ? 'Lugares' : 'Lugares do campus', places.slice(0, n ? 5 : 8)]);
  return groups;
}
/* Busca no celular: a barra fica colada no teclado e os resultados crescem para cima,
     com o melhor logo acima da barra (perto do polegar). Enter abre o melhor já com a rota. */
const actItemF = (x) => ({
  t: x.short,
  d: `${dayOf(x.day).week} ${x.day} · ${x.time} · ${x.room}`,
  i: 'cal',
  tone: 'n',
  live: isNow(x),
  a: `data-k="act" data-id="${x.id}"`,
});
function finderActs() {
  const upcoming = D.sessions.filter(
    (x) => !x.simple && (x.day > D.now.day || (x.day === D.now.day && toMin(x.end) > toMin(D.now.time))),
  );
  const days = [...new Set(upcoming.map((x) => x.day))].sort((p, q) => p - q);
  return days.map((d) => [
    d === D.now.day ? 'Hoje' : `${dayOf(d).week} ${d}`,
    upcoming
      .filter((x) => x.day === d)
      .sort((p, q) => toMin(p.time) - toMin(q.time))
      .map(actItemF),
  ]);
}
const routable = (x) =>
  /data-k="(room|place)"/.test(x.a) ||
  (/data-k="poi"/.test(x.a) && window.Campus3D.hasRoute((/data-id="([^"]+)"/.exec(x.a) || [])[1])) ||
  (/data-k="act"/.test(x.a) &&
    (() => {
      const s = byId((/data-id="([^"]+)"/.exec(x.a) || [])[1]);
      return s && s.floor !== undefined && s.floor !== null;
    })());
const finderList = (q, mode) => {
  const g = mode === 'acts' ? finderActs() : q.trim() ? finderGroups(q) : [];
  if (!g.length)
    return q.trim()
      ? '<li class="none">Nada encontrado. Tente o número da sala, uma atividade ou “banheiro”.</li>'
      : '';
  const best = g[0][1][0];
  const row = (x) =>
    `<li data-act="findergo" ${x.a} class="${x === best ? 'best' : ''}"><span class="fd-ic ${x.tone}">${ic(x.i)}</span><div><b>${x.t}</b><small>${x.d}</small></div>${x.live ? '<em class="live">Agora</em>' : x.min ? `<em>${x.min} min</em>` : ''}${x === best && routable(x) ? `<button class="fd-route" data-act="findergo" data-route="1" ${x.a} aria-label="Rota até ${esc(x.t)}">${ic('route')}Rota</button>` : ''}</li>`;
  /* De baixo para cima: o primeiro grupo fica junto da barra, e o melhor item, logo acima dela. */
  return g
    .slice()
    .reverse()
    .map(([h, list]) => `<li class="fd-h">${h}</li>${list.slice().reverse().map(row).join('')}`)
    .join('');
};
function finderRender() {
  const i = $('#fq');
  const res = $('#fres');
  if (!i || !res) return;
  res.innerHTML = finderList(i.value, S.finderMode);
  res.closest('.finder').classList.toggle('has-res', !!res.innerHTML);
  $('[data-act="finderacts"]')?.classList.toggle('on', S.finderMode === 'acts');
  res.scrollTop = res.scrollHeight;
}
Overlays.finder = () => `<div class="sheet finder" role="dialog" aria-label="Buscar">
      <ul class="finder-res" id="fres" aria-live="polite"></ul>
      <div class="fd-chips">${AMENITIES.slice(0, 3)
        .map(
          (a) =>
            `<button data-act="finderq" data-q="${a.k}"><span class="fd-ic ${a.tone}">${ic(a.icon)}</span>${a.t}</button>`,
        )
        .join('')}</div>
      <div class="finder-bar"><label class="finder-in" for="fq">${ic('search')}<input id="fq" type="search" enterkeyhint="go" placeholder="Sala, atividade, banheiro…" autocomplete="off"></label><button class="fd-acts" data-act="finderacts" aria-label="Ver as atividades">${ic('cal')}<span>Atividades</span></button></div></div>`;
/* Teclado na tela: a busca sobe junto com ele (visualViewport funciona no Chrome e no Safari). */
function kbTrack(on) {
  const vv = window.visualViewport;
  if (!vv) return;
  const f = () => {
    const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    ov.style.setProperty('--kb', `${Math.round(kb)}px`);
    ov.classList.toggle('kb', kb > 60);
  };
  if (on) {
    vv.addEventListener('resize', f);
    vv.addEventListener('scroll', f);
    kbTrack.f = f;
    f();
  } else if (kbTrack.f) {
    vv.removeEventListener('resize', kbTrack.f);
    vv.removeEventListener('scroll', kbTrack.f);
    kbTrack.f = null;
    ov.style.removeProperty('--kb');
    ov.classList.remove('kb');
  }
}
document.addEventListener('keydown', (e) => {
  if (e.target.id !== 'fq' || e.key !== 'Enter') return;
  e.preventDefault();
  const best = $('#fres li.best');
  if (!best) return;
  e.target.blur();
  ($('.fd-route', best) || best).click();
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'mapsky') {
    cancelAnimationFrame(skyAnim);
    horaManual = true;
    skyHour = +e.target.value;
    applySky();
    const o = $('#mapskyo');
    if (o) o.textContent = skyClock();
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'accentpick') {
    UI.accent = e.target.value;
    uiSave();
    applyUI();
  }
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'accentpick') rerender();
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'fq') {
    if (e.target.value.trim()) S.finderMode = null;
    finderRender();
  }
});

/* ===== app/24-leitor-qr.js ===== */
/* app/24-leitor-qr.js · leitura dos QR Codes e câmera.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---------------- ações ---------------- */
let peerForce = null;
function scanResult(q) {
  const root = $('.scanner', ov);
  if (!root || root.dataset.busy) return;
  root.dataset.busy = '1';
  root.dataset.mode = 'ler';
  $('.scan-seg', ov).style.setProperty('--k', 0);
  const hint = $('.scan-hint span', ov);
  const wrap = $('.placard-wrap', ov);
  /* 1. a câmera move até o QR; 2. a linha lê; 3. os cantos travam e o aparelho vibra. */
  if (wrap.firstElementChild?.dataset.k !== q) {
    wrap.classList.add('moving');
    setTimeout(
      () => {
        wrap.innerHTML = placard(q);
        wrap.classList.remove('moving');
      },
      reduce ? 0 : 240,
    );
  }
  hint.textContent = 'Lendo…';
  root.classList.add('reading');
  setTimeout(
    () => {
      root.classList.remove('reading');
      root.classList.add('is-locked');
      buzz([18, 40, 18]);
      hint.innerHTML = `${ic('check')}${SPOTS[q].name} reconhecido`;
    },
    reduce ? 20 : 950,
  );
  setTimeout(
    () => {
      if (q === 'colega') {
        const peer = peerForce || D.peers[S.contacts.length % D.peers.length];
        peerForce = null;
        const again = S.contacts.includes(peer);
        if (!again) S.contacts.unshift(peer);
        const c = takeNewComb();
        scanSheet(peerResult(peer, { again, c }));
        return;
      }
      if (q === 'recepcao') {
        if (S.credAt) {
          scanSheet(credResult());
          return;
        }
        S.credAt = D.now.time;
        const c = takeNewComb();
        rerender();
        openOverlay(Overlays.welcome(c), 'welcome');
        return;
      }
      const first = !S.credAt;
      if (first) S.credAt = D.now.time;
      const again = !!S.present[q];
      /* sem servidor, a segunda leitura já vale como saída (como no servidor sem a janela de horário) */
      if (again && tipoDe(byId(q) || {}).g !== 'camp') {
        if (!S.left[q]) S.left[q] = D.now.time;
        rerender();
        scanSheet(exitResult(q, { rated: !!S.ratings[q] }));
        return;
      }
      if (!again) S.present[q] = D.now.time;
      communityCheckin(q);
      const c = takeNewComb();
      rerender();
      if (!again && tipoDe(byId(q) || {}).g === 'camp' && byId(q)?.tournament) {
        openOverlay(Overlays.jogo(byId(q), c), 'welcome');
        return;
      }
      scanSheet(roomResult(q, { again, first, c }));
    },
    reduce ? 60 : 1500,
  );
}
/* Saída do cartão de resultado para a tela certa. */
function scanOpen(q) {
  closeOverlay(() => {
    if (q === 'colega') {
      if (top().s === 'network') rerender();
      else push('network');
      return;
    }
    if (q === 'credential') {
      push('credential');
      return;
    }
    if (S.tab !== 'home' && S.tab !== 'agenda') {
      S.tab = 'home';
      S.stacks.home = [{ s: 'home' }];
      show(build(top()), 'none');
    }
    const t = top();
    if (t.s === 'activity' && t.p && t.p.id === q) rerender();
    else push('activity', { id: q });
  });
}

/* ===== app/25-acoes-agenda.js ===== */
/* app/25-acoes-agenda.js · ações de agenda.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
ACOES['agendaLugar'] = (el, e, a) => {
  S.agendaLugar = null;
  rerender();
};

ACOES['day'] = (el, e, a) => {
  S.agendaDay = +el.dataset.day;
  rerender();
  vp.querySelector('.page .agenda-list')?.classList.add('swap');
};

ACOES['filter'] = (el, e, a) => {
  S.agendaFilter = el.dataset.f;
  rerender();
  vp.querySelector('.page .agenda-list')?.classList.add('swap');
};

ACOES['today'] = (el, e, a) => {
  S.todayOpen = !S.todayOpen;
  el.setAttribute('aria-expanded', S.todayOpen);
  el.closest('.today').classList.toggle('open', S.todayOpen);
};

/* "Programação" (atalho da home e aba de baixo) é sempre a lista completa; "Minha agenda" é o filtro de "Ver tudo" */
ACOES['programacao'] = (el, e, a) => {
  S.agendaFilter = 'all';
  switchTab('agenda', true);
};

/* ===== app/25-acoes-atividade.js ===== */
/* app/25-acoes-atividade.js · ações de atividade.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
ACOES['mat-abrir'] = (el, e, a) => {
  matAbrir({ url: el.dataset.url, kind: el.dataset.kind, name: el.dataset.name, meta: el.dataset.meta });
};

ACOES['mv-clone'] = (el, e, a) => {
  const comando = `git clone ${el.dataset.url}`;
  copiarTexto(comando).then((foi) => toast(foi ? 'Comando copiado' : comando));
};

ACOES['lermais'] = (el, e, a) => {
  el.classList.toggle('clamp');
};

ACOES['vote'] = (el, e, a) => {
  const k = el.dataset.q;
  if (S.votes.has(k)) S.votes.delete(k);
  else S.votes.add(k);
  rerender();
};

ACOES['ask'] = (el, e, a) => {
  openOverlay(Overlays.ask(el.dataset.id), 'ask');
  setTimeout(() => $('#qtext')?.focus({ preventScroll: true }), 480);
};

ACOES['rate'] = (el, e, a) => ACOES['avaliar'](el, e, a);
ACOES['rolar'] = (el) => {
  const alvo = $(el.dataset.alvo, el.closest('.page') || document);
  alvo?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
  if (alvo) {
    alvo.classList.remove('pisca');
    void alvo.offsetWidth;
    alvo.classList.add('pisca');
  }
};

ACOES['save'] = (el, e, a) => {
  const id = el.dataset.id;
  if (inscrito(byId(id))) {
    toast('Você está inscrito nesta atividade no SUAP');
    return;
  }
  if (comInscricao(byId(id))) {
    toast('A inscrição em minicurso é feita no SUAP');
    return;
  }
  if (API && S.auth)
    API[S.saved.has(id) ? 'del' : 'post'](`/api/eu/agenda/${encodeURIComponent(id)}`).catch((x) => {
      toast(x.message);
      if (S.saved.has(id)) S.saved.delete(id);
      else S.saved.add(id);
      rerender();
    });
  if (S.saved.has(id)) {
    S.saved.delete(id);
    toast('Removida dos salvos');
  } else {
    S.saved.add(id);
    const x = byId(id);
    const clash = D.sessions.some((o) => o.id !== id && S.saved.has(o.id) && o.day === x.day && o.time === x.time);
    toast(clash ? 'Salva. Há outra atividade neste horário' : 'Salva na sua agenda');
  }
  rerender();
};

/* ===== app/25-acoes-busca.js ===== */
/* app/25-acoes-busca.js · ações de busca.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
ACOES['finder'] = (el, e, a) => {
  S.finderMode = null;
  openOverlay(Overlays.finder(), 'finder');
  kbTrack(true);
  setTimeout(() => $('#fq')?.focus({ preventScroll: true }), 480);
};

ACOES['finderq'] = (el, e, a) => {
  const i = $('#fq');
  if (i) {
    i.value = el.dataset.q;
    S.finderMode = null;
    finderRender();
  }
};

ACOES['finderacts'] = (el, e, a) => {
  const i = $('#fq');
  S.finderMode = S.finderMode === 'acts' ? null : 'acts';
  if (i && S.finderMode) i.value = '';
  finderRender();
  if (S.finderMode) i?.blur();
};

ACOES['findergo'] = (el, e, a) => {
  if (e.target.closest('.fd-route') && el !== e.target.closest('.fd-route')) return;
  medir('search');
  const d = { ...el.dataset };
  if (d.k === 'act' && d.route) {
    const x = byId(d.id);
    if (x && x.floor !== undefined && x.floor !== null) Object.assign(d, { k: 'room', floor: x.floor, zone: x.zone });
  }
  closeOverlay(() => {
    if (d.k === 'act') {
      openActivity(d.id);
      return;
    }
    if (d.k === 'place' && d.route) {
      S.mapView = EVENT_PLACES.includes(d.id) ? 'evento' : 'campus';
      window.Campus3D.setMode(S.mapView);
      S.campusPlace = d.id;
      window.Campus3D.select(d.id);
      switchTab('map', true);
      setTimeout(
        () => {
          if (window.Campus3D.hasRoute(d.id)) window.Campus3D.route(d.id);
          else window.Campus3D.focus(d.id);
          rerender();
        },
        reduce ? 0 : 700,
      );
      return;
    }
    if (d.k === 'poi') {
      S.mapView = 'campus';
      S.campusPlace = null;
      window.Campus3D.setMode('campus');
      window.Campus3D.select(null);
      switchTab('map', true);
      setTimeout(
        () =>
          d.route && window.Campus3D.hasRoute(d.id) ? window.Campus3D.route(d.id) : window.Campus3D.focusPoi(d.id),
        reduce ? 0 : 700,
      );
      return;
    }
    if (d.k === 'place') {
      S.mapView = EVENT_PLACES.includes(d.id) ? 'evento' : 'campus';
      window.Campus3D.setMode(S.mapView);
      S.campusPlace = d.id;
      window.Campus3D.select(d.id);
      switchTab('map', true);
      setTimeout(() => window.Campus3D.focus(d.id), reduce ? 0 : 950);
      return;
    }
    S.mapView = 'bloco';
    S.mapFloor = +d.floor;
    S.mapZone = d.zone;
    S.mapRoute = true;
    S.pending = true;
    S.journeying = true;
    switchTab('map', true);
  });
};

/* ===== app/25-acoes-campeonatos.js ===== */
/* app/25-acoes-campeonatos.js · ações de campeonatos.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
ACOES['tourtab'] = (el, e, a) => {
  S.tourTab = el.dataset.k;
  rerender();
};

ACOES['tourround'] = (el, e, a) => {
  S.tourRound = el.dataset.k;
  rerender();
};

ACOES['tourform'] = (el, e, a) => {
  S.tourForm = el.dataset.v === '1' ? S.tourForm || {} : null;
  rerender();
};

ACOES['tourpick'] = (el, e, a) => {
  const nick = el.closest('form')?.querySelector('[name=nick]')?.value;
  S.tourForm = {
    ...(S.tourForm || {}),
    nick,
    [el.dataset.k]: el.dataset.k === 'level' ? +el.dataset.v : el.dataset.v,
  };
  rerender();
};

ACOES['tourleave'] = (el, e, a) => {
  const t = D.tournaments.find((x) => x.id === el.dataset.id);
  orgWrite((o) => {
    const stt = window.TOUR.state(t, o);
    const i = stt.players.findIndex((p) => p && p[4] === D.person.id);
    if (i < 0) return;
    stt.players[i] = null;
    o.torneios = { ...(o.torneios || {}), [t.id]: { ...((o.torneios || {})[t.id] || {}), players: stt.players } };
  });
  toast('Você saiu da chave');
  rerender();
};

ACOES['tourwatch'] = (el, e, a) => {
  const id = el.dataset.id;
  if (S.saved.has(id)) S.saved.delete(id);
  else S.saved.add(id);
  toast(S.saved.has(id) ? 'Adicionado à sua agenda' : 'Removido da sua agenda');
  rerender();
};

/* ===== app/25-acoes-comunidade.js ===== */
/* app/25-acoes-comunidade.js · ações de comunidade.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
ACOES['gallery-step'] = (el, e, a) => {
  const gallery = el.closest('.community-gallery');
  const track = $('.gallery-track', gallery);
  const index = Math.max(0, Math.min(track.children.length - 1, +el.dataset.index));
  track.scrollTo({
    left: track.children[index].offsetLeft - track.children[0].offsetLeft,
    behavior: reduce ? 'instant' : 'smooth',
  });
};

ACOES['community-mode'] = (el, e, a) => {
  const mode = ['feed', 'wall', 'saved', 'mentions', 'chat'].includes(el.dataset.v) ? el.dataset.v : 'feed';
  if (
    mode === 'mentions' &&
    !communityWrite((v) => {
      v.mentionSeen[String(D.person.id)] = communityMentionRows(v).map((row) => row.target);
    })
  )
    return;
  communityMode = mode;
  rerender();
};

ACOES['community-save'] = (el, e, a) => {
  if (!S.auth) return;
  const id = el.dataset.id;
  if (API) {
    pubSalvar(id);
    return;
  }
  const me = String(D.person.id);
  let adding = false;
  if (
    communityWrite((v) => {
      if (!communityPosts(v).some((p) => p.id === id)) throw new Error('Esta publicação não está mais disponível.');
      const ids = v.bookmarks[me] || [];
      adding = !ids.includes(id);
      v.bookmarks[me] = adding ? [...ids, id] : ids.filter((x) => x !== id);
    })
  ) {
    rerender();
    toast(adding ? 'Publicação salva' : 'Removida dos salvos');
  }
};

ACOES['community-photo-open'] = (el, e, a) => {
  galleryPositions[el.dataset.id] = +el.dataset.index;
  push('communityPost', { id: el.dataset.id });
};

ACOES['community-report'] = (el, e, a) => {
  communityReportOpen(el.dataset.target);
};

ACOES['community-insert-mention'] = (el, e, a) => {
  communityAddMention(document.getElementById(el.dataset.input), el.dataset.handle);
  el.closest('details')?.removeAttribute('open');
};

ACOES['community-mention-person'] = (el, e, a) => {
  if (!communityPode()) return;
  const person = communityPeople().find((p) => p.id === el.dataset.id);
  if (!person) return;
  communityDraft.post += `${communityDraft.post && !communityDraft.post.endsWith(' ') ? ' ' : ''}@${person.handle} `;
  push('communityCompose');
};

ACOES['community-mention-open'] = (el, e, a) => {
  const item = SOCIAL.find(communityRead(), el.dataset.target);
  if (!item) return;
  if (item.type === 'Mensagem') {
    communityMode = 'chat';
    rerender();
  } else push('communityPost', { id: item.postId });
};

ACOES['social-mod-filter'] = (el, e, a) => {
  if (canModerateCommunity()) {
    communityModFilter = el.dataset.filter;
    rerender();
  }
};

ACOES['social-mod'] = (el, e, a) => {
  if (!canModerateCommunity()) {
    toast('Esta ação é da organização.');
    return;
  }
  const note = el.closest('[data-mod-target]')?.querySelector('[data-mod-note]')?.value || '';
  if (API) {
    pubModerar(el.dataset.target, el.dataset.action, note);
    return;
  }
  if (communityWrite((v) => SOCIAL.moderate(v, el.dataset.target, el.dataset.action, D.person.name, note))) {
    rerender();
    toast('Revisão salva neste navegador');
  }
};

ACOES['community-compose'] = (el, e, a) => {
  if (!communityPode()) {
    toast('Leia o QR da recepção para participar.');
    return;
  }
  if (!communityDraft.post.trim() && !communityDraft.images.length && !communityDraft.activityManual)
    communityDraft.contextReady = false;
  push('communityCompose');
  if (el.dataset.photo) $('#community-image', vp.querySelector('.page:not(.leaving)'))?.click();
};

ACOES['community-remove-image'] = (el, e, a) => {
  communityDraft.images.splice(+el.dataset.index, 1);
  rerender();
};

ACOES['community-like'] = (el, e, a) => {
  if (!communityPode()) {
    toast('Leia o QR da recepção para participar.');
    return;
  }
  const id = el.dataset.id;
  if (API) {
    pubCurtir(id);
    return;
  }
  const me = String(D.person.id);
  if (
    communityWrite((v) => {
      if (!communityPosts(v).some((p) => p.id === id)) throw new Error('Esta publicação não está mais disponível.');
      const list = v.likes[id] || [];
      v.likes[id] = list.includes(me) ? list.filter((x) => x !== me) : [...list, me];
    })
  )
    rerender();
};

ACOES['community-delete'] = (el, e, a) => {
  if (!S.auth) return;
  if (API) {
    pubApagar(el.dataset.id);
    return;
  }
  if (communityWrite((v) => SOCIAL.removePost(v, el.dataset.id, communityAuthor(), canModerateCommunity()))) {
    if (top().s === 'communityPost') navBack();
    else rerender();
    toast('Publicação excluída');
  }
};

/* ===== app/25-acoes-entrada.js ===== */
/* app/25-acoes-entrada.js · ações de entrada.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* A página do SUAP (OAuth) é a entrada. Sem ela cadastrada, a matrícula e a senha abrem aqui mesmo. */
ACOES['suapoauth'] = (el, e, a) => {
  if (!API || LOGIN.modo === 'senha' || suapReserva || METODOS_SERVIDOR?.pagina === false) return lgSwap('suap');
  el.classList.add('loading');
  location.href = API.url('/api/auth/suap');
};

ACOES['googleoauth'] = (el, e, a) => {
  if (!API) return toast('Exemplo sem servidor: aqui abriria a conta Google.');
  el.classList.add('loading');
  location.href = API.url('/api/auth/google');
};

/* Microsoft, SIGAA e CAFe (app/rotas/entrada_externa.py) */
ACOES['externo'] = (el) => {
  const m = el.dataset.v;
  if (!API) return toast(`Exemplo sem servidor: aqui abriria a entrada pelo ${nomeExterno(m)}.`);
  el.classList.add('loading');
  location.href = API.url(`/api/auth/externo/${encodeURIComponent(m)}`);
};

/* Quem entrou por Google, e-mail ou outra forma liga a conta do SUAP depois (traz curso, matrícula e vínculo). */
ACOES['ligarsuap'] = (el) => {
  if (!API) return toast(`Exemplo sem servidor: aqui abriria a página do ${LOGIN.nome}.`);
  el.classList.add('loading');
  location.href = API.url('/api/auth/suap?ligar=1');
};

ACOES['lgmode'] = (el, e, a) => {
  suapReserva = false;
  lgSwap(el.dataset.v || null);
};

/* Entrar, criar conta ou pedir outra senha, sem perder o e-mail já digitado. */
ACOES['lgsenha'] = (el) => {
  const email = ($('#semail') || $('#gmail'))?.value;
  S.lgSenha = el.dataset.v || null;
  lgSwap(S.lgMode);
  const campo = $('#semail') || $('#gmail');
  if (campo && email) campo.value = email;
};

ACOES['lgenter'] = (el, e, a) => {
  lgOpenApp();
};

ACOES['lgredo'] = (el, e, a) => {
  lgPhys?.disarm?.();
  lgPending = null;
  Object.keys(D.person).forEach((k) => delete D.person[k]);
  Object.assign(D.person, DEMO_PERSON);
  store.del(SAVE_KEY);
  $('.lx-card', $('.login'))?.setAttribute('aria-hidden', 'true');
  $('.login')?.classList.remove('filled');
  lgSwap(S.lgMode);
  lgPhys?.kick(0, 0, -1.1, 1200);
};

ACOES['guestresume'] = (el, e, a) => {
  const g = guestSaved();
  if (g) {
    Object.keys(D.person).forEach((k) => delete D.person[k]);
    applyProfile(g);
    store.set(SAVE_KEY, g);
    lgFilled(g);
  }
};

ACOES['togglepwd'] = (el, e, a) => {
  const i = $('#pwd');
  i.type = i.type === 'password' ? 'text' : 'password';
};

/* O evento pede a matrícula uma vez a quem entrou sem ela, como pelo Google (marca.json, login.pedirMatricula). */
function pedirMatricula(pm) {
  openOverlay(
    `<form class="org-card" data-form="matricula">
    <h2>Qual é a sua ${esc((pm.rotulo || 'Matrícula').toLowerCase())}?</h2>
    <p>O ${esc(EVT)} usa para o certificado e a presença. Só pedimos uma vez.</p>
    <label>${esc(pm.rotulo || 'Matrícula')}<input name="matricula" required maxlength="40" inputmode="text" autocapitalize="none" autocomplete="off"></label>
    <button class="btn primary" type="submit">Salvar</button>
    <p role="status"></p><button class="btn soft" type="button" data-act="closeov">Depois</button></form>`,
    'manual',
  );
}

/* ===== app/25-acoes-leitor-qr.js ===== */
/* app/25-acoes-leitor-qr.js · ações de leitor qr.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
ACOES['scan'] = (el, e, a) => {
  monitorLe = null;
  openOverlay(Overlays.scan(el.dataset.mode || 'ler'), 'scan');
  if ((el.dataset.mode || 'ler') === 'ler') setTimeout(camStart, 350);
};

ACOES['camstart'] = (el, e, a) => {
  camStart();
};

ACOES['scanmode'] = (el, e, a) => {
  const r = $('.scanner', ov);
  if (r.dataset.busy) return;
  r.dataset.mode = el.dataset.v;
  $('.scan-seg', ov).style.setProperty('--k', el.dataset.v === 'meu' ? 1 : 0);
};

ACOES['torch'] = (el, e, a) => {
  const r = $('.scanner', ov);
  const on = r.classList.toggle('torch');
  el.setAttribute('aria-pressed', on);
};

let ultimoToqueCracha = null;
function toqueNoCracha(el) {
  const agora = performance.now();
  const duplo = ultimoToqueCracha?.el === el && agora - ultimoToqueCracha.quando < 450;
  ultimoToqueCracha = duplo ? null : { el, quando: agora };
  if (duplo) {
    monitorLe = null;
    openOverlay(Overlays.scan('meu'), 'scan');
  }
  return duplo;
}
ACOES['perfil-qr'] = (el) => toqueNoCracha(el);
ACOES['flip'] = (el, e, a) => {
  if (toqueNoCracha(el)) return;
  el.classList.toggle('flipped');
  el.classList.remove('hint');
  S.flipSeen = true;
  buzz(8);
};

ACOES['demo'] = (el, e, a) => {
  Object.assign(D.person, DEMO_PERSON);
  lgFilled({ ...DEMO_PERSON });
};

ACOES['scanask'] = (el, e, a) => {
  const q = el.dataset.q;
  scanOpen(q);
  setTimeout(() => {
    openOverlay(Overlays.ask(q), 'ask');
    setTimeout(() => $('#qtext')?.focus({ preventScroll: true }), 480);
  }, 650);
};

ACOES['colega-teste'] = (el, e, a) => {
  if (!canDebugQr()) return;
  peerForce = D.peers.find((x) => x.card) || null;
  scanResult('colega');
};

ACOES['simulate'] = (el, e, a) => {
  if (!canDebugQr()) return;
  if (API) demoQr(el.dataset.q);
  else demoHit('etal:' + el.dataset.q);
};

ACOES['scanopen'] = (el, e, a) => {
  scanOpen(el.dataset.q);
};

ACOES['scanagain'] = (el, e, a) => {
  scanAgain();
};

/* ===== app/25-acoes-lembretes-e-pwa.js ===== */
/* app/25-acoes-lembretes-e-pwa.js · ações de lembretes e pwa.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
ACOES['remind'] = (el, e, a) => {
  const id = el.dataset.id;
  const on = !S.reminders.has(id);
  const x = byId(id);
  if (on) {
    S.reminders.add(id);
    medir('lembrete_ativado', { atividade: id });
  } else {
    S.reminders.delete(id);
    remFired.delete(id);
  }
  prefs.set(REM_KEY, JSON.stringify([...S.reminders]));
  if (on)
    askNotify().then(() => {
      rerender();
      toast(`Lembrete às ${hhmm(toMin(x.time) - LEAD)} de ${dayOf(x.day).week.toLowerCase()}, ${x.day}`);
      checkReminders();
    });
  else {
    rerender();
    toast('Lembrete desligado');
  }
};

ACOES['remindtest'] = (el, e, a) => {
  deliver(byId(el.dataset.id), true);
};

ACOES['install'] = (el, e, a) => {
  installApp();
};

ACOES['instalar-fechar'] = (el, e, a) => {
  prefs.set('etal-instalar-oculto', '1');
  el.closest('.instalar')?.remove();
  toast('Dá para instalar depois em Perfil');
};

/* Atualizar: tela de carregamento na hora e a página recarrega com a versão nova. Se o aviso da troca de versão não
   chegar (a versão nova já assumiu noutra aba, ou foi descartada), em 4 s a cópia antiga do app sai do aparelho e a
   página recarrega pela rede: o botão nunca fica sem efeito. */
ACOES['update'] = (el, e, a) => {
  if (PWA.updating) return;
  PWA.updating = true;
  atualizandoTela();
  const recarregarDoZero = async () => {
    try {
      await PWA.reg?.update();
      const ks = await caches.keys();
      await Promise.all(ks.filter((k) => k.startsWith(EVENTO.cache)).map((k) => caches.delete(k)));
    } catch (_) {
      /* segue para o recarregamento */
    }
    location.reload();
  };
  setTimeout(recarregarDoZero, 4000);
  if (PWA.waiting && PWA.waiting.state !== 'redundant') PWA.waiting.postMessage({ type: 'skip' });
  else recarregarDoZero();
};
function atualizandoTela() {
  if ($('.atualizando')) return;
  const t = document.createElement('div');
  t.className = 'atualizando';
  t.setAttribute('role', 'status');
  t.innerHTML = `${mark('mark')}<i class="spin"></i><b>Atualizando o app…</b><small>Leva só alguns segundos.</small>`;
  (document.getElementById('device') || document.body).appendChild(t);
}

/* ===== app/25-acoes-mapa.js ===== */
/* app/25-acoes-mapa.js · ações de mapa.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
ACOES['nadicmap'] = (el, e, a) => {
  S.mapView = 'campus';
  S.campusPlace = 'predio-nadic';
  window.Campus3D.setMode('campus');
  window.Campus3D.select('predio-nadic');
  switchTab('map', true);
  setTimeout(() => window.Campus3D.focus('predio-nadic'), reduce ? 0 : 500);
};

ACOES['mapview'] = (el, e, a) => {
  if (S.mapView !== el.dataset.v) {
    navMark('view');
    S.journeying = false;
    S.mapView = el.dataset.v;
    if (S.mapView === 'bloco') {
      S.mapFloor = window.Campus3D.isFlat() ? 0 : null;
      S.mapZone = null;
      S.mapRoute = false;
    } else {
      S.campusPlace = null;
      window.Campus3D.clearRoute();
    }
    rerender();
  }
};

ACOES['place'] = (el, e, a) => {
  navMark('place');
  S.campusPlace = el.dataset.id;
  window.Campus3D.select(S.campusPlace);
  rerender();
  window.Campus3D.focus(S.campusPlace);
};

ACOES['placeclose'] = (el, e, a) => {
  if (navTag() === 'place') {
    navBack();
    return;
  }
  S.campusPlace = null;
  window.Campus3D.select(null);
  window.Campus3D.clearRoute();
  rerender();
  window.Campus3D.fitAll();
};

ACOES['placeroute'] = (el, e, a) => {
  window.Campus3D.route(el.dataset.id);
  rerender();
};

ACOES['enterbloco'] = (el, e, a) => {
  navMark('bloco');
  S.mapView = 'bloco';
  S.mapFloor = window.Campus3D.isFlat() ? 0 : null;
  S.mapZone = null;
  S.mapRoute = false;
  S.campusPlace = null;
  window.Campus3D.select(null);
  window.Campus3D.clearRoute();
  rerender();
};

ACOES['cam'] = (el, e, a) => {
  const v = el.dataset.v;
  const C = window.Campus3D;
  if (v === 'in') C.zoom(1.4);
  else if (v === 'out') C.zoom(0.72);
  else if (v === 'rot') C.rotate(45);
  else C.fit();
};

ACOES['mapanovo'] = (el, e, a) => {
  abrirMapaNovo(null, null, () => toast('Você está no mapa leve.'));
};

ACOES['openmap'] = (el, e, a) => {
  const fl = +el.dataset.floor,
    z = el.dataset.zone;
  const legacy = () => {
    S.mapView = 'bloco';
    S.mapFloor = fl;
    S.mapZone = z;
    S.mapRoute = true;
    S.pending = true;
    S.journeying = true;
    switchTab('map', true);
  };
  if (!abrirMapaNovo(fl, z, legacy)) legacy();
};

ACOES['palco'] = (el, e, a) => {
  palcoEnviar({ mode: el.dataset.mode });
};

ACOES['openplace'] = (el, e, a) => {
  S.mapView = 'evento';
  S.campusPlace = el.dataset.id;
  S.mapPlace = el.dataset.id; // o mapa 3D foca o prédio ao abrir
  window.Campus3D.setMode('evento');
  window.Campus3D.select(el.dataset.id);
  switchTab('map', true);
  setTimeout(
    () => {
      window.Campus3D.select(el.dataset.id);
      window.Campus3D.focus(el.dataset.id);
      window.Campus3D.route(el.dataset.id);
    },
    reduce ? 0 : 450,
  );
};

ACOES['floorsel'] = (el, e, a) => {
  const v = el.dataset.v;
  const C = window.Campus3D;
  navMark('floor');
  S.mapZone = null;
  S.mapRoute = false;
  S.journeying = false;
  S.mapFloor = v === 'all' ? null : +v;
  rerender();
  if (v === 'all' && C.isFlat()) C.setFlat(false);
  rerender();
  if (v === 'all') C.openStack();
  else C.goFloor(+v);
};

ACOES['zoneclose'] = (el, e, a) => {
  if (navTag() === 'room') {
    navBack();
    return;
  }
  S.mapZone = null;
  S.mapRoute = false;
  rerender();
  window.Campus3D.room(S.mapFloor, null);
};

ACOES['roomroute'] = (el, e, a) => {
  if (
    abrirMapaNovo(S.mapFloor, S.mapZone, () => {
      S.mapRoute = true;
      S.journeying = true;
      rerender();
      runJourney();
    })
  )
    return;
  navMark('route');
  S.mapRoute = true;
  S.journeying = true;
  rerender();
  runJourney();
};

ACOES['via'] = (el, e, a) => {
  S.mapVia = el.dataset.v;
  S.mapRoute = true;
  S.journeying = true;
  rerender();
  runJourney();
};

/* ===== app/25-acoes-navegacao.js ===== */
/* app/25-acoes-navegacao.js · ações de navegacao.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
ACOES['back'] = (el, e, a) => {
  if (navTag() === 'screen' || S.stacks[S.tab].length < 2) navBack();
  else if (!busy) {
    navMark('tab');
    S.stacks[S.tab].pop();
    show(build(top()), 'pop');
  }
};

ACOES['tab'] = (el, e, a) => {
  if (el.dataset.tab === 'map' && S.tab !== 'map' && soonRoute()) return;
  if (el.dataset.tab === 'agenda' && S.tab !== 'agenda') S.agendaFilter = 'all';
  switchTab(el.dataset.tab);
};

ACOES['link'] = (el, e, a) => {
  window.open(el.dataset.url, '_blank', 'noopener');
};

ACOES['closeov'] = (el, e, a) => {
  closeOverlay(
    el.dataset.then ? () => push(el.dataset.then, el.dataset.thenId ? { id: el.dataset.thenId } : undefined) : null,
  );
};

ACOES['share'] = (el, e, a) => {
  openOverlay(Overlays.share(el.dataset.id), 'share');
};

ACOES['compartilhar'] = (el) => {
  if (navigator.share) navigator.share({ url: linkAtividade(el.dataset.id) }).catch(() => {});
  else $('.shortlink button', ov).click();
};

ACOES['copy'] = (el, e, a) => {
  const txt = el.dataset.text;
  copiarTexto(txt).then((foi) => {
    if (!foi) return toast(txt);
    el.querySelector('span').textContent = 'Copiado';
    el.classList.add('done');
  });
};

ACOES['toast'] = (el, e, a) => {
  toast(el.dataset.msg);
};

/* ===== app/25-acoes-organizacao.js ===== */
/* app/25-acoes-organizacao.js · ações de organizacao.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
ACOES['oq-abrir'] = (el, e, a) => {
  if (API && leCracha()) {
    const id = oqItens[+el.dataset.i]?.id;
    location.assign(`telao.html${id ? `?atividade=${encodeURIComponent(id)}` : ''}`);
    return;
  }
  openOverlay(
    `<div class="oq-full" role="dialog" aria-label="QR Code em tela cheia"><span class="oq-n"></span><button class="oq-x" data-act="closeov" aria-label="Fechar">${ic('x')}</button><div class="oq-qr"></div><b class="oq-t"></b><small class="oq-w"></small><div class="oq-acoes">${M.presenca?.monitorLe !== false ? `<button class="btn primary" data-act="oq-monitor">${ic('qr')}Ler QR do crachá</button>` : ''}${API ? '<button class="btn soft" data-act="oq-manual">Digitar matrícula</button>' : ''}</div><div class="oq-nav"><button data-act="oq-ant" aria-label="Anterior">${ic('back')}</button><button class="oq-baixar" data-act="oq-baixar">${ic('download')}Baixar imagem</button><button data-act="oq-prox" aria-label="Próximo">${ic('chev')}</button></div></div>`,
    'qrfull',
  );
  oqTela(+el.dataset.i);
  {
    const f = $('.oq-full', ov);
    let x0 = null;
    f.addEventListener(
      'touchstart',
      (e) => {
        x0 = e.touches[0].clientX;
      },
      { passive: true },
    );
    f.addEventListener('touchend', (e) => {
      if (x0 === null) return;
      const d = e.changedTouches[0].clientX - x0;
      if (Math.abs(d) > 50) oqTela(oqI + (d < 0 ? 1 : -1));
      x0 = null;
    });
  }
};

/* O monitor lê o QR do crachá de cada participante (marca.json, presenca.monitorLe): a câmera fica aberta e cada
   crachá lido registra a presença na atividade deste QR. */
ACOES['oq-monitor'] = () => {
  const q = oqItens[oqI];
  if (!q) return;
  closeOverlay(() => {
    monitorLe = { id: q.id || null, title: q.title };
    openOverlay(Overlays.scan('ler'), 'scan');
    setTimeout(camStart, 350);
  });
};

ACOES['oq-manual'] = (el) => {
  const q = oqItens[el.dataset.i === undefined ? oqI : Number(el.dataset.i)];
  if (!API || !q) return;
  openOverlay(
    `<form class="org-card" data-form="oq-manual" data-atividade="${esc(q.id || '')}">
    <h2>${esc(q.title)}</h2><p>${esc(oqOnde(q))}</p>
    <label>Matrícula ou e-mail<input name="pessoa" required maxlength="254" autocapitalize="none" autocomplete="off"></label>
    <button class="btn primary" type="submit">${q.id ? 'Confirmar presença' : 'Confirmar credenciamento'}</button>
    <p role="status"></p><button class="btn soft" type="button" data-act="closeov">Fechar</button></form>`,
    'manual',
  );
};

ACOES['oq-ant'] = (el, e, a) => {
  oqTela(oqI - 1);
};

ACOES['oq-prox'] = (el, e, a) => {
  oqTela(oqI + 1);
};

ACOES['oq-baixar'] = async (el) => {
  const q = oqItens[oqI];
  if (!q) return;
  el.disabled = true;
  try {
    await oqBaixar(q);
    toast('Imagem do QR baixada');
  } catch (_) {
    toast('Não foi possível gerar a imagem.');
  }
  el.disabled = false;
};

/* Uma imagem por QR, em sequência (o navegador pode pedir para permitir vários downloads). */
ACOES['oq-baixar-todos'] = async (el) => {
  if (!oqItens.length) return;
  el.disabled = true;
  try {
    for (const q of oqItens) {
      await oqBaixar(q);
      await new Promise((r) => setTimeout(r, 350));
    }
    toast(`${oqItens.length} imagens baixadas`);
  } catch (_) {
    toast('Não foi possível gerar as imagens.');
  }
  el.disabled = false;
};

ACOES['orgres'] = (el, e, a) => {
  torneioSalvar(el.dataset.t, (T) => {
    const k = el.dataset.k;
    const w = el.dataset.w === '' ? null : +el.dataset.w;
    /* mudar uma partida desfaz as que dependem dela */
    const depois = k[0] === 'q' ? [`s${Math.floor(+k[1] / 2)}`, 'f'] : k[0] === 's' ? ['f'] : [];
    depois.forEach((d) => delete T.res[d]);
    if (w === null) delete T.res[k];
    else T.res[k] = w;
  });
  rerender();
  toast(el.dataset.w === '' ? 'Resultado desfeito' : 'Resultado salvo');
};

ACOES['orgopen'] = (el, e, a) => {
  torneioSalvar(el.dataset.t, (T) => {
    T.open = !T.open;
  });
  rerender();
};

ACOES['orgrmjog'] = (el, e, a) => {
  torneioSalvar(el.dataset.t, (T) => {
    T.players[+el.dataset.i] = null;
  });
  rerender();
  toast('Jogador fora da chave');
};

ACOES['equipe-tirar'] = (el) => {
  el.disabled = true;
  API.del(`/api/org/equipe/${encodeURIComponent(el.dataset.id)}`)
    .then((r) => {
      equipeApp = r.membros;
      rerender();
      toast('Acesso retirado');
    })
    .catch((x) => {
      el.disabled = false;
      toast(x.message);
    });
};

/* ===== app/25-acoes-perfil.js ===== */
/* app/25-acoes-perfil.js · ações de perfil.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
ACOES['profile-edit'] = (el, e, a) => {
  profileEditOpen();
};

ACOES['cartao-pular'] = (el, e, a) => {
  cardSkip();
  navBack();
  toast('Tudo bem! Dá para completar depois em Perfil.');
};

ACOES['profile-preset'] = (el, e, a) => {
  profileEditDraft.photo = PROFILE_AVATARS[+el.dataset.index];
  profileEditRefresh();
};

ACOES['profile-remove-photo'] = (el, e, a) => {
  profileEditDraft.photo = null;
  profileEditRefresh();
};

ACOES['retro'] = (el, e, a) => {
  retroOpen(false);
};

ACOES['retrodemo'] = (el, e, a) => {
  closeOverlay(() => retroOpen(true));
};

ACOES['retroprev'] = (el, e, a) => {
  retroShow(retro.i - 1);
};

ACOES['retronext'] = (el, e, a) => {
  retroShow(retro.i + 1);
};

ACOES['retroclose'] = (el, e, a) => {
  closeOverlay();
};

ACOES['retrosalvar'] = async (botao) => {
  const story = botao.closest('.re-participacao');
  if (!story || botao.disabled) return;
  const atual = retro;
  clearTimeout(atual.t);
  botao.disabled = true;
  try {
    const imagem = await window.htmlToImage.toBlob(story, {
      pixelRatio: 2,
      skipFonts: true,
      filter: (el) => !el.classList?.contains('re-salvar'),
      style: { position: 'relative', inset: 'auto', margin: '0' },
    });
    if (!imagem) throw new Error();
    baixarArquivo(imagem, 'minha-participacao-etal.png');
  } catch (_) {
    toast('Não foi possível salvar a imagem. Tente novamente.');
  } finally {
    botao.disabled = false;
    if (atual === retro && story.isConnected && !reduce) retro.t = setTimeout(() => retroShow(retro.i + 1), RETRO_MS);
  }
};
ACOES['retroshare'] = (el, e, a) => {
  const text = retro.text;
  if (navigator.share) {
    navigator.share({ title: `Meu ${EVT}`, text }).catch(() => {});
    return;
  }
  copiarTexto(text).then((foi) => toast(foi ? 'Texto copiado para compartilhar' : 'Não deu para copiar o texto'));
};

/* Compartilha a imagem da colmeia; onde o navegador não compartilha arquivos, a imagem é baixada. */
ACOES['colmeia-compartilhar'] = async (botao) => {
  if (botao.disabled) return;
  botao.disabled = true;
  const nome = 'minha-colmeia-etal.png';
  let blob = null;
  try {
    blob = await colmeiaImagem();
    const arquivo = new File([blob], nome, { type: 'image/png' });
    const text = `Minha colmeia no ${D.event?.name || EVT}: ${combEarned().length} de ${combLista().length} favos.`;
    if (navigator.canShare?.({ files: [arquivo] })) {
      await navigator.share({ files: [arquivo], title: `Minha colmeia no ${EVT}`, text });
    } else {
      baixarArquivo(blob, nome);
      toast('Imagem da colmeia salva');
    }
  } catch (e) {
    if (e?.name === 'AbortError') return;
    if (blob) {
      baixarArquivo(blob, nome);
      toast('Imagem da colmeia salva');
    } else toast('Não foi possível gerar a imagem. Tente novamente.');
  } finally {
    botao.disabled = false;
  }
};

ACOES['mine'] = (el, e, a) => {
  S.agendaFilter = 'saved';
  switchTab('agenda', true);
};

ACOES['logout'] = (el, e, a) => {
  suapSummary = null;
  {
    if (API) API.post('/api/auth/sair').catch(() => {});
    const n = navUndo.length;
    navUndo.length = 0;
    if (n) {
      navSkip += 1;
      history.go(-n);
    }
  }
  S = fresh();
  Object.assign(communityDraft, {
    post: '',
    message: '',
    comments: {},
    images: [],
    activity: '',
    day: D.now.day,
    tag: 'No evento',
    contextReady: false,
    activityManual: false,
  });
  communityMode = 'feed';
  store.del(SAVE_KEY);
  Object.keys(D.person).forEach((k) => delete D.person[k]);
  Object.assign(D.person, DEMO_PERSON);
  vp.innerHTML = '';
  show(build({ s: 'login' }), 'fade');
};

/* ===== app/25-acoes-personalizacao.js ===== */
/* app/25-acoes-personalizacao.js · ações de personalizacao.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
ACOES['ui'] = (el, e, a) => {
  UI[el.dataset.k] = el.dataset.v;
  uiSave();
  applyUI();
  if (el.dataset.k === 'view') window.Campus3D.setFlat(el.dataset.v === '2d');
  rerender();
};

ACOES['theme'] = (el, e, a) => {
  UI.theme = el.dataset.v;
  UI.accent = null;
  uiSave();
  applyUI();
  rerender();
};

ACOES['accent'] = (el, e, a) => {
  UI.accent = el.dataset.v;
  uiSave();
  applyUI();
  rerender();
};

ACOES['uifps'] = (el, e, a) => {
  UI.fps = !UI.fps;
  uiSave();
  rerender();
};

ACOES['uimaphour'] = (el, e, a) => {
  UI.mapHour = !UI.mapHour;
  uiSave();
  syncMapHour();
  if (el.closest('.map-cfg')) {
    el.classList.toggle('on', UI.mapHour);
    el.setAttribute('aria-pressed', UI.mapHour);
  } else rerender();
};

ACOES['mapcfg'] = (el, e, a) => {
  const p = el.closest('.map-screen, .page, body').querySelector('.map-cfg');
  const open = !p.classList.contains('open');
  p.classList.toggle('open', open);
  el.setAttribute('aria-expanded', open);
};

ACOES['maplayer'] = (el, e, a) => {
  const k = el.dataset.k;
  UI.layers[k] = !UI.layers[k];
  uiSave();
  window.Campus3D.setLayers(UI.layers);
  el.classList.toggle('on', UI.layers[k]);
  el.setAttribute('aria-pressed', UI.layers[k]);
};

ACOES['perfrun'] = (el, e, a) => {
  perfRun();
};

ACOES['perfuse'] = (el, e, a) => {
  window.Campus3D.setQuality(el.dataset.v);
  rerender();
  toast(`Em uso: ${TIER_LABEL[el.dataset.v]}`);
};

ACOES['hudcycle'] = (el, e, a) => {
  const list = window.Campus3D.tiers();
  const cur = window.Campus3D.quality().tier;
  const next = list[(list.indexOf(cur) + 1) % list.length];
  window.Campus3D.setQuality(next);
  rerender();
  toast(TIER_LABEL[next]);
};

ACOES['uisky'] = (el, e, a) => {
  UI.sky = !UI.sky;
  uiSave();
  rerender();
};

ACOES['uihome'] = (el, e, a) => {
  UI.home[el.dataset.k] = !UI.home[el.dataset.k];
  uiSave();
  rerender();
};

ACOES['quality'] = (el, e, a) => {
  window.Campus3D.setQuality(el.dataset.v);
  rerender();
};

ACOES['uireset'] = (el, e, a) => {
  UI = JSON.parse(JSON.stringify(UI_DEFAULT));
  uiSave();
  applyUI();
  window.Campus3D.setQuality('auto');
  window.Campus3D.setFlat(false);
  rerender();
  toast('Padrão restaurado');
};

ACOES['skycycle'] = (el, e, a) => {
  const seq = [6.5, 14 + 2 / 60, 18, 20.5];
  const n = seq.find((v) => v > skyHour + 0.1);
  skyTo(n === undefined ? seq[0] : n);
};

ACOES['tema'] = (el, e, a) => {
  UI.mode = isDark() ? 'claro' : 'escuro';
  uiSave();
  applyUI();
  rerender();
};

ACOES['dim'] = (el, e, a) => {
  const C = window.Campus3D;
  const f = el.dataset.v === '2d';
  if (f === C.isFlat()) return;
  C.setFlat(f);
  if (f && S.mapView === 'bloco' && S.mapFloor === null) {
    S.mapFloor = 0;
    rerender();
    C.goFloor(0);
  } else rerender();
};

/* ===== app/25-acoes.js ===== */
/* app/25-acoes.js · despachante das ações (data-act).
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act],[data-go]');
  if (!el || !device.contains(el)) return;
  if (el.closest('form') && el.type === 'submit') return;
  const a = el.dataset.act;
  if (el.dataset.go && !a) {
    e.stopPropagation();
    push(el.dataset.go, el.dataset.id ? { id: el.dataset.id } : undefined);
    return;
  }
  e.stopPropagation();
  ACOES[a]?.(el, e, a);
});

/* ===== app/26-formularios-e-toque.js ===== */
/* app/26-formularios-e-toque.js · formulários, entrada, toque e teclado.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */

document.addEventListener('submit', async (e) => {
  if (e.target.dataset.form === 'cadastro-evento-suap') {
    e.preventDefault();
    const form = e.target;
    const button = form.querySelector('button[type=submit]');
    if (button.disabled) return;
    button.disabled = true;
    const cadastro = S.cadastroSuap;
    try {
      await API.put('/api/eu/cadastro-evento-suap', Object.fromEntries(new FormData(form)));
      if (S.cadastroSuap === cadastro) {
        cadastro.enviado = true;
        rerender();
      }
    } catch (err) {
      form.querySelector('[role=status]').textContent = err.message || 'Não foi possível enviar. Tente novamente.';
    } finally {
      button.disabled = false;
    }
    return;
  }
  if (e.target.dataset.form === 'matricula') {
    e.preventDefault();
    const f = e.target;
    const valor = f.elements.matricula.value.trim();
    const msg = f.querySelector('[role=status]');
    if (!/^[0-9A-Za-z./-]{3,40}$/.test(valor)) {
      msg.textContent = 'Digite a matrícula como está na carteirinha, sem espaços.';
      return;
    }
    const btn = f.querySelector('[type=submit]');
    if (btn.disabled) return;
    btn.disabled = true;
    try {
      if (API) await API.put('/api/eu/matricula', { matricula: valor });
      closeOverlay();
      toast('Matrícula salva.');
    } catch (x) {
      msg.textContent = x.message;
    } finally {
      btn.disabled = false;
    }
    return;
  }
  if (e.target.dataset.form === 'oq-manual') {
    e.preventDefault();
    const f = e.target,
      pessoa = f.elements.pessoa.value.trim();
    const msg = f.querySelector('[role=status]');
    if (!pessoa || /[\s,;]/.test(pessoa)) {
      msg.textContent = 'Informe uma matrícula ou um e-mail.';
      return;
    }
    const btn = f.querySelector('[type=submit]');
    if (btn.disabled) return;
    btn.disabled = true;
    try {
      const r = await API.post('/api/org/presenca-manual', { atividade: f.dataset.atividade || null, pessoas: pessoa });
      msg.textContent = r.nao_encontradas.length
        ? 'Pessoa não encontrada. Confira a matrícula ou o e-mail.'
        : r.ja_tinham.length
          ? 'Já registrado para ' + r.ja_tinham[0] + '.'
          : 'Registro confirmado para ' + r.lancadas[0] + '.';
      if (!r.nao_encontradas.length) f.reset();
    } catch (x) {
      msg.textContent = x.message;
    } finally {
      btn.disabled = false;
    }
    return;
  }
  if (e.target.dataset.form === 'community-report') {
    e.preventDefault();
    if (!communityPode()) {
      toast('Leia o QR Code da recepção para participar.');
      return;
    }
    const data = new FormData(e.target);
    const target = e.target.dataset.target;
    if (API) {
      pubDenunciar(target, String(data.get('reason') || ''), String(data.get('detail') || ''));
      return;
    }
    if (
      communityWrite((v) =>
        SOCIAL.report(v, target, communityAuthor(), String(data.get('reason') || ''), String(data.get('detail') || '')),
      )
    )
      closeOverlay(() => toast('Denúncia registrada para revisão'));
    return;
  }

  if (e.target.dataset.form === 'profile-edit') {
    e.preventDefault();
    if (profilePhotoBusy || !profileEditDraft) return;
    const name = String(new FormData(e.target).get('name') || '')
      .trim()
      .replace(/\s+/g, ' ');
    if (!name) {
      toast('Informe o nome que quer exibir.');
      return;
    }
    const words = name.split(' ');
    const edited = {
      name,
      first: words[0],
      initials: (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase(),
      photo: profileEditDraft.photo,
    };
    try {
      localStorage.setItem(profileLocalKey(D.person.id), JSON.stringify(edited));
    } catch (_) {
      toast('Não foi possível salvar. Libere espaço no navegador.');
      return;
    }
    /* com servidor, nome e foto vão para lá (os colegas veem nas publicações e na busca, e vale em outro aparelho); só
       fecha quando o servidor confirma, e com a foto isso pode levar uns segundos */
    if (API && (S.auth || lgPending)) {
      const botao = e.target.querySelector('button[type="submit"]');
      if (botao?.disabled) return;
      const rotulo = botao?.innerHTML;
      if (botao) {
        botao.disabled = true;
        botao.innerHTML = '<i class="spin" style="display:block"></i>Salvando…';
      }
      try {
        await API.put('/api/eu/visual', { nome: name, foto: edited.photo || null });
      } catch (x) {
        toast(`Não salvou: ${erroDeEnvio(x)} Tente de novo.`);
        return;
      } finally {
        if (botao?.isConnected) {
          botao.disabled = false;
          botao.innerHTML = rotulo;
        }
      }
    }
    const onBadge = !!$('.login.filled');
    Object.assign(D.person, edited);
    store.set(SAVE_KEY, { ...D.person });
    const guest = guestSaved();
    if (guest && String(guest.id) === String(D.person.id))
      prefs.set('etal-visitante', JSON.stringify({ ...guest, ...edited }));
    if (lgPending) {
      Object.assign(lgPending, edited);
      lgPhys?.disarm?.();
    }
    closeOverlay(() => {
      if (onBadge) {
        $('.bx-face.filled', $('.login')).innerHTML = badgeFace(lgPending);
        $('[data-live="hello"]').textContent = `Tudo certo, ${D.person.first}!`;
      } else if (top().s === 'cartao') {
        /* na edição do perfil: troca só a foto e o nome, sem perder o que foi digitado no resto do formulário */
        const pg = vp.querySelector('.page:not(.leaving)');
        const eu = $('.ct-eu', pg);
        if (eu) eu.outerHTML = cartaoEu();
        $('[data-form="cartao"]', pg)?.dispatchEvent(new Event('input'));
        mapaFixoEnviar('etal:mapa:sincronizar', {});
      } else {
        rerender();
        mapaFixoEnviar('etal:mapa:sincronizar', {});
      }
      toast(API && (S.auth || lgPending) ? 'Perfil atualizado' : 'Perfil atualizado neste aparelho');
    });
    return;
  }

  if (['community-post', 'community-message', 'community-comment'].includes(e.target.dataset.form)) {
    e.preventDefault();
    if (!S.auth || (e.target.dataset.form !== 'community-message' && !communityPode())) {
      toast('Leia o QR da recepção para participar.');
      return;
    }
    if (communityImageBusy && e.target.dataset.form === 'community-post') {
      toast('Aguarde a foto terminar de carregar.');
      return;
    }
    const f = e.target;
    const kind = f.dataset.form;
    const data = new FormData(f);
    const text = String(data.get('text') || '')
      .trim()
      .slice(0, kind === 'community-post' ? 2000 : 1000);
    if (!text && !(kind === 'community-post' && communityDraft.images.length)) {
      toast('Escreva algo para compartilhar.');
      return;
    }
    if (API) {
      pubEnviar(kind, text, f.dataset.id).then((ok) => {
        if (ok) communityLimparRascunho(kind, f.dataset.id, 'Publicado');
      });
      return;
    }
    const item = {
      ...communityAuthor(),
      handle: communityPeople().find((p) => p.id === String(D.person.id))?.handle,
      id: SOCIAL.uid(),
      created: Date.now(),
      text,
      mentions: communityMentions(text).map((p) => p.id),
    };
    const saved = communityWrite((v) => {
      if (kind === 'community-post')
        v.posts.unshift({
          ...item,
          activity: byId(communityDraft.activity)?.id || null,
          day:
            byId(communityDraft.activity)?.day ||
            (D.days.some((d) => d.day === +communityDraft.day) ? +communityDraft.day : D.now.day),
          tag: communityDraft.tag,
          images: communityDraft.images.map((img) => ({ ...img })),
        });
      else if (kind === 'community-message') v.messages.push(item);
      else {
        if (!communityPosts(v).some((p) => p.id === f.dataset.id))
          throw new Error('Esta publicação não está mais disponível.');
        (v.comments[f.dataset.id] ||= []).push(item);
      }
    });
    if (saved) communityLimparRascunho(kind, f.dataset.id, 'Publicação salva neste aparelho');
    return;
  }
  if (e.target.dataset.form === 'tourjoin') {
    e.preventDefault();
    const t = D.tournaments.find((x) => x.id === e.target.dataset.id);
    const f = S.tourForm || {};
    const nick = String(new FormData(e.target).get('nick') || '')
      .trim()
      .slice(0, 14);
    if (!nick) return;
    let ok = false;
    orgWrite((o) => {
      const stt = window.TOUR.state(t, o);
      const i = stt.players.indexOf(null);
      if (i < 0 || !stt.open || stt.players.some((p) => p && p[4] === D.person.id)) return;
      const pick = f.pick && f.pick !== t.picks[t.picks.length - 1] ? f.pick : '';
      stt.players[i] = [nick, D.person.name, D.person.initials, pick, D.person.id, f.level ?? 1];
      ok = true;
      o.torneios = { ...(o.torneios || {}), [t.id]: { ...((o.torneios || {})[t.id] || {}), players: stt.players } };
    });
    S.tourForm = null;
    if (ok) {
      S.tourTab = 'chave';
      buzz([20, 40, 20]);
      notify(`Você está na chave de ${t.name}`, `${dayOf(t.day).week} ${t.day}, ${t.time} · ${t.place}`);
    } else toast('As vagas acabaram');
    rerender();
    return;
  }
  const ask = e.target.closest('[data-form="ask"]');
  if (ask) {
    e.preventDefault();
    const text = $('#qtext').value.trim();
    if (!text) return;
    const id = ask.dataset.id;
    (S.asked[id] ||= []).unshift({ id: `m${Date.now()}`, who: 'Você', text, votes: 0 });
    closeOverlay(() => {
      rerender();
      toast('Pergunta enviada');
    });
    return;
  }
  const on = e.target.closest('[data-form="orgnotice"]');
  if (on) {
    e.preventDefault();
    const title = $('#ontitle').value.trim();
    const text = $('#ontext').value.trim();
    if (!title) {
      $('#ontitle').focus();
      return;
    }
    D.notices.unshift({
      time: skyClock(),
      title,
      text: text || `Aviso da organização do ${EVT}.`,
      fresh: true,
      org: true,
    });
    const nid = `n${Date.now()}`;
    orgSeen.add(nid);
    orgWrite((o) =>
      o.notices.unshift({ id: nid, time: skyClock(), title, text: text || `Aviso da organização do ${EVT}.` }),
    );
    rerender();
    notify(title, text || `Aviso da organização do ${EVT}.`);
    toast('Aviso enviado para todos');
    return;
  }
  const ofm = e.target.closest('[data-form^="org"]');
  if (ofm && ['orgjog', 'orgregra', 'orgcred', 'orgequipe'].includes(ofm.dataset.form)) {
    e.preventDefault();
    const f = new FormData(ofm);
    const v = (k) => String(f.get(k) || '').trim();
    const tipo = ofm.dataset.form;
    if (tipo === 'orgjog') {
      const nome = v('nome');
      const ini = nome
        .split(/\s+/)
        .map((w) => w[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();
      let ok = false;
      torneioSalvar(ofm.dataset.t, (T) => {
        const i = T.players.findIndex((p) => !p);
        if (i >= 0) {
          T.players[i] = [v('nick'), nome, ini, v('pick'), `manual-${Date.now()}`];
          ok = true;
        }
      });
      rerender();
      toast(ok ? `${v('nick')} entrou na chave` : 'A chave está completa');
    }
    if (tipo === 'orgregra') {
      torneioSalvar(ofm.dataset.t, (T) => {
        T.rules = v('regras');
      });
      toast('Regras salvas');
      rerender();
    }
    if (tipo === 'orgcred') {
      const mat = v('mat');
      orgWrite((o) => {
        o.manuais = { ...(o.manuais || {}), [mat]: { nome: v('nome'), hora: skyClock() } };
        o.creds[mat] = skyClock();
      });
      rerender();
      toast(`${v('nome').split(' ')[0]} credenciado às ${skyClock()}`);
    }
    if (tipo === 'orgequipe' && orgComServidor()) {
      API.post('/api/org/equipe', { identificador: v('mat') })
        .then((r) => {
          equipeApp = r.membros;
          rerender();
          toast('Acesso liberado');
        })
        .catch((x) => toast(x.message));
      return;
    }
    if (tipo === 'orgequipe') {
      orgWrite((o) => {
        o.organizadores = [
          ...(o.organizadores || []).filter((x) => x.matricula !== v('mat')),
          { matricula: v('mat'), papel: v('papel') },
        ];
      });
      rerender();
      toast('Acesso ao painel liberado');
    }
    return;
  }
  const orf = e.target.closest('[data-form="orgroom"]');
  if (orf) {
    e.preventDefault();
    const x = byId($('#orx').value);
    const [fl, zone] = $('#ory').value.split('|');
    const r = roomsAll().find((q) => q.zone === zone && q.floor === +fl);
    if (!x || !r) return;
    if (x.zone === r.zone && x.floor === r.floor) {
      toast('A atividade já está nessa sala');
      return;
    }
    const from = x.room;
    Object.assign(x, { floor: r.floor, zone: r.zone, room: r.name });
    const msg = `${x.short}: agora em ${r.name}, ${floorOf(r.floor).label}`;
    D.notices.unshift({
      time: skyClock(),
      title: 'Mudança de sala',
      text: `${msg}. Antes era ${from}.`,
      fresh: true,
      org: true,
    });
    const nid = `n${Date.now()}`;
    orgSeen.add(nid);
    orgWrite((o) => {
      o.moves[x.id] = { floor: r.floor, zone: r.zone, room: r.name };
      o.notices.unshift({
        id: nid,
        time: skyClock(),
        title: 'Mudança de sala',
        text: `${msg}. Antes era ${from}.`,
        to: `inscritos em ${x.short}`,
      });
    });
    rerender();
    notify('Mudança de sala', msg, x.id);
    toast('Sala trocada e inscritos avisados');
    return;
  }
  const sf = e.target.closest('[data-form="senha"]');
  if (sf) {
    e.preventDefault();
    const err = $('#lgerr');
    const btn = $('button[type="submit"]', sf);
    const say = (m, el) => {
      err.textContent = m;
      err.hidden = false;
      el?.focus();
      lgShake();
    };
    const email = $('#semail').value.trim();
    const senha = $('#pwd')?.value;
    err.hidden = true;
    err.classList.remove('ok');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return say('Confira o e-mail.', $('#semail'));
    if (senha === '') return say('Escreva a senha.', $('#pwd'));
    btn.classList.add('loading');
    try {
      if (senha === undefined) {
        await API.post('/api/auth/senha/esqueci', { email });
        err.classList.add('ok');
        err.hidden = false;
        err.innerHTML = `Se <b>${esc(email)}</b> tem conta, o link para criar outra senha chega em instantes.`;
        return;
      }
      await API.post('/api/auth/senha', { email, senha });
      apiState(await API.get('/api/eu'));
      medir('login', { metodo: 'senha' });
      lgFilled(D.person);
    } catch (x) {
      say(x.message);
    } finally {
      btn.classList.remove('loading');
    }
    return;
  }
  const gf = e.target.closest('[data-form="guest"]');
  if (gf) {
    e.preventDefault();
    const err = $('#lgerr');
    const say = (m, el) => {
      err.textContent = m;
      err.hidden = false;
      el?.focus();
      lgShake();
    };
    const v = {
      name: $('#gname').value.trim(),
      email: $('#gmail').value.trim(),
      kind: (gf.querySelector('[name=gkind]:checked') || {}).value,
      inst: $('#ginst').value.trim(),
      city: $('#gcity').value.trim(),
    };
    err.hidden = true;
    err.classList.remove('ok');
    if (v.name.split(/\s+/).length < 2)
      return say('Escreva o nome e o sobrenome, como devem sair no crachá.', $('#gname'));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email))
      return say('Confira o e-mail: é por ele que chega o certificado.', $('#gmail'));
    const senha = $('#pwd', gf)?.value;
    if (senha !== undefined && senha.length < 8) return say('A senha precisa de pelo menos 8 caracteres.', $('#pwd'));
    if (!v.city) return say('Informe a sua cidade.', $('#gcity'));
    if (!$('#gok').checked) return say('Para criar a conta, é preciso concordar com o uso dos dados.', $('#gok'));
    if (API) {
      /* Visitante de verdade: com e-mail configurado, o servidor manda um link; sem, já abre a sessão. */
      const btn = $('button[type="submit"]', gf);
      btn?.classList.add('loading');
      try {
        const j = await API.post('/api/auth/visitante', {
          nome: v.name,
          email: v.email,
          instituicao: v.inst || null,
          cidade: v.city,
          senha: senha || null,
        });
        if (j.entrou) {
          /* Servidor sem e-mail: a conta de visitante já abriu a sessão. */
          apiState(await API.get('/api/eu'));
          medir('login', { metodo: 'visitante' });
          lgFilled(D.person);
          return;
        }
        err.classList.add('ok');
        err.hidden = false;
        err.innerHTML = `Pronto! Enviamos um link de entrada para <b>${esc(v.email)}</b>. Abra o e-mail neste aparelho.`;
      } catch (x) {
        say(x.message);
      } finally {
        btn?.classList.remove('loading');
      }
      return;
    }
    const prof = guestProfile(v);
    Object.keys(D.person).forEach((k) => delete D.person[k]);
    applyProfile(prof);
    store.set(SAVE_KEY, prof);
    prefs.set('etal-visitante', JSON.stringify(prof));
    lgFilled(prof);
    return;
  }
  const f = e.target.closest('[data-form="login"]');
  if (!f) return;
  e.preventDefault();
  const btn = $('button[type="submit"]', f);
  const err = $('#lgerr');
  const say = (m) => {
    err.textContent = m;
    err.hidden = false;
    lgShake();
  };
  const mat = $('#mat').value.trim();
  const pwd = $('#pwd').value;
  err.hidden = true;
  if (!mat || !pwd) {
    say('Informe a matrícula e a senha.');
    return;
  }
  btn.classList.add('loading');
  btn.disabled = true;
  const state = $('[data-live="state"]');
  if (state) state.textContent = 'Consultando o SUAP…';
  $('.login')?.classList.add('asking');
  try {
    if (API) {
      /* Servidor do ETAL: pede o token JWT ao SUAP, lê o perfil e abre a sessão. A senha não fica guardada. */
      /* Na abertura do evento muita gente entra junto: se a fila do SUAP estiver cheia, o servidor responde 503 com
         Retry-After e o app espera esses segundos (contando na tela) e tenta de novo, sem a pessoa fazer nada, por até
         4 minutos (no teste de carga com 700 pessoas e o SUAP lento, a última entrou em pouco mais de 2). */
      const desde = Date.now();
      for (;;) {
        try {
          await API.post('/api/auth/suap/senha', {
            matricula: mat,
            senha: pwd,
            instituicao: $('#linst')?.value || null,
          });
          break;
        } catch (x) {
          if (x.status === 503 && x.retryAfter && Date.now() - desde < 240000) {
            for (let s = x.retryAfter; s > 0; s--) {
              if (state) state.textContent = `Muita gente entrando agora. Tentando de novo em ${s} s…`;
              await new Promise((ok) => setTimeout(ok, 1000));
            }
            if (state) state.textContent = 'Consultando o SUAP…';
            continue;
          }
          say(x.message);
          return;
        }
      }
      const me = await API.get('/api/eu');
      apiState(me);
      medir('login', { metodo: 'suap' });
      lgFilled(D.person);
      return;
    }
    const r = await fetch(EVENTO.url('/api/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ matricula: mat, senha: pwd }),
    });
    const j = await r.json().catch(() => {
      throw new TypeError('sem servidor');
    });
    if (!r.ok) {
      say(j.erro || 'Não foi possível entrar.');
      if (r.status >= 500) $('#lgdemo')?.removeAttribute('hidden');
      return;
    }
    Object.keys(D.person).forEach((k) => delete D.person[k]);
    applyProfile({ ...DEMO_PERSON, ...j.perfil });
    store.set(SAVE_KEY, j.perfil);
    lgFilled(D.person);
  } catch (_) {
    say(
      navigator.onLine === false
        ? 'Sem internet agora. Entre como visitante ou tente de novo quando a conexão voltar.'
        : 'Não foi possível falar com o servidor local. Abra o protótipo por server.py para usar o SUAP, ou entre como visitante.',
    );
    $('#lgdemo')?.removeAttribute('hidden');
  } finally {
    btn.classList.remove('loading');
    btn.disabled = false;
    $('.login')?.classList.remove('asking');
  }
});

$('#skyr')?.addEventListener('input', (e) => {
  cancelAnimationFrame(skyAnim);
  horaManual = true;
  skyHour = +e.target.value;
  applySky();
});
/* Resposta imediata ao toque em tudo que é clicável. */
const PRESS = '[data-act],[data-go],a,.btn';
let pressed = null;
const unpress = () => {
  if (pressed) {
    pressed.classList.remove('is-press');
    pressed = null;
  }
};
device.addEventListener(
  'pointerdown',
  (e) => {
    const t = e.target.closest(PRESS);
    if (t && !t.matches('canvas,.ov-backdrop')) {
      unpress();
      pressed = t;
      t.classList.add('is-press');
    }
  },
  { passive: true },
);
['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => device.addEventListener(n, unpress, { passive: true }));
device.addEventListener('scroll', unpress, { passive: true, capture: true });
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.flip')) {
    e.preventDefault();
    e.target.click();
  }
});

/* ===== app/27-painel-do-computador.js ===== */
/* app/27-painel-do-computador.js · mudanças vindas do painel do computador (etal-org).
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---------------- painel no computador (admin.html) ----------------
     Avisos e trocas de sala feitos no painel ficam em etal-org e chegam aqui, mesmo com o app já aberto. */
const ORG_KEY = 'etal-org';
const orgSeen = new Set();
const orgRead = () => {
  try {
    return { notices: [], moves: {}, creds: {}, ...JSON.parse(localStorage.getItem(ORG_KEY)) };
  } catch (_) {
    return { notices: [], moves: {}, creds: {} };
  }
};
/* grava o estado de um campeonato no etal-org (o mesmo que o painel do computador usa) */
function torneioSalvar(id, fn) {
  const t = D.tournaments.find((x) => x.id === id);
  const st0 = tourSt(t);
  orgWrite((o) => {
    const T = { open: st0.open, players: st0.players.slice(), res: { ...st0.res }, rules: st0.rules };
    fn(T);
    o.torneios = { ...(o.torneios || {}), [id]: T };
  });
}
function orgWrite(fn) {
  const o = orgRead();
  fn(o);
  try {
    localStorage.setItem(ORG_KEY, JSON.stringify(o));
  } catch (_) {
    /* sem armazenamento */
  }
}
/* Números e nomes de sala definidos no painel (chave "andar:zona"). Troca na planta, nas atividades e no 3D.
   Sem argumento, reaplica os últimos recebidos (o evento "nomes" chega separado do "numeros"). */
const SALAS_ORG = { rooms: {}, names: {} };
function applyRoomNumbers(rooms = SALAS_ORG.rooms, names = SALAS_ORG.names) {
  Object.assign(SALAS_ORG, { rooms, names });
  const mexidas = new Set();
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
      z.label = z.name || (z.roomNumber ? zoneName(z) : z.label0);
      mexidas.add(z);
    }),
  );
  D.sessions.forEach((x) => {
    if (x.floor === undefined || x.porNumero) return;
    const z = zoneOf(x.floor, x.zone);
    if (z && (z.numeravel || mexidas.has(z))) x.room = zoneName(z);
  });
  ligarSalasPorNumero();
  window.Campus3D?.syncRooms?.();
}
/* A programação traz só o texto da sala ("Lab 42", "Labs 109 e 113"). Sem sala marcada, a atividade acha a sala no mapa
   pelo número que a organização deu no painel; os laboratórios 1xx (114, 118...) ficam no Anexo, que no mapa é um
   prédio sem salas por dentro. Recalculado a cada mudança de numeração. */
function ligarSalasPorNumero() {
  const porNumero = new Map();
  P.floors.forEach((f) => f.zones.forEach((z) => z.roomNumber && porNumero.set(String(z.roomNumber), [f.level, z.id])));
  D.sessions.forEach((x) => {
    if (x.porNumero) {
      delete x.floor;
      delete x.zone;
      delete x.place;
      delete x.porNumero;
    }
    if (x.place || (x.zone != null && x.zone !== '') || !x.room) return;
    const nums = String(x.room).match(/\b\d{2,3}\b/g) || [];
    const sala = nums.map((n) => porNumero.get(n)).find(Boolean);
    if (sala) Object.assign(x, { floor: sala[0], zone: sala[1], porNumero: true });
    else if (nums.length && nums.every((n) => +n >= 100 && +n < 200))
      Object.assign(x, { place: 'anexo', porNumero: true });
  });
}
function orgSync(first) {
  const o = orgRead();
  const sig = JSON.stringify(o.atividades || {});
  const mudou = sig !== orgSync.sig;
  orgSync.sig = sig;
  Object.values(o.atividades || {}).forEach((a) => {
    const x = byId(a.id);
    if (x) {
      delete x.floor;
      delete x.zone;
      delete x.prerequisites;
      Object.assign(x, a);
    } else D.sessions.push({ learn: [], materials: [], taken: 0, ...a });
  });
  Object.entries(o.moves).forEach(([id, m]) => {
    const x = byId(id);
    if (x) Object.assign(x, m);
  });
  applyRoomNumbers(o.rooms || {}, o.roomNames || {});
  const fresh = o.notices.filter((n) => !orgSeen.has(n.id));
  fresh
    .slice()
    .reverse()
    .forEach((n) => {
      orgSeen.add(n.id);
      D.notices.unshift({ time: n.time, title: n.title, text: n.text, fresh: true, org: true });
    });
  if (!first && fresh.length) {
    notify(fresh[0].title, fresh[0].text);
    buzz([20, 40, 20]);
    if (S.auth && vp.querySelector('.page')) rerender();
  } else if (!first && mudou && S.auth && vp.querySelector('.page')) rerender();
}
orgSync(true);
window.addEventListener('storage', (e) => {
  if (e.key !== EVENTO.chave(ORG_KEY)) return;
  orgSync(false);
  if (S.auth && vp.querySelector('.tour, .poster, .duel')) rerender();
});

/* ===== app/28-previa.js ===== */
/* app/28-previa.js · o app dentro do painel, para ver como fica antes de salvar.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). O painel abre o app com ?previa=1 e diz a tela: 'atividade', 'agenda' ou 'entrar'.
   Aqui nada entra na conta de ninguém, nada é gravado e os toques não fazem nada: só dá para rolar. */
const PREVIA = window.parent !== window && new URLSearchParams(location.search).has('previa');
const previaAvisar = (type, d) => window.parent.postMessage({ type: `etal:previa:${type}`, ...d }, location.origin);
function previaAtividade(a) {
  const x = { learn: [], materials: [], ...a, day: +a.date.slice(8, 10) };
  const i = D.sessions.findIndex((s) => s.id === x.id);
  if (i < 0) D.sessions.push(x);
  else D.sessions[i] = x;
  D.sessions.sort((p, q) => p.date.localeCompare(q.date) || p.time.localeCompare(q.time));
  S.agendaDay = x.day;
  return x;
}
function previaMostrar({ atividade, tela, inscricao, metodos }) {
  const x = atividade && previaAtividade(atividade);
  if (inscricao && inscEvento) Object.assign(inscEvento.inscricao, inscricao);
  if (inscricao && !x) S.agendaDay = D.sessions.find(inscPede)?.day ?? S.agendaDay;
  if (metodos) {
    Object.keys(METODOS).forEach((m) => (METODOS[m] = !!metodos[m]));
    METODOS_SERVIDOR = { ...METODOS_SERVIDOR, ...metodos };
    S.lgMode = null;
  }
  S.tab = tela === 'agenda' ? 'agenda' : 'home';
  S.stacks.agenda = [{ s: 'agenda' }];
  S.stacks.home = [{ s: 'home' }, ...(x ? [{ s: 'activity', p: { id: x.id } }] : [])];
  vp.querySelectorAll('.page').forEach((p) => p.remove());
  show(build(tela === 'entrar' ? { s: 'login' } : top()), 'none');
  const alvo = tela === 'agenda' && (x || D.sessions.find((s) => s.day === S.agendaDay && inscPede(s)));
  if (alvo) vp.querySelector(`[data-id="${CSS.escape(alvo.id)}"]`)?.scrollIntoView({ block: 'center' });
  /* a faixa da hora, no alto do celular, usa a cor de fundo da tela */
  let el = vp.querySelector('.login') || vp.querySelector('.page');
  while (el && /^(transparent|rgba\(.*, 0\))$/.test(getComputedStyle(el).backgroundColor)) el = el.parentElement;
  previaAvisar('tela', { fundo: el ? getComputedStyle(el).backgroundColor : '' });
}
async function previaAbrir(pagina) {
  [inscEvento, METODOS_SERVIDOR] = await Promise.all([
    pagina || API.get('/api/pagina').catch(() => null),
    API.get('/api/auth/metodos').catch(() => null),
  ]);
  Object.keys(D.person).forEach((k) => delete D.person[k]);
  applyProfile(apiPerson({ id: 0, name: 'Participante', first: 'Participante', initials: 'P', source: 'visitante' }));
  S.saved = new Set();
  S.inscricoes = new Set();
  S.compInsc = {};
  S.present = {};
  S.ratings = {};
  D.enrolled.length = 0;
  S.auth = true;
  const parar = (e) => {
    /* na tela de entrada, dá para trocar de lado e abrir o cadastro, que o painel mostra */
    if (e.type === 'click' && e.target.closest?.('[data-act="lgmode"]')) return;
    if (e.type === 'click' && e.target.closest?.('a[href*="como=formulario"]'))
      previaAvisar('toque', { alvo: 'cadastro' });
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  ['click', 'submit', 'contextmenu'].forEach((t) => window.addEventListener(t, parar, true));
  window.addEventListener('message', (e) => {
    if (e.origin === location.origin && e.source === window.parent && e.data?.type === 'etal:previa')
      previaMostrar(e.data);
  });
  previaAvisar('pronta');
}

/* ===== app/28-servidor.js ===== */
/* app/28-servidor.js · servidor: config.js, api.js e eventos ao vivo.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---------------- servidor (config.js → api) ----------------
     Com a API ligada, programação, perfil, agenda, presenças e avisos vêm do servidor; sem ela, tudo segue de exemplo. */
const isoHM = (iso) => (iso ? iso.slice(11, 16) : null);
function apiPerson(p) {
  suapSummary = null;
  return {
    ...DEMO_PERSON,
    name: p.name,
    first: p.first,
    initials: p.initials,
    course: p.course || (p.source === 'visitante' ? 'Visitante' : ''),
    courseFull: p.course || '',
    year: '',
    campus: p.campus || p.city || '',
    id: p.matricula || p.email || String(p.id),
    photo: p.photo || null,
    source: p.source === 'visitante' ? 'guest' : 'suap',
    org: p.org,
    serverId: p.id,
  };
}
function apiState(me, pagina) {
  Object.keys(D.person).forEach((k) => delete D.person[k]);
  applyProfile(apiPerson(me.person));
  /* código assinado que vai no QR do crachá, para o monitor registrar a presença lendo esse QR */
  D.person.qrPresenca = me.qrPresenca || null;
  S.saved = new Set(me.saved);
  S.inscricoes = new Set(me.inscricoes || []);
  S.cadastroSuap = me.cadastroSuap ? { ...me.cadastroSuap, pessoa: me.person.id } : null;
  S.professor = !!me.teacher;
  D.enrolled.length = 0;
  D.enrolled.push(...me.saved);
  S.present = { ...me.present };
  S.left = { ...(me.left || {}) };
  S.ratings = { ...(me.ratings || {}) };
  S.attendanceDays = new Set(me.attendanceDays || [me.person.credentialedAt?.slice(0, 10)].filter(Boolean));
  S.credAt = isoHM(me.person.credentialedAt);
  /* perfil salvo no servidor vale neste aparelho também (e o convite para preencher não abre) */
  if (me.card)
    try {
      localStorage.setItem(cardKey(D.person.id), JSON.stringify(me.card));
    } catch (_) {
      /* sem armazenamento local */
    }
  /* o convite "Monte seu perfil" já apareceu para esta pessoa (em qualquer aparelho): não abre de novo */
  if (me.profileInviteSeen) prefs.set(`etal-cartao-pulado:${D.person.id}`, '1');
  visualSincronizar(me.person);
  S.inscricaoEvento = inscricaoEvento(pagina);
  if (!pagina) carregarInscricaoEvento();
}
async function carregarInscricaoEvento() {
  const pessoa = D.person.serverId;
  const pagina = await API.get('/api/pagina').catch(() => null);
  if (!pagina || pessoa !== D.person.serverId) return;
  const aviso = inscricaoEvento(pagina);
  if (aviso === (S.inscricaoEvento || '')) return;
  S.inscricaoEvento = aviso;
  if (S.auth && top().s === 'home' && !lgPending) rerender();
}
window.addEventListener('pageshow', (e) => {
  if (e.persisted && API && S.auth) carregarInscricaoEvento();
});
/* Nome e foto do "Editar nome e foto": o servidor manda. Quem trocou só no aparelho, antes de isso ir para o servidor,
   manda uma vez agora; se o servidor já tem os escolhidos, a cópia antiga do aparelho sai. */
function visualSincronizar(p) {
  const local = profileLocal(D.person.id);
  const temNoServidor =
    (p.officialName && p.name !== p.officialName) || /^(\/api\/|assets\/)/.test(String(p.photo || ''));
  if (temNoServidor) {
    try {
      localStorage.removeItem(profileLocalKey(D.person.id));
    } catch (_) {
      /* sem armazenamento local */
    }
    return;
  }
  if (!local.name && !local.photo) return;
  API.put('/api/eu/visual', { nome: local.name || p.name, foto: local.photo || null })
    .then((novo) => {
      Object.assign(D.person, { name: novo.name, photo: local.photo || novo.photo });
      localStorage.removeItem(profileLocalKey(D.person.id));
    })
    .catch(() => {
      /* fica a cópia do aparelho; tenta de novo na próxima entrada */
    });
}
/* ---- presença lida sem internet ----
   Sem conexão na hora da leitura, o app guarda o QR (só se for um QR assinado do ETAL, de uma atividade da agenda ou do
   credenciamento) e mostra "Leitura guardada": a presença ainda NÃO está registrada. Quando a internet volta, o app
   envia sozinho com a hora da leitura, e o servidor decide com as regras de sempre (QR assinado, leitura durante a
   atividade, envio até pouco depois do fim). O resultado aparece numa notificação; o que for recusado não volta. */
const PEND_PREFIXO = 'etal-presencas-pendentes:';
const pendKey = () => PEND_PREFIXO + (D.person.id || 'anon');
/* localStorage, e não o store da sessão: a leitura guardada tem que sobreviver a fechar o app e abrir depois */
function pendentes() {
  try {
    return JSON.parse(localStorage.getItem(pendKey())) || [];
  } catch (_) {
    return [];
  }
}
function gravarPendentes(lista) {
  try {
    if (lista.length) localStorage.setItem(pendKey(), JSON.stringify(lista));
    else localStorage.removeItem(pendKey());
    return true;
  } catch (_) {
    return false;
  }
}
function pendenteDe(id) {
  return pendentes().find((p) => p.q === id);
}
/* QR assinado do ETAL (link /q/<token> ou o token): a atividade vai dentro, sem precisar do servidor para ler */
function qrAssinado(texto) {
  const t = (/\/q\/([\w.-]+)/.exec(texto) || [])[1] || (/^[\w-]+\.[\w-]+$/.test(texto) ? texto : null);
  if (!t) return undefined;
  const q = qrActivity(t);
  if (q === undefined) return undefined;
  return q === 'recepcao' || byId(q) ? q : undefined;
}
const falhaDeRede = (x) => !x.status;
function guardarPendente(qr, q) {
  const lista = pendentes().filter((p) => p.q !== q);
  lista.push({ qr, q, lidoEm: new Date().toISOString() });
  const ok = gravarPendentes(lista);
  netState();
  return ok;
}
function tirarPendente(q) {
  gravarPendentes(pendentes().filter((p) => p.q !== q));
  netState();
}
function pendenteResult(q) {
  const x = byId(q);
  const onde = x ? `a presença em <b>${esc(x.short)}</b>` : 'o credenciamento';
  return `<div class="sr-hero">${hxBadge('muted')}<div><small class="sr-kick">Sem internet</small><h2>Leitura guardada</h2><p>Ainda não vale: ${onde} só fica registrada quando o app conseguir enviar. Ele envia sozinho quando a conexão voltar e avisa aqui.</p></div></div>
      <div class="sr-actions"><button class="btn primary big" data-act="closeov">Entendi</button></div>`;
}
async function enviarLeitura(dados) {
  let r;
  try {
    r = await API.post('/api/presenca', dados);
  } catch (e) {
    if (GA_ID && e.status && !(dados.lidoEm && (e.status === 401 || e.status === 429 || e.status >= 500))) {
      const atividade = byId(qrActivity(dados.qr))?.id;
      if (atividade) {
        const motivo = { 400: 'qr_invalido', 409: 'fora_do_horario' }[e.status] || 'erro_servidor';
        medir('presenca_recusada', { atividade, motivo });
      }
      if (e.status === 400) medir('qr_falhou', { motivo: 'invalido' });
    }
    throw e;
  }
  if (r.session && r.session.id === r.activity && !byId(r.activity)) D.sessions.push(r.session);
  const dia = r.attendanceDate || r.session?.date || dayOf(D.now.day)?.date;
  if (dia && ((!r.alreadyPresent && r.activity) || r.newCredential)) S.attendanceDays.add(dia);
  if (r.activity && !r.alreadyPresent) medir('presenca_confirmada', { atividade: r.activity });
  return r;
}
let enviandoPendentes = false;
async function enviarPendentes() {
  if (!API || !S.auth || enviandoPendentes || !navigator.onLine) return;
  const lista = pendentes();
  if (!lista.length) return;
  enviandoPendentes = true;
  try {
    for (const p of lista) {
      const x = byId(p.q);
      const nome = x?.short || (p.q === 'recepcao' ? 'credenciamento' : 'atividade');
      try {
        const r = await enviarLeitura({ qr: p.qr, lidoEm: p.lidoEm });
        tirarPendente(p.q);
        if (r.activity) {
          S.present[r.activity] = S.present[r.activity] || r.time;
          if (r.left) S.left[r.activity] = r.left;
          if (byId(r.activity)) communityCheckin(r.activity);
        }
        if (!S.credAt) S.credAt = r.time;
        notify(
          r.activity ? (r.left ? 'Saída registrada' : 'Presença registrada') : 'Credenciamento confirmado',
          x ? `${nome}: a leitura guardada foi enviada.` : 'A leitura guardada foi enviada.',
          x ? p.q : undefined,
        );
      } catch (e) {
        /* sem rede, sessão expirada, servidor ocupado ou fora do ar: tenta de novo depois */
        if (falhaDeRede(e) || e.status === 401 || e.status === 429 || e.status >= 500) break;
        tirarPendente(p.q); // recusada pelas regras (QR inválido, leitura fora da atividade, envio tarde): não volta
        notify('Leitura não valeu', `${nome}: ${e.message}`);
      }
    }
  } finally {
    enviandoPendentes = false;
    if (S.auth && vp.querySelector('.page')) rerender();
  }
}
window.addEventListener('online', () => setTimeout(enviarPendentes, 1500));
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && enviarPendentes());
setInterval(() => pendentes().length && enviarPendentes(), 30000);

function abrirQrDeEntrada() {
  if (!API) return false;
  let q = null;
  try {
    q = JSON.parse(localStorage.getItem('etal-qr'));
  } catch (_) {
    /* sem QR guardado */
  }
  localStorage.removeItem('etal-qr');
  if (!q || Date.now() - q.em > 36e5) return false;
  const token = q.token;
  setTimeout(() => apiQr(token), 600);
  return true;
}
/* O QR venceu ou não é do evento: é só escanear o que está na tela agora. */
function qrInvalido(texto = 'QR Code inválido, escaneie novamente.') {
  openOverlay(
    `<div class="org-card qr-invalido" role="alertdialog" aria-label="QR Code inválido"><span class="qi-ic">${ic('qr')}</span><h2>${esc(texto)}</h2><button class="btn primary big" data-act="closeov">Entendi</button></div>`,
    'manual',
  );
}
async function apiQr(token) {
  openOverlay(Overlays.scan('ler'), 'scan');
  await apiScan(token);
}
/* Para a câmera e deixa o último quadro na tela, atrás do cartão de confirmação. */
function freezeCam() {
  const v = $('.scan-cam');
  if (v && v.videoWidth) {
    try {
      const cv = document.createElement('canvas');
      cv.width = v.videoWidth;
      cv.height = v.videoHeight;
      cv.getContext('2d').drawImage(v, 0, 0);
      v.poster = cv.toDataURL('image/jpeg', 0.8);
    } catch (_) {
      /* sem quadro */
    }
  }
  camStop();
  if (v) v.srcObject = null;
}
/* QR lido pela câmera com o servidor: trava o leitor, registra no servidor e mostra o mesmo cartão de confirmação. */
async function apiScan(hit) {
  const root = $('.scanner', ov);
  const hint = $('.scan-hint span', ov);
  if (root) {
    root.dataset.busy = '1';
    root.classList.add('is-locked');
  }
  if (hint) hint.innerHTML = `${ic('check')}QR reconhecido`;
  freezeCam();
  let r;
  try {
    r = await enviarLeitura({ qr: hit });
  } catch (x) {
    camStop();
    const q = falhaDeRede(x) && qrAssinado(hit);
    if (q && guardarPendente(hit, q)) {
      scanSheet(pendenteResult(q));
      return;
    }
    closeOverlay(() => {
      if ([400, 409].includes(x.status)) qrInvalido(x.message);
      else toast(falhaDeRede(x) ? `Sem internet, e esse QR não é do ${EVT}.` : x.message);
    });
    return;
  }
  const first = !S.credAt;
  if (first) S.credAt = r.time;
  const q = r.activity;
  if (!q) {
    const c = takeNewComb();
    rerender();
    if (first) closeOverlay(() => openOverlay(Overlays.welcome(c), 'welcome'));
    else scanSheet(credResult());
    return;
  }
  const again = !!r.alreadyPresent;
  S.present[q] = S.present[q] || r.time;
  if (!byId(q)) {
    if (r.left) S.left[q] = r.left;
    scanSheet(
      `<div class="sr-hero"><h2>${r.left ? 'Saída registrada' : 'Presença na atividade confirmada'}</h2></div><button class="btn soft" data-act="closeov">Fechar</button>`,
    );
    return;
  }
  communityCheckin(q);
  if (again) {
    if (r.left) S.left[q] = r.left;
    rerender();
    scanSheet(r.left ? exitResult(q, { rated: r.rated }) : roomResult(q, { again, first, exitFrom: r.exitFrom }));
    return;
  }
  const c = takeNewComb();
  rerender();
  scanSheet(roomResult(q, { again, first, c, exitFrom: r.exitFrom }));
}
/* Câmera de verdade no leitor. Lê com o BarcodeDetector do navegador ou, sem ele (computador, iPhone), com o jsQR.
     Com o servidor, o QR assinado vai para /api/presenca; sem ele, o app tira a atividade de dentro do QR. */
let cam = null;
function camStop() {
  if (!cam) return;
  cam.stop = true;
  cam.stream?.getTracks().forEach((t) => t.stop());
  cam = null;
}
/* ZXing em WebAssembly (vendor/zxing-reader.js + zxing_reader.wasm, MIT): bem mais rápido que o jsQR e lê imagem borrada
     de webcam. O .wasm vem do próprio app (fica no cache offline), nunca de CDN. */
let zxLoad = null;
const loadZXing = () =>
  zxLoad ||
  (zxLoad = new Promise((ok, no) => {
    const sc = document.createElement('script');
    sc.src = 'vendor/zxing-reader.js';
    sc.onerror = no;
    sc.onload = () => {
      const Z = window.ZXingWASM;
      if (!Z) {
        no(new Error('zxing'));
        return;
      }
      Z.prepareZXingModule({
        overrides: {
          locateFile: (f, pre) =>
            f.endsWith('.wasm') ? new URL('vendor/zxing_reader.wasm', location.href).href : pre + f,
        },
        fireImmediately: true,
      }).then(() => ok(Z), no);
    };
    document.head.appendChild(sc);
  }));
let jsqrLoad = null;
const loadJsQR = () =>
  jsqrLoad ||
  (jsqrLoad = new Promise((ok, no) => {
    const sc = document.createElement('script');
    sc.src = 'vendor/jsQR.js';
    sc.onload = () => ok(window.jsQR);
    sc.onerror = no;
    document.head.appendChild(sc);
  }));
async function makeReader(video) {
  if ('BarcodeDetector' in window) {
    try {
      const fm = await window.BarcodeDetector.getSupportedFormats?.();
      if (!fm || fm.includes('qr_code')) {
        const det = new window.BarcodeDetector({ formats: ['qr_code'] });
        return async () => (await det.detect(video)).map((c) => ({ v: c.rawValue, pts: c.cornerPoints }));
      }
    } catch (_) {
      /* cai no jsQR */
    }
  }
  try {
    const Z = await loadZXing();
    const zc = document.createElement('canvas');
    const zx = zc.getContext('2d', { willReadFrequently: true });
    let zv = 0;
    return async () => {
      const w = video.videoWidth;
      const h = video.videoHeight;
      if (!w) return [];
      zv++;
      let sx = 0;
      let sy = 0;
      let sw = w;
      let sh = h;
      if (zv % 2) {
        const lado = Math.round(Math.min(w, h) * 0.85);
        sx = Math.round((w - lado) / 2);
        sy = Math.round((h - lado) / 2);
        sw = sh = lado;
      }
      const k = Math.min(1, 1280 / Math.max(sw, sh));
      zc.width = Math.round(sw * k);
      zc.height = Math.round(sh * k);
      zx.drawImage(video, sx, sy, sw, sh, 0, 0, zc.width, zc.height);
      const out = await Z.readBarcodes(zx.getImageData(0, 0, zc.width, zc.height), {
        formats: ['QRCode'],
        tryHarder: true,
        maxNumberOfSymbols: 1,
      });
      return out
        .filter((r) => r.isValid && r.text)
        .map((r) => {
          const P = r.position;
          return {
            v: r.text,
            pts: [P.topLeft, P.topRight, P.bottomRight, P.bottomLeft].map((p) => ({
              x: sx + p.x / k,
              y: sy + p.y / k,
            })),
          };
        });
    };
  } catch (_) {
    /* sem WebAssembly: jsQR */
  }
  const jsQR = await loadJsQR();
  const cv = document.createElement('canvas');
  const cx = cv.getContext('2d', { willReadFrequently: true });
  /* Webcam de notebook é borrada: em vez de reduzir o quadro inteiro, alterna entre o recorte do centro (onde fica a
       moldura) em resolução cheia e o quadro todo. A inversão de cores só é tentada de vez em quando (é mais lenta). */
  let vez = 0;
  return async () => {
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w) return [];
    vez++;
    let sx = 0;
    let sy = 0;
    let sw = w;
    let sh = h;
    if (vez % 3) {
      const lado = Math.round(Math.min(w, h) * (vez % 3 === 1 ? 0.75 : 0.95));
      sx = Math.round((w - lado) / 2);
      sy = Math.round((h - lado) / 2);
      sw = sh = lado;
    }
    const k = Math.min(1, 900 / Math.max(sw, sh));
    cv.width = Math.round(sw * k);
    cv.height = Math.round(sh * k);
    cx.drawImage(video, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
    const r = jsQR(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height, {
      inversionAttempts: vez % 6 === 0 ? 'attemptBoth' : 'dontInvert',
    });
    if (!r) return [];
    const L = r.location;
    return [
      {
        v: r.data,
        pts: [L.topLeftCorner, L.topRightCorner, L.bottomRightCorner, L.bottomLeftCorner].map((p) => ({
          x: sx + p.x / k,
          y: sy + p.y / k,
        })),
      },
    ];
  };
}
/* Conteúdo do QR → atividade (sem servidor). Aceita o link /q/<token> e o texto "etal:<atividade>". */
function qrActivity(text) {
  const m = /etal:([\w-]+)/i.exec(text);
  if (m) return m[1];
  const t = (/\/q\/([\w.-]+)/.exec(text) || [])[1] || (/^[\w-]+\.[\w-]+$/.test(text) ? text : null);
  if (!t) return undefined;
  try {
    const j = JSON.parse(atob(t.split('.')[0].replace(/-/g, '+').replace(/_/g, '/')));
    return j.a || 'recepcao';
  } catch (_) {
    return undefined;
  }
}
function demoHit(text) {
  const q = qrActivity(text);
  if (q === undefined) return false;
  const x = byId(q);
  if (!SPOTS[q]) {
    if (!x) return false;
    SPOTS[q] = {
      name: x.room || 'Sala',
      sign: x.short,
      where: floorOf(x.floor ?? 0).label,
      icon: 'qr',
      seed: 30 + Object.keys(SPOTS).length * 7,
    };
  }
  scanResult(q);
  return true;
}
/* QR lido pela câmera do celular, sem servidor (página qrs.html): o link abre o app com ?qr=etal:<atividade>. O login
     vem primeiro; depois dele o leitor abre e a leitura acontece como se fosse na sala. */
function qrPendente() {
  let t = null;
  try {
    t = sessionStorage.getItem('etal-qr-demo');
  } catch (_) {
    /* sem armazenamento */
  }
  if (!t || !S.auth || API) return;
  try {
    sessionStorage.removeItem('etal-qr-demo');
  } catch (_) {
    /* opcional */
  }
  setTimeout(() => {
    openOverlay(Overlays.scan(), 'scan');
    setTimeout(() => {
      if (!demoHit(t)) toast(`Esse QR não é de uma atividade do ${EVT}.`);
    }, 650);
  }, 500);
}
let demoQrs = null;
async function demoQr(q) {
  try {
    if (!canDebugQr()) return;
    demoQrs = demoQrs || (await API.get('/api/org/debug/qrs'));
    const it = demoQrs.find((d) => (d.id || 'recepcao') === q);
    if (!it) {
      toast('QR Code não encontrado.');
      return;
    }
    await apiScan(it.url);
  } catch (error) {
    toast(error.message || 'Não foi possível abrir os QR Codes de debug.');
  }
}
/* Rastreio do QR na imagem da câmera: um contorno segue os quatro cantos (suavizado a cada quadro), os cantos
     "agarram" o código e a etiqueta diz o que foi visto. Ao validar, o QR acende, pulsa e mostra o ✓ antes de seguir. */
const trk = { tgt: null, cur: null, seen: 0, raf: 0, state: '' };
function trackSet(code, state) {
  const video = $('.scan-cam', ov);
  const root = $('.scanner', ov);
  if (!video || !root) return;
  if (code?.pts?.length === 4 && video.videoWidth) {
    const r = video.getBoundingClientRect();
    const s = Math.max(r.width / video.videoWidth, r.height / video.videoHeight);
    const ox = (r.width - video.videoWidth * s) / 2;
    const oy = (r.height - video.videoHeight * s) / 2;
    trk.tgt = code.pts.map((p) => ({ x: p.x * s + ox, y: p.y * s + oy }));
    trk.seen = performance.now();
    if (!trk.cur) {
      const c = trk.tgt.reduce((m, p) => ({ x: m.x + p.x / 4, y: m.y + p.y / 4 }), { x: 0, y: 0 });
      trk.cur = trk.tgt.map(() => ({ ...c }));
    }
  }
  if (state) trk.state = state;
  root.classList.toggle('tracking', !!trk.cur);
  if (!trk.raf) trk.raf = requestAnimationFrame(trackDraw);
}
function trackReset() {
  cancelAnimationFrame(trk.raf);
  Object.assign(trk, { tgt: null, cur: null, seen: 0, raf: 0, state: '' });
  const svg = $('.scan-track', ov);
  if (svg) {
    svg.classList.remove('on');
    delete svg.dataset.state;
  }
  $('.tk-tag', ov)?.classList.remove('on');
  $('.scanner', ov)?.classList.remove('tracking');
}
function trackDraw() {
  trk.raf = 0;
  const svg = $('.scan-track', ov);
  const tag = $('.tk-tag', ov);
  const root = $('.scanner', ov);
  if (!svg || !trk.cur) return;
  const lock = trk.state === 'lock';
  if (!lock && performance.now() - trk.seen > 450) {
    svg.classList.remove('on');
    tag.classList.remove('on');
    root?.classList.remove('tracking');
    trk.cur = null;
    return;
  }
  const a = lock ? 0.35 : 0.45;
  trk.cur.forEach((p, i) => {
    p.x += (trk.tgt[i].x - p.x) * a;
    p.y += (trk.tgt[i].y - p.y) * a;
  });
  const P = trk.cur;
  const pt = (p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  const r = svg.getBoundingClientRect();
  svg.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`);
  $('.tk-poly', svg).setAttribute('points', P.map(pt).join(' '));
  const k = 0.24;
  const brk = P.map((p, i) => {
    const a1 = P[(i + 3) % 4];
    const b1 = P[(i + 1) % 4];
    const m = (q) => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k });
    return `M${pt(m(a1))}L${pt(p)}L${pt(m(b1))}`;
  }).join('');
  $('.tk-brk', svg).setAttribute('d', brk);
  const cx = P.reduce((t, p) => t + p.x, 0) / 4;
  const cy = P.reduce((t, p) => t + p.y, 0) / 4;
  $('.tk-ok', svg).setAttribute('transform', `translate(${cx.toFixed(1)} ${cy.toFixed(1)})`);
  svg.dataset.state = trk.state;
  svg.classList.add('on');
  const top = P.reduce((m, p) => (p.y < m.y ? p : m), P[0]);
  tag.textContent = { lock: 'QR reconhecido', ok: `QR do ${EVT}`, outro: `Não é do ${EVT}` }[trk.state] || 'Lendo…';
  tag.dataset.state = trk.state;
  tag.style.transform = `translate(${cx.toFixed(0)}px, ${(top.y - 34).toFixed(0)}px) translateX(-50%)`;
  tag.classList.add('on');
  trk.raf = requestAnimationFrame(trackDraw);
}
async function camStart() {
  const st = $('#camst');
  const btn = $('[data-act="camstart"]');
  const video = $('.scan-cam');
  const say = (m) => {
    if (st) st.textContent = m;
  };
  if (!video) return;
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    say(
      `A câmera só abre com o app em HTTPS. Use a câmera do celular: ela abre o ${M.app.nome} e registra a presença.`,
    );
    return;
  }
  camStop();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false,
    });
    try {
      const tr = stream.getVideoTracks()[0];
      const c = tr.getCapabilities?.() || {};
      if (c.focusMode?.includes('continuous')) await tr.applyConstraints({ advanced: [{ focusMode: 'continuous' }] });
    } catch (_) {
      /* câmera sem ajuste de foco */
    }
    if (!$('.scan-cam')) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    cam = { stream, stop: false };
    video.srcObject = stream;
    await video.play();
    video.classList.add('on');
    $('.scanner', ov)?.classList.add('cam-live');
    if (btn) btn.hidden = true;
    say('Aponte para o QR. A leitura é automática.');
    const read = await makeReader(video);
    const me = cam;
    let warned = 0;
    let qrInvalidoMedido = false;
    let firm = 0;
    let ultimoCodigo;
    trackReset();
    const tick = async () => {
      if (me.stop) return;
      try {
        const codes = await read();
        const good = codes.find((c) => idPerfilQr(c.v) || qrActivity(c.v) !== undefined);
        if (codes.length) trackSet(good || codes[0], good ? 'ok' : 'outro');
        /* dois quadros seguidos com o mesmo QR do ETAL: trava, acende e só então segue */
        if (good) {
          firm = good.v === ultimoCodigo && performance.now() - (me.goodAt || 0) < 500 ? firm + 1 : 1;
          ultimoCodigo = good.v;
          me.goodAt = performance.now();
        }
        if (good && firm >= 2) {
          const hit = good.v;
          trackSet(good, 'lock');
          buzz([18, 40, 18]);
          const root = $('.scanner', ov);
          if (root) {
            root.dataset.busy = '1';
            root.classList.add('is-locked');
          }
          say('QR reconhecido');
          setTimeout(
            () => {
              if (me.stop) return;
              const id = idPerfilQr(hit);
              if (id && monitorLe) {
                medir('qr_lido', { tipo_qr: 'cracha' });
                monitorRegistrar(hit, id).finally(() => {
                  if (me.stop) return;
                  root?.removeAttribute('data-busy');
                  root?.classList.remove('is-locked');
                  trackReset();
                  ultimoCodigo = undefined;
                  firm = 0;
                  setTimeout(tick, 1200);
                });
                return;
              }
              if (id) {
                medir('qr_lido', { tipo_qr: 'perfil' });
                closeOverlay(() => push('pessoa', { id }));
                return;
              }
              medir('qr_lido', { tipo_qr: byId(qrActivity(hit)) ? 'sala' : 'outro' });
              if (API) {
                apiScan(hit);
                return;
              }
              freezeCam();
              root?.removeAttribute('data-busy');
              if (!demoHit(hit)) toast(`Esse QR não é de uma atividade do ${EVT}.`);
            },
            reduce ? 150 : 900,
          );
          return;
        }
        if (!good && codes.length && Date.now() - warned > 2500) {
          if (!qrInvalidoMedido) medir('qr_falhou', { motivo: 'invalido' });
          qrInvalidoMedido = true;
          warned = Date.now();
          say(`Esse QR não é do ${EVT}. Procure o QR da sala ou da recepção.`);
        }
      } catch (_) {
        /* quadro ainda carregando */
      }
      setTimeout(tick, 60);
    };
    tick();
  } catch (x) {
    if (x?.name === 'NotAllowedError') medir('qr_falhou', { motivo: 'camera_negada' });
    say(
      x && x.name === 'NotAllowedError' ? 'Permita o uso da câmera para ler o QR.' : 'Não foi possível abrir a câmera.',
    );
    if (btn) btn.hidden = false;
  }
}
/* Página que pediu entrada (o painel, por exemplo): ela manda para cá com ?voltar=/caminho e, depois de entrar,
   a pessoa volta direto para ela, sem a abertura do crachá. Fica na sessionStorage para sobreviver à ida ao SUAP. */
const VOLTAR = 'etal-voltar';
function guardarDestino(v) {
  try {
    const d = EVENTO.destino(v);
    if (d) sessionStorage.setItem(VOLTAR, d);
  } catch (_) {
    /* endereço inválido: fica no app */
  }
}
function irParaDestino() {
  let d = null;
  try {
    const salvo = sessionStorage.getItem(VOLTAR);
    if (salvo) d = EVENTO.destino(salvo);
    sessionStorage.removeItem(VOLTAR);
  } catch (_) {
    /* sem sessionStorage: fica no app */
  }
  if (!d) return false;
  location.replace(d);
  return true;
}
async function apiStart() {
  let pagina;
  const qs0 = new URLSearchParams(location.search);
  const qr = qs0.get('qr');
  const login = qs0.get('login');
  const voltar = qs0.get('voltar');
  /* links de fora (o site do evento), guardados para depois do login (que pode passar pelo SUAP):
     ?abrir=<id> abre a atividade; ?inscrever=<id> abre direto o formulário de inscrição da competição */
  const abrir = qs0.get('abrir');
  const inscrever = qs0.get('inscrever');
  if (voltar) guardarDestino(voltar);

  if (qr === 'invalido') setTimeout(qrInvalido, 900);
  else if (qr) localStorage.setItem('etal-qr', JSON.stringify({ token: qr, em: Date.now() }));
  if (abrir) sessionStorage.setItem('etal-abrir', abrir);
  if (inscrever) sessionStorage.setItem('etal-inscrever', inscrever);
  try {
    const demo = !!window.ETAL_CONFIG?.demo;
    const chave = 'etal-programacao-publica-2026:' + API.url('/api/programacao');
    let prog;
    try {
      prog = await API.get('/api/programacao');
      if (!Array.isArray(prog?.sessions)) throw new Error('Programação indisponível');
      // As inscrições podem começar antes de a programação sair.
      if (!prog.sessions.length) {
        pagina = await API.get('/api/pagina');
        if (pagina?.inscricao?.modo !== 'app' && !PREVIA) throw new Error('Programação indisponível');
      }
      if (!demo) prefs.set(chave, JSON.stringify(prog));
    } catch (e) {
      if (demo) throw e;
      try {
        prog = EVENTO.limpar(JSON.parse(prefs.get(chave)));
      } catch (_) {
        prog = null;
      }
      if (!prog?.sessions?.length) {
        vp.innerHTML =
          '<section class="page pad"><h2>Programação indisponível</h2><p>Conecte-se à internet para carregar o evento.</p><button class="btn primary">Tentar novamente</button></section>';
        const tentar = () => location.reload();
        vp.querySelector('button').onclick = tentar;
        window.addEventListener('online', tentar, { once: true });
        return;
      }
      toast('Mostrando a última programação salva neste aparelho.');
    }
    if (!demo) D.notices.length = 0;
    const extra = Object.fromEntries(D.sessions.map((x) => [x.id, x]));
    D.sessions.length = 0;
    /* complementa com o exemplo embarcado só a mesma atividade (mesmo id e mesmo dia): outra edição pode repetir ids */
    prog.sessions.forEach((x) => D.sessions.push({ ...(demo && extra[x.id]?.day === x.day ? extra[x.id] : {}), ...x }));
    applyRoomNumbers(prog.rooms || {}, prog.roomNames || {});
    const datas = D.sessions.length ? D.sessions : [{ date: pagina.evento?.inicio }, { date: pagina.evento?.fim }];
    const cal = !demo && API.calendario(D, datas);
    if (cal) {
      D.event = {
        name: `${EVT} ${cal.ano}`,
        year: cal.ano,
        dates: cal.days.map((d) => d.date),
        source: D.etal.inscricao,
        notice: '',
      };
      if (!D.days.some((d) => d.day === S.agendaDay)) S.agendaDay = D.now.day;
      /* os campeonatos de exemplo são de 2025: fora dos dias desta programação, saem */
      D.tournaments.splice(0, D.tournaments.length, ...D.tournaments.filter((t) => dayOf(t.day)));
    }
    if (window.ETAL_CONFIG?.demo) {
      try {
        const scenario = await API.get('/api/cenario-demo');
        D.event = scenario.event;
        if (Array.isArray(scenario.tournaments)) D.tournaments.splice(0, D.tournaments.length, ...scenario.tournaments);
        if (Array.isArray(scenario.posts)) SOCIAL.seeds.splice(0, SOCIAL.seeds.length, ...scenario.posts);
      } catch (_) {
        /* cenário embarcado disponível sem rede */
      }
    }
    const av = await API.get('/api/avisos').catch(() => []);
    if (av.length || !window.ETAL_CONFIG?.demo) {
      D.notices.length = 0;
      av.forEach((n) => D.notices.push({ time: n.time, title: n.title, text: n.text, org: true }));
    }
  } catch (_) {
    toast('Sem conexão com o servidor: mostrando a programação salva.');
  }
  if (PREVIA) return previaAbrir(pagina);
  if (qr || login || voltar || abrir || inscrever) history.replaceState(history.state, '', location.pathname);
  let me = null;
  try {
    me = await API.get('/api/eu');
  } catch (_) {
    /* não entrou */
  }
  API.live({
    publicacoes: pubAviso,
    aviso: (n) => {
      D.notices.unshift({ time: n.time, title: n.title, text: n.text, fresh: true, org: true });
      notify(n.title, n.text, n.activity);
      buzz([20, 40, 20]);
      if (S.auth && vp.querySelector('.page')) rerender();
    },
    sala: (m) => {
      const x = byId(m.activity);
      if (x) {
        Object.assign(x, { floor: m.floor, zone: m.zone, room: m.room });
        if (S.auth) rerender();
      }
    },
    numeros: (rooms) => {
      applyRoomNumbers(rooms);
      if (S.auth) rerender();
    },
    nomes: (names) => {
      applyRoomNumbers(undefined, names);
      if (S.auth) rerender();
    },
    atividade: (a) => {
      const x = byId(a.id);
      if (x) {
        ['floor', 'zone', 'seats', 'prerequisites'].forEach((k) => {
          if (!(k in a)) delete x[k];
        });
        Object.assign(x, a);
      } else D.sessions.push({ learn: [], materials: [], ...a });
      if (S.auth && vp.querySelector('.page')) rerender();
    },
  });
  if (login && login !== 'ok')
    toast(
      {
        erro: 'Não foi possível entrar. Tente de novo.',
        'suap-indisponivel': 'O SUAP não respondeu. Tente de novo.',
        'suap-ocupado': 'Muita gente entrando agora. Toque em entrar de novo em instantes.',
        'link-expirado': 'Esse link expirou. Peça outro.',
        'google-indisponivel': 'A entrada com o Google não está disponível agora.',
        'google-recusado': 'Esta conta do Google não entra neste evento.',
        'microsoft-indisponivel': 'A entrada com a Microsoft não está disponível agora.',
        'microsoft-recusado': 'Esta conta da Microsoft não entra neste evento.',
        'sigaa-indisponivel': `A entrada pelo ${nomeExterno('sigaa')} não está disponível agora.`,
        'sigaa-recusado': `Não deu para entrar com esta conta do ${nomeExterno('sigaa')}.`,
        'cafe-indisponivel': 'A entrada pela CAFe não está disponível agora.',
        'cafe-recusado': 'A instituição não mandou o seu e-mail. Tente outra forma de entrar.',
        'suap-ja-ligado': `Essa conta do ${LOGIN.nome} já está ligada a outra conta do app. Entre por ela.`,
      }[login] || 'Não foi possível entrar.',
    );
  if (!me) {
    if (login === 'suap-indisponivel' || login === 'erro') suapReserva = true;
    try {
      METODOS_SERVIDOR = await API.get('/api/auth/metodos');
    } catch (_) {
      /* sem a lista, o app mostra o que a marca liga */
    }
    show(build({ s: 'login' }), 'fade');
    return;
  }
  if (login === 'ok') medir('login', { metodo: me.person.source === 'visitante' ? 'visitante' : 'suap' });
  if (irParaDestino()) return;
  apiState(me, pagina);
  S.auth = true;
  show(build(top()), 'fade');
  if (me.pedirMatricula) setTimeout(() => pedirMatricula(me.pedirMatricula), 900);
  inscCarregar();
  setTimeout(enviarPendentes, 2500);
  if (!abrirLinkPendente()) cardIntro(900);
}
function abrirLinkPendente() {
  if (abrirQrDeEntrada() || abrirPerfilPendente()) return true;
  if (!API) return false;
  const abrirDepois = sessionStorage.getItem('etal-abrir');
  const inscreverDepois = sessionStorage.getItem('etal-inscrever');
  sessionStorage.removeItem('etal-abrir');
  sessionStorage.removeItem('etal-inscrever');
  if (inscreverDepois && byId(inscreverDepois)) setTimeout(() => inscAbrirDireto(inscreverDepois), 600);
  else if (abrirDepois && byId(abrirDepois)) setTimeout(() => openActivity(abrirDepois), 600);
  else return false;
  return true;
}

/* ===== app/29-inicio-do-app.js ===== */
/* app/29-inicio-do-app.js · início do app.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---------------- início ---------------- */
setInterval(checkReminders, 30000);
netState();
const openParam = new URLSearchParams(location.search).get('abrir');
if (!API) inscCarregar();
if (openParam && !API) setTimeout(() => openActivity(openParam), 900);
const inscreverParam = new URLSearchParams(location.search).get('inscrever');
if (inscreverParam && !API) setTimeout(() => inscAbrirDireto(inscreverParam), 900);
const clock = $('#clock');
if (clock) clock.textContent = D.now.time;
/* Atalhos de demonstração: ?tela=home, agenda, atividade, aula, mapa, credencial, campeonato... */
const q = API && !window.ETAL_CONFIG?.demo ? null : new URLSearchParams(location.search).get('tela');
if (history.state && history.state.etal) {
  navSkip += 1;
  history.go(-history.state.etal);
}
const qs = new URLSearchParams(location.search);
if (qs.get('fps')) UI.fps = true;
if (qs.get('ceu')) {
  skyHour = +qs.get('ceu');
  horaManual = true;
}
if (qs.get('tema')) UI.mode = qs.get('tema') === 'dark' ? 'escuro' : 'claro';
if (qs.get('paleta')) UI.theme = qs.get('paleta');
applyUI();
syncMapHour();
window.Campus3D.setLayers?.(UI.layers);
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
  if (UI.mode === 'auto') {
    applyUI();
    rerender();
  }
});
if (mapSaved && mapSaved.seen ? mapSaved.flat : UI.view === '2d') window.Campus3D.setFlat(true);
/* /demo: a programação é a de verdade, só lida do servidor (GET público). Inscrições, presenças, publicações e o resto
   ficam neste navegador, como no protótipo: nada é gravado no banco nem vai para o SUAP. */
async function demoProgramacao() {
  try {
    const r = await fetch(EVENTO.url('/api/programacao'), { credentials: 'omit' });
    if (!r.ok) return;
    const prog = EVENTO.limpar(await r.json());
    if (!Array.isArray(prog.sessions) || !prog.sessions.length) return;
    D.sessions.length = 0;
    prog.sessions.forEach((x) => D.sessions.push({ ...x }));
    applyRoomNumbers(prog.rooms || {}, prog.roomNames || {});
    const cal = window.etalCalendario(D, D.sessions);
    if (cal) {
      D.event = {
        ...D.event,
        name: `${EVT} ${cal.ano}`,
        year: cal.ano,
        dates: cal.days.map((d) => d.date),
        notice: '',
      };
      /* antes do evento o relógio pararia às 00:00; no teste, começa às 8h do primeiro dia */
      if (D.now.fixo === '00:00') Object.assign(D.now, { fixo: '08:00', time: '08:00', demo: true });
      S.agendaDay = D.now.day;
      D.tournaments.splice(0, D.tournaments.length, ...D.tournaments.filter((t) => dayOf(t.day)));
    }
    if (S.auth) rerender();
  } catch (_) {
    /* sem rede: fica a programação de exemplo */
  }
}
if (window.ETAL_DEMO) demoProgramacao();
const perfilQr = idPerfilQr(location.href);
if (perfilQr) {
  sessionStorage.setItem('etal-perfil-qr', perfilQr);
  const url = new URL(location.href);
  url.searchParams.delete('perfil');
  history.replaceState(history.state, '', url);
}
if (!q && API) {
  apiStart();
  return;
}
if (!API && qs.get('qr')) {
  if (qrActivity(qs.get('qr')) !== undefined)
    try {
      sessionStorage.setItem('etal-qr-demo', qs.get('qr'));
    } catch (_) {
      /* opcional */
    }
  history.replaceState(history.state, '', location.pathname);
}
if (!q) {
  const saved = store.get(SAVE_KEY);
  if (saved) {
    applyProfile(saved);
    S.auth = true;
    telaGrande();
    show(build(top()), 'fade');
    if (!abrirPerfilPendente()) qrPendente();
    return;
  }
  show(build({ s: 'login' }), 'fade');
  return;
}
if (q === 'login') {
  show(build({ s: 'login' }), 'fade');
  return;
}
if (q === 'visitante') {
  S.lgMode = 'guest';
  show(build({ s: 'login' }), 'fade');
  return;
}
S.auth = true;
applyProfile(D.person);
const ok = () => {
  S.credAt = D.now.time;
};
const setups = {
  home: () => {},
  'home-ok': ok,
  comunidade: () => {
    S.tab = 'community';
  },
  'comunidade-ok': () => {
    ok();
    S.tab = 'community';
  },
  mural: () => {
    S.tab = 'community';
    communityMode = 'wall';
  },
  moderacao: () => {
    ok();
    S.tab = 'profile';
    S.stacks.profile.push({ s: 'orgCommunity' });
  },
  chat: () => {
    ok();
    S.tab = 'community';
    communityMode = 'chat';
  },
  agenda: () => {
    S.tab = 'agenda';
  },
  atividade: () => {
    S.stacks.home.push({ s: 'activity', p: { id: 'react-native' } });
  },
  aula: () => {
    ok();
    S.present['react-native'] = '14:03';
    S.stacks.home.push({ s: 'activity', p: { id: 'react-native' } });
  },
  compartilhar: () => {
    setups.aula();
    setTimeout(() => openOverlay(Overlays.share('react-native'), 'share'), 300);
  },
  mapa: () => {
    S.tab = 'map';
  },
  campus: () => {
    S.tab = 'map';
    S.mapView = 'campus';
  },
  bloco: () => {
    S.tab = 'map';
    S.mapView = 'bloco';
  },
  nadic: () => {
    S.stacks.home.push({ s: 'nadic' });
  },
  etal: () => {
    S.stacks.home.push({ s: 'etal' });
  },
  agendaVazia: () => {
    S.tab = 'agenda';
    S.agendaDay = 28;
    S.agendaFilter = 'saved';
    S.saved.delete('saude-mental');
  },
  perf: () => {
    S.tab = 'profile';
    S.stacks.profile.push({ s: 'perf' });
  },
  palestrante: () => {
    S.stacks.home.push({ s: 'speaker', p: { id: 'react-native' } });
  },
  personalizar: () => {
    S.tab = 'profile';
    S.stacks.profile.push({ s: 'personalizar' });
  },
  mais: () => {
    S.tab = 'profile';
    S.stacks.profile.push({ s: 'mais' });
  },
  retro: () => {
    S.tab = 'profile';
    setTimeout(() => retroOpen(true), 400);
  },
  colmeia: () => {
    ok();
    S.present['react-native'] = D.now.time;
    S.ratings['react-native'] = 5;
    S.stacks.home.push({ s: 'colmeia' });
  },
  'home-favos': () => {
    ok();
    S.present['react-native'] = D.now.time;
    S.ratings['react-native'] = 5;
  },
  rota: () => {
    S.tab = 'map';
    S.mapView = 'bloco';
    S.mapFloor = 2;
    S.mapZone = 'labs-norte-2';
    S.mapRoute = true;
    S.pending = true;
    S.journeying = true;
  },
  qr: () => {
    setTimeout(() => {
      openOverlay(Overlays.scan(), 'scan');
      setTimeout(camStart, 350);
    }, 300);
  },
  meuqr: () => {
    ok();
    setTimeout(() => openOverlay(Overlays.scan('meu'), 'scan'), 300);
  },
  palestrantes: () => {
    S.stacks.home.push({ s: 'speakers' });
  },
  certificados: () => {
    ok();
    S.present['react-native'] = '14:03';
    S.stacks.home.push({ s: 'certificates' });
  },
  contatos: () => {
    S.stacks.home.push({ s: 'network' });
  },
  org: () => {
    ok();
    S.tab = 'profile';
    S.stacks.profile.push({ s: 'org' });
  },
  sobre: () => {
    S.tab = 'profile';
    S.stacks.profile.push({ s: 'sobre' });
  },
  materiais: () => {
    S.stacks.home.push({ s: 'materials' });
  },
  boasvindas: () => {
    ok();
    S.newComb = 'cred';
    setTimeout(() => openOverlay(Overlays.welcome(D.combs[0]), 'welcome'), 300);
  },
  favo: () => {
    ok();
    S.present['react-native'] = D.now.time;
    setTimeout(() => {
      S.newComb = 'react-native';
      combToast(D.combs[1]);
    }, 900);
  },
  credencial: () => {
    ok();
    S.tab = 'profile';
    S.stacks.profile.push({ s: 'credential' });
  },
  avisos: () => {
    S.stacks.home.push({ s: 'notices' });
  },
  perfil: () => {
    S.tab = 'profile';
  },
  campeonatos: () => {
    S.tab = 'profile';
    S.stacks.profile.push({ s: 'games' });
  },
  campeonato: () => {
    S.tab = 'profile';
    S.stacks.profile.push({ s: 'games' }, { s: 'tournament', p: { id: 'mk' } });
  },
  fifa: () => {
    S.tab = 'profile';
    S.tourTab = 'jogadores';
    S.stacks.profile.push({ s: 'games' }, { s: 'tournament', p: { id: 'fifa' } });
  },
  cartao: () => {
    S.stacks.home.push({ s: 'cartao', p: { intro: 1 } });
  },
  'aula-fim': () => {
    ok();
    S.present['react-native'] = '14:03';
    S.left['react-native'] = '15:52';
    S.stacks.home.push({ s: 'activity', p: { id: 'react-native' } });
  },
  avaliar: () => {
    ok();
    S.present['react-native'] = '14:03';
    S.left['react-native'] = '15:52';
    S.stacks.home.push({ s: 'activity', p: { id: 'react-native' } });
    setTimeout(() => openOverlay(Overlays.avaliar('react-native', 5), 'ask'), 500);
  },
  pessoas: () => {
    S.tab = 'profile';
    S.stacks.profile.push({ s: 'pessoas' });
  },
  pessoa: () => {
    S.tab = 'profile';
    const p = pessoasLocais()[0];
    if (p) S.stacks.profile.push({ s: 'pessoas' }, { s: 'pessoa', p: { id: p.id } });
  },
};
(setups[q] || (() => {}))();
telaGrande();
wideMq.addEventListener('change', () => location.reload());
show(build(top()), 'fade');
})();
