/* Programação: linha do tempo do dia por sala (no celular, lista). Tudo de uma atividade fica na folha dela. */
import { CalendarPlus, Copy, FileUp, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ferramenta, mensagem, programacao, useDados, type Atividade } from '@/lib/api';
import { conta, dataLonga, diaDe, hoje, listaDias, semana } from '@/lib/datas';
import { cn } from '@/lib/utils';
import { useEvento } from './App';
import { Abrindo, Campo, Chave, Confirmar, Escolha, Falhou, copiar, entrada } from './pecas';
import { Perguntas, conferirPerguntas } from './Perguntas';

const TIPOS = ['Palestra', 'Minicurso', 'Oficina', 'Mesa-redonda', 'Mostra', 'Competição', 'Credenciamento', 'Intervalo', 'Outro'];
const TOM: Record<string, string> = { Palestra: '#2f5fb3', Minicurso: '#0b7a75', Oficina: '#b3541e', 'Mesa-redonda': '#8a3b7a', Mostra: '#5d7a1f', Competição: '#b02a37', Credenciamento: '#4a5468', Intervalo: '#4a5468' };
const tom = (t: string) => TOM[t] || '#4a5468';
const min = (h: string) => +h.slice(0, 2) * 60 + +h.slice(3, 5);
const choca = (a: Atividade, b: Atividade) => a.id !== b.id && a.date === b.date && !!a.room && a.room.trim().toLowerCase() === (b.room || '').trim().toLowerCase() && a.time < b.end && b.time < a.end;
const vagas = (a: Atividade) => (a.seats ? (a.taken >= a.seats ? 'Lotada' : `${a.taken}/${a.seats}`) : a.taken ? conta(a.taken, 'pessoa', 'pessoas') : '');

function LinhaDoTempo({ as, dia, abrir }: { as: Atividade[]; dia: string; abrir: (a: Atividade) => void }) {
  const h0 = Math.floor(Math.min(...as.map((a) => min(a.time))) / 60);
  const h1 = Math.ceil(Math.max(...as.map((a) => min(a.end))) / 60);
  const horas = Array.from({ length: h1 - h0 }, (_, i) => h0 + i);
  const pos = (m: number) => ((m - h0 * 60) / ((h1 - h0) * 60)) * 100;
  const salas = [...new Set(as.map((a) => a.room || ''))];
  const d = new Date();
  const agora = d.getHours() * 60 + d.getMinutes();
  return (
    <div className="placa overflow-x-auto p-5 max-md:hidden">
      <div style={{ minWidth: 150 + horas.length * 72 }}>
        <div className="grid grid-cols-[150px_minmax(0,1fr)] text-sm text-muted-foreground"><span /><div className="grid pb-2" style={{ gridTemplateColumns: `repeat(${horas.length},1fr)` }}>{horas.map((h) => <span key={h} className="tabular-nums">{h}h</span>)}</div></div>
        {salas.map((s) => {
          /* quem se cruza na mesma sala desce uma faixa, para nenhum bloco esconder outro */
          const faixas: number[] = [];
          const blocos = as.filter((a) => (a.room || '') === s).sort((a, b) => a.time.localeCompare(b.time)).map((a) => { let f = faixas.findIndex((fim) => fim <= min(a.time)); if (f < 0) f = faixas.length; faixas[f] = min(a.end); return { a, f }; });
          return (
            <div key={s} className="grid grid-cols-[150px_minmax(0,1fr)] border-t">
              <p className={cn('py-4 pr-3 font-medium', !s && 'text-[#8a4b00]')}>{s || 'Sem local'}</p>
              <div className="relative" style={{ height: faixas.length * 92 + 14, backgroundImage: 'linear-gradient(90deg,#e3e7ee 1px,transparent 1px)', backgroundSize: `${100 / horas.length}% 100%` }}>
                {blocos.map(({ a, f }) => (
                  <button key={a.id} onClick={() => abrir(a)} title={`${a.title}, ${a.time} a ${a.end}`} style={{ left: `calc(${pos(min(a.time))}% + 2px)`, width: `calc(${pos(min(a.end)) - pos(min(a.time))}% - 4px)`, top: f * 92 + 7, background: tom(a.type) }}
                    className="absolute h-[84px] overflow-hidden rounded-xl px-3 py-2 text-left text-white shadow-[inset_0_1px_0_#ffffff59,0_8px_16px_-10px_#141b2b99] outline-offset-2 outline-ring transition-transform hover:-translate-y-px focus-visible:outline-3">
                    <b className="line-clamp-2 text-[15px] leading-[1.2] font-semibold">{a.title}</b><span className="mt-0.5 block truncate text-sm">{a.time}{vagas(a) && `, ${vagas(a)}`}</span>
                  </button>))}
                {dia === hoje() && agora > h0 * 60 && agora < h1 * 60 && <span aria-hidden className="absolute inset-y-0 border-l-2 border-dashed border-destructive" style={{ left: `${pos(agora)}%` }} />}
              </div>
            </div>);
        })}
      </div>
    </div>
  );
}

export function Programacao() {
  const { evento: e, ev, q, recarregar: doEvento } = useEvento();
  const { dados, erro, recarregar } = useDados(() => programacao(ev), [ev]);
  const [dia, setDia] = useState(e.inicio);
  const [aberta, setAberta] = useState<Atividade | 'nova' | null>(null);
  const ds = useMemo(() => [...new Set([...listaDias(e.inicio, e.fim), ...(dados || []).map((a) => a.date)])].sort(), [e.inicio, e.fim, dados]);
  const pedida = q.get('abrir');
  const [viu, setViu] = useState(false);
  useEffect(() => {
    if (!dados || viu) return;
    const a = dados.find((x) => x.id === pedida);
    if (a) { setDia(a.date); setAberta(a); } else if (ds.includes(hoje())) setDia(hoje());
    else if (dados.length && !dados.some((x) => x.date === e.inicio)) setDia(dados.map((x) => x.date).sort()[0]);
    setViu(true);
  }, [dados, viu, pedida, ds]);
  if (erro) return <Falhou erro={erro} denovo={recarregar} />;
  if (!dados) return <Abrindo />;
  const doDia = dados.filter((a) => a.date === dia).sort((a, b) => a.time.localeCompare(b.time) || a.end.localeCompare(b.end));
  const choques = doDia.flatMap((a, i) => doDia.slice(i + 1).filter((b) => choca(a, b)).map((b) => [a, b]));
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <ToggleGroup type="single" value={dia} onValueChange={(v) => v && setDia(v)} aria-label="Dia" spacing={1} className="max-w-full overflow-x-auto [scrollbar-width:none]">
          {ds.map((d) => <ToggleGroupItem key={d} value={d} className="h-16 min-w-16 flex-col gap-0 rounded-2xl leading-tight data-[state=on]:bg-white data-[state=on]:shadow-sm"><span className="text-[13px] font-normal">{semana(d)}</span><b className="font-titulo text-2xl font-semibold">{diaDe(d)}</b></ToggleGroupItem>)}
        </ToggleGroup>
        <div className="ml-auto flex gap-2"><Tooltip><TooltipTrigger asChild><Button asChild variant="ghost" size="icon" className="size-12 rounded-full bg-white shadow-sm"><a href={ferramenta(e, 'programacao')} target="_blank" rel="noopener" aria-label="Importar planilha"><FileUp /></a></Button></TooltipTrigger><TooltipContent>Importar planilha</TooltipContent></Tooltip><Button className="h-12 rounded-full px-6 text-base" onClick={() => setAberta('nova')}><Plus />Nova atividade</Button></div>
      </div>
      <h2 className="sr-only">{dataLonga(dia)}</h2>
      {(dia < e.inicio || dia > e.fim) && <p className="mb-3 w-fit rounded-full bg-[#fdeccd] px-4 py-1.5 font-medium text-[#5a3100]">Fora das datas do evento</p>}
      {choques.map(([a, b]) => <p key={a.id + b.id} className="mb-3 rounded-xl bg-[#fdeccd] px-4 py-3 text-[#5a3100]"><b>{a.title}</b> e <b>{b.title}</b> estão na mesma sala ({a.room}) no mesmo horário.</p>)}
      {!doDia.length ? <button onClick={() => setAberta('nova')} className="grid min-h-72 w-full place-content-center justify-items-center gap-4 rounded-[28px] border-2 border-dashed border-input text-lg font-semibold outline-ring transition-colors hover:border-(--ev-forte) hover:bg-white/60 focus-visible:outline-3"><CalendarPlus className="size-12 text-(--ev-forte)" strokeWidth={1.5} />Criar atividade</button> : <>
        <LinhaDoTempo as={doDia} dia={dia} abrir={setAberta} />
        <ol className="grid gap-2.5 md:hidden">{doDia.map((a) => <li key={a.id}><button onClick={() => setAberta(a)} className="placa grid w-full grid-cols-[62px_minmax(0,1fr)] gap-3 p-4 text-left"><span className="border-r-3 pr-2 text-[15px] text-muted-foreground tabular-nums" style={{ borderColor: tom(a.type) }}><b className="block font-titulo text-lg text-foreground">{a.time}</b>{a.end}</span><span><b className="block leading-snug font-semibold">{a.title}</b><span className="mt-1 block text-[15px] text-muted-foreground">{[a.type, a.room || 'Sem local', vagas(a)].filter(Boolean).join(', ')}</span></span></button></li>)}</ol>
      </>}
      {aberta && <Ficha a={aberta === 'nova' ? null : aberta} dia={dia} ds={ds} todas={dados} fechar={() => setAberta(null)} salvo={async (d) => { if (d) setDia(d); await recarregar(); doEvento(); }} />}
    </>
  );
}

function Ficha({ a, dia, ds, todas, fechar, salvo }: { a: Atividade | null; dia: string; ds: string[]; todas: Atividade[]; fechar: () => void; salvo: (dia?: string) => Promise<void> }) {
  const { evento: e, ev } = useEvento();
  const [inicial] = useState(() => {
    const ult = todas.filter((x) => x.date === dia).sort((x, y) => x.end.localeCompare(y.end)).at(-1);
    const inicio = a?.time || ult?.end || e.horaInicio || '08:00';
    return { titulo: a?.title || '', tipo: a?.type || 'Palestra', palestrante: a?.speaker || '', data: a?.date || dia, inicio, fim: a?.end || `${String(Math.min(23, +inicio.slice(0, 2) + 1)).padStart(2, '0')}:${inicio.slice(3, 5)}`, sala: a?.room || '', vagas: a?.seats ? String(a.seats) : '', descricao: a?.description || '', aberta: !!a?.inscricao?.aberta, grupo: a?.inscricao?.grupo || '', perguntas: a?.inscricao?.perguntas || [] };
  });
  const [f, setF] = useState(inicial);
  const [id, setId] = useState(a?.id);
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const [apagar, setApagar] = useState(false);
  const p = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const sair = () => { if (JSON.stringify(f) === JSON.stringify(inicial) || confirm('Fechar sem salvar o que você mudou?')) fechar(); };
  const enviar = async (x: FormEvent) => {
    x.preventDefault(); setErro('');
    if (f.titulo.trim().length < 2) return setErro('Escreva o título da atividade.');
    if (!f.inicio || !f.fim || f.fim <= f.inicio) return setErro('O fim precisa ser depois do começo.');
    setIndo(true);
    try {
      const perguntas = f.aberta ? conferirPerguntas(f.perguntas) : f.perguntas.filter((y) => y.rotulo.trim());
      const n = f.vagas ? Number(f.vagas) : null;
      if (n !== null && (!Number.isInteger(n) || n < 1 || n > 5000)) throw new Error('Informe de 1 a 5000 vagas.');
      if (a?.inscricao?.aberta && n !== null && n < a.taken) throw new Error('O limite é menor que o número de inscritos.');
      const d = { titulo: f.titulo.trim(), tipo: f.tipo, palestrante: f.palestrante.trim(), data: f.data, inicio: f.inicio, fim: f.fim, sala: f.sala.trim(), descricao: f.descricao.trim(), vagas: n };
      const r = id ? await ev.patch<Atividade>(`/org/atividades/${id}`, d) : await ev.post<Atividade>('/org/atividades', d);
      setId(r.id); // se a segunda parte falhar, salvar de novo edita em vez de criar outra
      if (f.aberta || a?.inscricao?.aberta) await ev.put(`/org/atividades/${r.id}/inscricao`, { aberta: f.aberta, vagas: n, grupo: f.grupo.trim(), perguntas });
      await salvo(f.data);
      toast.success('Programação salva');
      fechar();
    } catch (y) { setErro(mensagem(y)); setIndo(false); }
  };
  return (
    <Sheet open onOpenChange={(v) => !v && sair()}>
      <SheetContent className="w-full gap-0 sm:max-w-xl">
        <SheetHeader className="px-6 pt-6"><SheetTitle className="sr-only">{a ? 'Atividade' : 'Nova atividade'}</SheetTitle><SheetDescription className="sr-only">Dados da atividade</SheetDescription></SheetHeader>
        <form id="ficha" onSubmit={enviar} noValidate className="grid flex-1 content-start gap-5 overflow-y-auto px-6 pb-8">
          <Input autoFocus={!a} aria-label="Título" placeholder="Nome da atividade" value={f.titulo} maxLength={300} onChange={(x) => p('titulo', x.target.value)} className="h-14 border-0 border-b bg-transparent px-0 font-titulo text-2xl font-semibold shadow-none md:text-2xl" />
          <div className="grid grid-cols-2 gap-4"><div><span className="mb-1.5 block text-[15px] font-semibold">Tipo</span><Escolha rotulo="Tipo" valor={f.tipo} mudar={(v) => p('tipo', v)} opcoes={[...new Set([...TIPOS, f.tipo])].map((t) => [t, t])} /></div><Campo rotulo="Quem conduz"><Input value={f.palestrante} maxLength={200} onChange={(x) => p('palestrante', x.target.value)} className={entrada} /></Campo></div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-[1.2fr_1fr_1fr]"><div className="max-sm:col-span-2"><span className="mb-1.5 block text-[15px] font-semibold">Dia</span><Escolha rotulo="Dia" valor={f.data} mudar={(v) => p('data', v)} opcoes={ds.map((d) => [d, `${semana(d)}, ${diaDe(d)}`])} /></div><Campo rotulo="Começa"><Input type="time" value={f.inicio} onChange={(x) => p('inicio', x.target.value)} className={entrada} /></Campo><Campo rotulo="Termina"><Input type="time" value={f.fim} onChange={(x) => p('fim', x.target.value)} className={entrada} /></Campo></div>
          <div className="grid grid-cols-2 gap-4"><Campo rotulo="Local"><Input value={f.sala} list="locais" maxLength={120} placeholder="Auditório" onChange={(x) => p('sala', x.target.value)} className={entrada} /><datalist id="locais">{[...new Set(todas.map((x) => x.room || '').filter(Boolean))].map((r) => <option key={r} value={r} />)}</datalist></Campo><Campo rotulo="Vagas"><Input type="number" min={1} max={5000} value={f.vagas} placeholder="Sem limite" onChange={(x) => p('vagas', x.target.value)} className={entrada} /></Campo></div>
          <Campo rotulo="Descrição"><Textarea rows={4} maxLength={4000} value={f.descricao} onChange={(x) => p('descricao', x.target.value)} className="bg-white text-base md:text-base" /></Campo>
          <div className="rounded-2xl bg-secondary/60 px-4 py-1.5"><Chave titulo="Pedir inscrição" ligado={f.aberta} mudar={(v) => p('aberta', v)} />
            {f.aberta && <div className="grid gap-5 border-t py-4"><Campo rotulo="Só uma do grupo" nota="Atividades com o mesmo nome de grupo aceitam uma inscrição por pessoa."><Input value={f.grupo} maxLength={64} placeholder="Ex.: oficinas de quinta" onChange={(x) => p('grupo', x.target.value)} className={entrada} /></Campo><Perguntas titulo="Perguntas só desta atividade" lista={f.perguntas} mudar={(v) => p('perguntas', v)} /></div>}</div>
          {a && <div className="flex flex-wrap justify-between gap-2"><Button type="button" variant="outline" onClick={() => copiar(`${e.url}#/atividade/${a.id}`)}><Copy />Copiar link</Button><Button type="button" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setApagar(true)}><Trash2 />Apagar atividade</Button></div>}
        </form>
        <SheetFooter className="flex-row items-center justify-end gap-4 border-t px-6"><p role="alert" className="mr-auto font-medium text-destructive">{erro}</p><Button form="ficha" disabled={indo} className="h-11 px-6">{a ? 'Salvar' : 'Criar atividade'}</Button></SheetFooter>
        {a && <Confirmar aberto={apagar} fechar={() => setApagar(false)} titulo="Apagar atividade?" acao="Apagar" perigo fazer={async () => { await ev.del(`/org/atividades/${a.id}`); await salvo(); toast.success('Atividade apagada'); fechar(); }}><b>{a.title}</b> sai da programação{a.taken ? `, junto com ${conta(a.taken, 'inscrição', 'inscrições')}` : ''}. Não dá para desfazer.</Confirmar>}
      </SheetContent>
    </Sheet>
  );
}
