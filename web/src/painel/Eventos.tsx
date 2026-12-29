/* Meus eventos (cada um é um ingresso com canhoto) e a criação, com o crachá mudando ao lado. */
import { CopyPlus, Link2, MoreHorizontal, Plus } from 'lucide-react';
import { useEffect, useRef, useState, type ComponentType, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { api, corVars, enderecoCurto, mensagem, useDados, type Evento, type Plataforma } from '@/lib/api';
import { conta, diaDe, dias, hoje, mesCurto, periodo, somaDias } from '@/lib/datas';
import { Cracha } from '@/lib/cracha';
import { cn } from '@/lib/utils';
import { Abrindo, Campo, Escolha, Falhou, Periodo, copiar, entrada, faseTexto } from './pecas';

function Ingresso({ e, duplicar }: { e: Evento; duplicar: () => void }) {
  const passou = e.fase === 'depois';
  const lado = e.fase === 'rascunho' ? (e.faltas.length ? `${conta(e.faltas.length, 'item', 'itens')} para publicar` : 'Pronto para publicar') : `${conta(e.numeros.inscritos, 'inscrição', 'inscrições')}, ${conta(e.numeros.atividades, 'atividade', 'atividades')}`;
  return (
    <li style={corVars(e.cor)} className="group relative drop-shadow-[0_10px_18px_#141b2b1c]">
      <div className={cn('grid grid-cols-[92px_minmax(0,1fr)] rounded-2xl bg-white transition-transform duration-200 group-hover:-translate-y-0.5 sm:grid-cols-[132px_minmax(0,1fr)]',
        '[mask:radial-gradient(circle_10px_at_92px_0,#0000_97%,#000)_top/100%_51%_no-repeat,radial-gradient(circle_10px_at_92px_100%,#0000_97%,#000)_bottom/100%_51%_no-repeat] sm:[mask:radial-gradient(circle_10px_at_132px_0,#0000_97%,#000)_top/100%_51%_no-repeat,radial-gradient(circle_10px_at_132px_100%,#0000_97%,#000)_bottom/100%_51%_no-repeat]')}>
        <p aria-hidden className={cn('grid content-center border-r-2 border-dotted border-white text-center font-titulo leading-none', passou ? 'bg-secondary text-muted-foreground' : e.fase === 'rascunho' ? 'border-ev bg-[color-mix(in_srgb,var(--ev)_9%,white)]' : 'bg-ev text-ev-tinta')}>
          <b className={cn('font-semibold tracking-tighter', passou ? 'text-3xl' : 'text-4xl sm:text-[56px]')}>{diaDe(e.inicio)}</b><span className="mt-1 text-lg">{mesCurto(e.inicio)}</span>
        </p>
        <div className={cn('flex min-w-0 flex-wrap items-center gap-x-6 gap-y-2 pr-14 pl-5 sm:pl-7', passou ? 'py-4' : 'py-5 sm:min-h-36')}>
          <div className="min-w-0 flex-1 basis-72">
            <h2 className={cn('leading-tight [overflow-wrap:anywhere]', passou ? 'text-lg' : 'text-xl sm:text-2xl')}>
              <a href={`#/${e.slug}/${e.fase === 'aovivo' ? 'dia' : 'resumo'}`} className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-3 focus-visible:after:outline-ring">{e.nome}</a></h2>
            <p className="mt-1.5">{periodo(e.inicio, e.fim, passou)}{e.local && `, ${e.local}`}</p>
            {!passou && <p className="mt-0.5 truncate text-[15px] text-muted-foreground">{enderecoCurto(e.url)}</p>}
          </div>
          <p className="sm:text-right"><b className="block font-titulo font-semibold">{faseTexto(e)}</b><span className="text-[15px] text-muted-foreground">{lado}</span></p>
        </div>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Ações de ${e.nome}`} className="absolute top-3 right-3"><MoreHorizontal /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => copiar(e.url)}><Link2 />Copiar link</DropdownMenuItem><DropdownMenuItem onSelect={duplicar}><CopyPlus />Usar como modelo</DropdownMenuItem></DropdownMenuContent>
      </DropdownMenu>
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
        <DialogHeader><DialogTitle className="text-xl">Novo evento a partir deste</DialogTitle><DialogDescription className="text-base">Leva aparência, formulário e atividades, com as datas ajustadas. Pessoas e presenças não vão junto.</DialogDescription></DialogHeader>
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
  const criar = p.podeCriar && <Button asChild size="lg" className="h-11 rounded-xl"><a href="#/novo"><Plus />Criar evento</a></Button>;
  if (!dados.length) return <main className="max-w-xl pt-[12vh]"><h1 className="text-4xl leading-[1.1] tracking-tight">Seu primeiro evento começa pelo nome e pela data</h1><p className="mt-4 mb-7 text-lg">Ele nasce como rascunho, com um link só seu. Programação, inscrição e aparência você ajusta depois.</p>{criar}</main>;
  return (
    <main className="mx-auto max-w-5xl pt-6 pb-20">
      <div className="mb-7 flex items-center justify-between gap-4"><h1 className="text-3xl tracking-tight sm:text-[40px]">Meus eventos</h1>{criar}</div>
      {ativos.length ? <ul className="grid gap-4">{ativos.map((e) => <Ingresso key={e.slug} e={e} duplicar={() => setCopia(e)} />)}</ul> : <p className="py-8 text-muted-foreground">Nenhum evento marcado. Crie um novo ou use um que já passou como modelo.</p>}
      {passados.length > 0 && <><h2 className="mt-12 mb-4 text-xl">Já aconteceram</h2><ul className="grid gap-3">{passados.map((e) => <Ingresso key={e.slug} e={e} duplicar={() => setCopia(e)} />)}</ul></>}
      {copia && <Duplicar e={copia} fechar={() => setCopia(null)} />}
    </main>
  );
}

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
  const criar = async (x: FormEvent) => {
    x.preventDefault();
    if (nome.trim().length < 3) { setErro('Dê um nome ao evento, com pelo menos 3 letras.'); return campoNome.current?.focus(); }
    if (livre && !livre.ok) return setErro(livre.motivo);
    setIndo(true); setErro('');
    try { const n = await api.post<Evento>('/eventos', { nome: nome.trim(), ...data, modalidade, local: modalidade === 'online' ? '' : local.trim(), cor, slug: slug || undefined }); location.hash = `#/${n.slug}/resumo`; } catch (y) { setErro(mensagem(y)); setIndo(false); }
  };
  return (
    <div style={corVars(cor)}><Casca p={p} voltar>
      <main className="mx-auto grid max-w-5xl gap-10 pt-6 pb-20 lg:grid-cols-[minmax(0,1fr)_330px] lg:gap-16">
        <form onSubmit={criar} noValidate className="placa grid gap-6 p-6 sm:p-9">
          <h1 className="text-3xl tracking-tight sm:text-4xl">Novo evento</h1>
          <Campo rotulo="Como ele se chama?"><Input ref={campoNome} value={nome} onChange={(x) => setNome(x.target.value)} maxLength={120} autoComplete="off" placeholder="Semana de Química do Alto Oeste" className="h-14 bg-white font-titulo text-xl md:text-xl" /></Campo>
          <div><span className="mb-1.5 block text-[15px] font-semibold">Quando?</span><Periodo {...data} mudar={(inicio, fim) => setData({ inicio, fim })} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><span className="mb-1.5 block text-[15px] font-semibold">Formato</span><Escolha rotulo="Formato" valor={modalidade} mudar={setModalidade} opcoes={[['presencial', 'Presencial'], ['online', 'On-line'], ['hibrido', 'Presencial e on-line']]} /></div>
            {modalidade !== 'online' && <Campo rotulo="Local"><Input value={local} onChange={(x) => setLocal(x.target.value)} maxLength={160} placeholder="Pode decidir depois" className={entrada} /></Campo>}
          </div>
          <Campo rotulo="Endereço na internet" erro={livre && !livre.ok ? livre.motivo : undefined} nota={livre?.ok ? 'Livre. Dá para ligar um domínio seu depois.' : 'Sai do nome. Dá para ligar um domínio seu depois.'}>
            <span className="flex h-11 items-center rounded-lg border border-input bg-white pl-3 focus-within:ring-3 focus-within:ring-ring/50"><span className="shrink-0 text-muted-foreground max-sm:max-w-[45%] max-sm:truncate">{base}/e/</span>
              <input value={slug} onChange={(x) => { setMexeu(true); setSlug(x.target.value.toLowerCase()); }} maxLength={40} autoCapitalize="none" spellCheck={false} className="h-full min-w-0 flex-1 bg-transparent font-medium outline-none" /></span>
          </Campo>
          {livre && !livre.ok && <Button type="button" variant="outline" className="-mt-3 w-fit" onClick={() => setSlug(livre.sugestao)}>Usar {livre.sugestao}</Button>}
          <div><span className="mb-2.5 block text-[15px] font-semibold">Cor</span><Cores cor={cor} mudar={setCor} /></div>
          <div><p role="alert" className="mb-3 font-medium text-destructive empty:hidden">{erro}</p><Button size="lg" disabled={indo} className="h-12 rounded-xl px-7 text-base">Criar rascunho</Button></div>
        </form>
        <aside aria-label="Como fica o crachá" className="justify-self-center max-lg:hidden"><div className="sticky top-0 -mt-20 grid justify-items-center"><div aria-hidden className="h-44 w-6 bg-ev [clip-path:polygon(0_0,100%_0,100%_100%,50%_92%,0_100%)]" /><div className="-mt-1.5 w-72"><Cracha nome={nome.trim() || 'Seu evento'} linha={periodo(data.inicio, data.fim)} /></div></div></aside>
      </main>
    </Casca></div>
  );
}
