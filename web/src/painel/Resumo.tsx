/* Resumo muda com a fase: rascunho mostra o que falta; depois, inscrições e vagas; no fim, resultados. */
import { ArrowUpRight, Check, Download } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, XAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { useDados, type Atividade, type Evento, type FormInscricao } from '@/lib/api';
import { conta, dataLonga, diaDe, dias, hoje, mesCurto, somaDias } from '@/lib/datas';
import { cn } from '@/lib/utils';
import { useEvento } from './App';
import { Abrindo, Falhou } from './pecas';

function Preparo({ e, publicar }: { e: Evento; publicar: () => void }) {
  const passos = [
    ['Nome e data', true, 'ajustes'],
    ...(e.modalidade === 'online' ? [] : [['Local do evento', !!e.local, 'ajustes']]),
    ['Uma frase que explique o evento', !!e.resumo, 'ajustes'],
    ['Pelo menos uma atividade', e.numeros.atividades > 0, 'programacao'],
  ] as [string, boolean, string][];
  // `faltas` vem do servidor e impede publicar; o resto é recomendação e pode ficar para depois.
  const itens = [...e.faltas.map((f) => ({ t: f.texto, ir: f.campo === 'inscricao' ? 'inscricao' : 'ajustes', falta: true })), ...passos.map(([t, ok, ir]) => ({ t, ir, falta: !ok }))];
  const resta = itens.some((i) => i.falta);
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <section className="placa p-6 sm:p-8">
        <h2 className="mb-3 text-2xl">{resta ? 'Antes de colocar no ar' : 'Tudo pronto para colocar no ar'}</h2>
        <ol>{itens.map(({ t, ir, falta }) => (
          <li key={t} className="flex min-h-16 items-center gap-4 border-t text-[17px] first:border-0">
            <span aria-hidden className={cn('grid size-7 shrink-0 place-items-center rounded-full', falta ? 'border-2 border-input' : 'bg-[#17653f] text-white')}>{!falta && <Check className="size-4" />}</span>
            <span className={cn('mr-auto', !falta && 'text-muted-foreground')}>{t}<span className="sr-only">{falta ? ', falta' : ', feito'}</span></span>
            {falta && <Button asChild variant="outline"><a href={`#/${e.slug}/${ir}`}>Preencher</a></Button>}
          </li>))}</ol>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 border-t pt-6"><Button size="lg" className="h-12 rounded-xl px-7 text-base" disabled={!!e.faltas.length || !!e.publicacaoPedidaEm} onClick={publicar}>{e.publicacaoPedidaEm ? 'Publicação pedida' : 'Publicar evento'}</Button>
          <p className="min-w-52 flex-1 text-muted-foreground">{e.publicacaoPedidaEm ? 'A administração vai conferir e liberar.' : e.faltas.length ? 'Falta o primeiro item da lista para poder publicar.' : resta ? 'Já dá para publicar. O que falta você completa depois.' : 'Ao publicar, o link abre para qualquer pessoa.'}</p></div>
      </section>
      <section className="placa self-start p-6"><h2 className="mb-2 text-lg">Dá para fazer antes</h2><Elos itens={[['Montar o formulário de inscrição', `#/${e.slug}/inscricao`], ['Pôr a logo e a cor', `#/${e.slug}/ajustes?ir=aparencia`], ['Chamar quem vai ajudar', `#/${e.slug}/ajustes?ir=equipe`]]} /></section>
    </div>
  );
}
const Elos = ({ itens }: { itens: [string, string][] }) => <ul>{itens.map(([t, h]) => <li key={t} className="border-t first:border-0"><a href={h} className="group flex min-h-12 items-center justify-between gap-3 py-2.5 hover:underline">{t}<ArrowUpRight aria-hidden className="size-4 shrink-0 text-muted-foreground" /></a></li>)}</ul>;

type PorDia = { dia: string; n: number };
function Ritmo({ itens, total }: { itens: PorDia[]; total: number }) {
  const h = hoje();
  const d = Array.from({ length: 14 }, (_, i) => { const dia = somaDias(h, i - 13); return { dia, n: itens.find((x) => x.dia === dia)?.n || 0 }; });
  return (
    <section className="placa p-6 sm:p-7">
      <h2 className="flex items-baseline gap-2.5"><span className="text-5xl tracking-tighter tabular-nums">{total}</span><span className="text-lg font-medium">{total === 1 ? 'pessoa inscrita' : 'pessoas inscritas'}</span></h2>
      <p className="mt-1 text-muted-foreground">{d.at(-1)!.n > 0 && `${d.at(-1)!.n} hoje, `}{d.slice(-7).reduce((a, b) => a + b.n, 0)} nos últimos 7 dias</p>
      <ChartContainer config={{ n: { label: 'Inscrições', color: 'var(--ev)' } }} className="mt-5 aspect-auto h-52 w-full">
        <BarChart data={d} margin={{ left: 0, right: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="dia" tickLine={false} axisLine={false} tickMargin={10} minTickGap={18} fontSize={14} tickFormatter={(v) => `${diaDe(v)} ${mesCurto(v)}`} />
          <ChartTooltip cursor={{ fill: '#141b2b0d' }} content={<ChartTooltipContent labelFormatter={(v) => dataLonga(String(v))} />} />
          <Bar dataKey="n" fill="var(--color-n)" radius={[5, 5, 0, 0]} />
        </BarChart>
      </ChartContainer>
    </section>
  );
}

function Vagas({ as, slug }: { as: Atividade[]; slug: string }) {
  const com = as.filter((a) => a.seats).sort((a, b) => b.taken / b.seats! - a.taken / a.seats!);
  if (!com.length) return null;
  return (
    <section className="placa p-6 sm:p-7"><h2 className="mb-2 text-xl">Vagas por atividade</h2>
      <ul>{com.map((a) => { const cheia = a.taken >= a.seats!; return (
        <li key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-1.5 border-t py-3 first:border-0">
          <a href={`#/${slug}/programacao?abrir=${a.id}`} className="truncate font-medium hover:underline">{a.title}</a>
          <span className={cn('text-[15px] tabular-nums', cheia ? 'font-semibold text-[#8a4b00]' : 'text-muted-foreground')}>{cheia ? 'Lotada' : `${a.taken} de ${a.seats}`}</span>
          <span aria-hidden className="col-span-2 h-1.5 overflow-hidden rounded-full bg-secondary"><span className={cn('block h-full rounded-full', cheia ? 'bg-[#c26a00]' : 'bg-ev')} style={{ width: `${Math.min(100, (a.taken / a.seats!) * 100)}%` }} /></span>
        </li>); })}</ul></section>
  );
}

export function Resumo() {
  const { evento: e, mudarEstado } = useEvento();
  return e.fase === 'rascunho' ? <Preparo e={e} publicar={() => mudarEstado('publicar')} /> : <Andamento />;
}
function Andamento() {
  const { evento: e, ev } = useEvento();
  const { dados, erro, recarregar } = useDados(async () => {
    const [p, i, r] = await Promise.all([ev.get<{ sessions: Atividade[] }>('/programacao'), ev.get<FormInscricao>('/org/inscricao'), ev.get<PorDia[]>('/org/inscritos/por-dia')]);
    return { as: p.sessions, i, r };
  }, [ev, e.situacao]);
  if (erro) return <Falhou erro={erro} denovo={recarregar} />;
  if (!dados) return <Abrindo />;
  const { as, i, r } = dados;
  const fecha = i.fecha ? dias(hoje(), i.fecha.slice(0, 10)) : null;
  const prazo = e.fase !== 'antes' ? '' : i.modo === 'externa' ? 'A inscrição é em outro site. Aqui aparece quem já entrou no app.' : i.modo === 'livre' ? 'Entrada livre, sem inscrição.' : fecha === null ? 'Aberta até o evento começar.' : fecha < 0 ? 'Já fechou.' : fecha === 0 ? 'Fecha hoje.' : `Fecha em ${conta(fecha, 'dia', 'dias')}.`;
  const sem = as.filter((a) => !a.room).length;
  const lotadas = as.filter((a) => a.seats && a.taken >= a.seats).length;
  const pend = [sem && [`${conta(sem, 'atividade', 'atividades')} sem local`, `#/${e.slug}/programacao`], e.fase === 'antes' && lotadas && [`${conta(lotadas, 'atividade lotada', 'atividades lotadas')}`, `#/${e.slug}/programacao`]].filter(Boolean) as [string, string][];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <div className="grid gap-5">
        {e.fase === 'depois' ? <section className="placa p-6 sm:p-8"><h2 className="max-w-[24ch] text-3xl leading-tight">{conta(e.numeros.credenciados, 'pessoa apareceu', 'pessoas apareceram')}, de {conta(e.numeros.inscritos, 'inscrita', 'inscritas')}</h2><p className="mt-2 text-lg text-muted-foreground">Em {conta(e.numeros.atividades, 'atividade', 'atividades')}.</p>
          <div className="mt-6 flex flex-wrap gap-2"><Button asChild variant="outline"><a href={ev.url('/org/presencas.csv')}><Download />Presenças</a></Button><Button asChild variant="outline"><a href={ev.url('/org/inscritos.csv')}><Download />Inscritos</a></Button></div></section> : <Ritmo itens={r} total={e.numeros.inscritos} />}
        <Vagas as={as} slug={e.slug} />
      </div>
      <aside className="grid gap-5">
        {prazo && <section className="placa p-6"><h2 className="mb-1 text-lg">Inscrição</h2><p>{prazo}</p><Button asChild variant="outline" className="mt-4"><a href={`#/${e.slug}/inscricao`}>Mudar inscrição</a></Button></section>}
        {pend.length > 0 && <section className="placa p-6"><h2 className="mb-1 text-lg">Para resolver</h2><Elos itens={pend} /></section>}
      </aside>
    </div>
  );
}
