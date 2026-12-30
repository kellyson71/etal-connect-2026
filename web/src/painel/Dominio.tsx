/* Domínio próprio, do nome comprado até o evento abrir nele: onde entrar, o que criar e o que já foi encontrado.
   A página confere sozinha enquanto está aberta. */
import { ArrowRight, Check, Copy, ExternalLink, Globe, Lock, Pencil, Server, Undo2, Trash2, TriangleAlert } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { AnimatedBeam } from '@/components/bits/AnimatedBeam';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { GuiaDns } from './GuiaDns';
import { Button } from '@/components/ui/button';
import { corDeTela } from '@/lib/cor';
import { guarda, irPara, PAINEL } from '@/lib/rota';
import { api, EXEMPLO, enderecoCurto, mensagem, useDados } from '@/lib/api';
import { Marca, urlDaLogo } from '@/lib/marca';
import { copiarTexto } from '@/lib/copiar';
import { cn } from '@/lib/utils';
import { useEvento, useSujo } from './App';
import { DominioProprio, dominioValido } from './Identidade';
import { NomeDoEndereco, useLivre } from './NomeDoEndereco';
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
  const copiar = async () => { if (!(await copiarTexto(valor))) return void toast.error('Não deu para copiar. Selecione o texto.'); setFoi(true); setTimeout(() => setFoi(false), 1600); };
  return <button type="button" aria-label={`Copiar ${rotulo.toLowerCase()}: ${valor}`} onClick={copiar} className={cn('group flex min-h-14 min-w-0 items-center gap-3 rounded-xl bg-secondary/60 px-3.5 py-2 text-left outline-ring transition-colors hover:bg-secondary focus-visible:outline-3', className)}>
    <span className="min-w-0 flex-1"><span className="block text-[13px] leading-tight text-muted-foreground">{rotulo}</span><span className="block font-mono text-[15px] leading-snug font-medium [overflow-wrap:anywhere]">{valor}</span></span>
    {foi ? <Check aria-hidden className="size-4.5 shrink-0 text-[#17653f]" /> : <Copy aria-hidden className="size-4.5 shrink-0 text-muted-foreground group-hover:text-foreground" />}</button>;
}

function Passo({ n, titulo, feito, fim, children, acao }: { n: number; titulo: string; feito?: boolean; fim?: boolean; children: ReactNode; acao?: ReactNode }) {
  return <li className="relative grid grid-cols-[2rem_minmax(0,1fr)]! gap-x-2 sm:grid-cols-[2.5rem_minmax(0,1fr)]! pb-9 last:pb-0 sm:gap-x-5">
    {!fim && <span aria-hidden className={cn('absolute top-11 bottom-1 left-[.95rem] sm:left-[1.2rem] w-0.5 rounded-full transition-colors', feito ? 'bg-[#17653f]' : 'bg-border')} />}
    <span className={cn('grid size-8 sm:size-10 place-items-center rounded-full font-titulo text-lg font-semibold transition-colors', feito ? 'bg-[#17653f] text-white' : 'bg-ev text-ev-tinta')}>{feito ? <Check aria-label="Feito" className="size-5" /> : n}</span>
    <div className="min-w-0"><div className="mb-4 flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-2"><h3 className="text-xl">{titulo}</h3>{acao}</div>{children}</div></li>;
}

function Ligacao({ dominio, pronto, rs }: { dominio: string; pronto: boolean; rs: Registro[] }) {
  const { evento: e } = useEvento();
  const caixa = useRef<HTMLDivElement>(null), de = useRef<HTMLSpanElement>(null);
  const dns = useRef<HTMLSpanElement>(null), ate = useRef<HTMLSpanElement>(null);
  const parado = useReducedMotion();
  const cor = corDeTela(e.cor);
  const registros = linhas(rs);
  const achados = registros.filter((r) => r.situacao === 'ok' || (r.valor && r.encontrado?.includes(r.valor))).length;
  const aceso = pronto || achados > 0;
  const ponto = 'relative z-10 grid size-14 place-items-center rounded-full bg-white shadow-md transition-colors sm:size-18';
  const trecho = (a: typeof de, b: typeof de, ligado: boolean, atraso: number) =>
    <AnimatedBeam key={atraso + '-' + String(ligado) + achados} containerRef={caixa} fromRef={a} toRef={b} pathWidth={4}
      pathColor={pronto ? '#17653f' : cor} pathOpacity={ligado ? 0.75 : 0.14}
      gradientStartColor={ligado ? '#94ebc1' : 'transparent'} gradientStopColor={ligado ? '#17653f' : 'transparent'}
      duration={1.15} delay={atraso} repeat={0} />;
  return <div className="rounded-3xl bg-[color-mix(in_srgb,var(--ev)_9%,white)] px-4 py-6 sm:px-8">
    <div ref={caixa} className="relative isolate flex items-center justify-between">
      <span ref={de} className={cn(ponto, 'text-(--ev-forte)')}>{pronto ? <Lock aria-hidden /> : <Globe aria-hidden />}</span>
      <span ref={dns} className={cn(ponto, aceso ? 'bg-[#17653f]! text-white' : 'text-muted-foreground')}>
        <Server aria-hidden className="size-6" />
        <span className="absolute inset-0 rounded-full">
          <svg className="size-full -rotate-90" viewBox="0 0 64 64" aria-hidden>
            <motion.circle cx="32" cy="32" r="30" stroke={aceso ? '#76dcab' : 'transparent'} strokeWidth="3" fill="none"
              initial={false} animate={{ pathLength: pronto ? 1 : achados / Math.max(1, registros.length) }} transition={{ duration: parado ? 0 : 0.45 }} />
          </svg>
        </span>
      </span>
      <span ref={ate} className={cn(ponto, !pronto && 'grayscale', pronto && 'ring-4 ring-[#17653f]')}>
        <Marca nome={e.nome} cor={e.cor} logo={urlDaLogo(e.logo, e.slug)} className="size-full rounded-full" />
      </span>
      {trecho(de, dns, aceso, 0)}{trecho(dns, ate, pronto, 0.35)}
    </div>
    <div className="mt-3 grid grid-cols-[1fr_auto_1fr]! gap-3 text-sm font-semibold [overflow-wrap:anywhere] sm:text-base">
      <span>{dominio}</span><span>DNS</span><span className="text-right">{e.sigla || e.nome}</span>
    </div>
    <p role="status" className="mx-auto mt-4 flex w-fit items-center gap-2 rounded-full bg-white px-4 py-2 text-center text-sm font-semibold shadow-sm">
      {pronto ? <><Check className="size-4 text-[#17653f]" />Funcionando</> : registros.length ? `${achados} de ${registros.length} no DNS` : 'Aguardando DNS'}
    </p>
  </div>;
}

function Registros({ rs }: { rs: Registro[] }) {
  return <ul className="grid gap-3 [overflow-wrap:anywhere]">{rs.filter((r) => sobra(r) && r.situacao !== 'ok').map((r) => <li key={r.tipo} data-apagar={r.tipo} className="flex gap-3 rounded-2xl bg-[#fdeccd] p-4 text-[#5a3100]"><Trash2 aria-hidden className="mt-0.5 size-5 shrink-0" /><span className="min-w-0"><b className="font-semibold">Apague o registro {r.tipo} de nome {r.nomeRelativo || r.nome}</b><span className="mt-0.5 block font-mono text-sm [overflow-wrap:anywhere]">{r.encontrado?.join(', ')}</span></span></li>)}
    {linhas(rs).map((r) => { const ok = r.situacao === 'ok', outro = r.situacao === 'diferente'; return (
    <li key={r.tipo + r.curto + r.valor} data-registro={r.tipo} className={cn('registros rounded-2xl border bg-white p-2 transition-colors', ok && 'border-[#17653f]/50 bg-[#f3faf6]', outro && 'border-[#d98200]/60')}>
      <div className="flex flex-wrap items-center gap-2 px-2 pt-1 pb-2.5"><b className="rounded-lg bg-[#141b2b] px-2.5 py-1 font-mono text-sm font-semibold text-white">{r.tipo}</b><span className="min-w-0 text-[15px] leading-tight">{r.tipo === 'TXT' ? 'Prova que é seu' : 'Leva ao evento'}</span>
        <span className={cn('ml-auto flex shrink-0 items-center gap-1.5 text-[15px] font-semibold', ok ? 'text-[#17653f]' : outro ? 'text-[#8a4b00]' : 'text-muted-foreground')}>{ok ? <Check aria-hidden className="size-4.5" /> : outro ? <TriangleAlert aria-hidden className="size-4.5" /> : null}{ok ? 'Encontrado' : outro ? 'Diferente' : 'Falta'}</span></div>
      {!ok && <div className="grid gap-2 sm:grid-cols-[minmax(0,0.42fr)_minmax(0,1fr)]!"><Copiavel rotulo="Nome" valor={r.curto} />{r.valor ? <Copiavel rotulo="Valor" valor={r.valor} /> : <p className="flex min-h-14 items-center rounded-xl bg-[#fdeccd] px-3.5 text-[15px] text-[#5a3100]">Falta configurar o endereço da plataforma no servidor</p>}</div>}
      {outro && !!r.encontrado?.length && <p className="px-2 pt-2.5 pb-1 text-[15px] text-[#6f3c00]">Hoje está em <b className="font-mono font-medium [overflow-wrap:anywhere]">{r.encontrado.join(', ')}</b>. {r.tipo === 'TXT' ? 'Crie mais um com o valor acima.' : 'Apague esse registro e crie o de cima.'}</p>}
    </li>); })}</ul>;
}

/* Subdomínio ou link do site: quem criou o evento escolhe o nome. */
function Gratis({ fixo, base }: { fixo: string; base: string | null }) {
  const { evento: e } = useEvento();
  const [nome, setNome] = useState(e.slug);
  const [indo, setIndo] = useState(false);
  const [avisar, setAvisar] = useState(false);
  const [falha, setFalha] = useState('');
  const mudou = nome !== e.slug;
  const livre = useLivre(mudou ? nome : '');
  const pode = e.papel === 'dono' && !e.padrao && !EXEMPLO;
  const campo = useRef<HTMLFormElement>(null);
  const editar = () => { const i = campo.current?.querySelector('input'); i?.focus(); i?.select(); };
  const salvar = async () => {
    setIndo(true); setFalha('');
    try {
      const n = await api.patch<{ slug: string }>(`/eventos/${e.slug}`, { slug: nome });
      guarda.sujo = false;
      toast.success('Endereço trocado');
      irPara(`${PAINEL}/${n.slug}/ajustes?ir=endereco`);
      return true;
    } catch (x) { setFalha(mensagem(x)); return false; } finally { setIndo(false); }
  };
  useSujo(mudou && !indo);
  if (e.padrao) return <div className="flex items-center gap-2 rounded-2xl bg-secondary/70 p-2 pl-4"><b className="min-w-0 flex-1 font-medium [overflow-wrap:anywhere]">{enderecoCurto(fixo)}</b><BotaoCopiar texto={fixo} className="bg-white">Copiar</BotaoCopiar></div>;
  return <form ref={campo} onSubmit={(x) => { x.preventDefault(); if (!mudou || !livre?.ok || indo) return; if (e.situacao === 'rascunho') void salvar(); else setAvisar(true); }}>
    <NomeDoEndereco valor={nome} mudar={setNome} base={base} livre={livre} desligado={!pode || indo} className={pode ? 'border-2 bg-white' : 'bg-secondary/70'}>
      {mudou ? <Button disabled={!livre?.ok || indo} className="h-11 rounded-full px-5 text-base">{indo ? 'Trocando…' : 'Trocar'}</Button> : <>{pode && <Button type="button" variant="ghost" className="h-11 rounded-full px-4 text-base max-sm:px-3" onClick={editar}><Pencil /><span className="max-sm:sr-only">Trocar</span></Button>}<BotaoCopiar texto={fixo} className="h-11 rounded-full bg-white px-4 max-sm:px-3"><span className="max-sm:sr-only">Copiar</span></BotaoCopiar></>}
    </NomeDoEndereco>
    <p role="alert" className="mt-3 font-medium text-destructive empty:hidden">{falha}</p>
    <Confirmar aberto={avisar} fechar={() => setAvisar(false)} titulo="Trocar o endereço?" acao="Trocar" fazer={async () => { await salvar(); }}>Links e QRs já divulgados com <b>{e.slug}</b> deixam de abrir.</Confirmar>
  </form>;
}

export function Endereco() {
  const { evento: e, ev, base, recarregar } = useEvento();
  const { dados: d, erro, recarregar: ler, setDados } = useDados(() => ev.get<Resposta>('/org/dominio'), [ev]);
  const [novo, setNovo] = useState('');
  const [provedor, setProvedor] = useState('');
  const [destino, setDestino] = useState<'subdominio' | 'caminho'>('subdominio');
  const [falha, setFalha] = useState('');
  const [indo, setIndo] = useState(false);
  const [tirar, setTirar] = useState(false);
  const [escolheu, setEscolheu] = useState(false);
  const [desfazer, setDesfazer] = useState<string | null>(null);
  const geracao = useRef(0);
  const conferindo = useRef(false);
  const parado = useReducedMotion();
  const dono = e.papel === 'dono';
  const pronto = d?.situacao === 'conferido';
  const proprio = !!d?.dominio || escolheu;
  const vigiar = !!d?.dominio && dono && !pronto && d.destino !== null && !EXEMPLO;
  const conferir = useCallback(async (quieto = false) => {
    if (conferindo.current) return;
    conferindo.current = true;
    const vez = geracao.current;
    if (!quieto) { setIndo(true); setFalha(''); }
    try {
      const n = await ev.post<Resposta>('/org/dominio/conferir');
      if (vez !== geracao.current) return;
      setDados((x) => ({ ...n, provedor: n.provedor || x?.provedor, registros: n.registros?.length ? n.registros : x?.registros }));
      if (n.situacao === 'conferido') { toast.success('Domínio funcionando'); recarregar(); }
      else if (!quieto) toast(n.erro || 'Ainda falta conectar.');
    } catch (x) { if (!quieto) setFalha(mensagem(x)); }
    finally { conferindo.current = false; if (!quieto) setIndo(false); }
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
  const noSite = !base || e.padrao || e.link === 'caminho';
  const site = new URL(fixo).origin, curto = e.padrao ? fixo : `${site}/${e.slug}/`;
  const gratis = noSite ? curto : `${new URL(fixo).protocol}//${e.slug}.${base}/`;
  const usar = async (link: 'subdominio' | 'caminho') => {
    if (link === (noSite ? 'caminho' : 'subdominio') || !dono) return;
    setIndo(true);
    try { await api.patch(`/eventos/${e.slug}`, { link }); await recarregar(); } catch (x) { setFalha(mensagem(x)); } finally { setIndo(false); }
  };
  const rs = d.registros || [], dnsCerto = rs.length > 0 && rs.every((r) => r.situacao === 'ok');
  const qual = provedor || d.provedor || '', S = SITES[qual];
  const guardar = async (dominio: string) => {
    setIndo(true); setFalha(''); geracao.current++;
    try {
      const dados = await ev.put<Resposta>('/org/dominio', { dominio: dominio.trim().toLowerCase() });
      setDados(dados); setEscolheu(true); setDesfazer(null);
      if (desfazer && !EXEMPLO) toast('Confira o novo valor do TXT.');
      await recarregar();
    } catch (x) { setFalha(mensagem(x)); } finally { setIndo(false); }
  };
  const remover = async () => {
    setIndo(true); setFalha(''); geracao.current++;
    try {
      await ev.del('/org/dominio');
      setDesfazer(pronto ? null : d.dominio);
      setDados({ dominio: null }); setProvedor(''); setEscolheu(false); setNovo('');
      await recarregar();
    } finally { setIndo(false); }
  };
  const escolher = (valor: string) => {
    if (!valor || indo) return;
    setFalha('');
    if (valor === 'proprio') { setDesfazer(null); setEscolheu(true); return; }
    const link = valor as 'subdominio' | 'caminho';
    if (!d.dominio) { setEscolheu(false); void usar(link); }
    else if (pronto) { setDestino(link); setTirar(true); }
    else remover().then(() => usar(link)).catch((x) => setFalha(mensagem(x)));
  };
  const opcoes: [string, string, ReactNode][] = [
    ...(base && !e.padrao ? [['subdominio', 'Subdomínio', <><b className="font-semibold">evento</b>.site.com</>] as [string, string, ReactNode]] : []),
    ['caminho', 'Link do site', e.padrao ? enderecoCurto(fixo) : <>site.com/<b className="font-semibold">evento</b></>],
    ['proprio', 'Domínio próprio', <b className="font-semibold">evento.com.br</b>],
  ];
  const recado = [`Olá! Para o site do evento ${e.nome} abrir em ${d.dominio}, preciso destes registros no DNS:`, '', ...linhas(rs).filter((r) => r.valor).map((r) => `Tipo: ${r.tipo}\nNome: ${r.curto}  (completo: ${r.nome})\nValor: ${r.valor}\nTTL: 3600\n`), 'Se já existir um registro A, AAAA ou CNAME com o mesmo nome, ele precisa sair. O certificado HTTPS é emitido sozinho depois.'].join('\n');
  return <>
    <h2 className="sr-only">Endereço na internet</h2>
    <ToggleGroup type="single" value={proprio ? 'proprio' : noSite ? 'caminho' : 'subdominio'} onValueChange={escolher} disabled={indo || !dono}
      aria-label="Endereço na internet" spacing={2} className={cn('mb-5 grid w-full gap-2 sm:grid-cols-2!', base && !e.padrao && 'sm:grid-cols-3!')}>
      {opcoes.map(([k, t, exemplo]) =>
        <ToggleGroupItem key={k} value={k} className="group/op h-auto min-w-0 flex-col items-start gap-0.5 rounded-2xl! bg-secondary/70 px-4.5 py-3 text-left data-[state=on]:bg-ev data-[state=on]:text-ev-tinta"><b className="text-base font-semibold">{t}</b><span className="w-full truncate text-sm font-normal text-muted-foreground group-data-[state=on]/op:text-ev-tinta">{exemplo}</span></ToggleGroupItem>)}
    </ToggleGroup>
    {!proprio ? <>
      <Gratis fixo={gratis} base={noSite ? null : base} />
      {!!desfazer && <div role="status" className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">Domínio próprio desligado
        <Button disabled={indo} variant="outline" className="rounded-full" onClick={() => guardar(desfazer)}><Undo2 />Desfazer</Button></div>}
    </> : !d.dominio ? (!dono ? <p>Só quem criou o evento pode ligar um domínio próprio.</p> : <form className="rounded-3xl bg-secondary/60 p-4 sm:p-5" onSubmit={(x) => { x.preventDefault(); guardar(novo); }}>
      <DominioProprio valor={novo} mudar={setNovo} sugestao={`${e.slug.replace(/-/g, '').slice(0, 24)}.com.br`} />
      <Button size="lg" disabled={indo || !dominioValido(novo.trim())} className="mt-4 h-13 rounded-full px-8 text-base font-semibold">Conectar<ArrowRight /></Button></form>) : <>
      <Ligacao dominio={d.dominio} pronto={pronto} rs={rs} />
      {pronto ? <motion.div initial={parado ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-6 flex flex-wrap items-center gap-2.5"><Button asChild size="lg" className="h-12 max-w-full rounded-full px-6 text-base"><a href={`https://${d.dominio}`} target="_blank" rel="noopener"><span className="truncate">Abrir {d.dominio}</span><ExternalLink /></a></Button><BotaoCopiar texto={`https://${d.dominio}`} className="h-12 rounded-full bg-white px-6">Copiar</BotaoCopiar></motion.div>
        : <ol className="mt-9">
          <Passo n={1} titulo="Abra o DNS do domínio" feito={rs.some((r) => r.situacao === 'ok')}>
            <div role="group" aria-label="Onde o domínio está" className="mb-4 flex flex-wrap gap-2">{Object.entries(SITES).map(([k, x]) => <button key={k} type="button" aria-pressed={qual === k} onClick={() => setProvedor(k)} className="flex h-11 items-center gap-2 rounded-full bg-secondary/70 px-4.5 font-medium outline-ring transition-colors hover:bg-secondary focus-visible:outline-3 aria-pressed:bg-[#141b2b] aria-pressed:text-white">{x.nome}{d.provedor === k && k !== 'outro' && <Check aria-label="É aqui que o domínio está" className="size-4" />}</button>)}</div>
            {S && <GuiaDns key={qual} provedor={qual} site={S} dominio={d.dominio} registros={linhas(rs)} />}
          </Passo>
          <Passo n={2} titulo={linhas(rs).length === 1 ? 'Crie este registro' : `Crie estes ${linhas(rs).length} registros`} feito={dnsCerto} acao={d.destino !== null && <BotaoCopiar texto={recado} variant="outline" className="h-10 rounded-full bg-white px-4">Copiar para a TI</BotaoCopiar>}>
            <Registros rs={rs} />
            <p className="mt-3 text-[15px] text-muted-foreground">Se pedir TTL, use 3600 ou deixe no automático. Não mexa nos registros de e-mail (MX).</p>
          </Passo>
          <Passo n={3} titulo="Espere conectar" fim>
            <p className="text-[17px]">{dnsCerto && d.erro ? d.erro : vigiar ? 'Conferimos a cada 30 segundos.' : d.destino === null ? 'O destino ainda não foi configurado.' : 'O DNS pode levar algumas horas.'}</p>
            {dono && <Button data-conferir disabled={indo} className="mt-4 h-12 rounded-full px-6 text-base" onClick={() => conferir()}>{indo ? 'Conferindo…' : 'Conferir agora'}</Button>}
          </Passo></ol>}
      </>}
    <p role="alert" className="mt-3 font-medium text-destructive [overflow-wrap:anywhere] empty:hidden">{falha}</p>
    <Confirmar aberto={tirar} fechar={() => setTirar(false)} titulo="Parar de usar o domínio?" acao="Parar de usar" perigo fazer={async () => { await remover(); await usar(destino); }}>Links e QRs com <b>{d.dominio}</b> deixam de abrir. O endereço {enderecoCurto(fixo)} continua.</Confirmar>
  </>;
}
