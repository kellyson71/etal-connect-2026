/* Compartilhar: o link do evento para divulgar e o convite para cuidar dele junto. */
import { Check, Copy, Download, ExternalLink, Globe, PencilLine, QrCode, Share2, Trash2, UsersRound } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { toast } from 'sonner';
import { FundoVivo } from '@/components/FundoVivo';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { api, corVars, enderecoCurto, mensagem, useDados, type Plataforma } from '@/lib/api';
import { Marca, urlDaLogo } from '@/lib/marca';
import { PAINEL, irPara } from '@/lib/rota';
import { cn } from '@/lib/utils';
import { useCorDaPagina, useEvento } from './App';
import { Abrindo, Escolha, copiar } from './pecas';

type Papel = 'organizacao' | 'monitor';
type ConviteAtivo = { id: number | string; papel: Papel; url?: string; expiraEm: string };
const PAPEIS: [Papel, string][] = [['organizacao', 'Pode editar'], ['monitor', 'Só no dia']];

function LinhaDoLink({ url, children }: { url: string; children?: ReactNode }) {
  const [ok, setOk] = useState(false);
  return <div className="flex h-14 items-center gap-2 rounded-full bg-secondary pr-1.5 pl-5"><span className="min-w-0 flex-1 truncate font-medium">{enderecoCurto(url)}</span>{children}
    <Button type="button" className="h-11 rounded-full px-5 text-base" onClick={() => { copiar(url, 'Link copiado'); setOk(true); setTimeout(() => setOk(false), 1600); }}>{ok ? <Check /> : <Copy />}Copiar</Button></div>;
}

function Divulgar() {
  const { evento: e } = useEvento();
  const [qr, setQr] = useState('');
  useEffect(() => { QRCode.toDataURL(e.url, { width: 720, margin: 2, color: { dark: '#141b2b' } }).then(setQr); }, [e.url]);
  return <div className="grid gap-4">
    <div className="grid place-items-center rounded-3xl bg-[color-mix(in_srgb,var(--ev)_13%,white)] p-6">{qr && <img src={qr} alt="QR do evento" className="size-48 rounded-2xl" />}</div>
    <LinhaDoLink url={e.url} />
    <div className="grid grid-cols-3 gap-2">
      <Button asChild variant="secondary" className="h-12 rounded-full"><a href={`https://wa.me/?text=${encodeURIComponent(`${e.nome}\n${e.url}`)}`} target="_blank" rel="noopener"><Share2 />WhatsApp</a></Button>
      <Button asChild variant="secondary" className="h-12 rounded-full"><a href={qr || undefined} download={`qr-${e.slug}.png`}><Download />QR</a></Button>
      <Button asChild variant="secondary" className="h-12 rounded-full"><a href={e.url} target="_blank" rel="noopener"><ExternalLink />Abrir</a></Button></div>
  </div>;
}

function EditarJunto() {
  const { ev } = useEvento();
  const { dados: ativos, recarregar } = useDados(() => ev.get<ConviteAtivo[]>('/org/convites'), [ev]);
  const [papel, setPapel] = useState<Papel>('organizacao');
  const [novo, setNovo] = useState<ConviteAtivo | null>(null);
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const criar = async () => { setErro(''); setIndo(true); try { const c = await ev.post<ConviteAtivo>('/org/convites', { papel }); setNovo(c); copiar(c.url!, 'Link copiado'); await recarregar(); } catch (x) { setErro(mensagem(x)); } finally { setIndo(false); } };
  const tirar = async (id: ConviteAtivo['id']) => { setErro(''); try { await ev.del(`/org/convites/${id}`); if (novo?.id === id) setNovo(null); await recarregar(); } catch (x) { setErro(mensagem(x)); } };
  return <div className="grid gap-4">
    {novo ? <><LinhaDoLink url={novo.url!} /><p className="px-1 text-muted-foreground">{novo.papel === 'monitor' ? 'Quem abrir cuida da chegada das pessoas.' : 'Quem abrir edita o evento com você.'} Vale por 7 dias.</p></>
      : <div className="flex h-14 items-center gap-2 rounded-full bg-secondary pr-1.5 pl-2"><Escolha rotulo="O que a pessoa pode fazer" valor={papel} mudar={(v) => setPapel(v as Papel)} opcoes={PAPEIS} className="flex-1 border-0 bg-transparent font-medium shadow-none" /><Button type="button" disabled={indo} onClick={criar} className="h-11 rounded-full px-5 text-base"><UsersRound />Criar link</Button></div>}
    <p role="alert" className="font-medium text-destructive empty:hidden">{erro}</p>
    {!!ativos?.length && <ul aria-label="Links ativos">{ativos.map((c) => <li key={c.id} className="flex min-h-13 items-center gap-3 border-t"><PencilLine aria-hidden className="size-4.5 text-muted-foreground" /><span className="flex-1 font-medium">{PAPEIS.find(([k]) => k === c.papel)![1]}</span><span className="text-[15px] text-muted-foreground">até {new Date(c.expiraEm).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })}</span><Button type="button" variant="ghost" size="icon" aria-label="Desativar este link" onClick={() => tirar(c.id)}><Trash2 /></Button></li>)}</ul>}
    <a href={`${PAINEL}/${useEvento().evento.slug}/ajustes?ir=equipe`} className="w-fit rounded font-medium underline underline-offset-4 outline-ring focus-visible:outline-3">Ver a equipe</a>
  </div>;
}

export function Compartilhar() {
  const [aba, setAba] = useState('divulgar');
  const [aberto, setAberto] = useState(false);
  return (
    <Dialog open={aberto} onOpenChange={setAberto}><DialogTrigger asChild><Button className="h-11 rounded-full px-5 max-sm:size-11 max-sm:p-0"><Share2 /><span className="max-sm:sr-only">Compartilhar</span></Button></DialogTrigger>
      <DialogContent className="max-h-[94dvh] overflow-y-auto rounded-[2rem] p-6 sm:max-w-lg" onClick={(x) => { if ((x.target as Element).closest(`a[href^="${PAINEL}/"]`)) setAberto(false); }}>
        <DialogHeader><DialogTitle className="text-2xl">Compartilhar</DialogTitle><DialogDescription className="sr-only">Divulgue o evento ou chame alguém para editar com você</DialogDescription></DialogHeader>
        <ToggleGroup type="single" value={aba} onValueChange={(v) => v && setAba(v)} aria-label="Compartilhar o quê" className="grid w-full grid-cols-2 rounded-full bg-secondary p-1">{([['divulgar', 'Divulgar', Globe], ['editar', 'Editar junto', UsersRound]] as const).map(([k, t, Ic]) => <ToggleGroupItem key={k} value={k} className="h-11 gap-2 rounded-full! text-base data-[state=on]:bg-white data-[state=on]:font-semibold data-[state=on]:shadow-sm"><Ic aria-hidden />{t}</ToggleGroupItem>)}</ToggleGroup>
        {aba === 'divulgar' ? <Divulgar /> : <EditarJunto />}
      </DialogContent></Dialog>
  );
}

/* Quem abre o link do convite cai aqui, já com a própria conta. */
type DadosConvite = { evento: { nome: string; cor: string; slug: string; logo: string | null }; papel: Papel; quem: string };
export function Convite({ token, p, Casca }: { token: string; p: Plataforma; Casca: ComponentType<{ p: Plataforma; children: ReactNode }> }) {
  const { dados: c, erro } = useDados(() => api.get<DadosConvite>(`/convites/${encodeURIComponent(token)}`), [token]);
  const [falha, setFalha] = useState('');
  const [indo, setIndo] = useState(false);
  useCorDaPagina(c?.evento.cor);
  if (erro) return <Casca p={p}><div className="placa mx-auto mt-16 max-w-xl p-8"><h1 className="mb-3 text-2xl">{erro.status === 404 ? 'Este convite não vale mais' : 'Não deu para abrir o convite'}</h1><p className="mb-6">{erro.status === 404 ? 'Peça um link novo para quem te chamou.' : erro.message}</p><Button asChild><a href={PAINEL}>Meus eventos</a></Button></div></Casca>;
  if (!c) return <Casca p={p}><Abrindo /></Casca>;
  const aceitar = async () => { setIndo(true); setFalha(''); try { await api.post(`/convites/${encodeURIComponent(token)}/aceitar`); toast.success('Agora você cuida deste evento também'); irPara(`${PAINEL}/${c.evento.slug}/${c.papel === 'monitor' ? 'dia' : 'resumo'}`); } catch (x) { setFalha(mensagem(x)); setIndo(false); } };
  return <Casca p={p}><main style={corVars(c.evento.cor)} className="foco mx-auto mt-10 grid max-w-2xl justify-items-center gap-6 px-6 py-14 text-center"><div aria-hidden className="absolute inset-0 -z-10"><FundoVivo cor={c.evento.cor} /></div>
    <Marca nome={c.evento.nome} cor={c.evento.cor} logo={urlDaLogo(c.evento.logo, c.evento.slug)} className="size-28" />
    <h1 className="text-[clamp(2rem,5vw,3.2rem)] leading-tight tracking-[-0.03em]">{c.evento.nome}</h1><p className="text-lg">{c.quem} chamou você para {c.papel === 'monitor' ? 'ajudar no dia' : 'editar junto'}</p>
    <Button size="lg" disabled={indo} onClick={aceitar} className="botao-foco">Aceitar</Button><p role="alert" className="font-medium empty:hidden">{falha}</p></main></Casca>;
}
