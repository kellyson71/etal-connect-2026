/* Inscrição: à esquerda as regras e perguntas; à direita, a página como a pessoa vê no celular. */
import { ArrowRight, CalendarCheck2, Check, ClipboardList, DoorOpen, Plus, ExternalLink, ListOrdered, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { EXEMPLO, inscreveAqui, mensagem, programacao, useDados, type Atividade, type Campos, type FormInscricao } from '@/lib/api';
import { periodo } from '@/lib/datas';
import { CAMPOS } from '@/lib/formulario';
import { Celular, TelaInscricao } from './Telas';
import { urlDaLogo } from '@/lib/marca';
import { PAINEL } from '@/lib/rota';
import { cn } from '@/lib/utils';
import { useEvento, useSujo } from './App';
import { Abrindo, BarraSalvar, BotaoCopiar, Campo, Chave, Dia, Falhou, Vagas, entrada } from './pecas';
import { Perguntas, conferirPerguntas } from './Perguntas';

const MODOS = [['agenda', 'Direto no app', CalendarCheck2], ['app', 'Por formulário', ClipboardList], ['externa', 'Outro site', ExternalLink], ['livre', 'Entrada livre', DoorOpen]] as const;

const PADRAO = Object.fromEntries(CAMPOS.map(([k]) => [k, ['email', 'matricula', 'curso', 'instituicao'].includes(k)])) as Campos;
const ficha = 'flex h-11 items-center gap-2 rounded-full px-4.5 font-medium';

export function Inscricao() {
  const { ev } = useEvento();
  const { dados, erro, recarregar } = useDados(async () => {
    const [i, p, c] = await Promise.all([ev.get<FormInscricao>('/org/inscricao'), programacao(ev), ev.get<{ emUso: { login?: { metodos?: Record<string, boolean> } } }>('/org/configuracoes')]);
    const m = c.emUso.login?.metodos || {};
    return { i, as: p.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), deFora: !!m.formulario || !Object.values(m).some(Boolean) };
  }, [ev]);
  if (erro) return <Falhou erro={erro} denovo={recarregar} />;
  return dados ? <Editor {...dados} reler={recarregar} /> : <Abrindo />;
}

function Editor({ i, as: todas, deFora, reler }: { i: FormInscricao; as: Atividade[]; deFora: boolean; reler: () => Promise<unknown> | void }) {
  const as = todas.filter((a) => a.inscricao?.aberta);
  const { evento: e, ev } = useEvento();
  const [salvo, setSalvo] = useState(i);
  const [f, setF] = useState(i);
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const sujo = useMemo(() => JSON.stringify(f) !== JSON.stringify(salvo), [f, salvo]);
  useSujo(sujo);
  const p = (d: Partial<FormInscricao>) => setF((x) => ({ ...x, ...d }));
  const campos = f.campos || PADRAO;
  const enviar = async (x: FormEvent) => {
    x.preventDefault(); setErro('');
    try {
      if (f.modo === 'externa' && !/^https?:\/\/\S+\.\S+/.test(f.link)) throw new Error('Cole o link completo da inscrição, começando com https://.');
      if (f.abre && f.fecha && new Date(f.fecha) <= new Date(f.abre)) throw new Error('A inscrição precisa fechar depois de abrir.');
      if (f.vagas !== null && (!Number.isInteger(f.vagas) || f.vagas < 1 || f.vagas > 1000000)) throw new Error('Informe de 1 a 1.000.000 de vagas.');
      const corpo = { ...f, link: f.link.trim(), perguntas: inscreveAqui(f.modo) ? conferirPerguntas(f.perguntas) : f.perguntas.filter((y) => y.rotulo.trim()) };
      setIndo(true);
      const r = await ev.put<FormInscricao>('/org/inscricao', corpo);
      setSalvo(r); setF(r);
    } catch (y) { setErro(mensagem(y)); } finally { setIndo(false); }
  };
  const link = `${e.url.replace(/\/$/, '')}/inscricao`;
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_350px]">
      <form onSubmit={enviar} noValidate className="placa grid gap-7 p-5 sm:p-7">
        <RadioGroup value={f.modo} onValueChange={(v) => p({ modo: v as FormInscricao['modo'] })} aria-label="Como as pessoas se inscrevem" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MODOS.map(([v, t, Ic]) => <label key={v} className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl p-4 text-center font-semibold text-muted-foreground transition-colors hover:bg-secondary/60 has-[:focus-visible]:outline-3 has-[[data-state=checked]]:bg-[color-mix(in_srgb,var(--ev)_10%,white)] has-[[data-state=checked]]:text-(--ev-forte) max-sm:px-1 max-sm:text-sm"><RadioGroupItem value={v} className="sr-only" /><Ic className="size-7" strokeWidth={1.8} aria-hidden />{t}</label>)}
        </RadioGroup>
        {f.modo === 'externa' && <Campo rotulo="Link da inscrição"><Input type="url" value={f.link} placeholder="https://" onChange={(x) => p({ link: x.target.value })} className={entrada} /></Campo>}
        {f.modo === 'agenda' && <>
          <div className="grid gap-4 sm:grid-cols-2"><div><span className="mb-1.5 block text-[15px] font-semibold">Inscrições de</span><Dia hora rotulo="Inscrições de" valor={f.abre?.slice(0, 16) || ''} mudar={(v) => p({ abre: v || null })} /></div><div><span className="mb-1.5 block text-[15px] font-semibold">Até</span><Dia hora rotulo="Até" valor={f.fecha?.slice(0, 16) || ''} mudar={(v) => p({ fecha: v || null })} /></div></div>
          <ComVaga todas={todas} reler={reler} />
          {deFora && <>
          <div role="group" aria-label="Dados que a pessoa informa"><h3 className="mb-3 text-lg">Formulário de quem é de fora</h3><div className="flex flex-wrap gap-2"><span className={cn(ficha, 'bg-ev text-ev-tinta')}><Check aria-hidden className="size-4.5" />Nome</span>{CAMPOS.map(([k, t]) => { const on = campos[k]; return <button key={k} type="button" aria-pressed={on} onClick={() => p({ campos: { ...campos, [k]: !on } })} className={cn(ficha, 'outline-ring transition-colors focus-visible:outline-3', on ? 'bg-ev text-ev-tinta' : 'bg-secondary/60 text-muted-foreground hover:bg-secondary')}>{on ? <Check aria-hidden className="size-4.5" /> : <Plus aria-hidden className="size-4.5" />}{t}</button>; })}</div></div>
          <Perguntas titulo="Perguntas" lista={f.perguntas} mudar={(perguntas) => p({ perguntas })} />
          <Campo rotulo="Mensagem depois de se inscrever"><Textarea rows={2} maxLength={600} value={f.mensagem} placeholder="Ex.: traga jaleco para as oficinas de laboratório" onChange={(x) => p({ mensagem: x.target.value })} className="bg-white text-base md:text-base" /></Campo>
          </>}
        </>}
        {f.modo === 'app' && <>
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-[1fr_1fr_230px]"><div><span className="mb-1.5 block text-[15px] font-semibold">Abre em</span><Dia hora rotulo="Abre em" valor={f.abre?.slice(0, 16) || ''} mudar={(v) => p({ abre: v || null })} /></div><div><span className="mb-1.5 block text-[15px] font-semibold">Fecha em</span><Dia hora rotulo="Fecha em" valor={f.fecha?.slice(0, 16) || ''} mudar={(v) => p({ fecha: v || null })} /></div><div><span className="mb-1.5 block text-[15px] font-semibold">Vagas no evento</span><Vagas valor={f.vagas} mudar={(vagas) => p({ vagas })} /></div></div>
          <div><Chave titulo="Lista de espera" Ic={ListOrdered} ligado={f.espera} mudar={(espera) => p({ espera })} /><Chave titulo="Aprovar uma por uma" Ic={UserCheck} ligado={f.aprovacao} mudar={(aprovacao) => p({ aprovacao })} /></div>
          <div role="group" aria-label="Dados que a pessoa informa"><h3 className="mb-3 text-lg">Dados da pessoa</h3><div className="flex flex-wrap gap-2"><span className={cn(ficha, 'bg-ev text-ev-tinta')}><Check aria-hidden className="size-4.5" />Nome</span>{CAMPOS.map(([k, t]) => { const on = campos[k]; return <button key={k} type="button" aria-pressed={on} onClick={() => p({ campos: { ...campos, [k]: !on } })} className={cn(ficha, 'outline-ring transition-colors focus-visible:outline-3', on ? 'bg-ev text-ev-tinta' : 'bg-secondary/60 text-muted-foreground hover:bg-secondary')}>{on ? <Check aria-hidden className="size-4.5" /> : <Plus aria-hidden className="size-4.5" />}{t}</button>; })}</div></div>
          <Perguntas titulo="Perguntas" lista={f.perguntas} mudar={(perguntas) => p({ perguntas })} />
          <Campo rotulo="Mensagem depois de se inscrever"><Textarea rows={2} maxLength={600} value={f.mensagem} placeholder="Ex.: traga jaleco para as oficinas de laboratório" onChange={(x) => p({ mensagem: x.target.value })} className="bg-white text-base md:text-base" /></Campo>
        </>}
        <BarraSalvar sujo={sujo} indo={indo} erro={erro} desfazer={() => { setF(salvo); setErro(''); }} />
      </form>
      <aside className="grid justify-items-center gap-4 xl:sticky xl:top-4">
        <Previa f={f} as={as} />
        <div className="flex gap-2"><BotaoCopiar texto={link} className="bg-white">Copiar link</BotaoCopiar><Button asChild variant="outline" className="bg-white"><a target="_blank" rel="noopener" href={EXEMPLO ? 'inscricao.html' : `${e.urlCaminho}inscricao`}><ExternalLink />Abrir</a></Button></div>
      </aside>
    </div>
  );
}

/* As atividades em que é preciso se inscrever antes. A chave já salva; o resto se ajusta na ficha da atividade. */
function ComVaga({ todas, reler }: { todas: Atividade[]; reler: () => Promise<unknown> | void }) {
  const { evento: e, ev } = useEvento();
  const [indo, setIndo] = useState('');
  const lista = todas.filter((a) => !['Intervalo', 'Credenciamento'].includes(a.type));
  const mudar = async (a: Atividade, aberta: boolean) => {
    setIndo(a.id);
    try { await ev.put(`/org/atividades/${a.id}/inscricao`, { aberta, ...(a.inscricao ? {} : { vagas: a.seats ?? null }) }); await reler(); }
    catch (x) { toast.error(mensagem(x)); } finally { setIndo(''); }
  };
  if (!lista.length) return <a href={`${PAINEL}/${e.slug}/programacao`} className="flex items-center gap-3 rounded-2xl bg-secondary/60 px-5 py-4 font-medium outline-ring hover:underline focus-visible:outline-3">Montar a programação<ArrowRight aria-hidden className="ml-auto size-5" /></a>;
  return <section aria-labelledby="com-vaga"><h3 id="com-vaga" className="mb-3 text-lg">Onde é preciso se inscrever</h3><ul className="grid gap-2">{lista.map((a) => { const on = !!a.inscricao?.aberta; return <li key={a.id} className={cn('flex items-center gap-4 rounded-2xl p-3 pl-4 transition-colors max-sm:gap-2', on ? 'bg-[color-mix(in_srgb,var(--ev)_9%,white)]' : 'bg-secondary/50')}>
    <a href={`${PAINEL}/${e.slug}/programacao?abrir=${encodeURIComponent(a.id)}`} className="min-w-0 flex-1 rounded-lg leading-snug outline-ring hover:underline focus-visible:outline-3"><b className="block truncate font-semibold">{a.title}</b><span className="block truncate text-[15px] text-muted-foreground">{a.type} · {+a.date.slice(8)}/{a.date.slice(5, 7)} às {a.time}</span></a>
    <span className={cn('shrink-0 text-right text-[15px] tabular-nums', on ? 'font-semibold' : 'text-muted-foreground max-sm:hidden')}>{on ? (a.seats ? `${a.taken} de ${a.seats}` : 'Sem limite') : 'Aberta a todos'}</span>
    <Switch checked={on} disabled={indo === a.id} onCheckedChange={(v) => mudar(a, v)} aria-label={`Pedir inscrição em ${a.title}`} className="mx-2 scale-125 data-[state=checked]:bg-[#17653f] data-[state=unchecked]:bg-[#7c879b]" /></li>; })}</ul></section>;
}

/* A mesma página que a pessoa vai abrir, com o que ainda não foi salvo. */
function Previa({ f, as }: { f: FormInscricao; as: Atividade[] }) {
  const { evento: e } = useEvento();
  const campos = f.campos || PADRAO, lista = CAMPOS.map(([k]) => k).filter((k) => campos[k]);
  return <Celular chaves={[...lista, ...f.perguntas.map((p) => p.id)]} className="max-w-[322px]"><TelaInscricao e={{ nome: e.nome, cor: e.cor, logo: urlDaLogo(e.logo, e.slug), quando: periodo(e.inicio, e.fim, false), local: e.local }} modo={f.modo} campos={lista} perguntas={f.perguntas} atividades={as} /></Celular>;
}
