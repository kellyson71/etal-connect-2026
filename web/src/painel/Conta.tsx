/* Seu perfil: a sua capa, na sua cor, com a sua foto em destaque. As credenciais ficam nos três pontinhos. */
import { Camera, Check, ChevronLeft, ChevronRight, KeyRound, LogOut, MoreHorizontal, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { toast } from 'sonner';
import { FundoVivo } from '@/components/FundoVivo';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { iniciaisDe } from '@/lib/arteCracha';
import { api, corVars, fotoDaConta, mensagem, useDados, type Conta as Dados, type Evento, type Plataforma } from '@/lib/api';
import { corDeTela, PALETA } from '@/lib/cor';
import { conta, periodo } from '@/lib/datas';
import { Marca, urlDaLogo } from '@/lib/marca';
import { PAINEL } from '@/lib/rota';
import { useVoo } from '@/lib/voo';
import { useCorDaPagina } from './App';
import { Salvar } from './Ajustes';
import { Credenciais, Logo, type Credencial } from './Entrada';
import { Cores } from './Identidade';
import { Abrindo, Campo, Falhou, entrada } from './pecas';

const NOMES: Record<string, string> = { suap: 'SUAP', sigaa: 'SIGAA', cafe: 'CAFe', google: 'Google', microsoft: 'Microsoft' };
/* Foto quadrada, pelo meio, leve para enviar. */
async function quadrada(f: File) {
  const i = new Image(); i.src = URL.createObjectURL(f);
  try {
    await i.decode();
    const c = document.createElement('canvas'), l = Math.min(i.naturalWidth, i.naturalHeight); c.width = c.height = 800;
    const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, 800, 800); x.imageSmoothingQuality = 'high';
    x.drawImage(i, (i.naturalWidth - l) / 2, (i.naturalHeight - l) * 0.35, l, l, 0, 0, 800, 800);
    return c.toDataURL('image/jpeg', 0.9);
  } catch { throw new Error('Não deu para abrir esta foto. Tente outra.'); } finally { URL.revokeObjectURL(i.src); }
}

/* A lista e o formulário dividem a mesma janela: escolher uma entrada abre a chave dela. */
function Chaves({ fechar }: { fechar: () => void }) {
  const { dados, erro, recarregar } = useDados(() => api.get<Credencial[]>('/plataforma/conta/chaves'), []);
  const [aberta, setAberta] = useState<string | null>(null);
  const c = dados?.find((x) => x.provedor === aberta);
  return <Dialog open onOpenChange={(v) => !v && fechar()}><DialogContent className="max-h-[94dvh] overflow-y-auto rounded-[2rem] sm:max-w-lg">
    <DialogHeader><DialogTitle className="flex items-center gap-3 text-2xl">{c ? <><Button type="button" variant="ghost" size="icon" aria-label="Voltar" className="-ml-2 rounded-full" onClick={() => setAberta(null)}><ChevronLeft /></Button><Logo id={c.provedor} />{NOMES[c.provedor]}</> : 'Suas credenciais'}</DialogTitle><DialogDescription className={c ? 'sr-only' : 'text-base'}>Guarde uma vez e use nos seus eventos.</DialogDescription></DialogHeader>
    {erro ? <Falhou erro={erro} denovo={recarregar} /> : !dados ? <Abrindo /> : c ? <Credenciais key={c.provedor} c={c} nome={NOMES[c.provedor]} ev={api} raiz="/plataforma/conta/chaves" fechar={() => setAberta(null)} mudou={recarregar} />
      : <ul className="grid gap-2">{dados.map((x) => <li key={x.provedor}><button type="button" onClick={() => setAberta(x.provedor)} className="flex w-full items-center gap-3 rounded-2xl bg-secondary/50 p-3 pr-4 text-left outline-ring transition-colors hover:bg-secondary focus-visible:outline-3">
        <Logo id={x.provedor} /><b className="flex-1 font-semibold">{NOMES[x.provedor]}</b>{x.configurada && <span className="flex items-center gap-1.5 font-semibold text-[#17653f]"><Check aria-hidden className="size-5" strokeWidth={3} />Guardada</span>}<ChevronRight aria-hidden className="size-5 text-muted-foreground" /></button></li>)}</ul>}
  </DialogContent></Dialog>;
}

const PAPEL = { dono: 'Dono', organizacao: 'Organização', monitor: 'Monitoria' };
function SeusEventos({ eventos }: { eventos: Evento[] }) {
  return <section className="placa p-4 sm:p-5"><h2 className="px-3 pt-2 pb-2 text-2xl">Seus eventos</h2><ul className="grid gap-1">{eventos.map((e) => (
    <li key={e.slug}><a href={`${PAINEL}/${e.slug}/resumo`} className="flex items-center gap-4 rounded-2xl p-3 outline-ring transition-colors hover:bg-secondary/60 focus-visible:outline-3">
      <Marca nome={e.nome} cor={e.cor} logo={urlDaLogo(e.logo, e.slug)} className="size-14" /><span className="min-w-0 flex-1"><b className="line-clamp-2 text-lg leading-tight font-semibold">{e.nome}</b><span className="text-[15px] text-muted-foreground">{periodo(e.inicio, e.fim)}</span></span>
      <span style={corVars(e.cor)} className="rounded-full bg-[color-mix(in_srgb,var(--ev)_12%,white)] px-3 py-1 text-sm font-semibold text-(--ev-forte)">{PAPEL[e.papel]}</span></a></li>))}</ul></section>;
}

export function Conta({ p, recarregar, Casca }: { p: Plataforma; recarregar: () => Promise<void>; Casca: ComponentType<{ p: Plataforma; voltar?: boolean; sobre?: boolean; semFoto?: boolean; children: ReactNode }> }) {
  const eu = p.pessoa!;
  const ler = (d: Dados) => ({ nome: d.nome, curso: d.curso || '', instituicao: d.instituicao || '', cidade: d.cidade || '', cor: corDeTela(d.cor || PALETA[0].cor) });
  const [salvo, setSalvo] = useState(() => ler(eu));
  const [f, setF] = useState(salvo);
  const [foto, setFoto] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [chaves, setChaves] = useState(false);
  const { dados: eventos } = useDados(() => api.get<Evento[]>('/eventos'), []);
  const destaque = useRef<HTMLSpanElement>(null);
  const parado = useReducedMotion();
  useVoo(destaque, true);
  const vista = foto ?? fotoDaConta(eu);
  useCorDaPagina(f.cor);
  useEffect(() => { document.title = 'Seu perfil'; }, []);
  const recebidas = eventos?.reduce((n, e) => n + e.numeros.credenciados, 0) || 0;
  const sair = async () => { try { await api.post('/auth/sair'); location.href = './'; } catch (x) { toast.error(mensagem(x)); } };
  const campo = (k: 'nome' | 'curso' | 'instituicao' | 'cidade', t: string, max: number, fixo = false) => <Campo rotulo={t}><Input value={f[k]} maxLength={max} readOnly={fixo} onChange={(x) => setF({ ...f, [k]: x.target.value })} className={`${entrada} read-only:bg-secondary/60`} /></Campo>;
  return (
    <Casca p={p} voltar sobre semFoto><main id="conteudo" className="pb-32">
      <Salvar sujo={foto !== null || JSON.stringify(f) !== JSON.stringify(salvo)} salvar={async () => {
        if (!f.nome.trim()) throw new Error('Escreva seu nome.');
        const n = await api.put<Dados>('/plataforma/conta', { ...f, ...(foto !== null ? { foto } : {}) });
        await recarregar(); setSalvo(ler(n)); setF(ler(n)); setFoto(null);
      }}>
        <section style={corVars(f.cor)} className="relative isolate -mx-4 -mt-22 overflow-hidden rounded-b-[36px] bg-ev px-4 pt-22 text-ev-tinta sm:-mx-6 sm:rounded-b-[48px] sm:px-6">
          <FundoVivo cor={f.cor} />
          <div className="relative mx-auto flex max-w-[1320px] flex-col gap-7 pt-8 pb-10 lg:min-h-[540px] lg:flex-row-reverse lg:items-center lg:justify-between lg:gap-16 lg:pr-14">
            <label className="group relative size-52 shrink-0 cursor-pointer rounded-full outline-offset-8 outline-white focus-within:outline-3 lg:size-[380px]">
              <span ref={destaque} className="block size-full rounded-full shadow-[0_0_0_6px_#fff,0_40px_70px_-30px_#000b]">{vista ? <img src={vista} alt="Sua foto" className="size-full rounded-full object-cover" /> : <span className="grid size-full place-items-center rounded-full bg-white font-titulo text-6xl font-semibold text-(--ev-forte) lg:text-9xl">{iniciaisDe(f.nome)}</span>}</span>
              <motion.span initial={parado ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 22, delay: parado ? 0 : 0.72 }} className="pointer-events-none absolute right-1 bottom-1 grid size-13 place-items-center rounded-full bg-white text-[#141b2b] shadow-md lg:right-6 lg:bottom-6 lg:size-16"><Camera aria-hidden className="size-5 lg:size-6" /></motion.span>
              <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Trocar foto" className="absolute inset-0 cursor-pointer opacity-0" onChange={async (x) => { const a = x.target.files?.[0]; x.target.value = ''; if (!a) return; setErro(''); try { setFoto(await quadrada(a)); } catch (y) { setErro(mensagem(y)); } }} /></label>
            <motion.div initial={parado ? false : { opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.25, ease: [0.2, 0.8, 0.2, 1] }} className="min-w-0">
              <h1 className="text-[clamp(2.6rem,6vw,5.6rem)] leading-[0.96] tracking-[-0.045em] [overflow-wrap:anywhere]">{f.nome || 'Seu nome'}</h1>
              <p className="mt-4 text-lg sm:text-xl">{[f.curso, f.instituicao].filter(Boolean).join(', ')}</p>
              <p role="alert" className="mt-5 w-fit rounded-full bg-white px-4 py-2 font-medium text-destructive empty:hidden">{erro}</p>
              <div className="mt-8 flex items-center gap-2 sm:gap-3">
              {!!eventos?.length && <p className="vidro-cor flex h-14 min-w-0 items-center gap-5 rounded-full px-6 text-lg whitespace-nowrap max-sm:gap-3 max-sm:px-4 max-sm:text-base"><span><b className="font-titulo text-2xl font-semibold tabular-nums">{eventos.length}</b> {eventos.length === 1 ? 'evento' : 'eventos'}</span>{recebidas > 0 && <span><b className="font-titulo text-2xl font-semibold tabular-nums">{recebidas}</b> {recebidas === 1 ? 'pessoa' : 'pessoas'}</span>}</p>}
              <DropdownMenu><DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon" aria-label="Mais opções do perfil" className="vidro-cor size-14 shrink-0 rounded-full text-inherit hover:bg-white/30 hover:text-inherit"><MoreHorizontal className="size-6" /></Button></DropdownMenuTrigger>
                <DropdownMenuContent align="start" collisionPadding={16} className="w-60"><DropdownMenuItem onSelect={() => setChaves(true)}><KeyRound />Suas credenciais</DropdownMenuItem>{vista && <DropdownMenuItem onSelect={() => setFoto('')}><Trash2 />Tirar foto</DropdownMenuItem>}<DropdownMenuSeparator /><DropdownMenuItem onSelect={sair}><LogOut />Sair da conta</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
              </div>
            </motion.div>
          </div>
        </section>
        <div className="mx-auto mt-5 grid w-full max-w-[1320px] items-start gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <section className="placa grid gap-5 p-6 sm:p-8"><h2 className="text-2xl">Sobre você</h2>
            <div><span className="mb-2.5 block text-[15px] font-semibold">Sua cor</span><Cores rotulo="Sua cor" cor={f.cor} mudar={(cor) => setF({ ...f, cor })} /></div>
            {campo('nome', 'Nome', 80)}
            <div className="grid gap-4 sm:grid-cols-2">{campo('curso', 'Curso ou função', 200, eu.daInstituicao)}{campo('instituicao', 'Instituição', 200, eu.daInstituicao)}{campo('cidade', 'Cidade', 120, eu.daInstituicao)}
              {(eu.matricula || eu.email) && <Campo rotulo={eu.matricula ? 'Matrícula' : 'E-mail'}><Input readOnly value={eu.matricula || eu.email || ''} className={`${entrada} read-only:bg-secondary/60`} /></Campo>}</div>
          </section>
          {!!eventos?.length && <SeusEventos eventos={eventos} />}
        </div>
      </Salvar>
      {chaves && <Chaves fechar={() => setChaves(false)} />}
    </main></Casca>
  );
}
