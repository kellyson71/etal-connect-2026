/* Peças das animações: logos, QR, relógio das cenas e a mão que toca. */
import { Pause, Play } from 'lucide-react';
import { motion, useInView, useReducedMotion } from 'motion/react';
import QRCode from 'qrcode';
import { useEffect, useMemo, useState, type RefObject } from 'react';
import { cn } from '@/lib/utils';
import { imagem, type Conta } from './dados';

export function Logo({ de, className }: { de: Conta; className?: string }) {
  if (de === 'suap') return <img src={imagem('suap.svg')} alt="SUAP" className={cn('h-[1.5em] w-auto', className)} />;
  if (de === 'google') return (
    <svg viewBox="0 0 48 48" role="img" aria-label="Google" className={cn('size-[1.35em]', className)}>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
  if (de === 'microsoft') return (
    <svg viewBox="0 0 21 21" role="img" aria-label="Microsoft" className={cn('size-[1.2em]', className)}>
      <path fill="#f25022" d="M0 0h10v10H0z" /><path fill="#7fba00" d="M11 0h10v10H11z" /><path fill="#00a4ef" d="M0 11h10v10H0z" /><path fill="#ffb900" d="M11 11h10v10H11z" />
    </svg>
  );
  return <span className={cn('font-titulo text-[1.05em] font-bold tracking-tight', de === 'sigaa' ? 'text-[#1c4a8a]' : 'text-[#7a4a1d]', className)}>{de === 'sigaa' ? 'SIGAA' : 'CAFe'}</span>;
}

export function Qr({ texto, className }: { texto: string; className?: string }) {
  const { n, d } = useMemo(() => {
    const m = QRCode.create(texto, { errorCorrectionLevel: 'L' }).modules;
    let d = '';
    for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (m.get(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return { n: m.size, d };
  }, [texto]);
  return <svg viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges" aria-hidden className={className}><path d={d} fill="currentColor" /></svg>;
}

/* Passa de cena em cena só enquanto está na tela. Com movimento reduzido, para na cena que conta tudo. */
export function useCenas(alvo: RefObject<HTMLElement | null>, tempos: number[], final: number) {
  const parado = useReducedMotion();
  const visivel = useInView(alvo, { amount: 0.35 });
  const [cena, setCena] = useState(parado ? final : 0);
  const [pausa, setPausa] = useState(!!parado);
  const roda = visivel && !pausa;
  useEffect(() => {
    if (!roda) return;
    const t = setTimeout(() => setCena((c) => (c + 1) % tempos.length), tempos[cena]);
    return () => clearTimeout(t);
  }, [roda, cena, tempos]);
  return { cena, setCena, pausa, setPausa, roda };
}

export const BotaoPausa = ({ pausa, mudar, className }: { pausa: boolean; mudar: (v: boolean) => void; className?: string }) => (
  <button type="button" onClick={() => mudar(!pausa)} aria-label={pausa ? 'Continuar a animação' : 'Pausar a animação'} className={cn('grid size-11 place-items-center rounded-full transition-colors', className)}>
    {pausa ? <Play className="size-4 fill-current" /> : <Pause className="size-4 fill-current" />}
  </button>
);
