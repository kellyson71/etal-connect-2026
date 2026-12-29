/* Navegação do painel: #/ lista os eventos, #/novo cria, #/<slug>/<área> gerencia. */
import { CalendarRange, ChevronLeft, ExternalLink, LayoutDashboard, Link2, LogOut, MoreHorizontal, QrCode, Settings2, TicketCheck, Users } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import PillNav from '@/components/bits/PillNav';
import { corValida, tinta } from '@/lib/datas';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { EXEMPLO, api, corVars, doEvento, enderecoCurto, mensagem, useDados, type Api, type Evento, type Plataforma } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Ajustes } from './Ajustes';
import { Dia } from './Dia';
import { Entrar } from './Entrar';
import { MeusEventos, Novo } from './Eventos';
import { Inscricao } from './Inscricao';
import { Abrindo, Confirmar, Falhou, copiar, faseTexto } from './pecas';
import { Pessoas } from './Pessoas';
import { Programacao } from './Programacao';
import { Resumo } from './Resumo';

const AREAS = [
  ['resumo', 'Resumo', LayoutDashboard, Resumo],
  ['programacao', 'Programação', CalendarRange, Programacao],
  ['inscricao', 'Inscrição', TicketCheck, Inscricao],
  ['pessoas', 'Pessoas', Users, Pessoas],
  ['dia', 'Dia do evento', QrCode, Dia],
  ['ajustes', 'Ajustes', Settings2, Ajustes],
] as const;

type Contexto = { evento: Evento; podePublicar: boolean; ev: Api; q: URLSearchParams; recarregar: () => Promise<void>; mudarEstado: (a: Acao) => void };
const Ctx = createContext<Contexto | null>(null);
export const useEvento = () => useContext(Ctx)!;

/* Tela com mudança não salva avisa aqui; sair dela pergunta antes. */
const guarda = { sujo: false };
export function useSujo(sujo: boolean) {
  useEffect(() => { guarda.sujo = sujo; return () => { guarda.sujo = false; }; }, [sujo]);
}
export const podeSair = () => !guarda.sujo || confirm('Sair sem salvar o que você mudou?');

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

function useHash() {
  const [hash, setHash] = useState(location.hash);
  const atual = useRef(hash);
  useEffect(() => {
    const f = () => {
      if (location.hash === atual.current) return;
      if (!podeSair()) return history.replaceState(null, '', atual.current || '#/');
      guarda.sujo = false;
      atual.current = location.hash;
      setHash(location.hash);
      scrollTo(0, 0);
    };
    const g = (e: BeforeUnloadEvent) => { if (guarda.sujo) e.preventDefault(); };
    addEventListener('hashchange', f);
    addEventListener('beforeunload', g);
    return () => { removeEventListener('hashchange', f); removeEventListener('beforeunload', g); };
  }, []);
  const [cam, busca] = hash.replace(/^#\/?/, '').split('?');
  const [slug = '', area = 'resumo'] = cam.split('/');
  return { slug, area, novo: cam === 'novo', q: new URLSearchParams(busca) };
}

function Topo({ p, voltar, children }: { p: Plataforma; voltar?: boolean; children?: ReactNode }) {
  const temAcoes = !!children;
  return (
    <header className="flex min-h-14 items-center gap-2">
      {children || (voltar ? <Button asChild variant="ghost" className="-ml-2 px-2 hover:bg-white/60"><a href="#/"><ChevronLeft />Meus eventos</a></Button>
        : <a href="#/" className="font-titulo text-lg font-bold">{p.nome}</a>)}
      {EXEMPLO && <span className={cn('max-lg:sr-only', !temAcoes && 'ml-auto')}><span className=" text-sm font-medium text-[#8a4b00]">Exemplo, nada é salvo</span></span>}
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="ghost" className={cn('max-w-52 shrink-0 rounded-full px-1.5 hover:bg-white/60', !temAcoes && (EXEMPLO ? 'max-lg:ml-auto' : 'ml-auto'))}>
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground text-sm font-semibold text-background">{p.pessoa?.nome.slice(0, 1)}</span><span className={cn('truncate', temAcoes ? 'sr-only' : 'max-sm:sr-only')}>{p.pessoa?.nome.split(' ')[0]}</span></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end"><DropdownMenuItem onSelect={async () => { try { await api.post('/auth/sair'); location.href = './'; } catch (x) { toast.error(mensagem(x)); } }}><LogOut />Sair</DropdownMenuItem></DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}

export type Acao = 'publicar' | 'encerrar' | 'reabrir' | 'despublicar';
const PERGUNTA: Partial<Record<Acao, [string, string, string]>> = {
  encerrar: ['Encerrar o evento?', 'A inscrição fecha. A página continua no ar e você pode reabrir quando quiser.', 'Encerrar'],
  despublicar: ['Tirar do ar?', 'O link para de abrir para quem não é da equipe. Quem se inscreveu continua inscrito.', 'Tirar do ar'],
};

/* O que vale em toda tela do evento fica na barra: de qual evento é, o link dele e as ações raras. */
function DoEvento({ e, mudar }: { e: Evento; mudar: (a: Acao) => void }) {
  return <>
    <Button asChild variant="ghost" size="icon" className="-ml-2 shrink-0 rounded-full hover:bg-white/60"><a href="#/" aria-label="Meus eventos"><ChevronLeft className="size-5" /></a></Button>
    <a href={`#/${e.slug}/resumo`} className="min-w-0 truncate rounded-lg font-titulo text-lg font-semibold tracking-tight outline-ring focus-visible:outline-3">{e.nome}</a>
    <span className={cn('shrink-0 rounded-full px-3 py-1 text-sm font-semibold max-sm:hidden', e.fase === 'aovivo' ? 'bg-[#dcefe4] text-[#17653f]' : e.fase === 'rascunho' ? 'bg-[#fdeccd] text-[#6f3c00]' : 'bg-white/70')}>{faseTexto(e)}</span>
    {e.papel === 'monitor' ? <span className="ml-auto" /> : <div className="ml-auto flex shrink-0 items-center gap-1">
      <Button variant="ghost" className="rounded-full hover:bg-white/60 max-sm:size-10 max-sm:p-0" onClick={() => copiar(e.url)}><Link2 /><span className="max-sm:sr-only">Copiar link</span></Button>
      <Button asChild variant="ghost" size="icon" className="rounded-full hover:bg-white/60 max-sm:hidden"><a href={EXEMPLO ? '#/' : e.urlCaminho} target="_blank" rel="noopener" aria-label="Abrir a página do evento"><ExternalLink /></a></Button>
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
    toast.success(a === 'publicar' ? (n.situacao === 'publicado' ? 'No ar. Já pode divulgar o link.' : 'Pedido enviado. A administração vai conferir.') : a === 'encerrar' ? 'Evento encerrado' : a === 'reabrir' ? 'Evento reaberto' : 'Fora do ar');
  }, [slug, setDados]);
  const mudar = (a: Acao) => (PERGUNTA[a] ? setPergunta(a) : fazer(a).catch((x) => toast.error(mensagem(x))));
  const real = AREAS.find(([k]) => k === (e?.papel === 'monitor' ? 'dia' : area)) || AREAS[0];
  useCorDaPagina(e?.cor);
  useEffect(() => { document.title = e ? `${real[1]} · ${e.sigla || e.nome}` : 'Abrindo…'; }, [e, real]);
  if (erro && !e) return <Casca p={p}><div className="placa mx-auto mt-16 max-w-xl p-8"><h1 className="mb-3 text-2xl">{erro.status === 404 ? 'Este evento não existe' : erro.status === 403 ? 'Você não faz parte da equipe deste evento' : 'Não deu para abrir'}</h1>
    <p className="mb-6">{erro.status === 403 ? 'Peça para quem criou o evento adicionar sua matrícula ou seu e-mail em Ajustes, Equipe.' : erro.message}</p><div className="flex gap-2"><Button asChild><a href="#/">Ver meus eventos</a></Button><Button variant="outline" onClick={recarregar}>Tentar de novo</Button></div></div></Casca>;
  if (!e) return <Casca p={p} voltar><Abrindo /></Casca>;
  const Tela = real[3];
  const areas = e.papel === 'monitor' ? AREAS.filter(([k]) => k === 'dia') : AREAS;
  const [titulo, texto, botao] = (pergunta && PERGUNTA[pergunta]) || ['', '', ''];
  return (
    <div>
      <Casca p={p} voltar topo={<DoEvento e={e} mudar={mudar} />}>
        <div className="mt-3">
          {areas.length > 1 && <div className="mb-8 max-lg:hidden"><PillNav items={areas.map(([k, t, Ic]) => ({ label: t, href: `#/${slug}/${k}`, icon: <Ic aria-hidden /> }))} activeHref={`#/${slug}/${real[0]}`} theme="light" size="lg" itemStyle="plain" hoverEffect="glide" indicator="pill" highlightColor={corValida(e.cor)} highlightTextColor={tinta(e.cor)} textColor="#141b2b" barColor="rgb(255 255 255 / 0.62)" collapse="never" ariaLabel="Áreas do evento" /></div>}
          <nav aria-label="Áreas do evento" className="vidro fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex justify-between gap-1 rounded-3xl p-2 lg:hidden [&[hidden]]:hidden" hidden={areas.length < 2}>
            {areas.map(([k, t, Ic]) => (
              <a key={k} href={`#/${slug}/${k}`} aria-current={k === real[0] ? 'page' : undefined}
                className="flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-0.5 py-1.5 text-[11px] font-medium text-muted-foreground outline-ring focus-visible:outline-3 aria-[current]:bg-white aria-[current]:font-semibold aria-[current]:text-foreground aria-[current]:shadow-sm aria-[current]:[&>svg]:text-(--ev-forte)">
                <Ic className="size-5 shrink-0" aria-hidden /><span className="max-w-full truncate">{k === 'dia' ? 'No dia' : k === 'programacao' ? 'Agenda' : t}</span>
              </a>
            ))}
          </nav>
          <main id="conteudo" className="min-w-0 pb-28 lg:pb-16">
            <h1 className="sr-only">{real[1]}</h1>
            <div><Ctx value={{ evento: e, podePublicar: p.podePublicar, ev, q, recarregar, mudarEstado: mudar }}><Tela key={real[0]} /></Ctx></div>
          </main>
        </div>
      </Casca>
      <Confirmar aberto={!!pergunta} fechar={() => setPergunta(null)} titulo={titulo} acao={botao} perigo fazer={() => fazer(pergunta!)}>{texto}</Confirmar>
    </div>
  );
}

/* Luz da cor do evento atrás de tudo: é ela que o vidro desfoca. */
function Casca({ p, voltar, topo, children }: { p: Plataforma; voltar?: boolean; topo?: ReactNode; children: ReactNode }) {
  return (
    <div className="relative isolate min-h-dvh overflow-x-clip px-4 pt-2 sm:px-6">
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(60rem_38rem_at_-8%_-12%,color-mix(in_srgb,var(--ev)_20%,transparent),transparent_70%),radial-gradient(46rem_34rem_at_108%_4%,color-mix(in_srgb,var(--ev)_10%,transparent),transparent_72%)]" />
      <div className="mx-auto max-w-[1280px]"><Topo p={p} voltar={voltar}>{topo}</Topo>{children}</div>
    </div>
  );
}

export function App() {
  const { slug, area, novo, q } = useHash();
  const { dados: p, erro, recarregar } = useDados(() => api.get<Plataforma>('/plataforma'), []);
  if (erro) return <div className="mx-auto max-w-xl p-6 pt-24"><Falhou erro={erro} denovo={recarregar} /></div>;
  if (!p) return <div className="p-6"><Abrindo /></div>;
  return (
    <TooltipProvider delayDuration={300}>
      {!p.pessoa ? <Entrar q={q} /> : !slug || (novo && !p.podeCriar) ? <Casca p={p}><MeusEventos p={p} /></Casca> : novo ? <Novo p={p} q={q} Casca={Casca} /> : <Gerenciar key={slug} slug={slug} area={area} q={q} p={p} />}
      <Toaster position="bottom-center" richColors mobileOffset={{ bottom: 104 }} />
    </TooltipProvider>
  );
}
