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
