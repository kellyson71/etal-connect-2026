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
  window.gtag('config', GA_ID);
  const tag = document.createElement('script');
  tag.async = true;
  tag.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(tag);
}
const medir = (evento, params = {}) => {
  if (GA_ID) window.gtag('event', evento, params);
};
