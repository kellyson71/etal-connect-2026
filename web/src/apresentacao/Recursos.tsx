/* O que vem junto: um celular só, com as telas de verdade do app trocando na rolagem. No fim, a galeria de crachás. */
import { ArrowRight } from 'lucide-react';
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import CircularGallery from '@/components/bits/CircularGallery';
import { useFrentes, type Arte } from '@/components/CrachaVivo';
import ShapeGrid from '@/components/bits/ShapeGrid';
import { FundoVivo } from '@/components/FundoVivo';
import { Iphone } from '@/components/ui/iphone';
import { PALETA } from '@/lib/cor';
import { cn } from '@/lib/utils';
import { imagem, PAREDE, PESSOAS } from './dados';
import { GRANDE } from './App';

const tom = (n: string) => PALETA.find((x) => x.nome === n)!.cor;
const TELAS: { nome: string; img: string; cor: string; /** Cor atrás da barra do sistema, quando a tela é escura. */ topo?: string }[] = [
  { nome: 'Programação', img: 'programacao', cor: tom('Azul') },
  { nome: 'Mapa do lugar', img: 'mapa', cor: tom('Verde') },
  { nome: 'Mural', img: 'publicacoes', cor: tom('Petróleo') },
  { nome: 'Conquistas', img: 'colmeia', cor: tom('Ocre') },
  { nome: 'Campeonatos', img: 'campeonato', cor: tom('Terracota'), topo: '#150c0f' },
  { nome: 'Avaliações', img: 'avaliar', cor: tom('Índigo') },
];
const tela = (n: string) => imagem(`app/${n}.webp`);

export function Recursos() {
  const trilho = useRef<HTMLElement>(null);
  const parado = useReducedMotion();
  const [i, setI] = useState(0);
  const { scrollYProgress: p } = useScroll({ target: trilho, offset: ['start start', 'end end'] });
  useMotionValueEvent(p, 'change', (v) => setI(Math.min(TELAS.length - 1, Math.max(0, Math.floor(v * TELAS.length)))));
  const ir = (n: number) => { const e = trilho.current!; const cabe = e.offsetHeight - innerHeight; scrollTo({ top: e.offsetTop + (cabe * (n + 0.5)) / TELAS.length, behavior: parado ? 'auto' : 'smooth' }); };
  return (
    <>
      <section id="recursos" ref={trilho} aria-label="Recursos do app" style={{ height: `${TELAS.length * 62 + 100}vh` }} className="relative max-lg:hidden">
        <div className="sticky top-0 isolate h-svh overflow-hidden text-white">
          {TELAS.map((t, n) => <div key={t.nome} aria-hidden className={cn('absolute inset-0 -z-10 transition-opacity duration-700', n === i ? 'opacity-100' : 'opacity-0')}><FundoVivo cor={t.cor} className="z-0!" /></div>)}
          <div className="mx-auto grid h-full max-w-[1400px] grid-cols-[1fr_auto] items-center gap-16 px-(--margem)">
            <div><h2 className="mb-8 text-2xl font-medium">Tudo no mesmo app</h2>
              <ul>{TELAS.map((t, n) => <li key={t.nome}><button type="button" aria-current={n === i || undefined} onClick={() => ir(n)} className={cn('origin-left py-1 text-left font-titulo text-[clamp(2.4rem,4.6vw,4.6rem)] leading-[1.08] font-semibold tracking-[-0.04em] transition-[opacity,translate] duration-500', n === i ? 'translate-x-4 opacity-100' : 'opacity-45 hover:opacity-80')}>{t.nome}</button></li>)}</ul></div>
            <div className="relative mr-[7vw] h-[min(88svh,860px)] [perspective:1600px]">
              <motion.div initial={false} animate={parado ? undefined : { rotateY: i % 2 ? -7 : 7, rotateZ: i % 2 ? 1.2 : -1.2 }} transition={{ type: 'spring', duration: 1.1, bounce: 0.25 }} className="h-full drop-shadow-[0_50px_60px_rgb(0_0_0/0.45)]">
                <Iphone className="h-full w-auto" style={{ aspectRatio: '436 / 904' }}><div className="relative size-full overflow-hidden bg-white"><AnimatePresence initial={false}><motion.img key={i} src={tela(TELAS[i].img)} alt={`Tela de ${TELAS[i].nome} do app`} initial={parado ? { opacity: 0 } : { y: '100%' }} animate={{ y: 0, opacity: 1 }} exit={parado ? { opacity: 0 } : { y: '-28%', opacity: 0.4 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} className="absolute inset-0 size-full object-cover" /></AnimatePresence>{TELAS[i].topo && <span aria-hidden style={{ background: TELAS[i].topo }} className="absolute inset-x-0 top-0 h-[6.3%]" />}</div></Iphone>
              </motion.div>
            </div>
          </div>
        </div>
      </section>
      <section aria-label="Recursos do app" className="relative isolate overflow-hidden py-16 text-white lg:hidden"><FundoVivo cor={tom('Azul')} />
        <h2 className={cn(GRANDE, 'px-(--margem)')}>Tudo no mesmo app.</h2>
        <ul className="mt-9 flex snap-x snap-mandatory gap-6 overflow-x-auto px-[14vw] pb-4 [scrollbar-width:none]">{TELAS.map((t) => <li key={t.nome} className="w-[72vw] max-w-80 shrink-0 snap-center"><Iphone className="w-full"><div className="relative size-full"><img src={tela(t.img)} alt="" loading="lazy" className="size-full object-cover" />{t.topo && <span style={{ background: t.topo }} className="absolute inset-x-0 top-0 h-[6.3%]" />}</div></Iphone><h3 className="mt-5 text-center text-2xl">{t.nome}</h3></li>)}</ul>
      </section>
    </>
  );
}

const ARTES: Arte[] = PAREDE.map(([evento, data], i) => ({ cor: PALETA[(i * 3) % PALETA.length].cor, evento, data, acima: data, pessoa: PESSOAS[i % PESSOAS.length].nome, foto: PESSOAS[i % PESSOAS.length].foto, retrato: null, papel: 'Participante', campos: [['Curso', ['Informática', 'Alimentos', 'Apicultura'][i % 3]], ['Matrícula', `2026104401${String(i * 37 + 11).padStart(4, '0')}`]] }));
export function Final() {
  const frentes = useFrentes(ARTES, 520);
  const itens = useMemo(() => frentes.map((image, i) => ({ image, text: PAREDE[i][0], alt: `Crachá de ${PAREDE[i][0]}` })), [frentes]);
  const [nome, setNome] = useState('');
  const [meio, setMeio] = useState(0);
  const criar = (e: FormEvent) => { e.preventDefault(); location.href = `painel/novo${nome.trim() ? `?nome=${encodeURIComponent(nome.trim())}` : ''}`; };
  return (
    <section className="ceu relative isolate overflow-hidden pt-24 pb-10 text-center text-[#141b2b]">
      <div aria-hidden className="absolute inset-0 -z-10"><ShapeGrid shape="tile" cellSize={58} direction="diagonal" speed={0.12} lineColor="#23397a17" hoverColor="#23397a" hoverFillColor="#7f9bdc" fillOpacity={0.3} trail={0.7} glow={0} fade={0.4} backgroundColor="transparent" className="absolute! inset-0" /></div>
      <div className="px-(--margem)"><h2 className={cn(GRANDE, 'mx-auto max-w-[14ch]')}>Qual é o seu evento?</h2>
        <form onSubmit={criar} className="mx-auto mt-9 flex h-18 w-[min(36rem,100%)] items-center rounded-full bg-white p-2 pl-7 shadow-[0_30px_60px_-30px_#23397a99] focus-within:outline-4 focus-within:outline-[#23397a]">
          <input aria-label="Nome do evento" value={nome} maxLength={120} onChange={(e) => setNome(e.target.value)} placeholder={PAREDE[meio % PAREDE.length][0]} className="h-full w-0 min-w-0 flex-1 bg-transparent text-xl font-semibold outline-none placeholder:font-normal placeholder:text-[#6b7689]" />
          <button className="flex h-full items-center gap-2 rounded-full bg-[#23397a] px-7 text-lg font-semibold text-white transition-colors hover:bg-[#1b2d62] max-sm:px-5">Criar<ArrowRight aria-hidden className="size-5" /></button>
        </form></div>
      <div className="mt-2 h-[min(60svh,560px)]">{itens.length > 0 && <CircularGallery items={itens} bend={2.4} itemSize={0.86} itemAspect={1024 / 1440} gap={0.16} borderRadius={0.07} autoScroll={0.5} showTitles={false} openOnClick={false} fadeEdges={0} shadow={0.35} onActiveChange={setMeio} className="size-full" />}</div>
    </section>
  );
}
