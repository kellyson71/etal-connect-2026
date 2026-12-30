/* Dia do evento: o que se usa em pé, com pressa. Receber gente, mostrar o QR, avisar, e papel se a internet cair. */
import { Check, Megaphone, Printer, QrCode, Send, UserPlus, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type ComponentProps, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Command, CommandItem, CommandList } from '@/components/ui/command';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ListasPapel } from './ListasPapel';
import { Textarea } from '@/components/ui/textarea';
import { programacao, mensagem, useDados, type Atividade, type Evento, type Inscrito } from '@/lib/api';
import { conta, dataLonga, hoje, quando } from '@/lib/datas';
import { cn } from '@/lib/utils';
import { PAINEL } from '@/lib/rota';
import { useEvento } from './App';
import { CompartilharODia } from './CompartilharODia';
import { FotoDaAtividade } from './FotoDaAtividade';
import { Abrindo, Busca, Confirmar, Escolha, Falhou, entrada } from './pecas';

type Aviso = { id: number; title: string; text: string; at: string };

/* Digitou, tocou no nome, chegou. Setas e Enter também servem (cmdk). */
function Receber() {
  const { ev, evento, recarregar } = useEvento();
  const [q, setQ] = useState('');
  const [r, setR] = useState<Inscrito[] | null>(null);
  const [erro, setErro] = useState('');
  const [n, setN] = useState(0);
  const { credenciados: c, inscritos } = evento.numeros;
  const total = Math.max(c, inscritos);
  useEffect(() => {
    if (q.trim().length < 2) { setR(null); return; }
    let vale = true;
    const t = setTimeout(async () => { try { const x = await ev.get<{ itens: Inscrito[] }>(`/org/inscritos?todos=1&q=${encodeURIComponent(q.trim())}`); if (vale) { setR(x.itens); setErro(''); } } catch (y) { if (vale) setErro(mensagem(y)); } }, 200);
    return () => { vale = false; clearTimeout(t); };
  }, [q, n, ev]);
  const mudou = () => { setN((x) => x + 1); recarregar(); };
  const desfazer = async (p: Inscrito) => { try { await ev.del(`/org/credenciar/${p.pessoa.id}`); toast(`Chegada de ${p.pessoa.nome} desfeita`); mudou(); } catch (y) { toast.error(mensagem(y)); } };
  const chegou = async (p: Inscrito) => {
    if (p.credenciadoEm) return;
    try { await ev.post(`/org/credenciar/${p.pessoa.id}`); toast.success(`${p.pessoa.nome} chegou`, { action: { label: 'Desfazer', onClick: () => desfazer(p) } }); mudou(); } catch (y) { toast.error(mensagem(y)); }
  };
  return (
    <Command shouldFilter={false} loop label="Receber pessoas" className="placa h-auto rounded-3xl">
      <div className="relative">
        <Busca valor={q} mudar={setQ} rotulo="Buscar quem está chegando" dica="Quem chegou?">{!q && total > 0 && <span className="shrink-0 text-[15px] text-muted-foreground tabular-nums"><b className="font-semibold text-foreground">{c}</b> de {total}</span>}</Busca>
        {(c > 0 || r) && <span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 bg-secondary"><span className="block h-full bg-(--ev-forte) transition-[width] duration-500" style={{ width: `${(c / Math.max(1, total)) * 100}%` }} /></span>}
      </div>
      {erro && <p role="alert" className="px-5 py-4 font-medium text-destructive">{erro}</p>}
      {r && <CommandList className="max-h-none p-2">
        {r.slice(0, 7).map((p) => (
          <CommandItem key={p.pessoa.id} value={String(p.pessoa.id)} onSelect={() => chegou(p)} className="group min-h-15 cursor-pointer gap-4 rounded-2xl px-3.5 text-base data-[selected=true]:bg-[#f1f3f7]">
            <span className="min-w-0 flex-1"><b className="block truncate text-[17px] font-semibold">{p.pessoa.nome}</b><span className="block truncate text-[15px] text-muted-foreground">{[p.pessoa.matricula || p.pessoa.email, p.situacao === 'espera' ? 'na lista de espera' : p.situacao === 'cancelada' ? 'inscrição cancelada' : ''].filter(Boolean).join(', ')}</span></span>
            {p.credenciadoEm ? <span className="flex items-center gap-2 font-medium text-[#17653f] tabular-nums">{quando(p.credenciadoEm).slice(-5)}<span className="grid size-8 place-items-center rounded-full bg-[#17653f]"><Check className="size-4.5 text-white" /></span></span>
              : <span className="flex items-center gap-2.5 font-medium"><span className="opacity-0 group-data-[selected=true]:opacity-100 max-sm:hidden">Chegou</span><span className="grid size-8 place-items-center rounded-full border-2 border-input group-data-[selected=true]:border-(--ev-forte) group-data-[selected=true]:bg-(--ev-forte)"><Check className="size-4.5 text-transparent group-data-[selected=true]:text-white" /></span></span>}
          </CommandItem>))}
        {!r.length && <p className="px-3.5 py-5 text-muted-foreground">Ninguém com “{q.trim()}”.</p>}
      </CommandList>}
    </Command>
  );
}

const telaDoQr = (e: Evento, a?: Atividade) => `${PAINEL}/${e.slug}/qr${a ? `?atividade=${encodeURIComponent(a.id)}` : ''}`;
/* A linha toda abre o QR da atividade. O rosto de quem apresenta diz qual é antes de ler o título. */
const Sessoes = ({ t, as, viva }: { t: string; as: Atividade[]; viva?: boolean }) => {
  const { evento: e } = useEvento();
  return <section aria-label={t}><h2 className="mb-2 px-1 text-lg first-letter:uppercase">{t}</h2><ul className={cn('grid gap-2', viva && 'lg:grid-cols-2')}>{as.map((a) => (
    <li key={a.id}><a href={telaDoQr(e, a)} className={cn('group flex items-center gap-4 rounded-3xl p-3 pr-4 outline-ring transition-colors focus-visible:outline-3', viva ? 'bg-ev text-ev-tinta hover:bg-ev/90' : 'bg-white/60 hover:bg-white')}>
      <FotoDaAtividade a={a} slug={e.slug} className={cn('size-15 text-lg', viva && 'size-18')} />
      <span className="min-w-0 flex-1"><b className={cn('line-clamp-2 leading-snug font-semibold', viva ? 'text-xl' : 'text-[17px]')}>{a.title}</b><span className={cn('block truncate text-[15px] tabular-nums', !viva && 'text-muted-foreground')}>{[viva ? `até ${a.end}` : a.time, a.room].filter(Boolean).join(' · ')}</span></span>
      <span aria-hidden className={cn('grid size-11 shrink-0 place-items-center rounded-full transition-colors', viva ? 'bg-white text-[#141b2b]' : 'bg-white group-hover:bg-ev group-hover:text-ev-tinta')}><QrCode className="size-5" /></span><span className="sr-only">Abrir o QR</span></a></li>))}</ul></section>;
};

/* As três coisas que se faz de vez em quando no dia: um toque para abrir, nada ocupando a tela antes disso. */
const ACAO = 'text-center flex h-16 flex-1 items-center justify-center gap-3 rounded-2xl bg-white/60 px-4 font-medium outline-ring transition-colors hover:bg-white focus-visible:outline-3 max-sm:h-20 max-sm:flex-col max-sm:min-w-0 max-sm:gap-1.5 max-sm:px-1 max-sm:text-sm [&>svg]:size-6 [&>svg]:text-(--ev-forte)';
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
  const { dados, erro, recarregar } = useDados(async () => { const [p, avisos] = await Promise.all([programacao(ev), ev.get<Aviso[]>('/avisos')]); return { as: [...p].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), avisos }; }, [ev]);
  const [, passa] = useState(0);
  useEffect(() => { const t = setInterval(() => passa((x) => x + 1), 60_000); return () => clearInterval(t); }, []);
  if (erro) return <Falhou erro={erro} denovo={recarregar} />;
  if (!dados) return <Abrindo />;
  const { as, avisos } = dados;
  const h = hoje();
  const t = new Date().toTimeString().slice(0, 5);
  const agora = as.filter((a) => a.date === h && a.time <= t && t < a.end);
  const depois = as.filter((a) => a.date > h || (a.date === h && a.time > t)).slice(0, 8);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <Receber />
      <div className="flex gap-3 max-sm:grid max-sm:grid-cols-2">
        <a href={telaDoQr(e)} className={ACAO}><QrCode aria-hidden />QR de chegada</a>
        {e.papel !== 'monitor' && <><Avisar as={as} avisos={avisos} novo={recarregar} />
          <ListasPapel as={as}><Acao Ic={Printer}>Listas em papel</Acao></ListasPapel>
          <CompartilharODia><Acao Ic={UserPlus}>Compartilhar</Acao></CompartilharODia></>}
      </div>
      {agora.length > 0 && <Sessoes t="Agora" as={agora} viva />}
      {[...new Set(depois.map((a) => a.date))].map((d) => <Sessoes key={d} t={d === h ? 'A seguir' : dataLonga(d)} as={depois.filter((a) => a.date === d)} />)}
    </div>
  );
}
