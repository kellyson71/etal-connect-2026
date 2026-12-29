/* Dia do evento: o que se usa em pé, com pressa. Receber gente, mostrar o QR, avisar, e papel se a internet cair. */
import { Check, ClipboardCheck, Megaphone, Printer, QrCode, Search, Send, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type ComponentProps, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import { EXEMPLO, ferramenta, mensagem, useDados, type Atividade, type Evento, type Inscrito } from '@/lib/api';
import { conta, diaDe, hoje, mesCurto, quando, semana } from '@/lib/datas';
import { cn } from '@/lib/utils';
import { useEvento } from './App';
import { Abrindo, Anel, Confirmar, Escolha, Falhou, entrada } from './pecas';
import { Iniciais } from './Pessoas';

type Aviso = { id: number; title: string; text: string; at: string };

function Receber() {
  const { ev, evento, recarregar } = useEvento();
  const [q, setQ] = useState('');
  const [r, setR] = useState<Inscrito[] | null>(null);
  const [erro, setErro] = useState('');
  const [n, setN] = useState(0);
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (q.trim().length < 2) { setR(null); return; }
    let vale = true;
    const t = setTimeout(async () => { try { const x = await ev.get<{ itens: Inscrito[] }>(`/org/inscritos?todos=1&q=${encodeURIComponent(q.trim())}`); if (vale) { setR(x.itens); setErro(''); } } catch (y) { if (vale) setErro(mensagem(y)); } }, 200);
    return () => { vale = false; clearTimeout(t); };
  }, [q, n, ev]);
  const chegou = async (p: Inscrito) => { try { await ev.post(`/org/credenciar/${p.pessoa.id}`); toast.success(`${p.pessoa.nome} chegou`); setN((x) => x + 1); campo.current?.select(); campo.current?.focus(); recarregar(); } catch (y) { toast.error(mensagem(y)); } };
  return (
    <section>
      <div className="foco flex items-center gap-8 p-5 sm:p-8 lg:p-10">
        <label className="relative block min-w-0 flex-1"><Search aria-hidden className="absolute top-1/2 left-5 size-7 -translate-y-1/2 text-[#4a5468]" /><Input ref={campo} type="search" autoComplete="off" value={q} onChange={(x) => setQ(x.target.value)} placeholder="Quem chegou?" aria-label="Buscar quem está chegando" className="h-18 rounded-full border-0 bg-white pl-15 text-2xl text-[#141b2b] shadow-[0_18px_36px_-20px_#000] placeholder:text-[#4a5468] md:text-2xl" /></label>
        <Anel valor={evento.numeros.credenciados} de={evento.numeros.inscritos} className="size-28 text-xl max-sm:hidden" />
      </div>
      {erro && <p role="alert" className="mt-3 font-medium text-destructive">{erro}</p>}
      <ul aria-live="polite" className={cn('mt-3', r && 'placa px-5 py-1')}>{r?.slice(0, 8).map((p) => (
        <li key={p.pessoa.id} className="flex min-h-19 animate-in items-center gap-4 border-b py-2.5 duration-200 fade-in slide-in-from-top-2 last:border-0"><Iniciais nome={p.pessoa.nome} /><span className="mr-auto min-w-0"><b className="block truncate text-lg font-semibold">{p.pessoa.nome}</b><span className="block truncate text-[15px] text-muted-foreground">{[p.pessoa.matricula || p.pessoa.email, p.situacao === 'espera' ? 'na lista de espera' : p.situacao === 'cancelada' ? 'inscrição cancelada' : ''].filter(Boolean).join(', ')}</span></span>
          {p.credenciadoEm ? <span className="flex items-center gap-1.5 font-semibold text-[#17653f]"><Check className="size-5" />{quando(p.credenciadoEm).slice(-5)}</span> : <Button className="h-12 rounded-full px-6 text-base" onClick={() => chegou(p)}>Chegou</Button>}</li>))}
        {r && !r.length && <li className="py-6">Ninguém com “{q.trim()}”. Quem entrar no app aparece aqui na hora.</li>}</ul>
    </section>
  );
}

const telao = (e: Evento, a?: Atividade) => `${EXEMPLO ? '' : e.urlCaminho}telao.html${a ? `?atividade=${encodeURIComponent(a.id)}` : ''}`;
function Qr({ a }: { a: Atividade }) {
  const { evento: e } = useEvento();
  return <Button asChild variant="ghost" size="icon" className="size-11 rounded-full bg-white shadow-sm"><a target="_blank" rel="noopener" href={telao(e, a)} aria-label={`Abrir QR de ${a.title}`}><QrCode className="size-5" /></a></Button>;
}
const Sessoes = ({ as, t }: { as: Atividade[]; t: string }) => <ol>{as.map((a) => { const ja = a.date === hoje() && a.time <= t; return (
  <li key={a.id} className={cn('grid grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-4 border-b border-[#141b2b14] py-3.5 last:border-0', ja && 'placa mb-2 border-0 px-5')}>
    <span className="tabular-nums"><b className="block font-titulo text-xl">{a.time}</b><span className="text-sm text-muted-foreground">{ja ? `até ${a.end}` : a.date === hoje() ? '' : `${diaDe(a.date)} ${mesCurto(a.date)}`}</span></span>
    <span className="min-w-0"><b className="block text-[17px] leading-snug font-semibold">{a.title}</b><span className="text-[15px] text-muted-foreground">{a.room || 'Sem local'}</span></span><Qr a={a} /></li>); })}</ol>;

/* As três coisas que se faz de vez em quando no dia: um toque para abrir, nada ocupando a tela antes disso. */
const ACAO = 'flex h-16 flex-1 items-center justify-center gap-3 rounded-2xl bg-white px-4 font-semibold shadow-sm outline-ring transition-transform hover:-translate-y-0.5 focus-visible:outline-3 max-sm:h-22 max-sm:flex-col max-sm:gap-1.5 max-sm:text-sm [&>svg]:size-6 [&>svg]:text-(--ev-forte)';
const Acao = ({ Ic, children, ...p }: { Ic: LucideIcon; children: ReactNode } & ComponentProps<'button'>) => <button type="button" {...p} className={ACAO}><Ic aria-hidden />{children}</button>;

function Avisar({ as, avisos, novo }: { as: Atividade[]; avisos: Aviso[]; novo: () => Promise<void> }) {
  const { evento: e, ev } = useEvento();
  const vazio = { titulo: '', texto: '', atividade: '' };
  const [f, setF] = useState(vazio);
  const [erro, setErro] = useState('');
  const [conferir, setConferir] = useState(false);
  const [aberto, setAberto] = useState(false);
  const enviar = (x: FormEvent) => { x.preventDefault(); if (f.titulo.trim().length < 2 || f.texto.trim().length < 2) return setErro('Escreva o título e a mensagem.'); setErro(''); setConferir(true); };
  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger asChild><Acao Ic={Megaphone}>Avisar todos</Acao></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle className="text-xl">Avisar todos</DialogTitle><DialogDescription className="sr-only">Manda um aviso para o app de quem se inscreveu</DialogDescription></DialogHeader>
        <form onSubmit={enviar} className="grid gap-3"><Input autoFocus aria-label="Título" placeholder="Título" value={f.titulo} maxLength={140} onChange={(x) => setF({ ...f, titulo: x.target.value })} className={cn(entrada, 'font-semibold')} /><Textarea aria-label="Mensagem" placeholder="Mensagem" rows={4} maxLength={1000} value={f.texto} onChange={(x) => setF({ ...f, texto: x.target.value })} className="bg-white text-base md:text-base" /><Escolha rotulo="Sobre" valor={f.atividade} mudar={(atividade) => setF({ ...f, atividade })} opcoes={[['', 'O evento todo'], ...as.map((a) => [a.id, a.title] as [string, string])]} />
          <p role="alert" className="font-medium text-destructive empty:hidden">{erro}</p><Button className="h-12 rounded-full text-base"><Send />Enviar</Button></form>
        {avisos.length > 0 && <ul className="max-h-52 overflow-y-auto border-t pt-2">{avisos.slice(0, 4).map((a) => <li key={a.id} className="py-2"><p className="flex justify-between gap-3"><b className="font-semibold">{a.title}</b><span className="shrink-0 text-sm text-muted-foreground">{quando(a.at)}</span></p><p className="text-muted-foreground">{a.text}</p></li>)}</ul>}
      <Confirmar aberto={conferir} fechar={() => setConferir(false)} titulo="Enviar este aviso?" acao="Enviar para todos" fazer={async () => { await ev.post('/org/avisos', { titulo: f.titulo.trim(), texto: f.texto.trim(), atividade: f.atividade || null }); setF(vazio); setAberto(false); await novo(); toast.success('Aviso enviado'); }}>
        <blockquote className="mb-3 rounded-xl bg-secondary px-4 py-3 text-foreground"><b>{f.titulo}</b><p>{f.texto}</p></blockquote>Chega no app de {conta(e.numeros.inscritos, 'pessoa', 'pessoas')} e não dá para desfazer.</Confirmar>
      </DialogContent>
    </Dialog>
  );
}

export function Dia() {
  const { evento: e, ev } = useEvento();
  const { dados, erro, recarregar } = useDados(async () => { const [p, avisos] = await Promise.all([ev.get<{ sessions: Atividade[] }>('/programacao'), ev.get<Aviso[]>('/avisos')]); return { as: [...p.sessions].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), avisos }; }, [ev]);
  const [, passa] = useState(0);
  useEffect(() => { const t = setInterval(() => passa((x) => x + 1), 60_000); return () => clearInterval(t); }, []);
  if (erro) return <Falhou erro={erro} denovo={recarregar} />;
  if (!dados) return <Abrindo />;
  const { as, avisos } = dados;
  const h = hoje();
  const t = new Date().toTimeString().slice(0, 5);
  const agora = as.filter((a) => a.date === h && a.time <= t && t < a.end);
  const depois = as.filter((a) => a.date > h || (a.date === h && a.time > t)).slice(0, 5);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <Receber />
      <div className="flex gap-3">
        <a target="_blank" rel="noopener" href={telao(e)} className={ACAO}><QrCode aria-hidden />QR de chegada</a>
        {e.papel !== 'monitor' && <><Avisar as={as} avisos={avisos} novo={recarregar} />
          <Popover><PopoverTrigger asChild><Acao Ic={Printer}>Listas em papel</Acao></PopoverTrigger>
            <PopoverContent align="end" className="grid w-64 gap-1 p-2">{[...new Set(as.map((a) => a.date))].map((d) => <Button key={d} asChild variant="ghost" className="h-11 justify-start"><a target="_blank" rel="noopener" href={ev.url(`/org/listas-papel?dia=${diaDe(d)}`)}><Printer />Imprimir {semana(d)} {diaDe(d)}</a></Button>)}<Button asChild variant="ghost" className="h-11 justify-start border-t"><a target="_blank" rel="noopener" href={ferramenta(e, 'contingencia')}><ClipboardCheck />Lançar lista preenchida</a></Button></PopoverContent></Popover></>}
      </div>
      {agora.length + depois.length > 0 && <section aria-label="Agora e a seguir" className="mt-2"><Sessoes as={[...agora, ...depois]} t={t} /></section>}
    </div>
  );
}
