/* Fim: uma parede de crachás de eventos bem diferentes, para quem lê achar o seu. */
import DriftWall from '@/components/bits/DriftWall';
import { useFrentes, type Arte } from '@/components/CrachaVivo';
import { cn } from '@/lib/utils';
import { EVENTOS, PAREDE } from './dados';
import { Criar, GRANDE } from './App';

const ARTES: Arte[] = PAREDE.map(([evento, data, cor], i) => ({ cor, evento, data, pessoa: EVENTOS[i % 3].pessoa, retrato: i % 3, campos: EVENTOS[i % 3].campos }));
export function Final() {
  const frentes = useFrentes(ARTES, 420);
  return (
    <section className="relative isolate grid min-h-[min(100svh,900px)] place-content-center overflow-hidden bg-[#141b2b] text-center text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">{frentes.length > 0 && <DriftWall items={frentes.map((image, i) => ({ image, title: PAREDE[i][0] }))} columns={6} tileWidth={210} tileHeight={295} gap={26} radius={20} tilt={14} turn={-12} roll={4} speed={26} dim={0.95} fade={0.25} overlayColor="#141b2b" className="size-full" />}</div>
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(38rem_24rem_at_50%_50%,#141b2bf5_35%,#141b2b99_70%,transparent)]" />
      <h2 className={cn(GRANDE, 'mx-auto max-w-[12ch] px-(--margem)')}>Qual é o seu evento?</h2>
      <Criar className="mt-9 justify-self-center bg-white text-[#141b2b] hover:bg-white/88" />
    </section>
  );
}
