/* Resumo: um foco só, que muda com a fase. Rascunho: o próximo passo. Antes: inscritos. No dia: quem chegou. Depois: o saldo. */
import { ArrowRight, CalendarPlus, Check, Copy, Download, Link2, MapPin, MapPinOff, Quote, ScanLine, Send, Ticket, type LucideIcon } from 'lucide-react';
import { useRef } from 'react';
import { Area, AreaChart, XAxis } from 'recharts';
import { Confetti, type ConfettiRef } from '@/components/bits/Confetti';
import CountUp from '@/components/bits/CountUp';
import { Button } from '@/components/ui/button';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { programacao, useDados, type Atividade, type Evento, type FormInscricao } from '@/lib/api';
import { conta, dataLonga, diaDe, dias, hoje, mesCurto, somaDias } from '@/lib/datas';
import { cn } from '@/lib/utils';
import { useEvento } from './App';
import { Abrindo, Anel, Falhou, copiar } from './pecas';

type Passo = { rotulo: string; pergunta: string; botao: string; ir: string; feito: boolean; Ic: LucideIcon };
function passos(e: Evento): Passo[] {
  const l: Passo[] = [{ rotulo: 'Nome e data', pergunta: '', botao: '', ir: 'ajustes', feito: true, Ic: Ticket }];
  if (e.modalidade !== 'online') l.push({ rotulo: 'Local', pergunta: 'Onde vai ser?', botao: 'Definir o local', ir: 'ajustes', feito: !!e.local, Ic: MapPin });
  if (e.modalidade !== 'presencial') l.push({ rotulo: 'Transmissão', pergunta: 'Qual é o link da transmissão?', botao: 'Colar o link', ir: 'ajustes', feito: !!e.linkOnline, Ic: Link2 });
  return [...l,
    { rotulo: 'Programação', pergunta: 'O que vai acontecer?', botao: 'Criar a primeira atividade', ir: 'programacao', feito: e.numeros.atividades > 0, Ic: CalendarPlus },
    { rotulo: 'Convite', pergunta: 'Como você explica em uma frase?', botao: 'Escrever o convite', ir: 'ajustes', feito: !!e.resumo, Ic: Quote }];
}

function Preparo() {
  const { evento: e, podePublicar, mudarEstado } = useEvento();
  const confete = useRef<ConfettiRef>(null);
  const l = passos(e);
  const prox = l.find((p) => !p.feito);
  const pedido = !!e.publicacaoPedidaEm && !podePublicar;
  const publicar = () => { if (podePublicar) confete.current?.fire({ particleCount: 120, spread: 90, origin: { y: 0.55 }, disableForReducedMotion: true }); mudarEstado('publicar'); };
  return <>
    <Confetti ref={confete} manualstart className="pointer-events-none fixed inset-0 z-50 size-full" />
    <section className="foco flex items-center gap-10 p-7 max-md:flex-col max-md:items-start max-md:gap-6 sm:p-10 lg:min-h-80 lg:p-14">
      <Anel valor={l.filter((p) => p.feito).length} de={l.length} className="size-28 text-3xl md:size-44 md:text-5xl" />
      <div className="min-w-0">
        <h2 className="max-w-[16ch] text-[clamp(2rem,5vw,3.6rem)] leading-[1.02] tracking-[-0.03em]">{pedido ? 'Esperando a administração liberar' : prox ? prox.pergunta : 'Pronto para ir ao ar'}</h2>
        {!pedido && <div className="mt-7 flex flex-wrap items-center gap-3">
          {prox && <Button asChild size="lg" className="botao-foco"><a href={`#/${e.slug}/${prox.ir}`}>{prox.botao}<ArrowRight /></a></Button>}
          {!e.faltas.length && <Button size="lg" variant={prox ? 'ghost' : 'default'} className={prox ? 'h-13 rounded-full px-5 text-base text-inherit hover:bg-white/15 hover:text-inherit' : 'botao-foco'} onClick={publicar}>{prox ? (podePublicar ? 'Publicar assim mesmo' : 'Pedir publicação assim mesmo') : <><Send />{podePublicar ? 'Publicar' : 'Pedir publicação'}</>}</Button>}
        </div>}
      </div>
    </section>
    <ol className="mt-5 grid grid-cols-2 gap-3 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">{l.map((p) => (
      <li key={p.rotulo}><a href={`#/${e.slug}/${p.ir}`} aria-current={p === prox ? 'step' : undefined} className="group flex items-center gap-3 rounded-2xl p-3 outline-ring transition-colors hover:bg-white/70 focus-visible:outline-3 aria-[current]:bg-white aria-[current]:shadow-sm">
        <span className={cn('grid size-10 shrink-0 place-items-center rounded-full', p.feito ? 'bg-[#dcefe4] text-[#17653f]' : 'bg-white text-muted-foreground ring-1 ring-border')}>{p.feito ? <Check className="size-5" strokeWidth={2.6} /> : <p.Ic className="size-5" />}</span>
        <span className={cn('truncate font-medium', p.feito && 'text-muted-foreground')}>{p.rotulo}<span className="sr-only">{p.feito ? ', feito' : ', falta'}</span></span></a></li>))}</ol>
  </>;
}

export type PorDia = { dia: string; n: number };
/* Soma acumulada: a curva conta a história melhor do que barras soltas, e termina no número grande ao lado. */
export function Curva({ itens, total }: { itens: PorDia[]; total: number }) {
  const h = hoje();
  const janela = Array.from({ length: 14 }, (_, i) => somaDias(h, i - 13)).map((dia) => ({ dia, n: itens.find((x) => x.dia === dia)?.n || 0 }));
  let soma = Math.max(0, total - janela.reduce((a, b) => a + b.n, 0));
  const d = janela.map((x) => ({ dia: x.dia, total: (soma += x.n) }));
  return (
    <ChartContainer config={{ total: { label: 'Inscritos', color: 'var(--ev)' } }} className="aspect-auto h-44 w-full [&_text]:fill-(--ev-tinta) [&_text]:opacity-80">
      <AreaChart data={d} margin={{ left: 6, right: 6, top: 8 }}>
        <defs><linearGradient id="curva" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--ev-tinta)" stopOpacity={0.45} /><stop offset="1" stopColor="var(--ev-tinta)" stopOpacity={0} /></linearGradient></defs>
        <XAxis dataKey="dia" tickLine={false} axisLine={false} tickMargin={8} ticks={[d[0].dia, d[6].dia, d[13].dia]} interval="preserveStartEnd" fontSize={13} tickFormatter={(v) => (v === h ? 'hoje' : `${diaDe(v)} ${mesCurto(v)}`)} />
        <ChartTooltip cursor={{ stroke: 'var(--ev-tinta)', strokeOpacity: 0.4 }} content={<ChartTooltipContent className="text-foreground" labelFormatter={(v) => dataLonga(String(v))} />} />
        <Area dataKey="total" type="monotone" stroke="var(--ev-tinta)" strokeWidth={3} fill="url(#curva)" />
      </AreaChart>
    </ChartContainer>
  );
}

const Numero = ({ n }: { n: number }) => <CountUp to={n} separator="." duration={1} className="font-titulo text-[clamp(4.5rem,11vw,8.5rem)] leading-[0.85] font-semibold tracking-[-0.06em] tabular-nums" />;

function Antes({ e, i, r }: { e: Evento; i: FormInscricao; r: PorDia[] }) {
  const n = e.numeros.inscritos;
  const abre = i.modo === 'app' && i.abre ? dias(hoje(), i.abre.slice(0, 10)) : 0;
  const fecha = i.modo === 'app' && i.fecha ? dias(hoje(), i.fecha.slice(0, 10)) : null;
  const hojeN = r.find((x) => x.dia === hoje())?.n || 0;
  const Divulgar = <Button size="lg" className="botao-foco" onClick={() => copiar(e.url)}><Copy />Copiar link do evento</Button>;
  if (!n) return <section className="foco p-7 sm:p-10 lg:p-14"><h2 className="max-w-[14ch] text-[clamp(2.2rem,5.5vw,4rem)] leading-[1.02] tracking-[-0.03em]">No ar. Agora é chamar o povo.</h2><div className="mt-8">{Divulgar}</div></section>;
  return (
    <section className="foco grid items-end gap-x-12 gap-y-7 p-7 sm:p-10 lg:grid-cols-[auto_minmax(0,1fr)]">
      <div><h2><Numero n={n} /><span className="mt-3 block text-2xl font-medium">{n === 1 ? 'inscrito' : 'inscritos'}{i.vagas ? <span className="opacity-75"> de {i.vagas}</span> : ''}</span></h2>
        <p className="mt-4 flex flex-wrap gap-2 text-[15px] font-semibold empty:hidden">{hojeN > 0 && <span className="vidro-cor rounded-full px-3 py-1">+{hojeN} hoje</span>}{abre > 0 ? <span className="vidro-cor rounded-full px-3 py-1">Abre em {conta(abre, 'dia', 'dias')}</span> : fecha !== null && <span className="vidro-cor rounded-full px-3 py-1">{fecha < 0 ? 'Inscrição fechada' : fecha === 0 ? 'Fecha hoje' : `Fecha em ${conta(fecha, 'dia', 'dias')}`}</span>}</p></div>
      <Curva itens={r} total={n} />
      <div className="lg:col-span-2">{Divulgar}</div>
    </section>
  );
}

function Presenca({ e }: { e: Evento }) {
  const { ev } = useEvento();
  const { credenciados: c, inscritos: n } = e.numeros;
  const fim = e.fase === 'depois';
  return (
    <section className="foco flex items-center gap-10 p-7 max-md:flex-col max-md:items-start max-md:gap-6 sm:p-10 lg:min-h-80 lg:p-14">
      {n + c > 0 && <Anel valor={c} de={Math.max(n, c)} pct className="size-32 text-3xl md:size-48 md:text-5xl" />}
      <div><h2><Numero n={n + c || !fim ? c : e.numeros.atividades} /><span className="mt-3 block text-2xl font-medium">{fim && !(n + c) ? 'atividades realizadas' : fim ? (c === 1 ? 'pessoa veio' : 'pessoas vieram') : c === 1 ? 'pessoa chegou' : 'pessoas chegaram'}{n > 0 && <span className="opacity-75"> de {n}</span>}</span></h2>
        <div className="mt-7 flex flex-wrap gap-3">{fim ? <><Button asChild size="lg" className="botao-foco"><a href={ev.url('/org/presencas.csv')}><Download />Baixar presenças</a></Button><Button asChild size="lg" variant="ghost" className="h-13 rounded-full px-5 text-base text-inherit hover:bg-white/15 hover:text-inherit"><a href={ev.url('/org/inscritos.csv')}>Baixar inscritos</a></Button></>
          : <Button asChild size="lg" className="botao-foco"><a href={`#/${e.slug}/dia`}><ScanLine />Receber pessoas</a></Button>}</div></div>
    </section>
  );
}

function Vagas({ as, slug }: { as: Atividade[]; slug: string }) {
  const com = as.filter((a) => a.seats).sort((a, b) => b.taken / b.seats! - a.taken / a.seats!);
  if (!com.length) return null;
  return (
    <section className="mt-9"><h2 className="mb-1 px-1 text-lg">Vagas</h2>
      <ul className="grid gap-x-10 xl:grid-cols-2">{com.map((a) => { const cheia = a.taken >= a.seats!; return (
        <li key={a.id}><a href={`#/${slug}/programacao?abrir=${a.id}`} className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-2 rounded-xl px-1 py-3 outline-ring focus-visible:outline-3">
          <span className="truncate font-medium group-hover:underline">{a.title}</span>
          <span className={cn('text-[15px] tabular-nums', cheia ? 'font-semibold text-[#8a4b00]' : 'text-muted-foreground')}>{cheia ? 'Lotada' : `${a.taken}/${a.seats}`}</span>
          <span aria-hidden className="col-span-2 h-2 overflow-hidden rounded-full bg-[#141b2b14]"><span className={cn('block h-full rounded-full', cheia ? 'bg-[#c26a00]' : 'bg-(--ev-forte)')} style={{ width: `${Math.min(100, (a.taken / a.seats!) * 100)}%` }} /></span>
        </a></li>); })}</ul></section>
  );
}

export function Resumo() {
  const { evento: e } = useEvento();
  return e.fase === 'rascunho' ? <Preparo /> : <Andamento />;
}
function Andamento() {
  const { evento: e, ev } = useEvento();
  const { dados, erro, recarregar } = useDados(async () => {
    const [p, i, r] = await Promise.all([programacao(ev), ev.get<FormInscricao>('/org/inscricao'), ev.get<PorDia[]>('/org/inscritos/por-dia')]);
    return { as: p, i, r };
  }, [ev, e.situacao]);
  if (erro) return <Falhou erro={erro} denovo={recarregar} />;
  if (!dados) return <Abrindo />;
  const { as, i, r } = dados;
  const sem = as.filter((a) => !a.room && a.type !== 'Intervalo').length;
  return <>
    {e.fase === 'antes' ? <Antes e={e} i={i} r={r} /> : <Presenca e={e} />}
    {sem > 0 && e.fase !== 'depois' && <a href={`#/${e.slug}/programacao`} className="mt-4 flex items-center gap-3 rounded-2xl bg-[#fdeccd] px-5 py-3.5 font-medium text-[#5a3100] outline-ring focus-visible:outline-3"><MapPinOff className="size-5 shrink-0" />{conta(sem, 'atividade', 'atividades')} sem local<ArrowRight className="ml-auto size-5" /></a>}
    {e.fase !== 'depois' && <Vagas as={as} slug={e.slug} />}
  </>;
}
