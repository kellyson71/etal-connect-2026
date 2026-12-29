/* Inscrição pública do evento. Dá para escolher e responder antes de entrar; o rascunho fica no aparelho até confirmar. */
import { CalendarDays, Check, MapPin } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { EXEMPLO, api, corVars, doEvento, mensagem, useDados, type Atividade, type ErroApi, type Evento, type FormInscricao, type Pergunta } from '@/lib/api';
import { Cracha } from '@/lib/cracha';
import { conta, dataLonga, periodo, quando } from '@/lib/datas';
import { FormasDeEntrar } from '@/lib/entrar';
import { cn } from '@/lib/utils';

type Respostas = Record<string, unknown>;
type Dados = {
  evento: Evento; atividades: Atividade[]; inscricao: FormInscricao & { ocupadas: number; situacao: 'antes' | 'aberta' | 'fechada' | 'esgotada' | 'espera' | 'externa' | 'livre' };
  minhaInscricao: { situacao: 'confirmada' | 'espera' | 'cancelada'; atividades: string[] } | null;
};
const slug = location.pathname.match(/^\/e\/([a-z0-9-]+)\//)?.[1] || (EXEMPLO ? 'semana-de-quimica' : '');
const ev = slug ? doEvento(slug) : api;
const CHAVE = `inscricao:${slug || location.host}`;
type Rascunho = { atividades: string[]; respostas: Respostas; porAtividade: Record<string, Respostas> };
const VAZIO: Rascunho = { atividades: [], respostas: {}, porAtividade: {} };
const guardado = (): Rascunho => { try { return { ...VAZIO, ...JSON.parse(localStorage.getItem(CHAVE) || '{}') }; } catch { return VAZIO; } };
const guardar = (r: Rascunho | null) => { try { if (r) localStorage.setItem(CHAVE, JSON.stringify(r)); else localStorage.removeItem(CHAVE); } catch { /* sem armazenamento, segue só na memória */ } };

export function Pagina() {
  const { dados: d, erro, recarregar } = useDados(() => ev.get<Dados>('/pagina'), []);
  const eu = useDados(() => ev.get<{ person: { name: string } }>('/eu').then((r) => ({ nome: r.person.name })).catch((x: ErroApi) => { if (x.status === 401) return null; throw x; }), []);
  useEffect(() => { if (d) document.title = `Inscrição, ${d.evento.nome}`; }, [d]);
  if (erro) return <main className="mx-auto max-w-lg px-5 pt-[18vh]"><h1 className="mb-3 text-3xl">{erro.status === 404 ? 'Este evento não existe ou ainda não foi publicado' : 'Não deu para abrir a inscrição'}</h1><p className="mb-6">{erro.status === 404 ? 'Confira o endereço com quem mandou o link.' : erro.message}</p><Button variant="outline" onClick={recarregar}>Tentar de novo</Button></main>;
  if (!d) return <p className="abrindo p-8 text-muted-foreground" role="status">Abrindo…</p>;
  const { evento: e, inscricao: i, minhaInscricao: minha } = d;
  const inscrita = minha && minha.situacao !== 'cancelada';
  return (
    <div style={corVars(e.cor)} className="min-h-dvh">
      <header className="relative isolate overflow-hidden bg-ev text-ev-tinta">
        <span aria-hidden className="pointer-events-none absolute -top-12 -right-4 -z-10 font-titulo text-[17rem] leading-none font-bold tracking-tighter opacity-[0.09] select-none sm:text-[26rem]">{+e.inicio.slice(8)}</span>
        <div className="mx-auto max-w-5xl px-5 pt-6 pb-12 sm:px-8 sm:pb-16">
          <a href="./" className="font-titulo font-semibold hover:underline">{e.sigla}</a>
          <h1 className="mt-12 max-w-[17ch] text-[clamp(2.1rem,6.4vw,4.3rem)] leading-[1.02] tracking-[-0.03em] [overflow-wrap:anywhere] sm:mt-16">{e.nome}</h1>
          {e.resumo && <p className="mt-4 max-w-[46ch] text-lg sm:text-xl">{e.resumo}</p>}
          <p className="mt-7 flex flex-wrap gap-x-7 gap-y-2 text-[17px] font-medium"><span className="flex items-center gap-2"><CalendarDays aria-hidden className="size-5" />{periodo(e.inicio, e.fim)}</span>{(e.local || e.modalidade === 'online') && <span className="flex items-center gap-2"><MapPin aria-hidden className="size-5" />{e.modalidade === 'online' ? 'On-line' : e.local}</span>}</p>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-9 sm:px-8 sm:py-12">
        {inscrita ? <Pronta d={d} nome={eu.dados?.nome || ''} mudou={recarregar} />
          : i.situacao === 'externa' ? <Recado t="A inscrição é feita em outro site"><Button asChild size="lg" className="h-12 rounded-xl bg-ev px-7 text-base text-ev-tinta hover:bg-ev/90"><a href={i.link}>Ir para a inscrição</a></Button></Recado>
          : i.situacao === 'livre' ? <Recado t="Entrada livre, é só chegar"><Button asChild size="lg" className="h-12 rounded-xl bg-ev px-7 text-base text-ev-tinta hover:bg-ev/90"><a href="./">Fazer meu crachá</a></Button></Recado>
          : i.situacao === 'antes' ? <Recado t={`A inscrição abre em ${quando(i.abre).replace(', ', ', às ')}`} />
          : i.situacao === 'fechada' ? <Recado t="A inscrição está fechada"><Button asChild variant="outline" className="h-11 bg-white"><a href="./">Ver a programação</a></Button></Recado>
          : i.situacao === 'esgotada' ? <Recado t="As vagas acabaram"><Button asChild variant="outline" className="h-11 bg-white"><a href="./">Ver a programação</a></Button></Recado>
          : <Formulario d={d} eu={eu.dados} reler={async () => { await eu.recarregar(); }} pronto={recarregar} />}
      </main>
    </div>
  );
}
const Recado = ({ t, children }: { t: string; children?: ReactNode }) => <section className="placa p-7 sm:p-10"><h2 className="mb-6 text-2xl sm:text-3xl">{t}</h2>{children}</section>;

const bate = (a: Atividade, b: Atividade) => a.id !== b.id && a.date === b.date && a.time < b.end && b.time < a.end;
const grupo = (a: Atividade) => a.inscricao?.grupo || '';

function Formulario({ d, eu, reler, pronto }: { d: Dados; eu: { nome: string } | null; reler: () => Promise<void>; pronto: () => Promise<void> }) {
  const { evento: e, inscricao: i } = d;
  const as = useMemo(() => d.atividades.filter((a) => a.inscricao?.aberta).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), [d.atividades]);
  const [r, setR] = useState<Rascunho>(() => { const g = guardado(); return { ...g, atividades: g.atividades.filter((id) => as.some((a) => a.id === id)) }; });
  const [erro, setErro] = useState('');
  const [ruim, setRuim] = useState('');
  const [indo, setIndo] = useState(false);
  const [entrar, setEntrar] = useState(false);
  useEffect(() => guardar(r), [r]);
  const escolhidas = as.filter((a) => r.atividades.includes(a.id));
  const troca = (a: Atividade) => setR((x) => ({ ...x, atividades: x.atividades.includes(a.id) ? x.atividades.filter((y) => y !== a.id) : [...x.atividades.filter((id) => { const b = as.find((y) => y.id === id)!; return !(grupo(a) && grupo(a) === grupo(b)); }), a.id] }));
  const vazia = (v: unknown) => v === undefined || v === '' || (Array.isArray(v) && !v.length);
  const enviar = async () => {
    setErro(''); setRuim('');
    const falta = i.perguntas.find((p) => p.obrigatoria && vazia(r.respostas[p.id])) ;
    const faltaAt = escolhidas.flatMap((a) => (a.inscricao!.perguntas || []).filter((p) => p.obrigatoria && vazia(r.porAtividade[a.id]?.[p.id])).map((p) => ({ p, id: `${a.id}-${p.id}` })))[0];
    const alvo = falta ? { p: falta, id: falta.id } : faltaAt;
    if (alvo) { setRuim(alvo.id); setErro(`Falta responder: ${alvo.p.rotulo}`); document.getElementById(`p-${alvo.id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    if (!eu) return setEntrar(true);
    setIndo(true);
    const limpar = (ps: Pergunta[], v: Respostas = {}) => Object.fromEntries(ps.filter((p) => !vazia(v[p.id])).map((p) => [p.id, v[p.id]]));
    try {
      await ev.post('/eu/inscricao', { respostas: limpar(i.perguntas, r.respostas), atividades: r.atividades, formularios: Object.fromEntries(escolhidas.filter((a) => a.inscricao!.perguntas?.length).map((a) => [a.id, { respostas: limpar(a.inscricao!.perguntas, r.porAtividade[a.id]) }])) });
      guardar(null);
      await pronto();
      scrollTo({ top: 0, behavior: 'smooth' });
    } catch (x) { if ((x as ErroApi).status === 401) setEntrar(true); else setErro(mensagem(x)); } finally { setIndo(false); }
  };
  const dias = [...new Set(as.map((a) => a.date))];
  const espera = i.situacao === 'espera';
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_290px] lg:gap-10">
      <form noValidate onSubmit={(x) => { x.preventDefault(); enviar(); }} className="grid gap-6">
        {espera && <p className="rounded-2xl bg-[#fdeccd] px-5 py-4 text-[#5a3100]">As vagas acabaram. Você entra na lista de espera e, se alguém desistir, a vaga é sua.</p>}
        {as.length > 0 && <section className="placa p-5 sm:p-8"><h2 className="text-2xl">O que você quer fazer?</h2><p className="mt-1 text-muted-foreground">Estas pedem inscrição. O resto da programação é só chegar.</p>
          {dias.map((dia) => <div key={dia} className="mt-7"><h3 className="mb-1 text-lg first-letter:uppercase">{dataLonga(dia)}</h3>{as.filter((a) => a.date === dia).map((a) => <Opcao key={a.id} a={a} escolhida={r.atividades.includes(a.id)} choca={escolhidas.find((b) => bate(a, b) && !(grupo(a) && grupo(a) === grupo(b)))} troca={() => troca(a)}>
            {(a.inscricao!.perguntas || []).map((p) => <Resposta key={p.id} p={p} id={`${a.id}-${p.id}`} ruim={ruim === `${a.id}-${p.id}`} valor={r.porAtividade[a.id]?.[p.id]} mudar={(v) => setR((x) => ({ ...x, porAtividade: { ...x.porAtividade, [a.id]: { ...x.porAtividade[a.id], [p.id]: v } } }))} />)}</Opcao>)}</div>)}</section>}
        {i.perguntas.length > 0 && <section className="placa grid gap-7 p-5 sm:p-8"><h2 className="text-2xl">Sobre você</h2>{i.perguntas.map((p) => <Resposta key={p.id} p={p} id={p.id} ruim={ruim === p.id} valor={r.respostas[p.id]} mudar={(v) => setR((x) => ({ ...x, respostas: { ...x.respostas, [p.id]: v } }))} />)}</section>}
        <div>
          <p role="alert" className="mb-3 font-medium text-destructive empty:hidden">{erro}</p>
          <Button size="lg" disabled={indo} className="h-14 w-full rounded-2xl bg-ev text-lg text-ev-tinta hover:bg-ev/90 sm:w-auto sm:px-10">{indo ? 'Confirmando…' : espera ? 'Entrar na lista de espera' : 'Confirmar inscrição'}</Button>
          <p className="mt-3 text-muted-foreground">{eu ? `Você entrou como ${eu.nome}.` : 'No próximo passo você entra com a sua conta. O que marcou aqui fica guardado.'}</p>
        </div>
      </form>
      <aside className="sticky top-6 max-lg:hidden"><Cracha nome={e.sigla} pessoa={eu?.nome || 'Seu nome'} linha={escolhidas.length ? conta(escolhidas.length, 'atividade escolhida', 'atividades escolhidas') : periodo(e.inicio, e.fim)} /></aside>
      <Dialog open={entrar} onOpenChange={setEntrar}><DialogContent className="max-h-[92dvh] overflow-y-auto"><DialogHeader><DialogTitle className="text-2xl">Quem é você?</DialogTitle><DialogDescription className="text-base">Nome e e-mail vêm da sua conta. O que você marcou continua aqui.</DialogDescription></DialogHeader>
        <FormasDeEntrar ev={ev} comEmail volta="inscricao" entrou={async () => { await reler(); setEntrar(false); }} /></DialogContent></Dialog>
    </div>
  );
}

function Opcao({ a, escolhida, choca, troca, children }: { a: Atividade; escolhida: boolean; choca?: Atividade; troca: () => void; children: ReactNode }) {
  const livres = a.seats ? a.seats - a.taken : null;
  const cheia = livres !== null && livres <= 0;
  const travada = !escolhida && (cheia || !!choca);
  const id = `a-${a.id}`;
  return (
    <div className={cn('border-t first-of-type:border-0', travada && 'text-muted-foreground')}>
      <label htmlFor={id} className={cn('grid min-h-16 grid-cols-[28px_minmax(0,1fr)_auto] items-start gap-x-3 py-4', travada ? 'cursor-not-allowed' : 'cursor-pointer')}>
        <Checkbox id={id} checked={escolhida} disabled={travada} onCheckedChange={troca} className="mt-0.5 size-6 rounded-lg border-input data-[state=checked]:border-ev data-[state=checked]:bg-ev data-[state=checked]:text-ev-tinta" />
        <span><b className="block text-[17px] leading-snug font-semibold">{a.title}</b><span className="mt-0.5 block text-[15px] text-muted-foreground">{a.time} às {a.end}{a.room && `, ${a.room}`}{a.speaker && `. Com ${a.speaker}`}</span>{choca && !escolhida && !cheia && <span className="mt-1 block text-[15px] font-medium text-[#8a4b00]">Mesmo horário de {choca.title}</span>}</span>
        <span className={cn('pt-0.5 text-[15px] whitespace-nowrap tabular-nums', !cheia && livres !== null && livres <= 5 && 'font-semibold text-[#8a4b00]')}>{cheia ? 'Lotada' : livres !== null ? conta(livres, 'vaga', 'vagas') : ''}</span>
      </label>
      {escolhida && <div className="grid gap-6 pb-5 pl-10 empty:hidden">{children}</div>}
    </div>
  );
}

function Resposta({ p, id, valor, mudar, ruim }: { p: Pergunta; id: string; valor: unknown; mudar: (v: unknown) => void; ruim: boolean }) {
  const campo = 'h-12 bg-white text-base md:text-base';
  const opcao = 'flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-input bg-white px-4 py-2 has-[[data-state=checked]]:border-ev has-[[data-state=checked]]:ring-1 has-[[data-state=checked]]:ring-ev';
  const v = valor as string | undefined;
  const lista = (valor as string[]) || [];
  const grupoDe = p.tipo === 'escolha' || p.tipo === 'sim_nao' || p.tipo === 'varias';
  return (
    <div id={`p-${id}`} role={grupoDe ? 'group' : undefined} aria-labelledby={`r-${id}`} className={cn(ruim && 'rounded-xl outline-2 outline-offset-8 outline-destructive')}>
      <label id={`r-${id}`} htmlFor={grupoDe ? undefined : `c-${id}`} className="mb-2 block text-[17px] font-semibold">{p.rotulo}{!p.obrigatoria && <span className="font-normal text-muted-foreground"> (opcional)</span>}</label>
      {p.ajuda && <p className="-mt-1 mb-2 text-[15px] text-muted-foreground">{p.ajuda}</p>}
      {p.tipo === 'escolha' ? <RadioGroup value={v || ''} onValueChange={mudar} aria-labelledby={`r-${id}`} className="flex flex-wrap gap-2">{p.opcoes.map((o) => <label key={o} className={opcao}><RadioGroupItem value={o} />{o}</label>)}</RadioGroup>
        : p.tipo === 'sim_nao' ? <RadioGroup value={valor === undefined ? '' : valor ? 's' : 'n'} onValueChange={(x) => mudar(x === 's')} aria-labelledby={`r-${id}`} className="flex gap-2">{[['s', 'Sim'], ['n', 'Não']].map(([k, t]) => <label key={k} className={opcao}><RadioGroupItem value={k} />{t}</label>)}</RadioGroup>
        : p.tipo === 'varias' ? <div className="flex flex-wrap gap-2">{p.opcoes.map((o) => <label key={o} className={opcao}><Checkbox checked={lista.includes(o)} onCheckedChange={(x) => mudar(x === true ? [...lista, o] : lista.filter((y) => y !== o))} className="size-5" />{o}</label>)}</div>
        : p.tipo === 'longo' ? <Textarea id={`c-${id}`} rows={4} maxLength={5000} value={v || ''} onChange={(x) => mudar(x.target.value)} className="bg-white text-base md:text-base" />
        : p.tipo === 'numero' ? <Input id={`c-${id}`} type="number" step="any" value={(valor as number) ?? ''} onChange={(x) => mudar(x.target.value === '' ? undefined : x.target.valueAsNumber)} className={cn(campo, 'max-w-52')} />
        : <Input id={`c-${id}`} type={p.tipo === 'telefone' ? 'tel' : 'text'} autoComplete={p.tipo === 'telefone' ? 'tel' : undefined} maxLength={p.tipo === 'telefone' ? 24 : 500} value={v || ''} onChange={(x) => mudar(x.target.value)} className={campo} />}
    </div>
  );
}

function Pronta({ d, nome, mudou }: { d: Dados; nome: string; mudou: () => Promise<void> }) {
  const { evento: e, inscricao: i, minhaInscricao: m } = d;
  const [conferir, setConferir] = useState(false);
  const [erro, setErro] = useState('');
  const minhas = d.atividades.filter((a) => m!.atividades.includes(a.id));
  const ok = m!.situacao === 'confirmada';
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_290px] lg:gap-12">
      <section className="placa p-6 sm:p-9">
        <h2 className="flex items-start gap-3 text-3xl leading-tight">{ok && <span aria-hidden className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-[#17653f] text-white"><Check className="size-5" /></span>}{ok ? 'Você está dentro' : i.aprovacao ? 'Recebemos sua inscrição' : 'Você está na lista de espera'}</h2>
        <p className="mt-3 text-lg">{ok ? i.mensagem || 'No dia, abra seu crachá no app e leia o QR da recepção.' : i.aprovacao ? 'A equipe do evento vai conferir. A resposta aparece aqui.' : 'Se alguém desistir, sua inscrição é confirmada e aparece aqui.'}</p>
        {minhas.length > 0 && <><h3 className="mt-7 mb-1 text-lg">Suas atividades</h3><ul>{minhas.map((a) => <li key={a.id} className="border-t py-3 first:border-0"><b className="font-semibold">{a.title}</b><span className="block text-[15px] text-muted-foreground first-letter:uppercase">{dataLonga(a.date)}, {a.time}{a.room && `, ${a.room}`}</span></li>)}</ul></>}
        <div className="mt-7 flex flex-wrap gap-2.5"><Button asChild size="lg" className="h-12 rounded-xl bg-ev px-7 text-base text-ev-tinta hover:bg-ev/90"><a href="./">Abrir meu crachá</a></Button>
          {!conferir ? <Button variant="ghost" className="h-12" onClick={() => setConferir(true)}>Não vou mais</Button> : <Button variant="destructive" className="h-12" onClick={async () => { try { await ev.del('/eu/inscricao'); await mudou(); } catch (x) { setErro(mensagem(x)); } }}>Cancelar minha inscrição</Button>}</div>
        <p role="alert" className="mt-2 font-medium text-destructive empty:hidden">{erro}</p>
      </section>
      <div className="justify-self-center"><Cracha nome={e.sigla} pessoa={nome} linha={periodo(e.inicio, e.fim)} /></div>
    </div>
  );
}
