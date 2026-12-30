/* O mês com os eventos em faixas: o nome se repete quando a semana vira e a ponta diz em que dia acaba. */
import FullCalendar from '@fullcalendar/react';
import type { EventContentArg } from '@fullcalendar/core';
import ptBr from '@fullcalendar/core/locales/pt-br';
import dayGridPlugin from '@fullcalendar/daygrid';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { corVars, doEvento, programacao, useDados, type Atividade, type Evento } from '@/lib/api';
import { dataLonga, diaDe, hoje, mesCurto, periodo, somaDias } from '@/lib/datas';
import { Marca, urlDaLogo } from '@/lib/marca';
import { irPara } from '@/lib/rota';
import { cn } from '@/lib/utils';
import './calendario.css';

const guardadas = new Map<string, Promise<Atividade[]>>();
const atividadesDe = (e: Evento) => { let r = guardadas.get(e.slug); if (!r) { r = programacao(doEvento(e.slug)).catch(() => { guardadas.delete(e.slug); return []; }); guardadas.set(e.slug, r); } return r; };

/* O que acontece naquele dia, sem sair do calendário. */
function Previa({ e, dia, href }: { e: Evento; dia: string; href: string }) {
  const { dados } = useDados(() => atividadesDe(e), [e.slug]);
  const as = (dados || []).filter((a) => a.date === dia && a.type !== 'Intervalo').sort((a, b) => a.time.localeCompare(b.time));
  return (
    <a href={href} style={corVars(e.cor)} className="block overflow-hidden rounded-[18px] outline-ring focus-visible:outline-3">
      <span className="flex items-center gap-3.5 bg-ev p-4 text-ev-tinta"><Marca nome={e.nome} cor={e.cor} logo={urlDaLogo(e.logo, e.slug)} className="size-14" /><span className="min-w-0"><b className="line-clamp-2 font-titulo text-lg leading-tight font-semibold">{e.nome}</b><span className="text-[15px]">{periodo(e.inicio, e.fim, false)}</span></span></span>
      <span className="block px-4 py-3"><b className="mb-1 block font-semibold first-letter:uppercase">{dataLonga(dia)}</b>{!dados ? <span className="abrindo text-muted-foreground">Abrindo…</span> : !as.length ? <span className="text-muted-foreground">Nada marcado neste dia</span>
        : <>{as.slice(0, 4).map((a) => <span key={a.id} className="flex gap-3 py-1"><b className="w-12 shrink-0 font-semibold text-(--ev-forte) tabular-nums">{a.time}</b><span className="min-w-0 flex-1 truncate">{a.title}</span></span>)}{as.length > 4 && <span className="block pt-1 text-[15px] text-muted-foreground">e mais {as.length - 4}</span>}</>}</span>
    </a>
  );
}

function Faixa({ arg, href }: { arg: EventContentArg; href: (e: Evento) => string }) {
  const e = arg.event.extendedProps.e as Evento;
  const [dia, setDia] = useState(e.inicio);
  const varios = e.inicio !== e.fim, rascunho = e.fase === 'rascunho';
  // O dia debaixo do ponteiro, não só o começo da faixa.
  const achar = (x: number, y: number) => { const d = document.elementsFromPoint(x, y).map((n) => n.closest<HTMLElement>('[data-date]')?.dataset.date).find(Boolean); if (d && d !== dia) setDia(d); };
  return (
    <HoverCard openDelay={120} closeDelay={90}>
      <HoverCardTrigger asChild>
        <span style={corVars(e.cor)} onPointerMove={(x) => achar(x.clientX, x.clientY)} className={cn('flex h-9 items-center gap-2 overflow-hidden px-2.5 text-[15px] font-semibold transition-[filter] hover:brightness-110 max-sm:h-7 max-sm:px-1.5 max-sm:text-xs', arg.isStart && 'ml-1 rounded-l-xl', arg.isEnd && 'mr-1 rounded-r-xl', rascunho ? 'bg-[color-mix(in_oklab,var(--ev)_16%,white)] text-(--ev-forte)' : 'bg-ev text-ev-tinta', e.fase === 'depois' && 'opacity-60')}>
          <span className="min-w-0 flex-1 truncate">{e.nome}</span>
          {varios && arg.isEnd && <span className="shrink-0 text-sm font-medium max-sm:hidden">até {diaDe(e.fim)}{arg.isStart ? '' : ` ${mesCurto(e.fim)}`}</span>}
        </span>
      </HoverCardTrigger>
      <HoverCardContent side="top" className="w-84 p-1.5"><Previa e={e} dia={dia} href={href(e)} /></HoverCardContent>
    </HoverCard>
  );
}

export default function Calendario({ eventos, href }: { eventos: Evento[]; href: (e: Evento) => string }) {
  const ref = useRef<FullCalendar>(null);
  const [mes, setMes] = useState('');
  const prox = eventos.find((e) => e.fase !== 'depois') || eventos[0];
  const itens = useMemo(() => eventos.map((e) => ({ id: e.slug, title: e.nome, start: e.inicio, end: somaDias(e.fim, 1), allDay: true, url: href(e), extendedProps: { e } })), [eventos, href]);
  return (
    <>
      <header className="flex items-center gap-1 px-2 pb-2"><h2 aria-live="polite" className="mr-auto text-2xl first-letter:uppercase">{mes}</h2>
        <Button variant="ghost" className="rounded-full px-4 text-base" onClick={() => ref.current?.getApi().today()}>Hoje</Button>
        <Button variant="ghost" size="icon" aria-label="Mês anterior" className="rounded-full" onClick={() => ref.current?.getApi().prev()}><ChevronLeft /></Button>
        <Button variant="ghost" size="icon" aria-label="Próximo mês" className="rounded-full" onClick={() => ref.current?.getApi().next()}><ChevronRight /></Button></header>
      <div className="mes"><FullCalendar ref={ref} plugins={[dayGridPlugin]} initialView="dayGridMonth" locale={ptBr} headerToolbar={false} height="auto" fixedWeekCount={false} dayMaxEvents={3} moreLinkContent={(x) => `+${x.num}`} eventOrder="start,-duration,title"
        initialDate={prox.fase === 'aovivo' ? hoje() : prox.inicio} events={itens} datesSet={(x) => setMes(x.view.title)} eventContent={(a) => <Faixa arg={a} href={href} />}
        eventClick={(x) => { if (x.jsEvent.metaKey || x.jsEvent.ctrlKey) return; x.jsEvent.preventDefault(); irPara(x.event.url); }} /></div>
    </>
  );
}
