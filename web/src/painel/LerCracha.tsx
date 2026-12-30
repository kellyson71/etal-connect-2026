/* A câmera de quem é da equipe: cada crachá lido registra a pessoa na hora, sem tocar em nada. */
import { CameraOff, Check, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { mensagem, type Api } from '@/lib/api';
import { iniciaisDe } from '@/lib/arteCracha';
import { useLeitorQr } from '@/lib/leitorQr';
import { urlDaLogo } from '@/lib/marca';
import { cn } from '@/lib/utils';

type Lida = { n: number; ok: boolean; nome: string; texto: string; foto?: string | null };

export function LerCracha({ ev, slug, atividade }: { ev: Api; slug: string; atividade: string | null }) {
  const video = useRef<HTMLVideoElement>(null);
  const [lida, setLida] = useState<Lida | null>(null);
  const [vez, setVez] = useState(0);
  const estado = useLeitorQr(video, async (qr) => {
    let r: Omit<Lida, 'n'>;
    try {
      const x = await ev.post<{ nova: boolean; nome: string; foto: string | null }>('/org/presenca-lida', { qr: qr.slice(0, 2000), atividade });
      r = { ok: true, nome: x.nome, foto: x.foto, texto: x.nova ? (atividade ? 'Presença registrada' : 'Credenciamento feito') : 'Já estava registrado' };
      navigator.vibrate?.(x.nova ? [20, 30, 20] : 10);
    } catch (x) { r = { ok: false, nome: qr.length < 10 ? 'Esse QR não é de um crachá' : mensagem(x), texto: '' }; navigator.vibrate?.(120); }
    setLida((a) => ({ ...r, n: (a?.n || 0) + 1 }));
  }, vez);
  useEffect(() => { if (!lida) return; const t = setTimeout(() => setLida(null), 3200); return () => clearTimeout(t); }, [lida]);
  useEffect(() => setLida(null), [atividade]);
  const parou = estado === 'negada' || estado === 'falhou';
  return (
    <div className="relative isolate aspect-square w-[min(88vw,calc(100dvh-17rem),40rem)] min-w-60 overflow-hidden rounded-[2.25rem] bg-[#0b1020] shadow-2xl">
      <video ref={video} playsInline muted aria-label="Câmera" className={cn('size-full object-cover transition-opacity duration-500', estado === 'lendo' ? 'opacity-100' : 'opacity-0')} />
      {!parou && <span aria-hidden className={cn('absolute inset-[14%] rounded-[2rem] border-[5px] transition-colors duration-300', lida ? (lida.ok ? 'border-[#4ade80]' : 'border-[#ff8a80]') : 'border-white/85')} />}
      {parou && <div className="absolute inset-0 grid place-content-center justify-items-center gap-4 p-8 text-center"><CameraOff aria-hidden className="size-10" /><p className="text-lg font-medium">{estado === 'negada' ? 'Libere a câmera no navegador' : 'A câmera não abriu'}</p><Button onClick={() => setVez((x) => x + 1)} className="h-12 rounded-full bg-white px-6 text-base text-[#141b2b] hover:bg-white/90">Tentar de novo</Button></div>}
      <div aria-live="assertive" className="absolute inset-x-3 bottom-3">
        <AnimatePresence mode="popLayout">{lida && <motion.div key={lida.n} initial={{ y: 60, opacity: 0, scale: 0.94 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 30 }} className="flex items-center gap-3.5 rounded-[1.6rem] bg-white p-3 text-[#141b2b] shadow-xl">
          {lida.ok ? <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full bg-secondary font-titulo text-lg font-semibold">{lida.foto ? <img src={urlDaLogo(lida.foto, slug)} alt="" className="size-full object-cover" /> : iniciaisDe(lida.nome)}</span> : <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#fde2df] text-destructive"><X aria-hidden /></span>}
          <span className="min-w-0 flex-1"><b className={cn('block leading-snug font-semibold', lida.ok && 'truncate text-lg')}>{lida.nome}</b>{lida.texto && <span className="font-medium text-[#17653f]">{lida.texto}</span>}</span>
          {lida.ok && <span aria-hidden className="mr-1 grid size-10 shrink-0 place-items-center rounded-full bg-[#17653f] text-white"><Check /></span>}
        </motion.div>}</AnimatePresence>
      </div>
    </div>
  );
}
