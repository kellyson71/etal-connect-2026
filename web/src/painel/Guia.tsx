/* Guia do rascunho: uma trilha com o passo da vez aberto. Cada passo se resolve aqui mesmo e a trilha anda sozinha. */
import { ArrowRight, CalendarDays, CalendarPlus, Check, Link2, MapPin, Quote, Send, type LucideIcon } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Publicar, type Previa } from './Publicar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { api, mensagem, type Evento } from '@/lib/api';
import { conta, periodo } from '@/lib/datas';
import { PAINEL, sairPara } from '@/lib/rota';
import { cn } from '@/lib/utils';
import { useEvento, useSujo } from './App';
import { Local } from './Local';
import { Periodo } from './pecas';

type Id = 'data' | 'local' | 'transmissao' | 'programacao' | 'convite' | 'publicar';
type Passo = { id: Id; rotulo: string; pergunta: string; valor: string; feito: boolean; Ic: LucideIcon };
function passos(e: Evento): Passo[] {
  const n = e.numeros.atividades;
  return [
    { id: 'data', rotulo: 'Nome e data', pergunta: 'Quando vai ser?', valor: periodo(e.inicio, e.fim, false), feito: true, Ic: CalendarDays },
    ...(e.modalidade !== 'online' ? [{ id: 'local', rotulo: 'Local', pergunta: 'Onde vai ser?', valor: e.local, feito: !!e.local, Ic: MapPin } as Passo] : []),
    ...(e.modalidade !== 'presencial' ? [{ id: 'transmissao', rotulo: 'Transmissão', pergunta: 'Onde assistir?', valor: e.linkOnline, feito: !!e.linkOnline, Ic: Link2 } as Passo] : []),
    { id: 'programacao', rotulo: 'Programação', pergunta: 'O que vai acontecer?', valor: conta(n, 'atividade', 'atividades'), feito: n > 0, Ic: CalendarPlus },
    { id: 'convite', rotulo: 'Convite', pergunta: 'Por que vale a pena ir?', valor: e.resumo, feito: !!e.resumo, Ic: Quote },
  ];
}

export function Guia({ dados }: { dados?: Previa }) {
  const { evento: e, podePublicar } = useEvento();
  const l = passos(e);
  const final: Passo = { id: 'publicar', rotulo: podePublicar ? 'Publicar' : 'Pedir publicação', pergunta: '', valor: '', feito: false, Ic: Send };
  const todos = [...l, final];
  const vez = l.find((p) => !p.feito)?.id || 'publicar';
  const [escolhido, setEscolhido] = useState<Id | null>(null);
  const aberto = todos.find((p) => p.id === (escolhido || vez))!;
  const parado = useReducedMotion();
  const n = todos.indexOf(aberto);
  return (
    <section aria-label="Preparar o evento" className="foco grid grid-cols-[minmax(0,1fr)] gap-2 p-2.5 lg:min-h-[34rem] lg:grid-cols-[320px_minmax(0,1fr)]">
      <ol className="flex max-lg:justify-between lg:flex-col lg:p-5">{todos.map((p, i) => { const este = p === aberto, daVez = p.id === vez; return (
        <li key={p.id} className="relative lg:flex-1">
          {i < todos.length - 1 && <span aria-hidden className="absolute bg-(--ev-tinta)/25 max-lg:hidden lg:top-12 lg:bottom-0 lg:left-[31px] lg:w-[3px] lg:rounded-full"><motion.span className="block w-full rounded-full bg-(--ev-tinta)" initial={false} animate={{ height: p.feito ? '100%' : '0%' }} transition={{ duration: parado ? 0 : 0.6, delay: parado ? 0 : 0.15 }} /></span>}
          <button type="button" aria-current={este ? 'step' : undefined} onClick={() => sairPara(() => setEscolhido(p.id))} className="group relative flex w-full items-center gap-4 rounded-2xl p-1 text-left outline-white focus-visible:outline-3 sm:p-2 lg:min-h-16">
            <motion.span initial={false} animate={{ scale: este && !parado ? 1.12 : 1 }} transition={parado ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 20 }} className={cn('relative grid size-9 shrink-0 sm:size-12 place-items-center rounded-full transition-colors', p.feito ? 'bg-(--ev-tinta) text-(--ev)' : este ? 'bg-white text-[#141b2b]' : 'bg-(--ev) shadow-[inset_0_0_0_2px_color-mix(in_srgb,var(--ev-tinta)_45%,transparent)]')}>
              {daVez && !parado && <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-(--ev-tinta)/35 [animation-duration:2.4s]" />}{p.feito && !este ? <Check className="size-6" strokeWidth={3} /> : <p.Ic className="relative size-5.5" />}</motion.span>
            <span className="min-w-0 max-lg:sr-only"><b className={cn('block font-titulo text-lg leading-tight font-semibold', !este && !p.feito && 'opacity-70')}>{p.rotulo}</b>{p.feito && <span className="block truncate text-[15px] opacity-80">{p.valor}</span>}<span className="sr-only">{p.feito ? ', feito' : p.id === 'publicar' ? '' : ', falta'}</span></span></button>
        </li>); })}</ol>
      <div className="relative min-w-0 overflow-hidden rounded-[22px] bg-white text-foreground">
        <AnimatePresence mode="wait" initial={false}><motion.div key={aberto.id} initial={parado ? false : { opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} exit={parado ? undefined : { opacity: 0, y: -18 }} transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }} className="flex h-full flex-col p-5 sm:p-8">
          {aberto.id !== 'publicar' && <div className="mb-5 flex items-start justify-between gap-4"><h2 className="text-[clamp(1.7rem,3.4vw,2.6rem)] leading-tight tracking-[-0.03em]">{aberto.pergunta}</h2><span className="mt-2 shrink-0 rounded-full bg-secondary px-3 py-1 font-semibold tabular-nums">{n + 1}/{l.length}</span></div>}
          {aberto.id === 'publicar' ? <Publicar dados={dados} resolver={(campo) => setEscolhido(campo === 'linkOnline' ? 'transmissao' : campo === 'local' ? 'local' : 'data')} />
            : aberto.id === 'programacao' ? <Programar e={e} dados={dados} />
            : <Editar key={aberto.id} id={aberto.id} pronto={() => setEscolhido(null)} />}
        </motion.div></AnimatePresence>
      </div>
    </section>
  );
}

function Editar({ id, pronto }: { id: 'data' | 'local' | 'transmissao' | 'convite'; pronto: () => void }) {
  const { evento: e, recarregar } = useEvento();
  const [f, setF] = useState({ nome: e.nome, inicio: e.inicio, fim: e.fim, local: e.local, cidade: e.cidade, lugar: e.lugar ?? null, linkOnline: e.linkOnline, resumo: e.resumo });
  const [ini] = useState(f);
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const sujo = JSON.stringify(f) !== JSON.stringify(ini);
  const p = (d: Partial<typeof f>) => setF((x) => ({ ...x, ...d }));
  const vazio = id === 'local' ? !f.local.trim() : id === 'transmissao' ? !f.linkOnline.trim() : id === 'convite' ? !f.resumo.trim() : f.nome.trim().length < 3;
  const salvar = async () => {
    if (vazio || indo) return false;
    setIndo(true); setErro('');
    const corpo = id === 'data' ? { nome: f.nome.trim(), inicio: f.inicio, fim: f.fim } : id === 'local' ? { local: f.local.trim(), cidade: f.cidade, lugar: f.lugar } : id === 'transmissao' ? { linkOnline: f.linkOnline.trim() } : { resumo: f.resumo.trim() };
    try { if (sujo) { await api.patch(`/eventos/${e.slug}`, corpo); await recarregar(); } pronto(); return true; } catch (y) { setErro(mensagem(y)); setIndo(false); return false; }
  };
  useSujo(sujo && !indo, vazio ? undefined : salvar);
  const campo: Record<typeof id, ReactNode> = {
    data: <div className="grid gap-3"><Input aria-label="Nome do evento" value={f.nome} maxLength={120} onChange={(x) => p({ nome: x.target.value })} className="h-16 rounded-2xl px-5 font-titulo text-xl font-semibold md:text-xl" /><Periodo inicio={f.inicio} fim={f.fim} mudar={(inicio, fim) => p({ inicio, fim })} className="h-16 rounded-2xl px-5 text-lg" /></div>,
    local: <Local valor={f} mudar={p} className="min-h-80 flex-1" />,
    transmissao: <Input autoFocus type="url" aria-label="Link da transmissão" placeholder="https://" value={f.linkOnline} maxLength={1000} onChange={(x) => p({ linkOnline: x.target.value })} className="h-16 rounded-2xl px-5 text-lg md:text-lg" />,
    convite: <div><Textarea autoFocus aria-label="Convite em uma frase" rows={3} maxLength={180} placeholder="Três dias de oficinas e experimentos abertos" value={f.resumo} onChange={(x) => p({ resumo: x.target.value })} className="rounded-2xl p-5 font-titulo text-xl md:text-2xl" /><span aria-hidden className="mt-1.5 block text-right text-muted-foreground tabular-nums">{f.resumo.length}/180</span></div>,
  };
  return (
    <form onSubmit={(x: FormEvent) => { x.preventDefault(); void salvar(); }} noValidate className="flex flex-1 flex-col gap-5">{campo[id]}
      <div className="mt-auto flex items-center gap-4"><Button disabled={vazio || indo} className="h-14 rounded-full px-8 text-lg font-semibold">{indo ? 'Salvando…' : 'Pronto'}{!indo && <Check className="size-5" />}</Button><p role="alert" className="font-medium text-destructive">{erro}</p></div>
    </form>
  );
}

function Programar({ e, dados }: { e: Evento; dados?: Previa }) {
  return <div className="flex flex-1 flex-col gap-6">
    {dados?.as.length ? <ul className="my-auto divide-y">{dados.as.slice(0, 4).map((a) =>
      <li key={a.id} className="flex items-center gap-4 py-3">
        <time className="font-titulo text-xl font-semibold tabular-nums">{a.time}</time>
        <span className="min-w-0 truncate font-medium">{a.title}</span>
      </li>)}</ul> :
      <div className="my-auto flex items-center gap-4 rounded-2xl border-2 border-dashed bg-secondary/50 p-5">
        <CalendarPlus aria-hidden className="size-9 shrink-0 text-(--ev-forte)" />
        <span className="font-titulo text-xl font-semibold">{periodo(e.inicio, e.fim, false)}</span>
      </div>}
    <Button asChild className="mt-auto min-h-14 max-w-full self-start rounded-full px-5 text-base font-semibold whitespace-normal sm:text-lg"><a href={`${PAINEL}/${e.slug}/programacao${e.numeros.atividades ? '' : '?nova=1'}`}>{e.numeros.atividades ? 'Abrir a programação' : 'Criar a primeira atividade'}<ArrowRight className="size-5" /></a></Button>
  </div>;
}
