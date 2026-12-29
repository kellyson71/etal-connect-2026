/* Dia do evento: o que se usa em pé, com pressa. Receber gente, mostrar o QR, avisar, e papel se a internet cair. */
import { Check, Printer, QrCode, Search } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { EXEMPLO, ferramenta, mensagem, useDados, type Atividade, type Inscrito } from '@/lib/api';
import { conta, diaDe, dias, hoje, mesCurto, quando, semana } from '@/lib/datas';
import { useEvento } from './App';
import { Abrindo, Campo, Confirmar, Escolha, Falhou, entrada } from './pecas';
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
    <section className="placa p-5 sm:p-7">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-2xl">Quem está chegando?</h2><p className="text-muted-foreground tabular-nums">{evento.numeros.credenciados} de {evento.numeros.inscritos} já chegaram</p></div>
      <label className="relative block"><Search aria-hidden className="absolute top-4.5 left-4.5 size-6 text-muted-foreground" /><Input ref={campo} type="search" autoComplete="off" value={q} onChange={(x) => setQ(x.target.value)} placeholder="Nome, matrícula ou e-mail" aria-label="Buscar quem está chegando" className="h-15 rounded-2xl bg-white pl-13 text-xl md:text-xl" /></label>
      {erro && <p role="alert" className="mt-3 font-medium text-destructive">{erro}</p>}
      <ul aria-live="polite" className="mt-2">{r?.slice(0, 8).map((p) => (
        <li key={p.pessoa.id} className="flex min-h-17 items-center gap-3 border-b py-2.5 last:border-0"><span className="max-sm:hidden"><Iniciais nome={p.pessoa.nome} /></span><span className="mr-auto min-w-0"><b className="block font-semibold">{p.pessoa.nome}</b><span className="block truncate text-[15px] text-muted-foreground">{[p.pessoa.matricula || p.pessoa.email, p.situacao === 'espera' ? 'na lista de espera' : p.situacao === 'cancelada' ? 'inscrição cancelada' : ''].filter(Boolean).join(', ')}</span></span>
          {p.credenciadoEm ? <span className="flex items-center gap-1.5 font-medium text-[#17653f]"><Check className="size-5" />{quando(p.credenciadoEm).slice(-5)}</span> : <Button className="h-11 px-5" onClick={() => chegou(p)}>Chegou</Button>}</li>))}
        {r && !r.length && <li className="py-4">Ninguém com “{q.trim()}”. Peça para a pessoa entrar no app; ela aparece aqui na hora.</li>}</ul>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2"><Qr /><p className="min-w-52 flex-1 text-[15px] text-muted-foreground">Na recepção, a própria pessoa lê o QR com o app.</p></div>
    </section>
  );
}

function Qr({ a }: { a?: Atividade }) {
  const { evento: e } = useEvento();
  return <Button asChild variant="outline" className="h-11"><a target="_blank" rel="noopener" href={`${EXEMPLO ? '' : e.urlCaminho}telao.html${a ? `?atividade=${encodeURIComponent(a.id)}` : ''}`} aria-label={a ? `Abrir QR de ${a.title}` : undefined}><QrCode />{a ? 'QR' : 'Abrir QR de chegada'}</a></Button>;
}
const Sessoes = ({ as }: { as: Atividade[] }) => <ol>{as.map((a) => <li key={a.id} className="grid grid-cols-[62px_minmax(0,1fr)_auto] items-center gap-4 border-t py-3 first:border-0"><span className="text-[15px] text-muted-foreground tabular-nums"><b className="block font-titulo text-lg text-foreground">{a.time}</b>{a.date === hoje() ? a.end : `${diaDe(a.date)} ${mesCurto(a.date)}`}</span><span><b className="block leading-snug font-semibold">{a.title}</b><span className="text-[15px] text-muted-foreground">{a.room || 'Sem local'}</span></span><Qr a={a} /></li>)}</ol>;

function Avisar({ as, avisos, novo }: { as: Atividade[]; avisos: Aviso[]; novo: () => Promise<void> }) {
  const { evento: e, ev } = useEvento();
  const vazio = { titulo: '', texto: '', atividade: '' };
  const [f, setF] = useState(vazio);
  const [erro, setErro] = useState('');
  const [conferir, setConferir] = useState(false);
  const enviar = (x: FormEvent) => { x.preventDefault(); if (f.titulo.trim().length < 2 || f.texto.trim().length < 2) return setErro('Escreva o título e a mensagem.'); setErro(''); setConferir(true); };
  return (
    <section className="placa p-6"><h2 className="mb-4 text-xl">Avisar todo mundo</h2>
      <form onSubmit={enviar} className="grid gap-4"><Campo rotulo="Título"><Input value={f.titulo} maxLength={140} onChange={(x) => setF({ ...f, titulo: x.target.value })} className={entrada} /></Campo><Campo rotulo="Mensagem"><Textarea rows={3} maxLength={1000} value={f.texto} onChange={(x) => setF({ ...f, texto: x.target.value })} className="bg-white text-base md:text-base" /></Campo><div><span className="mb-1.5 block text-[15px] font-semibold">Sobre</span><Escolha rotulo="Sobre" valor={f.atividade} mudar={(atividade) => setF({ ...f, atividade })} opcoes={[['', 'O evento todo'], ...as.map((a) => [a.id, a.title] as [string, string])]} /></div>
        <p role="alert" className="font-medium text-destructive empty:hidden">{erro}</p><Button className="h-11">Enviar aviso</Button></form>
      {avisos.length > 0 && <ul className="mt-5">{avisos.slice(0, 4).map((a) => <li key={a.id} className="border-t py-3"><b className="font-semibold">{a.title}</b><p>{a.text}</p><p className="mt-0.5 text-sm text-muted-foreground">{quando(a.at)}</p></li>)}</ul>}
      <Confirmar aberto={conferir} fechar={() => setConferir(false)} titulo="Enviar este aviso?" acao="Enviar para todos" fazer={async () => { await ev.post('/org/avisos', { titulo: f.titulo.trim(), texto: f.texto.trim(), atividade: f.atividade || null }); setF(vazio); await novo(); toast.success('Aviso enviado'); }}>
        <blockquote className="mb-3 rounded-xl bg-secondary px-4 py-3 text-foreground"><b>{f.titulo}</b><p>{f.texto}</p></blockquote>Chega no app de {conta(e.numeros.inscritos, 'pessoa', 'pessoas')} e não dá para desfazer.</Confirmar>
    </section>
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
  const faltam = dias(h, e.inicio);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
        {faltam > 0 && <p className="rounded-2xl bg-[#fdeccd] px-5 py-3.5 text-[#5a3100]">O evento começa em {conta(faltam, 'dia', 'dias')}. Dá para testar tudo daqui.</p>}
        <Receber />
        {agora.length > 0 && <section className="placa p-6"><h2 className="mb-1 text-xl">Acontecendo agora</h2><Sessoes as={agora} /></section>}
        <section className="placa p-6"><h2 className="mb-1 text-xl">{agora.length ? 'Em seguida' : 'Próximas'}</h2>{depois.length ? <Sessoes as={depois} /> : <p className="py-3 text-muted-foreground">Nada mais na programação.</p>}</section>
      </div>
      {e.papel !== 'monitor' && <aside className="grid gap-5"><Avisar as={as} avisos={avisos} novo={recarregar} />
        <section className="placa p-6"><h2 className="mb-1.5 text-xl">Se a internet cair</h2><p>Imprima na véspera as listas de presença, já com quem escolheu cada atividade.</p><div className="my-4 flex flex-wrap gap-2">{[...new Set(as.map((a) => a.date))].map((d) => <Button key={d} asChild variant="outline"><a target="_blank" rel="noopener" href={ev.url(`/org/listas-papel?dia=${diaDe(d)}`)}><Printer />{semana(d)} {diaDe(d)}</a></Button>)}</div><a className="underline underline-offset-3" target="_blank" rel="noopener" href={ferramenta(e, 'contingencia')}>Lançar uma lista preenchida</a></section></aside>}
    </div>
  );
}
