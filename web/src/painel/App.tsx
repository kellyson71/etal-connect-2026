/* Casca do painel: a barra de cima, as áreas do evento e a troca de telas. */
import { motion } from 'motion/react';
import { PAINEL, aoSairSujo, guarda, useRota } from '@/lib/rota';
import { CalendarRange, Check, ChevronDown, ChevronLeft, ExternalLink, LayoutDashboard, LogOut, MoreHorizontal, UserRound, PencilLine, Plus, QrCode, Settings2, TicketCheck, Users } from 'lucide-react';
import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import PillNav from '@/components/bits/PillNav';
import { corDeTela } from '@/lib/cor';
import { Marca, urlDaLogo } from '@/lib/marca';
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { EXEMPLO, api, corVars, doEvento, fotoDaConta, enderecoCurto, mensagem, useDados, type Api, type Evento, type Plataforma } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useVoo } from '@/lib/voo';
import { iniciaisDe } from '@/lib/arteCracha';
import { atualizarCracha } from '@/lib/arquivosCracha';
import { Compartilhar, Convite } from './Compartilhar';
import { Entrar } from './Entrar';
import { MeusEventos } from './Eventos';
import { Abrindo, Confirmar, Falhou, faseTexto } from './pecas';

const Ajustes = lazy(() => import('./Ajustes').then((m) => ({ default: m.Ajustes })));
const Dia = lazy(() => import('./Dia').then((m) => ({ default: m.Dia })));
const Inscricao = lazy(() => import('./Inscricao').then((m) => ({ default: m.Inscricao })));
const Pessoas = lazy(() => import('./Pessoas').then((m) => ({ default: m.Pessoas })));
const Programacao = lazy(() => import('./Programacao').then((m) => ({ default: m.Programacao })));
const Resumo = lazy(() => import('./Resumo').then((m) => ({ default: m.Resumo })));
const Conta = lazy(() => import('./Conta').then((m) => ({ default: m.Conta })));
const Novo = lazy(() => import('./Novo').then((m) => ({ default: m.Novo })));

const AREAS = [
  ['resumo', 'Resumo', LayoutDashboard, Resumo],
  ['programacao', 'Programação', CalendarRange, Programacao],
  ['inscricao', 'Inscrição', TicketCheck, Inscricao],
  ['pessoas', 'Pessoas', Users, Pessoas],
  ['dia', 'Dia do evento', QrCode, Dia],
  ['ajustes', 'Ajustes', Settings2, Ajustes],
] as const;

type Contexto = { eu: Plataforma['pessoa'];  evento: Evento; podePublicar: boolean; /** Domínio dos endereços grátis. */ base: string | null; ev: Api; q: URLSearchParams; recarregar: () => Promise<void>; mudarEstado: (a: Acao) => void };
const Ctx = createContext<Contexto | null>(null);
export const useEvento = () => useContext(Ctx)!;

/** Com `salvar`, o aviso de saída também oferece "Salvar e sair". */
export function useSujo(sujo: boolean, salvar?: () => Promise<boolean>) {
  const ultimo = useRef(salvar);
  useEffect(() => { ultimo.current = salvar; });
  const pode = !!salvar;
  useEffect(() => {
    guarda.sujo = sujo; guarda.salvar = pode ? () => ultimo.current!() : null;
    return () => { guarda.sujo = false; guarda.salvar = null; };
  }, [sujo, pode]);
}

/* Na raiz, para valer também em janelas e folhas, que abrem fora da árvore da tela. */
export function useCorDaPagina(cor?: string | null) {
  useEffect(() => {
    if (!cor) return;
    const st = document.documentElement.style;
    const v = { ...corVars(cor), '--primary': 'var(--ev)', '--primary-foreground': 'var(--ev-tinta)' } as Record<string, string>;
    for (const [k, x] of Object.entries(v)) st.setProperty(k, x);
    return () => { for (const k of Object.keys(v)) st.removeProperty(k); };
  }, [cor]);
}

/* Sua foto na barra. No perfil ela sai daqui e vai para o destaque. */
function ContaNaBarra({ p, claro, hover }: { p: Plataforma; claro: boolean; hover: string }) {
  const foto = useRef<HTMLSpanElement>(null);
  useVoo(foto);
  return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Conta de ${p.pessoa?.nome || ''}`} className={cn('size-12 shrink-0 rounded-full', hover)}><span ref={foto} className={cn('grid size-10 place-items-center overflow-hidden rounded-full font-semibold', claro ? 'bg-foreground text-background' : 'bg-white/90 text-[#141b2b]')}>{p.pessoa?.foto ? <img src={fotoDaConta(p.pessoa)} alt="" className="size-full object-cover" /> : iniciaisDe(p.pessoa?.nome || '')}</span></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56"><p className="truncate px-2 py-1.5 font-semibold">{p.pessoa?.nome}</p>{EXEMPLO && <p className="px-2 pb-1.5 text-sm font-medium text-[#8a4b00]">Exemplo, nada é salvo</p>}<DropdownMenuItem asChild><a href={`${PAINEL}/perfil`}><UserRound />Seu perfil</a></DropdownMenuItem><DropdownMenuItem onSelect={async () => { try { await api.post('/auth/sair'); location.href = './'; } catch (x) { toast.error(mensagem(x)); } }}><LogOut />Sair</DropdownMenuItem></DropdownMenuContent>
      </DropdownMenu>
  );
}

/* A barra acompanha a rolagem. Por cima da capa colorida ela é vidro na cor do evento; fora dela, vidro claro. */
function Topo({ p, voltar, sobre, titulo, semFoto, children }: { p: Plataforma; semFoto?: boolean; voltar?: boolean; sobre?: boolean; titulo?: string; children?: ReactNode }) {
  const [desceu, setDesceu] = useState(false);
  useEffect(() => { const f = () => setDesceu(scrollY > (sobre ? 480 : 8)); f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, [sobre]);
  const claro = !sobre || desceu;
  const hover = claro ? 'hover:bg-white/70' : 'hover:bg-white/20 hover:text-inherit';
  return (
    <header className={cn('sticky top-3 z-30 mx-auto flex h-16 max-w-[1320px] items-center gap-2 rounded-full pr-2 pl-3 transition-colors duration-300', claro ? 'vidro text-foreground' : 'vidro-cor text-ev-tinta')}>
      {children || <>
        {voltar ? <Button asChild variant="ghost" className={cn('rounded-full px-3 text-base', hover)}><a href={PAINEL}><ChevronLeft />Meus eventos</a></Button>
          : <><a href={PAINEL} aria-label={p.nome} title={p.nome} className="grid size-10 shrink-0 place-items-center rounded-full bg-white outline-ring focus-visible:outline-3"><Simbolo /></a>{titulo && <h1 className="ml-1 truncate text-xl tracking-tight">{titulo}</h1>}</>}
        <span className="ml-auto" />
        {!voltar && p.podeCriar && <Button asChild className={cn('h-12 rounded-full px-5 text-base max-sm:size-12 max-sm:p-0', !claro && 'bg-white text-[#141b2b] hover:bg-white/90')}><a href={`${PAINEL}/novo`}><Plus /><span className="max-sm:sr-only">Criar evento</span></a></Button>}
      </>}
      {!semFoto && <ContaNaBarra p={p} claro={claro} hover={hover} />}
    </header>
  );
}
/* O símbolo da plataforma: um crachá. */
const Simbolo = () => <svg viewBox="0 0 24 24" aria-hidden className="size-6 text-[#141b2b]"><path fill="currentColor" d="M10 1h4v4h3a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3h3zm2 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm-5 10h10a5 5 0 0 0-10 0z" fillRule="evenodd" /></svg>;

export type Acao = 'publicar' | 'encerrar' | 'reabrir' | 'despublicar';
const PERGUNTA: Partial<Record<Acao, [string, string, string]>> = {
  encerrar: ['Encerrar o evento?', 'A inscrição fecha. A página continua no ar e você pode reabrir quando quiser.', 'Encerrar'],
  despublicar: ['Tirar do ar?', 'O link para de abrir para quem não é da equipe. Quem se inscreveu continua inscrito.', 'Tirar do ar'],
};

/* O nome do evento na barra abre os outros que estão de pé: com dois ao mesmo tempo, dá para pular de um para o outro. */
function Trocar({ e }: { e: Evento }) {
  const [aberto, setAberto] = useState(false);
  const { dados } = useDados(async () => (aberto ? (await api.get<Evento[]>('/eventos')).filter((x) => x.fase !== 'depois' || x.slug === e.slug).sort((a, b) => Number(b.fase === 'aovivo') - Number(a.fase === 'aovivo') || a.inicio.localeCompare(b.inicio)) : null), [aberto]);
  return (
    <DropdownMenu open={aberto} onOpenChange={setAberto}>
      <DropdownMenuTrigger className="flex min-w-0 items-center gap-1.5 rounded-full px-2 py-1.5 font-titulo text-lg font-semibold tracking-tight outline-ring hover:bg-white/60 focus-visible:outline-3"><Marca nome={e.nome} cor={e.cor} logo={urlDaLogo(e.logo, e.slug)} className="mr-1 size-9" /><span className="truncate">{e.nome}</span><ChevronDown aria-label="Trocar de evento" className="size-4.5 shrink-0 text-muted-foreground" /></DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-[70dvh] w-80 rounded-3xl p-2">{!dados ? <p className="abrindo px-3 py-2 text-muted-foreground">Abrindo…</p> : dados.map((x) => (
        <DropdownMenuItem key={x.slug} asChild className="gap-3 rounded-2xl p-2"><a href={`${PAINEL}/${x.slug}/${x.fase === 'aovivo' ? 'dia' : 'resumo'}`} aria-current={x.slug === e.slug || undefined}><Marca nome={x.nome} cor={x.cor} logo={urlDaLogo(x.logo, x.slug)} className="size-11" /><span className="min-w-0 flex-1"><b className="block truncate text-base font-semibold">{x.nome}</b><span className="block text-sm text-muted-foreground">{faseTexto(x)}</span></span>{x.slug === e.slug && <Check aria-hidden className="size-5" />}</a></DropdownMenuItem>))}</DropdownMenuContent>
    </DropdownMenu>
  );
}

/* O que vale em toda tela do evento fica na barra: de qual evento é, o link dele e as ações raras. */
function DoEvento({ e, mudar }: { e: Evento; mudar: (a: Acao) => void }) {
  return <>
    <Button asChild variant="ghost" size="icon" className="-ml-2 shrink-0 rounded-full hover:bg-white/60"><a href={PAINEL} aria-label="Meus eventos"><ChevronLeft className="size-5" /></a></Button>
    <Trocar e={e} />
    <span className={cn('shrink-0 rounded-full px-3 py-1 text-sm font-semibold max-sm:hidden', e.fase === 'aovivo' ? 'bg-[#dcefe4] text-[#17653f]' : e.fase === 'rascunho' ? 'bg-[#fdeccd] text-[#6f3c00]' : 'bg-white/70')}>{faseTexto(e)}</span>
    {e.papel === 'monitor' ? <span className="ml-auto" /> : <div className="ml-auto flex shrink-0 items-center gap-1">
      <Compartilhar />
      <Button asChild variant="ghost" size="icon" className="rounded-full hover:bg-white/60 max-sm:hidden"><a href={EXEMPLO ? PAINEL : e.urlCaminho} target="_blank" rel="noopener" aria-label="Abrir a página do evento"><ExternalLink /></a></Button>
      {e.situacao !== 'rascunho' && <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Mais ações do evento" className="rounded-full hover:bg-white/60"><MoreHorizontal /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">{e.situacao === 'encerrado' ? <DropdownMenuItem onSelect={() => mudar('reabrir')}>Reabrir evento</DropdownMenuItem>
          : <><DropdownMenuItem onSelect={() => mudar('encerrar')}>Encerrar evento</DropdownMenuItem>{!e.padrao && <DropdownMenuItem onSelect={() => mudar('despublicar')}>Tirar do ar</DropdownMenuItem>}</>}</DropdownMenuContent>
      </DropdownMenu>}
    </div>}
  </>;
}

function Gerenciar({ slug, area, q, p }: { slug: string; area: string; q: URLSearchParams; p: Plataforma }) {
  const { dados: e, erro, recarregar, setDados } = useDados(() => api.get<Evento>(`/eventos/${slug}`), [slug]);
  const [pergunta, setPergunta] = useState<Acao | null>(null);
  const [ev] = useState(() => doEvento(slug));
  const fazer = useCallback(async (a: Acao) => {
    const n = await api.post<Evento>(`/eventos/${slug}/${a}`);
    setDados(n);
    if (a === 'publicar') atualizarCracha(ev, n).catch(() => null);
    toast.success(a === 'publicar' ? (n.situacao === 'publicado' ? 'No ar. Já pode divulgar o link.' : 'Pedido enviado. A administração vai conferir.') : a === 'encerrar' ? 'Evento encerrado' : a === 'reabrir' ? 'Evento reaberto' : 'Fora do ar');
  }, [slug, ev, setDados]);
  const mudar = (a: Acao) => (PERGUNTA[a] ? setPergunta(a) : fazer(a).catch((x) => toast.error(mensagem(x))));
  const real = AREAS.find(([k]) => k === (e?.papel === 'monitor' ? 'dia' : area)) || AREAS[0];
  useCorDaPagina(e?.cor);
  useEffect(() => { document.title = e ? `${real[1]} · ${e.sigla || e.nome}` : 'Abrindo…'; }, [e, real]);
  if (erro && !e) return <Casca p={p}><div className="placa mx-auto mt-16 max-w-xl p-8"><h1 className="mb-3 text-2xl">{erro.status === 404 ? 'Este evento não existe' : erro.status === 403 ? 'Você não faz parte da equipe deste evento' : 'Não deu para abrir'}</h1>
    <p className="mb-6">{erro.status === 403 ? 'Peça para quem criou o evento adicionar sua matrícula ou seu e-mail em Ajustes, Equipe.' : erro.message}</p><div className="flex gap-2"><Button asChild><a href={PAINEL}>Ver meus eventos</a></Button><Button variant="outline" onClick={recarregar}>Tentar de novo</Button></div></div></Casca>;
  if (!e) return <Casca p={p} voltar><Abrindo /></Casca>;
  const Tela = real[3];
  const areas = e.papel === 'monitor' ? AREAS.filter(([k]) => k === 'dia') : AREAS;
  const [titulo, texto, botao] = (pergunta && PERGUNTA[pergunta]) || ['', '', ''];
  return (
    <Ctx value={{ eu: p.pessoa, evento: e, podePublicar: p.podePublicar, base: p.dominioBase, ev, q, recarregar, mudarEstado: mudar }}>
      <Casca p={p} voltar topo={<DoEvento e={e} mudar={mudar} />}>
        <div className="mx-auto mt-5 max-w-[1320px]">
          {areas.length > 1 && <div className="mb-8 max-lg:hidden"><PillNav items={areas.map(([k, t, Ic]) => ({ label: t, href: `${PAINEL}/${slug}/${k}`, icon: <Ic aria-hidden /> }))} activeHref={`${PAINEL}/${slug}/${real[0]}`} theme="light" size="lg" itemStyle="plain" hoverEffect="glide" indicator="pill" highlightColor={corDeTela(e.cor)} highlightTextColor="#ffffff" textColor="#141b2b" barColor="rgb(255 255 255 / 0.62)" collapse="never" ariaLabel="Áreas do evento" /></div>}
          <nav aria-label="Áreas do evento" className="vidro fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex justify-between gap-1 rounded-3xl p-2 lg:hidden [&[hidden]]:hidden" hidden={areas.length < 2}>
            {areas.map(([k, t, Ic]) => (
              <a key={k} href={`${PAINEL}/${slug}/${k}`} aria-current={k === real[0] ? 'page' : undefined}
                className="flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-0.5 py-1.5 text-[11px] font-medium text-muted-foreground outline-ring focus-visible:outline-3 aria-[current]:bg-white aria-[current]:font-semibold aria-[current]:text-foreground aria-[current]:shadow-sm aria-[current]:[&>svg]:text-(--ev-forte)">
                <Ic className="size-5 shrink-0" aria-hidden /><span className="max-w-full truncate">{k === 'dia' ? 'No dia' : k === 'programacao' ? 'Agenda' : t}</span>
              </a>
            ))}
          </nav>
          <main id="conteudo" className={cn('min-w-0 pb-28', real[0] === 'programacao' ? 'lg:pb-5' : 'lg:pb-16')}>
            <h1 className="sr-only">{real[1]}</h1>
            <Suspense fallback={<Abrindo />}><Tela key={real[0]} /></Suspense>
          </main>
        </div>
      </Casca>
      <Confirmar aberto={!!pergunta} fechar={() => setPergunta(null)} titulo={titulo} acao={botao} perigo fazer={() => fazer(pergunta!)}>{texto}</Confirmar>
    </Ctx>
  );
}

/* Luz da cor do evento atrás de tudo: é ela que o vidro desfoca. */
type PropsCasca = { p: Plataforma; voltar?: boolean; sobre?: boolean; titulo?: string; semFoto?: boolean; topo?: ReactNode; children: ReactNode };
function Casca({ p, voltar, sobre, titulo, semFoto, topo, children }: PropsCasca) {
  return (
    <div className="relative isolate min-h-dvh overflow-x-clip px-4 pt-3 sm:px-6">
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(70rem_44rem_at_-10%_-10%,color-mix(in_srgb,var(--ev)_26%,transparent),transparent_70%),radial-gradient(60rem_44rem_at_112%_30%,color-mix(in_srgb,var(--ev)_18%,transparent),transparent_72%),radial-gradient(60rem_40rem_at_30%_118%,color-mix(in_srgb,var(--ev)_14%,transparent),transparent_70%)]" />
      <Topo p={p} voltar={voltar} sobre={sobre} titulo={titulo} semFoto={semFoto}>{topo}</Topo>{children}
    </div>
  );
}

/* O aviso de sair sem salvar, no lugar do alerta do navegador. */
function AvisoDeSaida() {
  const [seguir, setSeguir] = useState<(() => void) | null>(null);
  const [indo, setIndo] = useState(false);
  useEffect(() => { aoSairSujo((f) => setSeguir(() => f)); return () => aoSairSujo(null); }, []);
  const salvar = async () => {
    setIndo(true);
    const ok = await guarda.salvar!();
    setIndo(false); setSeguir(null);
    // Se não salvou, a pessoa continua na tela, que mostra o que falta.
    if (ok) seguir?.();
  };
  return (
    <AlertDialog open={!!seguir} onOpenChange={(v) => !v && !indo && setSeguir(null)}>
      <AlertDialogContent className="gap-0 overflow-hidden rounded-[2rem] border-0 p-0 sm:max-w-[25rem]">
        {/* A folha que ainda não foi guardada. */}
        <div aria-hidden className="flex h-36 items-end justify-center overflow-hidden bg-[color-mix(in_srgb,var(--ev,#2b4f9e)_16%,white)]">
          <motion.div initial={{ y: 70, rotate: 0 }} animate={{ y: 14, rotate: -4 }} transition={{ type: 'spring', stiffness: 210, damping: 19, delay: 0.06 }} className="relative grid h-28 w-44 content-start gap-2.5 rounded-t-2xl bg-white p-4 shadow-[0_18px_40px_-18px_#0f1c4080]">
            <span className="h-3 w-24 rounded-full bg-ev" /><span className="h-2 w-full rounded-full bg-secondary" /><span className="h-2 w-3/4 rounded-full bg-secondary" />
            <span className="absolute -top-4 -right-4 grid size-11 rotate-4 place-items-center rounded-full bg-ev text-ev-tinta shadow-lg"><PencilLine className="size-5" /></span>
          </motion.div>
        </div>
        <AlertDialogHeader className="block px-6 pt-6 text-center sm:text-center"><AlertDialogTitle className="text-2xl">{guarda.salvar ? 'Salvar antes de sair?' : 'Sair sem salvar?'}</AlertDialogTitle><AlertDialogDescription className="sr-only">O que você mudou nesta tela ainda não foi salvo.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter className="grid gap-2 p-6 pt-5 sm:grid">
          {guarda.salvar && <Button autoFocus disabled={indo} className="h-13 rounded-full bg-ev text-base font-semibold text-ev-tinta hover:bg-ev/90" onClick={salvar}>{indo ? 'Salvando…' : 'Salvar e sair'}</Button>}
          <AlertDialogCancel disabled={indo} className="mt-0 h-13 rounded-full border-0 bg-secondary text-base font-semibold">Continuar editando</AlertDialogCancel>
          <Button variant="ghost" disabled={indo} className="h-11 rounded-full text-[15px] text-destructive hover:text-destructive" onClick={() => { setSeguir(null); seguir?.(); }}>Sair sem salvar</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function App() {
  const { slug, area, novo, q } = useRota();
  const { dados: p, erro, recarregar } = useDados(() => api.get<Plataforma>('/plataforma'), []);
  if (erro) return <div className="mx-auto max-w-xl p-6 pt-24"><Falhou erro={erro} denovo={recarregar} /></div>;
  if (!p) return <div className="p-6"><Abrindo /></div>;
  return (
    <TooltipProvider delayDuration={300}>
      {!p.pessoa ? <Entrar q={q} /> : slug === 'perfil' ? <Suspense fallback={<div className="p-6"><Abrindo /></div>}><Conta p={p} recarregar={recarregar} Casca={Casca} /></Suspense> : slug === 'convite' ? <Convite token={area} p={p} Casca={Casca} /> : !slug || (novo && !p.podeCriar) ? <MeusEventos p={p} Casca={Casca} /> : novo ? <Suspense fallback={<div className="p-6"><Abrindo /></div>}><Novo p={p} q={q} Casca={Casca} /></Suspense> : <Gerenciar key={slug} slug={slug} area={area} q={q} p={p} />}
      <AvisoDeSaida />
      <Toaster position="bottom-center" richColors mobileOffset={{ bottom: 104 }} />
    </TooltipProvider>
  );
}
