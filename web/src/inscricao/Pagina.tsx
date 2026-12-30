/* Inscrição pública do evento. Dá para escolher e responder antes de entrar; o rascunho fica no aparelho até confirmar. */
import { CalendarDays, Check, ChevronRight, MapPin } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Confetti, type ConfettiRef } from '@/components/bits/Confetti';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { EXEMPLO, api, corVars, doEvento, mensagem, vagasDaAtividade, useDados, type Atividade, type Campos, type DadosDaPessoa, type ErroApi, type Evento, type FormInscricao, type Pergunta } from '@/lib/api';
import { CriarConta, erroDaConta, NovaSenha } from '@/lib/conta';
import { conta, dataLonga, periodo, quando } from '@/lib/datas';
import { DadosPedidos, erroDoCampo, Opcao, Resposta, bate, grupo } from '@/lib/formulario';
import { FormasDeEntrar } from '@/lib/entrar';
import { Marca } from '@/lib/marca';
import { cn } from '@/lib/utils';
import { FundoVivo } from '@/components/FundoVivo';
import type { Arte } from '@/components/CrachaVivo';
import { CrachaParado, CrachaPendurado, useArteDaPessoa, useLargo, type Rosto } from './CrachaDaPessoa';

type Respostas = Record<string, unknown>;
type Dados = {
  evento: Omit<Evento, 'papel'> & { papel: Evento['papel'] | 'participante' | null }; atividades: Atividade[]; inscricao: FormInscricao & { semLogin?: boolean; comConta?: boolean; ocupadas: number; situacao: 'antes' | 'aberta' | 'fechada' | 'esgotada' | 'espera' | 'externa' | 'livre' | 'encerrado' };
  meusDados?: DadosDaPessoa | null;
  minhaInscricao: { situacao: 'confirmada' | 'espera' | 'cancelada'; atividades: string[] } | null;
};
const slug = location.pathname.match(/^\/e\/([a-z0-9-]+)\//)?.[1] || (EXEMPLO ? 'semana-de-quimica' : '');
const ev = slug ? doEvento(slug) : api;
const CHAVE = `inscricao:${slug || location.host}`;
type Rascunho = { nome: string; email: string; dados: DadosDaPessoa; atividades: string[]; respostas: Respostas; porAtividade: Record<string, Respostas> };
const VAZIO: Rascunho = { nome: '', email: '', dados: {}, atividades: [], respostas: {}, porAtividade: {} };
const guardado = (): Rascunho => { try { return { ...VAZIO, ...JSON.parse(localStorage.getItem(CHAVE) || '{}') }; } catch { return VAZIO; } };
const guardar = (r: Rascunho | null) => { try { if (r) localStorage.setItem(CHAVE, JSON.stringify(r)); else localStorage.removeItem(CHAVE); } catch { /* sem armazenamento, segue só na memória */ } };

/* Leva ao campo com erro, com o cursor no fim do que já foi escrito. */
function irPara(id: string) {
  const el = document.getElementById(id);
  el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  el?.focus({ preventScroll: true });
  if (el instanceof HTMLInputElement && ['text', 'tel'].includes(el.type)) el.setSelectionRange(el.value.length, el.value.length);
}

export function Pagina() {
  const { dados: d, erro, recarregar } = useDados(() => ev.get<Dados>('/pagina'), []);
  const eu = useDados(() => ev.get<{ person: { name: string; photo?: string | null; course?: string | null; institution?: string | null } }>('/eu').then(({ person: p }): Rosto => ({ nome: p.name, linha: p.course || p.institution || '', foto: p.photo })).catch((x: ErroApi) => { if (x.status === 401) return null; throw x; }), []);
  useEffect(() => { if (d) document.title = `Inscrição, ${d.evento.nome}`; }, [d]);
  const [acabou, setAcabou] = useState(false);
  const largo = useLargo();
  const [escrito, setEscrito] = useState<Rosto>({ nome: '', linha: '' });
  const arte = useArteDaPessoa(ev, d?.evento as Evento | undefined, eu.dados ? { ...eu.dados, linha: eu.dados.linha || escrito.linha } : escrito);
  const [codigo, setCodigo] = useState(() => new URLSearchParams(location.search).get('senha'));
  const trocou = async () => { history.replaceState(null, '', location.pathname); await Promise.all([eu.recarregar(), recarregar()]); setCodigo(null); };
  if (erro) return <main className="mx-auto max-w-lg px-5 pt-[18vh]"><h1 className="mb-3 text-3xl">{erro.status === 404 ? 'Este evento não existe ou ainda não foi publicado' : 'Não deu para abrir a inscrição'}</h1><p className="mb-6">{erro.status === 404 ? 'Confira o endereço com quem mandou o link.' : erro.message}</p><Button variant="outline" onClick={recarregar}>Tentar de novo</Button></main>;
  if (!d) return <p className="abrindo p-8 text-muted-foreground" role="status">Abrindo…</p>;
  const { evento: e, inscricao: i, minhaInscricao: minha } = d;
  const abrirApp = <Button asChild size="lg" className="h-12 rounded-xl bg-ev px-7 text-base text-ev-tinta hover:bg-ev/90"><a href="./">Abrir o app</a></Button>;
  const sigla = igual(e.sigla) !== igual(e.nome) ? e.sigla : '';
  const inscrita = minha && minha.situacao !== 'cancelada';
  return (
    <div style={corVars(e.cor)} className="relative min-h-dvh">
      <header className="foco rounded-none! shadow-none!">
        <FundoVivo cor={e.cor} />
        <div className="mx-auto max-w-6xl px-5 pt-6 pb-20 sm:px-8 sm:pb-28 lg:pr-[440px]">
          {(e.logo || sigla) && <a href="./" aria-label={`Abrir ${e.sigla}`} className="flex w-fit items-center gap-3 font-titulo text-lg font-semibold hover:underline">{e.logo && <Marca nome={e.sigla} cor={e.cor} logo={arte?.logo} className="size-11" />}{sigla}</a>}
          <h1 className={cn('text-[clamp(2.3rem,5vw,4rem)] leading-[1.04] tracking-[-0.03em] text-balance [overflow-wrap:anywhere]', e.logo || sigla ? 'mt-8 sm:mt-10' : 'mt-6 sm:mt-12')}>{e.nome}</h1>
          <p className="mt-6 flex flex-wrap gap-x-7 gap-y-2 text-lg font-medium"><span className="flex items-center gap-2.5"><CalendarDays aria-hidden className="size-5" />{periodo(e.inicio, e.fim)}</span>{(e.local || e.modalidade === 'online') && <span className="flex items-center gap-2.5"><MapPin aria-hidden className="size-5" />{e.modalidade === 'online' ? 'On-line' : e.local}</span>}</p>
          {e.resumo && igual(e.resumo) !== igual(e.nome) && <p className="mt-4 max-w-[52ch] text-[17px] opacity-85">{e.resumo}</p>}
        </div>
      </header>
      {largo && arte && <CrachaPendurado arte={arte} festa={acabou} />}
      <main className="relative z-10 mx-auto -mt-12 max-w-6xl px-5 pb-20 sm:-mt-16 sm:px-8 lg:min-h-[480px] lg:pr-[440px]">
        {codigo ? <NovaSenha ev={ev} codigo={codigo} pronto={trocou} />
          : inscrita ? <Pronta d={d} arte={largo ? null : arte} acabou={acabou} mudou={recarregar} />
          : i.situacao === 'encerrado' ? <Recado t="Este evento já aconteceu"><Button asChild variant="outline" className="h-11 bg-white"><a href="./">Ver a programação</a></Button></Recado>
          : i.situacao === 'externa' ? <Recado t="A inscrição é feita em outro site"><Button asChild size="lg" className="h-12 rounded-xl bg-ev px-7 text-base text-ev-tinta hover:bg-ev/90"><a href={i.link}>Ir para a inscrição</a></Button></Recado>
          : i.situacao === 'livre' ? <Recado t="Entrada livre, é só chegar"><Button asChild size="lg" className="h-12 rounded-xl bg-ev px-7 text-base text-ev-tinta hover:bg-ev/90"><a href="./">Fazer meu crachá</a></Button></Recado>
          : i.situacao === 'antes' ? <Recado t={`A inscrição abre em ${quando(i.abre).replace(', ', ', às ')}`} />
          : i.situacao === 'fechada' ? <Recado t="A inscrição está fechada"><Button asChild variant="outline" className="h-11 bg-white"><a href="./">Ver a programação</a></Button></Recado>
          : i.situacao === 'esgotada' ? <Recado t="As vagas acabaram"><Button asChild variant="outline" className="h-11 bg-white"><a href="./">Ver a programação</a></Button></Recado>
          : i.modo === 'agenda' && (eu.dados || (i.comConta && !i.semLogin)) ? <Recado t="Escolha as atividades na agenda do app">{abrirApp}</Recado>
          : <Formulario d={d} eu={eu.dados} arte={largo ? null : arte} escrever={setEscrito} reler={async () => { await Promise.all([eu.recarregar(), recarregar()]); }} pronto={async () => { setAcabou(true); await recarregar(); }} />}
      </main>
    </div>
  );
}
const igual = (t: string) => t.trim().toLocaleLowerCase('pt-BR');
const Recado = ({ t, children }: { t: string; children?: ReactNode }) => <section className="placa p-7 sm:p-10"><h2 className="mb-6 text-2xl sm:text-3xl">{t}</h2>{children}</section>;

function Formulario({ d, eu, arte, escrever, reler, pronto }: { d: Dados; eu: Rosto | null; /** No celular o crachá vem antes do botão. */ arte: Arte | null; escrever: (r: Rosto) => void; reler: () => Promise<void>; pronto: () => Promise<void> }) {
  const { evento: e, inscricao: i } = d;
  const as = useMemo(() => d.atividades.filter((a) => a.inscricao?.aberta).map(vagasDaAtividade).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), [d.atividades]);
  const [r, setR] = useState<Rascunho>(() => { const g = guardado(); return { ...g, atividades: g.atividades.filter((id) => as.some((a) => a.id === id)) }; });
  const [erro, setErro] = useState('');
  const [ruim, setRuim] = useState('');
  const [indo, setIndo] = useState(false);
  const [entrar, setEntrar] = useState(false);
  const [deFora, setDeFora] = useState(() => i.modo === 'agenda' || !i.comConta || new URLSearchParams(location.search).get('como') === 'formulario');
  const identifica = !!i.semLogin && !eu;
  const semLogin = identifica && deFora;
  // A senha nunca vai para o rascunho guardado no aparelho.
  const [senha, setSenha] = useState('');
  const nova = { nome: r.nome, email: r.email, senha };
  // Com login, o que a conta já tem não é pedido de novo. No cadastro, o e-mail já é o da conta.
  const pedidos = (Object.keys(i.campos || {}) as (keyof Campos)[]).filter((k) => i.campos![k] && ((semLogin && k !== 'email') || (eu && d.meusDados && !d.meusDados[k])));
  useEffect(() => guardar(r), [r]);
  const linhaDoCracha = String(r.dados.curso || r.dados.instituicao || '');
  useEffect(() => escrever({ nome: semLogin ? r.nome : '', linha: linhaDoCracha }), [escrever, semLogin, r.nome, linhaDoCracha]);
  const escolhidas = as.filter((a) => r.atividades.includes(a.id));
  const troca = (a: Atividade) => setR((x) => ({ ...x, atividades: x.atividades.includes(a.id) ? x.atividades.filter((y) => y !== a.id) : [...x.atividades.filter((id) => { const b = as.find((y) => y.id === id); return b && grupo(a) !== grupo(b); }), a.id] }));
  const vazia = (v: unknown) => v === undefined || v === '' || (Array.isArray(v) && !v.length);
  const enviar = async () => {
    setErro(''); setRuim('');
    const naConta = semLogin && erroDaConta(nova);
    if (naConta) { setErro(naConta[1]); irPara(`p-${naConta[0]}`); return; }
    const semDado = pedidos.find((k) => erroDoCampo(k, r.dados[k]?.trim() || ''));
    if (semDado) { setErro(erroDoCampo(semDado, r.dados[semDado]?.trim() || '')); irPara(`d-${semDado}`); return; }
    const falta = i.perguntas.find((p) => p.obrigatoria && vazia(r.respostas[p.id])) ;
    const faltaAt = escolhidas.flatMap((a) => (a.inscricao!.perguntas || []).filter((p) => p.obrigatoria && vazia(r.porAtividade[a.id]?.[p.id])).map((p) => ({ p, id: `${a.id}-${p.id}` })))[0];
    const alvo = falta ? { p: falta, id: falta.id } : faltaAt;
    if (alvo) { setRuim(alvo.id); setErro(`Falta responder: ${alvo.p.rotulo}`); document.getElementById(`p-${alvo.id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    if (!eu && !semLogin) return setEntrar(true);
    setIndo(true);
    const limpar = (ps: Pergunta[], v: Respostas = {}) => Object.fromEntries(ps.filter((p) => !vazia(v[p.id])).map((p) => [p.id, v[p.id]]));
    try {
      await ev.post(semLogin ? '/inscricao/aberta' : '/eu/inscricao', { ...(semLogin ? { nome: r.nome.trim(), senha } : {}), dados: { ...Object.fromEntries(pedidos.map((k) => [k, r.dados[k]!.trim()])), ...(semLogin ? { email: r.email.trim() } : {}) }, respostas: limpar(i.perguntas, r.respostas), atividades: escolhidas.map((a) => a.id), formularios: Object.fromEntries(escolhidas.filter((a) => a.inscricao!.perguntas?.length).map((a) => [a.id, { respostas: limpar(a.inscricao!.perguntas || [], r.porAtividade[a.id]) }])) });
      guardar(null);
      if (semLogin) await reler();
      await pronto();
      scrollTo({ top: 0, behavior: 'smooth' });
    } catch (x) { if ((x as ErroApi).status === 401) setEntrar(true); else setErro(mensagem(x)); } finally { setIndo(false); }
  };
  const confirmar = (x: FormEvent) => { x.preventDefault(); void enviar(); };
  const dias = [...new Set(as.map((a) => a.date))];
  const espera = i.situacao === 'espera';
  const soConfirmar = !identifica && !pedidos.length && !i.perguntas.length && !as.length;
  return (
    <div className="grid gap-5">
        {espera && <p className="rounded-2xl bg-[#fdeccd] px-5 py-4 text-[#5a3100]">Vagas esgotadas. Entre na lista de espera.</p>}
        {(identifica || pedidos.length > 0) && <section id="conta" className="placa p-5 sm:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4"><h2 className="text-2xl sm:text-[1.75rem]">{identifica ? 'Quem é você?' : 'Seus dados'}</h2>
            {identifica && <div role="radiogroup" aria-label="Você já tem conta?" className="flex rounded-full bg-secondary p-1 max-sm:w-full">
              {([[true, 'Criar conta'], [false, 'Já tenho conta']] as const).map(([v, t]) => <button key={t} type="button" role="radio" aria-checked={deFora === v} onClick={() => { setDeFora(v); setErro(''); }} className="h-11 rounded-full px-5 font-semibold text-muted-foreground outline-ring transition-colors hover:text-foreground focus-visible:outline-3 aria-checked:bg-white aria-checked:text-foreground aria-checked:shadow-sm max-sm:flex-1 max-sm:px-2">{t}</button>)}</div>}</div>
          {deFora || !identifica ? <form noValidate onSubmit={confirmar}>{semLogin && <CriarConta valor={nova} mudar={(c) => { setSenha(c.senha); setR((x) => ({ ...x, nome: c.nome, email: c.email })); }} />}
          {pedidos.length > 0 && <div id="dados" className={cn(semLogin && 'mt-4')}><DadosPedidos lista={pedidos} valor={r.dados} mudar={(dados) => setR((x) => ({ ...x, dados }))} /></div>}<button type="submit" hidden /></form>
            : <FormasDeEntrar ev={ev} volta="inscricao" criar={() => { setDeFora(true); setTimeout(() => irPara('p-nome'), 50); }} entrou={reler} />}
        </section>}
      <form noValidate onSubmit={confirmar} className="grid gap-5">
        {i.perguntas.length > 0 && <section className="placa grid gap-7 p-5 sm:p-8"><h2 className="text-2xl sm:text-[1.75rem]">Sobre você</h2>{i.perguntas.map((p) => <Resposta key={p.id} p={p} id={p.id} ruim={ruim === p.id} valor={r.respostas[p.id]} mudar={(v) => setR((x) => ({ ...x, respostas: { ...x.respostas, [p.id]: v } }))} />)}</section>}
        {as.length > 0 && <section className="placa p-5 sm:p-8"><div className="flex flex-wrap items-baseline justify-between gap-x-4"><h2 className="text-2xl sm:text-[1.75rem]">O que você quer fazer?</h2>{escolhidas.length > 0 && <span className="font-semibold text-(--ev-forte)">{conta(escolhidas.length, 'escolhida', 'escolhidas')}</span>}</div>
          {dias.map((dia) => <div key={dia} className="mt-6"><h3 className="mb-3 font-sans text-base font-semibold text-muted-foreground first-letter:uppercase">{dataLonga(dia)}</h3><div className="grid gap-2.5">{as.filter((a) => a.date === dia).map((a) => <Opcao key={a.id} a={a} escolhida={r.atividades.includes(a.id)} choca={escolhidas.find((b) => bate(a, b) && grupo(a) !== grupo(b))} troca={() => troca(a)}>
            {(a.inscricao!.perguntas || []).map((p) => <Resposta key={p.id} p={p} id={`${a.id}-${p.id}`} ruim={ruim === `${a.id}-${p.id}`} valor={r.porAtividade[a.id]?.[p.id]} mudar={(v) => setR((x) => ({ ...x, porAtividade: { ...x.porAtividade, [a.id]: { ...x.porAtividade[a.id], [p.id]: v } } }))} />)}</Opcao>)}</div></div>)}</section>}
        <div className={soConfirmar ? 'placa p-5 sm:p-8' : 'mt-2'}>
          {soConfirmar && <h2 className="mb-6 text-2xl sm:text-[1.75rem]">Falta só confirmar</h2>}
          {arte && <div className="mb-8"><CrachaParado arte={arte} /></div>}
          <p role="alert" className="mb-3 font-medium text-destructive empty:hidden">{erro}</p>
          <Button size="lg" disabled={indo} className="h-16 w-full rounded-full bg-ev text-xl font-semibold text-ev-tinta shadow-lg hover:bg-ev/90">{indo ? 'Confirmando…' : espera ? 'Entrar na lista de espera' : semLogin ? 'Criar conta e me inscrever' : 'Confirmar inscrição'}{!indo && <ChevronRight className="size-5" />}</Button>
        </div>
      </form>
      <Dialog open={entrar} onOpenChange={setEntrar}><DialogContent className="max-h-[92dvh] overflow-y-auto"><DialogHeader><DialogTitle className="text-2xl">Quem é você?</DialogTitle><DialogDescription className="sr-only">Entre para confirmar. O que você marcou continua aqui.</DialogDescription></DialogHeader>
        <FormasDeEntrar ev={ev} volta="inscricao" criar={i.semLogin ? () => { setDeFora(true); setEntrar(false); setTimeout(() => irPara('p-nome'), 250); } : undefined} entrou={async () => { await reler(); setEntrar(false); }} /></DialogContent></Dialog>
    </div>
  );
}

function Pronta({ d, arte, acabou, mudou }: { d: Dados; arte: Arte | null; acabou: boolean; mudou: () => Promise<void> }) {
  const { evento: e, inscricao: i, minhaInscricao: m } = d;
  const [conferir, setConferir] = useState(false);
  const [erro, setErro] = useState('');
  const minhas = d.atividades.filter((a) => m!.atividades.includes(a.id));
  const ok = m!.situacao === 'confirmada';
  const confete = useRef<ConfettiRef>(null);
  useEffect(() => { if (ok && acabou) confete.current?.fire({ particleCount: 140, spread: 100, origin: { y: 0.4 }, disableForReducedMotion: true }); }, [ok, acabou]);
  return (
    <section className="placa overflow-hidden p-6 sm:p-10">
      <Confetti ref={confete} manualstart className="pointer-events-none fixed inset-0 z-50 size-full" />
      <div>
        <h2 className="flex items-center gap-4 text-[clamp(2rem,5vw,3.2rem)] leading-[1.05] tracking-[-0.03em]">{ok && <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-[#17653f] text-white"><Check className="size-7" /></span>}{ok ? 'Você está dentro' : i.aprovacao ? 'Inscrição em análise' : 'Você está na lista de espera'}</h2>
        {ok && i.mensagem && <p className="mt-4 text-lg">{i.mensagem}</p>}
        {!ok && <p className="mt-4 text-lg">A resposta aparece nesta página.</p>}
        {minhas.length > 0 && <ul aria-label="Suas atividades" className="mt-6 grid gap-2">{minhas.map((a) => <li key={a.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-2xl bg-secondary/60 px-4 py-3"><b className="font-titulo text-xl tabular-nums">{a.time}</b><span><b className="font-semibold">{a.title}</b><span className="block text-[15px] text-muted-foreground first-letter:uppercase">{dataLonga(a.date)}{a.room && `, ${a.room}`}</span></span></li>)}</ul>}
        {arte && <div className="mt-8"><CrachaParado arte={arte} /></div>}
        <div className="mt-8 flex flex-wrap gap-2.5"><Button asChild size="lg" className="h-13 rounded-full bg-ev px-7 text-base text-ev-tinta hover:bg-ev/90"><a href="./">Abrir meu crachá</a></Button>
          {!conferir ? <Button variant="ghost" className="h-13 rounded-full" onClick={() => setConferir(true)}>Não vou mais</Button> : <Button variant="destructive" className="h-13 rounded-full" onClick={async () => { try { await ev.del('/eu/inscricao'); await mudou(); } catch (x) { setErro(mensagem(x)); } }}>Cancelar minha inscrição</Button>}</div>
        <p role="alert" className="mt-2 font-medium text-destructive empty:hidden">{erro}</p>
      </div>
    </section>
  );
}
