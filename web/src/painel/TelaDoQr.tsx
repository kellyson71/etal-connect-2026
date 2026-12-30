/* A tela do QR: no telão, no computador da recepção ou no celular da equipe. O QR troca sozinho, sem avisar. */
import { Camera, ChevronLeft, ChevronsUpDown, Maximize2, Minimize2, QrCode, SlidersHorizontal, TicketCheck } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { FundoVivo } from '@/components/FundoVivo';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { doEvento, useDados, type Api } from '@/lib/api';
import { corDeTela } from '@/lib/cor';
import { dataLonga, hoje } from '@/lib/datas';
import { Marca, urlDaLogo } from '@/lib/marca';
import { PAINEL } from '@/lib/rota';
import { cn } from '@/lib/utils';
import { useCorDaPagina } from './App';
import { FotoDaAtividade, quemApresenta, type AtividadeCurta } from './FotoDaAtividade';
import { LerCracha } from './LerCracha';
import { ModoDaPresenca, type Modo, type Regras } from './ModoDaPresenca';

type Sala = { evento: { nome: string; sigla: string; cor: string; logo: string | null; slug: string }; regras: Regras; monitorLe: boolean; podeMudar: boolean; equipe: boolean; atividades: AtividadeCurta[] };
type Telao = { modo: Modo; passo: number; agora: number; qrs: { janela: number | null; url: string }[] };
const relogio = () => new Date().toTimeString().slice(0, 5);

/* A API manda os QRs dos próximos minutos: se a internet cair, a tela segue trocando pelo relógio do servidor. */
function useQr(ev: Api, atividade: string | null, regras?: Regras) {
  const [qr, setQr] = useState<{ de: string | null; url: string } | null>(null);
  const [parado, setParado] = useState(false);
  useEffect(() => {
    if (!regras || regras.qr === 'cracha') return;
    let vivo = true;
    let d: Telao | null = null;
    let desvio = 0;
    let buscando = false;
    let tentar = 0;
    const quadro = () => {
      if (!d) return;
      const j = Math.floor((Date.now() + desvio) / 1000 / d.passo);
      const x = d.modo === 'fixo' ? d.qrs[0] : d.qrs.find((k) => k.janela === j);
      setQr(x ? { de: atividade, url: x.url } : null);
      setParado(!x);
      if (!x && Date.now() > tentar) buscar();
    };
    const buscar = async () => {
      if (buscando) return;
      buscando = true;
      tentar = Date.now() + 5000;
      try {
        const t = await ev.get<Telao>(`/sala/telao${atividade ? `?atividade=${encodeURIComponent(atividade)}` : ''}`);
        if (!vivo) return;
        d = t;
        desvio = t.agora - Date.now();
        quadro();
      } catch { if (vivo && !d) setParado(true); } finally { buscando = false; }
    };
    buscar();
    const a = setInterval(() => (d ? quadro() : Date.now() > tentar && buscar()), 400);
    const b = setInterval(buscar, 60_000);
    const volta = () => document.visibilityState === 'visible' && buscar();
    document.addEventListener('visibilitychange', volta);
    return () => { vivo = false; clearInterval(a); clearInterval(b); document.removeEventListener('visibilitychange', volta); };
  }, [ev, atividade, regras]);
  return { url: qr?.de === atividade ? qr.url : null, parado };
}

/* A tela não apaga enquanto mostra o QR. */
function useAcesa() {
  useEffect(() => {
    let trava: WakeLockSentinel | null = null;
    let vivo = true;
    const pedir = async () => {
      if (document.visibilityState !== 'visible') return;
      const t = await navigator.wakeLock?.request('screen').catch(() => null);
      if (vivo) trava = t || null; else t?.release();
    };
    pedir();
    document.addEventListener('visibilitychange', pedir);
    return () => { vivo = false; trava?.release(); document.removeEventListener('visibilitychange', pedir); };
  }, []);
}

function Desenho({ url, parado }: { url: string | null; parado: boolean }) {
  const [svg, setSvg] = useState('');
  useEffect(() => { let vale = true; if (!url) { setSvg(''); return; } QRCode.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'L', color: { dark: '#0f1626', light: '#ffffff' } }).then((s) => vale && setSvg(s)); return () => { vale = false; }; }, [url]);
  return <div className="grid size-full place-items-center rounded-[2.25rem] bg-white p-[6%] shadow-2xl">
    {svg ? <div role="img" aria-label="QR Code" data-url={url} className="size-full [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} /> : parado ? <p role="alert" className="text-center text-xl font-medium text-[#141b2b]">Sem internet. Tentando de novo…</p> : <QrCode aria-hidden className="abrindo size-1/3 text-[#141b2b22]" />}
  </div>;
}

function Trocar({ s, sel, mudar, className }: { s: Sala; sel: string | null; mudar: (id: string | null) => void; className?: string }) {
  const grupos = useMemo(() => {
    const [h, t] = [hoje(), relogio()];
    const g = new Map<string, AtividadeCurta[]>();
    const por = (k: string, a: AtividadeCurta) => g.set(k, [...(g.get(k) || []), a]);
    const vivas = s.atividades.filter((a) => a.date === h && a.time <= t && t < a.end);
    vivas.forEach((a) => por('Agora', a));
    s.atividades.filter((a) => !vivas.includes(a) && (a.date > h || (a.date === h && a.time > t))).forEach((a) => por(a.date === h ? 'Hoje' : dataLonga(a.date), a));
    s.atividades.filter((a) => a.date < h || (a.date === h && a.end <= t)).forEach((a) => por('Já passou', a));
    return [...g];
  }, [s]);
  const item = 'min-h-16 cursor-pointer gap-3 rounded-2xl px-2.5 py-2 text-base data-[selected=true]:bg-secondary aria-[current]:bg-[color-mix(in_srgb,var(--ev)_15%,white)]!';
  /* A lista abre já na atividade que está na tela. */
  const valorDe = (a?: AtividadeCurta) => (a ? `${a.title} ${a.room || ''} ${quemApresenta(a)} ${a.id}` : 'credenciamento recepção chegada').trim();
  const aberta = grupos.flatMap(([, as]) => as).find((a) => a.id === sel);
  return (
    <Command label="Trocar o QR" defaultValue={valorDe(aberta)} className={cn('h-full bg-transparent text-[#141b2b] [&_[data-slot=command-input-wrapper]]:h-14 [&_[data-slot=command-input-wrapper]]:px-4', className)}>
      <CommandInput placeholder="Buscar atividade ou sala" className="h-14 text-base" />
      <CommandList className="max-h-none flex-1 p-2">
        <CommandEmpty>Nada com esse nome.</CommandEmpty>
        <CommandGroup className="p-0"><CommandItem value={valorDe()} aria-current={sel === null || undefined} onSelect={() => mudar(null)} className={item}><span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-2xl bg-ev text-ev-tinta"><TicketCheck className="size-6 text-current!" /></span><b className="font-semibold">Credenciamento</b></CommandItem></CommandGroup>
        {grupos.map(([t, as]) => <CommandGroup key={t} heading={t} className="p-0 pt-3 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:text-sm [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:first-letter:uppercase">
          {as.map((a) => <CommandItem key={a.id} value={valorDe(a)} aria-current={sel === a.id || undefined} onSelect={() => mudar(a.id)} className={item}>
            <FotoDaAtividade a={a} slug={s.evento.slug} /><span className="min-w-0 flex-1"><b className="line-clamp-2 leading-snug font-semibold">{a.title}</b><span className="block truncate text-[15px] text-muted-foreground tabular-nums">{[a.time, a.room].filter(Boolean).join(' · ')}</span></span></CommandItem>)}
        </CommandGroup>)}
      </CommandList>
    </Command>
  );
}

const Redondo = ({ rotulo, ligado, children, onClick, className }: { rotulo: string; ligado?: boolean; children: ReactNode; onClick: () => void; className?: string }) => (
  <Button type="button" size="icon" aria-label={rotulo} title={rotulo} aria-pressed={ligado} onClick={onClick} className={cn('size-12 shrink-0 rounded-full bg-white/18 text-white hover:bg-white/30 aria-pressed:bg-white aria-pressed:text-[#141b2b] [&_svg]:size-5!', className)}>{children}</Button>
);

export function TelaDoQr({ slug, q }: { slug: string; q: URLSearchParams }) {
  const [ev] = useState(() => doEvento(slug));
  const { dados: s, erro, recarregar } = useDados(() => ev.get<Sala>('/sala'), [ev]);
  const [sel, setSel] = useState<string | null>(q.get('atividade'));
  const [camera, setCamera] = useState(q.has('camera'));
  const [ajuste, setAjuste] = useState(false);
  const [lista, setLista] = useState(false);
  const [cheia, setCheia] = useState(false);
  useCorDaPagina(s?.evento.cor);
  useAcesa();
  const a = s?.atividades.find((x) => x.id === sel) || null;
  const id = a?.id || null;
  const lendo = !!s?.equipe && (s.regras.qr === 'cracha' || (camera && s.monitorLe));
  const { url, parado } = useQr(ev, id, lendo ? undefined : s?.regras);
  useEffect(() => { document.title = `${a?.title || 'Credenciamento'} · ${s?.evento.sigla || 'QR'}`; }, [a, s]);
  useEffect(() => { const f = () => setCheia(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  const mudar = (x: string | null) => { setSel(x); setLista(false); history.replaceState(null, '', `${PAINEL}/${slug}/qr${x ? `?atividade=${encodeURIComponent(x)}` : ''}`); };
  useEffect(() => {
    if (!s) return;
    const f = (e: KeyboardEvent) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key) || (e.target as Element).closest?.('input,[role=dialog],[role=radiogroup]')) return;
      const ids = [null, ...s.atividades.map((x) => x.id)];
      mudar(ids[(ids.indexOf(id) + (e.key === 'ArrowRight' ? 1 : -1) + ids.length) % ids.length]);
    };
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  });
  const voltar = s && !s.equipe ? `/e/${slug}/professor` : `${PAINEL}/${slug}/dia`;
  const telaCheia = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => null); };
  if (erro) return <div className="mx-auto max-w-xl p-6 pt-24"><div className="placa p-8"><h1 className="mb-5 text-2xl">{erro.status === 403 ? 'Esta tela é da equipe do evento' : erro.message}</h1><div className="flex gap-2"><Button asChild className="rounded-full"><a href={PAINEL}>Meus eventos</a></Button>{erro.status !== 403 && <Button variant="outline" className="rounded-full" onClick={recarregar}>Tentar de novo</Button>}</div></div></div>;
  if (!s) return <div role="status" className="abrindo fixed inset-0 bg-secondary"><span className="sr-only">Abrindo…</span></div>;
  const nome = a?.title || 'Credenciamento';
  return (
    <div className="fixed inset-0 isolate flex flex-col overflow-hidden text-white" style={{ background: corDeTela(s.evento.cor) }}>
      <FundoVivo cor={s.evento.cor} />
      <header className={cn('flex h-20 shrink-0 items-center gap-2 px-4 sm:px-6', cheia && 'absolute inset-x-0 top-0 z-10 justify-end opacity-0 transition-opacity focus-within:opacity-100 hover:opacity-100')}>
        {!cheia && <><Button asChild size="icon" className="size-12 shrink-0 rounded-full bg-white/18 text-white hover:bg-white/30"><a href={voltar} aria-label="Voltar"><ChevronLeft className="size-6!" /></a></Button>
          <span className="ml-1 flex min-w-0 flex-1 items-center gap-3"><Marca nome={s.evento.nome} cor={s.evento.cor} logo={urlDaLogo(s.evento.logo, slug)} className="size-10 shrink-0" /><span className="truncate font-titulo text-lg font-semibold max-sm:hidden">{s.evento.nome}</span></span></>}
        {s.equipe && s.monitorLe && s.regras.qr !== 'cracha' && <Redondo rotulo={camera ? 'Mostrar o QR' : 'Ler crachá'} ligado={camera} onClick={() => setCamera(!camera)}>{camera ? <QrCode /> : <Camera />}</Redondo>}
        {s.podeMudar && !cheia && <Redondo rotulo="Como registrar a presença" onClick={() => setAjuste(true)}><SlidersHorizontal /></Redondo>}
        <Redondo rotulo={cheia ? 'Sair da tela cheia' : 'Tela cheia'} onClick={telaCheia} className={document.fullscreenEnabled ? '' : 'hidden'}>{cheia ? <Minimize2 /> : <Maximize2 />}</Redondo>
      </header>
      <div className="flex min-h-0 flex-1 gap-6 lg:px-6 lg:pb-6">
        {!cheia && <aside aria-label="Trocar o QR" className="w-[23rem] shrink-0 overflow-hidden rounded-[2rem] bg-white/92 max-lg:hidden"><Trocar s={s} sel={id} mudar={mudar} /></aside>}
        <main className="flex min-w-0 flex-1 flex-col items-center justify-center gap-6 px-4 max-lg:pb-28">
          {lendo ? <LerCracha ev={ev} slug={slug} atividade={id} /> : <div className={cn('aspect-square min-w-60', cheia ? 'w-[min(92vw,calc(100dvh-12rem))]' : 'w-[min(88vw,calc(100dvh-17rem),40rem)]')}><Desenho url={url} parado={parado} /></div>}
          <div className="flex max-w-3xl items-center gap-4 text-left">
            {a && <FotoDaAtividade a={a} slug={slug} className={cn('size-16 rounded-full text-xl', cheia && 'size-20')} />}
            <div className="min-w-0"><h1 className={cn('line-clamp-2 font-titulo leading-tight font-semibold tracking-[-0.02em] text-balance', cheia ? 'text-5xl' : 'text-[clamp(1.6rem,3vw,2.5rem)]')}>{nome}</h1>{a && <p className={cn('mt-1 font-medium', cheia ? 'text-2xl' : 'text-lg')}>{[quemApresenta(a), a.room].filter(Boolean).join(' · ') || `${a.time} às ${a.end}`}</p>}</div>
          </div>
        </main>
      </div>
      {!cheia && <Sheet open={lista} onOpenChange={setLista}>
        <SheetTrigger asChild><button type="button" className="absolute inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] flex h-16 items-center gap-3 rounded-full bg-white pr-5 pl-2.5 text-left text-[#141b2b] shadow-xl outline-ring focus-visible:outline-3 lg:hidden">
          {a ? <FotoDaAtividade a={a} slug={slug} className="size-11 rounded-full" /> : <span aria-hidden className="grid size-11 place-items-center rounded-full bg-ev text-ev-tinta"><TicketCheck className="size-5" /></span>}
          <span className="min-w-0 flex-1 truncate text-[17px] font-semibold">{nome}</span><ChevronsUpDown aria-hidden className="size-5 text-muted-foreground" /><span className="sr-only">Trocar</span></button></SheetTrigger>
        <SheetContent side="bottom" className="h-[82dvh] gap-0 overflow-hidden rounded-t-[2rem] p-0 pt-3 [&>button]:hidden"><SheetTitle className="sr-only">Trocar o QR</SheetTitle><SheetDescription className="sr-only">Credenciamento e atividades</SheetDescription><Trocar s={s} sel={id} mudar={mudar} /></SheetContent>
      </Sheet>}
      <ModoDaPresenca ev={ev} regras={s.regras} aberto={ajuste} fechar={() => setAjuste(false)} mudou={() => { setCamera(false); recarregar(); }} />
    </div>
  );
}
