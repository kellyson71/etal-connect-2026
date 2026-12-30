import { useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { Confetti, type ConfettiRef } from '@/components/bits/Confetti';
import { EXEMPLO, programacao, useDados, type FormInscricao } from '@/lib/api';
import { useEvento } from './App';
import { Guia } from './Guia';
import { Home, type Saldo } from './Home';
import { Abrindo, Falhou } from './pecas';

export { Curva, type PorDia } from './Home';

export function Resumo() {
  const { evento: e, ev, recarregar } = useEvento();
  const rascunho = e.fase === 'rascunho';
  const anterior = useRef(rascunho);
  const confete = useRef<ConfettiRef>(null);
  const parado = useReducedMotion();
  const { dados, erro, recarregar: ler } = useDados(async () => {
    const [as, i, saldo] = await Promise.all([
      programacao(ev), ev.get<FormInscricao>('/org/inscricao'),
      EXEMPLO ? import('./exemploPainel').then((m) => m.resumoExemplo(ev)) : ev.get<Saldo>('/org/resumo/home'),
    ]);
    return { as: as.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), i, saldo };
  }, [ev, e.situacao, e.numeros.atividades]);
  useEffect(() => {
    if (anterior.current && e.situacao === 'publicado') {
      document.querySelector<HTMLElement>('[data-copiar-evento]')?.focus();
      if (!parado) confete.current?.fire({ particleCount: 110, spread: 95, origin: { y: 0.58 }, disableForReducedMotion: true });
    }
    anterior.current = rascunho;
  }, [rascunho, e.situacao, parado]);
  useEffect(() => {
    if (rascunho || e.fase === 'depois') return;
    const t = setInterval(() => { if (!document.hidden) { recarregar(); ler(); } }, 60_000);
    return () => clearInterval(t);
  }, [rascunho, e.fase, recarregar, ler]);
  return <>
    {!parado && <Confetti ref={confete} manualstart aria-hidden className="pointer-events-none fixed inset-0 z-50 size-full" />}
    {rascunho && <Guia dados={dados ?? undefined} />}
    {erro && <Falhou erro={erro} denovo={ler} />}
    {!dados && !erro && !rascunho && <Abrindo />}
    {dados && <Home {...dados} />}
  </>;
}
