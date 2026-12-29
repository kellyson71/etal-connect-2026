/* Meus eventos (o próximo em destaque, o resto em linhas) e a criação, uma pergunta por vez, com o crachá mudando ao lado. */
import { Check, CopyPlus, Link2, MapPin, MoreHorizontal, Plus, Shuffle, Users, Video } from 'lucide-react';
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Capa } from '@/components/Paisagem';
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

/* Cada evento é uma capa com a paisagem na cor dele; o vidro embaixo diz o que é e quando. */
function Cartao({ e, duplicar }: { e: Evento; duplicar: () => void }) {
  const n = dias(hoje(), e.inicio);
  const gente = e.fase === 'aovivo' ? e.numeros.credenciados : e.numeros.inscritos;
  return (
    <li style={corVars(e.cor)} className="group relative isolate flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-[28px] shadow-[0_24px_44px_-28px_#141b2b99] transition duration-300 focus-within:outline-3 focus-within:outline-offset-3 focus-within:outline-ring hover:-translate-y-1 max-sm:aspect-[1/1]">
      <Capa slug={e.slug} className="absolute inset-0 -z-10 transition-transform duration-700 ease-out group-hover:scale-105" />
      <span className="absolute top-4 left-4 rounded-full bg-black/35 px-3.5 py-1.5 text-[15px] font-semibold text-white backdrop-blur-md">{e.fase === 'aovivo' && <i className="mr-2 inline-block size-2 rounded-full bg-[#6ff0a4]" />}{e.fase === 'antes' && n > 1 ? `Em ${n} dias` : faseTexto(e)}</span>
      <div className="m-2.5 rounded-[20px] bg-white/72 px-4 py-3.5 shadow-[inset_0_1px_0_#fff] backdrop-blur-xl backdrop-saturate-150">
        <h3 className="line-clamp-3 text-xl leading-[1.15] tracking-tight [overflow-wrap:anywhere]"><a href={ir(e)} className="outline-none after:absolute after:inset-0">{e.nome}</a></h3>
        <p className="mt-1.5 flex items-center justify-between gap-3 text-[15px] text-[#333d50]"><span className="truncate">{periodo(e.inicio, e.fim)}</span>{gente > 0 && <span className="flex items-center gap-1.5 font-semibold tabular-nums" aria-label={conta(gente, 'pessoa', 'pessoas')}><Users aria-hidden className="size-4" />{gente}</span>}</p>
      </div>
      <Mais e={e} duplicar={duplicar} className="top-3 right-3 z-10 bg-black/35 text-white backdrop-blur-md hover:bg-black/50 hover:text-white" />
    </li>
  );
}

function Passado({ e, duplicar }: { e: Evento; duplicar: () => void }) {
  return (
    <li style={corVars(e.cor)} className="group relative flex items-center gap-4 rounded-2xl p-2 pr-14 transition-colors focus-within:outline-3 focus-within:outline-ring hover:bg-white">
      <span className="relative size-16 shrink-0 overflow-hidden rounded-xl"><Capa slug={e.slug} className="absolute inset-0" /></span>
      <span className="min-w-0"><h3 className="truncate text-lg"><a href={ir(e)} className="outline-none after:absolute after:inset-0">{e.nome}</a></h3><span className="text-[15px] text-muted-foreground">{periodo(e.inicio, e.fim)}{e.numeros.credenciados > 0 && `, ${conta(e.numeros.credenciados, 'pessoa', 'pessoas')}`}</span></span>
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
  if (!dados.length) return <main className="grid min-h-[70vh] place-content-center justify-items-center text-center"><div style={corVars('#22386f')} className="mb-8 w-52 -rotate-6"><Cracha nome="Seu evento" linha="Em breve" /></div><h1 className="max-w-[14ch] text-[clamp(2.2rem,6vw,4rem)] leading-[1.02] tracking-[-0.03em]">Qual vai ser o primeiro?</h1>{p.podeCriar && <Button asChild size="lg" className="mt-7 h-12 rounded-full px-6 text-base"><a href="#/novo"><Plus />Criar evento</a></Button>}</main>;
  return (
    <main className="mx-auto max-w-6xl pt-6 pb-20 sm:pt-10">
      <h1 className="mb-6 text-4xl tracking-[-0.03em]">Meus eventos</h1>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {ativos.map((e) => <Cartao key={e.slug} e={e} duplicar={() => setCopia(e)} />)}
        {p.podeCriar && <li className="flex"><a href="#/novo" className="group flex min-h-24 flex-1 flex-col items-center justify-center gap-4 rounded-[28px] bg-white/55 text-lg font-semibold shadow-[inset_0_0_0_1px_#fff] outline-ring transition-colors hover:bg-white focus-visible:outline-3 max-sm:flex-row"><span className="grid size-14 place-items-center rounded-full bg-foreground text-background transition-transform duration-300 group-hover:rotate-90 max-sm:size-11"><Plus className="size-6" /></span>Criar evento</a></li>}
      </ul>
      {passados.length > 0 && <><h2 className="mt-12 mb-4 text-xl tracking-tight">Já aconteceram</h2><ul className="-mx-2 grid gap-1 lg:grid-cols-2">{passados.map((e) => <Passado key={e.slug} e={e} duplicar={() => setCopia(e)} />)}</ul></>}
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
