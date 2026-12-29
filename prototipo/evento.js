/* Mesmo contexto no app, no mapa e no service worker. Na raiz, inclusive em domínio próprio,
   as chaves continuam exatamente como eram antes da plataforma. */
globalThis.ETAL_EVENTO = (() => {
  const prefixo = location.pathname.match(/^\/e\/[a-z0-9-]{3,40}(?=\/)/)?.[0] || '';
  const caminho = location.pathname.slice(prefixo.length);
  const demo = /^\/demo(-admin)?(\/|$)/.test(caminho);
  const namespace = prefixo ? prefixo + ':' : '';
  /* O ETAL morava na raiz: em /e/etal/ ele continua lendo o crachá e as presenças guardados lá. */
  const guardado = prefixo === '/e/etal' ? '' : namespace;
  const chave = (k) => guardado + (demo ? 'etal-demo:' : '') + k;
  const armazenamento = (tipo) => ({
    getItem: (k) => globalThis[tipo].getItem(chave(k)),
    setItem: (k, v) => globalThis[tipo].setItem(chave(k), v),
    removeItem: (k) => globalThis[tipo].removeItem(chave(k)),
  });

  /* O proxy local e algumas instalações já entregam o prefixo em config.js. */
  const base = String(globalThis.ETAL_CONFIG?.api ?? '').replace(/\/$/, '');
  const api = base.endsWith(prefixo) ? base : base + prefixo;
  const url = (p) => (p?.startsWith('/api/') ? api + p : p);
  const destino = (valor) => {
    const u = new URL(valor, location.href);
    if (u.origin !== location.origin || u.pathname.startsWith('//')) return null;
    if (!u.pathname.startsWith('/e/')) u.pathname = prefixo + u.pathname;
    else if (!prefixo || !u.pathname.startsWith(prefixo + '/')) return null;
    return u.pathname === location.pathname ? null : u.pathname + u.search + u.hash;
  };
  const qr = (valor) => {
    const u = new URL(valor, location.href);
    if (prefixo && u.pathname.startsWith('/q/')) return location.origin + prefixo + u.pathname + u.search + u.hash;
    return u.href;
  };
  /* O app monta as telas com HTML em texto. Nome, local, título e aviso são escritos por quem organiza cada evento,
     então tudo o que vem de fora perde os sinais que abririam uma etiqueta ou um atributo. */
  const SINAIS = { '<': '‹', '>': '›', '"': '”' };
  const limpar = (v) => {
    if (typeof v === 'string') return v.replace(/[<>"]/g, (c) => SINAIS[c]);
    if (Array.isArray(v)) return v.map(limpar);
    if (v && typeof v === 'object')
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [limpar(k), limpar(x)]));
    return v;
  };
  return {
    limpar,
    prefixo,
    caminho,
    demo,
    chave,
    url,
    qr,
    destino,
    cache: namespace + 'etal-app-',
    extras: namespace + 'etal-extra',
    localStorage: armazenamento('localStorage'),
    sessionStorage: armazenamento('sessionStorage'),
  };
})();
