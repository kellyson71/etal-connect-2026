/* Service worker do ETAL Connect.
   Guarda o app no aparelho para abrir sem internet: a internet do campus costuma cair com o evento cheio.
   - Páginas, scripts e estilos: consulta a rede antes de usar a cópia offline.
   - Imagens e fontes: usa a cópia guardada e atualiza em segundo plano.
   - Login (api/): sempre pela rede, nunca guardado.
   A lista e a versão abaixo são geradas por scripts/app/build-pwa.py. */
/* <gerado> */
const VERSION = '659dfb8e9f';
const CORE = ["index.html", "manifest.webmanifest", "config.js", "evento.js", "marca.js", "marca-ajustes.js", "api.js", "vendor/html-to-image.js", "vendor/jsQR.js", "vendor/qrcode.js", "vendor/zxing-reader.js", "vendor/zxing_reader.wasm", "app.js", "app.css", "community.js", "community.css", "data.js", "chaves-2026.js", "resultados.js", "plan-data.js", "campus-data.js", "campus-fundo.js", "campus-limpo.js", "campus-entorno.js", "campus-verde.js", "sprites.js", "campus3d.js", "assets/banner-fifa.jpg", "assets/community/avatar-ana.svg", "assets/community/avatar-julia.svg", "assets/community/avatar-lucas.svg", "assets/community/encontro.jpg", "assets/community/equipe.jpg", "assets/community/ideias.jpg", "assets/community/projeto.jpg", "assets/credito/kellyson71.jpg", "assets/etal-logo.png", "assets/games/bomberman.jpg", "assets/games/clashroyale.jpg", "assets/games/fc26.jpg", "assets/games/fifa.jpg", "assets/games/guitarhero3.jpg", "assets/games/mariokart8.jpg", "assets/games/mk1.jpg", "assets/games/mk11.jpg", "assets/games/smash.jpg", "assets/games/valorant.jpg", "assets/icon.svg", "assets/logo-mk.png", "assets/materiais/react-native-expo-slides.pdf", "assets/nadic-logo.svg", "assets/og-etal.jpg", "assets/pwa/apple-touch-icon.png", "assets/pwa/icon-192.png", "assets/pwa/icon-512.png", "assets/pwa/maskable-512.png", "assets/regulamentos/competicao-de-programacao.pdf", "assets/regulamentos/initium-ctf.pdf", "assets/speakers/adryan-erik.jpg", "assets/speakers/alex-amorim.jpg", "assets/speakers/aluisio-igor.jpg", "assets/speakers/beatriz-soares.jpg", "assets/speakers/caio-enzo.jpg", "assets/speakers/davi-bibiano.jpg", "assets/speakers/elionai-melo.jpg", "assets/speakers/fernando-lucas.jpg", "assets/speakers/gustavo-leitao.jpg", "assets/speakers/heitor-queiroga.jpg", "assets/speakers/hian-sebasthian.jpg", "assets/speakers/jilcimar-fernandes.jpg", "assets/speakers/joao-manoel.jpg", "assets/speakers/kellyson-raphael.jpg", "assets/speakers/klaywin-ryan.jpg", "assets/speakers/lucas-nunes.jpg", "assets/speakers/luiz.jpg", "assets/speakers/pedro-heitor.jpg", "assets/speakers/pedro-henrique.jpg", "assets/speakers/rex-medeiros.jpg", "assets/speakers/samuel-franklin.jpg", "assets/speakers/tallys-cesar.jpg", "assets/sprites/cobble-color-dark.webp", "assets/sprites/cobble-color-light.webp", "assets/sprites/cobble-mono-dark.webp", "assets/sprites/cobble-mono-light.webp", "assets/sprites/houses-color-dark.webp", "assets/sprites/houses-color-light.webp", "assets/sprites/houses-mono-dark.webp", "assets/sprites/houses-mono-light.webp", "assets/sprites/ribs-color-dark.webp", "assets/sprites/ribs-color-light.webp", "assets/sprites/ribs-event-dark.webp", "assets/sprites/ribs-event-light.webp", "assets/sprites/ribs-mono-dark.webp", "assets/sprites/ribs-mono-light.webp", "assets/sprites/roof-color-dark.webp", "assets/sprites/roof-color-light.webp", "assets/sprites/roof-event-blue-dark.webp", "assets/sprites/roof-event-blue-light.webp", "assets/sprites/roof-event-dark.webp", "assets/sprites/roof-event-honey-dark.webp", "assets/sprites/roof-event-honey-light.webp", "assets/sprites/roof-event-light.webp", "assets/sprites/roof-mono-dark.webp", "assets/sprites/roof-mono-light.webp", "assets/sprites/telha-color-dark.webp", "assets/sprites/telha-color-light.webp", "assets/sprites/telha-mono-dark.webp", "assets/sprites/telha-mono-light.webp", "assets/sprites/trees-color-dark.webp", "assets/sprites/trees-color-light.webp", "assets/sprites/trees-mono-dark.webp", "assets/sprites/trees-mono-light.webp", "assets/sprites/wall-color-dark.webp", "assets/sprites/wall-color-light.webp", "assets/sprites/wall-event-blue-dark.webp", "assets/sprites/wall-event-blue-light.webp", "assets/sprites/wall-event-dark.webp", "assets/sprites/wall-event-honey-dark.webp", "assets/sprites/wall-event-honey-light.webp", "assets/sprites/wall-event-light.webp", "assets/sprites/wall-mono-dark.webp", "assets/sprites/wall-mono-light.webp", "assets/suap-logo.svg", "mapa3d/assets/modelos/plant_bushDetailed.glb", "mapa3d/assets/modelos/plant_bushLarge.glb", "mapa3d/assets/modelos/tree_default.glb", "mapa3d/assets/modelos/tree_detailed.glb", "mapa3d/assets/modelos/tree_fat.glb", "mapa3d/assets/modelos/tree_oak.glb", "mapa3d/assets/modelos/tree_palmBend.glb", "mapa3d/assets/modelos/tree_palmDetailedShort.glb", "mapa3d/assets/modelos/tree_palmDetailedTall.glb", "mapa3d/assets/modelos/tree_palmTall.glb", "mapa3d/assets/modelos/tree_plateau.glb", "mapa3d/assets/sketchbook/boxman.glb", "mapa3d/assets/sketchbook/car.glb", "mapa3d/index.html", "mapa3d/src/abertura.js", "mapa3d/src/camera.js", "mapa3d/src/cartum.js", "mapa3d/src/colisao.js", "mapa3d/src/contornos.js", "mapa3d/src/dados.js", "mapa3d/src/detalhes.js", "mapa3d/src/entorno.js", "mapa3d/src/estilo.js", "mapa3d/src/geo.js", "mapa3d/src/gestos.js", "mapa3d/src/interface.css", "mapa3d/src/interface.js", "mapa3d/src/interior.js", "mapa3d/src/main.js", "mapa3d/src/moveis.js", "mapa3d/src/palco.js", "mapa3d/src/passeio.js", "mapa3d/src/predios.js", "mapa3d/src/principal.js", "mapa3d/src/rotas.js", "mapa3d/src/subidas.js", "mapa3d/src/terreno.js", "mapa3d/src/texturas.js", "mapa3d/src/vegetacao.js", "mapa3d/src/viagem.js", "mapa3d/vendor/addons/controls/MapControls.js", "mapa3d/vendor/addons/controls/OrbitControls.js", "mapa3d/vendor/addons/loaders/GLTFLoader.js", "mapa3d/vendor/addons/utils/BufferGeometryUtils.js", "mapa3d/vendor/three.module.min.js"];
/* </gerado> */
self.importScripts('evento.js');
const { cache, extras: RUNTIME } = self.ETAL_EVENTO;
const SHELL = cache + VERSION;
const scope = self.registration.scope;
const app = (url) => url.startsWith(scope) && /^(?:index\.html|demo)?(?:[?#]|$)/.test(url.slice(scope.length));

self.addEventListener('install', (e) => {
  /* cache: 'reload': a versão nova busca os arquivos no servidor, não no cache HTTP do navegador (senão "atualizava"
     guardando o app.js antigo) */
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith(cache) && k !== SHELL).map((k) => caches.delete(k)));
      await self.clients.claim();
      const all = await self.clients.matchAll({ type: 'window' });
      all.filter((c) => app(c.url)).forEach((c) => c.postMessage({ type: 'ready', version: VERSION }));
    })(),
  );
});

self.addEventListener('message', (e) => {
  if (e.data?.type === 'skip') self.skipWaiting();
  if (e.data?.type === 'notify') self.registration.showNotification(e.data.title, e.data.options || {});
});

const fresh = (req, cacheName) =>
  fetch(req, { cache: 'no-cache' }).then((res) => {
    if (res.ok || res.type === 'opaque') {
      const copy = res.clone();
      caches.open(cacheName).then((c) => c.put(req, copy));
    }
    return res;
  });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET') return;
  const fonts = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  // A raiz também controla /e/ até o primeiro registro de cada evento.
  if (!fonts) {
    if (!url.href.startsWith(scope)) return;
    if (/^(?:e|api|q|web|painel|inscricao|apresentacao)(?:[./?#]|$)/.test(url.href.slice(scope.length))) return;
  }
  // A raiz da plataforma pode responder com a apresentação. Só index.html é guardado para abrir o app.
  if (app(url.href)) {
    if (req.mode !== 'navigate') return;
    e.respondWith(
      fetch(req, { cache: 'no-cache' }).catch(async () => {
        const shell = await caches.open(SHELL);
        return (await shell.match('index.html')) || Response.error();
      }),
    );
    return;
  }
  e.respondWith(
    (async () => {
      const nome = fonts ? RUNTIME : SHELL;
      const hit = await (await caches.open(nome)).match(req, { ignoreSearch: !fonts });
      const net = fresh(req, nome).catch(() => null);
      if (url.origin === self.location.origin && /(?:\.html|\.js|\.css|\.webmanifest)$/.test(url.pathname))
        return (await net) || hit || Response.error();
      if (hit) {
        e.waitUntil(net);
        return hit;
      }
      return (await net) || Response.error();
    })(),
  );
});

/* Toque na notificação de um lembrete: abre o app na atividade. */
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const id = e.notification.data?.id;
  e.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const c = all.find((client) => app(client.url));
      if (c) {
        await c.focus();
        if (id) c.postMessage({ type: 'open', id });
        return;
      }
      await self.clients.openWindow(id ? `./?abrir=${encodeURIComponent(id)}` : './');
    })(),
  );
});
