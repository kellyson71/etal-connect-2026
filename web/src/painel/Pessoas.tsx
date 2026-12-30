/* Pessoas: uma lista só, de inscritos a credenciados. A ficha abre ao lado. */
import { Check, ChevronDown, Download, KeyRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { programacao, mensagem, useDados, type Atividade, type FormInscricao, type Inscrito } from '@/lib/api';
import { conta, quando } from '@/lib/datas';
import { telefoneLegivel } from '@/lib/campos';
import { CAMPOS } from '@/lib/formulario';
import { urlDaLogo } from '@/lib/marca';
import { cn } from '@/lib/utils';
import { useEvento } from './App';
import { Abrindo, BotaoCopiar, Busca, Confirmar, Falhou } from './pecas';

const SIT: Record<string, string> = { confirmada: 'Confirmada', espera: 'Na espera', cancelada: 'Cancelada' };
const FILTROS: [string, string][] = [['', 'Todas'], ['espera', 'Na espera'], ['credenciada', 'Já chegaram'], ['cancelada', 'Canceladas']];
export const Situacao = ({ s, aprovar }: { s: string | null; aprovar?: boolean }) => <span className={cn('inline-block rounded-full px-2.5 py-0.5 text-sm font-medium whitespace-nowrap', s === 'confirmada' ? 'bg-[#e2f1e8] text-[#17653f]' : s === 'espera' ? 'bg-[#fdeccd] text-[#6f3c00]' : 'bg-secondary text-muted-foreground')}>{aprovar && s === 'espera' ? 'Para aprovar' : (s && SIT[s]) || 'Só entrou no app'}</span>;
function Retrato({ p, className }: { p: Inscrito; className?: string }) {
  const { evento: e } = useEvento();
  const partes = p.pessoa.nome.split(' ').filter(Boolean);
  return <Avatar className={cn('size-11 shrink-0 text-[15px]', className)}>{p.foto && <AvatarImage src={urlDaLogo(p.foto, e.slug)} alt="" className="object-cover" />}<AvatarFallback className="bg-[color-mix(in_srgb,var(--ev)_13%,white)] text-[length:inherit] font-semibold text-foreground">{[partes[0], partes.length > 1 && partes.at(-1)].map((x) => (x ? x[0] : '')).join('').toUpperCase()}</AvatarFallback></Avatar>;
}
/* Filtro em texto: só ganha peso quando está valendo. */
function Filtro({ rotulo, valor, mudar, opcoes }: { rotulo: string; valor: string; mudar: (v: string) => void; opcoes: [string, string][] }) {
  return <DropdownMenu><DropdownMenuTrigger aria-label={`Filtrar por ${rotulo.toLowerCase()}`} className={cn('flex h-9 min-w-0 items-center gap-1 rounded-full px-3 outline-ring hover:bg-secondary focus-visible:outline-3 aria-expanded:bg-secondary', valor && 'font-semibold text-foreground')}><span className="max-w-48 truncate max-sm:max-w-24">{valor ? opcoes.find(([k]) => k === valor)?.[1] : rotulo}</span><ChevronDown aria-hidden className="size-4 shrink-0" /></DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="max-h-80 w-64 rounded-2xl p-1.5"><DropdownMenuRadioGroup value={valor} onValueChange={mudar}>{opcoes.map(([k, t]) => <DropdownMenuRadioItem key={k} value={k} className="min-h-10 rounded-xl text-base">{t}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup></DropdownMenuContent></DropdownMenu>;
}

export function Pessoas() {
  const { evento: e, ev, q, recarregar: doEvento } = useEvento();
  const [busca, setBusca] = useState('');
  const [f, setF] = useState({ q: '', situacao: q.get('situacao') || '', atividade: '' });
  const [paginas, setPaginas] = useState(1);
  const [aberta, setAberta] = useState<Inscrito | null>(null);
  useEffect(() => { const t = setTimeout(() => { setF((x) => ({ ...x, q: busca.trim() })); setPaginas(1); }, 250); return () => clearTimeout(t); }, [busca]);
  const base = useDados(async () => { const [p, i] = await Promise.all([programacao(ev), ev.get<FormInscricao>('/org/inscricao')]); return { as: p, i }; }, [ev]);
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
      <div className="placa overflow-hidden rounded-3xl">
        <Busca valor={busca} mudar={setBusca} rotulo="Buscar pessoa" dica="Buscar pessoa">
          <Tooltip><TooltipTrigger asChild><Button asChild variant="ghost" size="icon" className="-ml-2 size-10 rounded-full"><a href={ev.url('/org/inscritos.csv')} aria-label="Baixar planilha"><Download className="size-5" /></a></Button></TooltipTrigger><TooltipContent>Baixar planilha</TooltipContent></Tooltip>
        </Busca>
        <div className="flex items-center gap-1 px-5 pb-2 text-[15px] text-muted-foreground"><span className="mr-auto tabular-nums">{conta(total, 'pessoa', 'pessoas')}</span>
          <Filtro rotulo="Situação" valor={f.situacao} mudar={(situacao) => troca({ situacao })} opcoes={FILTROS.map(([k, t]) => [k, k === 'espera' && i.aprovacao ? 'Para aprovar' : t])} />
          {as.length > 0 && <Filtro rotulo="Atividade" valor={f.atividade} mudar={(atividade) => troca({ atividade })} opcoes={[['', 'Todas'], ...as.map((a): [string, string] => [a.id, a.title])]} />}</div>
        <div className="border-t px-2 pb-2 sm:px-3">
        {!itens.length ? <p className="p-10 text-center text-muted-foreground">{filtrando ? 'Ninguém com esses filtros.' : e.fase === 'rascunho' ? 'As pessoas aparecem aqui quando o evento for publicado.' : 'Ninguém se inscreveu ainda. Divulgue o link do evento.'}</p> : (
          <Table className="text-[15px]">
            <TableHeader className="sr-only"><TableRow><TableHead>Pessoa</TableHead><TableHead>Curso ou instituição</TableHead><TableHead>Situação</TableHead></TableRow></TableHeader>
            <TableBody>{itens.map((p) => (
              <TableRow key={p.pessoa.id} onClick={() => setAberta(p)} className="cursor-pointer">
                <TableCell className="max-w-72 max-sm:max-w-[48vw]"><button className="flex min-h-13 w-full items-center gap-3.5 rounded-lg text-left outline-ring focus-visible:outline-3"><Retrato p={p} /><span className="min-w-0"><b className="block truncate text-base font-semibold">{p.pessoa.nome}</b><span className="block truncate text-sm text-muted-foreground">{p.pessoa.matricula || p.pessoa.email}</span></span></button></TableCell>
                <TableCell className="text-muted-foreground max-lg:hidden">{p.pessoa.curso || p.pessoa.instituicao}</TableCell>
                <TableCell className="text-right">{p.credenciadoEm ? <span className="inline-flex items-center gap-1.5 font-medium text-[#17653f] tabular-nums"><Check className="size-4.5" />{quando(p.credenciadoEm)}</span>
                  : i.aprovacao && p.situacao === 'espera' ? <Button className="rounded-full" onClick={(x) => { x.stopPropagation(); aprovar(p); }}>Aprovar</Button> : p.situacao !== 'confirmada' && <Situacao s={p.situacao} aprovar={i.aprovacao} />}</TableCell>
              </TableRow>))}</TableBody>
          </Table>)}
        {itens.length < total && <p className="p-4 text-center"><Button variant="outline" onClick={() => setPaginas(paginas + 1)}>Mostrar mais</Button></p>}
        </div>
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
  const [link, setLink] = useState('');
  const novaSenha = async () => { setIndo(true); try { setLink((await ev.post<{ url: string }>(`/org/inscritos/${p.pessoa.id}/senha`)).url); } catch (y) { toast.error(mensagem(y)); } finally { setIndo(false); } };
  const x = p.pessoa;
  const feito = (msg: string) => { toast.success(msg); mudou(); fechar(); };
  const fazer = async (f: () => Promise<unknown>, msg: string) => { setIndo(true); try { await f(); feito(msg); } catch (y) { toast.error(mensagem(y)); setIndo(false); } };
  const dados: [string, string | null][] = [['E-mail', x.email], ['Matrícula', x.matricula], ['Curso', x.curso], ['Instituição', x.instituicao], ...CAMPOS.filter(([k]) => !['email', 'matricula', 'curso', 'instituicao'].includes(k) && x[k]).map(([k, t]): [string, string] => [t, k === 'telefone' ? telefoneLegivel(String(x[k])) : k === 'nascimento' ? String(x[k]).split('-').reverse().join('/') : String(x[k])]), ['Inscrita em', quando(p.inscritoEm)], ['Chegada', p.credenciadoEm ? quando(p.credenciadoEm) : 'Ainda não chegou']];
  const respostas = i.perguntas.filter((k) => p.respostas?.[k.id] != null && p.respostas[k.id] !== '');
  const situar = (situacao: string) => ev.patch(`/org/inscritos/${x.id}`, { situacao });
  const Lista = ({ l }: { l: [string, string | null][] }) => <dl className="grid grid-cols-[120px_minmax(0,1fr)] gap-x-4 gap-y-2.5">{l.filter(([, v]) => v).map(([k, v]) => <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="[overflow-wrap:anywhere]">{v}</dd></div>)}</dl>;
  return (
    <Sheet open onOpenChange={(v) => !v && fechar()}>
      <SheetContent className="w-full gap-6 overflow-y-auto p-6 sm:max-w-md">
        <SheetHeader className="flex-row items-center gap-4 p-0 pr-8"><Retrato p={p} className="size-18 text-2xl" /><div><SheetTitle className="text-xl leading-tight">{x.nome}</SheetTitle><SheetDescription asChild><div className="mt-1.5"><Situacao s={p.situacao} aprovar={i.aprovacao} /></div></SheetDescription></div></SheetHeader>
        <div className="flex flex-wrap gap-2">
          {!p.credenciadoEm && p.situacao !== 'cancelada' && <Button disabled={indo} onClick={() => fazer(() => ev.post(`/org/credenciar/${x.id}`), 'Chegada registrada')}>Registrar chegada</Button>}
          {['espera', 'cancelada'].includes(p.situacao || '') && <Button variant="outline" disabled={indo} onClick={() => fazer(() => situar('confirmada'), 'Inscrição confirmada')}>Confirmar inscrição</Button>}
          {p.situacao && p.situacao !== 'cancelada' && <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setCancelar(true)}>Cancelar inscrição</Button>}
          {p.trocaSenha && <Button variant="ghost" disabled={indo} onClick={novaSenha}><KeyRound />Esqueceu a senha</Button>}
        </div>
        <Lista l={dados} />
        {respostas.length > 0 && <section><h3 className="mb-2.5 text-lg">Respostas</h3><Lista l={respostas.map((k) => [k.rotulo, texto(p.respostas[k.id])])} /></section>}
        {p.atividades.length > 0 && <section><h3 className="mb-1 text-lg">Atividades</h3><ul>{p.atividades.map((a) => <li key={a} className="border-t py-2.5 first:border-0">{as.find((y) => y.id === a)?.title || 'Atividade apagada'}</li>)}</ul></section>}
        <Dialog open={!!link} onOpenChange={(v) => !v && setLink('')}><DialogContent className="rounded-3xl sm:max-w-md"><DialogHeader><DialogTitle className="text-xl">Link para criar outra senha</DialogTitle><DialogDescription className="text-base">Mande só para {x.nome}. Vale por um dia e uma vez.</DialogDescription></DialogHeader>
          <div className="flex items-center gap-2 rounded-xl bg-secondary p-1.5 pl-4"><code className="min-w-0 flex-1 truncate text-sm">{link}</code><BotaoCopiar texto={link} variant="ghost" size="icon" /></div></DialogContent></Dialog>
        <Confirmar aberto={cancelar} fechar={() => setCancelar(false)} titulo={`Cancelar a inscrição de ${x.nome}?`} acao="Cancelar inscrição" perigo fazer={async () => { await situar('cancelada'); feito('Inscrição cancelada'); }}>A vaga abre para a próxima pessoa da lista de espera.</Confirmar>
      </SheetContent>
    </Sheet>
  );
}
