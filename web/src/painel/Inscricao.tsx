/* Inscrição: à esquerda as regras e perguntas; à direita, a página como a pessoa vê no celular. */
import { ArrowRight, CalendarCheck2, Check, ClipboardList, DoorOpen, Plus, ExternalLink, ListOrdered, UserCheck } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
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
    const [i, p] = await Promise.all([ev.get<FormInscricao>('/org/inscricao'), programacao(ev)]);
    return { i, as: p.filter((a) => a.inscricao?.aberta).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)) };
  }, [ev]);
  if (erro) return <Falhou erro={erro} denovo={recarregar} />;
  return dados ? <Editor {...dados} /> : <Abrindo />;
}

function Editor({ i, as }: { i: FormInscricao; as: Atividade[] }) {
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
        {f.modo === 'agenda' && !as.length && <a href={`${PAINEL}/${e.slug}/programacao`} className="flex items-center gap-3 rounded-2xl bg-[#fdeccd] px-5 py-4 font-medium text-[#5a3100] outline-ring hover:underline focus-visible:outline-3">Nenhuma atividade está pedindo inscrição<span className="ml-auto flex shrink-0 items-center gap-1.5 font-semibold">Escolher<ArrowRight aria-hidden className="size-5" /></span></a>}
        {inscreveAqui(f.modo) && <>
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-[1fr_1fr_230px]"><div><span className="mb-1.5 block text-[15px] font-semibold">Abre em</span><Dia hora rotulo="Abre em" valor={f.abre?.slice(0, 16) || ''} mudar={(v) => p({ abre: v || null })} /></div><div><span className="mb-1.5 block text-[15px] font-semibold">Fecha em</span><Dia hora rotulo="Fecha em" valor={f.fecha?.slice(0, 16) || ''} mudar={(v) => p({ fecha: v || null })} /></div><div><span className="mb-1.5 block text-[15px] font-semibold">Vagas no evento</span><Vagas valor={f.vagas} mudar={(vagas) => p({ vagas })} /></div></div>
          <div><Chave titulo="Lista de espera" Ic={ListOrdered} ligado={f.espera} mudar={(espera) => p({ espera })} /><Chave titulo="Aprovar uma por uma" Ic={UserCheck} ligado={f.aprovacao} mudar={(aprovacao) => p({ aprovacao })} /></div>
          <div role="group" aria-label="Dados que a pessoa informa"><h3 className="mb-3 text-lg">{f.modo === 'agenda' ? 'Perguntar só na primeira vez' : 'Dados da pessoa'}</h3><div className="flex flex-wrap gap-2"><span className={cn(ficha, 'bg-ev text-ev-tinta')}><Check aria-hidden className="size-4.5" />Nome</span>{CAMPOS.map(([k, t]) => { const on = campos[k]; return <button key={k} type="button" aria-pressed={on} onClick={() => p({ campos: { ...campos, [k]: !on } })} className={cn(ficha, 'outline-ring transition-colors focus-visible:outline-3', on ? 'bg-ev text-ev-tinta' : 'bg-secondary/60 text-muted-foreground hover:bg-secondary')}>{on ? <Check aria-hidden className="size-4.5" /> : <Plus aria-hidden className="size-4.5" />}{t}</button>; })}</div></div>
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

/* A mesma página que a pessoa vai abrir, com o que ainda não foi salvo. */
function Previa({ f, as }: { f: FormInscricao; as: Atividade[] }) {
  const { evento: e } = useEvento();
  const campos = f.campos || PADRAO, lista = CAMPOS.map(([k]) => k).filter((k) => campos[k]);
  return <Celular chaves={[...lista, ...f.perguntas.map((p) => p.id)]} className="max-w-[322px]"><TelaInscricao e={{ nome: e.nome, cor: e.cor, logo: urlDaLogo(e.logo, e.slug), quando: periodo(e.inicio, e.fim, false), local: e.local }} modo={f.modo} campos={lista} perguntas={f.perguntas} atividades={as} /></Celular>;
}
