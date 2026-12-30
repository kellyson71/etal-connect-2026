/* O rosto da atividade: a foto de quem apresenta. Sem foto, as iniciais; sem ninguém, o desenho do tipo. */
import { iniciaisDe } from '@/lib/arteCracha';
import type { Atividade } from '@/lib/api';
import { urlDaLogo } from '@/lib/marca';
import { cn } from '@/lib/utils';
import { iconeDoTipo, tom } from './TipoAtividade';

export type AtividadeCurta = Pick<Atividade, 'id' | 'title' | 'type' | 'date' | 'time' | 'end' | 'room' | 'speaker' | 'speakerPhoto' | 'guests'>;

export const quemApresenta = (a: AtividadeCurta) => [a.speaker, ...(a.guests || []).map((g) => g.name)].filter(Boolean).join(', ');

export function FotoDaAtividade({ a, slug, className }: { a: AtividadeCurta; slug: string; className?: string }) {
  const gente = [{ nome: a.speaker, foto: a.speakerPhoto }, ...(a.guests || []).map((g) => ({ nome: g.name, foto: g.speakerPhoto }))].filter((p) => p.nome);
  const um = gente.find((p) => p.foto) || gente[0];
  const Ic = iconeDoTipo(a.type);
  const cor = tom(a.type);
  return (
    <span aria-hidden className={cn('relative grid size-12 shrink-0 place-items-center rounded-2xl font-titulo font-semibold', className)} style={{ background: `color-mix(in oklab, ${cor} 20%, white)`, color: `color-mix(in oklab, ${cor} 72%, #141b2b)` }}>
      {um?.foto ? <img src={urlDaLogo(um.foto, slug)} alt="" className="absolute inset-0 size-full rounded-[inherit] object-cover" /> : um?.nome ? iniciaisDe(um.nome) : <Ic className="size-[46%]" />}
      {gente.length > 1 && <span className="absolute -right-1.5 -bottom-1.5 grid h-5.5 min-w-5.5 place-items-center rounded-full bg-white px-1 font-sans text-xs font-semibold text-foreground shadow-sm">+{gente.length - 1}</span>}
    </span>
  );
}
