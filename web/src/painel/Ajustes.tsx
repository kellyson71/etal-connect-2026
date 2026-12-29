/* Ajustes: cada coisa num lugar só. Uma parte por vez, com o próprio botão de salvar. */
import { Check, CircleDashed, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState, type ComponentType, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { EXEMPLO, api, enderecoCurto, ferramenta, mensagem, useDados, corVars } from '@/lib/api';
import { contraste, periodo } from '@/lib/datas';
import { Cracha } from '@/lib/cracha';
import { cn } from '@/lib/utils';
import { podeSair, useEvento, useSujo } from './App';
import { Cores } from './Eventos';
import { Abrindo, BotaoCopiar, Campo, Chave, Confirmar, Escolha, Falhou, Periodo, entrada } from './pecas';

type Ajuste = { app?: Record<string, unknown>; login?: { metodos?: Record<string, boolean> } & Record<string, unknown>; modulos?: Record<string, boolean> } & Record<string, unknown>;
type Config = { ajustes: Ajuste; emUso: { login?: { metodos?: Record<string, boolean> }; modulos?: Record<string, boolean> } };

const Titulo = ({ t, children }: { t: string; children?: ReactNode }) => <header className="mb-6"><h2 className="text-2xl">{t}</h2>{children && <p className="mt-1.5 max-w-[60ch] text-muted-foreground">{children}</p>}</header>;
function Salvar({ sujo, salvar, children }: { sujo: boolean; salvar: () => Promise<unknown>; children: ReactNode }) {
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  useSujo(sujo);
  return (
    <form noValidate className="grid gap-5" onSubmit={async (x: FormEvent) => { x.preventDefault(); setErro(''); setIndo(true); try { await salvar(); toast.success('Salvo'); } catch (y) { setErro(mensagem(y)); } finally { setIndo(false); } }}>
      {children}<div className="mt-1 flex items-center gap-4 border-t pt-5"><Button disabled={!sujo || indo} className="h-11 px-6">Salvar</Button><p role="alert" className="font-medium text-destructive">{erro}</p></div>
    </form>
  );
}

function Basico() {
  const { evento: e, recarregar } = useEvento();
  const ler = () => ({ nome: e.nome, sigla: e.sigla, modalidade: e.modalidade as string, inicio: e.inicio, fim: e.fim, horaInicio: e.horaInicio, horaFim: e.horaFim, local: e.local, cidade: e.cidade, linkOnline: e.linkOnline, resumo: e.resumo, descricao: e.descricao });
  const [salvo, setSalvo] = useState(ler);
  const [f, setF] = useState(salvo);
  const [apagar, setApagar] = useState(false);
  const p = (d: Partial<typeof f>) => setF((x) => ({ ...x, ...d }));
  const texto = (k: 'nome' | 'sigla' | 'local' | 'cidade' | 'linkOnline' | 'resumo', max: number, extra: React.ComponentProps<typeof Input> = {}) => <Input value={f[k]} maxLength={max} onChange={(x) => p({ [k]: x.target.value })} className={entrada} {...extra} />;
  return <>
    <Titulo t="Nome, data e local" />
    <Salvar sujo={JSON.stringify(f) !== JSON.stringify(salvo)} salvar={async () => { if (f.nome.trim().length < 3) throw new Error('O nome precisa de pelo menos 3 letras.'); await api.patch(`/eventos/${e.slug}`, f); setSalvo(f); await recarregar(); }}>
      <Campo rotulo="Nome">{texto('nome', 120)}</Campo>
      <div className="grid gap-4 sm:grid-cols-2"><Campo rotulo="Sigla ou nome curto" nota="Aparece no crachá e no ícone do app.">{texto('sigla', 20)}</Campo><div><span className="mb-1.5 block text-[15px] font-semibold">Formato</span><Escolha rotulo="Formato" valor={f.modalidade} mudar={(modalidade) => p({ modalidade })} opcoes={[['presencial', 'Presencial'], ['online', 'On-line'], ['hibrido', 'Presencial e on-line']]} /></div></div>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_130px_130px]"><div><span className="mb-1.5 block text-[15px] font-semibold">Quando</span><Periodo inicio={f.inicio} fim={f.fim} mudar={(inicio, fim) => p({ inicio, fim })} /></div><Campo rotulo="Começa às"><Input type="time" value={f.horaInicio} onChange={(x) => p({ horaInicio: x.target.value })} className={entrada} /></Campo><Campo rotulo="Termina às"><Input type="time" value={f.horaFim} onChange={(x) => p({ horaFim: x.target.value })} className={entrada} /></Campo></div>
      {f.modalidade !== 'online' && <div className="grid gap-4 sm:grid-cols-2"><Campo rotulo="Local">{texto('local', 160)}</Campo><Campo rotulo="Cidade">{texto('cidade', 120)}</Campo></div>}
      {f.modalidade !== 'presencial' && <Campo rotulo="Link da transmissão">{texto('linkOnline', 1000, { type: 'url', placeholder: 'https://' })}</Campo>}
      <Campo rotulo="Uma frase que explique o evento" nota="Aparece embaixo do nome e quando alguém manda o link no WhatsApp.">{texto('resumo', 180)}</Campo>
      <Campo rotulo="Sobre"><Textarea rows={6} maxLength={6000} value={f.descricao} onChange={(x) => p({ descricao: x.target.value })} className="bg-white text-base md:text-base" /></Campo>
    </Salvar>
    {e.papel === 'dono' && e.situacao === 'rascunho' && <><Button variant="ghost" className="mt-8 -ml-3 text-destructive hover:text-destructive" onClick={() => setApagar(true)}><Trash2 />Apagar este rascunho</Button>
      <Confirmar aberto={apagar} fechar={() => setApagar(false)} titulo="Apagar o rascunho?" acao="Apagar" perigo fazer={async () => { await api.del(`/eventos/${e.slug}`); location.hash = '#/'; }}><b>{e.nome}</b> e a programação dele somem para sempre.</Confirmar></>}
  </>;
}

type Registro = { tipo: string; nome: string; esperado: string; encontrado: string | null; situacao: string };
type Dominio = { dominio: string | null; situacao?: string; registros?: Registro[] };
function Endereco() {
  const { evento: e, ev, recarregar } = useEvento();
  const { dados: d, erro, recarregar: ler, setDados } = useDados(() => ev.get<Dominio>('/org/dominio'), [ev]);
  const [novo, setNovo] = useState('');
  const [falha, setFalha] = useState('');
  const [indo, setIndo] = useState(false);
  const [tirar, setTirar] = useState(false);
  if (erro) return <Falhou erro={erro} denovo={ler} />;
  if (!d) return <Abrindo />;
  const fixo = EXEMPLO ? `https://connect.exemplo.br${e.urlCaminho}` : location.origin + e.urlCaminho;
  const pronto = d.situacao === 'conferido';
  const fazer = async (f: () => Promise<Dominio>, aviso?: (n: Dominio) => void) => { setIndo(true); setFalha(''); try { const n = (await f()) || { dominio: null }; setDados(n); await recarregar(); aviso?.(n); } catch (x) { setFalha(mensagem(x)); } finally { setIndo(false); } };
  const conferir = () => fazer(() => ev.post<Dominio>('/org/dominio/conferir'), (n) => (n.situacao === 'conferido' ? toast.success('Domínio funcionando') : toast('Ainda falta um registro')));
  return <>
    <Titulo t="Endereço na internet" />
    <p className="mb-2">Este sempre funciona:</p>
    <div className="flex items-center gap-2 rounded-2xl bg-secondary/70 p-1.5 pl-4"><b className="min-w-0 flex-1 truncate font-medium">{enderecoCurto(fixo)}</b><BotaoCopiar texto={fixo} className="bg-white">Copiar</BotaoCopiar></div>
    <h3 className="mt-9 mb-2 text-xl">Domínio próprio</h3>
    {!d.dominio ? (e.papel !== 'dono' ? <p>Só quem criou o evento pode ligar um domínio próprio.</p> : <form onSubmit={(x) => { x.preventDefault(); fazer(() => ev.put<Dominio>('/org/dominio', { dominio: novo.trim().toLowerCase() })); }}>
      <p className="mb-4 text-muted-foreground">Use um endereço como semana.suaescola.edu.br. Você vai precisar mexer no DNS dele, ou pedir para a TI.</p>
      <div className="flex gap-2.5 max-sm:flex-col"><Input aria-label="Seu domínio" name="dominio" value={novo} onChange={(x) => setNovo(x.target.value)} autoCapitalize="none" spellCheck={false} placeholder="semana.suaescola.edu.br" className={entrada} /><Button disabled={indo || novo.trim().length < 4} className="h-11 px-6">Continuar</Button></div></form>) : <>
      <p className="mb-4 flex flex-wrap items-center gap-3 text-lg"><b className="font-semibold">{d.dominio}</b><span className={cn('rounded-full px-3 py-0.5 text-[15px] font-medium', pronto ? 'bg-[#e2f1e8] text-[#17653f]' : 'bg-[#fdeccd] text-[#6f3c00]')}>{pronto ? 'Funcionando' : 'Falta configurar'}</span></p>
      {pronto ? <p>Quem abrir <a className="underline underline-offset-3" href={`https://${d.dominio}`} target="_blank" rel="noopener">{d.dominio}</a> cai direto no evento.</p> : <>
        <p className="mb-4">No site onde o domínio foi comprado (Registro.br, Hostinger, Cloudflare), crie estes registros:</p>
        <ol className="grid gap-3">{d.registros?.map((r) => { const ok = r.situacao === 'ok'; return (
          <li key={r.tipo + r.nome} className={cn('registros rounded-2xl border p-4', ok && 'border-[#17653f] bg-[#f3faf6]')}>
            <p className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1"><b className="font-semibold">{r.tipo === 'TXT' ? 'Provar que o domínio é seu' : 'Apontar o domínio para cá'}</b><span className={cn('flex items-center gap-1.5 text-[15px] font-medium', ok ? 'text-[#17653f]' : 'text-[#8a4b00]')}>{ok ? <Check className="size-4" /> : <CircleDashed className="size-4" />}{ok ? 'Encontrado' : r.situacao === 'diferente' ? 'Está diferente' : 'Ainda não encontrado'}</span></p>
            <dl className="grid grid-cols-[58px_minmax(0,1fr)_auto] items-center gap-x-3"><dt className="text-muted-foreground">Tipo</dt><dd className="col-span-2 flex min-h-10 items-center font-mono text-sm">{r.tipo}</dd>{([['Nome', r.nome], ['Valor', r.esperado]] as const).map(([k, v]) => <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="font-mono text-sm [overflow-wrap:anywhere]">{v}</dd><dd><BotaoCopiar texto={v} variant="ghost" size="icon" /></dd></div>)}</dl>
            {r.situacao === 'diferente' && r.encontrado && <p className="mt-2 text-[#8a4b00]">Hoje está em <code className="[overflow-wrap:anywhere]">{r.encontrado}</code>. Troque pelo valor acima.</p>}
          </li>); })}</ol>
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2"><Button data-conferir disabled={indo} className="h-11 px-6" onClick={conferir}>{indo ? 'Conferindo…' : 'Conferir agora'}</Button><p className="min-w-48 flex-1 text-[15px] text-muted-foreground">Mudança de DNS pode levar algumas horas.</p></div></>}
      {e.papel === 'dono' && <Button variant="ghost" className="mt-6 -ml-3 text-destructive hover:text-destructive" onClick={() => setTirar(true)}>Parar de usar este domínio</Button>}</>}
    <p role="alert" className="mt-3 font-medium text-destructive">{falha}</p>
    <Confirmar aberto={tirar} fechar={() => setTirar(false)} titulo="Parar de usar o domínio?" acao="Parar de usar" perigo fazer={async () => { await ev.del('/org/dominio'); setDados({ dominio: null }); await recarregar(); }}>Links e QRs com <b>{d.dominio}</b> deixam de abrir. O endereço {e.urlCaminho} continua.</Confirmar>
  </>;
}

const useConfig = () => { const { ev } = useEvento(); return useDados(() => ev.get<Config>('/org/configuracoes'), [ev]); };

function Aparencia() {
  const { evento: e, ev, recarregar } = useEvento();
  const { dados: g, erro, recarregar: ler } = useConfig();
  const [cor, setCor] = useState(e.cor);
  const [logo, setLogo] = useState<string | null>(null);
  const [falha, setFalha] = useState('');
  if (erro) return <Falhou erro={erro} denovo={ler} />;
  if (!g) return <Abrindo />;
  const atual = logo ?? ((g.ajustes.app?.icone as string) || e.logo);
  const escolher = async (arq?: File) => {
    if (!arq) return;
    setFalha('');
    if (arq.size > 2 * 1024 * 1024) return setFalha('A imagem passa de 2 MB. Escolha uma menor.');
    const dados = await new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsDataURL(arq); });
    try { setLogo(EXEMPLO ? dados : (await ev.post<{ url: string }>('/org/configuracoes/logo', { dados })).url); } catch (x) { setFalha(mensagem(x)); }
  };
  return <>
    <Titulo t="Aparência">A cor e a logo valem para o app, a inscrição, os crachás e esta capa.</Titulo>
    <div style={corVars(cor)} className="grid gap-8 md:grid-cols-[minmax(0,1fr)_250px]">
      <Salvar sujo={cor !== e.cor || logo !== null} salvar={async () => { await ev.put('/org/configuracoes', { ...g.ajustes, app: { ...g.ajustes.app, cor, ...(atual ? { icone: atual } : {}) } }); if (EXEMPLO) await api.patch(`/eventos/${e.slug}`, { cor }); await recarregar(); await ler(); setLogo(null); }}>
        <div><span className="mb-2.5 block text-[15px] font-semibold">Cor do evento</span><Cores cor={cor} mudar={setCor} /><p className="mt-3 text-sm text-muted-foreground">{contraste(cor, '#ffffff') >= 4.5 ? 'Texto branco fica legível em cima dela.' : 'É uma cor clara: o texto em cima dela fica escuro.'}</p></div>
        <div><span className="mb-2 block text-[15px] font-semibold">Logo</span><div className="flex items-center gap-4"><span className="grid size-18 place-items-center overflow-hidden rounded-2xl bg-secondary font-titulo text-2xl font-semibold">{atual ? <img src={atual.startsWith('/api/') ? ev.url(atual.slice(4)) : atual} alt="Logo atual" className="size-full object-contain" /> : e.sigla.slice(0, 2)}</span><label className="inline-flex h-10 cursor-pointer items-center rounded-lg border border-input bg-white px-4 font-medium focus-within:ring-3 focus-within:ring-ring/50">Escolher imagem<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(x) => escolher(x.target.files?.[0])} /></label></div><p className="mt-2 text-sm text-muted-foreground">PNG, JPG ou WebP, até 2 MB. Sem logo, usamos a sigla.</p><p role="alert" className="mt-1 font-medium text-destructive">{falha}</p></div>
      </Salvar>
      <Cracha nome={e.sigla} linha={periodo(e.inicio, e.fim)} />
    </div>
  </>;
}

type Integracao = { id: string; nome: string; situacao: string; detalhe: string; quemResolve: string };
const metodo = (id: string) => (id === 'suap' ? 'instituicao' : id);
function Entrada() {
  const { ev } = useEvento();
  const { dados, erro, recarregar } = useDados(async () => { const [g, i] = await Promise.all([ev.get<Config>('/org/configuracoes'), ev.get<Integracao[]>('/org/integracoes')]); return { g, i }; }, [ev]);
  const [mud, setMud] = useState<Record<string, boolean>>({});
  const [teste, setTeste] = useState<Record<string, { ok: boolean; detalhe: string } | 'indo'>>({});
  if (erro) return <Falhou erro={erro} denovo={recarregar} />;
  if (!dados) return <Abrindo />;
  const on = dados.g.emUso.login?.metodos || {};
  const usa = dados.i.filter((x) => metodo(x.id) in on);
  const prontas = usa.filter((x) => x.situacao === 'pronta' || x.situacao === 'desligada');
  const faltam = usa.filter((x) => !prontas.includes(x));
  const quem: Record<string, string> = { voce: 'Você resolve aqui.', servidor: 'Quem cuida do servidor resolve.', instituicao: 'Depende da sua instituição.' };
  const testar = async (id: string) => { setTeste((t) => ({ ...t, [id]: 'indo' })); try { const r = await ev.post<{ ok: boolean; detalhe: string }>(`/org/integracoes/${id}/testar`); setTeste((t) => ({ ...t, [id]: r })); } catch (x) { setTeste((t) => ({ ...t, [id]: { ok: false, detalhe: mensagem(x) } })); } };
  return <>
    <Titulo t="Como as pessoas entram">Vale para participantes e equipe. Ligue só o que faz sentido para o seu público.</Titulo>
    <Salvar sujo={Object.entries(mud).some(([k, v]) => v !== on[k])} salvar={async () => { const m = { ...on, ...mud }; if (!prontas.some((x) => m[metodo(x.id)])) throw new Error('Deixe pelo menos uma forma de entrar ligada.'); const aj = dados.g.ajustes; await ev.put('/org/configuracoes', { ...aj, login: { ...aj.login, metodos: { ...aj.login?.metodos, ...mud } } }); await recarregar(); setMud({}); }}>
      <div>{prontas.map((x) => { const k = metodo(x.id); const t = teste[x.id]; return <div key={x.id} className="border-t first:border-0"><Chave titulo={x.nome} nota={x.detalhe} ligado={mud[k] ?? on[k]} mudar={(v) => setMud({ ...mud, [k]: v })} extra={<Button type="button" variant="outline" size="sm" disabled={t === 'indo'} onClick={() => testar(x.id)}>Testar</Button>} /><p role="status" className={cn('pb-3 text-[15px] font-medium empty:hidden', t && t !== 'indo' && (t.ok ? 'text-[#17653f]' : 'text-destructive'))}>{t === 'indo' ? 'Testando…' : t?.detalhe}</p></div>; })}</div>
    </Salvar>
    {faltam.length > 0 && <section className="mt-9"><h3 className="mb-1 text-lg">Ainda não dá para ligar</h3><ul>{faltam.map((x) => <li key={x.id} className="grid gap-x-5 border-t py-3.5 first:border-0 sm:grid-cols-[120px_minmax(0,1fr)]"><b className="font-semibold">{x.nome}</b><span className="text-muted-foreground">{x.detalhe} {quem[x.quemResolve]}</span></li>)}</ul></section>}
  </>;
}

const RECURSOS = [
  ['publicacoes', 'Mural', 'Fotos, comentários e a conversa do evento.', 'comunidade', 'Moderar'],
  ['avaliacoes', 'Avaliações', 'Nota e comentário, só de quem ficou até o fim.', 'avaliacoes', 'Ver notas'],
  ['campeonatos', 'Campeonatos', 'Chaves, confrontos e resultados.', 'campeonatos', 'Montar'],
  ['mapa', 'Mapa do campus', 'Por enquanto só existe o do IFRN Pau dos Ferros.', 'planta', 'Abrir'],
  ['suap', 'Presenças no SUAP', 'Manda chegada e presença para o evento cadastrado no SUAP.', 'suap', 'Configurar'],
] as const;
function Recursos() {
  const { evento: e, ev } = useEvento();
  const { dados: g, erro, recarregar } = useConfig();
  const [mud, setMud] = useState<Record<string, boolean>>({});
  if (erro) return <Falhou erro={erro} denovo={recarregar} />;
  if (!g) return <Abrindo />;
  const on = g.emUso.modulos || {};
  return <>
    <Titulo t="Recursos do app">O que estiver desligado some do app.</Titulo>
    <Salvar sujo={Object.entries(mud).some(([k, v]) => v !== !!on[k])} salvar={async () => { await ev.put('/org/configuracoes', { ...g.ajustes, modulos: { ...g.ajustes.modulos, ...mud } }); await recarregar(); setMud({}); }}>
      <div>{RECURSOS.map(([k, t, n, sec, bt]) => <Chave key={k} titulo={t} nota={n} ligado={mud[k] ?? !!on[k]} mudar={(v) => setMud({ ...mud, [k]: v })} extra={on[k] ? <Button asChild variant="outline" size="sm"><a target="_blank" rel="noopener" href={ferramenta(e, sec)}>{bt}</a></Button> : undefined} />)}</div>
    </Salvar>
  </>;
}

type Membro = { id: string; nome: string | null; papel?: string; fixo?: boolean };
const PAPEL: Record<string, string> = { dono: 'Dono', organizacao: 'Gerencia', monitor: 'Ajuda no dia' };
function Equipe() {
  const { ev } = useEvento();
  const { dados, erro, recarregar, setDados } = useDados(() => ev.get<{ membros: Membro[] }>('/org/equipe'), [ev]);
  const [quem, setQuem] = useState('');
  const [papel, setPapel] = useState('monitor');
  const [falha, setFalha] = useState('');
  const [tirar, setTirar] = useState<Membro | null>(null);
  if (erro) return <Falhou erro={erro} denovo={recarregar} />;
  if (!dados) return <Abrindo />;
  return <>
    <Titulo t="Equipe">Quem ajuda no dia recebe pessoas e mostra o QR. Quem gerencia muda tudo, menos domínio e exclusão.</Titulo>
    <form className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_190px_auto]" onSubmit={async (x) => { x.preventDefault(); setFalha(''); try { setDados(await ev.post('/org/equipe', { identificador: quem.trim(), papel })); setQuem(''); toast.success('Pessoa adicionada'); } catch (y) { setFalha(mensagem(y)); } }}>
      <Campo rotulo="Matrícula ou e-mail"><Input value={quem} onChange={(x) => setQuem(x.target.value)} maxLength={254} autoCapitalize="none" spellCheck={false} className={entrada} /></Campo><Escolha rotulo="O que pode fazer" valor={papel} mudar={setPapel} opcoes={[['monitor', 'Ajuda no dia'], ['organizacao', 'Gerencia']]} /><Button disabled={quem.trim().length < 3} className="h-11 px-5">Adicionar</Button></form>
    <p role="alert" className="mt-2 font-medium text-destructive">{falha}</p>
    <ul className="mt-5">{dados.membros.map((m) => <li key={m.id} className="flex min-h-17 items-center gap-4 border-t py-2.5"><span className="mr-auto min-w-0"><b className="block truncate font-semibold">{m.nome || m.id}</b><span className="block truncate text-[15px] text-muted-foreground">{m.nome ? m.id : 'Ainda não entrou; vale no primeiro acesso'}</span></span><span className="shrink-0">{PAPEL[m.papel || 'organizacao']}</span>{!m.fixo && m.papel !== 'dono' && <Button variant="ghost" size="icon" aria-label={`Tirar ${m.nome || m.id} da equipe`} onClick={() => setTirar(m)}><Trash2 /></Button>}</li>)}</ul>
    <Confirmar aberto={!!tirar} fechar={() => setTirar(null)} titulo={`Tirar ${tirar?.nome || tirar?.id || ''} da equipe?`} acao="Tirar" perigo fazer={async () => { setDados(await ev.del(`/org/equipe/${encodeURIComponent(tirar!.id)}`)); toast.success('Acesso retirado'); }}>A pessoa deixa de abrir o painel deste evento. A inscrição dela continua.</Confirmar>
  </>;
}

const PARTES: [string, string, ComponentType][] = [['evento', 'Nome, data e local', Basico], ['endereco', 'Endereço', Endereco], ['aparencia', 'Aparência', Aparencia], ['entrada', 'Entrada', Entrada], ['recursos', 'Recursos', Recursos], ['equipe', 'Equipe', Equipe]];
export function Ajustes() {
  const { q } = useEvento();
  const ir = q.get('ir');
  const inicial = useMemo(() => (PARTES.some(([k]) => k === ir) ? ir! : 'evento'), [ir]);
  const [parte, setParte] = useState(inicial);
  useEffect(() => setParte(inicial), [inicial]);
  const Tela = PARTES.find(([k]) => k === parte)![2];
  return (
    <>
      <Tabs value={parte} onValueChange={(v) => podeSair() && setParte(v)} className="mb-4"><div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]"><TabsList className="h-12 rounded-2xl bg-white/70 p-1">{PARTES.map(([k, t]) => <TabsTrigger key={k} value={k} className="h-10 rounded-xl px-4 text-[15px] data-[state=active]:bg-white">{t}</TabsTrigger>)}</TabsList></div></Tabs>
      <section className="placa max-w-4xl p-5 sm:p-8"><Tela key={parte} /></section>
    </>
  );
}
