// Monta prototipo/app.js e prototipo/app.css a partir das partes em prototipo/app/ e prototipo/estilos/
// (na ordem dos números; as partes do JS rodam no mesmo escopo). Os dois arquivos são gerados: edite as partes.
// Também aplica a marca do evento (backend/app/marca.json, ou o arquivo em MARCA=) ao marca.js, ao manifest e aos
// trechos <!-- marca:… --> das páginas. Ver docs/white-label.md.
// Uso: node scripts/app/montar-app.mjs [--verificar]
//      MARCA=caminho/marca.json node scripts/app/montar-app.mjs   (outro evento ou outra instituição)
import fs from 'node:fs';
import path from 'node:path';

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const proto = path.join(raiz, 'prototipo');
const partes = (dir, ext) =>
  fs
    .readdirSync(path.join(proto, dir))
    .filter((f) => f.endsWith(ext))
    .sort();
const ler = (dir, f) => fs.readFileSync(path.join(proto, dir, f), 'utf8');

/* Marca do evento: nomes, instituição, login, grupo que realiza e cores. Uma fonte só para o app, o painel e a API. */
export const arquivoMarca = () => path.resolve(process.env.MARCA || path.join(raiz, 'backend/app/marca.json'));
export const lerMarca = () => JSON.parse(fs.readFileSync(arquivoMarca(), 'utf8'));
/* Perfis de visual prontos (backend/app/perfis.json): cores, cores dos gráficos e topo da tela inicial. A marca escolhe
   um em visual.perfil e pode trocar qualquer parte; o que ela não disser vem do perfil. */
export const lerPerfis = () => JSON.parse(fs.readFileSync(path.join(raiz, 'backend/app/perfis.json'), 'utf8'));
export function marcaComPerfil(m = lerMarca(), perfis = lerPerfis()) {
  const nome = m.visual?.perfil;
  if (!nome) return m;
  const p = perfis[nome];
  if (!p) throw new Error(`visual.perfil "${nome}" não existe em backend/app/perfis.json`);
  const cor = m.app.cor || p.app.cor;
  /* os tons do perfil só valem com a cor do perfil; outra cor gera os próprios tons */
  const tons = cor.toLowerCase() === p.app.cor.toLowerCase() ? p.app.cores : {};
  return {
    ...m,
    app: { ...m.app, cor, cores: { ...tons, ...(m.app.cores || {}) } },
    graficos: { ...(p.graficos || {}), ...(m.graficos || {}) },
    visual: { ...(p.visual || {}), ...m.visual },
  };
}
const escHtml = (t) =>
  String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const absoluto = (url, base) =>
  /^https?:\/\//.test(url) ? url : new URL(url, base || 'https://exemplo.invalid/').href;

/* Tons da cor da marca. Quem não informar app.cores ganha os tons calculados a partir de app.cor. */
const hex2hsl = (h) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b),
    l = (mx + mn) / 2,
    d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(hh * 60 + 360) % 360, s, l];
};
const hsl2hex = (h, s, l) => {
  const lim = (x) => Math.min(1, Math.max(0, x));
  [s, l] = [lim(s), lim(l)];
  const c = (1 - Math.abs(2 * l - 1)) * s,
    x = c * (1 - Math.abs(((h / 60) % 2) - 1)),
    m = l - c / 2;
  const [r, g, b] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x];
  return (
    '#' +
    [r, g, b]
      .map((v) =>
        Math.round((v + m) * 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
};
export function coresDaMarca(marca = lerMarca()) {
  const m = marcaComPerfil(marca);
  const base = m.app.cor;
  if (!/^#[0-9a-f]{6}$/i.test(base)) throw new Error(`app.cor precisa ser #rrggbb, veio ${base}`);
  const [h, s, l] = hex2hsl(base.toLowerCase());
  return {
    principal: base.toLowerCase(),
    clara: hsl2hex(h, s, l + 0.07),
    escura: hsl2hex(h, s, l - 0.04),
    noite: hsl2hex(h, Math.min(s, 0.6), Math.min(l + 0.2, 0.55)),
    tintaNoite: hsl2hex(h, 1, 0.88),
    /* gráficos do painel: quem é da instituição, a mesma cor no tema noturno e os visitantes */
    membros: hsl2hex(h, Math.min(s, 0.6), Math.min(l + 0.2, 0.55)),
    membrosNoite: hsl2hex(h, 0.7, 0.75),
    /* verde para os visitantes; se a marca já é verde, âmbar, para as duas barras não se confundirem */
    visitantes: h >= 70 && h <= 175 ? '#b36b14' : '#4f9a22',
    ...(m.app.cores || {}),
    ...(m.graficos || {}),
  };
}
const varsDaCor = (c) =>
  `:root{--marca:${c.principal};--marca-clara:${c.clara};--marca-escura:${c.escura};--marca-noite:${c.noite};--marca-tinta-noite:${c.tintaNoite};--marca-grafico-1:${c.membros};--marca-grafico-1-noite:${c.membrosNoite};--marca-grafico-2:${c.visitantes}}`;

export function montarMarcaJs(m = lerMarca()) {
  return (
    '/* Marca do evento. GERADO por scripts/app/montar-app.mjs a partir de backend/app/marca.json: não editar aqui. */\n' +
    `window.MARCA = ${JSON.stringify(marcaComPerfil(m), null, 2)};\n`
  );
}

export function montarManifest(m = lerMarca()) {
  const icone = { src: 'assets/pwa/icon-192.png', sizes: '192x192' };
  const manifest = {
    name: m.app.nome,
    short_name: m.app.curto,
    description: m.app.descricao,
    lang: 'pt-BR',
    // O id implícito é a start_url resolvida na pasta de cada evento. Um id './' apontaria para a raiz da origem.
    start_url: './?origem=app',
    scope: './',
    display: 'standalone',
    orientation: 'portrait',
    background_color: m.app.cor,
    theme_color: m.app.cor,
    categories: ['education', 'events'],
    icons: [
      { src: 'assets/pwa/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: 'assets/pwa/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: 'assets/pwa/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Minha agenda', url: './?tela=agenda', icons: [icone] },
      { name: `Mapa do ${m.instituicao.lugar}`, url: './?tela=mapa', icons: [icone] },
    ],
  };
  return JSON.stringify(manifest, null, 2) + '\n';
}

/* Trechos das páginas que dependem da marca, entre <!-- marca:nome --> e <!-- /marca:nome -->. */
export function trechosMarca(m = lerMarca()) {
  const a = m.app,
    e = m.evento,
    i = m.instituicao;
  const evAno = `${e.sigla} ${e.ano}`;
  const img = absoluto(a.imagem, a.url);
  const icone = a.icone || 'assets/icon.svg';
  return {
    cabecalho: [
      `<title>${escHtml(a.nome)}</title>`,
      `<meta name="apple-mobile-web-app-title" content="${escHtml(a.curto)}">`,
      `<meta name="description" content="${escHtml(`Programação, crachá com QR e mapa do ${i.lugar} do ${evAno}, o ${e.nome}.`)}">`,
      `<meta name="theme-color" content="${escHtml(a.cor)}">`,
      `<meta property="og:site_name" content="${escHtml(a.nome)}">`,
      `<meta property="og:title" content="${escHtml(`${a.nome} · ${evAno}`)}">`,
      `<meta property="og:description" content="${escHtml(`Programação, crachá com QR e mapa do ${i.lugar}. ${e.periodo}, ${i.nome}.`)}">`,
      `<meta property="og:url" content="${escHtml(a.url)}">`,
      `<meta property="og:image" content="${escHtml(img)}">`,
      `<meta property="og:image:alt" content="${escHtml(`${a.nome}: ${evAno}, ${e.periodo}, ${i.nome}`)}">`,
    ].join('\n'),
    cor: `<style>${varsDaCor(coresDaMarca(m))}</style>`,
    rodape: `<p class="stage-note">${escHtml(`${a.nome} · ${e.edicao}`)}</p>`,
    'titulo-painel': `<title>Painel da organização · ${escHtml(a.nome)}</title>`,
    'titulo-professor': `<title>Painel do professor · ${escHtml(a.nome)}</title>`,
    'titulo-homologacao': `<title>Homologação · ${escHtml(a.nome)}</title>`,
    'titulo-qrs': `<title>QR Codes de teste · ${escHtml(a.nome)}</title>`,
    /* ícone do app (app.icone, padrão o hexágono do ETAL) na aba e nos cabeçalhos dos painéis */
    icone: `<link rel="icon" href="${escHtml(icone)}" type="image/svg+xml">`,
    'marca-painel': `<a class="side-brand" href="#visao"><img src="${escHtml(icone)}" alt="" width="30" height="30"><span><b>${escHtml(a.palavra)}</b> ${escHtml(a.complemento || '')}<small>Organização</small></span></a>`,
    'marca-professor': `<a class="pf-marca" href="./"><img src="${escHtml(icone)}" alt="" width="30" height="30"><span><b>${escHtml(`${a.palavra} ${a.complemento || ''}`.trim())}</b><small>Painel do professor</small></span></a>`,
    'nome-app': escHtml(a.nome),
  };
}

export function aplicarMarca(html, m = lerMarca()) {
  const trechos = trechosMarca(m);
  for (const v of Object.values(coresDaMarca(m)))
    if (!/^#[0-9a-f]{6}$/i.test(v)) throw new Error(`app.cores só aceita #rrggbb, veio ${v}`);
  return html.replace(/<!-- marca:([a-z-]+) -->\n[\s\S]*?\n<!-- \/marca:\1 -->/g, (todo, nome) =>
    nome in trechos ? `<!-- marca:${nome} -->\n${trechos[nome]}\n<!-- /marca:${nome} -->` : todo,
  );
}
const comMarca = (pagina) => () => aplicarMarca(fs.readFileSync(path.join(proto, pagina), 'utf8'));

export function montarJs() {
  let out =
    '/* ETAL Connect · app do participante.\n' +
    '   GERADO por scripts/app/montar-app.mjs a partir de prototipo/app/ (um arquivo por assunto): não editar aqui. */\n' +
    '(() => {\n' +
    "  'use strict';\n";
  for (const f of partes('app', '.js')) out += `\n/* ===== app/${f} ===== */\n` + ler('app', f);
  return out + '})();\n';
}

export function montarCss() {
  let out =
    '/* ETAL Connect · estilos do app.\n' +
    '   GERADO por scripts/app/montar-app.mjs a partir de prototipo/estilos/: não editar aqui. */\n';
  for (const f of partes('estilos', '.css')) out += `\n/* ===== estilos/${f} ===== */\n` + ler('estilos', f);
  return out;
}

const SAIDAS = [
  [
    'chaves-2026.js',
    () =>
      '/* Gerado a partir de backend/app/chaves_2026.json */\nwindow.JOGOS.chaves = ' +
      fs.readFileSync(path.join(raiz, 'backend/app/chaves_2026.json'), 'utf8').trimEnd() +
      ';\n',
  ],
  ['app.js', montarJs],
  ['app.css', montarCss],
  ['marca.js', () => montarMarcaJs()],
  ['manifest.webmanifest', () => montarManifest()],
  ...['index.html', 'admin.html', 'professor.html', 'homologacao.html', 'qrs.html', 'telao.html'].map((p) => [
    p,
    comMarca(p),
  ]),
];

if (process.argv[1] === new URL(import.meta.url).pathname) {
  let ok = true;
  for (const [nome, montar] of SAIDAS) {
    const novo = montar();
    const alvo = path.join(proto, nome);
    if (process.argv.includes('--verificar')) {
      const atual = fs.existsSync(alvo) ? fs.readFileSync(alvo, 'utf8') : '';
      if (atual !== novo) {
        console.error(`prototipo/${nome} está desatualizado: rode npm run app`);
        ok = false;
      }
    } else if (!fs.existsSync(alvo) || fs.readFileSync(alvo, 'utf8') !== novo) {
      fs.writeFileSync(alvo, novo);
      console.log(`prototipo/${nome}: ${novo.split('\n').length} linhas`);
    }
  }
  if (!ok) process.exit(1);
  if (process.argv.includes('--verificar')) console.log('prototipo/app.js, app.css e a marca em dia');
}
