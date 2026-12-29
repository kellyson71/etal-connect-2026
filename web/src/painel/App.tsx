/* Navegação do painel: #/ lista os eventos, #/novo cria, #/<slug>/<área> gerencia. */
import { CalendarRange, ChevronLeft, ExternalLink, LayoutDashboard, LogOut, MoreHorizontal, QrCode, Settings2, TicketCheck, Users } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Toaster } from '@/components/ui/sonner';
import { EXEMPLO, api, corVars, doEvento, enderecoCurto, mensagem, useDados, type Api, type Evento, type Plataforma } from '@/lib/api';
import { diaDe, periodo } from '@/lib/datas';
import { cn } from '@/lib/utils';
import { Ajustes } from './Ajustes';
import { Dia } from './Dia';
import { Entrar } from './Entrar';
import { MeusEventos, Novo } from './Eventos';
import { Inscricao } from './Inscricao';
import { Abrindo, BotaoCopiar, Confirmar, Falhou, faseTexto } from './pecas';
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

type Contexto = { evento: Evento; ev: Api; q: URLSearchParams; recarregar: () => Promise<void>; mudarEstado: (a: Acao) => void };
const Ctx = createContext<Contexto | null>(null);
export const useEvento = () => useContext(Ctx)!;

/* Tela com mudança não salva avisa aqui; sair dela pergunta antes. */
const guarda = { sujo: false };
export function useSujo(sujo: boolean) {
  useEffect(() => { guarda.sujo = sujo; return () => { guarda.sujo = false; }; }, [sujo]);
}
export const podeSair = () => !guarda.sujo || confirm('Sair sem salvar o que você mudou?');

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
  const [slug = '', area = 'resumo'] = cam.split('/').map(decodeURIComponent);
  return { slug, area, q: new URLSearchParams(busca) };
}

function Topo({ p, voltar, children }: { p: Plataforma; voltar?: boolean; children?: ReactNode }) {
  return (
    <header className="flex min-h-14 items-center gap-2">
      {voltar ? <Button asChild variant="ghost" className="-ml-2 px-2 hover:bg-white/60"><a href="#/"><ChevronLeft />Meus eventos</a></Button>
        : <a href="#/" className="font-titulo text-lg font-bold">{p.nome}</a>}
      {children}
      {EXEMPLO && <span className="ml-auto text-sm font-medium text-[#8a4b00]">Exemplo, nada é salvo</span>}
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="ghost" className={cn('max-w-52 px-2 hover:bg-white/60', !EXEMPLO && 'ml-auto')}>
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground text-sm font-semibold text-background">{p.pessoa?.nome.slice(0, 1)}</span><span className="truncate max-sm:sr-only">{p.pessoa?.nome.split(' ')[0]}</span></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end"><DropdownMenuItem onSelect={async () => { await api.post('/auth/sair').catch(() => {}); location.href = './'; }}><LogOut />Sair</DropdownMenuItem></DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}

export type Acao = 'publicar' | 'encerrar' | 'reabrir' | 'despublicar';
const PERGUNTA: Partial<Record<Acao, [string, string, string]>> = {
  encerrar: ['Encerrar o evento?', 'A inscrição fecha e as presenças param de contar. A página continua no ar e você pode reabrir quando quiser.', 'Encerrar'],
  despublicar: ['Tirar do ar?', 'O link para de abrir para quem não é da equipe. Quem se inscreveu continua inscrito.', 'Tirar do ar'],
};

function Capa({ e, mudar }: { e: Evento; mudar: (a: Acao) => void }) {
  return (
    <section className="relative isolate overflow-hidden rounded-3xl bg-ev p-5 text-ev-tinta sm:p-7">
      <span aria-hidden className="pointer-events-none absolute -top-10 right-0 -z-10 font-titulo text-[15rem] leading-none font-bold tracking-tighter opacity-[0.09] select-none sm:text-[20rem]">{diaDe(e.inicio)}</span>
      <div className="flex items-start justify-between gap-4">
        <p className="vidro-cor rounded-full px-3.5 py-1.5 text-[15px] font-semibold">{faseTexto(e)}</p>
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Mais ações do evento" className="vidro-cor size-10 rounded-full text-inherit hover:bg-white/25 hover:text-inherit"><MoreHorizontal /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            {e.situacao === 'encerrado' ? <DropdownMenuItem onSelect={() => mudar('reabrir')}>Reabrir evento</DropdownMenuItem>
              : e.situacao === 'publicado' ? <><DropdownMenuItem onSelect={() => mudar('encerrar')}>Encerrar evento</DropdownMenuItem><DropdownMenuItem onSelect={() => mudar('despublicar')}>Tirar do ar</DropdownMenuItem></>
              : <DropdownMenuItem asChild><a href={`#/${e.slug}/resumo`}>Ver o que falta</a></DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <h1 className="mt-6 max-w-[22ch] text-[clamp(1.7rem,4vw,2.9rem)] leading-[1.08] tracking-[-0.025em] [overflow-wrap:anywhere] sm:mt-10">{e.nome}</h1>
      <p className="mt-2.5 text-[17px]">{periodo(e.inicio, e.fim)}{e.local && `, ${e.local}`}</p>
      <div className="vidro-cor mt-6 flex w-fit max-w-full items-center gap-1 rounded-2xl p-1.5 pl-4">
        <span className="min-w-0 truncate font-medium">{enderecoCurto(e.url)}</span>
        <BotaoCopiar texto={e.url} variant="ghost" size="icon" className="shrink-0 text-inherit hover:bg-white/25 hover:text-inherit" />
        <Button asChild variant="ghost" size="icon" className="shrink-0 text-inherit hover:bg-white/25 hover:text-inherit"><a href={EXEMPLO ? '#/' : e.urlCaminho} target="_blank" rel="noopener" aria-label="Abrir a página do evento"><ExternalLink /></a></Button>
      </div>
    </section>
  );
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
  useEffect(() => { document.title = e ? `${real[1]} · ${e.sigla || e.nome}` : 'Abrindo…'; }, [e, real]);
  if (erro && !e) return <Casca p={p}><div className="placa mx-auto mt-16 max-w-xl p-8"><h1 className="mb-3 text-2xl">{erro.status === 404 ? 'Este evento não existe' : erro.status === 403 ? 'Você não faz parte da equipe deste evento' : 'Não deu para abrir'}</h1>
    <p className="mb-6">{erro.status === 403 ? 'Peça para quem criou o evento adicionar sua matrícula ou seu e-mail em Ajustes, Equipe.' : erro.message}</p><div className="flex gap-2"><Button asChild><a href="#/">Ver meus eventos</a></Button><Button variant="outline" onClick={recarregar}>Tentar de novo</Button></div></div></Casca>;
  if (!e) return <Casca p={p} voltar><Abrindo /></Casca>;
  const Tela = real[3];
  const areas = e.papel === 'monitor' ? AREAS.filter(([k]) => k === 'dia') : AREAS;
  const [titulo, texto, botao] = (pergunta && PERGUNTA[pergunta]) || ['', '', ''];
  return (
    <div style={corVars(e.cor)}>
      <Casca p={p} voltar>
        <div className="grid gap-5 lg:grid-cols-[208px_minmax(0,1fr)]">
          <nav aria-label="Áreas do evento" className="vidro z-30 flex gap-1 rounded-3xl p-2 max-lg:fixed max-lg:inset-x-3 max-lg:bottom-[max(0.75rem,env(safe-area-inset-bottom))] max-lg:justify-between lg:sticky lg:top-4 lg:flex-col lg:self-start">
            {areas.map(([k, t, Ic]) => (
              <a key={k} href={`#/${slug}/${k}`} aria-current={k === real[0] ? 'page' : undefined}
                className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-2xl px-3.5 font-medium outline-ring transition-colors hover:bg-white/70 focus-visible:outline-3 aria-[current]:bg-ev aria-[current]:text-ev-tinta max-lg:flex-col max-lg:justify-center max-lg:gap-0.5 max-lg:px-0.5 max-lg:py-1.5 max-lg:text-[11px] lg:flex-none">
                <Ic className="size-5 shrink-0" aria-hidden /><span className="max-w-full truncate">{k === 'dia' ? <><span className="lg:hidden">No dia</span><span className="max-lg:hidden">{t}</span></> : k === 'programacao' ? <><span className="lg:hidden">Agenda</span><span className="max-lg:hidden">{t}</span></> : t}</span>
              </a>
            ))}
          </nav>
          <main id="conteudo" className="min-w-0 pb-28 lg:pb-16">
            {real[0] === 'resumo' ? <Capa e={e} mudar={mudar} /> : <h1 className="flex flex-wrap items-baseline gap-x-3 pt-1.5 text-[28px] tracking-tight">{real[1]}<a href={`#/${slug}/resumo`} className="truncate font-sans text-base font-medium text-muted-foreground hover:underline">{e.nome}</a></h1>}
            <div className="mt-5"><Ctx value={{ evento: e, ev, q, recarregar, mudarEstado: mudar }}><Tela key={real[0]} /></Ctx></div>
          </main>
        </div>
      </Casca>
      <Confirmar aberto={!!pergunta} fechar={() => setPergunta(null)} titulo={titulo} acao={botao} perigo fazer={() => fazer(pergunta!)}>{texto}</Confirmar>
    </div>
  );
}

/* Luz da cor do evento atrás de tudo: é ela que o vidro desfoca. */
function Casca({ p, voltar, children }: { p: Plataforma; voltar?: boolean; children: ReactNode }) {
  return (
    <div className="relative isolate min-h-dvh overflow-x-clip px-4 pt-2 sm:px-6">
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(60rem_38rem_at_-8%_-12%,color-mix(in_srgb,var(--ev)_34%,transparent),transparent_70%),radial-gradient(46rem_34rem_at_108%_4%,color-mix(in_srgb,var(--ev)_18%,transparent),transparent_72%)]" />
      <div className="mx-auto max-w-[1280px]"><Topo p={p} voltar={voltar} />{children}</div>
    </div>
  );
}

export function App() {
  const { slug, area, q } = useHash();
  const { dados: p, erro, recarregar } = useDados(() => api.get<Plataforma>('/plataforma'), []);
  if (erro) return <div className="mx-auto max-w-xl p-6 pt-24"><Falhou erro={erro} denovo={recarregar} /></div>;
  if (!p) return <div className="p-6"><Abrindo /></div>;
  return (
    <>
      {!p.pessoa ? <Entrar q={q} /> : !slug ? <Casca p={p}><MeusEventos p={p} /></Casca> : slug === 'novo' ? <Novo p={p} q={q} Casca={Casca} /> : <Gerenciar key={slug} slug={slug} area={area} q={q} p={p} />}
      <Toaster position="top-center" richColors />
    </>
  );
}
