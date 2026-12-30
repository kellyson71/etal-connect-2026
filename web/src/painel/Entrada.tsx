/* Login do evento: quais contas valem e as credenciais da instituição, quando ela tem as próprias. */
import { Check, ClipboardList, KeyRound, MoreHorizontal, PencilLine, PlugZap, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { api, inscreveAqui, mensagem, useDados, type Api, type Entradas, type FormInscricao } from '@/lib/api';
import { LogoConta, type Conta } from '@/lib/contas';
import { PAINEL } from '@/lib/rota';
import { cn } from '@/lib/utils';
import { useEvento } from './App';
import { Salvar, Titulo, type Config } from './Ajustes';
import { Instituicoes, LogoInstituicao } from './Instituicoes';
import { AppVivo } from './AppVivo';
import { Cadastro, PADRAO } from './Cadastro';
import { conferirPerguntas } from './Perguntas';
import { Celular, TelaInscricao } from './Telas';
import { Abrindo, BotaoCopiar, Campo, Falhou, Lados, entrada } from './pecas';
import { CAMPOS } from '@/lib/formulario';
import { periodo } from '@/lib/datas';
import { urlDaLogo } from '@/lib/marca';

type Integracao = { id: string; nome: string; situacao: string; detalhe: string; quemResolve: string };
type Provedor = 'suap' | 'sigaa' | 'cafe' | 'google' | 'microsoft';
export type Credencial = { provedor: Provedor; configurada: boolean; clientId: string | null; atualizadaEm: string | null; retorno: string };
const metodo = (id: string) => (id === 'suap' ? 'instituicao' : id);
const EXTRAS: Partial<Record<Provedor, [string, string][]>> = { sigaa: [['apiKey', 'Chave da API']], cafe: [['autorizar', 'Endereço de autorização'], ['token', 'Endereço do token'], ['perfil', 'Endereço do perfil']] };

export function Logo({ id }: { id: string }) {
  return <span className="grid h-12 w-16 shrink-0 place-items-center rounded-xl bg-white shadow-[inset_0_0_0_1px_#d5dae3]">{['suap', 'google', 'microsoft', 'email'].includes(id) ? <LogoConta de={id as Conta} /> : <b className="text-sm font-bold">{id === 'cafe' ? 'CAFe' : 'SIGAA'}</b>}</span>;
}

/** `raiz`: onde a chave mora, no evento ou no perfil de quem entrou. */
export function Credenciais({ c, nome, ev, raiz, doPerfil, fechar, mudou }: { c: Credencial; nome: string; ev: Api; raiz: string; doPerfil?: boolean; fechar: () => void; mudou: () => Promise<unknown> }) {
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const fazer = async (f: () => Promise<unknown>, aviso: string) => { setIndo(true); setErro(''); try { await f(); await mudou(); toast.success(aviso); fechar(); } catch (x) { setErro(mensagem(x)); setIndo(false); } };
  const campo = (k: string, t: string, segredo?: boolean) => <Campo key={k} rotulo={t}><Input name={k} required type={segredo ? 'password' : 'text'} autoComplete="off" spellCheck={false} maxLength={2000} className={entrada} /></Campo>;
  return (
    <form className="grid gap-4" onSubmit={(x: FormEvent<HTMLFormElement>) => { x.preventDefault(); const d = Object.fromEntries(new FormData(x.currentTarget)); fazer(() => ev.put(`${raiz}/${c.provedor}`, d), `Chave do ${nome} guardada`); }}>
      {doPerfil && <Button type="button" disabled={indo} className="h-13 rounded-full bg-ev text-base text-ev-tinta hover:bg-ev/90" onClick={() => fazer(() => ev.post(`${raiz}/${c.provedor}/da-conta`), `${nome} ligado`)}><KeyRound />Usar a do meu perfil</Button>}
      <div><span className="mb-1.5 block text-[15px] font-semibold">Cadastre este endereço de retorno</span><div className="flex items-center gap-2 rounded-xl bg-secondary p-1.5 pl-4"><code className="min-w-0 flex-1 truncate text-sm">{c.retorno}</code><BotaoCopiar texto={c.retorno} variant="ghost" size="icon" /></div></div>
      {campo('clientId', 'ID do cliente')}{campo('clientSecret', 'Segredo do cliente', true)}{EXTRAS[c.provedor]?.map(([k, t]) => campo(k, t, k === 'apiKey'))}
      <p className="flex items-center gap-2 text-[15px] text-muted-foreground"><ShieldCheck aria-hidden className="size-5 shrink-0" />Fica cifrado e não aparece de novo.</p>
      <p role="alert" className="font-medium text-destructive empty:hidden">{erro}</p>
      <div className="flex gap-2"><Button disabled={indo} className="h-12 flex-1 rounded-full text-base">{c.configurada ? 'Trocar' : 'Ligar'}</Button>{c.configurada && <Button type="button" variant="ghost" disabled={indo} className="h-12 rounded-full text-destructive hover:text-destructive" onClick={() => fazer(() => ev.del(`${raiz}/${c.provedor}`), 'Credenciais apagadas')}><Trash2 />Apagar</Button>}</div>
    </form>
  );
}

export function Entrada() {
  const { ev, evento: e } = useEvento();
  const { dados, erro, recarregar } = useDados(async () => {
    const [g, i, c, t, m, f] = await Promise.all([ev.get<Config>('/org/configuracoes'), ev.get<Integracao[]>('/org/integracoes'), e.papel === 'dono' ? ev.get<Credencial[]>('/org/credenciais') : [], api.get<Entradas>('/plataforma/entradas'), e.papel === 'dono' ? api.get<Credencial[]>('/plataforma/conta/chaves') : [], ev.get<FormInscricao>('/org/inscricao')]);
    return { g, i, c, t, m, f };
  }, [ev, e.papel]);
  const [mud, setMud] = useState<Record<string, boolean>>({});
  const [inst, setInst] = useState<string | null>(null);
  const [trocar, setTrocar] = useState(false);
  const [chave, setChave] = useState<Integracao | null>(null);
  const [cad, setCad] = useState<Partial<FormInscricao>>({});
  const [abrir, setAbrir] = useState(false);
  const [tela, setTela] = useState('entrar');
  const [teste, setTeste] = useState<Record<string, { ok: boolean; detalhe: string } | 'indo'>>({});
  /* O celular acompanha a rolagem: nas contas, a tela de entrada; de volta ao cadastro, os campos. */
  const contas = useRef<HTMLLIElement>(null);
  const pronto = !!dados;
  useEffect(() => {
    const el = contas.current;
    if (!abrir || !el) return;
    const o = new IntersectionObserver(([x]) => setTela(x.isIntersecting || x.boundingClientRect.top < 0 ? 'entrar' : 'cadastro'), { rootMargin: '0px 0px -42% 0px' });
    o.observe(el);
    return () => o.disconnect();
  }, [abrir, pronto]);
  if (erro) return <Falhou erro={erro} denovo={recarregar} />;
  if (!dados) return <Abrindo />;
  const on: Record<string, boolean> = { formulario: false, ...dados.g.emUso.login?.metodos };
  const noApp = inscreveAqui(dados.f.modo);
  const usa = dados.i.filter((x) => metodo(x.id) in on);
  const padrao = dados.t.instituicoes.find((x) => x.padrao)?.sigla || null;
  const salva = (dados.g.ajustes.login?.instituicao as string) || padrao;
  const atual = inst ?? salva;
  const liga = (k: string) => mud[k] ?? on[k];
  const testar = async (id: string) => { setTeste((t) => ({ ...t, [id]: 'indo' })); try { const r = await ev.post<{ ok: boolean; detalhe: string }>(`/org/integracoes/${id}/testar`); setTeste((t) => ({ ...t, [id]: r })); } catch (x) { setTeste((t) => ({ ...t, [id]: { ok: false, detalhe: mensagem(x) } })); } };
  const usarMinha = async (x: Integracao) => { try { await ev.post(`/org/credenciais/${x.id}/da-conta`); await recarregar(); toast.success(`${x.nome} ligado com a sua chave`); } catch (y) { toast.error(mensagem(y)); } };
  const temLogin = usa.some((x) => liga(metodo(x.id)) && (x.situacao === 'pronta' || x.situacao === 'desligada'));
  const nome = (x: Integracao) => x.nome.replace(/ \((entrada|SMTP)\)$/, '');
  const f = { ...dados.f, ...cad };
  /* Direto no app, o cadastro mora aqui. Por formulário, ele é a própria inscrição e fica naquela tela. */
  const aqui = dados.f.modo === 'agenda';
  const comForm = noApp && (liga('formulario') || !temLogin);
  const campos = CAMPOS.filter(([k]) => (f.campos || PADRAO)[k]);
  const temCad = JSON.stringify(f) !== JSON.stringify(dados.f);
  const vale = (k: string) => usa.some((x) => metodo(x.id) === k && liga(k) && (x.situacao === 'pronta' || x.situacao === 'desligada'));
  const cadastrando = comForm && tela === 'cadastro';
  const cred = chave && dados.c.find((x) => x.provedor === chave.id);
  return <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_323px]"><div className="min-w-0">
    <Titulo t="Como as pessoas entram" />
    <Salvar sujo={(inst !== null && inst !== salva) || Object.entries(mud).some(([k, v]) => v !== on[k]) || temCad} salvar={async () => { if (temCad) await ev.put('/org/inscricao', { ...f, perguntas: conferirPerguntas(f.perguntas) }); const aj = dados.g.ajustes; await ev.put('/org/configuracoes', { ...aj, login: { ...aj.login, ...(inst ? { instituicao: inst } : {}), metodos: { ...aj.login?.metodos, ...mud } } }); await recarregar(); setMud({}); setInst(null); setCad({}); }}>
      <ul className="grid gap-2.5">
        <li className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl p-3 transition-colors max-sm:gap-x-2', comForm ? 'bg-[color-mix(in_srgb,var(--ev)_9%,white)]' : 'bg-secondary/50')}>
          <span className="grid h-12 w-16 shrink-0 place-items-center rounded-xl bg-white shadow-[inset_0_0_0_1px_#d5dae3]"><ClipboardList aria-hidden className="size-6" /></span>
          <span className="min-w-20 flex-1 leading-tight"><b className="block font-semibold">Cadastro</b><span className="line-clamp-2 text-[15px] text-muted-foreground">{comForm ? ['E-mail e senha', ...campos.filter(([k]) => k !== 'email').map(([, t]) => t), ...f.perguntas.map((p) => p.rotulo)].filter(Boolean).join(', ') : noApp ? 'Quem é de fora cria uma conta' : dados.f.modo === 'externa' ? 'A inscrição está em outro site' : 'A entrada está livre'}</span></span>
          {noApp && <Switch checked={liga('formulario') || !temLogin} disabled={!temLogin} onCheckedChange={(v) => setMud({ ...mud, formulario: v })} aria-label="Cadastro" className="mx-2 scale-125 data-[state=checked]:bg-[#17653f] data-[state=unchecked]:bg-[#7c879b] max-sm:mx-1.5" />}
          {aqui ? comForm && <Button type="button" variant={abrir ? 'default' : 'outline'} aria-expanded={abrir} className={cn('h-10 rounded-full', !abrir && 'bg-white')} onClick={() => { setAbrir(!abrir); setTela(abrir ? 'entrar' : 'cadastro'); }}>{abrir ? <Check /> : <PencilLine />}{abrir ? 'Pronto' : 'Personalizar'}</Button>
            : <Button asChild variant="ghost" size="icon" className="size-11 rounded-full hover:bg-white/70"><a href={`${PAINEL}/${e.slug}/inscricao`} aria-label="Abrir a inscrição" title="Abrir a inscrição"><PencilLine /></a></Button>}
          {aqui && comForm && abrir && <div className="mt-1 grid w-full grid-cols-[minmax(0,1fr)] gap-6 rounded-xl bg-white p-4 sm:p-5"><Cadastro f={f} mudar={(d) => setCad((x) => ({ ...x, ...d }))} /></div>}</li>
        {usa.map((x, n) => {
        const k = metodo(x.id), t = teste[x.id], pronta = x.situacao === 'pronta' || x.situacao === 'desligada', c = dados.c.find((y) => y.provedor === x.id);
        return <li key={x.id} ref={n ? undefined : contas} className={cn('rounded-2xl p-3 transition-colors', liga(k) && pronta ? 'bg-[color-mix(in_srgb,var(--ev)_9%,white)]' : 'bg-secondary/50')}>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 max-sm:gap-x-2"><Logo id={x.id} /><b className="min-w-20 flex-1 font-semibold">{nome(x)}</b>
            {!pronta && c && <Button type="button" className="h-10 rounded-full" onClick={() => setChave(x)}><KeyRound />Colocar credenciais</Button>}
            {pronta && <Switch checked={!!liga(k)} onCheckedChange={(v) => { setMud({ ...mud, [k]: v }); setTela('entrar'); }} aria-label={nome(x)} className="mx-2 scale-125 max-sm:mx-1.5 data-[state=checked]:bg-[#17653f] data-[state=unchecked]:bg-[#7c879b]" />}
            {((pronta && liga(k)) || c) && <DropdownMenu><DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon" aria-label={`Mais opções de ${nome(x)}`} className="size-11 rounded-full hover:bg-white/70"><MoreHorizontal /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                {pronta && liga(k) && <DropdownMenuItem disabled={t === 'indo'} onSelect={() => testar(x.id)}><PlugZap />Testar</DropdownMenuItem>}
                {c && dados.m.some((y) => y.provedor === x.id && y.configurada) && <DropdownMenuItem onSelect={() => usarMinha(x)}><UserRound />Usar a do meu perfil</DropdownMenuItem>}
                {c && <DropdownMenuItem onSelect={() => setChave(x)}><KeyRound />{c.configurada ? 'Trocar credenciais' : 'Colocar credenciais'}</DropdownMenuItem>}
              </DropdownMenuContent></DropdownMenu>}</div>
          <p role="status" className={cn('px-1 pt-2 text-[15px] font-medium empty:hidden', t && t !== 'indo' && (t.ok ? 'text-[#17653f]' : 'text-destructive'))}>{t === 'indo' ? 'Testando…' : t ? t.detalhe : ''}</p>
          {x.id === 'suap' && pronta && liga(k) && atual && <div className="mt-2 flex items-center gap-3 rounded-xl bg-white p-2 pl-4"><LogoInstituicao i={{ sigla: atual }} className="h-8 max-w-14" /><b className="flex-1 font-semibold">{atual}</b><Button type="button" variant="ghost" className="h-10 rounded-full" onClick={() => setTrocar(true)}>Trocar</Button></div>}</li>; })}</ul>
    </Salvar></div>
    <aside className="grid justify-items-center gap-2 xl:sticky xl:top-24">
      {comForm && <Lados rotulo="Tela do app" valor={cadastrando ? 'cadastro' : 'entrar'} mudar={setTela} opcoes={[['entrar', 'Entrada'], ['cadastro', 'Cadastro']]} />}
      <div className="grid [&>*]:[grid-area:1/1] [&>*]:transition-[opacity,translate] [&>*]:duration-500 motion-reduce:[&>*]:transition-none"><div inert={cadastrando} className={cn(cadastrando && '-translate-x-6 opacity-0')}><AppVivo escala={0.74} aoTocar={setTela} mensagem={{ tela: 'entrar', metodos: { formulario: comForm, suap: atual, ...Object.fromEntries(['instituicao', 'email', 'google', 'microsoft', 'sigaa', 'cafe'].map((k) => [k, vale(k)])) } }} /></div>
      {comForm && <div inert={!cadastrando} className={cn(!cadastrando && 'translate-x-6 opacity-0')}><Celular chaves={[...campos.map(([k]) => k), ...f.perguntas.map((p) => p.id)]} className="w-[323px]"><TelaInscricao e={{ nome: e.nome, cor: e.cor, logo: urlDaLogo(e.logo, e.slug), quando: periodo(e.inicio, e.fim, false), local: e.local }} campos={campos.map(([k]) => k)} perguntas={f.perguntas} /></Celular></div>}</div>
    </aside>
    <Dialog open={trocar} onOpenChange={setTrocar}><DialogContent className="rounded-[2rem] sm:max-w-xl"><DialogHeader><DialogTitle className="text-2xl">De qual instituto?</DialogTitle><DialogDescription className="text-base">Cada um tem o próprio SUAP.</DialogDescription></DialogHeader>
      <Instituicoes lista={dados.t.instituicoes.filter((i) => i.sistema === 'suap')} valor={atual} mudar={(s) => { if (s) setInst(s); setTrocar(false); }} className="h-[min(26rem,60dvh)] shadow-[inset_0_0_0_1px_#d5dae3]" /></DialogContent></Dialog>
    <Dialog open={!!cred} onOpenChange={(v) => !v && setChave(null)}><DialogContent className="max-h-[94dvh] overflow-y-auto rounded-[2rem] sm:max-w-lg"><DialogHeader><DialogTitle className="flex items-center gap-3 text-2xl">{chave && <Logo id={chave.id} />}Credenciais</DialogTitle><DialogDescription className="sr-only">Dados que a instituição ou o provedor entrega para liberar o login</DialogDescription></DialogHeader>
      {cred && <Credenciais key={cred.provedor} c={cred} nome={nome(chave!)} ev={ev} raiz="/org/credenciais" doPerfil={dados.m.some((x) => x.provedor === cred.provedor && x.configurada)} fechar={() => setChave(null)} mudou={recarregar} />}</DialogContent></Dialog>
  </div>;
}
