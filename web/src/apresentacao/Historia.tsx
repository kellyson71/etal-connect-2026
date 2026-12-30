/* A página é a história de um crachá: em branco, preenchido pela conta da faculdade, com a cara do evento e lido na porta.
   Um palco só fica preso na tela. A rolagem troca a cena e o cordão muda de lado. */
import { Check } from 'lucide-react';
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import Counter from '@/components/bits/Counter';
import PillNav from '@/components/bits/PillNav';
import SplitText from '@/components/bits/SplitText';
import { baixar, CrachaVivo, type Arte } from '@/components/CrachaVivo';
import { Iphone } from '@/components/ui/iphone';
import DotGrid from '@/components/bits/DotGrid';
import ShapeGrid from '@/components/bits/ShapeGrid';
import { FundoVivo } from '@/components/FundoVivo';
import { Simbolo } from '@/components/Simbolo';
import { cn } from '@/lib/utils';
import { CONTAS, EVENTOS, imagem, PESSOAS, PLATAFORMA, type Conta } from './dados';
import { Logo } from './pecas';
import { Criar, GRANDE } from './App';

// Abertura, contas, um passo por evento e o QR na porta.
const PRIMEIRO_EVENTO = 2;
const PORTA = PRIMEIRO_EVENTO + EVENTOS.length;
const PASSOS = PORTA + 1;

function useLargo() {
  const [v, setV] = useState(() => matchMedia('(min-width: 1024px)').matches);
  useEffect(() => { const m = matchMedia('(min-width: 1024px)'), f = () => setV(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return v;
}
/* O texto de uma cena: entra quando ela chega e sai para dar lugar à próxima. */
function Texto({ lado, children }: { lado: 'e' | 'd'; children: ReactNode }) {
  const parado = useReducedMotion();
  const classe = cn('col-start-1 row-start-1 w-full max-lg:text-center lg:max-w-[44%]', lado === 'd' && 'lg:ml-auto');
  if (parado) return <div className={classe}>{children}</div>;
  return <motion.div initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -22, transition: { duration: 0.2 } }} transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1], delay: 0.08 }} className={classe}>{children}</motion.div>;
}
const Titulo = ({ h1, children }: { h1?: boolean; children: string }) => <SplitText tag={h1 ? 'h1' : 'h2'} text={children} splitType="words" mask delay={55} duration={0.8} from={{ yPercent: 110, opacity: 0 }} to={{ yPercent: 0, opacity: 1 }} trigger="load" textAlign="inherit" className={cn(GRANDE, 'w-full')} />;

function Contas({ conta, escolher, claro }: { conta: Conta | null; escolher: (c: Conta) => void; claro?: boolean }) {
  return <div role="group" aria-label="Entrar com" className="flex flex-wrap gap-2.5 max-lg:justify-center max-sm:gap-1.5">{CONTAS.map((c) => <button key={c.id} type="button" aria-label={c.nome} aria-pressed={c.id === conta} onClick={() => escolher(c.id)} className={cn('relative grid h-14 min-w-19 place-items-center rounded-2xl bg-white px-4 text-lg text-[#141b2b] shadow-[0_10px_26px_-16px_#23397a99] transition-[translate,box-shadow] duration-300 hover:-translate-y-1 max-sm:h-12 max-sm:min-w-0 max-sm:px-2.5 max-sm:text-sm', claro && 'h-16')}>{c.id === conta && <motion.span layoutId="conta" aria-hidden className="absolute inset-0 rounded-2xl shadow-[0_0_0_3px_#23397a]" transition={{ type: 'spring', duration: 0.5, bounce: 0.25 }} />}<Logo de={c.id} /></button>)}</div>;
}

export function Historia() {
  const trilho = useRef<HTMLElement>(null);
  const parado = useReducedMotion();
  const largo = useLargo();
  const { scrollYProgress: p } = useScroll({ target: trilho, offset: ['start start', 'end end'] });
  const [passo, setPasso] = useState(0);
  const [escolha, setEscolha] = useState<Conta | null>(null);
  const [batida, setBatida] = useState(0);
  useMotionValueEvent(p, 'change', (v) => setPasso(Math.min(PORTA, Math.max(0, Math.floor(v * PASSOS)))));

  const cena = passo < PRIMEIRO_EVENTO ? passo : passo === PORTA ? 3 : 2;
  const ev = Math.min(EVENTOS.length - 1, Math.max(0, passo - PRIMEIRO_EVENTO));
  const irAoEvento = (i: number) => {
    const alvo = trilho.current;
    if (!alvo) return;
    const percurso = alvo.clientHeight - document.documentElement.clientHeight;
    const centro = (PRIMEIRO_EVENTO + i + 0.5) / PASSOS;
    window.scrollTo({ top: alvo.offsetTop + centro * percurso, behavior: parado ? 'instant' : 'smooth' });
  };

  // Só a volta à abertura limpa a conta escolhida.
  useEffect(() => { if (cena === 0) setEscolha(null); }, [cena]);
  // A cada duas batidas alguém escaneia: o leitor acha o QR do monitor e o celular mostra a entrada confirmada.
  useEffect(() => { if (cena !== 3) { setBatida(0); return; } if (parado) { setBatida(PESSOAS.length * 2 - 1); return; } const t = setInterval(() => setBatida((x) => x + 1), 1700); return () => clearInterval(t); }, [cena, parado]);
  const lido = batida % 2 === 1, vieram = Math.ceil(batida / 2);

  const e = EVENTOS[ev];
  const conta = cena >= 2 ? e.conta : escolha ?? (cena === 1 ? 'suap' : null);
  const c = CONTAS.find((x) => x.id === conta);
  // Cada virada traz outra pessoa, na ida e na volta. A primeira é sempre a Beatriz.
  const face = conta ? `${conta}|${cena < 2 ? '' : e.nome}` : '';
  const [volta, setVolta] = useState({ face: '', n: -1 });
  if (volta.face !== face) setVolta({ face, n: face ? volta.n + 1 : -1 });
  const quem = c ? PESSOAS[Math.max(0, volta.n) % PESSOAS.length] : null;
  const usuario = quem?.nome.split(' ')[0].normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase();
  const campos = c?.campos.map(([k, v]): [string, string] => [k, k === 'E-mail' ? v.replace(/^[^@]+/, usuario!) : v]);
  const arte: Arte = { logo: e.logo, cores: e.cores, cor: e.cor, fita: e.fita, evento: e.nome, data: e.data, acima: c && cena < 2 ? c.onde : e.onde, pessoa: quem?.nome || '', foto: quem?.foto, retrato: null, campos: campos || [['', 'Entre com a sua conta']] };
  const lugar = largo ? (cena === 1 || cena === 3 ? -0.23 : 0.22) : 0;
  const alturaMovel = cena === 2 ? 'h-[min(66svh,calc(100svh-15rem))]!' : 'h-[49svh]!';
  const escura = cena >= 2;
  useEffect(() => { PESSOAS.forEach((x) => baixar(x.foto)); EVENTOS.forEach((x) => baixar(x.logo)); }, []);
  return (
    <section ref={trilho} aria-label="Como funciona" style={{ height: `${PASSOS * 78 + 100}vh` }} className="relative">
      <div className={cn('ceu sticky top-0 isolate h-svh overflow-hidden transition-colors duration-500', escura ? 'text-white' : 'text-[#141b2b]')}>
        {/* Pontos na abertura: abrem caminho para o mouse. Somem quando a cor do evento entra. */}
        <div aria-hidden className={cn('absolute inset-0 -z-10 transition-opacity duration-500 [mask-image:radial-gradient(120%_100%_at_50%_0%,#000_30%,transparent_92%)]', escura && 'opacity-0')}><DotGrid dotSize={4} gap={26} baseColor="#b3c4e4" activeColor="#23397a" proximity={150} shockRadius={260} shockStrength={3} glow={0} swell={0.9} paused={escura} intro={!parado} /></div>
        <motion.div aria-hidden initial={false} animate={{ clipPath: `circle(${escura ? 130 : 0}% at 72% 48%)` }} transition={{ duration: parado ? 0 : 1, ease: [0.65, 0, 0.35, 1] }} className="absolute inset-0 -z-10"><FundoVivo cor={e.cor} className="z-0!" /></motion.div>
        <motion.div aria-hidden initial={false} animate={{ clipPath: `circle(${cena === 3 ? 130 : 0}% at 27% 48%)` }} transition={{ duration: parado ? 0 : 1, ease: [0.65, 0, 0.35, 1] }} className="noite absolute inset-0 -z-10">
          {/* Na porta, a grade é feita de quadrados, como os módulos de um QR. */}
          {cena === 3 && <ShapeGrid shape="tile" cellSize={46} direction="none" speed={0} lineColor="#ffffff12" hoverColor="#8fb0ee" hoverFillColor="#5f86d8" fillOpacity={0.35} trail={0.6} glow={0} twinkle={parado ? 0 : 0.35} fade={0.35} backgroundColor="transparent" className="absolute! inset-0" />}</motion.div>

        <span role="status" className="sr-only">{cena !== 3 && quem && `Crachá de ${quem.nome} para ${e.nome}`}</span>
        <motion.div initial={false} animate={{ y: cena === 3 ? '-115%' : '0%' }} transition={{ duration: parado ? 0 : 0.8, ease: [0.65, 0, 0.35, 1] }}
          style={{ '--lugar': `${lugar * 100}%` } as CSSProperties}
          className={cn('absolute inset-0', parado ? 'translate-x-(--lugar)' : 'has-[img]:translate-x-(--lugar)')}>
          <CrachaVivo arte={arte} lados={!parado} interactive={false} lugar={parado ? 0 : lugar}
            size={largo ? 0.64 : 0.7} strapLength={largo ? 0.42 : 0.34} strapWidth={0.62}
            breeze={cena === 3 || parado ? 0 : 0.3} damping={0.55}
            className={largo ? 'absolute! inset-0' : cn('absolute! inset-x-0 top-0', alturaMovel)} />
        </motion.div>
        <AnimatePresence>{cena === 3 && <motion.div initial={{ y: '110%' }} animate={{ y: 0 }} exit={{ y: '110%' }} transition={{ duration: parado ? 0 : 0.9, ease: [0.22, 1, 0.36, 1], delay: parado ? 0 : 0.15 }} className="pointer-events-none absolute top-[7svh] left-[27%] h-[86svh] -translate-x-1/2 drop-shadow-[0_40px_60px_rgb(0_0_0/0.5)] max-lg:top-[11svh] max-lg:left-1/2 max-lg:h-[46svh]">
          <Iphone className="h-full w-auto" style={{ aspectRatio: '436 / 904' }}><div className="relative size-full overflow-hidden bg-black"><img src={imagem('app/leitor.webp')} alt="O app lendo o QR do monitor da recepção" className="absolute inset-0 size-full object-cover" />
            {!lido && <span aria-hidden className="laser absolute inset-x-[18%] h-1 rounded-full bg-[#7dff9b] shadow-[0_0_24px_6px_#58ff8590]" />}
            <AnimatePresence>{lido && <motion.img src={imagem('app/chegou.webp')} alt="Participação confirmada" initial={{ clipPath: 'circle(0% at 50% 38%)' }} animate={{ clipPath: 'circle(120% at 50% 38%)' }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }} className="absolute inset-0 size-full object-cover" />}{lido && <motion.span key="topo" aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-x-0 top-0 h-[6.3%] bg-[#1f3a70]" />}</AnimatePresence></div></Iphone>
        </motion.div>}</AnimatePresence>

        <header className="relative z-20 mx-auto flex h-24 max-w-[1400px] items-center justify-between px-(--margem)">
          <a href="./" className="flex items-center gap-2.5 font-titulo text-2xl font-bold"><Simbolo className="size-8" />{PLATAFORMA}</a>
          <div className="flex min-w-0 flex-1 justify-end max-md:hidden"><PillNav items={[{ label: 'Recursos', href: '#recursos' }, { label: 'Ver o ETAL', href: '/e/etal/' }, { label: 'Entrar', href: 'painel' }]} activeHref="" theme="light" size="lg" indicator="none" itemStyle="plain" hoverEffect="fill" highlightColor="#141b2b" textColor="#141b2b" barColor="#ffffff" ariaLabel="Principal" /></div>
          <a href="painel" className="flex h-12 items-center rounded-full bg-white px-6 text-lg font-semibold text-[#141b2b] shadow-sm md:hidden">Entrar</a>
        </header>

        <div className="pointer-events-none relative z-10 mx-auto grid h-[calc(100svh-6rem)] max-w-[1400px] px-(--margem) pb-16 max-lg:content-end max-lg:pb-9 lg:-mt-6 lg:content-center [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
          <AnimatePresence mode="popLayout" initial={false}>
            {cena === 0 && <Texto key="0" lado="e"><Titulo h1>O evento que já conhece você.</Titulo><p className="mt-5 text-[clamp(1.1rem,1.5vw,1.4rem)] text-[#3b4660]">Inscrição, crachá e presença com a conta da faculdade.</p><div className="mt-7"><Contas conta={conta} escolher={setEscolha} /></div><Criar className="mt-7 bg-[#23397a] text-white hover:bg-[#1b2d62]" /></Texto>}
            {cena === 1 && <Texto key="1" lado="d"><Titulo>Entrou, já está inscrito.</Titulo><div className="mt-7"><Contas conta={conta} escolher={setEscolha} claro /></div><ul className="mt-7 flex flex-wrap gap-x-7 gap-y-2 text-xl max-lg:justify-center max-sm:text-lg">{(c?.traz || []).map((t, i) => <motion.li key={conta + t} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.07, type: 'spring', duration: 0.5, bounce: 0.2 }} className="flex items-center gap-2 font-semibold"><Check aria-hidden className="size-5 text-[#3f8a17]" strokeWidth={3.5} />{t}</motion.li>)}</ul></Texto>}
            {cena === 2 && <Texto key="2" lado="e">
              <Titulo>Com a cara do seu evento.</Titulo>
              <div role="group" aria-label="Exemplos de evento" className="mt-8 flex flex-wrap gap-3 max-lg:justify-center max-sm:gap-2">
                {EVENTOS.map((x, i) => (
                  <button key={x.nome} type="button" aria-label={x.nome} aria-pressed={i === ev} onClick={() => irAoEvento(i)}
                    style={{ background: `linear-gradient(135deg, ${x.cores[0]}, ${x.cores[1]})` }}
                    className={cn('grid h-20 w-36 min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] place-items-center rounded-3xl p-3.5 transition-[scale,box-shadow] duration-300 motion-safe:hover:scale-104 focus-visible:outline-offset-8! max-sm:h-12 max-sm:w-[3.7rem] max-sm:rounded-2xl max-sm:p-2', i === ev ? 'shadow-[0_0_0_4px_#fff,0_22px_40px_-18px_#000]' : 'shadow-[0_0_0_1.5px_#ffffff59]')}>
                    <img src={x.logo} alt="" className="size-full min-h-0 min-w-0 object-contain" />
                  </button>
                ))}
              </div>
            </Texto>}
            {cena === 3 && <Texto key="3" lado="d"><Titulo>Escaneou, entrou.</Titulo><div className="mt-8 flex items-end gap-4 max-lg:justify-center"><span className="font-titulo text-[clamp(4rem,8vw,7.5rem)] leading-[0.85] font-semibold tracking-[-0.05em] tabular-nums"><Counter value={128 + vieram} /></span><span className="pb-1 text-2xl">presentes</span></div>
              <ul aria-hidden className="mt-7 grid h-[13.5rem] content-start gap-3 overflow-hidden [mask-image:linear-gradient(#000_60%,transparent)] max-lg:h-20"><AnimatePresence mode="popLayout" initial={false}>{Array.from({ length: Math.min(vieram, 3) }, (_, i) => vieram - 1 - i).map((n) => { const { nome, foto } = PESSOAS[n % PESSOAS.length]; return <motion.li key={n} layout initial={{ opacity: 0, y: -40, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={{ type: 'spring', duration: 0.6, bounce: 0.25 }} className="flex items-center gap-4 rounded-3xl bg-white/12 p-3 pr-5 text-left text-xl font-semibold backdrop-blur-md"><img src={foto} alt="" className="size-12 rounded-2xl object-cover" /><span className="flex-1">{nome}</span><Check className="size-6 text-[#7dff9b]" strokeWidth={3.5} /></motion.li>; })}</AnimatePresence></ul></Texto>}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
