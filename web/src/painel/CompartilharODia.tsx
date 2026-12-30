/* Dar acesso ao Dia, como no Google Drive: pessoas específicas ou qualquer um com o link. */
import { Check, Globe, Link2, Lock, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { mensagem, useDados } from '@/lib/api';
import { iniciaisDe } from '@/lib/arteCracha';
import { urlDaLogo } from '@/lib/marca';
import { cn } from '@/lib/utils';
import { useEvento } from './App';
import { copiar, Escolha } from './pecas';

type Membro = { id: string; nome: string | null; foto?: string | null; papel?: string; fixo?: boolean };
type Link = { id: number | string; doDia?: boolean };

function Dentro() {
  const { ev, evento: e } = useEvento();
  const equipe = useDados(() => ev.get<{ membros: Membro[] }>('/org/equipe'), [ev]);
  const links = useDados(() => ev.get<Link[]>('/org/convites'), [ev]);
  const [quem, setQuem] = useState('');
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const [ok, setOk] = useState(false);
  const link = links.dados?.find((c) => c.doDia);
  const fazer = async (f: () => Promise<unknown>) => { setIndo(true); setErro(''); try { await f(); } catch (x) { setErro(mensagem(x)); } finally { setIndo(false); } };
  const abrir = () => fazer(async () => { await ev.post('/org/convites/dia'); await links.recarregar(); });
  const fechar = () => fazer(async () => { if (link) await ev.del(`/org/convites/${link.id}`); await links.recarregar(); });
  const copia = () => fazer(async () => { const { url } = await ev.post<{ url: string }>('/org/convites/dia'); copiar(url, 'Link copiado'); setOk(true); setTimeout(() => setOk(false), 1600); });
  const Ic = link ? Globe : Lock;
  return <>
    <form className="flex h-14 items-center gap-2 rounded-full bg-secondary pr-1.5 pl-2" onSubmit={(x) => { x.preventDefault(); fazer(async () => { equipe.setDados(await ev.post('/org/equipe', { identificador: quem.trim(), papel: 'monitor' })); setQuem(''); toast.success('Acesso liberado'); }); }}>
      <Input aria-label="Matrícula ou e-mail" placeholder="Matrícula ou e-mail" value={quem} onChange={(x) => setQuem(x.target.value)} maxLength={254} autoCapitalize="none" spellCheck={false} className="h-11 flex-1 border-0 bg-transparent text-base shadow-none md:text-base" /><Button disabled={indo || quem.trim().length < 3} className="h-11 rounded-full px-5 text-base">Adicionar</Button></form>
    <p role="alert" className="font-medium text-destructive empty:hidden">{erro || equipe.erro?.message || links.erro?.message}</p>
    <ul aria-label="Quem tem acesso" className="-mx-2 max-h-64 overflow-y-auto">{equipe.dados?.membros.map((m) => <li key={m.id} className="flex min-h-15 items-center gap-3 px-2">
      <span aria-hidden className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-secondary font-semibold">{m.foto ? <img src={urlDaLogo(m.foto, e.slug)} alt="" className="size-full object-cover" /> : iniciaisDe(m.nome || m.id)}</span>
      <span className="min-w-0 flex-1"><b className="block truncate font-semibold">{m.nome || m.id}</b>{!m.nome && <span className="block text-[15px] text-muted-foreground">Ainda não entrou</span>}</span>
      {m.papel === 'monitor' && !m.fixo ? <Button type="button" variant="ghost" size="icon" aria-label={`Tirar ${m.nome || m.id}`} disabled={indo} onClick={() => fazer(async () => equipe.setDados(await ev.del(`/org/equipe/${encodeURIComponent(m.id)}`)))}><Trash2 /></Button> : <span className="text-[15px] text-muted-foreground">{m.papel === 'dono' ? 'Dono' : 'Gerencia tudo'}</span>}</li>)}</ul>
    <div className={cn('grid gap-4 rounded-3xl p-4 transition-colors', link ? 'bg-[color-mix(in_srgb,var(--ev)_13%,white)]' : 'bg-secondary/70')}>
      <div className="flex items-center gap-3"><span aria-hidden className={cn('grid size-11 shrink-0 place-items-center rounded-full transition-colors', link ? 'bg-ev text-ev-tinta' : 'bg-white')}><Ic className="size-5" /></span>
        <Escolha rotulo="Quem pode abrir" valor={link ? 'link' : 'pessoas'} mudar={(v) => { if (!indo && links.dados && (v === 'link') !== !!link) (v === 'link' ? abrir : fechar)(); }} opcoes={[['pessoas', 'Só essas pessoas'], ['link', 'Qualquer pessoa com o link']]} className="min-w-0 flex-1 border-0 bg-white font-medium shadow-none" /></div>
      {link && <Button type="button" disabled={indo} onClick={copia} className="h-12 rounded-full bg-ev text-base font-semibold text-ev-tinta hover:bg-ev/90">{ok ? <Check /> : <Link2 />}Copiar link</Button>}
    </div>
  </>;
}

export function CompartilharODia({ children }: { children: ReactNode }) {
  return <Dialog><DialogTrigger asChild>{children}</DialogTrigger>
    <DialogContent className="max-h-[94dvh] gap-4 overflow-y-auto rounded-[2rem] p-6 sm:max-w-lg"><DialogHeader><DialogTitle className="text-2xl">Compartilhar o Dia</DialogTitle><DialogDescription className="sr-only">Escolha quem pode receber as pessoas e mostrar o QR</DialogDescription></DialogHeader><Dentro /></DialogContent></Dialog>;
}
