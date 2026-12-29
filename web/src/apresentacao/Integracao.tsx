/* A ligação com a instituição: escolher a conta mostra o que chega pronto. */
import { Check } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useRef, useState } from 'react';
import { AnimatedBeam } from '@/components/bits/AnimatedBeam';
import { cn } from '@/lib/utils';
import { CONTAS, type Conta } from './dados';
import { Logo } from './pecas';
import { Retrato } from '@/lib/retrato';
import { MEDIO } from './App';

const VALOR: Record<string, string> = { Nome: 'Lívia Fernandes', Matrícula: '20261044010032', Campus: 'Pau dos Ferros', 'E-mail': 'livia@aluno.edu.br', Vínculo: 'Aluna' };
export function Integracao() {
  const [id, setId] = useState<Conta>('suap');
  const caixa = useRef<HTMLDivElement>(null), meio = useRef<HTMLDivElement>(null), fim = useRef<HTMLDivElement>(null);
  const pontos = { suap: useRef<HTMLButtonElement>(null), sigaa: useRef<HTMLButtonElement>(null), cafe: useRef<HTMLButtonElement>(null), google: useRef<HTMLButtonElement>(null), microsoft: useRef<HTMLButtonElement>(null) };
  const c = CONTAS.find((x) => x.id === id)!;
  return (
    <section id="integracoes" className="mx-auto max-w-[1400px] px-(--margem) py-[clamp(90px,15vh,170px)]">
      <h2 className={cn(MEDIO, 'max-w-[17ch]')}>Ligado ao sistema que a sua instituição já usa.</h2>
      <div ref={caixa} className="relative mt-14 grid items-center gap-y-14 lg:grid-cols-[230px_1fr_minmax(0,430px)] lg:gap-x-16">
        <div role="radiogroup" aria-label="Conta usada para entrar" className="relative z-10 flex flex-wrap justify-center gap-3 lg:flex-col">
          {CONTAS.map((x) => (
            <button key={x.id} ref={pontos[x.id]} type="button" role="radio" aria-checked={x.id === id} onClick={() => setId(x.id)}
              className={cn('flex h-16 min-w-[8.5rem] items-center justify-center gap-3 rounded-2xl bg-white px-5 text-lg font-semibold shadow-[0_8px_24px_-14px_#141b2b66] transition-[box-shadow,translate] duration-300 hover:-translate-y-0.5', x.id === id && 'shadow-[0_0_0_3px_#0b6b4c,0_16px_30px_-14px_#0b6b4c99]')}>
              <Logo de={x.id} />{(x.id === 'google' || x.id === 'microsoft') && x.nome}
            </button>
          ))}
        </div>
        <div ref={meio} className="relative z-10 mx-auto grid size-32 place-items-center rounded-[2.2rem] bg-[#0b6b4c] text-center font-titulo text-xl leading-tight font-semibold text-white shadow-[0_24px_50px_-20px_#0b6b4c]">App do evento</div>
        <div ref={fim} className="relative z-10 min-h-[21rem] rounded-[2rem] bg-white p-7 shadow-[0_30px_70px_-40px_#141b2b80]" aria-live="polite">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.ul key={id} className="grid gap-4" exit={{ opacity: 0, transition: { duration: 0.12 } }}>
              {c.traz.filter((t) => t !== 'Foto').map((t, n) => (
                <motion.li key={t} initial={{ opacity: 0, x: -46 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.12 + n * 0.09, type: 'spring', duration: 0.6, bounce: 0.22 }} className="flex items-center gap-4">
                  {t === 'Nome' && c.traz.includes('Foto') ? <Retrato i={0} className="size-14 shrink-0 rounded-xl" /> : <span className="grid h-9 w-14 shrink-0 place-items-center"><Check className="size-6 text-[#0b6b4c]" strokeWidth={3} /></span>}
                  <span className="min-w-0"><span className="block text-[15px] text-muted-foreground">{t}</span><b className="block truncate text-xl font-semibold">{VALOR[t]}</b></span>
                </motion.li>
              ))}
            </motion.ul>
          </AnimatePresence>
        </div>
        <div aria-hidden className="max-lg:hidden">
          {CONTAS.map((x) => <AnimatedBeam key={x.id + (x.id === id)} containerRef={caixa} fromRef={pontos[x.id]} toRef={meio} pathColor="#8d99ac" pathOpacity={0.45} pathWidth={x.id === id ? 4 : 2} gradientStartColor={x.id === id ? '#14b87f' : 'transparent'} gradientStopColor={x.id === id ? '#0b6b4c' : 'transparent'} duration={2.4} />)}
          <AnimatedBeam key={'fim' + id} containerRef={caixa} fromRef={meio} toRef={fim} pathColor="#8d99ac" pathOpacity={0.45} pathWidth={4} gradientStartColor="#14b87f" gradientStopColor="#0b6b4c" duration={2.4} delay={0.35} />
        </div>
      </div>
      <p className="mt-8 text-lg text-muted-foreground lg:text-right">{c.nota}</p>
    </section>
  );
}
