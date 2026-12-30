/* Peças do painel: rótulos, seletores, confirmação e estados de espera, todas em cima do shadcn/ui. */
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { CalendarDays, Check, Clock, Copy, Infinity as SemLimite, LoaderCircle, Minus, Plus, Search, X, type LucideIcon } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ptBR } from 'react-day-picker/locale';
import { toast } from 'sonner';
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import Counter from '@/components/bits/Counter';
import TimeWheel from '@/components/bits/TimeWheel';
import { AnimatedCircularProgressBar } from '@/components/bits/AnimatedCircularProgressBar';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { mensagem, type ErroApi, type Evento } from '@/lib/api';
import { dataLonga, dias, hoje, periodo } from '@/lib/datas';
import { copiarTexto } from '@/lib/copiar';
import { cn } from '@/lib/utils';

export const entrada = 'h-11 bg-white text-base md:text-base';

export function Campo({ rotulo, nota, erro, children, className }: { rotulo: string; nota?: ReactNode; erro?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block min-w-0', className)}>
      <span className="mb-1.5 block text-[15px] font-semibold">{rotulo}</span>
      {children}
      {(erro || nota) && <span className={cn('mt-1.5 block text-sm', erro ? 'font-medium text-destructive' : 'text-muted-foreground')}>{erro || nota}</span>}
    </label>
  );
}

/** Campo de busca sem moldura própria: mora dentro da superfície que mostra os resultados. */
export function Busca({ valor, mudar, rotulo, dica, foco, children }: { valor: string; mudar: (v: string) => void; rotulo: string; dica: string; foco?: boolean; children?: ReactNode }) {
  const campo = useRef<HTMLInputElement>(null);
  return (
    <div className="flex h-16 items-center gap-3 px-5">
      <Search aria-hidden className="size-5 shrink-0 text-muted-foreground" />
      <input ref={campo} type="search" autoFocus={foco} autoComplete="off" spellCheck={false} value={valor} onChange={(x) => mudar(x.target.value)} placeholder={dica} aria-label={rotulo}
        className="h-full min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden" />
      {valor && <button type="button" aria-label="Limpar busca" onClick={() => { mudar(''); campo.current?.focus(); }} className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground outline-ring hover:bg-secondary focus-visible:outline-3"><X className="size-4.5" /></button>}
      {children}
    </div>
  );
}

const NADA = '__nada';
export function Escolha({ valor, mudar, opcoes, rotulo, className }: { valor: string; mudar: (v: string) => void; opcoes: [string, string][]; rotulo: string; className?: string }) {
  return (
    <Select value={valor || NADA} onValueChange={(v) => mudar(v === NADA ? '' : v)}>
      <SelectTrigger aria-label={rotulo} className={cn('w-full bg-white text-base data-[size=default]:h-11', className)}><SelectValue /></SelectTrigger>
      <SelectContent>{opcoes.map(([v, t]) => <SelectItem key={v} value={v || NADA} className="min-h-9 text-[15px]">{t}</SelectItem>)}</SelectContent>
    </Select>
  );
}

export function Chave({ ligado, mudar, titulo, nota, extra, Ic }: { ligado: boolean; mudar: (v: boolean) => void; titulo: string; nota?: string; extra?: ReactNode; Ic?: LucideIcon }) {
  return (
    <div className="flex items-center gap-4 border-t py-3.5 first:border-t-0">
      <label className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-5">
        {Ic && <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl transition-colors', ligado ? 'bg-[color-mix(in_srgb,var(--ev)_13%,white)] text-(--ev-forte)' : 'bg-secondary text-muted-foreground')}><Ic className="size-5" aria-hidden /></span>}
        <span className="mr-auto"><b className="block font-semibold">{titulo}</b>{nota && <span className="block text-sm text-muted-foreground">{nota}</span>}</span>
        <Switch checked={ligado} onCheckedChange={mudar} aria-label={titulo} className="scale-125 data-[state=checked]:bg-[#17653f] data-[state=unchecked]:bg-[#7c879b]" />
      </label>
      {extra}
    </div>
  );
}

const isoDe = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
const dataDe = (s: string) => new Date(`${s}T12:00:00`);
/** Começo e fim no mesmo calendário: escolher o período é um gesto só. */
export function Periodo({ inicio, fim, mudar, className }: { inicio: string; fim: string; mudar: (i: string, f: string) => void; className?: string }) {
  const [aberto, setAberto] = useState(false);
  const n = dias(inicio, fim) + 1;
  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className={cn('h-11 w-full justify-start bg-white text-base font-normal', className)}>
          <CalendarDays className="text-muted-foreground" />{periodo(inicio, fim)}<span className="ml-auto text-sm text-muted-foreground">{n === 1 ? '1 dia' : `${n} dias`}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2">
        <Calendar mode="range" locale={ptBR} defaultMonth={dataDe(inicio)} selected={{ from: dataDe(inicio), to: dataDe(fim) }}
          onSelect={(r) => r?.from && mudar(isoDe(r.from), isoDe(r.to || r.from))} className="[--cell-size:2.5rem]" />
      </PopoverContent>
    </Popover>
  );
}

export function Hora({ valor, mudar, rotulo, className, vazio = '--:--' }: { valor: string; mudar: (v: string) => void; rotulo: string; className?: string; vazio?: string }) {
  const [texto, setTexto] = useState(valor);
  const [aberto, setAberto] = useState(false);
  const [escolha, setEscolha] = useState('');
  useEffect(() => setTexto(valor), [valor]);
  const fechar = () => {
    const n = texto.replace(/\D/g, '');
    if (!n) { if (valor) mudar(''); return; }
    const [h, m] = n.length <= 2 ? [+n, 0] : [+n.slice(0, -2), +n.slice(-2)];
    if (h > 23 || m > 59) return setTexto(valor);
    const v = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; setTexto(v); if (v !== valor) mudar(v);
  };
  return (
    <Popover open={aberto} onOpenChange={(v) => {
      if (v) {
        const h = valor || '08:00';
        setEscolha(h.slice(0, 3) + String(Math.min(55, Math.round(+h.slice(3) / 5) * 5)).padStart(2, '0'));
      }
      setAberto(v);
    }}>
      <div className={cn('flex h-11 items-center rounded-lg border border-input bg-white focus-within:outline-3 focus-within:outline-ring', className)}>
        <input aria-label={rotulo} inputMode="numeric" autoComplete="off" maxLength={5} value={texto} placeholder={vazio} onChange={(x) => setTexto(x.target.value.replace(/[^\d:h]/g, ''))} onBlur={fechar} onKeyDown={(x) => { if (x.key === 'Enter') { x.preventDefault(); fechar(); } }} className="h-full w-0 min-w-0 flex-1 bg-transparent pl-3 text-base tabular-nums outline-none" />
        <PopoverTrigger asChild><button type="button" aria-label={`Escolher: ${rotulo.toLowerCase()}`} className="grid h-full w-10 shrink-0 place-items-center rounded-lg text-muted-foreground outline-ring focus-visible:outline-3"><Clock aria-hidden className="size-4.5" /></button></PopoverTrigger>
      </div>
      <PopoverContent align="end" collisionPadding={12} aria-label={rotulo} className="w-fit rounded-3xl bg-white p-2">
        <TimeWheel value={escolha} onChange={setEscolha} ariaLabel={rotulo} format="24h" minuteStep={5} surfaceColor="#fff" selectionColor="color-mix(in srgb, var(--ev) 18%, white)" inkColor="var(--foreground)" className="shadow-none! [&_[role=spinbutton]]:focus-visible:outline-ring!" />
        <Button type="button" className="mt-2 h-10 w-full rounded-full" onClick={() => { mudar(escolha); setTexto(escolha); setAberto(false); }}>Confirmar</Button>
      </PopoverContent>
    </Popover>
  );
}

/** Um dia só, no mesmo calendário do resto do painel. */
export function Dia({ valor, mudar, rotulo, hora, className }: { valor: string; mudar: (v: string) => void; rotulo: string; hora?: boolean; className?: string }) {
  const [aberto, setAberto] = useState(false);
  const [dia, h] = [valor.slice(0, 10), valor.slice(11, 16) || '08:00'];
  const junta = (d: string, t: string) => mudar(hora ? `${d}T${t}` : d);
  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <div className={cn('flex h-11 items-center rounded-lg border border-input bg-white', className)}>
        <PopoverTrigger asChild><button type="button" aria-label={dia ? `${rotulo}: ${dataLonga(dia)}${hora ? `, ${h}` : ''}` : rotulo} className="flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-lg px-3 text-left outline-ring focus-visible:outline-3"><CalendarDays aria-hidden className="size-5 shrink-0 text-muted-foreground" /><span className={cn('truncate', !dia && 'text-muted-foreground')}>{dia ? `${periodo(dia, dia, false)}${hora ? `, ${h}` : ''}` : 'Quando quiser'}</span></button></PopoverTrigger>
        {dia && hora && <button type="button" aria-label={`Limpar ${rotulo.toLowerCase()}`} onClick={() => mudar('')} className="mr-1 grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground outline-ring hover:bg-secondary focus-visible:outline-3"><X className="size-4" /></button>}
      </div>
      <PopoverContent align="start" collisionPadding={12} className="w-[21.5rem] max-w-[calc(100vw-1.5rem)] rounded-2xl p-3">
        <Calendar mode="single" locale={ptBR} defaultMonth={dataDe(dia || hoje())} selected={dia ? dataDe(dia) : undefined} onSelect={(d) => { if (d) { junta(isoDe(d), h); if (!hora) setAberto(false); } }} className="w-full p-0 [--cell-size:2.5rem]" />
        {hora && <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t pt-3">{['08:00', '18:00', '23:59'].map((t) => <button key={t} type="button" aria-pressed={!!dia && h === t} onClick={() => junta(dia || hoje(), t)} className="h-9 rounded-full px-3 text-[15px] tabular-nums outline-ring hover:bg-secondary focus-visible:outline-3 aria-pressed:bg-ev aria-pressed:text-ev-tinta">{t}</button>)}<Hora rotulo="Outro horário" valor={dia ? h : ''} mudar={(t) => t && junta(dia || hoje(), t)} className="h-9 w-28 rounded-full" /></div>}
      </PopoverContent>
    </Popover>
  );
}

/** Vagas: sem limite por padrão; ligando, dá para ajustar no toque ou digitar. */
export function Vagas({ valor, mudar, rotulo = 'Vagas no evento', max = 1000000, comUnidade }: { comUnidade?: boolean; valor: number | null; mudar: (v: number | null) => void; rotulo?: string; max?: number }) {
  const [digitando, setDigitando] = useState(false);
  const visor = useRef<HTMLButtonElement>(null);
  const editar = () => { if (valor === null) mudar(Math.min(max, 100)); setDigitando(true); };
  const passo = (valor ?? 0) >= 200 ? 50 : (valor ?? 0) >= 50 ? 10 : 5;
  const bt = 'grid size-9 shrink-0 place-items-center rounded-full bg-secondary outline-ring transition-transform active:scale-90 focus-visible:outline-3 disabled:opacity-40';
  return (
    <div role="group" aria-label={rotulo} className="flex h-11 items-center gap-1 rounded-lg border border-input bg-white px-1">
      {valor === null ? <button type="button" ref={visor} onClick={editar} className="flex h-full flex-1 items-center gap-2.5 rounded-lg px-2 text-left outline-ring focus-visible:outline-3"><SemLimite aria-hidden className="size-5 text-muted-foreground" />{comUnidade ? 'Vagas sem limite' : 'Sem limite'}</button> : <>
        <button type="button" aria-label="Menos vagas" className={bt} disabled={valor <= 1} onClick={() => mudar(Math.max(1, valor - passo))}><Minus className="size-4" /></button>
        {digitando ?
          <input autoFocus onFocus={(e) => e.currentTarget.select()} onBlur={() => { if (!valor) mudar(null); setDigitando(false); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); requestAnimationFrame(() => visor.current?.focus()); } }} aria-label="Quantidade de vagas" inputMode="numeric" value={valor || ''} onChange={(x) => mudar(Math.min(max, Number(x.target.value.replace(/\D/g, '')) || 0))} className="h-9 w-0 min-w-0 flex-1 rounded-lg bg-transparent text-center font-titulo text-lg font-semibold tabular-nums outline-2 outline-ring" />
          : <button type="button" ref={visor} onClick={editar} aria-label={`Editar quantidade de vagas, ${valor}`} className="grid h-9 min-w-0 flex-1 place-items-center rounded-lg font-titulo font-semibold outline-ring hover:bg-secondary focus-visible:outline-3">
            <span aria-live="polite" aria-atomic="true"><Counter value={valor} locale="pt-BR" format={{ useGrouping: false }} fontSize={valor >= 10000 ? 15 : 18} intro={false} duration={0.32} />{comUnidade && <span className="ml-1.5 font-sans text-[15px] font-normal text-muted-foreground">{valor === 1 ? 'vaga' : 'vagas'}</span>}</span>
          </button>}
        <button type="button" aria-label="Mais vagas" disabled={valor >= max} className={bt} onClick={() => mudar(Math.min(max, valor + passo))}><Plus className="size-4" /></button>
        <button type="button" aria-label="Sem limite" title="Sem limite" className={cn(bt, 'bg-transparent text-muted-foreground')} onClick={() => mudar(null)}><SemLimite className="size-5" /></button></>}
    </div>
  );
}

/** Sobe quando algo mudou, mostra o andamento e se despede com um certo. Fica por cima da tela, sempre à mão. */
export function BarraSalvar({ sujo, indo, erro, desfazer }: { sujo: boolean; indo: boolean; erro: string; desfazer?: () => void }) {
  const [feito, setFeito] = useState(false);
  const antes = useRef(false);
  const parado = useReducedMotion();
  useEffect(() => {
    if (antes.current && !indo && !erro && !sujo) { setFeito(true); const t = setTimeout(() => setFeito(false), 1400); antes.current = false; return () => clearTimeout(t); }
    antes.current = indo;
  }, [indo, erro, sujo]);
  const estado = indo ? 'indo' : feito && !sujo ? 'feito' : 'salvar';
  return (
    <AnimatePresence>
      {(sujo || indo || feito || erro) && <motion.div key="barra" initial={parado ? { opacity: 0 } : { y: 96, scale: 0.86, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={parado ? { opacity: 0 } : { y: 96, scale: 0.9, opacity: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 30 }}
        className="pointer-events-none fixed inset-x-3 bottom-6 z-40 flex justify-center max-lg:bottom-[calc(6.25rem+env(safe-area-inset-bottom))]">
        <div className="vidro pointer-events-auto flex max-w-full items-center gap-2 rounded-[2rem] p-2">
          {erro ? <p role="alert" className="py-1 pr-2 pl-4 font-medium text-destructive">{erro}</p> : estado === 'salvar' && desfazer && <Button type="button" variant="ghost" className="h-12 rounded-full px-5 text-base hover:bg-white/60" onClick={desfazer}>Desfazer</Button>}
          <motion.button layout={!parado} type="submit" disabled={estado !== 'salvar'} transition={{ type: 'spring', stiffness: 500, damping: 34 }} className={cn('flex h-12 items-center justify-center gap-2 overflow-hidden rounded-full px-8 text-base font-semibold outline-offset-2 outline-ring focus-visible:outline-3', estado === 'feito' ? 'bg-[#17653f] text-white' : 'bg-ev text-ev-tinta')}>
            <AnimatePresence mode="popLayout" initial={false}><motion.span key={estado} layout={!parado} role={estado === 'feito' ? 'status' : undefined} initial={parado ? false : { y: 22, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={parado ? undefined : { y: -22, opacity: 0 }} transition={{ duration: 0.2 }} className="flex items-center gap-2">{estado === 'indo' ? <><LoaderCircle aria-hidden className="size-5 animate-spin" />Salvando</> : estado === 'feito' ? <><Check aria-hidden className="size-5" />Salvo</> : 'Salvar'}</motion.span></AnimatePresence>
          </motion.button>
        </div>
      </motion.div>}
    </AnimatePresence>
  );
}

/** Anel de progresso, sempre sobre o painel na cor do evento. */
export const Anel = ({ valor, de, pct, className }: { valor: number; de: number; pct?: boolean; className?: string }) => (
  <AnimatedCircularProgressBar max={Math.max(1, de)} value={valor} gaugePrimaryColor="var(--ev-tinta)" gaugeSecondaryColor="color-mix(in srgb, var(--ev-tinta) 24%, transparent)" className={cn('shrink-0 font-titulo tracking-tight tabular-nums', className)}>
    {pct ? `${Math.round((valor / Math.max(1, de)) * 100)}%` : `${valor}/${de}`}
  </AnimatedCircularProgressBar>
);

export async function copiar(texto: string, aviso = 'Link copiado') {
  const foi = await copiarTexto(texto);
  if (foi) toast.success(aviso); else toast.error(`Não deu para copiar. Selecione e copie: ${texto}`);
  return foi;
}
export function BotaoCopiar({ texto, children, className, ...p }: { texto: string; children?: ReactNode; className?: string } & Pick<React.ComponentProps<typeof Button>, 'variant' | 'size'>) {
  const [ok, setOk] = useState(false);
  return (
    <Button type="button" variant="outline" aria-label={children ? undefined : 'Copiar'} className={className} {...p}
      onClick={async () => { if (!(await copiar(texto, 'Copiado'))) return; setOk(true); setTimeout(() => setOk(false), 1600); }}>
      {ok ? <Check /> : <Copy />}{children}
    </Button>
  );
}

/** Pergunta antes do que não tem volta. O erro aparece nela mesma. */
export function Confirmar({ aberto, fechar, titulo, children, acao, perigo, fazer }: { aberto: boolean; fechar: () => void; titulo: string; children: ReactNode; acao: string; perigo?: boolean; fazer: () => Promise<unknown> }) {
  const [indo, setIndo] = useState(false);
  const [erro, setErro] = useState('');
  return (
    <AlertDialog open={aberto} onOpenChange={(v) => { if (!v) { setErro(''); fechar(); } }}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{titulo}</AlertDialogTitle><AlertDialogDescription asChild><div className="text-base text-muted-foreground">{children}</div></AlertDialogDescription></AlertDialogHeader>
        <p role="alert" className="text-sm font-medium text-destructive empty:hidden">{erro}</p>
        <AlertDialogFooter>
          <AlertDialogCancel>Voltar</AlertDialogCancel>
          <Button variant={perigo ? 'destructive' : 'default'} disabled={indo} onClick={async () => {
            setIndo(true); setErro('');
            try { await fazer(); fechar(); } catch (x) { setErro(mensagem(x)); } finally { setIndo(false); }
          }}>{acao}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export const Abrindo = () => <div className="abrindo grid gap-4" role="status"><span className="sr-only">Abrindo…</span><Skeleton className="h-72 rounded-[28px] bg-white/70" /><Skeleton className="h-14 rounded-2xl bg-white/70" /></div>;
export const Falhou = ({ erro, denovo }: { erro: ErroApi; denovo: () => void }) => (
  <div className="placa p-8"><p className="mb-4">{erro.message}</p><Button variant="outline" onClick={denovo}>Tentar de novo</Button></div>
);

export function faseTexto(e: Evento) {
  const h = hoje();
  if (e.fase === 'rascunho') return e.publicacaoPedidaEm ? 'Esperando aprovação' : 'Rascunho';
  if (e.fase === 'aovivo') return dias(e.inicio, e.fim) ? `Acontecendo, dia ${dias(e.inicio, h) + 1} de ${dias(e.inicio, e.fim) + 1}` : 'Acontecendo hoje';
  if (e.fase === 'depois') return 'Encerrado';
  const n = dias(h, e.inicio);
  return n === 1 ? 'Começa amanhã' : `Faltam ${n} dias`;
}

/** Troca entre duas ou três telas de uma prévia. */
export function Lados({ rotulo, valor, mudar, opcoes }: { rotulo: string; valor: string; mudar: (v: string) => void; opcoes: [string, string][] }) {
  return <ToggleGroup type="single" value={valor} onValueChange={(v) => v && mudar(v)} aria-label={rotulo} spacing={1} className="rounded-full bg-secondary p-1">
    {opcoes.map(([v, t]) => <ToggleGroupItem key={v} value={v} className="h-10 rounded-full px-5 text-base font-medium data-[state=on]:bg-foreground data-[state=on]:text-background">{t}</ToggleGroupItem>)}
  </ToggleGroup>;
}
