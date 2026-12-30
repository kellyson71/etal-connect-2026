import { ArrowRight, CalendarDays, ChevronRight, Copy, Download, MapPinOff, ScanLine, Ticket, UsersRound, X } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import CountUp from '@/components/bits/CountUp';
import { FundoVivo } from '@/components/FundoVivo';
import { Button } from '@/components/ui/button';
import { enderecoCurto, EXEMPLO, useDados, type Atividade, type Inscrito, inscreveAqui } from '@/lib/api';
import { conta, dataLonga, diaDe, dias, hoje, mesCurto, periodo, quando, somaDias } from '@/lib/datas';
import { PAINEL } from '@/lib/rota';
import { cn } from '@/lib/utils';
import { useEvento } from './App';
import { Telefone, type Previa } from './Publicar';
import { Area, AreaChart, XAxis } from 'recharts';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Abrindo, copiar, Falhou } from './pecas';

export type PorDia = { dia: string; n: number };
/* Soma acumulada: a curva conta a história melhor do que barras soltas, e termina no número grande ao lado. */
export function Curva({ itens, total, data = hoje() }: { itens: PorDia[]; total: number; data?: string }) {
  const h = data;
  const parado = useReducedMotion();
  const janela = Array.from({ length: 14 }, (_, i) => somaDias(h, i - 13)).map((dia) => ({ dia, n: itens.find((x) => x.dia === dia)?.n || 0 }));
  let soma = Math.max(0, total - janela.reduce((a, b) => a + b.n, 0));
  const d = janela.map((x) => ({ dia: x.dia, total: (soma += x.n) }));
  return (
    <div className="min-w-0">
      <ol className="sr-only" aria-label="Total de inscritos por dia">{d.map((v) => <li key={v.dia}>{dataLonga(v.dia)}, {v.total}</li>)}</ol>
      <ChartContainer config={{ total: { label: 'Inscritos', color: 'var(--ev)' } }} className="aspect-auto h-44 w-full [&_text]:fill-(--ev-tinta) [&_text]:opacity-80">
      <AreaChart data={d} margin={{ left: 6, right: 6, top: 8 }}>
        <defs><linearGradient id="curva" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--ev-tinta)" stopOpacity={0.45} /><stop offset="1" stopColor="var(--ev-tinta)" stopOpacity={0} /></linearGradient></defs>
        <XAxis dataKey="dia" tickLine={false} axisLine={false} tickMargin={8} ticks={[d[0].dia, d[6].dia, d[13].dia]} interval="preserveStartEnd" fontSize={13} tickFormatter={(v) => (v === h ? 'hoje' : `${diaDe(v)} ${mesCurto(v)}`)} />
        <ChartTooltip cursor={{ stroke: 'var(--ev-tinta)', strokeOpacity: 0.4 }} content={<ChartTooltipContent className="text-foreground" labelFormatter={(v) => dataLonga(String(v))} />} />
        <Area isAnimationActive={!parado} animationDuration={460} dataKey="total" type="monotone" stroke="var(--ev-tinta)" strokeWidth={3} fill="url(#curva)" />
      </AreaChart>
      </ChartContainer>
    </div>
  );
}

export type Saldo = { curva: PorDia[]; ultimas: { id: number; nome: string; em: string }[]; espera: number; presencas: number };
const foco = 'outline-ring focus-visible:outline-3 focus-visible:outline-offset-2';
const titulo = 'flex items-center justify-between gap-3 rounded-lg font-titulo text-xl font-semibold hover:underline ' + foco;
const painel = 'placa min-w-0 p-5 sm:p-7';
const caminho = (base: string, a: Atividade) => base + '/programacao?abrir=' + encodeURIComponent(a.id);

function Numero({ n }: { n: number }) {
  const parado = useReducedMotion();
  return <span className={cn('block font-titulo leading-none font-semibold tracking-[-0.06em] tabular-nums', n > 9999 ? 'text-[clamp(3rem,6vw,5rem)]' : 'text-[clamp(5rem,9vw,8rem)]')}>
    <span className="sr-only">{n}</span>
    <span aria-hidden>{parado ? n.toLocaleString('pt-BR') : <CountUp to={n} separator="." duration={0.65} />}</span>
  </span>;
}

function Divulgar({ previa }: { previa?: Previa }) {
  const { evento: e } = useEvento();
  const url = new URL(e.url, location.origin).href;
  const [qr, setQr] = useState('');
  useEffect(() => {
    let ativo = true;
    QRCode.toDataURL(url, { width: 960, margin: 4, color: { dark: '#141b2b' } }).then((url) => { if (ativo) setQr(url); });
    return () => { ativo = false; };
  }, [url]);
  const imagem = qr && <a href={qr} download={`qr-${e.slug}.png`} aria-label="Baixar QR do evento" className={cn('group relative block shrink-0 rounded-2xl bg-white shadow-sm', foco, previa ? 'size-32 sm:size-44 lg:size-52' : 'size-26 sm:size-32')}>
    <img className="size-full rounded-2xl" src={qr} alt="QR do evento" />
    <span className="absolute -right-2 -bottom-2 grid size-9 place-items-center rounded-full bg-foreground text-white shadow-md group-hover:scale-105"><Download className="size-4" /></span>
  </a>;
  const link = <a href={EXEMPLO ? `${PAINEL}/${e.slug}/inscricao` : e.url} target={EXEMPLO ? undefined : '_blank'} rel="noopener" className={cn('w-fit rounded font-medium [overflow-wrap:anywhere] hover:underline', foco)}>{enderecoCurto(url)}</a>;
  const botao = <Button data-copiar-evento onClick={() => copiar(url)} className={previa ? 'botao-foco' : 'h-11 rounded-full px-5'}><Copy />Copiar link</Button>;
  if (!previa) return <section className="vidro flex min-w-0 items-center gap-5 rounded-3xl p-5 sm:gap-7 sm:p-6">
    {imagem}<div className="flex min-w-0 flex-col items-start gap-2"><h2 className="text-xl">Divulgar</h2>{link}{botao}</div>
  </section>;
  return <section className="foco grid min-w-0 items-center gap-6 px-6 pt-7 sm:grid-cols-[minmax(0,1fr)_14rem] sm:px-9 sm:pt-0 lg:grid-cols-[1fr_auto_30%] lg:gap-12 lg:px-14">
    <FundoVivo cor={e.cor} />
    <div className="flex min-w-0 flex-col items-start gap-5 sm:py-10">
      <h2 className="max-w-[14ch] text-[clamp(2.2rem,4.5vw,4.2rem)] leading-[1.02] tracking-[-0.04em]">Hora de divulgar</h2>
      {link}{botao}
    </div>
    <div className="relative z-10 w-fit max-sm:absolute max-sm:bottom-6 max-sm:left-5 sm:max-lg:col-start-1 sm:max-lg:pb-9">{imagem}</div>
    <Telefone dados={previa} className="mt-3 min-h-64 self-stretch max-sm:ml-auto max-sm:mr-0 max-sm:max-w-[63%] sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:mt-10 sm:min-h-80 lg:col-start-3 lg:row-span-1 lg:min-h-88" />
  </section>;
}

function Agenda({ itens, nome, agora = false }: { itens: Atividade[]; nome: string; agora?: boolean }) {
  const { evento: e } = useEvento();
  const base = PAINEL + '/' + e.slug;
  return <section className={agora ? 'min-w-0' : painel}>
    <h2><a className={titulo} href={base + '/programacao'}>{nome}<ArrowRight className="size-5" /></a></h2>
    <ol className="mt-3">{itens.map((a) => <li key={a.id} className={cn('border-b last:border-0', agora && 'border-white/25')}>
      <a href={caminho(base, a)} className={cn('group flex items-center gap-4 rounded-lg py-3', foco)}>
        <time dateTime={a.date + 'T' + a.time} className="min-w-15 shrink-0 tabular-nums">
          <b className="block font-titulo text-xl">{a.time}</b>
          <span className="text-sm opacity-80">{agora ? 'até ' + a.end : diaDe(a.date) + ' ' + mesCurto(a.date)}</span>
        </time>
        <div className="min-w-0 flex-1"><b className="line-clamp-2 font-semibold [overflow-wrap:anywhere] group-hover:underline">{a.title}</b>
          <span className="block truncate text-[15px] opacity-80">{a.room || (e.modalidade === 'online' ? 'Online' : 'Sem local')}</span></div>
        <ChevronRight className="size-4 shrink-0 opacity-60" />
      </a></li>)}</ol>
    {!itens.length && <a className={cn('mt-4 block rounded-xl bg-secondary p-4 font-medium', foco)} href={base + '/programacao?nova=1'}>Criar atividade</a>}
  </section>;
}

function Vagas({ itens }: { itens: Atividade[] }) {
  const { evento: e } = useEvento();
  return <section className={painel}><h2 className="text-xl">Últimas vagas</h2>
    <ul className="mt-2">{itens.map((a) => {
      const cheia = a.taken >= a.seats!;
      return <li key={a.id}><a href={caminho(PAINEL + '/' + e.slug, a)} className={cn('group grid grid-cols-[minmax(0,1fr)_auto]! items-center gap-x-4 gap-y-2 rounded-lg py-3', foco)}>
        <span className="truncate font-medium group-hover:underline">{a.title}</span>
        <span className="text-sm font-semibold tabular-nums">{cheia ? 'Lotada' : a.taken + '/' + a.seats}</span>
        <span aria-hidden className="col-span-2 h-2 overflow-hidden rounded-full bg-secondary"><span className={cn('block h-full rounded-full', cheia ? 'bg-[#bc6300]' : 'bg-(--ev-forte)')} style={{ width: Math.min(100, a.taken / a.seats! * 100) + '%' }} /></span>
      </a></li>;
    })}</ul>
  </section>;
}

function Ficha({ id, as }: { id: number; as: Atividade[] }) {
  const { ev } = useEvento();
  const { dados: p, erro, recarregar } = useDados(async () => {
    if (!EXEMPLO) return ev.get<Inscrito>('/org/inscritos/' + id);
    const { pessoas } = await import('./exemploPainel');
    return (await pessoas(ev)).find((p) => p.pessoa.id === id)!;
  }, [ev, id]);
  if (erro) return <Falhou erro={erro} denovo={recarregar} />;
  if (!p) return <Abrindo />;
  const lista = as.filter((a) => p.atividades.includes(a.id));
  return <div className="grid max-h-[65dvh] gap-3 overflow-y-auto [overflow-wrap:anywhere]">
    {p.pessoa.email && <a href={'mailto:' + p.pessoa.email} className="underline">{p.pessoa.email}</a>}
    {p.pessoa.matricula && <p>Matrícula {p.pessoa.matricula}</p>}
    {p.credenciadoEm && <p>Chegada em {quando(p.credenciadoEm)}</p>}
    {lista.length > 0 && <Agenda itens={lista} nome="Atividades" />}
  </div>;
}

export function Home({ as, i, saldo }: Previa & { saldo: Saldo }) {
  const { evento: e, ev } = useEvento();
  const base = PAINEL + '/' + e.slug;
  const { inscritos: n, credenciados: c } = e.numeros;
  const rascunho = e.fase === 'rascunho', antes = e.fase === 'antes', fim = e.fase === 'depois';
  const instante = new Date();
  const h = instante.toLocaleDateString('sv-SE', { timeZone: e.fuso });
  const t = instante.toLocaleTimeString('pt-BR', { timeZone: e.fuso, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const data = h + 'T' + t;
  const faltam = dias(h, e.inicio);
  const agora = as.filter((a) => a.date === h && a.time <= t && t < a.end);
  const proximas = as.filter((a) => a.date > h || (a.date === h && a.time > t));
  const vagas = [...agora, ...proximas].filter((a) => a.seats && a.taken >= a.seats * 0.8)
    .sort((a, b) => b.taken / b.seats! - a.taken / a.seats!).slice(0, 4);
  const sem = e.modalidade === 'online' ? [] : as.filter((a) => !a.room && a.type !== 'Intervalo');
  const novas = saldo.curva.find((x) => x.dia === h)?.n;
  const fechada = inscreveAqui(i.modo) && ((i.fecha && data >= i.fecha.slice(0, 16)) || (i.vagas && n >= i.vagas && !i.espera));
  const aindaNaoAbriu = inscreveAqui(i.modo) && i.abre && data < i.abre.slice(0, 16);
  const divulgar = antes && !n;
  const pendencias = [
    ...(sem.length ? [{ texto: conta(sem.length, 'atividade', 'atividades') + ' sem local', url: caminho(base, sem[0]), Icone: MapPinOff }] : []),
    ...(fechada || aindaNaoAbriu ? [{ texto: aindaNaoAbriu ? 'Inscrição abre ' + quando(i.abre) : 'Inscrição fechada', url: base + '/inscricao', Icone: Ticket }] : []),
    ...(saldo.espera ? [{ texto: saldo.espera + ' na lista de espera', url: base + '/pessoas?situacao=espera', Icone: UsersRound }] : []),
  ];
  if (rascunho && !as.length && !n && !pendencias.length) return null;
  const contagem = <a href={base + '/ajustes'} className={cn('inline-flex flex-wrap items-center gap-2 rounded-xl font-semibold', foco)}>
    <CalendarDays className="size-5" />{faltam > 0 ? (faltam === 1 ? 'Amanhã' : 'Faltam ' + faltam + ' dias') : periodo(e.inicio, e.fim, false)}
  </a>;
  return <div className={cn('grid grid-cols-[minmax(0,1fr)] gap-5', rascunho && 'mt-6')}>
    {divulgar && <Divulgar previa={{ i, as }} />}
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1.85fr)_minmax(22rem,1fr)]">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
        {antes && !!n && <section className="foco grid grid-cols-[minmax(0,1fr)] items-end gap-6 p-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:p-9">
          <FundoVivo cor={e.cor} />
          <div>{contagem}<h2 className="mt-5 text-2xl"><Numero n={n} />{n === 1 ? 'inscrito' : 'inscritos'}{i.vagas ? ' de ' + i.vagas : ''}</h2></div>
          <div className="min-w-0"><Curva itens={saldo.curva} total={n} data={h} /></div>
          <div className="flex flex-wrap items-center gap-4 sm:col-span-2"><Button asChild className="botao-foco"><a href={base + '/pessoas'}>Ver inscritos<ArrowRight /></a></Button>
            {!!novas && <span className="vidro-cor rounded-full px-4 py-2 font-semibold">+{novas} hoje</span>}</div>
        </section>}
        {(fim || e.fase === 'aovivo') && <section className="foco grid grid-cols-[minmax(0,1fr)] items-center gap-7 p-6 sm:grid-cols-2 sm:p-9">
          <FundoVivo cor={e.cor} />
          <div><h2 className="text-2xl"><Numero n={c} />{fim ? (c === 1 ? 'pessoa veio' : 'pessoas vieram') : c === 1 ? 'pessoa chegou' : 'pessoas chegaram'}</h2>
            <a className={cn('mt-3 block w-fit rounded font-medium hover:underline', foco)} href={base + '/pessoas'}>{conta(n, 'inscrito', 'inscritos')}</a>
            {!fim && <Button asChild className="botao-foco mt-6"><a href={base + '/dia'}><ScanLine />Receber pessoas</a></Button>}
          </div>
          {fim ? <div className="vidro-cor rounded-3xl p-6 text-lg"><b className="block font-titulo text-4xl">{saldo.presencas}</b>{saldo.presencas === 1 ? 'presença em atividades' : 'presenças em atividades'}<p className="mt-3 border-t border-white/30 pt-3">{conta(as.length, 'atividade', 'atividades')} na programação</p></div>
            : agora.length ? <Agenda agora nome="Agora" itens={agora} /> : <div>{contagem}<p className="mt-2">Nenhuma atividade agora</p></div>}
          {fim && <div className="flex flex-wrap gap-3 sm:col-span-2">{['presencas', 'inscritos'].map((k) => {
            const rotulo = <><Download />Baixar {k === 'presencas' ? 'presenças' : 'inscritos'}</>;
            return EXEMPLO ? <Button key={k} className="botao-foco" onClick={async () => (await import('./exemploPainel')).baixarExemplo(ev, as, k)}>{rotulo}</Button>
              : <Button key={k} asChild className="botao-foco"><a href={ev.url('/org/' + k + '.csv')}>{rotulo}</a></Button>;
          })}</div>}
        </section>}
        {!fim && pendencias.length > 0 && <div className="overflow-hidden rounded-2xl bg-[#fdeccd] text-[#5a3100]">{pendencias.map(({ texto, url, Icone }) => <a key={url} href={url} className="flex items-center gap-3 px-5 py-3.5 font-medium hover:underline focus-visible:outline-3 focus-visible:-outline-offset-3"><Icone className="size-5 shrink-0" />{texto}<ArrowRight className="ml-auto size-5" /></a>)}</div>}
        {(proximas.length > 0 || fim || !as.length || rascunho) && <Agenda nome={fim || rascunho || !as.length ? 'Programação' : 'A seguir'} itens={(fim || rascunho ? as : proximas).slice(0, 5)} />}
      </div>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
        {!rascunho && !divulgar && <Divulgar />}
        {(divulgar || rascunho) && <section className={painel}>{contagem}
          <a href={base + '/inscricao'} className={cn('mt-4 flex items-center gap-3 border-t pt-4 font-medium hover:underline', foco)}><Ticket className="size-5" />
            {i.modo === 'livre' ? 'Entrada livre' : i.modo === 'externa' ? 'Inscrição externa' : i.vagas ? conta(i.vagas, 'vaga', 'vagas') : 'Inscrição sem limite de vagas'}<ChevronRight className="ml-auto size-4" /></a>
          {inscreveAqui(i.modo) && (i.abre || i.fecha) && <p className="mt-2 text-sm text-muted-foreground">{[i.abre && 'Abre ' + quando(i.abre), i.fecha && 'Fecha ' + quando(i.fecha)].filter(Boolean).join(' · ')}</p>}
        </section>}
        {!fim && vagas.length > 0 && <Vagas itens={vagas} />}
        {saldo.ultimas.length > 0 && <section className={painel}>
          <h2><a href={base + '/pessoas'} className={titulo}>Últimas inscrições<ArrowRight className="size-5" /></a></h2>
          <ol className="mt-3">{saldo.ultimas.map((p) => <li key={p.id} className="min-w-0">
            <Dialog><DialogTrigger className="flex w-full items-center gap-3 rounded-xl py-2 text-left hover:bg-secondary focus-visible:outline-3">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-ev/10 font-titulo font-semibold text-(--ev-forte)">{p.nome.split(/\s+/).slice(0, 2).map((x) => x[0]).join('')}</span>
            <span className="min-w-0 flex-1 truncate font-medium">{p.nome}</span><time className="text-sm text-muted-foreground tabular-nums" dateTime={p.em}>{quando(p.em)}</time>
            </DialogTrigger>
            <DialogContent showCloseButton={false} className="rounded-3xl">
              <DialogClose asChild><Button variant="ghost" size="icon" aria-label="Fechar ficha" className="absolute top-3 right-3"><X /></Button></DialogClose>
              <DialogHeader><DialogTitle className="pr-6 text-xl [overflow-wrap:anywhere]">{p.nome}</DialogTitle>
                <DialogDescription>Inscrição em {quando(p.em)}</DialogDescription></DialogHeader>
              <Ficha id={p.id} as={as} />
            </DialogContent></Dialog>
          </li>)}</ol>
        </section>}
      </div>
    </div>
  </div>;
}
