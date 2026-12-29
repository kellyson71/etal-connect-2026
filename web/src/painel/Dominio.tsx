/* Domínio próprio, do nome comprado até o evento abrir nele: onde entrar, o que criar e o que já foi encontrado.
   A página confere sozinha enquanto está aberta. */
import { ArrowRight, Check, ChevronRight, Copy, ExternalLink, Globe, Lock, Trash2, TriangleAlert } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { AnimatedBeam } from '@/components/bits/AnimatedBeam';
import { Button } from '@/components/ui/button';
import { corDeTela } from '@/lib/cor';
import { EXEMPLO, enderecoCurto, mensagem, useDados } from '@/lib/api';
import { Marca, urlDaLogo } from '@/lib/marca';
import { cn } from '@/lib/utils';
import { useEvento } from './App';
import { DominioProprio, dominioValido } from './Identidade';
import { Abrindo, BotaoCopiar, Confirmar, Falhou } from './pecas';

type Registro = { tipo: string; nome: string; nomeRelativo?: string; esperado: string | string[]; encontrado: string[] | null; situacao: string };
type Resposta = { dominio: string | null; situacao?: string | null; erro?: string | null; destino?: string | null; provedor?: string | null; registros?: Registro[] };

/* O caminho em cada site e o detalhe que mais faz errar. */
const SITES: Record<string, { nome: string; link?: string; caminho: string[]; nota: string }> = {
  registro: { nome: 'Registro.br', link: 'https://registro.br/painel/', caminho: ['Painel', 'Seu domínio', 'Configurar zona DNS', 'Nova entrada'], nota: 'Não aparece “Configurar zona DNS”? Entre em “Configurar endereçamento” e ligue o “Modo avançado”. No nome @, deixe o campo vazio.' },
  cloudflare: { nome: 'Cloudflare', link: 'https://dash.cloudflare.com/', caminho: ['Seu domínio', 'DNS', 'Registros', 'Adicionar registro'], nota: 'Deixe a nuvem cinza (“Somente DNS”). Com a nuvem laranja o domínio não conecta.' },
  hostinger: { nome: 'Hostinger', link: 'https://hpanel.hostinger.com/domains', caminho: ['Domínios', 'Gerenciar', 'DNS / Nameservers', 'Adicionar registro'], nota: 'Se já houver um registro com o mesmo nome e tipo, apague antes de criar o novo.' },
  godaddy: { nome: 'GoDaddy', link: 'https://dcc.godaddy.com/', caminho: ['Seu domínio', 'DNS', 'Adicionar novo registro'], nota: 'Se já houver um registro com o mesmo nome e tipo, apague antes de criar o novo.' },
  outro: { nome: 'Outro site', caminho: ['Site onde o domínio foi comprado', 'DNS ou Zona DNS', 'Adicionar registro'], nota: 'Domínio de escola ou universidade costuma ser cuidado pela TI. Mande os registros para ela.' },
};
const lista = (r: Registro) => (Array.isArray(r.esperado) ? r.esperado : [r.esperado]).filter(Boolean);
/* Um A com dois endereços são dois registros para criar. */
const sobra = (r: Registro) => !lista(r).length && !!r.encontrado?.length;
const linhas = (rs: Registro[]) => rs.filter((r) => !sobra(r)).flatMap((r) => (lista(r).length ? lista(r) : ['']).map((valor) => ({ ...r, valor, curto: r.nomeRelativo || r.nome })));

function Copiavel({ rotulo, valor, className }: { rotulo: string; valor: string; className?: string }) {
  const [foi, setFoi] = useState(false);
  const copiar = async () => { try { await navigator.clipboard.writeText(valor); setFoi(true); setTimeout(() => setFoi(false), 1600); } catch { toast.error('Não deu para copiar. Selecione o texto.'); } };
  return <button type="button" aria-label={`Copiar ${rotulo.toLowerCase()}: ${valor}`} onClick={copiar} className={cn('group flex min-h-14 min-w-0 items-center gap-3 rounded-xl bg-secondary/60 px-3.5 py-2 text-left outline-ring transition-colors hover:bg-secondary focus-visible:outline-3', className)}>
    <span className="min-w-0 flex-1"><span className="block text-[13px] leading-tight text-muted-foreground">{rotulo}</span><span className="block font-mono text-[15px] leading-snug font-medium [overflow-wrap:anywhere]">{valor}</span></span>
    {foi ? <Check aria-hidden className="size-4.5 shrink-0 text-[#17653f]" /> : <Copy aria-hidden className="size-4.5 shrink-0 text-muted-foreground group-hover:text-foreground" />}</button>;
}

function Passo({ n, titulo, feito, fim, children, acao }: { n: number; titulo: string; feito?: boolean; fim?: boolean; children: ReactNode; acao?: ReactNode }) {
  return <li className="relative grid grid-cols-[2.5rem_minmax(0,1fr)]! gap-x-4 pb-9 last:pb-0 sm:gap-x-5">
    {!fim && <span aria-hidden className={cn('absolute top-11 bottom-1 left-[1.2rem] w-0.5 rounded-full transition-colors', feito ? 'bg-[#17653f]' : 'bg-border')} />}
    <span className={cn('grid size-10 place-items-center rounded-full font-titulo text-lg font-semibold transition-colors', feito ? 'bg-[#17653f] text-white' : 'bg-ev text-ev-tinta')}>{feito ? <Check aria-label="Feito" className="size-5" /> : n}</span>
    <div className="min-w-0"><div className="mb-4 flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-2"><h3 className="text-xl">{titulo}</h3>{acao}</div>{children}</div></li>;
}

/* O domínio de um lado, o evento do outro. A luz só corre inteira quando os dois se acham. */
function Ligacao({ dominio, pronto, procurando }: { dominio: string; pronto: boolean; procurando: boolean }) {
  const { evento: e } = useEvento();
  const caixa = useRef<HTMLDivElement>(null), de = useRef<HTMLSpanElement>(null), ate = useRef<HTMLSpanElement>(null);
  const cor = corDeTela(e.cor);
  return <div ref={caixa} className="relative isolate overflow-hidden rounded-3xl bg-[color-mix(in_srgb,var(--ev)_10%,white)] px-5 py-7 sm:px-9">
    <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_4.5rem]! items-center gap-y-4">
      <span ref={de} className="z-10 grid size-18 place-items-center rounded-full bg-white text-(--ev-forte) shadow-md">{pronto ? <Lock aria-hidden className="size-7" /> : <Globe aria-hidden className="size-8" />}</span>
      <span role="status" className="z-10 mx-auto flex items-center max-sm:order-last max-sm:col-span-3 gap-2.5 rounded-full bg-white px-4 py-2 text-center text-[15px] font-semibold shadow-sm">{pronto ? <Check aria-hidden className="size-4.5 text-[#17653f]" /> : <span aria-hidden className="relative flex size-2.5"><span className={cn('absolute inset-0 rounded-full bg-[#d98200]', procurando && 'animate-ping')} /><span className="relative size-2.5 rounded-full bg-[#d98200]" /></span>}{pronto ? 'Funcionando' : 'Falta conectar'}</span>
      <span ref={ate} className="z-10 col-start-3"><Marca nome={e.nome} cor={e.cor} logo={urlDaLogo(e.logo, e.slug)} className="size-18 rounded-full shadow-md" /></span></div>
    <AnimatedBeam containerRef={caixa} fromRef={de} toRef={ate} pathColor={pronto ? '#17653f' : cor} pathOpacity={pronto ? 0.7 : 0.18} pathWidth={3} gradientStartColor={pronto ? '#7ce0ad' : cor} gradientStopColor={pronto ? '#17653f' : cor} duration={pronto ? 2.4 : 4.5} />
    <p className="mt-5 flex flex-wrap justify-between gap-x-4 font-titulo text-lg font-semibold"><span className="[overflow-wrap:anywhere]">{dominio}</span><span className="text-(--ev-forte)">{e.sigla || e.nome}</span></p>
  </div>;
}

function Registros({ rs }: { rs: Registro[] }) {
  return <ul className="grid gap-3">{rs.filter((r) => sobra(r) && r.situacao !== 'ok').map((r) => <li key={r.tipo} data-apagar={r.tipo} className="flex gap-3 rounded-2xl bg-[#fdeccd] p-4 text-[#5a3100]"><Trash2 aria-hidden className="mt-0.5 size-5 shrink-0" /><span className="min-w-0"><b className="font-semibold">Apague o registro {r.tipo} de nome {r.nomeRelativo || r.nome}</b><span className="mt-0.5 block font-mono text-sm [overflow-wrap:anywhere]">{r.encontrado?.join(', ')}</span></span></li>)}
    {linhas(rs).map((r) => { const ok = r.situacao === 'ok', outro = r.situacao === 'diferente'; return (
    <li key={r.tipo + r.curto + r.valor} data-registro={r.tipo} className={cn('registros rounded-2xl border bg-white p-2 transition-colors', ok && 'border-[#17653f]/50 bg-[#f3faf6]', outro && 'border-[#d98200]/60')}>
      <div className="flex items-center gap-3 px-2 pt-1 pb-2.5"><b className="rounded-lg bg-[#141b2b] px-2.5 py-1 font-mono text-sm font-semibold text-white">{r.tipo}</b><span className="min-w-0 text-[15px] leading-tight">{r.tipo === 'TXT' ? 'Prova que é seu' : 'Leva ao evento'}</span>
        <span className={cn('ml-auto flex shrink-0 items-center gap-1.5 text-[15px] font-semibold', ok ? 'text-[#17653f]' : outro ? 'text-[#8a4b00]' : 'text-muted-foreground')}>{ok ? <Check aria-hidden className="size-4.5" /> : outro ? <TriangleAlert aria-hidden className="size-4.5" /> : null}{ok ? 'Encontrado' : outro ? 'Diferente' : 'Falta'}</span></div>
      {!ok && <div className="grid gap-2 sm:grid-cols-[minmax(0,0.42fr)_minmax(0,1fr)]!"><Copiavel rotulo="Nome" valor={r.curto} />{r.valor ? <Copiavel rotulo="Valor" valor={r.valor} /> : <p className="flex min-h-14 items-center rounded-xl bg-[#fdeccd] px-3.5 text-[15px] text-[#5a3100]">Aparece aqui quando a plataforma estiver no ar</p>}</div>}
      {outro && !!r.encontrado?.length && <p className="px-2 pt-2.5 pb-1 text-[15px] text-[#6f3c00]">Hoje está em <b className="font-mono font-medium [overflow-wrap:anywhere]">{r.encontrado.join(', ')}</b>. {r.tipo === 'TXT' ? 'Crie mais um com o valor acima.' : 'Apague esse registro e crie o de cima.'}</p>}
    </li>); })}</ul>;
}

export function Endereco() {
  const { evento: e, ev, recarregar } = useEvento();
  const { dados: d, erro, recarregar: ler, setDados } = useDados(() => ev.get<Resposta>('/org/dominio'), [ev]);
  const [novo, setNovo] = useState('');
  const [site, setSite] = useState('');
  const [falha, setFalha] = useState('');
  const [indo, setIndo] = useState(false);
  const [tirar, setTirar] = useState(false);
  const parado = useReducedMotion();
  const dono = e.papel === 'dono';
  const pronto = d?.situacao === 'conferido';
  const vigiar = !!d?.dominio && dono && !pronto && d.destino !== null && !EXEMPLO;
  const conferir = useCallback(async (quieto?: boolean) => {
    if (!quieto) { setIndo(true); setFalha(''); }
    try {
      const n = await ev.post<Resposta>('/org/dominio/conferir');
      setDados((x) => ({ ...n, provedor: n.provedor || x?.provedor, registros: n.registros?.length ? n.registros : x?.registros }));
      if (n.situacao === 'conferido') { toast.success('Domínio funcionando'); recarregar(); }
      else if (!quieto) toast(n.registros?.some((r) => r.situacao === 'ok') ? 'Já achamos um. Falta o outro.' : 'Ainda não apareceu. Continuamos conferindo.');
    } catch (x) { if (!quieto) setFalha(mensagem(x)); } finally { if (!quieto) setIndo(false); }
  }, [ev, recarregar, setDados]);
  useEffect(() => {
    if (!vigiar) return;
    const olhar = () => { if (!document.hidden) conferir(true); };
    olhar();
    const t = setInterval(olhar, 30_000);
    return () => clearInterval(t);
  }, [vigiar, conferir, d?.dominio]);
  if (erro) return <Falhou erro={erro} denovo={ler} />;
  if (!d) return <Abrindo />;
  const fixo = EXEMPLO ? `https://connect.exemplo.br${e.urlCaminho}` : new URL(e.urlCaminho, location.origin).href;
  const rs = d.registros || [], qual = site || d.provedor || '', S = SITES[qual];
  const guardar = async () => { setIndo(true); setFalha(''); try { setDados(await ev.put<Resposta>('/org/dominio', { dominio: novo.trim().toLowerCase() })); } catch (x) { setFalha(mensagem(x)); } finally { setIndo(false); } };
  const recado = [`Olá! Para o site do evento ${e.nome} abrir em ${d.dominio}, preciso destes registros no DNS:`, '', ...linhas(rs).filter((r) => r.valor).map((r) => `Tipo: ${r.tipo}\nNome: ${r.curto}  (completo: ${r.tipo === 'TXT' ? `_evento.${d.dominio}` : d.dominio})\nValor: ${r.valor}\nTTL: 3600\n`), 'Se já existir um registro A, AAAA ou CNAME com o mesmo nome, ele precisa sair. O certificado HTTPS é emitido sozinho depois.'].join('\n');
  return <>
    <h2 className="sr-only">Endereço na internet</h2>
    <div className="flex items-center gap-2 rounded-2xl bg-secondary/70 p-1.5 pl-4"><b className="min-w-0 flex-1 truncate font-medium">{enderecoCurto(fixo)}</b><BotaoCopiar texto={fixo} className="bg-white">Copiar</BotaoCopiar></div>
    <h3 className="mt-9 mb-3 text-xl">Domínio próprio</h3>
    {!d.dominio ? (!dono ? <p>Só quem criou o evento pode ligar um domínio próprio.</p> : <form className="rounded-3xl bg-secondary/60 p-4 sm:p-5" onSubmit={(x) => { x.preventDefault(); guardar(); }}>
      <DominioProprio valor={novo} mudar={setNovo} sugestao={`${e.slug.replace(/-/g, '').slice(0, 24)}.com.br`} />
      <Button size="lg" disabled={indo || !dominioValido(novo.trim())} className="mt-4 h-13 rounded-full px-8 text-base font-semibold">Conectar<ArrowRight /></Button></form>) : <>
      <Ligacao dominio={d.dominio} pronto={pronto} procurando={vigiar} />
      {pronto ? <motion.div initial={parado ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-6 flex flex-wrap items-center gap-2.5"><Button asChild size="lg" className="h-12 rounded-full px-6 text-base"><a href={`https://${d.dominio}`} target="_blank" rel="noopener">Abrir {d.dominio}<ExternalLink /></a></Button><BotaoCopiar texto={`https://${d.dominio}`} className="h-12 rounded-full bg-white px-6">Copiar</BotaoCopiar></motion.div>
        : <ol className="mt-9">
          <Passo n={1} titulo="Abra o DNS do domínio" feito={rs.some((r) => r.situacao === 'ok')}>
            <div role="radiogroup" aria-label="Onde o domínio está" className="mb-4 flex flex-wrap gap-2">{Object.entries(SITES).map(([k, x]) => <button key={k} type="button" role="radio" aria-checked={qual === k} onClick={() => setSite(k)} className="flex h-11 items-center gap-2 rounded-full bg-secondary/70 px-4.5 font-medium outline-ring transition-colors hover:bg-secondary focus-visible:outline-3 aria-checked:bg-[#141b2b] aria-checked:text-white">{x.nome}{d.provedor === k && k !== 'outro' && <Check aria-label="É aqui que o domínio está" className="size-4" />}</button>)}</div>
            {S ? <motion.div key={qual} initial={parado ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl bg-secondary/60 p-4">
              <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[17px]">{S.caminho.map((c, i) => <li key={c} className="flex items-center gap-1.5">{i > 0 && <ChevronRight aria-hidden className="size-4 text-muted-foreground" />}<b className="font-semibold">{c}</b></li>)}</ol>
              <p className="mt-2 text-[15px] text-muted-foreground">{S.nota}</p>
              {S.link && <Button asChild variant="outline" className="mt-3 h-11 rounded-full bg-white px-5"><a href={S.link} target="_blank" rel="noopener noreferrer">Abrir {S.nome}<ExternalLink /></a></Button>}</motion.div>
              : <p className="text-muted-foreground">Escolha onde o domínio foi comprado.</p>}
          </Passo>
          <Passo n={2} titulo={linhas(rs).length === 1 ? 'Crie este registro' : `Crie estes ${linhas(rs).length} registros`} feito={rs.length > 0 && rs.every((r) => r.situacao === 'ok')} acao={d.destino !== null && <BotaoCopiar texto={recado} variant="outline" className="h-10 rounded-full bg-white px-4">Copiar para a TI</BotaoCopiar>}>
            <Registros rs={rs} />
            <p className="mt-3 text-[15px] text-muted-foreground">Se pedir TTL, use 3600 ou deixe no automático. Não mexa nos registros de e-mail (MX).</p>
          </Passo>
          <Passo n={3} titulo="Espere conectar" fim>
            <p className="text-[17px]">Costuma levar minutos, às vezes algumas horas. {vigiar && 'Conferimos a cada 30 segundos enquanto esta página estiver aberta. '}O cadeado (HTTPS) entra sozinho.</p>
            {dono && <Button data-conferir disabled={indo} className="mt-4 h-12 rounded-full px-6 text-base" onClick={() => conferir()}>{indo ? 'Conferindo…' : 'Conferir agora'}</Button>}
          </Passo></ol>}
      {dono && <Button variant="ghost" className="mt-7 -ml-3 text-destructive hover:text-destructive" onClick={() => setTirar(true)}>Parar de usar este domínio</Button>}</>}
    <p role="alert" className="mt-3 font-medium text-destructive empty:hidden">{falha}</p>
    <Confirmar aberto={tirar} fechar={() => setTirar(false)} titulo="Parar de usar o domínio?" acao="Parar de usar" perigo fazer={async () => { await ev.del('/org/dominio'); setDados({ dominio: null }); setSite(''); await recarregar(); }}>Links e QRs com <b>{d.dominio}</b> deixam de abrir. O endereço {e.urlCaminho} continua.</Confirmar>
  </>;
}
