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
