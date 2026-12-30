/* Meus eventos: o próximo toma o topo da tela, os outros ficam em grade e o calendário mostra tudo no mês. */
import { ArrowRight, CopyPlus, Link2, MoreHorizontal, Plus } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { toast } from 'sonner';
import Counter from '@/components/bits/Counter';
import { CrachaVivo, type Arte } from '@/components/CrachaVivo';
import { FundoVivo } from '@/components/FundoVivo';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { api, corVars, doEvento, mensagem, useDados, type Evento, type Plataforma } from '@/lib/api';
import { conta, dias, hoje, periodo, somaDias } from '@/lib/datas';
import type { CrachaSalvo } from '@/lib/arteCracha';
import { Marca, urlDaLogo } from '@/lib/marca';
import { PAINEL, irPara } from '@/lib/rota';
import { cn } from '@/lib/utils';
import { useCorDaPagina } from './App';
import { Abrindo, Campo, Falhou, copiar, entrada, Dia } from './pecas';
import type { PorDia } from './Resumo';

const Calendario = lazy(() => import('./Calendario'));
const Curva = lazy(() => import('./Resumo').then((m) => ({ default: m.Curva })));

const ir = (e: Evento) => `${PAINEL}/${e.slug}/${e.fase === 'aovivo' ? 'dia' : 'resumo'}`;
const logoDe = (e: Evento) => urlDaLogo(e.logo, e.slug);
const arteDe = (e: Evento): Arte => ({
  cor: e.cor, evento: e.nome, data: periodo(e.inicio, e.fim, false), pessoa: '', retrato: null, marca: logoDe(e), qr: e.url,
  papel: e.fase === 'rascunho' ? 'Rascunho' : 'Evento',
  campos: [['Onde', e.local || (e.modalidade === 'online' ? 'On-line' : '')], ['Inscritos', String(e.numeros.inscritos)], ['Atividades', String(e.numeros.atividades)]],
});

export function useLargo() {
  const [v, setV] = useState(() => matchMedia('(min-width: 1024px)').matches);
  useEffect(() => { const m = matchMedia('(min-width: 1024px)'); const f = () => setV(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return v;
}

function Mais({ e, duplicar, className }: { e: Evento; duplicar: () => void; className?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Ações de ${e.nome}`} className={cn('shrink-0 rounded-full', className)}><MoreHorizontal /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => copiar(e.url)}><Link2 />Copiar link</DropdownMenuItem>{e.papel !== 'monitor' && <DropdownMenuItem onSelect={duplicar}><CopyPlus />Usar como modelo</DropdownMenuItem>}</DropdownMenuContent>
    </DropdownMenu>
  );
}

/* O próximo evento ocupa a largura toda, por trás da barra: quanto falta, o que é e o crachá dele. */
function Capa({ e, largo, duplicar, juntos, escolher }: { e: Evento; largo: boolean; duplicar: () => void; juntos: Evento[]; escolher: (slug: string) => void }) {
  const { dados } = useDados(async () => (e.papel === 'monitor' ? [] : doEvento(e.slug).get<PorDia[]>('/org/inscritos/por-dia')), [e.slug, e.papel]);
  const { dados: capa } = useDados(async () => {
    const { ajustes } = await doEvento(e.slug).get<{ ajustes: { cracha?: CrachaSalvo } }>('/marca');
    const c = ajustes.cracha, proprio = c?.arte && (!c.modelo || c.modelo === 'proprio');
    return { slug: e.slug, arte: proprio ? { fundo: urlDaLogo(c.arte, e.slug), posicoes: c.posicoes } : {} };
  }, [e.slug]);
  const n = dias(hoje(), e.inicio);
  const vivo = e.fase === 'aovivo';
  return (
    <section style={corVars(e.cor)} className="relative isolate -mx-4 -mt-22 overflow-hidden rounded-b-[36px] bg-ev px-4 pt-22 text-ev-tinta sm:-mx-6 sm:rounded-b-[48px] sm:px-6">
      <FundoVivo cor={e.cor} />
      <CrachaVivo arte={{ ...arteDe(e), ...(capa?.slug === e.slug ? capa.arte : {}) }} anchor={largo ? 'right' : 'center'} size={largo ? 0.68 : 0.82} strapLength={largo ? 0.42 : 0.3} strapWidth={0.8} breeze={0} damping={0.7} className={largo ? 'absolute! inset-0' : 'relative! -mx-4 -mt-22 h-[430px]! w-auto!'} />
      <div className="pointer-events-none relative mx-auto flex max-w-[1320px] flex-col gap-8 pt-6 pb-10 sm:pb-14 lg:min-h-[600px] lg:flex-row lg:items-center lg:gap-10 lg:pt-10 [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
        {juntos.length > 1 && <Juntos eventos={juntos} atual={e.slug} escolher={escolher} />}
        <div className={cn('grid min-w-0 gap-9', juntos.length > 1 ? 'lg:w-[38%]' : 'lg:w-[56%]')}>
        <div>
          <p className="font-titulo leading-none font-semibold"><span className="text-[clamp(4.5rem,10vw,9rem)] leading-[0.8] tracking-[-0.06em] tabular-nums">{vivo ? <Counter value={e.numeros.credenciados} /> : n > 0 ? <Counter value={n} /> : 'Hoje'}</span>{(vivo || n > 0) && <span className="ml-3 text-3xl">{vivo ? 'chegaram' : n === 1 ? 'dia' : 'dias'}</span>}</p>
          <h2 className="mt-8 max-w-[17ch] text-[clamp(2.1rem,4vw,3.6rem)] leading-[1.02] tracking-[-0.035em] [overflow-wrap:anywhere]">{e.nome}</h2>
          <p className="mt-4 text-lg sm:text-xl">{periodo(e.inicio, e.fim)}{e.local && `, ${e.local}`}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3"><Button asChild size="lg" className="botao-foco"><a href={ir(e)}>{vivo ? 'Receber pessoas' : 'Abrir'}<ArrowRight /></a></Button>{e.situacao === 'publicado' && <Button size="lg" variant="ghost" className="vidro-cor h-13 rounded-full px-6 text-base text-inherit hover:bg-white/30 hover:text-inherit" onClick={() => copiar(e.url)}><Link2 />Copiar link</Button>}<Mais e={e} duplicar={duplicar} className="size-13 text-inherit hover:bg-white/20 hover:text-inherit" /></div>
        </div>
        {e.papel !== 'monitor' && !!dados?.length && e.numeros.inscritos > 0 && <div className="vidro-cor pointer-events-auto grid items-end gap-x-8 gap-y-3 rounded-[28px] p-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:p-6"><p className="text-lg leading-tight"><b className="block font-titulo text-5xl leading-none font-semibold tracking-tight tabular-nums">{e.numeros.inscritos}</b>{e.numeros.inscritos === 1 ? 'inscrito' : 'inscritos'}</p><div className="min-w-0 [&_[data-slot=chart]]:h-28"><Suspense fallback={<div className="h-28" />}><Curva itens={dados} total={e.numeros.inscritos} /></Suspense></div></div>}
        </div>
      </div>
    </section>
  );
}

const fase = (e: Evento) => { const n = dias(hoje(), e.inicio); return e.fase === 'aovivo' ? 'Acontecendo agora' : e.fase === 'rascunho' ? 'Rascunho' : n > 1 ? `Em ${n} dias` : n === 1 ? 'Amanhã' : 'Hoje'; };

/* Os outros eventos, em grade: a cor e a logo dizem qual é; embaixo, quando, onde e em que pé está. */
function Cartao({ e, duplicar }: { e: Evento; duplicar: () => void }) {
  const falta = e.fase === 'rascunho' && e.papel !== 'monitor' ? e.faltas.length : 0;
  return (
    <li style={corVars(e.cor)} className="group placa relative flex min-w-0 flex-col overflow-hidden p-0! transition-[translate,box-shadow] duration-300 focus-within:outline-3 focus-within:outline-ring hover:-translate-y-1 hover:shadow-xl">
      <div className="relative isolate flex h-32 max-sm:h-24 items-start justify-between p-4"><FundoVivo cor={e.cor} className="rounded-none" />
        <span className="flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-[15px] font-semibold text-[#141b2b]">{e.fase !== 'depois' && <span aria-hidden className={cn('size-2 rounded-full', e.fase === 'aovivo' ? 'animate-pulse bg-[#1f8a55]' : e.fase === 'rascunho' ? 'bg-[#d08a1d]' : 'bg-ev')} />}{fase(e)}</span>
        <Mais e={e} duplicar={duplicar} className="relative z-10 text-ev-tinta hover:bg-white/20 hover:text-ev-tinta" />
      </div>
      <Marca nome={e.nome} cor={e.cor} logo={logoDe(e)} className="relative -mt-10 ml-5 size-20 shadow-md" />
      <div className="flex flex-1 flex-col p-5 pt-4">
        <h3 className="line-clamp-2 text-xl leading-tight [overflow-wrap:anywhere]"><a href={ir(e)} className="outline-none after:absolute after:inset-0">{e.nome}</a></h3>
        <p className="mt-2 text-muted-foreground">{periodo(e.inicio, e.fim, e.inicio.slice(0, 4) !== hoje().slice(0, 4))}</p>
        <p className="mt-auto flex items-center justify-between gap-3 pt-5 font-semibold text-(--ev-forte)">{falta ? `Falta${falta > 1 ? 'm' : ''} ${conta(falta, 'passo', 'passos')}` : e.fase === 'rascunho' ? 'Pronto para publicar' : conta(e.numeros.inscritos, 'inscrito', 'inscritos')}<ArrowRight aria-hidden className="size-5 shrink-0 transition-transform group-hover:translate-x-1" /></p>
      </div>
    </li>
  );
}

/* Dois eventos no mesmo período: a lateral troca qual deles está na capa. */
function Juntos({ eventos, atual, escolher }: { eventos: Evento[]; atual: string; escolher: (slug: string) => void }) {
  return (
    <nav aria-label="Eventos no mesmo período" className="pointer-events-auto max-lg:-mx-4 max-lg:overflow-x-auto max-lg:px-4 max-lg:[scrollbar-width:none] lg:w-60 lg:shrink-0">
      <ul className="vidro-cor flex gap-1.5 rounded-[26px] p-2 max-lg:w-max lg:flex-col">{eventos.map((e) => (
        <li key={e.slug}><button type="button" aria-current={e.slug === atual || undefined} onClick={() => escolher(e.slug)} className="flex w-full items-center gap-3 rounded-[20px] p-2 pr-4 text-left outline-white transition-colors hover:bg-white/15 focus-visible:outline-3 aria-[current]:bg-white aria-[current]:text-[#141b2b] max-lg:max-w-60">
          <Marca nome={e.nome} cor={e.cor} logo={logoDe(e)} className="size-12" /><span className="min-w-0"><b className="block truncate font-semibold">{e.nome}</b><span className="block text-sm">{e.fase === 'aovivo' ? `${e.numeros.credenciados} chegaram` : periodo(e.inicio, e.fim, false)}</span></span></button></li>))}</ul>
    </nav>
  );
}

function Passado({ e, duplicar }: { e: Evento; duplicar: () => void }) {
  return (
    <li style={corVars(e.cor)} className="group relative flex items-center gap-4 rounded-2xl p-3 transition-colors focus-within:outline-3 focus-within:outline-ring hover:bg-secondary/60">
      <Marca nome={e.nome} cor={e.cor} logo={logoDe(e)} className="size-14" />
      <span className="min-w-0 flex-1"><h3 className="line-clamp-2 text-lg leading-tight"><a href={ir(e)} className="outline-none after:absolute after:inset-0">{e.nome}</a></h3><span className="text-[15px] text-muted-foreground">{periodo(e.inicio, e.fim)}{e.numeros.credenciados > 0 && `, ${conta(e.numeros.credenciados, 'pessoa', 'pessoas')}`}</span></span>
      <Mais e={e} duplicar={duplicar} className="relative z-10" />
    </li>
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
          try { const n = await api.post<Evento>(`/eventos/${e.slug}/duplicar`, { nome: nome.trim(), inicio: ini }); toast.success('Cópia criada como rascunho'); irPara(`${PAINEL}/${n.slug}/resumo`); } catch (y) { setErro(mensagem(y)); setIndo(false); }
        }}>
          <Campo rotulo="Nome"><Input required minLength={3} maxLength={120} value={nome} onChange={(x) => setNome(x.target.value)} className={entrada} /></Campo>
          <div><span className="mb-1.5 block text-[15px] font-semibold">Começa em</span><Dia rotulo="Começa em" valor={ini} mudar={setIni} /><span className="mt-1.5 block text-sm text-muted-foreground">Vai ser {periodo(ini, fim)}.</span></div>
          <p role="alert" className="font-medium text-destructive empty:hidden">{erro}</p>
        </form>
        <DialogFooter><Button form="duplicar" disabled={indo}>Criar rascunho</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type PropsCasca = { p: Plataforma; sobre?: boolean; titulo?: string; children: ReactNode };
export function MeusEventos({ p, Casca }: { p: Plataforma; Casca: ComponentType<PropsCasca> }) {
  const { dados, erro, recarregar } = useDados(() => api.get<Evento[]>('/eventos'), []);
  const [copia, setCopia] = useState<Evento | null>(null);
  const largo = useLargo();
  useEffect(() => { document.title = 'Meus eventos'; }, []);
  const { ativos, passados } = useMemo(() => {
    const peso = { aovivo: 0, antes: 1, rascunho: 1, depois: 2 };
    return { ativos: (dados || []).filter((e) => e.fase !== 'depois').sort((a, b) => peso[a.fase] - peso[b.fase] || a.inicio.localeCompare(b.inicio)), passados: (dados || []).filter((e) => e.fase === 'depois').sort((a, b) => b.inicio.localeCompare(a.inicio)) };
  }, [dados]);
  const todos = useMemo(() => [...ativos, ...passados], [ativos, passados]);
  const [naCapa, setNaCapa] = useState('');
  // Ao vivo juntos ou, antes disso, marcados para os mesmos dias do próximo.
  const juntos = useMemo(() => { const [a] = ativos; if (!a) return []; return ativos.filter((e) => (a.fase === 'aovivo' ? e.fase === 'aovivo' : e.fase === 'antes' && a.fase === 'antes' && e.inicio <= a.fim && e.fim >= a.inicio)); }, [ativos]);
  const frente = juntos.find((e) => e.slug === naCapa) || ativos[0];
  const outros = ativos.filter((e) => e !== frente && !juntos.includes(e));
  useCorDaPagina(frente?.cor || (dados && !dados.length ? '#0b6b57' : null));
  if (erro) return <Casca p={p}><Falhou erro={erro} denovo={recarregar} /></Casca>;
  if (!dados) return <Casca p={p}><Abrindo /></Casca>;
  if (!dados.length) return <Casca p={p} sobre><main className="relative isolate -mx-4 -mt-22 grid min-h-dvh content-end overflow-hidden bg-ev p-6 text-ev-tinta sm:-mx-6 sm:p-12 lg:content-center"><FundoVivo cor="#0b6b57" /><CrachaVivo arte={{ cor: '#0b6b57', evento: 'Seu evento', data: 'Em breve', pessoa: '', retrato: null, marca: '' }} anchor={largo ? 'right' : 'center'} size={largo ? 0.62 : 0.5} strapLength={0.3} className="absolute! inset-0" /><div className="pointer-events-none relative mx-auto w-full max-w-[1320px]"><h1 className="max-w-[11ch] text-[clamp(2.8rem,7vw,6rem)] leading-[0.96] tracking-[-0.045em]">Qual vai ser o primeiro?</h1>{p.podeCriar && <Button asChild size="lg" className="botao-foco pointer-events-auto mt-9"><a href={`${PAINEL}/novo`}><Plus />Criar evento</a></Button>}</div></main></Casca>;
  return (
    <Casca p={p} sobre={!!frente} titulo="Meus eventos">
      <main className="pb-20">
        {frente && <Capa key={frente.slug} e={frente} largo={largo} duplicar={() => setCopia(frente)} juntos={juntos} escolher={setNaCapa} />}
        <div className="mx-auto max-w-[1320px]">
          {(outros.length > 0 || !frente || p.podeCriar) && <section aria-label="Outros eventos" className="pt-10"><ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,270px),1fr))] gap-5">
            {outros.map((e) => <Cartao key={e.slug} e={e} duplicar={() => setCopia(e)} />)}
            {p.podeCriar && <li className="flex min-h-40"><a href={`${PAINEL}/novo`} className="group flex w-full flex-col items-center justify-center gap-3 rounded-[26px] border-2 border-dashed border-[#97a2b5] text-lg font-semibold outline-ring transition-colors hover:border-foreground hover:bg-white/60 focus-visible:outline-3"><Plus className="size-9 transition-transform duration-300 group-hover:rotate-90" />Criar evento</a></li>}
          </ul></section>}
          <div className={cn('mt-12 grid items-start gap-6', passados.length > 0 && 'xl:grid-cols-[minmax(0,1fr)_380px]')}>
            <section id="calendario" aria-label="Calendário" className="placa min-h-96 scroll-mt-24 p-3 sm:p-6"><Suspense fallback={<Abrindo />}><Calendario eventos={todos} href={ir} /></Suspense></section>
            {passados.length > 0 && <section id="passados" className="placa scroll-mt-24 p-4"><h2 className="px-3 pt-2 pb-2 text-xl">Já aconteceram</h2><ul className="grid gap-1">{passados.map((e) => <Passado key={e.slug} e={e} duplicar={() => setCopia(e)} />)}</ul></section>}
          </div>
        </div>
        {copia && <Duplicar e={copia} fechar={() => setCopia(null)} />}
      </main>
    </Casca>
  );
}
