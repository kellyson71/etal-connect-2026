/* Conta de quem se cadastra no evento: nome, e-mail e uma senha. As mesmas peças na página pública, no login e na prévia. */
import { Eye, EyeOff, KeyRound } from 'lucide-react';
import { useState, type ComponentProps, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { mensagem, type Api } from '@/lib/api';
import { cn } from '@/lib/utils';

export const MINIMO = 8;
export type NovaConta = { nome: string; email: string; senha: string };
/** O primeiro campo com problema, ou nada quando está tudo certo. */
export const erroDaConta = (c: NovaConta): [keyof NovaConta, string] | null =>
  c.nome.trim().length < 2 ? ['nome', 'Escreva seu nome.']
    : !/^\S+@\S+\.\S{2,}$/.test(c.email.trim()) ? ['email', 'Confira o e-mail.']
      : c.senha.length < MINIMO ? ['senha', `A senha precisa de pelo menos ${MINIMO} caracteres.`] : null;

export function Senha({ className, ...p }: ComponentProps<typeof Input>) {
  const [ver, setVer] = useState(false);
  return <span className="relative block"><Input {...p} type={ver ? 'text' : 'password'} maxLength={200} className={cn(className, 'pr-14')} />
    <button type="button" aria-label={ver ? 'Esconder senha' : 'Mostrar senha'} onClick={() => setVer(!ver)} className="absolute inset-y-0 right-1.5 my-auto grid size-11 place-items-center rounded-full text-muted-foreground outline-ring hover:text-foreground focus-visible:outline-3">{ver ? <EyeOff className="size-5" /> : <Eye className="size-5" />}</button></span>;
}

const campo = 'h-12 bg-white text-base md:text-base';
const rotulo = 'mb-1.5 block text-[17px] font-semibold';
export function CriarConta({ valor: v, mudar }: { valor: NovaConta; mudar: (c: NovaConta) => void }) {
  return <div className="@container"><div className="grid grid-cols-[minmax(0,1fr)] gap-4 @md:grid-cols-[repeat(2,minmax(0,1fr))]">
    <label className="block @md:col-span-2"><span className={rotulo}>Seu nome</span><Input id="p-nome" autoComplete="name" maxLength={120} value={v.nome} onChange={(x) => mudar({ ...v, nome: x.target.value })} className={campo} /></label>
    <label className="block"><span className={rotulo}>E-mail</span><Input id="p-email" type="email" autoComplete="username" maxLength={254} value={v.email} onChange={(x) => mudar({ ...v, email: x.target.value })} className={campo} /></label>
    <label className="block"><span className={rotulo}>Crie uma senha</span><Senha id="p-senha" autoComplete="new-password" placeholder={`${MINIMO} caracteres ou mais`} value={v.senha} onChange={(x) => mudar({ ...v, senha: x.target.value })} className={campo} /></label>
  </div></div>;
}

/** Quem abriu o link de "Esqueci a senha". */
export function NovaSenha({ ev, codigo, pronto }: { ev: Api; codigo: string; pronto: () => void }) {
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const salvar = async (x: FormEvent) => {
    x.preventDefault();
    if (senha.length < MINIMO) return setErro(`A senha precisa de pelo menos ${MINIMO} caracteres.`);
    setIndo(true); setErro('');
    try { await ev.post('/auth/senha/nova', { t: codigo, senha }); pronto(); } catch (y) { setErro(mensagem(y)); setIndo(false); }
  };
  return <section className="placa mx-auto max-w-lg p-7 sm:p-10"><h2 className="mb-6 text-2xl sm:text-3xl">Crie outra senha</h2>
    <form noValidate onSubmit={salvar} className="grid gap-4"><label className="block"><span className={rotulo}>Nova senha</span><Senha autoFocus autoComplete="new-password" placeholder={`${MINIMO} caracteres ou mais`} value={senha} onChange={(x) => setSenha(x.target.value)} className={campo} /></label>
      <p role="alert" className="font-medium text-destructive empty:hidden">{erro}</p>
      <Button disabled={indo} className="h-13 rounded-full bg-ev text-base text-ev-tinta hover:bg-ev/90"><KeyRound />{indo ? 'Salvando…' : 'Salvar e entrar'}</Button></form></section>;
}
