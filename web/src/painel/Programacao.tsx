/* Programação: a grade dos dias do evento. O rápido se faz na grade; o resto da atividade fica na folha dela. */
import { Copy, FileUp, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ferramenta, mensagem, programacao, useDados, type Atividade } from '@/lib/api';
import { conta, diaDe, hoje, listaDias, semana } from '@/lib/datas';
import { cn } from '@/lib/utils';
import { sairPara } from '@/lib/rota';
import { useEvento, useSujo } from './App';
import { Grade, salasDe, type Rascunho } from './Grade';
import { Abrindo, Campo, Chave, Confirmar, Escolha, Falhou, Hora, Vagas, copiar, entrada } from './pecas';
import { Perguntas, conferirPerguntas } from './Perguntas';

export const TIPOS = ['Palestra', 'Minicurso', 'Oficina', 'Mesa-redonda', 'Mostra', 'Competição', 'Credenciamento', 'Intervalo', 'Outro'];
const TOM: Record<string, string> = { Palestra: '#2f5fb3', Minicurso: '#0b7a75', Oficina: '#b3541e', 'Mesa-redonda': '#8a3b7a', Mostra: '#5d7a1f', Competição: '#b02a37', Credenciamento: '#4a5468', Intervalo: '#4a5468' };
export const tom = (t: string) => TOM[t] || '#4a5468';
export const min = (h: string) => +h.slice(0, 2) * 60 + +h.slice(3, 5);
export const choca = (a: Atividade, b: Atividade) => a.id !== b.id && a.date === b.date && !!a.room && a.room.trim().toLowerCase() === (b.room || '').trim().toLowerCase() && a.time < b.end && b.time < a.end;
export const vagas = (a: Atividade) => (a.seats ? (a.taken >= a.seats ? 'Lotada' : `${a.taken}/${a.seats}`) : a.taken ? conta(a.taken, 'pessoa', 'pessoas') : '');

export function Programacao() {
  const { evento: e, ev, q, recarregar: doEvento } = useEvento();
  const { dados, erro, recarregar } = useDados(() => programacao(ev), [ev]);
  const [dia, setDia] = useState(e.inicio);
  const [aberta, setAberta] = useState<Atividade | Rascunho | null>(null);
  const [nova, setNova] = useState(0);
  const ds = useMemo(() => [...new Set([...listaDias(e.inicio, e.fim), ...(dados || []).map((a) => a.date)])].sort(), [e.inicio, e.fim, dados]);
  const pedida = q.get('abrir');
  const [viu, setViu] = useState(false);
  useEffect(() => {
    if (!dados || viu) return;
    const a = dados.find((x) => x.id === pedida);
    if (a) { setDia(a.date); setAberta(a); } else if (q.get('nova')) setNova(1); else if (ds.includes(hoje())) setDia(hoje());
    else if (dados.length && !dados.some((x) => x.date === e.inicio)) setDia(dados.map((x) => x.date).sort()[0]);
    setViu(true);
  }, [dados, viu, pedida, ds]);
  if (erro) return <Falhou erro={erro} denovo={recarregar} />;
  if (!dados) return <Abrindo />;
  const ordem = [...dados].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const choques = ordem.flatMap((a, i) => ordem.slice(i + 1).filter((b) => choca(a, b)).map((b) => [a, b]));
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <ToggleGroup type="single" value={dia} onValueChange={(v) => v && setDia(v)} aria-label="Dia" spacing={1} className={cn('max-w-full overflow-x-auto [scrollbar-width:none]', ds.length <= 5 && 'min-[1100px]:hidden', ds.length <= 3 && 'sm:hidden')}>
          {ds.map((d) => <ToggleGroupItem key={d} value={d} className="h-16 min-w-16 flex-col gap-0 rounded-2xl leading-tight data-[state=on]:bg-white data-[state=on]:shadow-sm"><span className="text-[13px] font-normal">{semana(d)}</span><b className="font-titulo text-2xl font-semibold">{diaDe(d)}</b></ToggleGroupItem>)}
        </ToggleGroup>
        <div className="ml-auto flex gap-2"><Tooltip><TooltipTrigger asChild><Button asChild variant="ghost" size="icon" className="size-12 rounded-full bg-white shadow-sm"><a href={ferramenta(e, 'programacao')} target="_blank" rel="noopener" aria-label="Importar planilha"><FileUp /></a></Button></TooltipTrigger><TooltipContent>Importar planilha</TooltipContent></Tooltip><Button className="h-12 rounded-full px-6 text-base" onClick={() => setNova((n) => n + 1)}><Plus />Nova atividade</Button></div>
      </div>
      {choques.map(([a, b]) => <p key={a.id + b.id} className="mb-3 rounded-xl bg-[#fdeccd] px-4 py-3 text-[#5a3100]"><b>{a.title}</b> e <b>{b.title}</b> estão na mesma sala ({a.room}) no mesmo horário.</p>)}
      <Grade as={dados} ds={ds} dia={dia} nova={nova} abrir={setAberta} detalhar={setAberta} salvo={async () => { await recarregar(); doEvento(); }} />
      {aberta && <Ficha a={'id' in aberta ? aberta : null} rascunho={'id' in aberta ? undefined : aberta} ds={ds} todas={dados} fechar={() => setAberta(null)} salvo={async (d) => { if (d) setDia(d); await recarregar(); doEvento(); }} />}
    </>
  );
}

function Ficha({ a, rascunho: r, ds, todas, fechar, salvo }: { a: Atividade | null; rascunho?: Rascunho; ds: string[]; todas: Atividade[]; fechar: () => void; salvo: (dia?: string) => Promise<void> }) {
  const { evento: e, ev } = useEvento();
  const [inicial] = useState(() => {
    return { titulo: a?.title || r?.titulo || '', tipo: a?.type || r?.tipo || 'Palestra', palestrante: a?.speaker || '', data: a?.date || r?.data || ds[0], inicio: a?.time || r?.inicio || '08:00', fim: a?.end || r?.fim || '09:00', sala: a?.room || r?.sala || '', vagas: a?.seats ? String(a.seats) : '', descricao: a?.description || '', aberta: !!a?.inscricao?.aberta, grupo: a?.inscricao?.grupo || '', perguntas: a?.inscricao?.perguntas || [] };
  });
  const [f, setF] = useState(inicial);
  const [id, setId] = useState(a?.id);
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const [apagar, setApagar] = useState(false);
  const p = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  useSujo(JSON.stringify(f) !== JSON.stringify(inicial) && !indo);
  const sair = () => sairPara(fechar);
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
      <SheetContent className="folha w-full gap-0 overflow-hidden border-0 sm:inset-y-3! sm:right-3! sm:h-auto! sm:max-w-xl sm:rounded-[2rem]">
        <SheetHeader className="px-6 pt-6"><SheetTitle className="sr-only">{a ? 'Atividade' : 'Nova atividade'}</SheetTitle><SheetDescription className="sr-only">Dados da atividade</SheetDescription></SheetHeader>
        <form id="ficha" onSubmit={enviar} noValidate className="grid flex-1 content-start gap-5 overflow-y-auto px-6 pb-8">
          <Input autoFocus={!a} aria-label="Título" placeholder="Nome da atividade" value={f.titulo} maxLength={300} onChange={(x) => p('titulo', x.target.value)} className="h-14 border-0 border-b bg-transparent px-0 font-titulo text-2xl font-semibold shadow-none md:text-2xl" />
          <div className="grid grid-cols-2 gap-4"><div><span className="mb-1.5 block text-[15px] font-semibold">Tipo</span><Escolha rotulo="Tipo" valor={f.tipo} mudar={(v) => p('tipo', v)} opcoes={[...new Set([...TIPOS, f.tipo])].map((t) => [t, t])} /></div><Campo rotulo="Quem conduz"><Input value={f.palestrante} maxLength={200} onChange={(x) => p('palestrante', x.target.value)} className={entrada} /></Campo></div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-[1.2fr_1fr_1fr]"><div className="max-sm:col-span-2"><span className="mb-1.5 block text-[15px] font-semibold">Dia</span><Escolha rotulo="Dia" valor={f.data} mudar={(v) => p('data', v)} opcoes={ds.map((d) => [d, `${semana(d)}, ${diaDe(d)}`])} /></div><div><span className="mb-1.5 block text-[15px] font-semibold">Começa</span><Hora rotulo="Começa" valor={f.inicio} mudar={(v) => p('inicio', v)} /></div><div><span className="mb-1.5 block text-[15px] font-semibold">Termina</span><Hora rotulo="Termina" valor={f.fim} mudar={(v) => p('fim', v)} /></div></div>
          <div className="grid grid-cols-2 gap-4"><Campo rotulo="Local"><Input value={f.sala} list="locais" maxLength={120} placeholder="Auditório" onChange={(x) => p('sala', x.target.value)} className={entrada} /><datalist id="locais">{salasDe(todas).map((r) => <option key={r} value={r} />)}</datalist></Campo><div><span className="mb-1.5 block text-[15px] font-semibold">Vagas</span><Vagas rotulo="Vagas da atividade" max={5000} valor={f.vagas ? Number(f.vagas) : null} mudar={(v) => p('vagas', v === null ? '' : String(v))} /></div></div>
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
