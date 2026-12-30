/* Endereços do painel: /painel, /painel/novo, /painel/<evento>/<área>. O <base> do painel.html diz onde fica a raiz. */
import { useEffect, useState } from 'react';

const raiz = new URL('.', document.baseURI).pathname;
export const PAINEL = `${raiz}painel`;
const aqui = () => location.pathname + location.search;

/* Links antigos (painel.html#/evento/area) continuam abrindo no lugar certo. */
if (location.hash.startsWith('#/') || location.pathname.endsWith('.html')) {
  const antigo = location.hash.startsWith('#/') ? location.hash.slice(1).replace(/\/$/, '') : '';
  history.replaceState(null, '', PAINEL + antigo + (antigo.includes('?') ? '' : location.search));
}

/* Tela com mudança não salva avisa aqui; sair dela pergunta antes. */
export const guarda: { sujo: boolean; /** Salva a tela; responde se deu certo. */ salvar: (() => Promise<boolean>) | null } = { sujo: false, salvar: null };
let perguntar: ((seguir: () => void) => void) | null = null;
export const aoSairSujo = (f: typeof perguntar) => { perguntar = f; };
/** Segue na hora, ou depois que a pessoa salvar ou aceitar perder o que mudou. */
export function sairPara(seguir: () => void) {
  if (guarda.sujo && perguntar) perguntar(() => { guarda.sujo = false; seguir(); }); else seguir();
}
const ouvintes = new Set<() => void>();
let atual = aqui();
const mudou = () => { guarda.sujo = false; atual = aqui(); ouvintes.forEach((f) => f()); };

export function irPara(destino: string) {
  if (destino === atual) return;
  const mesma = destino.split('?')[0] === atual.split('?')[0];
  sairPara(() => { history.pushState(null, '', destino); mudou(); if (!mesma) scrollTo(0, 0); });
}
addEventListener('popstate', () => {
  if (aqui() === atual) return;
  if (!guarda.sujo) return mudou();
  const destino = aqui();
  history.pushState(null, '', atual);
  irPara(destino);
});
/* Fechar ou recarregar a aba: aqui só o próprio navegador pode perguntar. */
addEventListener('beforeunload', (e) => { if (guarda.sujo) e.preventDefault(); });
/* Um só lugar cuida dos cliques: qualquer <a> do painel troca de tela sem recarregar. */
document.addEventListener('click', (e) => {
  const a = (e.target as Element | null)?.closest?.('a');
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.origin !== location.origin) return;
  if (a.pathname !== PAINEL && !a.pathname.startsWith(`${PAINEL}/`)) return;
  e.preventDefault();
  irPara(a.pathname + a.search);
});

export function useRota() {
  const [onde, setOnde] = useState(atual);
  useEffect(() => { const f = () => setOnde(atual); ouvintes.add(f); f(); return () => { ouvintes.delete(f); }; }, []);
  const [cam, busca] = onde.slice(PAINEL.length).replace(/^\//, '').split('?');
  const [slug = '', area = 'resumo'] = cam.split('/');
  return { slug, area: area || 'resumo', novo: cam === 'novo', q: new URLSearchParams(busca) };
}
