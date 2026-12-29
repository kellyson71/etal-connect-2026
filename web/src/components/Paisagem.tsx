/* A paisagem do app (serra, mata e carnaúbas do Alto Oeste) em camadas soltas, para algo poder passar entre elas.
   As cores vêm de --longe, --meio e --perto. A mesma semente desenha sempre a mesma vista. */
import { useMemo } from 'react';

const sorte = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
export const sementeDe = (t: string) => [...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483646, 7) + 1;

function serra(r: () => number, W: number, y: number, alt: number) {
  const f = [r() * 6, r() * 6, r() * 6];
  let d = `M0 150`;
  for (let x = 0; x <= W; x += 6) d += `L${x} ${(y - alt * (0.55 * Math.sin(x / 47 + f[0]) + 0.3 * Math.sin(x / 21 + f[1]) + 0.15 * Math.sin(x / 9 + f[2]))).toFixed(1)}`;
  return `${d}L${W} 150Z`;
}
function mata(r: () => number, W: number, y: number, passo: number, alt: number) {
  let d = `M0 150V${y}`;
  for (let x = 0; x < W + passo; ) { const w = passo * (0.8 + r() * 0.5); d += `q${(w / 2).toFixed(1)} ${(-alt * (0.45 + r() * 0.75)).toFixed(1)} ${w.toFixed(1)} 0`; x += w; }
  return `${d}V150Z`;
}
function carnauba(x: number, h: number, inc: number) {
  const t = [x + inc, 136 - h];
  let folhas = '';
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (1.08 + i * 0.105), L = 8.5 + (i % 2) * 2.2, ex = Math.cos(a) * L, ey = Math.sin(a) * L * 0.9;
    folhas += `M${t[0]} ${t[1]}q${(ex * 0.55).toFixed(1)} ${(ey * 0.9 - 2.2).toFixed(1)} ${ex.toFixed(1)} ${(ey + 3.4).toFixed(1)}`;
  }
  return { tronco: `M${x} 140Q${x + inc * 0.2} ${136 - h * 0.5} ${t[0]} ${t[1]}`, folhas };
}

type P = { semente: number; largura?: number; className?: string };
type Clareira = [number, number];
const quadro = (W: number, className?: string) => ({ viewBox: `0 0 ${W} 150`, preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': true, className });

export function Serras({ semente, largura = 390, className }: P) {
  const [a, b] = useMemo(() => { const r = sorte(semente); return [serra(r, largura, 74, 15), serra(r, largura, 97, 9)]; }, [semente, largura]);
  return <svg {...quadro(largura, className)}><path d={a} fill="var(--longe)" /><path d={b} fill="var(--meio)" /></svg>;
}
/** clareira: trecho do desenho sem carnaúba, para não cobrir o que passa atrás. */
export function Mata({ semente, largura = 390, className, clareira }: P & { clareira?: Clareira }) {
  const [de, ate] = clareira || [0, 0];
  const { fundo, frente, palmas } = useMemo(() => {
    const r = sorte(semente + 99);
    const n = Math.max(3, Math.round(largura / 95));
    return {
      fundo: mata(r, largura, 122, 9, 9), frente: mata(r, largura, 139, 13, 6),
      /* em duplas, nunca espalhadas por igual */
      palmas: Array.from({ length: n }, (_, i) => { const x = ((i + 0.15 + r() * 0.7) * largura) / n; const p = [r(), r(), r(), r(), r(), r()]; if (x > de - 26 && x < ate) return []; return [carnauba(x, 30 + p[0] * 20, 5 * p[1] - 2), ...(p[2] > 0.35 ? [carnauba(x + 15 + p[3] * 10, 20 + p[4] * 12, -3 * p[5])] : [])]; }).flat(),
    };
  }, [semente, largura, de, ate]);
  return (
    <svg {...quadro(largura, className)}>
      <path d={fundo} fill="color-mix(in oklab, var(--perto) 82%, var(--meio))" />
      <g stroke="var(--perto)" fill="none" strokeLinecap="round"><path d={palmas.map((p) => p.tronco).join('')} strokeWidth="1.3" /><path d={palmas.map((p) => p.folhas).join('')} strokeWidth="0.95" /></g>
      <path d={frente} fill="var(--perto)" />
    </svg>
  );
}

/* Capa do evento: o céu na cor dele. Precisa de --ev em volta. */
export function Capa({ slug, className }: { slug: string; className?: string }) {
  const s = sementeDe(slug);
  return (
    <div aria-hidden className={className} style={{
      '--longe': 'color-mix(in oklab, var(--ev) 58%, white)', '--meio': 'color-mix(in oklab, var(--ev) 88%, white)', '--perto': 'color-mix(in oklab, var(--ev) 52%, #0a0f1c)',
      background: 'linear-gradient(180deg, color-mix(in oklab, var(--ev) 92%, black) 0%, color-mix(in oklab, var(--ev) 72%, white) 45%, color-mix(in oklab, var(--ev) 22%, #fff3dc) 76%)',
    } as React.CSSProperties}>
      <i className="absolute aspect-square w-[21%] rounded-full bg-[#fff4d6] shadow-[0_0_70px_24px_#fff4d680]" style={{ left: `${18 + (s % 47)}%`, top: `${25 + (s % 13)}%` }} />
      <Serras semente={s} largura={300} className="absolute inset-x-0 bottom-[15%] h-[56%] w-full" />
      <Mata semente={s} largura={300} className="absolute inset-x-0 bottom-[15%] h-[56%] w-full" />
      <i className="absolute inset-x-0 bottom-0 h-[15.5%] bg-(--perto)" />
    </div>
  );
}
