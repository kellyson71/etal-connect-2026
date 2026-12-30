/* A foto da conta é uma só: ao trocar de tela ela voa de onde estava (a barra ou o perfil) para o lugar novo.
   Quem voa é uma cópia por cima de tudo, para a capa não cortar o caminho. */
import { useLayoutEffect, type RefObject } from 'react';

type Lugar = { left: number; top: number; width: number };
const TEMPO = 780;
let ultimo: Lugar | null = null;

/** Onde a foto fica na barra, para quando a pessoa abre o perfil direto pelo endereço. */
const naBarra = (): Lugar | null => { const b = document.querySelector('header')?.getBoundingClientRect(); return b ? { left: b.right - 52, top: b.top + 12, width: 40 } : null; };

export function useVoo(alvo: RefObject<HTMLElement | null>, destaque = false) {
  useLayoutEffect(() => {
    const el = alvo.current;
    if (!el) return;
    const para = el.getBoundingClientRect(), de = ultimo || (destaque ? naBarra() : null);
    let fora: HTMLElement | null = null;
    const pousar = () => { fora?.remove(); fora = null; el.style.visibility = ''; };
    const perto = de && Math.abs(de.left - para.left) + Math.abs(de.top - para.top) + Math.abs(de.width - para.width) < 24;
    if (de && !perto && de.top + de.width > 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const foto = el.cloneNode(true) as HTMLElement;
      fora = document.createElement('div');
      fora.setAttribute('aria-hidden', 'true');
      Object.assign(fora.style, { position: 'fixed', left: `${para.left}px`, top: `${para.top}px`, width: `${para.width}px`, height: `${para.height}px`, zIndex: '60', pointerEvents: 'none', color: getComputedStyle(el).color });
      Object.assign(foto.style, { width: '100%', height: '100%', margin: '0', transformOrigin: '0 0' });
      fora.append(foto); document.body.append(fora);
      el.style.visibility = 'hidden';
      // Os dois eixos andam em ritmos diferentes: o caminho sai em curva.
      const o = { duration: TEMPO, fill: 'both' as const, id: 'voo' }, k = de.width / para.width;
      fora.animate({ transform: [`translateX(${de.left - para.left}px)`, 'none'] }, { ...o, easing: 'cubic-bezier(.3,0,.1,1)' });
      foto.animate({ transform: [`translateY(${de.top - para.top}px) scale(${k})`, 'none'] }, { ...o, easing: 'cubic-bezier(.55,0,.15,1)' }).finished.then(pousar, () => {});
    }
    return () => { const r = el.getBoundingClientRect(); ultimo = { left: r.left, top: r.top, width: r.width }; pousar(); };
  }, [alvo, destaque]);
}
