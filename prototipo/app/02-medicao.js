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
