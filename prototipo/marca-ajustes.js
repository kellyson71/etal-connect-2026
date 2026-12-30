/* Ajustes da marca feitos no painel (Configurações do evento): nome, logo, cor, formas de entrar e módulos.
   Roda logo depois do marca.js e antes do resto, em todas as páginas. Aplica na hora os últimos ajustes guardados neste
   aparelho e, com servidor, busca /api/marca: se mudou, guarda e recarrega a página uma vez. Sem servidor (protótipo),
   vale o que o painel guardou neste navegador. */
(() => {
  const M = window.MARCA;
  if (!M) return;
  const CHAVE = 'marca-ajustes';
  const { localStorage, sessionStorage, url, demo } = window.ETAL_EVENTO;
  const comApi = window.ETAL_CONFIG?.api != null && !demo;
  const ler = () => {
    try {
      return JSON.parse(localStorage.getItem(CHAVE)) || null;
    } catch (_) {
      return null;
    }
  };
  const mesclar = (a, b) => {
    for (const [k, v] of Object.entries(b || {}))
      if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') mesclar(a[k], v);
      else a[k] = v;
    return a;
  };
  /* Tons da cor, como o scripts/app/montar-app.mjs faz na montagem (coresDaMarca). */
  const hex2hsl = (h) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const l = (mx + mn) / 2;
    const d = mx - mn;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    const hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [(hh * 60 + 360) % 360, s, l];
  };
  const hsl2hex = (h, s, l) => {
    const lim = (x) => Math.min(1, Math.max(0, x));
    [s, l] = [lim(s), lim(l)];
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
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
  const tons = (cor) => {
    const [h, s, l] = hex2hsl(cor.toLowerCase());
    return {
      '--marca': cor.toLowerCase(),
      '--marca-clara': hsl2hex(h, s, l + 0.07),
      '--marca-escura': hsl2hex(h, s, l - 0.04),
      '--marca-noite': hsl2hex(h, Math.min(s, 0.6), Math.min(l + 0.2, 0.55)),
      '--marca-tinta-noite': hsl2hex(h, 1, 0.88),
      '--marca-grafico-1': hsl2hex(h, Math.min(s, 0.6), Math.min(l + 0.2, 0.55)),
      '--marca-grafico-1-noite': hsl2hex(h, 0.7, 0.75),
      '--marca-link': cor.toLowerCase(),
      '--marca-suave': hsl2hex(h, Math.min(s, 0.6), 0.94),
      '--marca-link-noite': hsl2hex(h, Math.min(s, 0.7), 0.75),
      '--marca-suave-noite': hsl2hex(h, Math.min(s, 0.45), 0.25),
      '--marca-grafico-2': h >= 70 && h <= 175 ? '#b36b14' : '#4f9a22',
    };
  };
  /* A secundária marca o que está feito, ligado ou acontecendo agora. */
  const tons2 = (cor) => {
    const [h, s, l] = hex2hsl(cor.toLowerCase());
    return {
      '--marca-2': cor.toLowerCase(),
      '--marca-2-sobre': '#ffffff',
      '--marca-2-fundo': hsl2hex(h, Math.min(s, 0.6), 0.93),
      '--marca-2-tinta': hsl2hex(h, s, Math.min(l, 0.27)),
      '--marca-2-noite': hsl2hex(h, Math.min(s, 0.6), Math.min(l + 0.2, 0.55)),
      '--marca-2-fundo-noite': hsl2hex(h, Math.min(s, 0.45), 0.2),
      '--marca-2-tinta-noite': hsl2hex(h, Math.min(s, 0.8), 0.8),
    };
  };
  /* a marca do arquivo, antes dos ajustes: é o "padrão" da tela de configurações */
  window.MARCA_BASE = JSON.parse(JSON.stringify(M));
  const guardado = ler();
  const aj = guardado?.ajustes || {};
  const nomeAntigo = M.app.nome;
  mesclar(M, window.ETAL_EVENTO.limpar(JSON.parse(JSON.stringify(aj))));
  if (comApi) {
    if (M.visual?.horizonte) M.visual.horizonte = url(M.visual.horizonte);
    if (M.grupo?.logo) M.grupo.logo = url(M.grupo.logo);
    if (M.evento.logo) M.evento.logo = url(M.evento.logo);
  }
  if (aj.app?.icone) {
    /* logo enviada no painel: entra no lugar dos hexágonos do ETAL */
    M.app.icone = comApi ? url(aj.app.icone) : aj.app.icone;
    M.app.simbolo = 'logo';
    M.evento.logo = M.app.icone;
  }
  const corNova = aj.app?.cor && /^#[0-9a-f]{6}$/i.test(aj.app.cor) ? aj.app.cor : null;
  /* Sem secundária escolhida, vale a principal: um evento novo não herda o verde do ETAL. */
  const hexa = (c) => /^#[0-9a-f]{6}$/i.test(c || '');
  const cor2 = [M.app.cor2, M.app.cor].find(hexa);
  const cor2Nova = cor2 && cor2 !== window.MARCA_BASE.app.cor2 ? cor2 : null;
  if (corNova || cor2Nova) {
    /* outra cor: os tons do perfil deixam de valer, como na montagem */
    const v = { ...(corNova ? tons(corNova) : {}), ...(cor2Nova ? tons2(cor2Nova) : {}) };
    const st = document.createElement('style');
    st.id = 'marca-ajustes';
    /* html:root ganha do :root fixo que a montagem escreve mais abaixo na página */
    st.textContent = `html:root{${Object.entries(v)
      .map(([k, x]) => `${k}:${x}`)
      .join(';')}}`;
    document.head.appendChild(st);
    if (corNova) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', corNova);
  }
  if (aj.app?.nome && nomeAntigo && document.title.includes(nomeAntigo))
    document.title = document.title.replace(nomeAntigo, aj.app.nome);
  if (M.app.icone) document.querySelector('link[rel="icon"]')?.setAttribute('href', M.app.icone);
  /* topos fixos do painel e do professor */
  const topos = () => {
    document.querySelectorAll('.side-brand, .pf-marca').forEach((a) => {
      const img = a.querySelector('img');
      if (img && M.app.icone) img.src = M.app.icone;
      const b = a.querySelector('b');
      if (!b) return;
      if (a.classList.contains('pf-marca')) b.textContent = `${M.app.palavra} ${M.app.complemento || ''}`.trim();
      else if (b.nextSibling && b.nextSibling.nodeType === 3) {
        b.textContent = M.app.palavra;
        b.nextSibling.textContent = ` ${M.app.complemento || ''}`;
      }
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', topos);
  else topos();

  window.MARCA_AJUSTES = {
    guardar(novo) {
      try {
        localStorage.setItem(CHAVE, JSON.stringify(novo));
      } catch (_) {
        /* sem armazenamento: vale só no servidor */
      }
    },
    atual: guardado,
    tons,
  };
  if (!comApi || typeof fetch !== 'function') return;
  fetch(url('/api/marca'), { credentials: 'include' })
    .then((r) => (r.ok ? r.json() : null))
    .then((novo) => {
      if (!novo) return;
      const igual = JSON.stringify(novo.ajustes || {}) === JSON.stringify(aj);
      window.MARCA_AJUSTES.guardar(novo);
      const marcaVez = `marca-ajustes-recarregou:${novo.atualizadoEm}`;
      if (!igual && !sessionStorage.getItem(marcaVez)) {
        sessionStorage.setItem(marcaVez, '1');
        location.reload();
      }
    })
    .catch(() => {});
})();
