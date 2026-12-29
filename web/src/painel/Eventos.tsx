/* Meus eventos (o próximo em destaque, o calendário e o que falta) e a criação, com o crachá mudando ao vivo ao lado. */
import { ArrowRight, Check, Clapperboard, CopyPlus, GraduationCap, Link2, MapPin, Mic, MoreHorizontal, Plus, Shuffle, Store, Trophy, Video, Wrench, type LucideIcon } from 'lucide-react';
import { ptBR } from 'react-day-picker/locale';
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { toast } from 'sonner';
import Counter from '@/components/bits/Counter';
import { FundoVivo } from '@/components/FundoVivo';
import { CrachaVivo } from '@/components/CrachaVivo';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { api, corVars, doEvento, mensagem, programacao, useDados, type Evento, type Plataforma } from '@/lib/api';
import { conta, corValida, diaDe, dias, hoje, mesCurto, periodo, somaDias, tinta } from '@/lib/datas';
import { cn } from '@/lib/utils';
import { useCorDaPagina } from './App';
import { Abrindo, Campo, Falhou, Periodo, copiar, entrada } from './pecas';
import { Curva, type PorDia } from './Resumo';

const ir = (e: Evento) => `#/${e.slug}/${e.fase === 'aovivo' ? 'dia' : 'resumo'}`;
function Mais({ e, duplicar, className }: { e: Evento; duplicar: () => void; className?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Ações de ${e.nome}`} className={cn('absolute rounded-full', className)}><MoreHorizontal /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => copiar(e.url)}><Link2 />Copiar link</DropdownMenuItem>{e.papel !== 'monitor' && <DropdownMenuItem onSelect={duplicar}><CopyPlus />Usar como modelo</DropdownMenuItem>}</DropdownMenuContent>
    </DropdownMenu>
  );
}

/* O próximo evento: quanto falta, quem já vem e o que acontece primeiro. */
function Destaque({ e, duplicar }: { e: Evento; duplicar: () => void }) {
  const { dados } = useDados(async () => {
    if (e.papel === 'monitor') return { as: [], r: [] };
    const ev = doEvento(e.slug);
    const [as, r] = await Promise.all([programacao(ev), ev.get<PorDia[]>('/org/inscritos/por-dia')]);
    return { as, r };
  }, [e.slug, e.papel]);
  const n = dias(hoje(), e.inicio);
  const vivo = e.fase === 'aovivo';
  const agora = [hoje(), new Date().toTimeString().slice(0, 5)].join(' ');
  const vem = (dados?.as || []).filter((a) => a.type !== 'Intervalo' && `${a.date} ${a.end || a.time}` >= agora).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)).slice(0, 4);
  return (
    <div style={corVars(e.cor)} className="grid content-start gap-5">
      <section className="foco relative isolate grid gap-x-12 gap-y-8 p-7 sm:p-10 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] xl:items-end">
        <FundoVivo cor={e.cor} />
        <div className="min-w-0">
          <p className="font-titulo leading-none font-semibold"><span className="text-[clamp(4.5rem,9vw,7.5rem)] leading-[0.82] tracking-[-0.06em] tabular-nums">{vivo ? <Counter value={e.numeros.credenciados} /> : n > 0 ? <Counter value={n} /> : 'Hoje'}</span>{(vivo || n > 0) && <span className="ml-3 text-2xl">{vivo ? 'chegaram' : n === 1 ? 'dia' : 'dias'}</span>}</p>
          <h2 className="mt-7 max-w-[16ch] text-[clamp(1.9rem,3.6vw,3rem)] leading-[1.03] tracking-[-0.03em] [overflow-wrap:anywhere]">{e.nome}</h2>
          <p className="mt-3 text-lg">{periodo(e.inicio, e.fim)}{e.local && `, ${e.local}`}</p>
          <div className="mt-7 flex flex-wrap gap-3"><Button asChild size="lg" className="botao-foco"><a href={ir(e)}>{vivo ? 'Receber pessoas' : 'Abrir'}<ArrowRight /></a></Button>{e.situacao === 'publicado' && <Button size="lg" variant="ghost" className="vidro-cor h-13 rounded-full px-6 text-base text-inherit hover:bg-white/30 hover:text-inherit" onClick={() => copiar(e.url)}><Link2 />Copiar link</Button>}</div>
        </div>
        {e.papel !== 'monitor' && <div className="min-w-0"><p className="mb-3 text-xl"><b className="font-titulo text-4xl font-semibold tracking-tight tabular-nums">{e.numeros.inscritos}</b> {e.numeros.inscritos === 1 ? 'inscrito' : 'inscritos'}</p>{dados && e.numeros.inscritos > 0 && <Curva itens={dados.r} total={e.numeros.inscritos} />}</div>}
        <Mais e={e} duplicar={duplicar} className="top-5 right-5 text-inherit hover:bg-white/20 hover:text-inherit" />
      </section>
      {vem.length > 0 && <section className="placa p-3"><h2 className="px-4 pt-3 pb-2 text-xl">Primeiras atividades</h2><ul>{vem.map((a) => (
        <li key={a.id}><a href={`#/${e.slug}/programacao?abrir=${a.id}`} className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-4 rounded-2xl px-4 py-3 outline-ring transition-colors hover:bg-secondary/60 focus-visible:outline-3">
          <span className="font-titulo leading-tight font-semibold text-(--ev-forte)"><span className="block text-lg tabular-nums">{a.time}</span><span className="text-[15px]">{diaDe(a.date)} {mesCurto(a.date)}</span></span>
          <span className="min-w-0"><b className="block truncate text-lg font-semibold">{a.title}</b><span className="block truncate text-muted-foreground">{a.room || 'Sem local'}</span></span>
          {a.seats ? <span className="text-right text-[15px] tabular-nums"><b className="text-lg">{a.taken}</b>/{a.seats}</span> : <span />}
        </a></li>))}</ul></section>}
    </div>
  );
}

/* Cada evento é um crachá: a cor dele, o furo do cordão e os números que importam. */
function Cartao({ e, duplicar }: { e: Evento; duplicar: () => void }) {
  const n = dias(hoje(), e.inicio);
  return (
    <li style={corVars(e.cor)} className="group relative flex flex-col pt-7">
      <span aria-hidden className="absolute top-0 left-1/2 h-11 w-6 -translate-x-1/2 bg-(--ev-forte)" />
      <div className="relative flex flex-1 origin-top flex-col overflow-hidden rounded-[26px] bg-white shadow-[0_24px_44px_-30px_#141b2bb3] transition-transform duration-500 ease-out group-focus-within:outline-3 group-focus-within:outline-offset-3 group-focus-within:outline-ring group-hover:rotate-[1.4deg]">
        <div className="flex min-h-48 flex-1 flex-col bg-ev p-6 pt-4 text-ev-tinta"><i aria-hidden className="mx-auto mb-5 h-2.5 w-14 rounded-full bg-background" />
          <h3 className="line-clamp-3 text-[1.7rem] leading-[1.06] tracking-[-0.02em] [overflow-wrap:anywhere]"><a href={ir(e)} className="outline-none after:absolute after:inset-0">{e.nome}</a></h3><p className="mt-2">{periodo(e.inicio, e.fim)}</p></div>
        <dl className="grid grid-cols-3 px-6 py-5">{([[e.numeros.inscritos, 'inscritos'], [e.numeros.atividades, 'atividades'], e.fase === 'rascunho' ? [e.faltas.length, 'a resolver'] : [Math.max(0, n), 'dias']] as const).map(([v, t]) => <div key={t} className="flex flex-col-reverse"><dt className="text-[15px] text-muted-foreground">{t}</dt><dd className="font-titulo text-2xl font-semibold tabular-nums">{v}</dd></div>)}</dl>
        <Mais e={e} duplicar={duplicar} className="top-2.5 right-3 z-10 text-ev-tinta hover:bg-white/20 hover:text-ev-tinta" />
      </div>
    </li>
  );
}

function Passado({ e, duplicar }: { e: Evento; duplicar: () => void }) {
  return (
    <li style={corVars(e.cor)} className="group relative flex items-center gap-4 rounded-2xl p-3 pr-14 transition-colors focus-within:outline-3 focus-within:outline-ring hover:bg-secondary/60">
      <span aria-hidden className="grid size-14 shrink-0 place-content-center rounded-xl bg-ev text-center font-titulo leading-none font-semibold text-ev-tinta"><span className="text-xl">{diaDe(e.inicio)}</span><span className="mt-0.5 text-sm">{mesCurto(e.inicio)}</span></span>
      <span className="min-w-0"><h3 className="truncate text-lg"><a href={ir(e)} className="outline-none after:absolute after:inset-0">{e.nome}</a></h3><span className="text-[15px] text-muted-foreground">{e.numeros.credenciados > 0 ? conta(e.numeros.credenciados, 'pessoa veio', 'pessoas vieram') : periodo(e.inicio, e.fim)}</span></span>
      <Mais e={e} duplicar={duplicar} className="top-1/2 right-2 -translate-y-1/2" />
    </li>
  );
}

const dataDe = (s: string) => new Date(`${s}T12:00:00`);
function Agenda({ eventos }: { eventos: Evento[] }) {
  const isoDe = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
  const prox = eventos.find((e) => e.fase !== 'depois') || eventos[0];
  return (
    <section aria-label="Calendário dos eventos" className="placa p-4">
      <Calendar locale={ptBR} defaultMonth={dataDe(prox.fase === 'aovivo' ? hoje() : prox.inicio)} className="w-full bg-transparent p-0 [--cell-size:2.6rem]"
        modifiers={Object.fromEntries(eventos.map((e) => [e.slug, { from: dataDe(e.inicio), to: dataDe(e.fim) }]))}
        modifiersStyles={Object.fromEntries(eventos.map((e) => [e.slug, { background: corValida(e.cor), color: tinta(e.cor), borderRadius: 12, fontWeight: 700 }]))}
        onDayClick={(d) => { const i = isoDe(d); const e = eventos.find((x) => x.inicio <= i && i <= x.fim); if (e) location.hash = ir(e); }} />
    </section>
  );
}

function Duplicar({ e, fechar }: { e: Evento; fechar: () => void }) {
  const [nome, setNome] = useState(e.nome);
  const [ini, setIni] = useState(somaDias(hoje(), 30));
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const fim = somaDias(ini, dias(e.inicio, e.fim));
  return (
    <Dialog open onOpenChange={(v) => !v && fechar()}>
      <DialogContent>
        <DialogHeader><DialogTitle className="text-xl">Novo evento a partir deste</DialogTitle><DialogDescription className="text-base">Leva aparência, formulário e atividades, com as datas ajustadas.</DialogDescription></DialogHeader>
        <form id="duplicar" className="grid gap-4" onSubmit={async (x) => {
          x.preventDefault(); setIndo(true);
          try { const n = await api.post<Evento>(`/eventos/${e.slug}/duplicar`, { nome: nome.trim(), inicio: ini }); toast.success('Cópia criada como rascunho'); location.hash = `#/${n.slug}/resumo`; } catch (y) { setErro(mensagem(y)); setIndo(false); }
        }}>
          <Campo rotulo="Nome"><Input required minLength={3} maxLength={120} value={nome} onChange={(x) => setNome(x.target.value)} className={entrada} /></Campo>
          <Campo rotulo="Começa em" nota={`Vai ser ${periodo(ini, fim)}.`}><Input type="date" required value={ini} onChange={(x) => x.target.value && setIni(x.target.value)} className={entrada} /></Campo>
          <p role="alert" className="font-medium text-destructive empty:hidden">{erro}</p>
        </form>
        <DialogFooter><Button form="duplicar" disabled={indo}>Criar rascunho</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function MeusEventos({ p }: { p: Plataforma }) {
  const { dados, erro, recarregar } = useDados(() => api.get<Evento[]>('/eventos'), []);
  const [copia, setCopia] = useState<Evento | null>(null);
  useEffect(() => { document.title = 'Meus eventos'; }, []);
  if (erro) return <Falhou erro={erro} denovo={recarregar} />;
  if (!dados) return <Abrindo />;
  const peso = { aovivo: 0, antes: 1, rascunho: 1, depois: 2 };
  const ativos = dados.filter((e) => e.fase !== 'depois').sort((a, b) => peso[a.fase] - peso[b.fase] || a.inicio.localeCompare(b.inicio));
  const passados = dados.filter((e) => e.fase === 'depois').sort((a, b) => b.inicio.localeCompare(a.inicio));
  if (!dados.length) return <main className="grid items-center gap-8 pt-6 pb-16 lg:min-h-[78vh] lg:grid-cols-2"><div><h1 className="max-w-[12ch] text-[clamp(2.6rem,6vw,5rem)] leading-[0.98] tracking-[-0.04em]">Qual vai ser o primeiro?</h1>{p.podeCriar && <Button asChild size="lg" className="mt-8 h-14 rounded-full px-8 text-lg"><a href="#/novo"><Plus />Criar evento</a></Button>}</div><div className="foco relative isolate h-[540px] overflow-hidden rounded-[32px]!"><FundoVivo cor="#0b6b57" /><CrachaVivo arte={{ cor: '#0b6b57', evento: 'Seu evento', data: 'Em breve', pessoa: p.pessoa?.nome || 'Você', retrato: null }} size={0.66} strapLength={0.3} className="absolute! inset-0" /></div></main>;
  const [frente, ...outros] = ativos;
  const faltam = ativos.filter((e) => e.papel !== 'monitor').flatMap((e) => (e.publicacaoPedidaEm ? [] : e.faltas).map((f) => ({ e, texto: f.texto })));
  const ladoALado = outros.length + (p.podeCriar ? 1 : 0);
  return (
    <main className="pt-5 pb-20 sm:pt-8">
      <div className="mb-6 flex items-center justify-between gap-4"><h1 className="text-4xl tracking-[-0.03em]">Meus eventos</h1>{p.podeCriar && <Button asChild size="lg" className="h-12 rounded-full px-6 text-base"><a href="#/novo"><Plus />Criar evento</a></Button>}</div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        {frente ? <Destaque e={frente} duplicar={() => setCopia(frente)} /> : <a href="#/novo" className="foco grid min-h-72 place-content-center p-8 text-center font-titulo text-4xl font-semibold tracking-tight">Qual vai ser o próximo?</a>}
        <aside className="grid content-start gap-5">
          <Agenda eventos={[...ativos, ...passados]} />
          {faltam.length > 0 && <section className="placa p-3"><h2 className="px-3 pt-2 pb-2 text-xl">Falta resolver</h2><ul>{faltam.slice(0, 5).map(({ e, texto }) => (
            <li key={e.slug + texto}><a href={`#/${e.slug}/resumo`} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 outline-ring transition-colors hover:bg-secondary/60 focus-visible:outline-3"><i aria-hidden className="size-3 shrink-0 rounded-full" style={{ background: corValida(e.cor) }} /><span className="min-w-0"><b className="block font-semibold">{texto}</b><span className="block truncate text-[15px] text-muted-foreground">{e.nome}</span></span><ArrowRight aria-hidden className="ml-auto size-5 shrink-0 text-muted-foreground" /></a></li>))}</ul></section>}
        </aside>
      </div>
      {outros.length > 0 && <ul className={cn('mt-10 grid gap-6 sm:grid-cols-2', ladoALado > 2 && 'lg:grid-cols-3')}>
        {outros.map((e) => <Cartao key={e.slug} e={e} duplicar={() => setCopia(e)} />)}
        {p.podeCriar && <li className="flex pt-7"><a href="#/novo" className="group flex min-h-28 flex-1 flex-col items-center justify-center gap-4 rounded-[26px] border-2 border-dashed border-[#aab3c2] text-xl font-semibold outline-ring transition-colors hover:border-foreground hover:bg-white/60 focus-visible:outline-3 max-sm:flex-row"><Plus className="size-9 transition-transform duration-300 group-hover:rotate-90" />Mais um</a></li>}
      </ul>}
      {passados.length > 0 && <section className="placa mt-10 p-4"><h2 className="px-3 pt-2 pb-2 text-xl">Já aconteceram</h2><ul className="grid gap-1 lg:grid-cols-2">{passados.map((e) => <Passado key={e.slug} e={e} duplicar={() => setCopia(e)} />)}</ul></section>}
      {copia && <Duplicar e={copia} fechar={() => setCopia(null)} />}
    </main>
  );
}

/* Começos prontos: ajustam duração e cor, e tudo continua editável. */
const TIPOS: [string, string, number, string, LucideIcon][] = [
  ['Semana acadêmica', 'Semana de Química', 5, '#0b6b57', GraduationCap], ['Palestra', 'Conversa com a autora', 1, '#22386f', Mic], ['Oficina', 'Oficina de robótica', 1, '#5b3a1e', Wrench],
  ['Jogos', 'Jogos Internos', 3, '#b93a0c', Trophy], ['Feira', 'Feira de Ciências', 2, '#8a1c3b', Store], ['Cultural', 'Mostra de Cinema', 1, '#2b45c4', Clapperboard],
];
const CORES = ['#22386f', '#0b6b57', '#8a1c3b', '#d9480f', '#5b3a1e', '#1a1a1a', '#f2b705', '#2f7dd1'];
export function Cores({ cor, mudar }: { cor: string; mudar: (c: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Cor do evento" className="flex flex-wrap items-center gap-2.5">
      {CORES.map((c) => <button key={c} type="button" role="radio" aria-checked={c === cor} aria-label={`Cor ${c}`} onClick={() => mudar(c)} style={{ background: c }} className="size-10 rounded-full outline-offset-3 outline-ring focus-visible:outline-3 aria-checked:shadow-[inset_0_0_0_3px_#fff,0_0_0_3px_#141b2b]" />)}
      <label className="ml-1 flex cursor-pointer items-center gap-2"><input type="color" value={cor} onChange={(e) => mudar(e.target.value)} className="h-10 w-12 cursor-pointer rounded-lg border border-input bg-white p-1" />Outra</label>
    </div>
  );
}

export function Novo({ p, q, Casca }: { p: Plataforma; q: URLSearchParams; Casca: ComponentType<{ p: Plataforma; voltar?: boolean; children: ReactNode }> }) {
  const [nome, setNome] = useState((q.get('nome') || '').slice(0, 120));
  const [data, setData] = useState(() => { const d = somaDias(hoje(), 30); return { inicio: d, fim: d }; });
  const [modalidade, setModalidade] = useState('presencial');
  const [local, setLocal] = useState('');
  const [cor, setCor] = useState(/^#[0-9a-f]{6}$/i.test(q.get('cor') || '') ? q.get('cor')! : CORES[0]);
  const [slug, setSlug] = useState('');
  const [mexeu, setMexeu] = useState(false);
  const [livre, setLivre] = useState<{ ok: boolean; motivo: string; sugestao: string } | null>(null);
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const campoNome = useRef<HTMLInputElement>(null);
  const base = p.dominioBase || location.host;
  useEffect(() => { document.title = 'Novo evento'; campoNome.current?.focus(); }, []);
  const pedido = mexeu ? slug : nome;
  useEffect(() => {
    if (pedido.trim().length < 3) { setLivre(null); return; }
    let vale = true;
    const t = setTimeout(async () => {
      try {
        const r = await api.get<{ slug: string; livre: boolean; motivo: string; sugestao: string }>(`/eventos/endereco?slug=${encodeURIComponent(pedido)}`);
        if (!vale) return;
        if (!mexeu) setSlug(r.livre ? r.slug : r.sugestao);
        setLivre({ ok: r.livre || !mexeu, motivo: r.motivo, sugestao: r.sugestao });
      } catch { /* a criação confere de novo */ }
    }, 300);
    return () => { vale = false; clearTimeout(t); };
  }, [pedido, mexeu]);
  const curto = nome.trim().length < 3;
  const [tipo, setTipo] = useState<number | null>(null);
  const [corMinha, setCorMinha] = useState(!!q.get('cor'));
  const escolher = (i: number) => {
    setTipo(i); setData({ inicio: data.inicio, fim: somaDias(data.inicio, TIPOS[i][2] - 1) });
    if (!corMinha) setCor(TIPOS[i][3]);
    campoNome.current?.focus();
  };
  const criar = async () => {
    if (curto) { campoNome.current?.focus(); return setErro('Dê um nome ao evento.'); }
    if (livre && !livre.ok) return setErro(livre.motivo);
    setIndo(true); setErro('');
    try { const n = await api.post<Evento>('/eventos', { nome: nome.trim(), ...data, modalidade, local: modalidade === 'online' ? '' : local.trim(), cor, slug: slug || undefined }); location.hash = `#/${n.slug}/resumo`; } catch (y) { setErro(mensagem(y)); setIndo(false); }
  };
  useCorDaPagina(cor);
  const caixa = 'rounded-2xl border-0 bg-white shadow-sm';
  return (
    <div style={corVars(cor)}><Casca p={p} voltar>
      <main className="grid gap-x-12 gap-y-8 pt-3 pb-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.82fr)]">
        <aside aria-label="Como fica o crachá" className="foco relative isolate h-[400px] overflow-hidden rounded-[32px]! lg:sticky lg:top-4 lg:order-2 lg:h-[calc(100dvh-6.5rem)] lg:min-h-[560px]">
          <FundoVivo cor={cor} />
          <CrachaVivo arte={{ cor, evento: nome.trim() || (tipo === null ? 'Seu evento' : TIPOS[tipo][1]), data: periodo(data.inicio, data.fim, false), pessoa: 'Nome de quem vem', retrato: null, campos: [['Onde', modalidade === 'online' ? 'On-line' : local.trim() || 'A definir']] }} size={0.62} strapLength={0.3} breeze={0.35} damping={0.7} className="absolute! inset-0" />
        </aside>
        <form className="grid content-start gap-7 lg:py-6" onSubmit={(x) => { x.preventDefault(); if (!indo) criar(); }}>
          <h1 className="text-[clamp(2.4rem,4.6vw,4rem)] leading-none tracking-[-0.04em]">Novo evento</h1>
          <div role="group" aria-label="Tipo de evento" className="grid grid-cols-3 gap-2.5 xl:grid-cols-6">{TIPOS.map(([t, , , , Ic], i) => (
            <button key={t} type="button" aria-pressed={tipo === i} onClick={() => escolher(i)} className={cn(caixa, 'flex h-24 flex-col items-center justify-center gap-2 px-1 text-[15px] leading-tight font-medium outline-ring transition-[background-color,color,translate] duration-200 hover:-translate-y-0.5 focus-visible:outline-3 aria-pressed:bg-ev aria-pressed:text-ev-tinta')}><Ic aria-hidden className="size-6" />{t}</button>))}</div>
          <Input ref={campoNome} aria-label="Nome do evento" required value={nome} onChange={(x) => setNome(x.target.value)} maxLength={120} autoComplete="off" placeholder={tipo === null ? 'Nome do evento' : TIPOS[tipo][1]} className={cn(caixa, 'h-20 px-6 font-titulo text-2xl font-semibold md:text-3xl')} />
          <div className="grid gap-3">
            <Periodo {...data} mudar={(inicio, fim) => setData({ inicio, fim })} className={cn(caixa, 'h-15 px-5 text-lg')} />
            <ToggleGroup type="single" value={modalidade} onValueChange={(v) => v && setModalidade(v)} aria-label="Formato" spacing={2} className="grid w-full grid-cols-3">
              {([['presencial', 'Presencial', MapPin], ['online', 'On-line', Video], ['hibrido', 'Os dois', Shuffle]] as const).map(([k, x, Ic]) => <ToggleGroupItem key={k} value={k} className={cn(caixa, 'h-15 gap-2 text-base data-[state=on]:bg-ev data-[state=on]:text-ev-tinta [&_svg]:size-5')}><Ic aria-hidden />{x}</ToggleGroupItem>)}
            </ToggleGroup>
            {modalidade !== 'online' && <Input aria-label="Local" value={local} onChange={(x) => setLocal(x.target.value)} maxLength={160} placeholder="Local, se já souber" className={cn(caixa, 'h-15 px-5 text-lg md:text-lg')} />}
          </div>
          <Cores cor={cor} mudar={(c) => { setCorMinha(true); setCor(c); }} />
          <div><label className={cn(caixa, 'flex h-15 items-center pl-5 text-lg focus-within:outline-3 focus-within:outline-ring')}><span className="shrink-0 text-muted-foreground max-sm:max-w-[45%] max-sm:truncate">{base}/e/</span>
            <input aria-label="Endereço na internet" value={slug} onChange={(x) => { setMexeu(true); setSlug(x.target.value.toLowerCase()); }} maxLength={40} autoCapitalize="none" spellCheck={false} placeholder="endereco" className="h-full min-w-0 flex-1 bg-transparent font-semibold outline-none" />{livre?.ok && <Check className="mr-5 size-5 shrink-0 text-[#17653f]" aria-label="Livre" />}</label>
            {livre && !livre.ok && <p className="mt-2 flex flex-wrap items-center gap-3 font-medium text-destructive">{livre.motivo}<Button type="button" variant="outline" size="sm" className="text-foreground" onClick={() => setSlug(livre.sugestao)}>Usar {livre.sugestao}</Button></p>}</div>
          <div><p role="alert" className="mb-3 font-medium text-destructive empty:hidden">{erro}</p><Button size="lg" disabled={indo} className="h-15 w-full rounded-full text-lg font-semibold sm:w-auto sm:px-12">Criar evento<ArrowRight /></Button></div>
        </form>
      </main>
    </Casca></div>
  );
}
