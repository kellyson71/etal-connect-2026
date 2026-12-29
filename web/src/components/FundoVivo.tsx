/* Degradê em movimento na cor do evento (Grainient, do React Bits). Fica atrás do conteúdo; sem WebGL, sobra a cor lisa. */
import { lazy, Suspense } from 'react';
import { corValida, tinta } from '@/lib/datas';
import { cn } from '@/lib/utils';

const Grainient = lazy(() => import('@/components/bits/Grainient'));
const mistura = (cor: string, com: number, q: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(cor.slice(i, i + 2), 16) * (1 - q) + com * q).toString(16).padStart(2, '0')).join('')}`;
export function FundoVivo({ cor, className }: { cor: string; className?: string }) {
  const c = corValida(cor);
  // Com letra branca o degradê só escurece; com letra escura, só clareia. O texto continua legível em qualquer ponto.
  const branca = tinta(c) === '#ffffff';
  const tons = branca ? [mistura(c, 0, 0.34), mistura(c, 0, 0.12), c, mistura(c, 255, 0.05), mistura(c, 0, 0.08)] : [c, mistura(c, 255, 0.3), mistura(c, 255, 0.6), mistura(c, 255, 0.12), c];
  return <div aria-hidden className={cn('pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]', className)}><Suspense><Grainient colors={tons} speed={0.55} grainAmount={0.04} saturation={1} contrast={1} interactive={false} clickSwirl={false} className="size-full" /></Suspense></div>;
}
