/* Novo evento em quatro passos que cabem na tela. O crachá ao lado acompanha cada letra; dá para criar desde o primeiro. */
import { ArrowLeft, ArrowRight, CalendarDays, Check, KeyRound, MapPin, Shuffle, Sparkles, Video } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { ptBR } from 'react-day-picker/locale';
import { toast } from 'sonner';
import PillNav from '@/components/bits/PillNav';
import { CrachaVivo } from '@/components/CrachaVivo';
import { FundoVivo } from '@/components/FundoVivo';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { api, corVars, doEvento, mensagem, type Campos, type Evento, type FormInscricao, type Plataforma } from '@/lib/api';
import { corDeTela } from '@/lib/cor';
import { dias, hoje, periodo, somaDias } from '@/lib/datas';
import { CAMPOS } from '@/lib/formulario';
import { PAINEL, irPara } from '@/lib/rota';
import { cn } from '@/lib/utils';
import { useCorDaPagina } from './App';
import { CORES, Cores, DominioProprio, EscolherLogo, dominioValido } from './Identidade';
import { Local, type Onde } from './Local';
import { ABERTO, CelularDeQuemEntra, QuemEntra, type Entra } from './QuemEntra';

const PASSOS = [['O evento', CalendarDays], ['Onde', MapPin], ['Quem entra', KeyRound], ['Identidade', Sparkles]] as const;
const dataDe = (s: string) => new Date(`${s}T12:00:00`);
const isoDe = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
const caixa = 'rounded-2xl border-0 bg-white shadow-sm';

type PropsCasca = { p: Plataforma; voltar?: boolean; children: ReactNode };
export function Novo({ p, q, Casca }: { p: Plataforma; q: URLSearchParams; Casca: ComponentType<PropsCasca> }) {
  const [passo, setPasso] = useState(0);
  const [nome, setNome] = useState((q.get('nome') || '').slice(0, 120));
  const [data, setData] = useState(() => { const d = somaDias(hoje(), 30); return { inicio: d, fim: d }; });
  const [modalidade, setModalidade] = useState('presencial');
  const [onde, setOnde] = useState<Onde>({ local: '', cidade: '', lugar: null });
  const [linkOnline, setLink] = useState('');
  const [entra, setEntra] = useState<Entra>(ABERTO);
  const [cor, setCor] = useState(/^#[0-9a-f]{6}$/i.test(q.get('cor') || '') ? q.get('cor')! : CORES[0]);
  const [logo, setLogo] = useState('');
  const [semente, setSemente] = useState('');
  const [slug, setSlug] = useState('');
  const [mexeu, setMexeu] = useState(false);
  const [proprio, setProprio] = useState(false);
  const [dominio, setDominio] = useState('');
  const [livre, setLivre] = useState<{ ok: boolean; motivo: string; sugestao: string } | null>(null);
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const campoNome = useRef<HTMLInputElement>(null);
  const parado = useReducedMotion();
  const base = p.dominioBase || location.host;
  useEffect(() => { document.title = 'Novo evento'; }, []);
  useEffect(() => { const t = setTimeout(() => setSemente(nome.trim()), 700); return () => clearTimeout(t); }, [nome]);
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
  const irAo = (n: number) => { setErro(''); setPasso(n); };
  const criar = async () => {
    if (curto) { irAo(0); setErro('Dê um nome ao evento.'); setTimeout(() => campoNome.current?.focus(), 350); return; }
    if (livre && !livre.ok) { irAo(3); return setErro(livre.motivo); }
    if (proprio && dominio && !dominioValido(dominio)) { irAo(3); return setErro('Confira o domínio, como em semana.suaescola.com.br.'); }
    setIndo(true); setErro('');
    let n: Evento;
    try {
      const online = modalidade === 'online';
      n = await api.post<Evento>('/eventos', { nome: nome.trim(), ...data, modalidade, local: online ? '' : onde.local.trim(), cidade: online ? '' : onde.cidade, ...(online || !onde.lugar ? {} : { lugar: onde.lugar }), ...(modalidade !== 'presencial' && linkOnline.trim() ? { linkOnline: linkOnline.trim() } : {}), cor, slug: slug || undefined });
    } catch (y) { setErro(mensagem(y)); setIndo(false); return; }
    // O evento já existe daqui em diante: o que falhar fica para Ajustes, sem perder o resto.
    const ev = doEvento(n.slug), falhou: string[] = [];
    let icone: string | undefined;
    if (logo) try { icone = (await ev.post<{ url: string }>('/org/configuracoes/logo', { dados: logo })).url; } catch { falhou.push('a logo'); }
    const i = entra.instituicao;
    try {
      await ev.put('/org/configuracoes', { app: { cor, ...(icone ? { icone } : {}) }, login: { ...(i ? { instituicao: i.sigla } : {}), metodos: { instituicao: i?.sistema === 'suap', sigaa: i?.sistema === 'sigaa', cafe: i?.sistema === 'cafe', google: entra.google, microsoft: entra.microsoft, email: entra.email, formulario: entra.formulario } } });
    } catch { falhou.push('as formas de entrar'); }
    try {
      const f = await ev.get<FormInscricao>('/org/inscricao');
      const campos = Object.fromEntries(CAMPOS.map(([k]) => [k, entra.campos.includes(k)])) as Campos;
      await ev.put('/org/inscricao', { ...f, modo: 'agenda', campos, perguntas: entra.perguntas });
    } catch { falhou.push('o formulário'); }
    if (proprio && dominio) try { await ev.put('/org/dominio', { dominio }); } catch (y) { falhou.push(`o domínio (${mensagem(y)})`); }
    if (falhou.length) toast.error(`O evento foi criado, mas faltou salvar ${falhou.join(' e ')}. Refaça em Ajustes.`, { duration: 9000 });
    irPara(`${PAINEL}/${n.slug}/${proprio && dominio && !falhou.length ? 'ajustes?ir=endereco' : 'resumo'}`);
  };
  useCorDaPagina(cor);
  const duracao = dias(data.inicio, data.fim) + 1;
  const doApp = { nome: nome.trim() || 'Seu evento', cor, logo, quando: periodo(data.inicio, data.fim, false), local: modalidade === 'online' ? 'On-line' : onde.local.trim() };
  const telas = [
    <div key="0" className="grid content-start gap-5">
      <Input ref={campoNome} autoFocus aria-label="Nome do evento" value={nome} onChange={(x) => setNome(x.target.value)} maxLength={120} autoComplete="off" placeholder="Nome do evento" className={cn(caixa, 'h-20 px-6 font-titulo text-2xl font-semibold md:text-3xl')} />
      <section aria-label="Quando" className={cn(caixa, 'rounded-3xl p-4 sm:p-6')}><p aria-live="polite" className="mb-3 flex items-baseline justify-between gap-3 px-2"><b className="font-titulo text-xl font-semibold">{periodo(data.inicio, data.fim)}</b><span className="shrink-0 text-muted-foreground">{duracao === 1 ? '1 dia' : `${duracao} dias`}</span></p>
        <Calendar mode="range" locale={ptBR} defaultMonth={dataDe(data.inicio)} selected={{ from: dataDe(data.inicio), to: dataDe(data.fim) }} onSelect={(r) => r?.from && setData({ inicio: isoDe(r.from), fim: isoDe(r.to || r.from) })} className="w-full bg-transparent p-0 [--cell-size:2.6rem]" classNames={{ day: 'group/day relative h-11 w-full p-0 text-center select-none [&>button]:aspect-auto [&>button]:h-11 [&>button]:text-base', week: 'mt-1 flex w-full' }} /></section>
    </div>,
    <div key="1" className="flex min-h-0 flex-1 flex-col gap-3">
      <ToggleGroup type="single" value={modalidade} onValueChange={(v) => v && setModalidade(v)} aria-label="Formato" spacing={2} className="grid w-full shrink-0 grid-cols-3">
        {([['presencial', 'Presencial', MapPin], ['online', 'On-line', Video], ['hibrido', 'Os dois', Shuffle]] as const).map(([k, x, Ic]) => <ToggleGroupItem key={k} value={k} className={cn(caixa, 'h-15 gap-2 text-base data-[state=on]:bg-ev data-[state=on]:text-ev-tinta [&_svg]:size-5')}><Ic aria-hidden />{x}</ToggleGroupItem>)}
      </ToggleGroup>
      {modalidade !== 'presencial' && <Input type="url" aria-label="Link da transmissão" value={linkOnline} onChange={(x) => setLink(x.target.value)} maxLength={1000} placeholder="Link da transmissão, se já tiver" className={cn(caixa, 'h-15 shrink-0 px-5 text-lg md:text-lg')} />}
      {modalidade !== 'online' && <Local valor={onde} mudar={(o) => setOnde((x) => ({ ...x, ...o }))} foco={modalidade === 'presencial'} className="min-h-80 flex-1 shadow-sm" />}
    </div>,
    <div key="2" className="grid grid-cols-[minmax(0,1fr)] content-start gap-8"><QuemEntra valor={entra} mudar={setEntra} local={modalidade === 'online' ? '' : `${onde.local}, ${onde.cidade}`} /><CelularDeQuemEntra valor={entra} e={doApp} className="mx-auto max-w-80 lg:hidden" /></div>,
    <div key="3" className="grid grid-cols-[minmax(0,1fr)] content-start gap-6">
      <EscolherLogo nome={semente || 'Seu evento'} cor={cor} logo={logo} escolher={setLogo} tirar={() => setLogo('')} />
      <Cores cor={cor} mudar={setCor} />
      <div><ToggleGroup type="single" value={proprio ? 's' : 'n'} onValueChange={(v) => v && setProprio(v === 's')} aria-label="Endereço na internet" spacing={2} className="mb-3 grid w-full grid-cols-2">{[['n', 'Endereço grátis'], ['s', 'Domínio próprio']].map(([k, t]) => <ToggleGroupItem key={k} value={k} className={cn(caixa, 'h-13 text-base data-[state=on]:bg-ev data-[state=on]:text-ev-tinta')}>{t}</ToggleGroupItem>)}</ToggleGroup>
        {proprio ? <DominioProprio valor={dominio} mudar={setDominio} sugestao={`${(slug || 'seu-evento').replace(/-/g, '').slice(0, 24)}.com.br`} />
          : <><label className={cn(caixa, 'flex h-15 items-center pl-5 text-lg focus-within:outline-3 focus-within:outline-ring')}><span className="shrink-0 text-muted-foreground max-sm:max-w-[45%] max-sm:truncate">{base}/e/</span>
            <input aria-label="Endereço na internet" value={slug} onChange={(x) => { setMexeu(true); setSlug(x.target.value.toLowerCase()); }} maxLength={40} autoCapitalize="none" spellCheck={false} placeholder="seu-evento" className="h-full min-w-0 flex-1 bg-transparent font-semibold outline-none" />{livre?.ok && <Check className="mr-5 size-5 shrink-0 text-[#17653f]" aria-label="Livre" />}</label>
            {livre && !livre.ok && <p className="mt-2 flex flex-wrap items-center gap-3 font-medium text-destructive">{livre.motivo}<Button type="button" variant="outline" size="sm" className="text-foreground" onClick={() => setSlug(livre.sugestao)}>Usar {livre.sugestao}</Button></p>}</>}</div>
    </div>,
  ];
  const ultimo = passo === PASSOS.length - 1, noCelular = passo === 2;
  const mola = parado ? { duration: 0 } : { type: 'spring' as const, stiffness: 150, damping: 22 };
  return (
    <div style={corVars(cor)}><Casca p={p} voltar>
      <aside aria-hidden className="absolute inset-y-0 right-0 -z-[5] w-[46vw] overflow-hidden rounded-l-[48px] bg-ev max-lg:hidden"><FundoVivo cor={cor} /></aside>
      <main className="mx-auto grid max-w-[1320px] grid-cols-[minmax(0,1fr)] gap-x-14 lg:h-[calc(100dvh-5.5rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,0.82fr)]">
        <h1 className="sr-only">Novo evento</h1>
        <form className="flex min-h-0 min-w-0 flex-col gap-5 pt-5 pb-28 lg:pb-6" onSubmit={(x) => { x.preventDefault(); if (indo) return; if (ultimo) criar(); else if (passo === 0 && curto) { setErro('Dê um nome ao evento.'); campoNome.current?.focus(); } else irAo(passo + 1); }}>
          <PillNav items={PASSOS.map(([t, Ic], i) => ({ label: t, href: `#passo-${i}`, icon: <Ic aria-hidden /> }))} activeHref={`#passo-${passo}`} onItemClick={(_, i, x) => { x.preventDefault(); irAo(i); }} theme="light" size="lg" itemStyle="plain" hoverEffect="glide" indicator="pill" highlightColor={corDeTela(cor)} highlightTextColor="#ffffff" textColor="#141b2b" barColor="#ffffff" collapse="never" intro={false} ariaLabel="Passos" className="max-sm:[&_svg]:hidden max-sm:[--pn-font:13px]! max-sm:[--pn-x:10px]!" />
          <div className="relative flex min-h-0 flex-1 flex-col"><AnimatePresence mode="wait" initial={false}><motion.div key={passo} initial={parado ? false : { x: 36, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={parado ? undefined : { x: -24, opacity: 0 }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }} className="flex min-h-0 flex-1 flex-col lg:-m-1 lg:overflow-y-auto lg:p-1 [scrollbar-width:thin]">{telas[passo]}</motion.div></AnimatePresence></div>
          <p role="alert" className="font-medium text-destructive empty:hidden">{erro}</p>
          <div className="flex shrink-0 items-center gap-3 max-lg:vidro max-lg:fixed max-lg:inset-x-3 max-lg:bottom-3 max-lg:z-30 max-lg:rounded-full max-lg:p-2">
            {passo > 0 && <Button type="button" variant="ghost" size="icon" aria-label="Voltar um passo" onClick={() => irAo(passo - 1)} className="size-14 rounded-full bg-white shadow-sm hover:bg-white hover:shadow-md"><ArrowLeft className="size-5" /></Button>}
            <Button size="lg" disabled={indo} className="h-14 flex-1 rounded-full text-lg font-semibold sm:max-w-64">{indo ? 'Criando…' : ultimo ? 'Criar evento' : 'Continuar'}{!indo && <ArrowRight className="size-5" />}</Button>
            {!ultimo && !curto && <Button type="button" variant="ghost" disabled={indo} onClick={criar} className="h-14 rounded-full px-5 text-base hover:bg-white/70">Criar já</Button>}
          </div>
        </form>
        <aside aria-label={noCelular ? 'Como fica o formulário' : 'Como fica o crachá'} className="relative overflow-hidden max-lg:hidden lg:-mt-22 lg:h-dvh"><motion.div className="absolute inset-0" initial={false} animate={{ y: noCelular ? '-112%' : 0, rotate: noCelular ? -7 : 0 }} transition={mola}><CrachaVivo arte={{ cor, evento: nome.trim() || 'Seu evento', semente: semente || 'Seu evento', data: periodo(data.inicio, data.fim, false), pessoa: '', retrato: null, marca: logo, campos: [['Onde', modalidade === 'online' ? 'On-line' : onde.local.trim() || 'A definir']], qr: `https://${proprio && dominioValido(dominio) ? dominio : `${base}/e/${slug}`}` }} size={0.62} strapLength={0.42} breeze={0} damping={0.7} className="absolute! inset-0" /></motion.div>
          <AnimatePresence initial={false}>{noCelular && <motion.div key="celular" className="absolute inset-x-0 top-24 bottom-6 grid place-items-center" initial={{ y: '112%', rotate: 9 }} animate={{ y: 0, rotate: 0 }} exit={{ y: '112%', rotate: 7 }} transition={mola}><div style={{ width: 'min(68%, calc((100dvh - 8rem) * 436 / 904))' }}><CelularDeQuemEntra valor={entra} e={doApp} /></div></motion.div>}</AnimatePresence></aside>
      </main>
    </Casca></div>
  );
}
