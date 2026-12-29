/* Lista de instituições com login integrado. A mesma em Novo evento e em Ajustes. */
import { Check, Search } from 'lucide-react';
import { useState } from 'react';
import type { Entradas } from '@/lib/api';
import logoIf from '@/assets/if.svg';
import logoUern from '@/assets/uern.png';
import logoUfersa from '@/assets/ufersa.png';
import { cn } from '@/lib/utils';

type Inst = Entradas['instituicoes'][number];
export const SISTEMA = { suap: 'SUAP', sigaa: 'SIGAA', cafe: 'CAFe' } as const;
export const PELO = { suap: 'pelo SUAP', sigaa: 'pelo SIGAA', cafe: 'pela CAFe' } as const;
/* Todos os institutos federais usam o mesmo símbolo. Universidade sem logo guardada aparece pela sigla. */
export function LogoInstituicao({ i, className }: { i: Pick<Inst, 'sigla'>; className?: string }) {
  const src = i.sigla.startsWith('IF') ? logoIf : i.sigla === 'UFERSA' ? logoUfersa : i.sigla === 'UERN' ? logoUern : null;
  return src ? <img src={src} alt="" className={cn('object-contain', className)} /> : <b className="font-titulo text-lg font-bold tracking-tight text-[#141b2b]">{i.sigla}</b>;
}
/** A instituição que o local do evento denuncia, pela sigla ou pelo nome por extenso. */
export function sugerida(lista: Inst[], local: string): Inst | undefined {
  const t = ` ${semAcento(local).replace(/[^a-z0-9]+/g, ' ')} `;
  return lista.find((i) => t.includes(` ${semAcento(i.sigla)} `)) || [...lista].sort((a, b) => b.nome.length - a.nome.length).find((i) => t.includes(` ${semAcento(i.nome).replace(/[^a-z0-9]+/g, ' ')} `));
}
const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function Instituicoes({ lista: todas, valor, mudar, className }: { lista: Entradas['instituicoes']; valor: string | null; mudar: (s: string | null) => void; className?: string }) {
  const [busca, setBusca] = useState('');
  const b = semAcento(busca.trim());
  const lista = todas.filter((i) => !b || semAcento(`${i.sigla} ${i.nome} ${i.uf} ${i.sistema}`).includes(b)).sort((x, y) => Number(y.sigla === valor) - Number(x.sigla === valor) || Number(y.padrao) - Number(x.padrao) || x.sigla.localeCompare(y.sigla));
  return (
    <section className={cn('flex flex-col overflow-hidden rounded-3xl bg-white', className)}>
      <label className="flex h-15 shrink-0 items-center gap-3 border-b px-5"><Search aria-hidden className="size-5 text-muted-foreground" /><input type="search" aria-label="Buscar instituição" placeholder="Sua instituição" value={busca} onChange={(x) => setBusca(x.target.value)} onKeyDown={(x) => x.key === 'Enter' && x.preventDefault()} className="h-full min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-muted-foreground" /></label>
      <ul className="grid min-h-0 flex-1 content-start gap-1.5 overflow-y-auto p-2.5 sm:grid-cols-2">{lista.map((i) => { const on = valor === i.sigla; return (
        <li key={i.sigla}><button type="button" aria-pressed={on} onClick={() => mudar(on ? null : i.sigla)} className="flex w-full items-center gap-3 rounded-2xl p-2.5 text-left outline-ring transition-colors hover:bg-secondary/70 focus-visible:outline-3 aria-pressed:bg-ev aria-pressed:text-ev-tinta">
          <span className="grid h-11 w-16 shrink-0 place-items-center rounded-xl bg-white shadow-[inset_0_0_0_1px_#d5dae3]"><LogoInstituicao i={i} className="h-8 max-w-13" /></span>
          <span className="min-w-0 flex-1"><b className="block font-semibold">{i.sigla}</b><span className="block truncate text-[15px] opacity-80">{i.pronta ? i.nome.replace(/^Instituto Federal (d[aeo]s? )?/, '') : 'Pede credenciais'}</span></span>{on && <Check aria-hidden className="mr-1 size-5 shrink-0" />}</button></li>); })}
        {!lista.length && <li className="col-span-full px-3 py-6 text-center text-muted-foreground">Fora da lista. Dá para ligar em Ajustes, com as credenciais dela.</li>}</ul>
    </section>
  );
}
