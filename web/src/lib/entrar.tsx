/* Formas de entrar ligadas no evento, iguais no painel e na inscrição. */
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { mensagem, useDados, type Api } from '@/lib/api';

type Metodos = { pagina?: boolean; instituicao?: boolean; email?: boolean; google?: boolean; microsoft?: boolean; sigaa?: boolean; cafe?: boolean; nomes?: Record<string, string> };
const linha = 'h-11 bg-white text-base md:text-base';
export function FormasDeEntrar({ ev, volta, entrou, comEmail }: { ev: Api; volta: string; entrou: () => void; comEmail?: boolean }) {
  const { dados: m, erro, recarregar } = useDados(() => ev.get<Metodos>('/auth/metodos'), [ev]);
  const [falha, setFalha] = useState('');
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
  const Rotulo = ({ t, children }: { t: string; children: React.ReactNode }) => <label className="block"><span className="mb-1.5 block text-[15px] font-semibold">{t}</span>{children}</label>;
  return (
    <div className="grid gap-3">
      {m.pagina ? <Button asChild className="h-12 text-base"><a href={ir('/auth/suap')}>Entrar com o SUAP</a></Button>
        : m.instituicao && <form onSubmit={mandar(async (d) => { await ev.post('/auth/suap/senha', d); entrou(); })} className="grid gap-4"><Rotulo t="Matrícula do SUAP"><Input name="matricula" autoComplete="username" required className={linha} /></Rotulo><Rotulo t="Senha"><Input name="senha" type="password" autoComplete="current-password" required className={linha} /></Rotulo><Button disabled={indo} className="h-12 text-base">Entrar com o SUAP</Button></form>}
      {outros.map(([k, t, c]) => <Button key={k} asChild variant="outline" className="h-12 bg-white text-base"><a href={ir(c)}>Entrar com {t}</a></Button>)}
      {comEmail && m.email && <details className="group rounded-xl border border-input bg-white px-4"><summary className="flex h-12 cursor-pointer items-center justify-center font-medium">Não tenho nenhuma dessas contas</summary>
        <form className="grid gap-4 pt-2 pb-4" onSubmit={mandar(async (d) => { const r = await ev.post<{ enviado: boolean }>('/auth/visitante', d); if (r.enviado) setEnviado(String(d.email)); else entrou(); })}><Rotulo t="Seu nome"><Input name="nome" autoComplete="name" required minLength={2} maxLength={200} className={linha} /></Rotulo><Rotulo t="Seu e-mail"><Input name="email" type="email" autoComplete="email" required className={linha} /></Rotulo><Button disabled={indo} className="h-11">Continuar com e-mail</Button></form></details>}
      <p role="alert" className="font-medium text-destructive empty:hidden">{falha}</p>
    </div>
  );
}
