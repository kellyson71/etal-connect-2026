import { useLayoutEffect, useState, type RefObject } from 'react';

/** Altura que falta para o bloco terminar junto com a tela, sem criar rolagem na página. Mede o que há acima dele
    (avisos, barra de dias) e o respiro de baixo do conteúdo, e acompanha as mudanças. */
export function useAlturaRestante(ref: RefObject<HTMLElement | null>, minimo: number) {
  const [altura, setAltura] = useState(minimo);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => {
      const main = el.closest('main');
      const respiro = main ? parseFloat(getComputedStyle(main).paddingBottom) : 0;
      setAltura(Math.max(minimo, Math.floor(innerHeight - el.getBoundingClientRect().top - scrollY - respiro)));
    };
    medir();
    const olho = new ResizeObserver(medir);
    if (el.parentElement) olho.observe(el.parentElement);
    addEventListener('resize', medir);
    return () => {
      olho.disconnect();
      removeEventListener('resize', medir);
    };
  }, [ref, minimo]);
  return altura;
}
