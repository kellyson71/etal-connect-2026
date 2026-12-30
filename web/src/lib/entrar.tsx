/* Formas de entrar ligadas no evento, iguais no painel e na inscrição. */
import { ArrowRight, Building2 } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import GlareHover from '@/components/bits/GlareHover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { mensagem, useDados, type Api } from '@/lib/api';
import { Senha, MINIMO } from '@/lib/conta';
import { LogoConta, SuapNome } from '@/lib/contas';
import { cn } from '@/lib/utils';

type Metodos = { pagina?: boolean; instituicao?: boolean; email?: boolean; formulario?: boolean; senha?: boolean; google?: boolean; microsoft?: boolean; sigaa?: boolean; cafe?: boolean; nomes?: Record<string, string> };
const linha = 'h-14 rounded-2xl border-0 bg-secondary/70 px-5 text-lg md:text-lg';
const doSuap = 'h-16 w-full rounded-2xl px-5 text-xl font-semibold tracking-tight shadow-[inset_0_1px_0_rgb(255_255_255/0.22)]';
const Brilho = ({ children }: { children: ReactNode }) => <GlareHover width="100%" borderRadius="1rem" glareOpacity={0.3} glareAngle={-60} variant="sheen" transitionDuration={900} rimGlint={false} intro className="border-0! has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">{children}</GlareHover>;
const Rotulo = ({ t, children }: { t: ReactNode; children: ReactNode }) => <label className="block"><span className="mb-1.5 block text-[15px] font-semibold">{t}</span>{children}</label>;
export function FormasDeEntrar({ ev, volta, entrou, criar, digitou }: { ev: Api; volta: string; entrou: () => void; /** Leva ao cadastro da própria página. */ criar?: () => void; digitou?: (matricula: string) => void }) {
  const { dados: m, erro, recarregar } = useDados(() => ev.get<Metodos>('/auth/metodos'), [ev]);
  const [falha, setFalha] = useState('');
  const [indo, setIndo] = useState(false);
  const [modo, setModo] = useState<'entrar' | 'criar' | 'esqueci'>('entrar');
  const [enviado, setEnviado] = useState('');
  const [email, setEmail] = useState('');
  // Sem a página do SUAP cadastrada, o botão abre a matrícula e a senha aqui mesmo.
  const [comSenha, setComSenha] = useState(false);
  const ir = (c: string) => `${ev.url(c)}?volta=${encodeURIComponent(volta)}`;
  const mandar = (f: (d: Record<string, FormDataEntryValue>) => Promise<unknown>) => async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    setIndo(true); setFalha('');
    try { await f(d); } catch (x) { setFalha(mensagem(x)); } finally { setIndo(false); }
  };
  if (erro) return <p>{erro.message} <button type="button" className="underline" onClick={recarregar}>Tentar de novo</button></p>;
  if (!m) return <p className="abrindo text-muted-foreground" role="status">Vendo as formas de entrar…</p>;
  if (enviado) return <p role="status" className="rounded-2xl bg-[#e2f1e8] p-5 text-lg text-[#0f4a2e]">Se <b>{enviado}</b> tem conta, o link para criar outra senha chega em instantes.</p>;
  const outros = ([['google', 'o Google', '/auth/google'], ['microsoft', 'a Microsoft', '/auth/externo/microsoft'], ['sigaa', `o ${m.nomes?.sigaa || 'SIGAA'}`, '/auth/externo/sigaa'], ['cafe', `a ${m.nomes?.cafe || 'CAFe'}`, '/auth/externo/cafe']] as const).filter(([k]) => m[k]);
  return (
    <div className="grid gap-5">
      {m.pagina ? <Brilho><Button asChild size="lg" className={doSuap}><a href={ir('/auth/suap')}><span>Entrar com <SuapNome /></span></a></Button></Brilho>
        : m.instituicao && !comSenha ? <Brilho><Button type="button" size="lg" className={doSuap} onClick={() => setComSenha(true)}><span>Entrar com <SuapNome /></span></Button></Brilho>
        : m.instituicao && <form onSubmit={mandar(async (d) => { await ev.post('/auth/suap/senha', d); entrou(); })} className="grid gap-3">
          <Rotulo t={<span className="flex items-center justify-between">Matrícula <LogoConta de="suap" className="h-6" /></span>}><Input name="matricula" autoFocus autoComplete="username" inputMode="numeric" required onChange={(x) => digitou?.(x.target.value.trim())} className={linha} /></Rotulo>
          <Rotulo t="Senha do SUAP"><Senha name="senha" autoComplete="current-password" required className={linha} /></Rotulo>
          <p role="alert" className="font-medium text-destructive empty:hidden">{falha}</p>
          <Button disabled={indo} className="group mt-1 h-14 rounded-2xl text-lg font-semibold">{indo ? 'Entrando…' : 'Entrar'}{!indo && <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" />}</Button></form>}
      {(m.pagina || m.instituicao) && (outros.length > 0 || m.senha) && <p aria-hidden className="flex items-center gap-4 text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">ou</p>}
      {outros.length > 0 && <div className="grid grid-cols-2 gap-2.5 [&>:last-child:nth-child(odd)]:col-span-2">{outros.map(([k, t, c]) => <a key={k} href={ir(c)} aria-label={`Entrar com ${t}`} className="flex h-15 min-w-0 items-center justify-center gap-3 rounded-2xl bg-white px-3 font-semibold shadow-xs ring-1 ring-border outline-ring transition-[background-color,translate] hover:-translate-y-0.5 hover:bg-secondary/60 focus-visible:outline-3">{k === 'google' || k === 'microsoft' ? <LogoConta de={k} /> : <Building2 aria-hidden className="size-5 text-muted-foreground" />}<span className="truncate">{t.slice(2)}</span></a>)}</div>}
      {m.senha && <details open={!m.pagina && !m.instituicao && !outros.length} className="rounded-2xl bg-white px-5 shadow-xs ring-1 ring-border transition-colors open:bg-secondary/70 open:shadow-none open:ring-0"><summary className="flex h-15 cursor-pointer items-center justify-center gap-3 font-semibold"><LogoConta de="email" />E-mail e senha</summary>
        <form className="grid gap-3 pt-1 pb-5" onSubmit={mandar(async (d) => {
          if (modo === 'esqueci') { await ev.post('/auth/senha/esqueci', { email }); setEnviado(email); return; }
          await ev.post(modo === 'criar' ? '/auth/visitante' : '/auth/senha', { ...d, email }); entrou();
        })}>
          {modo === 'criar' && <Rotulo t="Seu nome"><Input name="nome" autoComplete="name" required minLength={2} maxLength={200} className={cn(linha, 'bg-white')} /></Rotulo>}
          <Rotulo t="E-mail"><Input type="email" autoComplete="username" required value={email} onChange={(x) => setEmail(x.target.value)} className={cn(linha, 'bg-white')} /></Rotulo>
          {modo !== 'esqueci' && <Rotulo t={modo === 'criar' ? 'Crie uma senha' : 'Senha'}><Senha name="senha" required {...(modo === 'criar' ? { minLength: MINIMO, placeholder: `${MINIMO} caracteres ou mais`, autoComplete: 'new-password' } : { autoComplete: 'current-password' })} className={cn(linha, 'bg-white')} /></Rotulo>}
          <Button disabled={indo} className="h-13 rounded-2xl text-base">{modo === 'criar' ? 'Criar conta' : modo === 'esqueci' ? 'Receber o link' : 'Entrar'}</Button>
          <span className="flex flex-wrap justify-between gap-x-4 [&_button]:min-h-10 [&_button]:rounded-md [&_button]:font-medium [&_button]:underline-offset-4 [&_button]:outline-ring [&_button]:hover:underline [&_button]:focus-visible:outline-3">
            {modo === 'entrar' ? <><button type="button" onClick={() => setModo('esqueci')}>Esqueci a senha</button>{(criar || m.email) && <button type="button" onClick={() => (criar ? criar() : setModo('criar'))}>Criar conta</button>}</> : <button type="button" onClick={() => setModo('entrar')}>Já tenho conta</button>}</span></form></details>}
      {(m.pagina || !m.instituicao) && <p role="alert" className="font-medium text-destructive empty:hidden">{falha}</p>}
    </div>
  );
}
