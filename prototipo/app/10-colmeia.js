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
  const evento = [D.event?.name || 'ETAL', periodoEvento(true)].filter(Boolean).join(' · ');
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
      <text x="540" y="1270" text-anchor="middle" fill="#ffffff" fill-opacity=".5" font-size="26" font-weight="500" letter-spacing="1">ETAL Connect · IFRN Campus Pau dos Ferros</text>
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
