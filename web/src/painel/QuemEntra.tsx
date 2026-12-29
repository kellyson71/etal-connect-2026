/* Quem entra, em Novo evento: em cima, o que a pessoa preenche; embaixo, as contas que ela já tem, se o evento quiser usar.
   Sem nenhuma conta ligada, o evento é aberto e só pede o formulário. */
import { Building2, Check, Plus, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { api, useDados, type Campos, type Entradas } from '@/lib/api';
import { LogoConta, type Conta } from '@/lib/contas';
import { CAMPOS } from '@/lib/formulario';
import { cn } from '@/lib/utils';
import { Instituicoes, LogoInstituicao, PELO, SISTEMA, sugerida } from './Instituicoes';

type Inst = Entradas['instituicoes'][number];
export type Entra = { instituicao: Inst | null; google: boolean; microsoft: boolean; email: boolean; campos: (keyof Campos)[]; perguntas: string[] };
export const ABERTO: Entra = { instituicao: null, google: false, microsoft: false, email: false, campos: ['email'], perguntas: [] };
const OUTRAS: [Conta & ('google' | 'microsoft' | 'email'), string][] = [['google', 'Google'], ['microsoft', 'Microsoft'], ['email', 'E-mail']];
/** O que cada sistema já entrega: a pessoa não digita de novo. */
const DO_SISTEMA: Record<Inst['sistema'], (keyof Campos)[]> = { suap: ['email', 'matricula', 'curso'], sigaa: ['email', 'matricula'], cafe: ['email'] };

function Linha({ rotulo, vem, tirar }: { rotulo: string; vem?: string; tirar?: () => void }) {
  return <li className="flex h-13 items-center gap-3 rounded-2xl bg-secondary/60 pr-2 pl-5"><b className="min-w-0 flex-1 truncate font-medium">{rotulo}</b>{vem && <span className="flex shrink-0 items-center gap-1.5 text-[15px] text-[#17653f]"><Check aria-hidden className="size-4" />vem {vem}</span>}
    {tirar ? <button type="button" aria-label={`Tirar ${rotulo}`} onClick={tirar} className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground outline-ring hover:bg-white hover:text-foreground focus-visible:outline-3"><X className="size-4.5" /></button> : <span className="w-2" />}</li>;
}
function Ficha({ on, clicar, logo, children, nota }: { on: boolean; clicar: () => void; logo: ReactNode; children: ReactNode; nota?: string }) {
  return <button type="button" aria-pressed={on} onClick={clicar} className="relative flex h-28 min-w-0 flex-col items-center justify-center gap-2 rounded-2xl bg-secondary/60 px-2 outline-ring transition-[box-shadow,background-color] hover:bg-secondary focus-visible:outline-3 aria-pressed:bg-white aria-pressed:shadow-[0_0_0_3px_var(--ev)]">
    <span className="grid h-10 place-items-center">{logo}</span><span className="max-w-full truncate leading-tight font-semibold">{children}{nota && <span className="block truncate text-sm font-normal text-muted-foreground">{nota}</span>}</span>{on && <Check aria-hidden className="absolute top-2.5 right-2.5 size-5 text-(--ev-forte)" />}</button>;
}

export function QuemEntra({ valor, mudar, local }: { valor: Entra; mudar: (e: Entra) => void; local: string }) {
  const { dados: d } = useDados(() => api.get<Entradas>('/plataforma/entradas'), []);
  const [outra, setOutra] = useState(false);
  const [nova, setNova] = useState('');
  const lista = d?.instituicoes || [];
  const boa = sugerida(lista, local);
  const inst = valor.instituicao;
  useEffect(() => { if (inst) setOutra(false); }, [inst]);
  const escolher = (i: Inst | null) => mudar({ ...valor, instituicao: i });
  const visiveis = [inst, boa, ...['IFRN', 'UFERSA', 'UERN'].map((s) => lista.find((i) => i.sigla === s))].filter((i, n, l): i is Inst => !!i && l.findIndex((x) => x?.sigla === i.sigla) === n).slice(0, 3);
  const juntar = () => { const t = nova.trim(); if (t && !valor.perguntas.includes(t)) mudar({ ...valor, perguntas: [...valor.perguntas, t] }); setNova(''); };
  const vem = (k: keyof Campos) => (inst && DO_SISTEMA[inst.sistema].includes(k) ? PELO[inst.sistema] : undefined);
  return (
    <div className="grid content-start gap-4">
      <section aria-labelledby="qe-form" className="rounded-3xl bg-white p-4 shadow-sm sm:p-5">
        <h2 id="qe-form" className="mb-3 px-1 text-xl">O que a pessoa preenche</h2>
        <ul className="grid gap-2 sm:grid-cols-2"><Linha rotulo="Nome" vem={inst ? PELO[inst.sistema] : undefined} />
          {CAMPOS.filter(([k]) => valor.campos.includes(k)).map(([k, t]) => <Linha key={k} rotulo={t} vem={vem(k)} tirar={() => mudar({ ...valor, campos: valor.campos.filter((x) => x !== k) })} />)}
          {valor.perguntas.map((t) => <Linha key={t} rotulo={t} tirar={() => mudar({ ...valor, perguntas: valor.perguntas.filter((x) => x !== t) })} />)}
          <li className="flex h-13 items-center rounded-2xl border-2 border-dashed border-input pr-1.5 pl-4.5 focus-within:border-(--ev)"><input aria-label="Outra pergunta" value={nova} maxLength={200} placeholder="Outra pergunta" onChange={(x) => setNova(x.target.value)} onBlur={juntar} onKeyDown={(x) => { if (x.key === 'Enter') { x.preventDefault(); juntar(); } }} className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground" />{nova.trim() && <Button type="button" size="icon" aria-label="Juntar pergunta" className="size-9 rounded-full" onClick={juntar}><Plus /></Button>}</li></ul>
        <div className="mt-3 flex flex-wrap gap-2 empty:hidden">{CAMPOS.filter(([k]) => !valor.campos.includes(k)).map(([k, t]) => <button key={k} type="button" onClick={() => mudar({ ...valor, campos: [...valor.campos, k] })} className="flex h-10 items-center gap-1.5 rounded-full bg-secondary/60 px-4 text-[15px] font-medium outline-ring hover:bg-secondary focus-visible:outline-3"><Plus aria-hidden className="size-4" />{t}</button>)}</div>
      </section>
      <section aria-labelledby="qe-conta" className="rounded-3xl bg-white p-4 shadow-sm sm:p-5">
        <h2 id="qe-conta" className="mb-3 flex items-baseline gap-2 px-1 text-xl">Entrar com uma conta que já tem<span className="font-sans text-[15px] font-normal text-muted-foreground">opcional</span></h2>
        {boa && inst?.sigla !== boa.sigla && <div className="mb-3 flex items-center gap-4 rounded-2xl bg-[color-mix(in_srgb,var(--ev)_10%,white)] p-3 pl-4"><LogoInstituicao i={boa} className="h-10 max-w-20" /><p className="min-w-0 flex-1 leading-snug"><b className="font-semibold">Vai ser no {boa.sigla}?</b><br />Quem é de lá entra {PELO[boa.sistema]}.</p><Button type="button" className="h-11 rounded-full px-5" onClick={() => escolher(boa)}>Usar</Button></div>}
        <div role="group" aria-label="Contas" className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
          {visiveis.map((i) => <Ficha key={i.sigla} on={inst?.sigla === i.sigla} clicar={() => escolher(inst?.sigla === i.sigla ? null : i)} logo={<LogoInstituicao i={i} className="h-10 max-w-20" />} nota={SISTEMA[i.sistema]}>{i.sigla}</Ficha>)}
          <Ficha on={false} clicar={() => setOutra(true)} logo={<Building2 aria-hidden className="size-8 text-muted-foreground" />} nota={d ? `${lista.length} na lista` : undefined}>Outra</Ficha>
          {OUTRAS.map(([k, t]) => <Ficha key={k} on={valor[k]} clicar={() => mudar({ ...valor, [k]: !valor[k] })} logo={<LogoConta de={k} />}>{t}</Ficha>)}
        </div>
      </section>
      <Dialog open={outra} onOpenChange={setOutra}><DialogContent className="rounded-[2rem] sm:max-w-xl"><DialogHeader><DialogTitle className="text-2xl">Qual instituição?</DialogTitle><DialogDescription className="sr-only">Escolha de onde são as contas</DialogDescription></DialogHeader><Instituicoes lista={lista} valor={inst?.sigla || null} mudar={(s) => { escolher(lista.find((i) => i.sigla === s) || null); setOutra(false); }} className={cn('h-[min(26rem,60dvh)] shadow-[inset_0_0_0_1px_#d5dae3]')} /></DialogContent></Dialog>
    </div>
  );
}
