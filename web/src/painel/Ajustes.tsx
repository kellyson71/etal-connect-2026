/* Ajustes: cada coisa num lugar só. Uma parte por vez, com o próprio botão de salvar. */
import { PAINEL, irPara } from '@/lib/rota';
import { Blocks, CalendarDays, Eye, Globe, IdCard, KeyRound, Palette, Trash2, UsersRound, type LucideIcon, MapPinned, Upload } from 'lucide-react';
import { useState, type ComponentType, type FormEvent, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { toast } from 'sonner';
import PillNav from '@/components/bits/PillNav';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { EXEMPLO, api, ferramenta, fotoDaConta, mensagem, useDados, corVars, type Evento, type Pergunta } from '@/lib/api';
import { CrachaVivo, type Arte } from '@/components/CrachaVivo';
import { arteDoEvento, atualizarCracha, pintarFundo } from '@/lib/arquivosCracha';
import { POSICOES, type CrachaSalvo, type Modelo, type Posicoes } from '@/lib/arteCracha';
import { corDeTela } from '@/lib/cor';
import { EditorDoCracha } from './EditorDoCracha';
import { ArteDoCracha } from './ArteDoCracha';
import { urlDaLogo } from '@/lib/marca';
import { cn } from '@/lib/utils';
import { useEvento, useSujo } from './App';
import { Endereco } from './Dominio';
import { Entrada } from './Entrada';
import { Perfil } from './Perfil';
import { Previa } from './Previas';
import { Local } from './Local';
import { Cores, EscolherLogo } from './Identidade';
import { Abrindo, BarraSalvar, Campo, Chave, Confirmar, Escolha, Falhou, Hora, Periodo, entrada } from './pecas';

type Ajuste = { cracha?: CrachaSalvo | null; app?: Record<string, unknown>; login?: { metodos?: Record<string, boolean> } & Record<string, unknown>; modulos?: Record<string, boolean> } & Record<string, unknown>;
export type PerfilDoApp = { pedir: boolean; titulo: string; texto: string; perguntas: Pergunta[] };
export type Config = { ajustes: Ajuste; arquivo: { perfil: PerfilDoApp }; emUso: { login?: { metodos?: Record<string, boolean> }; modulos?: Record<string, boolean>; perfil: PerfilDoApp } };

export const Titulo = ({ t }: { t: string }) => <h2 className="sr-only">{t}</h2>;
export function Salvar({ sujo, salvar, children }: { sujo: boolean; salvar: () => Promise<unknown>; children: ReactNode }) {
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const enviar = async () => { setErro(''); setIndo(true); try { await salvar(); return true; } catch (y) { setErro(mensagem(y)); return false; } finally { setIndo(false); } };
  useSujo(sujo, enviar);
  return (
    <form noValidate className="grid gap-5" onSubmit={(x: FormEvent) => { x.preventDefault(); void enviar(); }}>
      {children}<BarraSalvar sujo={sujo} indo={indo} erro={erro} />
    </form>
  );
}

function Basico() {
  const { evento: e, ev, recarregar } = useEvento();
  const ler = () => ({ nome: e.nome, sigla: e.sigla, modalidade: e.modalidade as string, inicio: e.inicio, fim: e.fim, horaInicio: e.horaInicio ?? '', horaFim: e.horaFim ?? '', local: e.local, cidade: e.cidade, lugar: e.lugar ?? null, linkOnline: e.linkOnline, resumo: e.resumo, descricao: e.descricao });
  const [salvo, setSalvo] = useState(ler);
  const [f, setF] = useState(salvo);
  const [apagar, setApagar] = useState(false);
  const p = (d: Partial<typeof f>) => setF((x) => ({ ...x, ...d }));
  const texto = (k: 'nome' | 'sigla' | 'local' | 'cidade' | 'linkOnline' | 'resumo', max: number, extra: React.ComponentProps<typeof Input> = {}) => <Input value={f[k]} maxLength={max} onChange={(x) => p({ [k]: x.target.value })} className={entrada} {...extra} />;
  return <>
    <Titulo t="Nome, data e local" />
    <Salvar sujo={JSON.stringify(f) !== JSON.stringify(salvo)} salvar={async () => { if (f.nome.trim().length < 3) throw new Error('O nome precisa de pelo menos 3 letras.'); const n = await api.patch<Evento>(`/eventos/${e.slug}`, { ...f, horaInicio: f.horaInicio || null, horaFim: f.horaFim || null }); setSalvo(f); atualizarCracha(ev, n).catch(() => null); await recarregar(); }}>
      <div className="grid gap-x-8 gap-y-5 xl:grid-cols-2"><div className="grid content-start gap-5">
      <Campo rotulo="Nome">{texto('nome', 120)}</Campo>
      <div className="grid gap-4 sm:grid-cols-2"><Campo rotulo="Nome curto">{texto('sigla', 20)}</Campo><div><span className="mb-1.5 block text-[15px] font-semibold">Formato</span><Escolha rotulo="Formato" valor={f.modalidade} mudar={(modalidade) => p({ modalidade })} opcoes={[['presencial', 'Presencial'], ['online', 'On-line'], ['hibrido', 'Presencial e on-line']]} /></div></div>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_130px_130px]"><div><span className="mb-1.5 block text-[15px] font-semibold">Quando</span><Periodo inicio={f.inicio} fim={f.fim} mudar={(inicio, fim) => p({ inicio, fim })} /></div><div><span className="mb-1.5 block text-[15px] font-semibold">Começa às</span><Hora rotulo="Começa às" valor={f.horaInicio} mudar={(horaInicio) => p({ horaInicio })} /></div><div><span className="mb-1.5 block text-[15px] font-semibold">Termina às</span><Hora rotulo="Termina às" valor={f.horaFim} mudar={(horaFim) => p({ horaFim })} /></div></div>
      {f.modalidade !== 'presencial' && <Campo rotulo="Link da transmissão">{texto('linkOnline', 1000, { type: 'url', placeholder: 'https://' })}</Campo>}
      <Campo rotulo="Convite em uma frase">{texto('resumo', 180, { placeholder: 'Três dias de oficinas e experimentos abertos' })}</Campo>
      <Campo rotulo="Sobre"><Textarea rows={6} maxLength={6000} value={f.descricao} onChange={(x) => p({ descricao: x.target.value })} className="bg-white text-base md:text-base" /></Campo></div>
      {f.modalidade !== 'online' && <div className="flex flex-col"><span className="mb-1.5 block text-[15px] font-semibold">Local</span><Local valor={f} mudar={p} className="h-80 xl:h-auto xl:min-h-80 xl:flex-1" /></div>}</div>
    </Salvar>
    {e.papel === 'dono' && e.situacao === 'rascunho' && !e.numeros.inscritos && <><Button variant="ghost" className="mt-8 -ml-3 text-destructive hover:text-destructive" onClick={() => setApagar(true)}><Trash2 />Apagar este rascunho</Button>
      <Confirmar aberto={apagar} fechar={() => setApagar(false)} titulo="Apagar o rascunho?" acao="Apagar" perigo fazer={async () => { await api.del(`/eventos/${e.slug}`); irPara(PAINEL); }}><b>{e.nome}</b> e a programação dele somem para sempre.</Confirmar></>}
  </>;
}

const useConfig = () => { const { ev } = useEvento(); return useDados(() => ev.get<Config>('/org/configuracoes'), [ev]); };

function Aparencia() {
  const { evento: e, ev, eu, recarregar } = useEvento();
  const { dados: g, erro, recarregar: ler } = useConfig();
  const [cor, setCor] = useState(e.cor);
  const [logo, setLogo] = useState<string | null>(null);
  const [novo, setNovo] = useState<{ modelo?: Modelo; minha?: NonNullable<CrachaSalvo['minha']> }>({});
  const [ver, setVer] = useState(false);
  const [enviandoArte, setEnviandoArte] = useState(false);
  const [enviandoLogo, setEnviandoLogo] = useState(false);
  const [falha, setFalha] = useState('');
  if (erro) return <Falhou erro={erro} denovo={ler} />;
  if (!g) return <Abrindo />;
  const atual = logo ?? ((g.ajustes.app?.icone as string) || e.logo);
  const escolher = async (dados: string) => {
    setFalha(''); setEnviandoLogo(true);
    try { setLogo((await ev.post<{ url: string }>('/org/configuracoes/logo', { dados })).url); }
    catch (x) { setFalha(mensagem(x)); }
    finally { setEnviandoLogo(false); }
  };
  const c = g.ajustes.cracha;
  const salvo: Modelo = c?.modelo || (c?.arte ? 'proprio' : 'classico');
  const modelo = novo.modelo ?? salvo;
  const minha = novo.minha ?? c?.minha ?? (salvo === 'proprio' && c?.arte ? { arte: c.arte, posicoes: c.posicoes } : null);
  const meu = modelo === 'proprio' && minha;
  const frente: Arte = {
    ...arteDoEvento(e, cor, atual), modelo, fundo: meu ? urlDaLogo(minha.arte, e.slug) : '', posicoes: meu ? minha.posicoes || POSICOES.proprio : null,
    pessoa: eu?.nome || '', foto: fotoDaConta(eu), campos: [['Curso', eu?.curso || eu?.instituicao || 'Organização']],
  };
  const posicionar = (posicoes: Posicoes) => minha && setNovo({ modelo: 'proprio', minha: { arte: minha.arte, posicoes } });
  const mexeu = !!novo.modelo && novo.modelo !== salvo || !!novo.minha;
  return <>
    <Titulo t="Aparência" />
    <div style={corVars(cor)} className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_42%]!">
      <Salvar sujo={cor !== e.cor || logo !== null || mexeu} salvar={async () => {
        if (enviandoLogo || enviandoArte) throw new Error('Aguarde o envio da imagem.');
        const cracha: CrachaSalvo | null = meu ? { modelo, arte: minha.arte, posicoes: frente.posicoes, minha: { arte: minha.arte, posicoes: frente.posicoes } }
          : c || mexeu ? { modelo, arte: await pintarFundo(ev, frente), posicoes: POSICOES[modelo], ...(minha ? { minha } : {}) } : null;
        await ev.put('/org/configuracoes', { ...g.ajustes, cracha, app: { ...g.ajustes.app, cor, ...(logo ? { icone: logo } : {}) } });
        if (EXEMPLO) await api.patch(`/eventos/${e.slug}`, { cor });
        await recarregar(); await ler(); setLogo(null); setNovo({});
      }}>
        <div><span className="mb-2.5 block text-[15px] font-semibold">Cor do evento</span><Cores cor={cor} mudar={setCor} /></div>
        <div><span className="mb-2 block text-[15px] font-semibold">Logo</span><fieldset disabled={enviandoLogo} className="min-w-0 [&_.rounded-3xl]:max-sm:flex-wrap"><EscolherLogo nome={e.nome} cor={cor} logo={frente.logo || ''} escolher={escolher} /></fieldset><p role="alert" className="mt-1 font-medium text-destructive empty:hidden">{falha}</p></div>
        <ArteDoCracha arte={frente} modelo={modelo} minha={minha ? urlDaLogo(minha.arte, e.slug) : ''} escolher={(m) => { setNovo((x) => ({ ...x, modelo: m })); setVer(false); }}
          enviada={(url) => { setNovo({ modelo: 'proprio', minha: { arte: url, posicoes: minha?.posicoes || POSICOES.proprio } }); setVer(false); }} enviando={setEnviandoArte} />
      </Salvar>
      <div className="relative h-[430px] overflow-hidden rounded-[2rem] bg-[color-mix(in_srgb,var(--ev)_14%,white)] max-md:row-start-1 max-md:data-[editor]:h-[560px] md:sticky md:top-24 md:h-[min(700px,80dvh)]" data-editor={meu && !ver ? '' : undefined}>
        {meu && <div role="group" aria-label="Crachá" className="absolute top-4 left-1/2 z-10 flex -translate-x-1/2 rounded-full bg-white p-1 shadow-sm">{([[false, 'Posicionar'], [true, 'Ver pronto']] as const).map(([v, t]) => <button key={t} type="button" aria-pressed={ver === v} onClick={() => setVer(v)} className="h-10 rounded-full px-4 font-semibold whitespace-nowrap outline-ring focus-visible:outline-3 aria-pressed:bg-foreground aria-pressed:text-background">{t}</button>)}</div>}
        {meu && !ver ? <div className="absolute inset-0 pt-16"><EditorDoCracha arte={{ ...frente, cor: corDeTela(cor) }} mudar={posicionar} /></div>
          : <div role="img" aria-label={`Seu crachá no ${e.sigla}`} className="absolute inset-0"><CrachaVivo arte={frente} size={0.73} strapLength={0.24} breeze={0} damping={0.7} className="absolute! inset-0" /></div>}
      </div>
    </div>
  </>;
}

const RECURSOS = [
  ['publicacoes', 'Mural', 'comunidade', 'Moderar'],
  ['avaliacoes', 'Avaliações', 'avaliacoes', 'Ver notas'],
  ['campeonatos', 'Campeonatos', 'campeonatos', 'Montar'],
  ['mapa', 'Mapa do lugar', 'planta', 'Abrir'],
  ['suap', 'Presenças no SUAP', 'suap', 'Configurar'],
] as const;
/* Por enquanto só existe uma planta pronta. Anexar a de outro lugar fica para depois. */
const Plantas = () => <ul aria-label="Mapas disponíveis" className="mb-4 grid gap-2 text-[15px]">
  <li className="flex min-h-13 items-center gap-3 rounded-2xl bg-white px-4 font-semibold"><MapPinned aria-hidden className="size-5 shrink-0 text-(--ev-forte)" /><span className="min-w-0 flex-1 py-2.5 leading-snug">IFRN Pau dos Ferros<span className="block text-sm font-normal text-muted-foreground">Único mapa por enquanto</span></span></li>
  <li className="flex min-h-13 items-center gap-3 rounded-2xl border border-dashed border-input px-4 text-muted-foreground"><Upload aria-hidden className="size-5 shrink-0" /><span className="min-w-0 flex-1 py-2.5 leading-snug">Anexar o mapa de outro lugar</span><span className="shrink-0 rounded-full bg-secondary px-2.5 py-0.5 text-sm font-medium">Em breve</span></li>
</ul>;
function Recursos() {
  const { evento: e, ev } = useEvento();
  const { dados: g, erro, recarregar } = useConfig();
  const [mud, setMud] = useState<Record<string, boolean>>({});
  const [ver, setVer] = useState<(typeof RECURSOS)[number] | null>(null);
  if (erro) return <Falhou erro={erro} denovo={recarregar} />;
  if (!g) return <Abrindo />;
  const on = g.emUso.modulos || {};
  const recursos = RECURSOS.filter(([k]) => k !== 'suap' || g.emUso.login?.metodos?.instituicao);
  return <>
    <Titulo t="Recursos do app" />
    <Salvar sujo={Object.entries(mud).some(([k, v]) => v !== !!on[k])} salvar={async () => { await ev.put('/org/configuracoes', { ...g.ajustes, modulos: { ...g.ajustes.modulos, ...mud } }); await recarregar(); setMud({}); }}>
      <ul className={cn('grid gap-4 sm:grid-cols-2!', recursos.length === 5 && 'xl:grid-cols-3!')}>
        {recursos.map((r,i) => {
          const [k, t, sec, bt] = r;
          const ligado = mud[k] ?? !!on[k];
          const destaque = recursos.length === 5 && i === 0;
          return <li key={k} className={cn('flex min-w-0 flex-col overflow-hidden rounded-3xl bg-secondary/60', destaque && 'xl:row-span-2')}>
            <button type="button" aria-label={`Ver como fica, ${t}`} onClick={() => setVer(r)} className="group relative block min-h-72 w-full flex-1 overflow-hidden bg-[color-mix(in_srgb,var(--ev)_13%,white)] outline-ring focus-visible:outline-3 focus-visible:-outline-offset-3">
              <div className={cn('absolute top-5 left-1/2 w-[84%] max-w-78 -translate-x-1/2 motion-safe:transition motion-safe:duration-300 motion-safe:group-hover:-translate-y-2', destaque && 'xl:top-8 xl:w-[92%] xl:max-w-92', !ligado && 'opacity-85')}><Previa de={k} /></div>
              <span className="vidro absolute right-3 bottom-3 flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[15px] font-semibold"><Eye aria-hidden className="size-4" />Ver</span>
            </button>
            <div className="px-4 [overflow-wrap:anywhere]">
              <Chave titulo={t} ligado={ligado} mudar={(v) => setMud({ ...mud, [k]: v })} extra={on[k] ? <Button asChild variant="outline" size="sm" className="rounded-full bg-white"><a target="_blank" rel="noopener" href={ferramenta(e, sec)}>{bt}</a></Button> : undefined} />
              {k === 'mapa' && <Plantas />}
            </div>
          </li>;
        })}
      </ul>
    </Salvar>
    <Dialog open={!!ver} onOpenChange={(v) => !v && setVer(null)}><DialogContent className="max-h-[94dvh] overflow-y-auto rounded-[2rem] bg-[color-mix(in_srgb,var(--ev)_13%,white)] sm:max-w-md"><DialogHeader><DialogTitle className="text-2xl">{ver?.[1]}</DialogTitle><DialogDescription className="sr-only">Como aparece no celular de quem participa</DialogDescription></DialogHeader>
      {ver && <div className="mx-auto w-full max-w-[min(350px,38dvh)]"><Previa de={ver[0]} grande /></div>}</DialogContent></Dialog>
  </>;
}

type Membro = { id: string; nome: string | null; papel?: string; fixo?: boolean };
const PAPEL: Record<string, string> = { dono: 'Dono', organizacao: 'Gerencia tudo', monitor: 'Só no dia' };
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
    <Titulo t="Equipe" />
    <form className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_190px_auto]" onSubmit={async (x) => { x.preventDefault(); setFalha(''); try { setDados(await ev.post('/org/equipe', { identificador: quem.trim(), papel })); setQuem(''); toast.success('Pessoa adicionada'); } catch (y) { setFalha(mensagem(y)); } }}>
      <Campo rotulo="Matrícula ou e-mail"><Input value={quem} onChange={(x) => setQuem(x.target.value)} maxLength={254} autoCapitalize="none" spellCheck={false} className={entrada} /></Campo><Escolha rotulo="O que pode fazer" valor={papel} mudar={setPapel} opcoes={[['monitor', 'Só no dia'], ['organizacao', 'Gerencia tudo']]} /><Button disabled={quem.trim().length < 3} className="h-11 px-5">Adicionar</Button></form>
    <p role="alert" className="mt-2 font-medium text-destructive">{falha}</p>
    <ul className="mt-5">{dados.membros.map((m) => <li key={m.id} className="flex min-h-17 items-center gap-4 border-t py-2.5"><span className="mr-auto min-w-0"><b className="block truncate font-semibold">{m.nome || m.id}</b><span className="block truncate text-[15px] text-muted-foreground">{m.nome ? m.id : 'Convite pendente'}</span></span><span className="shrink-0">{PAPEL[m.papel || 'organizacao']}</span>{!m.fixo && m.papel !== 'dono' && <Button variant="ghost" size="icon" aria-label={`Tirar ${m.nome || m.id} da equipe`} onClick={() => setTirar(m)}><Trash2 /></Button>}</li>)}</ul>
    <Confirmar aberto={!!tirar} fechar={() => setTirar(null)} titulo={`Tirar ${tirar?.nome || tirar?.id || ''} da equipe?`} acao="Tirar" perigo fazer={async () => { setDados(await ev.del(`/org/equipe/${encodeURIComponent(tirar!.id)}`)); toast.success('Acesso retirado'); }}>A pessoa deixa de abrir o painel deste evento. A inscrição dela continua.</Confirmar>
  </>;
}

const PARTES: [string, string, LucideIcon, ComponentType][] = [['evento', 'Evento', CalendarDays, Basico], ['endereco', 'Endereço', Globe, Endereco], ['aparencia', 'Aparência', Palette, Aparencia], ['entrada', 'Login', KeyRound, Entrada], ['recursos', 'Recursos', Blocks, Recursos], ['perfil', 'Perfil', IdCard, Perfil], ['equipe', 'Equipe', UsersRound, Equipe]];
export function Ajustes() {
  const { q, evento: e } = useEvento();
  const pedida = q.get('ir');
  const parte = PARTES.some(([k]) => k === pedida) ? pedida! : 'evento';
  const Tela = PARTES.find(([k]) => k === parte)![3];
  const parado = useReducedMotion();
  const base = `${PAINEL}/${e.slug}/ajustes`;
  return (
    <>
      <div className="-mx-4 mb-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none]"><PillNav items={PARTES.map(([k, t, Ic]) => ({ label: t, href: `${base}?ir=${k}`, icon: <Ic aria-hidden /> }))} activeHref={`${base}?ir=${parte}`} theme="light" size="md" itemStyle="plain" hoverEffect="glide" indicator="pill" highlightColor="#141b2b" highlightTextColor="#ffffff" textColor="#141b2b" barColor="rgb(255 255 255 / 0.62)" collapse="never" intro={false} ariaLabel="Partes dos ajustes" /></div>
      <motion.section key={parte} initial={parado ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 34 }} className={cn('placa p-5 sm:p-8', parte === 'aparencia' && 'mx-auto max-w-5xl', parte === 'entrada' && 'mx-auto max-w-6xl', !['evento', 'recursos', 'perfil', 'aparencia', 'entrada'].includes(parte) && 'mx-auto max-w-4xl')}><Tela /></motion.section>
    </>
  );
}
