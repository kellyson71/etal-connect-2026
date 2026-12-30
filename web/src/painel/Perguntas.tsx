/* Editor de perguntas, o mesmo na inscrição do evento e na de cada atividade. A pergunta aparece como a pessoa vai ver;
   tocar nela abre a edição. Sugestões prontas poupam começar do zero. */
import { ArrowDown, ArrowUp, CheckSquare, CircleDot, Contact, Hash, Phone, Plus, Smartphone, TextCursorInput, ToggleLeft, Trash2, WrapText, X, type LucideIcon } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import type { Pergunta } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Resposta } from '@/lib/formulario';
import { Celular } from './Telas';

const TIPOS: [string, string, LucideIcon][] = [['texto', 'Texto', TextCursorInput], ['longo', 'Texto longo', WrapText], ['escolha', 'Uma opção', CircleDot], ['varias', 'Várias opções', CheckSquare], ['sim_nao', 'Sim ou não', ToggleLeft], ['numero', 'Número', Hash], ['telefone', 'Telefone', Phone]];
const temOpcoes = (t: string) => t === 'escolha' || t === 'varias';
const limpas = (o: string[]) => o.map((x) => x.trim()).filter(Boolean);
export const PRONTAS: [string, string, string[]][] = [
  ['Tem alguma restrição alimentar?', 'texto', []],
  ['Precisa de algum recurso de acessibilidade?', 'texto', []],
  ['Tamanho da camiseta', 'escolha', ['P', 'M', 'G', 'GG']],
  ['Qual é seu nível no assunto?', 'escolha', ['Iniciante', 'Intermediário', 'Avançado']],
  ['Vai levar notebook?', 'sim_nao', []],
];

function Previa({ p, celular = false }: { p: Pergunta; celular?: boolean }) {
  const [valor, mudar] = useState<unknown>();
  return <Resposta p={{ ...p, rotulo: p.rotulo || 'Sua pergunta' }} id={`${celular ? 'celular' : 'editor'}-${p.id}`} valor={valor} mudar={mudar} ruim={false} />;
}

function VerFormulario({ lista, titulo }: { lista: Pergunta[]; titulo: string }) {
  return <Dialog>
    <DialogTrigger asChild><Button type="button" variant="ghost" className="rounded-full text-(--ev-forte)"><Smartphone />Ver como fica</Button></DialogTrigger>
    <DialogContent showCloseButton={false} className="w-fit justify-items-center gap-2 border-0 bg-transparent p-0 shadow-none" aria-describedby={undefined}>
      <DialogTitle className="sr-only">{titulo}</DialogTitle>
      <DialogClose asChild><Button type="button" variant="outline" className="rounded-full bg-white"><X />Fechar</Button></DialogClose>
      <div tabIndex={0} role="region" aria-label="Prévia no celular" className="w-[min(21rem,39dvh,86vw)] rounded-[3rem] outline-ring focus-visible:outline-3" onKeyDown={x => {
        const passo: Record<string, number> = { ArrowDown: 60, ArrowUp: -60, PageDown: 480, PageUp: -480 };
        if (passo[x.key]) { x.preventDefault(); x.currentTarget.querySelector('[inert]')?.parentElement?.scrollBy(0, passo[x.key]); }
      }}>
        <Celular><div className="grid gap-5 px-4 pt-20 pb-14 wrap-anywhere">
          <b className="font-titulo text-2xl">{titulo}</b>
          <div className="placa grid gap-6 p-5">{lista.map(p => <Previa key={p.id} p={p} celular />)}</div>
        </div></Celular>
        <ol className="sr-only">{lista.map(p => <li key={p.id}>{[p.rotulo, p.ajuda, p.obrigatoria ? 'Obrigatória' : 'Opcional', TIPOS.find(([k]) => k === p.tipo)?.[1], ...p.opcoes].filter(Boolean).join('. ')}</li>)}</ol>
      </div>
    </DialogContent>
  </Dialog>;
}

export function conferirPerguntas(ps: Pergunta[]) {
  return ps.map((p, i) => {
    const rotulo = p.rotulo.trim();
    if (!rotulo) throw new Error(`A pergunta ${i + 1} está sem texto.`);
    const opcoes = temOpcoes(p.tipo) ? limpas(p.opcoes) : [];
    if (temOpcoes(p.tipo) && !opcoes.length) throw new Error(`“${rotulo}” precisa de pelo menos uma opção.`);
    return { ...p, rotulo, ajuda: p.ajuda.trim(), opcoes };
  });
}

function Opcoes({ lista, mudar }: { lista: string[]; mudar: (o: string[]) => void }) {
  const [nova, setNova] = useState('');
  const juntar = () => { const t = nova.trim(); if (t && !lista.includes(t)) mudar([...lista, t]); setNova(''); };
  return <div className="grid gap-2"><div className="flex flex-wrap gap-2 empty:hidden">{lista.map((o, i) => <span key={i} className="flex min-h-10 max-w-full items-center rounded-full bg-secondary pr-1 pl-4 font-medium wrap-anywhere">{o}<button type="button" aria-label={`Tirar ${o}`} onClick={() => mudar(lista.filter((_, j) => j !== i))} className="ml-1 grid size-8 place-items-center rounded-full text-muted-foreground outline-ring hover:bg-white focus-visible:outline-3"><X className="size-4" /></button></span>)}
    </div>
    <input aria-label="Nova opção" aria-invalid={!lista.length} value={nova} maxLength={40} placeholder="Nova opção" onChange={(x) => setNova(x.target.value)} onBlur={juntar} onKeyDown={(x) => { if (x.key === 'Enter' || x.key === ',') { x.preventDefault(); juntar(); } else if (x.key === 'Backspace' && !nova) mudar(lista.slice(0, -1)); }} className="h-10 w-36 rounded-full border-2 border-dashed border-input bg-transparent px-4 outline-none focus:border-ring" />
    {!lista.length && <p role="alert" className="text-sm font-medium text-destructive">Adicione pelo menos uma opção.</p>}
  </div>;
}

/* As perguntas de origem do perfil têm lugar próprio no crachá: mudam de texto e de opções, não de tipo. */
const FIXAS = ['areas', 'langs', 'open', 'nadic', 'contato', 'bio'];
export const novaPergunta = (rotulo = '', tipo = 'texto', opcoes: string[] = [], ajuda = '', id = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`): Pergunta => ({ id, rotulo, ajuda, tipo, obrigatoria: false, opcoes });
export function Perguntas({ titulo, lista, mudar, doPerfil, prontas }: { titulo: string; lista: Pergunta[]; mudar: (l: Pergunta[]) => void; doPerfil?: boolean; prontas?: Omit<Pergunta, 'obrigatoria'>[] }) {
  const [aberta, setAberta] = useState<string | null>(null);
  const parado = useReducedMotion();
  const troca = (i: number, d: Partial<Pergunta>) => mudar(lista.map((p, j) => (j === i ? { ...p, ...d } : p)));
  const move = (i: number, j: number) => { const l = [...lista]; [l[i], l[j]] = [l[j], l[i]]; mudar(l); };
  const nova = (q = novaPergunta()) => { mudar([...lista, q]); if (!q.rotulo) setAberta(q.id); };
  const sugestoes = prontas ? prontas.filter((q) => !lista.some((p) => p.id === q.id)).map((q) => novaPergunta(q.rotulo, q.tipo, q.opcoes, q.ajuda, q.id)) : PRONTAS.filter(([t]) => !lista.some((p) => p.rotulo === t)).map(([t, k, o]) => novaPergunta(t, k, o));
  return (
    <section><div className="mb-3 flex flex-wrap items-center justify-between gap-1 empty:hidden">{titulo && <h3 className="text-lg">{titulo}</h3>}
      {!!lista.length && !doPerfil && <VerFormulario titulo={titulo} lista={lista} />}</div>
      <ol className="grid grid-cols-[minmax(0,1fr)] gap-2.5"><AnimatePresence initial={false}>{lista.map((p, i) => { const on = aberta === p.id; const Ic = p.tipo === 'contato' ? Contact : TIPOS.find(([k]) => k === p.tipo)?.[2] || TextCursorInput; return (
        <motion.li key={p.id} layout={!parado} initial={parado ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 36 }} className={cn('overflow-hidden rounded-2xl bg-secondary/60', on && 'bg-white shadow-[0_0_0_2px_var(--ev)]')}>
          {!on ? <button type="button" onClick={() => setAberta(p.id)} className="flex w-full items-center gap-4 p-3 text-left outline-ring hover:bg-secondary focus-visible:outline-3 focus-visible:-outline-offset-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white text-(--ev-forte)"><Ic aria-hidden className="size-5" /></span><span className="min-w-0 flex-1"><b className="block truncate font-semibold">{p.rotulo || 'Pergunta sem texto'}{p.obrigatoria && <span className="text-destructive" title="Obrigatória"> *</span>}</b>{temOpcoes(p.tipo) && !p.opcoes.length && <span className="block text-sm text-destructive">Adicione pelo menos uma opção.</span>}{temOpcoes(p.tipo) && p.opcoes.length > 0 && <span className="block truncate text-[15px] text-muted-foreground">{p.opcoes.join(', ')}</span>}</span></button>
          : <div className="grid grid-cols-[minmax(0,1fr)] gap-4 p-4">
            <Input autoFocus value={p.rotulo} maxLength={200} placeholder="Qual é a pergunta?" aria-label={`Pergunta ${i + 1}`} onChange={(e) => troca(i, { rotulo: e.target.value })} className="h-13 border-0 bg-secondary/60 px-4 text-lg font-semibold md:text-lg" />
            {!(doPerfil && FIXAS.includes(p.id)) && <div role="radiogroup" aria-label="Tipo de resposta" className="flex flex-wrap gap-1.5">{TIPOS.map(([k, t, I]) => <button key={k} type="button" role="radio" aria-checked={p.tipo === k} tabIndex={p.tipo === k ? 0 : -1}
              onKeyDown={e => {
                const delta = ['ArrowUp', 'ArrowLeft'].includes(e.key) ? -1 : ['ArrowDown', 'ArrowRight'].includes(e.key) ? 1 : 0;
                if (!delta) return;
                e.preventDefault();
                const botoes = Array.from(e.currentTarget.parentElement!.querySelectorAll('button'));
                const proximo = botoes[(botoes.indexOf(e.currentTarget) + delta + botoes.length) % botoes.length];
                proximo.focus();
                proximo.click();
              }} onClick={() => troca(i, { tipo: k })} className="flex h-10 items-center gap-2 rounded-full bg-secondary/60 px-3.5 text-[15px] outline-ring transition-colors hover:bg-secondary focus-visible:outline-3 aria-checked:bg-ev aria-checked:font-semibold aria-checked:text-ev-tinta"><I aria-hidden className="size-4.5" />{t}</button>)}</div>}
            {p.tipo !== 'contato' && <div className="rounded-xl bg-secondary/50 p-3 wrap-anywhere">
              <Previa key={p.tipo + JSON.stringify(p.opcoes)} p={temOpcoes(p.tipo) && !p.opcoes.length ? { ...p, opcoes: ['Opção'] } : p} />
            </div>}
            {temOpcoes(p.tipo) && !(doPerfil && p.id === 'nadic') && <Opcoes lista={p.opcoes} mudar={(opcoes) => troca(i, { opcoes })} />}
            <Input value={p.ajuda} maxLength={300} placeholder="Dica para quem responde" aria-label={`Dica da pergunta ${i + 1}`} onChange={(e) => troca(i, { ajuda: e.target.value })} className="h-9 border-0 border-b bg-transparent px-1 text-sm shadow-none md:text-sm" />
            <div className="flex flex-wrap items-center gap-1">{doPerfil ? <span className="mr-auto" /> : <label className="mr-auto flex min-h-11 cursor-pointer items-center gap-3 font-medium"><Switch checked={p.obrigatoria} onCheckedChange={(v) => troca(i, { obrigatoria: v })} className="data-[state=checked]:bg-[#17653f]" />Obrigatória</label>}
              <Button type="button" variant="ghost" size="icon" disabled={!i} aria-label="Subir" onClick={() => move(i, i - 1)}><ArrowUp /></Button><Button type="button" variant="ghost" size="icon" disabled={i === lista.length - 1} aria-label="Descer" onClick={() => move(i, i + 1)}><ArrowDown /></Button><Button type="button" variant="ghost" size="icon" aria-label="Tirar pergunta" onClick={() => mudar(lista.filter((_, j) => j !== i))}><Trash2 /></Button><Button type="button" className="ml-1 h-10 rounded-full px-5" disabled={temOpcoes(p.tipo) && !p.opcoes.length} onClick={() => setAberta(null)}>Pronto</Button></div>
          </div>}
        </motion.li>); })}</AnimatePresence></ol>
      <div className="mt-3 flex flex-wrap gap-2"><Button type="button" variant="secondary" className="h-11 rounded-full px-5 text-base" onClick={() => nova()}><Plus />Nova pergunta</Button>
        {sugestoes.slice(0, doPerfil ? 8 : 5).map((q) => <button key={q.rotulo} type="button" onClick={() => nova(q)} className="flex min-h-10 items-center gap-1.5 rounded-2xl border border-dashed border-input px-3 py-1.5 text-left text-sm text-muted-foreground outline-ring transition-colors hover:border-solid hover:bg-secondary/60 hover:text-foreground focus-visible:outline-3"><Plus aria-hidden className="size-4" />{q.rotulo}</button>)}</div>
    </section>
  );
}
