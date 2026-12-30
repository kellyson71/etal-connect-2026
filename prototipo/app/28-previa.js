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
