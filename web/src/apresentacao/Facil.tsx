/* Do nome ao dia do evento em três cenas. São telas desenhadas em código, não fotos do painel. */
import { Check, ScanLine } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import CountUp from '@/components/bits/CountUp';
import { useFrentes } from '@/components/CrachaVivo';
import { cn } from '@/lib/utils';
import { cor, EVENTOS } from './dados';
import { BotaoPausa, Qr, useCenas } from './pecas';
import { Retrato } from '@/lib/retrato';
import { MEDIO } from './App';

const CENAS = ['Dê um nome', 'Abra a inscrição', 'Receba as pessoas'];
const TEMPOS = [5200, 5200, 5600];
const mola = { type: 'spring', duration: 0.7, bounce: 0.25 } as const;

/* Avança dentro da cena; volta ao começo quando ela troca. */
function useBatidas(ms: number[], roda: boolean) {
  const [n, setN] = useState(roda ? 0 : ms.length);
  useEffect(() => {
    if (!roda || n >= ms.length) return;
    const t = setTimeout(() => setN(n + 1), ms[n]);
    return () => clearTimeout(t);
  }, [n, roda, ms]);
  return n;
}

const NOME = 'Mostra de Cinema';
const B1 = [500, ...Array.from(NOME, () => 62), 500, 650, 650];
function Nome({ roda }: { roda: boolean }) {
  const n = useBatidas(B1, roda);
  const letras = Math.min(NOME.length, Math.max(0, n - 1)), depois = Math.max(0, n - NOME.length - 1);
  const c = [EVENTOS[0].cor, EVENTOS[1].cor, EVENTOS[2].cor][Math.min(2, depois)];
  const [frente] = useFrentes([{ cor: c, evento: NOME.slice(0, letras) || ' ', data: '4 de agosto', pessoa: 'Marina Sales', retrato: 2, campos: EVENTOS[2].campos }], 640);
  return (
    <div className="grid h-full items-center gap-8 md:grid-cols-[1.25fr_1fr]">
      <div className="relative">
        <p className="min-h-[2.1em] font-titulo text-[clamp(2.2rem,5vw,4.4rem)] leading-[1.02] font-semibold tracking-[-0.035em]">{NOME.slice(0, letras)}<i className={cn('ml-1 inline-block h-[0.85em] w-[3px] translate-y-[0.08em] bg-current', letras === NOME.length && 'opacity-0')} /></p>
        <div className="relative mt-6 flex gap-4">{EVENTOS.map((e, i) => <span key={e.cor} className={cn('size-13 rounded-full transition-shadow duration-300 md:size-16', Math.min(2, depois) === i && 'shadow-[0_0_0_4px_#fff,0_0_0_7px_currentColor]')} style={{ background: e.cor, color: e.cor }} />)}</div>
      </div>
      <motion.div className="mx-auto h-[17.5rem] md:h-[27rem]" initial={false} animate={{ rotate: depois ? [0, -2.5, 2] : 2 }} transition={{ duration: 0.6 }}>{frente && <img src={frente} alt="" className="h-full rounded-[1.4rem] shadow-[0_34px_60px_-30px_#141b2bcc]" />}</motion.div>
    </div>
  );
}

const ATIVIDADES: [string, number, number][] = [['Oficina de roteiro', 30, 30], ['Curtas da turma', 118, 120], ['Conversa com a diretora', 86, 120]];
const B2 = [700];
function Inscricao({ roda }: { roda: boolean }) {
  const n = useBatidas(B2, roda);
  return (
    <div className="grid h-full items-center gap-8 md:grid-cols-[1fr_1.35fr]">
      <p className="font-titulo leading-none font-semibold text-[#2b45c4]"><span className="block text-[clamp(5rem,13vw,11rem)] tracking-[-0.06em] tabular-nums">{roda ? <CountUp to={234} duration={2.6} /> : 234}</span><span className="mt-2 block text-2xl md:text-3xl">inscritos</span></p>
      <ul className="grid gap-6">{ATIVIDADES.map(([t, v, max], i) => (
        <li key={t}><div className="flex items-baseline justify-between gap-4 text-lg md:text-2xl"><b className="truncate font-semibold">{t}</b><span className="shrink-0 tabular-nums">{v === max ? 'Lotou' : `${max - v} vagas`}</span></div>
          <div className="mt-3 h-4 overflow-hidden rounded-full bg-[#dfe4f7]"><motion.div className="h-full origin-left rounded-full bg-[#2b45c4]" initial={{ scaleX: roda ? 0 : v / max }} animate={{ scaleX: n ? v / max : 0 }} transition={{ duration: 2.2, delay: i * 0.18, ease: [0.22, 1, 0.36, 1] }} /></div></li>
      ))}</ul>
    </div>
  );
}

const GENTE = ['Marina Sales', 'Caio Bezerra', 'Lívia Fernandes'];
const B3 = [900, 450, 800, 450, 800, 450];
function Chegada({ roda }: { roda: boolean }) {
  const n = useBatidas(B3, roda);
  const lidos = Math.floor((n + 1) / 2);
  return (
    <div className="grid h-full items-center gap-8 md:grid-cols-[1fr_1.3fr]">
      <div className="relative mx-auto aspect-square w-[min(100%,17rem)] rounded-[2rem] bg-[#141b2b] p-8 text-white max-md:w-40 max-md:p-5">
        <Qr texto={`chegada:${lidos}`} className="size-full" />
        <motion.i aria-hidden className="absolute inset-x-5 h-1 rounded-full bg-[#5ef0b4] shadow-[0_0_24px_6px_#5ef0b480]" initial={{ top: '14%' }} animate={roda ? { top: ['14%', '86%', '14%'] } : { top: '50%' }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }} />
      </div>
      <ul className="grid gap-3">{GENTE.map((p, i) => {
        const foi = i < lidos;
        return (
          <motion.li key={p} initial={false} animate={{ backgroundColor: foi ? '#dcf3e8' : '#eef1f6' }} className="flex items-center gap-4 rounded-2xl p-3 pr-5">
            <Retrato i={2 - i} className="size-13 shrink-0 rounded-xl md:size-16" /><b className="min-w-0 truncate text-lg font-semibold md:text-2xl">{p}</b>
            <span className="ml-auto grid size-10 shrink-0 place-items-center"><AnimatePresence mode="wait" initial={false}>{foi ? <motion.span key="s" initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ ...mola, bounce: 0.5 }} className="grid size-10 place-items-center rounded-full bg-[#0b6b4c] text-white"><Check strokeWidth={3} /></motion.span> : <motion.span key="n" exit={{ scale: 0 }} transition={{ duration: 0.1 }}><ScanLine className="size-7 text-[#6a7488]" /></motion.span>}</AnimatePresence></span>
          </motion.li>
        );
      })}</ul>
    </div>
  );
}

export function Facil() {
  const palco = useRef<HTMLDivElement>(null);
  const { cena, setCena, pausa, setPausa, roda } = useCenas(palco, TEMPOS, 0);
  const Cena = [Nome, Inscricao, Chegada][cena];
  return (
    <section id="como-funciona" className="bg-[#ffd84d] py-[clamp(90px,14vh,160px)]" style={cor('#141b2b')}>
      <div className="mx-auto max-w-[1400px] px-(--margem)">
        <h2 className={MEDIO}>Pronto antes do intervalo.</h2>
        <div ref={palco} className="mt-12 rounded-[2.4rem] bg-white p-6 shadow-[0_50px_90px_-60px_#5a4300] sm:p-12">
          <div className="relative h-[31rem] md:h-[27rem]" aria-hidden>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={cena} className="absolute inset-0" initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -18, transition: { duration: 0.18 } }} transition={mola}><Cena roda={!pausa} /></motion.div>
            </AnimatePresence>
          </div>
        </div>
        <div className="mt-7 flex items-start gap-3">
          <div className="grid flex-1 grid-cols-3 gap-3 sm:gap-6">{CENAS.map((t, i) => (
            <button key={t} type="button" aria-current={i === cena ? 'step' : undefined} onClick={() => { setCena(i); }} className="group pt-1 text-left">
              <span className="block h-1.5 overflow-hidden rounded-full bg-[#141b2b]/20">{i === cena && <motion.i key={String(roda)} className="block h-full origin-left rounded-full bg-[#141b2b]" initial={{ scaleX: roda ? 0 : 1 }} animate={{ scaleX: 1 }} transition={{ duration: roda ? TEMPOS[i] / 1000 : 0, ease: 'linear' }} />}</span>
              <span className={cn('mt-3 block font-titulo text-base leading-tight font-semibold sm:text-2xl', i !== cena && 'opacity-65 group-hover:opacity-100')}>{t}</span>
            </button>
          ))}</div>
          <BotaoPausa pausa={pausa} mudar={setPausa} className="bg-[#141b2b] text-white hover:bg-[#141b2b]/85" />
        </div>
      </div>
    </section>
  );
}
