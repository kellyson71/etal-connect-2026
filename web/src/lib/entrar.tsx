/* Formas de entrar ligadas no evento, iguais no painel e na inscrição. */
import { ArrowRight, Building2, Eye, EyeOff } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { mensagem, useDados, type Api } from '@/lib/api';
import { LogoConta } from '@/lib/contas';
import { cn } from '@/lib/utils';

type Metodos = { pagina?: boolean; instituicao?: boolean; email?: boolean; google?: boolean; microsoft?: boolean; sigaa?: boolean; cafe?: boolean; nomes?: Record<string, string> };
const linha = 'h-14 rounded-2xl border-0 bg-secondary/70 px-5 text-lg md:text-lg';
const Rotulo = ({ t, children }: { t: ReactNode; children: ReactNode }) => <label className="block"><span className="mb-1.5 block text-[15px] font-semibold">{t}</span>{children}</label>;
export function FormasDeEntrar({ ev, volta, entrou, comEmail, digitou }: { ev: Api; volta: string; entrou: () => void; comEmail?: boolean; digitou?: (matricula: string) => void }) {
  const { dados: m, erro, recarregar } = useDados(() => ev.get<Metodos>('/auth/metodos'), [ev]);
  const [falha, setFalha] = useState('');
  const [ver, setVer] = useState(false);
  const [indo, setIndo] = useState(false);
  const [enviado, setEnviado] = useState('');
  const ir = (c: string) => `${ev.url(c)}?volta=${encodeURIComponent(volta)}`;
  const mandar = (f: (d: Record<string, FormDataEntryValue>) => Promise<unknown>) => async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    setIndo(true); setFalha('');
    try { await f(d); } catch (x) { setFalha(mensagem(x)); } finally { setIndo(false); }
  };
  if (erro) return <p>{erro.message} <button type="button" className="underline" onClick={recarregar}>Tentar de novo</button></p>;
  if (!m) return <p className="abrindo text-muted-foreground" role="status">Vendo as formas de entrar…</p>;
  if (enviado) return <p role="status" className="rounded-2xl bg-[#e2f1e8] p-5 text-lg text-[#0f4a2e]">Mandamos um link para <b>{enviado}</b>. Abra neste aparelho para continuar de onde parou.</p>;
  const outros = ([['google', 'o Google', '/auth/google'], ['microsoft', 'a Microsoft', '/auth/externo/microsoft'], ['sigaa', `o ${m.nomes?.sigaa || 'SIGAA'}`, '/auth/externo/sigaa'], ['cafe', `a ${m.nomes?.cafe || 'CAFe'}`, '/auth/externo/cafe']] as const).filter(([k]) => m[k]);
  return (
    <div className="grid gap-5">
      {m.pagina ? <Button asChild size="lg" className="h-15 justify-start gap-4 rounded-2xl px-5 text-lg"><a href={ir('/auth/suap')}><span className="rounded-lg bg-white px-2 py-1"><LogoConta de="suap" className="h-6" /></span>Entrar com o SUAP</a></Button>
        : m.instituicao && <form onSubmit={mandar(async (d) => { await ev.post('/auth/suap/senha', d); entrou(); })} className="grid gap-3">
          <Rotulo t={<span className="flex items-center justify-between">Matrícula <LogoConta de="suap" className="h-6" /></span>}><Input name="matricula" autoComplete="username" inputMode="numeric" required onChange={(x) => digitou?.(x.target.value.trim())} className={linha} /></Rotulo>
          <Rotulo t="Senha do SUAP"><span className="relative block"><Input name="senha" type={ver ? 'text' : 'password'} autoComplete="current-password" required className={cn(linha, 'pr-14')} /><button type="button" aria-label={ver ? 'Esconder senha' : 'Mostrar senha'} onClick={() => setVer(!ver)} className="absolute inset-y-0 right-1.5 my-auto grid size-11 place-items-center rounded-full text-muted-foreground outline-ring hover:text-foreground focus-visible:outline-3">{ver ? <EyeOff className="size-5" /> : <Eye className="size-5" />}</button></span></Rotulo>
          <p role="alert" className="font-medium text-destructive empty:hidden">{falha}</p>
          <Button disabled={indo} className="group mt-1 h-14 rounded-2xl text-lg font-semibold">{indo ? 'Entrando…' : 'Entrar'}{!indo && <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" />}</Button></form>}
      {(m.pagina || m.instituicao) && outros.length > 0 && <p aria-hidden className="flex items-center gap-4 text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">ou</p>}
      {outros.length > 0 && <div className="grid auto-cols-fr grid-cols-2 gap-2.5">{outros.map(([k, t, c]) => <a key={k} href={ir(c)} aria-label={`Entrar com ${t}`} className="flex h-15 min-w-0 items-center justify-center gap-3 rounded-2xl bg-secondary/70 px-3 font-semibold outline-ring transition-[background-color,translate] hover:-translate-y-0.5 hover:bg-secondary focus-visible:outline-3">{k === 'google' || k === 'microsoft' ? <LogoConta de={k} /> : <Building2 aria-hidden className="size-5 text-muted-foreground" />}<span className="truncate">{t.slice(2)}</span></a>)}</div>}
      {comEmail && m.email && <details open={!m.pagina && !m.instituicao && !outros.length} className="rounded-2xl bg-secondary/70 px-5"><summary className="flex h-15 cursor-pointer items-center justify-center gap-3 font-semibold"><LogoConta de="email" />E-mail</summary>
        <form className="grid gap-3 pt-1 pb-5" onSubmit={mandar(async (d) => { const r = await ev.post<{ enviado: boolean }>('/auth/visitante', d); if (r.enviado) setEnviado(String(d.email)); else entrou(); })}><Rotulo t="Seu nome"><Input name="nome" autoComplete="name" required minLength={2} maxLength={200} className={cn(linha, 'bg-white')} /></Rotulo><Rotulo t="Seu e-mail"><Input name="email" type="email" autoComplete="email" required className={cn(linha, 'bg-white')} /></Rotulo><Button disabled={indo} className="h-13 rounded-2xl text-base">Continuar</Button></form></details>}
      {(m.pagina || !m.instituicao) && <p role="alert" className="font-medium text-destructive empty:hidden">{falha}</p>}
    </div>
  );
}
