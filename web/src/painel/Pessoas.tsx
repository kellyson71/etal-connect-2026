/* Pessoas: uma lista só, de inscritos a credenciados. A ficha abre ao lado. */
import { Check, Download, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { mensagem, useDados, type Atividade, type FormInscricao, type Inscrito } from '@/lib/api';
import { conta, quando } from '@/lib/datas';
import { cn } from '@/lib/utils';
import { useEvento } from './App';
import { Abrindo, Confirmar, Escolha, Falhou } from './pecas';

const SIT: Record<string, string> = { confirmada: 'Confirmada', espera: 'Na espera', cancelada: 'Cancelada' };
const FILTROS: [string, string][] = [['', 'Todas'], ['espera', 'Na espera'], ['credenciada', 'Já chegaram'], ['cancelada', 'Canceladas']];
export const Situacao = ({ s, aprovar }: { s: string | null; aprovar?: boolean }) => <span className={cn('inline-block rounded-full px-2.5 py-0.5 text-sm font-medium whitespace-nowrap', s === 'confirmada' ? 'bg-[#e2f1e8] text-[#17653f]' : s === 'espera' ? 'bg-[#fdeccd] text-[#6f3c00]' : 'bg-secondary text-muted-foreground')}>{aprovar && s === 'espera' ? 'Para aprovar' : (s && SIT[s]) || 'Só entrou no app'}</span>;
export const Iniciais = ({ nome }: { nome: string }) => <Avatar className="size-10"><AvatarFallback className="bg-[color-mix(in_srgb,var(--ev)_13%,white)] text-[15px] font-semibold">{nome.split(' ').filter(Boolean).map((x) => x[0]).filter((_, i, a) => !i || i === a.length - 1).join('')}</AvatarFallback></Avatar>;

export function Pessoas() {
  const { evento: e, ev, q, recarregar: doEvento } = useEvento();
  const [busca, setBusca] = useState('');
  const [f, setF] = useState({ q: '', situacao: q.get('situacao') || '', atividade: '' });
  const [paginas, setPaginas] = useState(1);
  const [aberta, setAberta] = useState<Inscrito | null>(null);
  useEffect(() => { const t = setTimeout(() => { setF((x) => ({ ...x, q: busca.trim() })); setPaginas(1); }, 250); return () => clearTimeout(t); }, [busca]);
  const base = useDados(async () => { const [p, i] = await Promise.all([ev.get<{ sessions: Atividade[] }>('/programacao'), ev.get<FormInscricao>('/org/inscricao')]); return { as: p.sessions, i }; }, [ev]);
  const lista = useDados(async () => {
    const r = await Promise.all(Array.from({ length: paginas }, (_, n) => ev.get<{ itens: Inscrito[]; total: number }>(`/org/inscritos?${new URLSearchParams({ todos: '1', ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)), pagina: String(n + 1) })}`)));
    return { total: r[0].total, itens: r.flatMap((x) => x.itens) };
  }, [ev, f, paginas]);
  const erro = base.erro || lista.erro;
  if (erro) return <Falhou erro={erro} denovo={() => { base.recarregar(); lista.recarregar(); }} />;
  if (!base.dados || !lista.dados) return <Abrindo />;
  const { as, i } = base.dados;
  const { itens, total } = lista.dados;
  const filtrando = f.q || f.situacao || f.atividade;
  const aprovar = async (p: Inscrito) => { try { await ev.patch(`/org/inscritos/${p.pessoa.id}`, { situacao: 'confirmada' }); toast.success(`${p.pessoa.nome} confirmada`); lista.recarregar(); doEvento(); } catch (x) { toast.error(mensagem(x)); } };
  const troca = (d: Partial<typeof f>) => { setF((x) => ({ ...x, ...d })); setPaginas(1); };
  return (
    <>
      <div className="flex items-center gap-2">
        <label className="relative min-w-0 flex-1"><Search aria-hidden className="absolute top-1/2 left-5 size-6 -translate-y-1/2 text-muted-foreground" /><Input type="search" value={busca} onChange={(x) => setBusca(x.target.value)} placeholder={filtrando ? 'Buscar' : `Buscar em ${conta(total, 'pessoa', 'pessoas')}`} aria-label="Buscar pessoa" className="h-15 rounded-full border-0 bg-white pl-14 text-lg shadow-sm md:text-lg" /></label>
        <Tooltip><TooltipTrigger asChild><Button asChild variant="ghost" size="icon" className="size-15 rounded-full bg-white shadow-sm"><a href={ev.url('/org/inscritos.csv')} aria-label="Baixar planilha"><Download className="size-5" /></a></Button></TooltipTrigger><TooltipContent>Baixar planilha</TooltipContent></Tooltip>
      </div>
      <div className="my-4 flex items-center gap-2 max-md:flex-wrap">
        <ToggleGroup type="single" value={f.situacao || 'todas'} onValueChange={(v) => v && troca({ situacao: v === 'todas' ? '' : v })} aria-label="Situação" spacing={1} className="max-w-full overflow-x-auto [scrollbar-width:none]">
          {FILTROS.map(([k, t]) => <ToggleGroupItem key={k} value={k || 'todas'} className="h-10 shrink-0 rounded-full px-4 text-[15px] data-[state=on]:bg-foreground data-[state=on]:text-background">{k === 'espera' && i.aprovacao ? 'Para aprovar' : t}</ToggleGroupItem>)}
        </ToggleGroup>
        <Escolha className="ml-auto max-w-64 rounded-full border-0 shadow-sm max-md:ml-0" rotulo="Atividade" valor={f.atividade} mudar={(atividade) => troca({ atividade })} opcoes={[['', 'Todas as atividades'], ...as.map((a) => [a.id, a.title] as [string, string])]} />
      </div>
      <div className="placa overflow-hidden px-2 pb-2 sm:px-4">
        {!itens.length ? <p className="p-10 text-center text-muted-foreground">{filtrando ? 'Ninguém com esses filtros.' : e.fase === 'rascunho' ? 'As pessoas aparecem aqui quando o evento for publicado.' : 'Ninguém se inscreveu ainda. Divulgue o link do evento.'}</p> : (
          <Table className="text-[15px]">
            <TableHeader className="sr-only"><TableRow><TableHead>Pessoa</TableHead><TableHead>Curso ou instituição</TableHead><TableHead>Situação</TableHead></TableRow></TableHeader>
            <TableBody>{itens.map((p) => (
              <TableRow key={p.pessoa.id} onClick={() => setAberta(p)} className="cursor-pointer">
                <TableCell className="max-w-72 max-sm:max-w-[48vw]"><button className="flex min-h-13 w-full items-center gap-3.5 rounded-lg text-left outline-ring focus-visible:outline-3"><Iniciais nome={p.pessoa.nome} /><span className="min-w-0"><b className="block truncate text-base font-semibold">{p.pessoa.nome}</b><span className="block truncate text-sm text-muted-foreground">{p.pessoa.matricula || p.pessoa.email}</span></span></button></TableCell>
                <TableCell className="text-muted-foreground max-lg:hidden">{p.pessoa.curso || p.pessoa.instituicao}</TableCell>
                <TableCell className="text-right">{p.credenciadoEm ? <span className="inline-flex items-center gap-1.5 font-medium text-[#17653f] tabular-nums"><Check className="size-4.5" />{quando(p.credenciadoEm)}</span>
                  : i.aprovacao && p.situacao === 'espera' ? <Button className="rounded-full" onClick={(x) => { x.stopPropagation(); aprovar(p); }}>Aprovar</Button> : p.situacao !== 'confirmada' && <Situacao s={p.situacao} aprovar={i.aprovacao} />}</TableCell>
              </TableRow>))}</TableBody>
          </Table>)}
        {itens.length < total && <p className="p-4 text-center"><Button variant="outline" onClick={() => setPaginas(paginas + 1)}>Mostrar mais</Button></p>}
      </div>
      {aberta && <Pessoa p={aberta} i={i} as={as} fechar={() => setAberta(null)} mudou={() => { lista.recarregar(); doEvento(); }} />}
    </>
  );
}

const texto = (v: unknown) => [v].flat().map((x) => (x === true ? 'Sim' : x === false ? 'Não' : String(x))).join(', ');
function Pessoa({ p, i, as, fechar, mudou }: { p: Inscrito; i: FormInscricao; as: Atividade[]; fechar: () => void; mudou: () => void }) {
  const { ev } = useEvento();
  const [indo, setIndo] = useState(false);
  const [cancelar, setCancelar] = useState(false);
  const x = p.pessoa;
  const feito = (msg: string) => { toast.success(msg); mudou(); fechar(); };
  const fazer = async (f: () => Promise<unknown>, msg: string) => { setIndo(true); try { await f(); feito(msg); } catch (y) { toast.error(mensagem(y)); setIndo(false); } };
  const dados: [string, string | null][] = [['E-mail', x.email], ['Matrícula', x.matricula], ['Curso', x.curso], ['Instituição', x.instituicao], ['Inscrita em', quando(p.inscritoEm)], ['Chegada', p.credenciadoEm ? quando(p.credenciadoEm) : 'Ainda não chegou']];
  const respostas = i.perguntas.filter((k) => p.respostas?.[k.id] != null && p.respostas[k.id] !== '');
  const situar = (situacao: string) => ev.patch(`/org/inscritos/${x.id}`, { situacao });
  const Lista = ({ l }: { l: [string, string | null][] }) => <dl className="grid grid-cols-[120px_minmax(0,1fr)] gap-x-4 gap-y-2.5">{l.filter(([, v]) => v).map(([k, v]) => <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="[overflow-wrap:anywhere]">{v}</dd></div>)}</dl>;
  return (
    <Sheet open onOpenChange={(v) => !v && fechar()}>
      <SheetContent className="w-full gap-6 overflow-y-auto p-6 sm:max-w-md">
        <SheetHeader className="flex-row items-center gap-4 p-0 pr-8"><Iniciais nome={x.nome} /><div><SheetTitle className="text-xl leading-tight">{x.nome}</SheetTitle><SheetDescription asChild><div className="mt-1.5"><Situacao s={p.situacao} aprovar={i.aprovacao} /></div></SheetDescription></div></SheetHeader>
        <div className="flex flex-wrap gap-2">
          {!p.credenciadoEm && p.situacao !== 'cancelada' && <Button disabled={indo} onClick={() => fazer(() => ev.post(`/org/credenciar/${x.id}`), 'Chegada registrada')}>Registrar chegada</Button>}
          {['espera', 'cancelada'].includes(p.situacao || '') && <Button variant="outline" disabled={indo} onClick={() => fazer(() => situar('confirmada'), 'Inscrição confirmada')}>Confirmar inscrição</Button>}
          {p.situacao && p.situacao !== 'cancelada' && <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setCancelar(true)}>Cancelar inscrição</Button>}
        </div>
        <Lista l={dados} />
        {respostas.length > 0 && <section><h3 className="mb-2.5 text-lg">Respostas</h3><Lista l={respostas.map((k) => [k.rotulo, texto(p.respostas[k.id])])} /></section>}
        {p.atividades.length > 0 && <section><h3 className="mb-1 text-lg">Atividades</h3><ul>{p.atividades.map((a) => <li key={a} className="border-t py-2.5 first:border-0">{as.find((y) => y.id === a)?.title || 'Atividade apagada'}</li>)}</ul></section>}
        <Confirmar aberto={cancelar} fechar={() => setCancelar(false)} titulo={`Cancelar a inscrição de ${x.nome}?`} acao="Cancelar inscrição" perigo fazer={async () => { await situar('cancelada'); feito('Inscrição cancelada'); }}>A vaga abre para a próxima pessoa da lista de espera.</Confirmar>
      </SheetContent>
    </Sheet>
  );
}
