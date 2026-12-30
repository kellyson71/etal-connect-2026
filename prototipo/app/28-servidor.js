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
