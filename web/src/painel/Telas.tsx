/* O que a pessoa vê no celular, com as mesmas peças do formulário de verdade. A moldura é o iPhone do Magic UI. */
import { CalendarDays, Check, MapPin } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { FundoVivo } from '@/components/FundoVivo';
import { Iphone } from '@/components/ui/iphone';
import { corVars, type Atividade, type Campo, type FormInscricao, type Pergunta } from '@/lib/api';
import { CriarConta } from '@/lib/conta';
import { DadosPedidos, Opcao, Resposta } from '@/lib/formulario';
import { Marca } from '@/lib/marca';
import { cn } from '@/lib/utils';

const nada = () => {};
/** Rola até o que acabou de entrar. O conteúdo é só para ver: não recebe foco nem clique. */
export function Celular({ chaves = [], className, children }: { chaves?: string[]; className?: string; children: ReactNode }) {
  const rolo = useRef<HTMLDivElement>(null), antes = useRef(chaves), todas = chaves.join();
  useEffect(() => {
    const r = rolo.current, k = chaves.find((x) => !antes.current.includes(x));
    antes.current = chaves;
    const novo = r && k ? r.querySelector<HTMLElement>(`[data-campo="${CSS.escape(k)}"], #${CSS.escape(`p-previa-${k}`)}`) : null;
    // A tela pode estar em escala: a distância medida volta para o tamanho de origem.
    if (r && novo) { const cx = r.getBoundingClientRect(); r.scrollTo({ top: r.scrollTop + (novo.getBoundingClientRect().top - cx.top) * (r.offsetHeight / cx.height) - r.clientHeight / 2, behavior: 'smooth' }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todas]);
  return <Iphone className={cn('drop-shadow-[0_34px_50px_rgb(20_27_43/0.32)]', className)}><div ref={rolo} className="h-full overflow-y-auto overscroll-contain bg-background [scrollbar-width:none]"><div inert>{children}</div></div></Iphone>;
}

/* A agenda do app no modo "Direto no app": um toque inscreve. */
function TelaAgenda({ as }: { as: Atividade[] }) {
  return <div className="placa p-5"><b className="mb-4 block font-titulo text-2xl font-semibold">Programação</b><div className="grid gap-2.5">
    {as.slice(0, 5).map((a, i) => <div key={a.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-secondary/60 p-3.5"><b className="font-titulo text-lg tabular-nums">{a.time}</b><span className="min-w-0 leading-tight"><b className="line-clamp-2 font-semibold">{a.title}</b>{a.room && <span className="block truncate text-[15px] text-muted-foreground">{a.room}</span>}</span>
      {i ? <span className="rounded-full bg-ev px-4 py-2 text-[15px] font-semibold text-ev-tinta">Inscrever</span> : <span className="flex items-center gap-1 text-[15px] font-semibold text-[#17653f]"><Check aria-hidden className="size-4.5" />Inscrito</span>}</div>)}
    {!as.length && <p className="text-lg text-muted-foreground">As atividades com inscrição aparecem aqui.</p>}</div></div>;
}

type Dados = { nome: string; cor: string; logo?: string; quando: string; local?: string };
export function TelaInscricao({ e, modo = 'app', campos, perguntas, atividades = [], contas, comNome = true }: { e: Dados; modo?: FormInscricao['modo']; campos: Campo[]; perguntas: Pergunta[]; atividades?: Atividade[]; contas?: ReactNode; comNome?: boolean }) {
  return <div style={corVars(e.cor)}>
    <div className="relative isolate overflow-hidden px-6 pt-22 pb-20 text-ev-tinta"><div aria-hidden className="absolute inset-0 -z-10 bg-ev"><FundoVivo cor={e.cor} /></div>
      <Marca nome={e.nome} cor={e.cor} logo={e.logo} className="mb-4 size-16" />
      <b className="line-clamp-3 font-titulo text-[2.1rem] leading-[1.03] font-semibold tracking-[-0.03em]">{e.nome}</b>
      <span className="mt-3 flex items-center gap-2 text-[17px] font-medium"><CalendarDays className="size-5" />{e.quando}</span>{e.local && <span className="mt-1 flex items-center gap-2 text-[17px] font-medium"><MapPin className="size-5 shrink-0" /><span className="truncate">{e.local}</span></span>}</div>
    <div className="relative -mt-11 grid grid-cols-[minmax(0,1fr)] gap-4 px-4 pb-12">
      {modo === 'agenda' && <TelaAgenda as={atividades} />}
      {(modo === 'livre' || modo === 'externa') && <div className="placa p-6 font-titulo text-2xl font-semibold">{modo === 'livre' ? 'Entrada livre, é só chegar' : 'A inscrição é feita em outro site'}</div>}
      {modo === 'app' && <>
        {atividades.length > 0 && <div className="placa p-5"><b className="mb-4 block font-titulo text-2xl font-semibold">O que você quer fazer?</b><div className="grid gap-2.5">{atividades.slice(0, 3).map((a, i) => <Opcao key={a.id} a={a} escolhida={!i} troca={nada}>{null}</Opcao>)}</div></div>}
        {contas && <div className="placa p-5"><b className="mb-4 block font-titulo text-2xl font-semibold">Quem é você?</b>{contas}</div>}
        {comNome && <div className="placa p-5"><b className="mb-4 block font-titulo text-2xl font-semibold">Crie sua conta</b><CriarConta valor={{ nome: '', email: '', senha: '' }} mudar={nada} /></div>}
        {campos.some((k) => k !== 'email') && <div className="placa p-5"><b className="mb-4 block font-titulo text-2xl font-semibold">{contas ? 'Só falta' : 'Seus dados'}</b><DadosPedidos lista={campos.filter((k) => k !== 'email')} valor={{}} mudar={nada} /></div>}
        {perguntas.length > 0 && <div className="placa grid grid-cols-[minmax(0,1fr)] gap-6 p-5"><b className="font-titulo text-2xl font-semibold">Sobre você</b>{perguntas.map((p) => <Resposta key={p.id} p={{ ...p, rotulo: p.rotulo || 'Sua pergunta' }} id={`previa-${p.id}`} valor={undefined} mudar={nada} ruim={false} />)}</div>}
      </>}
      {modo !== 'agenda' && <span className="flex h-15 items-center justify-center rounded-full bg-ev text-lg font-semibold text-ev-tinta shadow-lg">{modo === 'livre' ? 'Fazer meu crachá' : modo === 'externa' ? 'Ir para a inscrição' : comNome ? 'Criar conta e me inscrever' : 'Confirmar inscrição'}</span>}</div>
  </div>;
}
