/* Abertura: tocar numa conta vira o crachá e ele volta com os dados daquela pessoa. A página toma a cor do evento. */
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { FundoVivo } from '@/components/FundoVivo';
import { CrachaVivo } from '@/components/CrachaVivo';
import { cn } from '@/lib/utils';
import { EVENTOS } from './dados';
import { BotaoPausa, Logo, useCenas } from './pecas';
import { Criar, GRANDE } from './App';

const TEMPOS = EVENTOS.map(() => 5600);
function useLargo() {
  const [largo, setLargo] = useState(() => matchMedia('(min-width: 1024px)').matches);
  useEffect(() => { const m = matchMedia('(min-width: 1024px)'), f = () => setLargo(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return largo;
}
export function Abertura() {
  const palco = useRef<HTMLDivElement>(null);
  const { cena, setCena, pausa, setPausa } = useCenas(palco, TEMPOS, 0);
  const grande = useLargo();
  const e = EVENTOS[cena];
  return (
    <motion.section ref={palco} className="relative isolate overflow-hidden text-white" initial={false} animate={{ backgroundColor: e.cor }} transition={{ duration: 0.8 }}>
      <FundoVivo cor={e.cor} />
      {/* Largo, para o crachá balançar sem bater numa borda. */}
      {grande ? (
      <CrachaVivo arte={{ cor: e.cor, evento: e.nome, data: e.data, pessoa: e.pessoa, retrato: cena, campos: e.campos }} virar={cena} size={0.62} strapLength={0.34} anchor="right" breeze={0.6}
        className="absolute! inset-0 w-full! max-lg:hidden" />
      ) : (
      <CrachaVivo arte={{ cor: e.cor, evento: e.nome, data: e.data, pessoa: e.pessoa, retrato: cena, campos: e.campos }} virar={cena} size={0.62} strapLength={0.34} anchor="center" breeze={0.6}
        className="absolute! inset-x-0 top-auto bottom-0 h-[560px]! w-full!" />
      )}
      <div className="pointer-events-none relative mx-auto flex min-h-svh max-w-[1400px] flex-col justify-center px-(--margem) pt-28 pb-16 max-lg:justify-start max-lg:pb-[590px] max-lg:text-center">
        <div className="lg:max-w-[50%]">
          <h1 className={GRANDE}>O app do evento que já conhece o aluno.</h1>
          <p className="mt-6 max-w-[32ch] text-[clamp(1.2rem,1.5vw,1.45rem)] leading-snug max-lg:mx-auto">Ele entra com a conta da faculdade. Ninguém preenche cadastro.</p>
          <div className="pointer-events-auto mt-9 flex flex-wrap items-center gap-3 max-lg:justify-center" role="group" aria-label="Ver o crachá de quem entra com">
            {EVENTOS.map((x, i) => (
              <button key={x.conta} type="button" aria-pressed={i === cena} onClick={() => { setCena(i); setPausa(true); }}
                className={cn('relative grid h-15 min-w-24 place-items-center overflow-hidden rounded-2xl bg-white px-5 text-xl text-[#141b2b] transition-[scale,opacity,box-shadow] duration-300 hover:opacity-100', i === cena ? 'scale-108 shadow-[0_18px_34px_-14px_#0009]' : 'opacity-75')}>
                <Logo de={x.conta} />{i === cena && !pausa && <motion.i aria-hidden className="absolute inset-x-0 bottom-0 h-1 origin-left bg-current" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: TEMPOS[i] / 1000, ease: 'linear' }} />}
              </button>
            ))}
            <BotaoPausa pausa={pausa} mudar={setPausa} className="bg-white/18 hover:bg-white/30" />
          </div>
          <Criar className="pointer-events-auto mt-9 bg-[#141b2b] text-white hover:bg-[#141b2b]/85" />
        </div>
      </div>
    </motion.section>
  );
}
