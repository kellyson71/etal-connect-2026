/* Inscrição: à esquerda as regras e perguntas; à direita, a página como a pessoa vê no celular. */
import { ExternalLink } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { EXEMPLO, mensagem, useDados, type Atividade, type FormInscricao, type Pergunta } from '@/lib/api';
import { conta, diaDe, mesCurto, periodo } from '@/lib/datas';
import { useEvento, useSujo } from './App';
import { Abrindo, BotaoCopiar, Campo, Chave, Falhou, entrada } from './pecas';
import { Perguntas, conferirPerguntas } from './Perguntas';

const MODOS = [
  ['app', 'Pela nossa página', 'Formulário, vagas e lista de espera por aqui.'],
  ['externa', 'Em outro site', 'SUAP, Google Forms ou outro. O botão leva para lá.'],
  ['livre', 'Sem inscrição', 'É só chegar e fazer o crachá no app.'],
] as const;

export function Inscricao() {
  const { ev } = useEvento();
  const { dados, erro, recarregar } = useDados(async () => {
    const [i, p] = await Promise.all([ev.get<FormInscricao>('/org/inscricao'), ev.get<{ sessions: Atividade[] }>('/programacao')]);
    return { i, as: p.sessions.filter((a) => a.inscricao?.aberta).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)) };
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
  const enviar = async (x: FormEvent) => {
    x.preventDefault(); setErro('');
    try {
      if (f.modo === 'externa' && !/^https?:\/\/\S+\.\S+/.test(f.link)) throw new Error('Cole o link completo da inscrição, começando com https://.');
      if (f.abre && f.fecha && f.fecha <= f.abre) throw new Error('A inscrição precisa fechar depois de abrir.');
      const corpo = { ...f, link: f.link.trim(), perguntas: f.modo === 'app' ? conferirPerguntas(f.perguntas) : f.perguntas.filter((y) => y.rotulo.trim()) };
      setIndo(true);
      const r = await ev.put<FormInscricao>('/org/inscricao', corpo);
      setSalvo(r); setF(r);
      toast.success('Inscrição salva');
    } catch (y) { setErro(mensagem(y)); } finally { setIndo(false); }
  };
  const link = `${e.url.replace(/\/$/, '')}/inscricao`;
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <form onSubmit={enviar} noValidate className="placa grid gap-7 p-5 sm:p-7">
        <RadioGroup value={f.modo} onValueChange={(v) => p({ modo: v as FormInscricao['modo'] })} aria-label="Como as pessoas se inscrevem" className="grid gap-2.5 sm:grid-cols-3">
          {MODOS.map(([v, t, n]) => <label key={v} className="flex cursor-pointer gap-3 rounded-2xl border border-input p-4 has-[[data-state=checked]]:border-ev has-[[data-state=checked]]:bg-[color-mix(in_srgb,var(--ev)_7%,white)] has-[[data-state=checked]]:ring-1 has-[[data-state=checked]]:ring-ev"><RadioGroupItem value={v} className="mt-1 border-input text-ev" /><span><b className="block leading-snug font-semibold">{t}</b><span className="mt-1 block text-sm text-muted-foreground">{n}</span></span></label>)}
        </RadioGroup>
        {f.modo === 'externa' && <Campo rotulo="Link da inscrição"><Input type="url" value={f.link} placeholder="https://" onChange={(x) => p({ link: x.target.value })} className={entrada} /></Campo>}
        {f.modo === 'app' && <>
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-[1fr_1fr_150px]"><Campo rotulo="Abre em" nota="Vazio: ao publicar"><Input type="datetime-local" value={f.abre?.slice(0, 16) || ''} onChange={(x) => p({ abre: x.target.value || null })} className={entrada} /></Campo><Campo rotulo="Fecha em" nota="Vazio: quando começar"><Input type="datetime-local" value={f.fecha?.slice(0, 16) || ''} onChange={(x) => p({ fecha: x.target.value || null })} className={entrada} /></Campo><Campo rotulo="Vagas no evento"><Input type="number" min={1} max={50000} placeholder="Sem limite" value={f.vagas ?? ''} onChange={(x) => p({ vagas: +x.target.value || null })} className={entrada} /></Campo></div>
          <div><Chave titulo="Lista de espera" nota="Quando alguém desiste, a próxima pessoa entra sozinha." ligado={f.espera} mudar={(espera) => p({ espera })} /><Chave titulo="Aprovar uma por uma" nota="A inscrição espera a equipe confirmar em Pessoas." ligado={f.aprovacao} mudar={(aprovacao) => p({ aprovacao })} /></div>
          <p className="rounded-2xl bg-secondary/60 px-4 py-3.5"><b className="font-semibold">Já vem da conta:</b> nome, e-mail, matrícula e curso. Ninguém digita de novo.</p>
          <Perguntas titulo="Perguntas" lista={f.perguntas} mudar={(perguntas) => p({ perguntas })} />
          <Campo rotulo="Mensagem depois de se inscrever"><Textarea rows={2} maxLength={600} value={f.mensagem} placeholder="Ex.: traga jaleco para as oficinas de laboratório" onChange={(x) => p({ mensagem: x.target.value })} className="bg-white text-base md:text-base" /></Campo>
        </>}
        <div className="sticky bottom-0 -mx-5 -mb-5 flex items-center gap-4 rounded-b-[22px] border-t bg-white px-5 py-4 max-lg:bottom-20 sm:-mx-7 sm:-mb-7 sm:px-7"><Button disabled={!sujo || indo} className="h-11 px-6">Salvar</Button><p role="alert" className="font-medium text-destructive">{erro}</p></div>
      </form>
      <aside className="grid justify-items-center gap-4 xl:sticky xl:top-4">
        <Previa f={f} as={as} />
        <div className="flex gap-2"><BotaoCopiar texto={link} className="bg-white">Copiar link</BotaoCopiar><Button asChild variant="outline" className="bg-white"><a target="_blank" rel="noopener" href={EXEMPLO ? 'inscricao.html' : `${e.urlCaminho}inscricao`}><ExternalLink />Abrir</a></Button></div>
      </aside>
    </div>
  );
}

const Caixa = ({ p }: { p: Pergunta }) => p.tipo === 'escolha' || p.tipo === 'sim_nao' || p.tipo === 'varias'
  ? <span className="mt-1.5 flex flex-wrap gap-1.5">{(p.tipo === 'sim_nao' ? ['Sim', 'Não'] : p.opcoes.filter(Boolean)).map((o, i) => <span key={i} className="rounded-lg border border-input px-3 py-1.5">{o}</span>)}</span>
  : <span className={`mt-1.5 block rounded-lg border border-input ${p.tipo === 'longo' ? 'h-16' : 'h-9'}`} />;

function Previa({ f, as }: { f: FormInscricao; as: Atividade[] }) {
  const { evento: e } = useEvento();
  const botao = f.modo === 'livre' ? 'Fazer meu crachá' : f.modo === 'externa' ? 'Ir para a inscrição' : 'Confirmar inscrição';
  return (
    <div aria-label="Prévia da página de inscrição" className="h-[620px] w-[312px] overflow-y-auto rounded-[42px] border-[9px] border-[#141b2b] bg-white text-sm shadow-[0_30px_60px_-28px_#141b2b80] [scrollbar-width:none]">
      <div className="bg-ev px-5 pt-10 pb-6 text-ev-tinta"><b className="mb-2 block font-titulo text-xl leading-tight font-semibold">{e.nome}</b>{periodo(e.inicio, e.fim, false)}<br />{e.local}</div>
      <div className="px-5 pt-4 pb-7">
        {f.modo === 'livre' && <p>A entrada é livre. Faça seu crachá no app e apareça.</p>}
        {f.modo === 'externa' && <p>A inscrição é feita em outro site.</p>}
        {f.modo === 'app' && <>
          <p><b className="block font-semibold">Você</b><span className="text-muted-foreground">nome, e-mail e curso da conta</span></p>
          {as.length > 0 && <><p className="mt-5 mb-1 font-titulo font-semibold">Escolha as atividades</p>{as.slice(0, 4).map((a) => <p key={a.id} className="flex justify-between gap-2 border-t py-2"><span><b className="block font-semibold">{a.title}</b>{diaDe(a.date)} {mesCurto(a.date)}, {a.time}</span><span className="shrink-0 text-muted-foreground">{a.seats && a.taken >= a.seats ? 'Espera' : a.seats ? conta(a.seats - a.taken, 'vaga', 'vagas') : ''}</span></p>)}</>}
          {f.perguntas.map((p) => <div key={p.id} className="mt-4"><b className="font-semibold">{p.rotulo || 'Pergunta sem texto'}</b>{!p.obrigatoria && <span className="text-muted-foreground"> (opcional)</span>}{p.ajuda && <span className="block text-muted-foreground">{p.ajuda}</span>}<Caixa p={p} /></div>)}
        </>}
        <p className="mt-6 rounded-xl bg-ev py-3 text-center font-semibold text-ev-tinta">{botao}</p>
      </div>
    </div>
  );
}
