/* Meus eventos (o próximo em destaque, o resto em linhas) e a criação, uma pergunta por vez, com o crachá mudando ao lado. */
import { Check, CopyPlus, Link2, MapPin, MoreHorizontal, Plus, Shuffle, Video } from 'lucide-react';
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { toast } from 'sonner';
import CountUp from '@/components/bits/CountUp';
import Stepper, { Step } from '@/components/bits/Stepper';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { api, corVars, mensagem, useDados, type Evento, type Plataforma } from '@/lib/api';
import { conta, diaDe, dias, hoje, mesCurto, periodo, somaDias } from '@/lib/datas';
import { Cracha } from '@/lib/cracha';
import { cn } from '@/lib/utils';
import { useCorDaPagina } from './App';
import { Abrindo, Campo, Falhou, Periodo, copiar, entrada, faseTexto } from './pecas';

const ir = (e: Evento) => `#/${e.slug}/${e.fase === 'aovivo' ? 'dia' : 'resumo'}`;
function Mais({ e, duplicar, className }: { e: Evento; duplicar: () => void; className?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Ações de ${e.nome}`} className={cn('absolute rounded-full', className)}><MoreHorizontal /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => copiar(e.url)}><Link2 />Copiar link</DropdownMenuItem>{e.papel !== 'monitor' && <DropdownMenuItem onSelect={duplicar}><CopyPlus />Usar como modelo</DropdownMenuItem>}</DropdownMenuContent>
    </DropdownMenu>
  );
}

/* O próximo evento é o que importa ao abrir o painel: ganha a tela. */
function Proximo({ e, duplicar }: { e: Evento; duplicar: () => void }) {
  const n = dias(hoje(), e.inicio);
  const [numero, rotulo] = e.fase === 'aovivo' ? [e.numeros.credenciados, e.numeros.credenciados === 1 ? 'chegou' : 'chegaram'] : e.fase === 'rascunho' ? [null, ''] : [e.numeros.inscritos, e.numeros.inscritos === 1 ? 'inscrito' : 'inscritos'];
  return (
    <article style={corVars(e.cor)} className="foco group flex min-h-80 flex-col justify-between gap-10 p-7 transition-transform duration-300 hover:-translate-y-1 sm:p-10">
      <p className="vidro-cor w-fit rounded-full px-4 py-1.5 font-semibold">{e.fase === 'antes' && n > 1 ? `Em ${n} dias` : faseTexto(e)}</p>
      <div className="flex items-end justify-between gap-x-10 gap-y-6 max-sm:flex-col max-sm:items-start">
        <div className="min-w-0"><h2 className="max-w-[18ch] text-[clamp(2rem,5vw,3.6rem)] leading-[1.02] tracking-[-0.03em] [overflow-wrap:anywhere]"><a href={ir(e)} className="outline-none after:absolute after:inset-0 after:rounded-[28px] focus-visible:after:outline-4 focus-visible:after:-outline-offset-6 focus-visible:after:outline-current">{e.nome}</a></h2>
          <p className="mt-3 text-lg opacity-90">{periodo(e.inicio, e.fim, false)}{e.local && `, ${e.local}`}</p></div>
        {numero !== null && <p className="shrink-0 sm:text-right"><CountUp to={numero} duration={1} separator="." className="font-titulo text-7xl leading-none font-semibold tracking-[-0.05em] tabular-nums" /><span className="mt-1 block text-lg font-medium">{rotulo}</span></p>}
      </div>
      <Mais e={e} duplicar={duplicar} className="top-6 right-6 text-inherit hover:bg-white/20 hover:text-inherit" />
    </article>
  );
}

function Linha({ e, duplicar }: { e: Evento; duplicar: () => void }) {
  const passou = e.fase === 'depois';
  return (
    <li style={corVars(e.cor)} className="group relative flex min-h-22 items-center gap-5 rounded-2xl pr-14 pl-3 transition-colors hover:bg-white">
      <span aria-hidden className={cn('grid size-16 shrink-0 content-center rounded-2xl text-center font-titulo leading-none', passou ? 'bg-secondary text-muted-foreground' : 'bg-ev text-ev-tinta')}><b className="text-2xl font-semibold tracking-tight">{diaDe(e.inicio)}</b><span className="mt-0.5 text-sm">{mesCurto(e.inicio)}</span></span>
      <h3 className={cn('min-w-0 flex-1 text-lg leading-tight [overflow-wrap:anywhere]', passou ? 'font-medium text-muted-foreground' : 'sm:text-xl')}><a href={ir(e)} className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-3 focus-visible:after:outline-ring">{e.nome}</a></h3>
      <span className={cn('shrink-0 text-[15px] max-sm:hidden', e.fase === 'rascunho' ? 'rounded-full bg-[#fdeccd] px-3 py-1 font-medium text-[#6f3c00]' : 'text-muted-foreground')}>{passou ? conta(e.numeros.credenciados, 'pessoa veio', 'pessoas vieram') : faseTexto(e)}</span>
      <Mais e={e} duplicar={duplicar} className="top-1/2 right-2 -translate-y-1/2" />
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
  const criar = p.podeCriar && <Button asChild size="lg" className="h-12 rounded-full px-6 text-base"><a href="#/novo"><Plus />Criar evento</a></Button>;
  if (!dados.length) return <main className="grid min-h-[70vh] place-content-center justify-items-center text-center"><div style={corVars('#22386f')} className="mb-8 w-52 -rotate-6"><Cracha nome="Seu evento" linha="Em breve" /></div><h1 className="max-w-[14ch] text-[clamp(2.2rem,6vw,4rem)] leading-[1.02] tracking-[-0.03em]">Qual vai ser o primeiro?</h1><div className="mt-7">{criar}</div></main>;
  const [prox, ...outros] = ativos;
  return (
    <main className="mx-auto max-w-5xl pt-4 pb-20">
      <div className="mb-5 flex items-center justify-between gap-4"><h1 className="text-2xl tracking-tight">Meus eventos</h1>{criar}</div>
      {prox && <Proximo e={prox} duplicar={() => setCopia(prox)} />}
      {outros.length > 0 && <ul className="mt-5 grid gap-1">{outros.map((e) => <Linha key={e.slug} e={e} duplicar={() => setCopia(e)} />)}</ul>}
      {passados.length > 0 && <><h2 className="mt-10 mb-2 px-3 font-sans text-base font-semibold text-muted-foreground">Já aconteceram</h2><ul className="grid gap-1">{passados.map((e) => <Linha key={e.slug} e={e} duplicar={() => setCopia(e)} />)}</ul></>}
      {copia && <Duplicar e={copia} fechar={() => setCopia(null)} />}
    </main>
  );
}

const Pergunta = ({ children }: { children: ReactNode }) => <h2 className="mb-6 text-[clamp(1.9rem,4.5vw,3rem)] leading-[1.05] tracking-[-0.03em]">{children}</h2>;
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
  const [passo, setPasso] = useState(1);
  const curto = nome.trim().length < 3;
  useEffect(() => { if (passo === 1) campoNome.current?.focus(); setErro(''); }, [passo]);
  const criar = async () => {
    if (livre && !livre.ok) return setErro(livre.motivo);
    setIndo(true); setErro('');
    try { const n = await api.post<Evento>('/eventos', { nome: nome.trim(), ...data, modalidade, local: modalidade === 'online' ? '' : local.trim(), cor, slug: slug || undefined }); location.hash = `#/${n.slug}/resumo`; } catch (y) { setErro(mensagem(y)); setIndo(false); }
  };
  useCorDaPagina(cor);
  return (
    <div style={corVars(cor)}><Casca p={p} voltar>
      <main className="mx-auto grid max-w-5xl items-center gap-10 pt-8 pb-20 lg:min-h-[76vh] lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-20">
        <h1 className="sr-only">Novo evento</h1>
        <div onKeyDown={(x) => { if (x.key === 'Enter' && x.target instanceof HTMLInputElement && x.target.type === 'text') { x.preventDefault(); if (passo === 3) criar(); else if (!curto) setPasso(passo + 1); } }}>
          <Stepper step={passo} onStepChange={setPasso} onFinalStepCompleted={criar} linear indicator="bars" theme="light" frame={false} accentColor={cor} width="100%"
            backButtonText="Voltar" nextButtonText="Continuar" completeButtonText="Criar evento" contentClassName="pt-6" nextButtonProps={{ disabled: curto || indo, className: 'h-13! rounded-full! px-7! text-base!' }} backButtonProps={{ className: 'h-13! rounded-full! text-base!' }}>
            <Step title="Nome"><Pergunta>Como ele se chama?</Pergunta>
              <Input ref={campoNome} aria-label="Nome do evento" value={nome} onChange={(x) => setNome(x.target.value)} maxLength={120} autoComplete="off" placeholder="Semana de Química" className="h-18 rounded-2xl border-0 bg-white px-6 font-titulo text-2xl shadow-sm md:text-2xl" /></Step>
            <Step title="Quando e onde"><Pergunta>Quando e onde?</Pergunta>
              <div className="grid gap-3"><Periodo {...data} mudar={(inicio, fim) => setData({ inicio, fim })} className="h-15 rounded-2xl border-0 px-5 text-lg shadow-sm" />
                <ToggleGroup type="single" value={modalidade} onValueChange={(v) => v && setModalidade(v)} aria-label="Formato" spacing={2} className="grid w-full grid-cols-3">
                  {([['presencial', 'Presencial', MapPin], ['online', 'On-line', Video], ['hibrido', 'Os dois', Shuffle]] as const).map(([k, x, Ic]) => <ToggleGroupItem key={k} value={k} className="h-22 flex-col gap-2 rounded-2xl bg-white text-base shadow-sm data-[state=on]:bg-ev data-[state=on]:text-ev-tinta [&_svg]:size-6"><Ic aria-hidden />{x}</ToggleGroupItem>)}
                </ToggleGroup>
                {modalidade !== 'online' && <Input aria-label="Local" value={local} onChange={(x) => setLocal(x.target.value)} maxLength={160} placeholder="Local, se já souber" className="h-15 rounded-2xl border-0 bg-white px-5 text-lg shadow-sm md:text-lg" />}</div></Step>
            <Step title="Aparência"><Pergunta>Com que cara?</Pergunta>
              <Cores cor={cor} mudar={setCor} />
              <label className="mt-6 flex h-15 items-center rounded-2xl bg-white pl-5 text-lg shadow-sm focus-within:outline-3 focus-within:outline-ring"><span className="shrink-0 text-muted-foreground max-sm:max-w-[45%] max-sm:truncate">{base}/e/</span>
                <input aria-label="Endereço na internet" value={slug} onChange={(x) => { setMexeu(true); setSlug(x.target.value.toLowerCase()); }} maxLength={40} autoCapitalize="none" spellCheck={false} className="h-full min-w-0 flex-1 bg-transparent font-semibold outline-none" />{livre?.ok && <Check className="mr-5 size-5 shrink-0 text-[#17653f]" aria-label="Livre" />}</label>
              {livre && !livre.ok && <p className="mt-2 flex flex-wrap items-center gap-3 font-medium text-destructive">{livre.motivo}<Button type="button" variant="outline" size="sm" className="text-foreground" onClick={() => setSlug(livre.sugestao)}>Usar {livre.sugestao}</Button></p>}</Step>
          </Stepper>
          <p role="alert" className="mt-4 font-medium text-destructive empty:hidden">{erro}</p>
        </div>
        <aside aria-label="Como fica o crachá" className="grid justify-items-center max-lg:hidden"><div aria-hidden className="h-24 w-6 bg-ev [clip-path:polygon(0_0,100%_0,100%_100%,50%_92%,0_100%)]" /><div className="-mt-1.5 w-72"><Cracha nome={nome.trim() || 'Seu evento'} linha={periodo(data.inicio, data.fim)} /></div></aside>
      </main>
    </Casca></div>
  );
}
