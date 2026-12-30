/* Inscrição: à esquerda as regras e perguntas; à direita, a página como a pessoa vê no celular. */
import { ArrowRight, CalendarCheck2, ClipboardList, DoorOpen, ExternalLink, KeyRound, ListOrdered, TicketCheck, UserCheck, type LucideIcon } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { EXEMPLO, inscreveAqui, mensagem, programacao, useDados, type Atividade, type FormInscricao } from '@/lib/api';
import { periodo } from '@/lib/datas';
import { CAMPOS } from '@/lib/formulario';
import { Celular, TelaInscricao } from './Telas';
import { urlDaLogo } from '@/lib/marca';
import { PAINEL } from '@/lib/rota';
import { useEvento, useSujo } from './App';
import { Abrindo, BarraSalvar, BotaoCopiar, Campo, Chave, Dia, Falhou, Vagas, entrada } from './pecas';
import { conferirPerguntas } from './Perguntas';
import { AppVivo } from './AppVivo';
import { Cadastro, PADRAO } from './Cadastro';

const MODOS = [['agenda', 'Direto no app', CalendarCheck2], ['app', 'Por formulário', ClipboardList], ['externa', 'Outro site', ExternalLink], ['livre', 'Entrada livre', DoorOpen]] as const;

export function Inscricao() {
  const { ev } = useEvento();
  const { dados, erro, recarregar } = useDados(async () => {
    const [i, p] = await Promise.all([ev.get<FormInscricao>('/org/inscricao'), programacao(ev)]);
    return { i, as: p.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)) };
  }, [ev]);
  if (erro) return <Falhou erro={erro} denovo={recarregar} />;
  return dados ? <Editor {...dados} /> : <Abrindo />;
}

function Editor({ i, as: todas }: { i: FormInscricao; as: Atividade[] }) {
  const as = todas.filter((a) => a.inscricao?.aberta);
  const { evento: e, ev } = useEvento();
  const [salvo, setSalvo] = useState(i);
  const [f, setF] = useState(i);
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const sujo = useMemo(() => JSON.stringify(f) !== JSON.stringify(salvo), [f, salvo]);
  const p = (d: Partial<FormInscricao>) => setF((x) => ({ ...x, ...d }));
  const enviar = async () => {
    setErro('');
    try {
      if (f.modo === 'externa' && !/^https?:\/\/\S+\.\S+/.test(f.link)) throw new Error('Cole o link completo da inscrição, começando com https://.');
      if (f.abre && f.fecha && new Date(f.fecha) <= new Date(f.abre)) throw new Error('A inscrição precisa fechar depois de abrir.');
      if (f.vagas !== null && (!Number.isInteger(f.vagas) || f.vagas < 1 || f.vagas > 1000000)) throw new Error('Informe de 1 a 1.000.000 de vagas.');
      const corpo = { ...f, link: f.link.trim(), perguntas: inscreveAqui(f.modo) ? conferirPerguntas(f.perguntas) : f.perguntas.filter((y) => y.rotulo.trim()) };
      setIndo(true);
      const r = await ev.put<FormInscricao>('/org/inscricao', corpo);
      setSalvo(r); setF(r);
      return true;
    } catch (y) { setErro(mensagem(y)); return false; } finally { setIndo(false); }
  };
  useSujo(sujo, enviar);
  const link = `${e.url.replace(/\/$/, '')}/inscricao`;
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_350px]">
      <form onSubmit={(x: FormEvent) => { x.preventDefault(); void enviar(); }} noValidate className="placa grid gap-7 p-5 sm:p-7">
        <RadioGroup value={f.modo} onValueChange={(v) => p({ modo: v as FormInscricao['modo'] })} aria-label="Como as pessoas se inscrevem" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MODOS.map(([v, t, Ic]) => <label key={v} className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl p-4 text-center font-semibold text-muted-foreground transition-colors hover:bg-secondary/60 has-[:focus-visible]:outline-3 has-[[data-state=checked]]:bg-[color-mix(in_srgb,var(--ev)_10%,white)] has-[[data-state=checked]]:text-(--ev-forte) max-sm:px-1 max-sm:text-sm"><RadioGroupItem value={v} className="sr-only" /><Ic className="size-7" strokeWidth={1.8} aria-hidden />{t}</label>)}
        </RadioGroup>
        {f.modo === 'externa' && <Campo rotulo="Link da inscrição"><Input type="url" value={f.link} placeholder="https://" onChange={(x) => p({ link: x.target.value })} className={entrada} /></Campo>}
        {f.modo === 'agenda' && <>
          <div className="grid gap-4 sm:grid-cols-2"><div><span className="mb-1.5 block text-[15px] font-semibold">Inscrições de</span><Dia hora rotulo="Inscrições de" valor={f.abre?.slice(0, 16) || ''} mudar={(v) => p({ abre: v || null })} /></div><div><span className="mb-1.5 block text-[15px] font-semibold">Até</span><Dia hora rotulo="Até" valor={f.fecha?.slice(0, 16) || ''} mudar={(v) => p({ fecha: v || null })} /></div></div>
          <Onde todas={todas} n={as.length} login />
        </>}
        {f.modo === 'app' && <>
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-[1fr_1fr_230px]"><div><span className="mb-1.5 block text-[15px] font-semibold">Abre em</span><Dia hora rotulo="Abre em" valor={f.abre?.slice(0, 16) || ''} mudar={(v) => p({ abre: v || null })} /></div><div><span className="mb-1.5 block text-[15px] font-semibold">Fecha em</span><Dia hora rotulo="Fecha em" valor={f.fecha?.slice(0, 16) || ''} mudar={(v) => p({ fecha: v || null })} /></div><div><span className="mb-1.5 block text-[15px] font-semibold">Vagas no evento</span><Vagas valor={f.vagas} mudar={(vagas) => p({ vagas })} /></div></div>
          <div><Chave titulo="Lista de espera" Ic={ListOrdered} ligado={f.espera} mudar={(espera) => p({ espera })} /><Chave titulo="Aprovar uma por uma" Ic={UserCheck} ligado={f.aprovacao} mudar={(aprovacao) => p({ aprovacao })} /></div>
          <Onde todas={todas} n={as.length} />
          <Cadastro f={f} mudar={p} />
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

/* Quem cuida de cada coisa: vagas e perguntas na programação, cadastro no login. Aqui só o resumo e o caminho. */
function Onde({ todas, n, login }: { todas: Atividade[]; n: number; login?: boolean }) {
  const { evento: e } = useEvento();
  const base = `${PAINEL}/${e.slug}`;
  const linhas: [LucideIcon, string, string, string][] = [
    [TicketCheck, !todas.length ? 'Montar a programação' : n ? `${n} ${n === 1 ? 'atividade pede' : 'atividades pedem'} inscrição` : 'Nenhuma atividade pede inscrição', 'Vagas e perguntas de cada uma', `${base}/programacao`],
    ...(login ? [[KeyRound, 'Login e cadastro', 'Como a pessoa entra no app', `${base}/ajustes?ir=entrada`] as [LucideIcon, string, string, string]] : []),
  ];
  return <ul className="grid gap-2.5">{linhas.map(([Ic, t, d, url]) => <li key={url}><a href={url} className="group flex items-center gap-4 rounded-2xl bg-secondary/60 p-3 pr-5 outline-ring transition-colors hover:bg-secondary focus-visible:outline-3"><span className="grid size-12 shrink-0 place-items-center rounded-xl bg-white text-(--ev-forte)"><Ic aria-hidden className="size-5.5" /></span><span className="min-w-0 flex-1 leading-tight"><b className="block font-semibold">{t}</b><span className="text-[15px] text-muted-foreground">{d}</span></span><ArrowRight aria-hidden className="size-5 shrink-0 transition-transform group-hover:translate-x-1" /></a></li>)}</ul>;
}

/* A mesma página que a pessoa vai abrir, com o que ainda não foi salvo. */
function Previa({ f, as }: { f: FormInscricao; as: Atividade[] }) {
  const { evento: e } = useEvento();
  if (f.modo === 'agenda') return <AppVivo escala={0.74} mensagem={{ tela: 'agenda', inscricao: { modo: 'agenda', situacao: 'aberta', abre: f.abre, fecha: f.fecha } }} />;
  const campos = f.campos || PADRAO, lista = CAMPOS.map(([k]) => k).filter((k) => campos[k]);
  return <Celular chaves={[...lista, ...f.perguntas.map((p) => p.id)]} className="max-w-[322px]"><TelaInscricao e={{ nome: e.nome, cor: e.cor, logo: urlDaLogo(e.logo, e.slug), quando: periodo(e.inicio, e.fim, false), local: e.local }} modo={f.modo} campos={lista} perguntas={f.perguntas} atividades={as} /></Celular>;
}
