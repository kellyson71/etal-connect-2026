/* Grade da programação: os dias do evento lado a lado. Tocar ou arrastar num horário cria ali mesmo; arrastar um bloco
   muda o dia e a hora; puxar a borda muda a duração. */
import FullCalendar from '@fullcalendar/react';
import ptBr from '@fullcalendar/core/locales/pt-br';
import interactionPlugin from '@fullcalendar/interaction';
import timeGridPlugin from '@fullcalendar/timegrid';
import { ArrowRight, Check, MapPin, Plus, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { mensagem, type Atividade, costumaPedirInscricao } from '@/lib/api';
import { diaDe, dias, hoje, semana, somaDias } from '@/lib/datas';
import { useAlturaRestante } from '@/lib/altura';
import { cn } from '@/lib/utils';
import { useEvento } from './App';
import { BlocoDaGrade } from './BlocoDaGrade';
import { NomeDaAtividade } from './NomeDaAtividade';
import { Hora } from './pecas';
import { tom, TipoAtividade } from './TipoAtividade';
import { choca, min } from './Programacao';
import './grade.css';

export type Rascunho = { titulo: string; tipo: string; data: string; inicio: string; fim: string; sala: string; /** Atividade que serve de base para a cópia. */ modelo?: Atividade };
const hora = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const doDia = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
const daHora = (d: Date) => hora(d.getHours() * 60 + d.getMinutes());
const corpo = (a: Atividade) => ({ data: a.date, inicio: a.time, fim: a.end });
/** As salas já usadas e, quando são numeradas, a próxima da sequência. */
export function salasDe(as: Atividade[]) {
  const usadas = [...new Set(as.map((a) => a.room?.trim() || '').filter(Boolean))];
  const maior = new Map<string, number>();
  for (const s of usadas) { const m = s.match(/^(.*?)(\d{1,3})$/); if (m) maior.set(m[1], Math.max(maior.get(m[1]) || 0, +m[2])); }
  return [...usadas, ...[...maior].map(([nome, n]) => `${nome}${n + 1}`)];
}

function Rapida({ todas, r, mudar, salas, criar, detalhes, fechar }: { todas: Atividade[]; r: Rascunho; mudar: (d: Partial<Rascunho>) => void; salas: string[]; criar: () => Promise<void>; detalhes: () => void; fechar: () => void }) {
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const enviar = async (x: FormEvent) => {
    x.preventDefault(); x.stopPropagation(); if (indo) return;
    if (r.titulo.trim().length < 2) return setErro('Dê um nome.');
    if (!r.inicio || !r.fim || r.fim <= r.inicio) return setErro('O fim precisa ser depois do começo.');
    setIndo(true); setErro('');
    try { await criar(); } catch (y) { setErro(mensagem(y)); setIndo(false); }
  };
  const b = r.sala.trim().toLowerCase();
  const sugeridas = salas.filter((s) => s.toLowerCase() !== b && (!b || s.toLowerCase().includes(b) || salas.some((y) => y.toLowerCase() === b)));
  const [verSalas, setVerSalas] = useState(false);
  const escolherSala = (sala: string) => { mudar({ sala }); setVerSalas(false); };
  const poucas = sugeridas.length > 4 ? sugeridas.slice(0, 3) : sugeridas;
  return (
    <form onSubmit={enviar} noValidate className="grid grid-cols-[minmax(0,1fr)] gap-3.5">
      <div className="flex items-center gap-1"><NomeDaAtividade valor={r.titulo} mudar={(titulo) => mudar({ titulo })} /><button type="button" aria-label="Fechar" onClick={fechar} className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground outline-ring hover:bg-secondary focus-visible:outline-3"><X className="size-4.5" /></button></div>
      <TipoAtividade todas={todas} valor={r.tipo} mudar={(tipo) => mudar({ tipo })} />
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2"><Hora rotulo="Começa" valor={r.inicio} mudar={(inicio) => mudar({ inicio })} /><ArrowRight aria-hidden className="size-4 text-muted-foreground" /><Hora rotulo="Termina" valor={r.fim} mudar={(fim) => mudar({ fim })} /></div>
      <div><label className="flex h-11 items-center gap-2.5 rounded-lg border border-input px-3 focus-within:outline-3 focus-within:outline-ring"><MapPin aria-hidden className="size-4.5 shrink-0 text-muted-foreground" /><input aria-label="Sala" placeholder="Sala 1, Auditório…" value={r.sala} maxLength={120} onChange={(x) => mudar({ sala: x.target.value })} className="h-full min-w-0 flex-1 bg-transparent text-base outline-none" /></label>
        {sugeridas.length > 0 && <div className="mt-2 flex gap-1.5">{poucas.map((s) => <button key={s} type="button" title={s} onClick={() => mudar({ sala: s })} className="h-8 min-w-0 truncate rounded-full bg-secondary/70 px-3 text-sm outline-ring hover:bg-secondary focus-visible:outline-3">{s}</button>)}
          {sugeridas.length > poucas.length && <Popover open={verSalas} onOpenChange={setVerSalas}><PopoverTrigger asChild><button type="button" aria-label={`Ver todos os ${salas.length} locais`} className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary/70 outline-ring hover:bg-secondary focus-visible:outline-3 aria-expanded:bg-ev aria-expanded:text-ev-tinta"><Plus aria-hidden className="size-4" /></button></PopoverTrigger>
            <PopoverContent align="end" collisionPadding={12} aria-label="Todos os locais" className="grid max-h-[min(19rem,50dvh)] w-64 gap-0.5 overflow-y-auto rounded-2xl p-1.5 shadow-xl [scrollbar-width:thin]">{salas.map((s) => <button key={s} type="button" onClick={() => escolherSala(s)} className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-left outline-ring hover:bg-secondary focus-visible:outline-3"><MapPin aria-hidden className="size-4 shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1 wrap-anywhere">{s}</span>{s.toLowerCase() === b && <Check aria-label="Selecionado" className="size-4 shrink-0" />}</button>)}</PopoverContent></Popover>}</div>}</div>
      <p role="alert" className="font-medium text-destructive empty:hidden">{erro}</p>
      <div className="flex gap-2"><Button disabled={indo} className="h-11 flex-1 rounded-full text-base">{indo ? 'Criando…' : 'Criar'}</Button><Button type="button" variant="ghost" className="h-11 rounded-full px-4" onClick={detalhes}>Mais detalhes</Button></div>
    </form>
  );
}

const larg = () => (innerWidth < 640 ? 1 : innerWidth < 1100 ? 3 : 5);
export function Grade({ pedeInscricao, previa, selecionada, editando, as, ds, dia, abrir, detalhar, salvo, nova }: { pedeInscricao?: boolean; previa: Rascunho | null; selecionada?: string; editando: boolean; as: Atividade[]; ds: string[]; dia: string; abrir: (a: Atividade) => void; detalhar: (r: Rascunho) => void; salvo: () => Promise<void>; nova: number }) {
  const { evento: e, ev } = useEvento();
  const cal = useRef<FullCalendar>(null);
  const [cabem, setCabem] = useState(larg);
  const [r, setR] = useState<Rascunho | null>(null);
  const [movidas, setMovidas] = useState<Record<string, Partial<Atividade>>>({});
  const ultimo = useRef({ tipo: 'Palestra', sala: '' });
  useEffect(() => { const f = () => setCabem(larg()); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  const total = dias(ds[0], ds.at(-1)!) + 1;
  const n = Math.min(editando ? 2 : cabem, total);
  const comeco = total <= n ? ds[0] : dias(dia, ds.at(-1)!) + 1 < n ? somaDias(ds.at(-1)!, 1 - n) : dia;
  useEffect(() => { queueMicrotask(() => cal.current?.getApi().changeView('dias', comeco)); }, [comeco, n]);
  useEffect(() => { queueMicrotask(() => cal.current?.getApi().updateSize()); if (editando) setR(null); }, [editando]);
  const todas = useMemo(() => as.map((a) => ({ ...a, ...movidas[a.id] })), [as, movidas]);
  const ativo = editando ? previa : r;
  const marca = ativo?.inicio && ativo.fim > ativo.inicio ? ativo : null;
  const cedo = Math.min(8, marca ? Math.floor(min(marca.inicio) / 60) : 8, ...todas.map((a) => Math.floor(min(a.time) / 60)), e.horaInicio ? +e.horaInicio.slice(0, 2) : 8);
  const tarde = Math.min(24, Math.max(20, marca ? Math.ceil(min(marca.fim) / 60) : 20, ...todas.map((a) => Math.ceil(min(a.end) / 60) + 1)));
  const primeira = [...todas].sort((a, b) => a.time.localeCompare(b.time))[0]?.time || e.horaInicio || '08:00';
  const rascunho = (data: string, inicio: string, fim?: string) => !editando && setR((x) => ({ titulo: x?.titulo || '', ...ultimo.current, ...(x ? { tipo: x.tipo, sala: x.sala } : {}), data, inicio, fim: fim || hora(Math.min(24 * 60 - 1, min(inicio) + 60)) }));
  const duplicar = (a: Atividade) => {
    // A cópia começa quando a original termina; se não couber no dia, fica no mesmo horário.
    const fim = min(a.end) + min(a.end) - min(a.time);
    const cabe = fim < 24 * 60;
    detalhar({ titulo: a.title, tipo: a.type, data: a.date, inicio: cabe ? a.end : a.time, fim: cabe ? hora(fim) : a.end, sala: a.room || '', modelo: a });
  };
  const outra = (a: Atividade) => setR({ titulo: '', tipo: ultimo.current.tipo, sala: '', data: a.date, inicio: a.time, fim: a.end });
  // "Nova atividade": já abre no primeiro horário livre do dia.
  useEffect(() => { if (!nova) return; const d = todas.filter((a) => a.date === dia).sort((a, b) => a.end.localeCompare(b.end)).at(-1); const t = setTimeout(() => rascunho(dia, d && d.end < '22:00' ? d.end : primeira), 60); return () => clearTimeout(t); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [nova]);
  const mover = async (a: Atividade, ini: Date, fim: Date, voltar: () => void) => {
    const novo = { date: doDia(ini), time: daHora(ini), end: daHora(fim) };
    if (novo.end <= novo.time) { voltar(); return; }
    setMovidas((m) => ({ ...m, [a.id]: novo }));
    const gravar = async (x: Atividade) => { await ev.patch(`/org/atividades/${a.id}`, corpo(x)); await salvo(); };
    try { await gravar({ ...a, ...novo }); toast.success(`${novo.time} a ${novo.end}`, { action: { label: 'Desfazer', onClick: () => gravar(a).catch((x) => toast.error(mensagem(x))) } }); }
    catch (x) { voltar(); toast.error(mensagem(x)); } finally { setMovidas(({ [a.id]: _, ...m }) => m); }
  };
  useEffect(() => {
    if (!editando || !previa?.inicio) return;
    const horaAlvo = hora(Math.max(0, min(previa.inicio) - 90));
    const frame = requestAnimationFrame(() => cal.current?.getApi().scrollToTime(horaAlvo));
    return () => cancelAnimationFrame(frame);
  }, [editando, previa?.inicio, previa?.data, selecionada]);
  const eventos = todas.filter(a => !marca || a.id !== selecionada).map(a => ({
    id: a.id, title: a.title, start: `${a.date}T${a.time}`, end: `${a.date}T${a.end}`, backgroundColor: tom(a.type),
    extendedProps: { a, choque: todas.some(b => choca(a, b)) },
  }));
  const destaque = marca ? [{
    id: 'rascunho', title: marca.titulo || 'Nova atividade', start: `${marca.data}T${marca.inicio}`, end: `${marca.data}T${marca.fim}`,
    backgroundColor: tom(marca.tipo), classNames: ['rascunho'], editable: !editando, interactive: false,
  }] : [];
  const caixa = useRef<HTMLDivElement>(null);
  const altura = useAlturaRestante(caixa, 384);
  const ancora = useRef({ getBoundingClientRect: () => { if (innerWidth < 640) return new DOMRect(innerWidth / 2, 76, 0, 0); const b = document.querySelector('.grade .rascunho')?.getBoundingClientRect(); return b ? new DOMRect(b.x, b.y, Math.min(b.width, innerWidth * 0.4), b.height) : new DOMRect(innerWidth / 2, innerHeight / 3, 0, 0); } });
  return (
    <div ref={caixa} style={{ height: altura }} className="grade placa overflow-hidden p-2 sm:p-4" data-editando={editando}>
      <FullCalendar ref={cal} plugins={[timeGridPlugin, interactionPlugin]} locale={ptBr} views={{ dias: { type: 'timeGrid', duration: { days: n } } }} initialView="dias" initialDate={comeco} key={n}
        headerToolbar={false} allDaySlot={false} nowIndicator height="100%" expandRows slotMinTime={`${String(cedo).padStart(2, '0')}:00`} slotMaxTime={`${tarde}:00`} slotDuration="00:30" snapDuration="00:15" scrollTime={hora(Math.max(0, min(primeira) - 30))} scrollTimeReset={false}
        slotLabelInterval="01:00" slotLabelContent={(x) => `${x.date.getHours()}h`} eventMinHeight={28} slotEventOverlap={false}
        selectable={!editando} selectMinDistance={6} selectLongPressDelay={260} eventLongPressDelay={260} unselectAuto selectMirror editable={!editando}
        selectAllow={(x) => doDia(x.start) === doDia(new Date(+x.end - 1))}
        dateClick={(x) => { const s = daHora(x.date); rascunho(doDia(x.date), hora(Math.floor(min(s) / 30) * 30)); }}
        select={(x) => { rascunho(doDia(x.start), daHora(x.start), daHora(x.end)); cal.current?.getApi().unselect(); }}
        eventClick={(x) => { if ((x.jsEvent.target as Element).closest?.('[data-menu]')) return; if (x.event.extendedProps.a) abrir(x.event.extendedProps.a); }}
        eventDrop={(x) => { const s = x.event.start!, f = x.event.end || new Date(+s + 36e5); if (x.event.extendedProps.a) mover(x.event.extendedProps.a, s, f, x.revert); else rascunho(doDia(s), daHora(s), daHora(f)); }}
        eventResize={(x) => { const s = x.event.start!, f = x.event.end!; if (x.event.extendedProps.a) mover(x.event.extendedProps.a, s, f, x.revert); else rascunho(doDia(s), daHora(s), daHora(f)); }}
        dayHeaderContent={(x) => { const i = doDia(x.date); return <span className={cn('flex flex-col items-center py-1.5', (i < e.inicio || i > e.fim) && 'text-[#8a4b00]')}><span className="text-sm font-normal text-muted-foreground">{semana(i)}</span><b className={cn('grid size-10 place-items-center rounded-full font-titulo text-2xl font-semibold', i === hoje() && 'bg-foreground text-background')}>{diaDe(i)}</b></span>; }}
        eventContent={(x) => <BlocoDaGrade a={x.event.extendedProps.a} choque={!!x.event.extendedProps.choque} titulo={x.event.title} horario={x.timeText.replace(' - ', ' às ')} minutos={(+(x.event.end || 0) - +x.event.start!) / 6e4} {...(!editando && { duplicar, outra })} />}
        events={[...eventos, ...destaque]} />
      <Popover open={!!r} onOpenChange={(v) => { if (!v) setR(null); }}><PopoverAnchor virtualRef={ancora} />
        <PopoverContent onCloseAutoFocus={x => {
          if (editando) x.preventDefault();
          else document.querySelector<HTMLButtonElement>('#nova-atividade')?.focus({ preventScroll: true });
        }} side={cabem === 1 ? 'bottom' : 'right'} align={cabem === 1 ? 'center' : 'start'} sticky="always" sideOffset={10} collisionPadding={12} onInteractOutside={(x) => { if ((x.target as Element | null)?.closest?.('.grade')) x.preventDefault(); }} aria-label="Nova atividade" className="max-h-[calc(100dvh-1.5rem)] overflow-y-auto w-[23rem] max-w-[calc(100vw-1.5rem)] rounded-3xl p-4 shadow-2xl">
          {r && <Rapida todas={as} r={r} mudar={(d) => setR((x) => x && { ...x, ...d })} salas={salasDe(todas)} fechar={() => setR(null)} detalhes={() => { detalhar(r); setR(null); }}
            criar={async () => { const n = await ev.post<{ id: string }>('/org/atividades', { titulo: r.titulo.trim(), tipo: r.tipo, palestrante: '', data: r.data, inicio: r.inicio, fim: r.fim, sala: r.sala.trim(), descricao: '', vagas: null }); if (pedeInscricao && costumaPedirInscricao(r.tipo)) await ev.put(`/org/atividades/${n.id}/inscricao`, { aberta: true }); ultimo.current = { tipo: r.tipo, sala: r.sala.trim() }; await salvo(); setR(null); }} />}
        </PopoverContent></Popover>
    </div>
  );
}
