import { motion, useMotionValueEvent, useScroll, useTransform } from 'motion/react';
import { useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import BlurText from '@/components/bits/BlurText';
import { cn } from '@/lib/utils';
import { Cena } from './Cena';
import { DOMINIO, imagem, PLATAFORMA } from './dados';

const PASSOS: [string, string][] = [
  ['Mande um link.', 'A inscrição abre no navegador, sem instalar nada.'],
  ['O crachá vai no celular.', 'E abre mesmo se a internet cair.'],
  ['Leu o QR, está presente.', 'O código da sala muda a cada 15 segundos.'],
];
const TITULO = 'font-titulo font-semibold tracking-[-0.04em] text-balance';
const GRANDE = `${TITULO} text-[clamp(2.7rem,6.6vw,6.6rem)] leading-[0.96]`;
const MEDIO = `${TITULO} text-[clamp(2.1rem,4.4vw,4.2rem)] leading-[1.02]`;
const Criar = ({ className }: { className?: string }) => <Button asChild className={cn('h-14 rounded-full bg-white px-8 text-lg font-semibold text-[#141b2b] hover:bg-white/85', className)}><a href="painel.html#/novo">Criar meu evento</a></Button>;
const Aparece = ({ children, className }: { children: ReactNode; className?: string }) => <motion.div initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-12%' }} transition={{ type: 'spring', duration: 0.9, bounce: 0.15 }} className={className}>{children}</motion.div>;

export function App() {
  const palco = useRef<HTMLDivElement>(null);
  const resto = useRef<HTMLDivElement>(null);
  const [passo, setPasso] = useState(0);
  const { scrollYProgress: dia } = useScroll({ target: palco, offset: ['start start', 'end end'] });
  const { scrollYProgress: noite } = useScroll({ target: resto, offset: ['start end', 'end end'] });
  const hora = useTransform(() => 6 + dia.get() * 10.5 + noite.get() * 5.5);
  const subida = useTransform(() => `${Math.max(0, 1 - dia.get() / 0.2) * 34 + noite.get() * 190}svh`);
  useMotionValueEvent(dia, 'change', (v) => setPasso(Math.min(3, Math.floor(v * 3.999))));
  const [saiu, setSaiu] = useState(false);
  useMotionValueEvent(noite, 'change', (v) => setSaiu(v > 0.05));

  return (
    <div className="text-white">
      <Cena hora={hora} subida={subida} passo={passo} />
      <header className="inset-x-0 max-lg:absolute lg:fixed top-0 z-30 flex h-20 items-center justify-between px-(--margem)">
        <a href="#conteudo" className="font-titulo text-xl font-bold">{PLATAFORMA}</a>
        <a href="painel.html" className="vidro-noite flex h-11 items-center rounded-full px-5 font-semibold">Entrar</a>
      </header>

      <main id="conteudo" className="relative z-10">
        <div ref={palco} className="h-[460svh]">
          <div className={cn('sticky top-0 h-svh transition-opacity duration-300', saiu && 'opacity-0')}>
            <section className={cn('passo', passo === 0 && 'atual')}>
              <div role="heading" aria-level={1}><BlurText text="Seu evento, do convite à presença." animateBy="words" direction="bottom" delay={70} className={GRANDE} /></div>
              <Criar className="mt-8" />
            </section>
            {PASSOS.map(([t, d], i) => (
              <section key={t} className={cn('passo', passo === i + 1 && 'atual')}><h2 className={GRANDE}>{t}</h2><p className="mt-5 text-[clamp(1.15rem,1.6vw,1.5rem)] font-medium">{d}</p></section>
            ))}
          </div>
        </div>

        <div ref={resto}>
          <section className="px-(--margem) pt-[16svh] pb-[18svh]">
            <Aparece><h2 className={cn(MEDIO, 'mx-auto max-w-[15ch] text-center')}>Você acompanha tudo daqui.</h2></Aparece>
            <Aparece className="vidro-noite mx-auto mt-12 max-w-6xl rounded-[2rem] p-2.5 sm:p-3.5"><div className="overflow-hidden rounded-[1.4rem]"><img src={imagem('painel.webp')} width={2160} height={1350} loading="lazy" alt="Painel de um evento de exemplo, com inscritos, curva de inscrições e vagas por atividade" className="w-full max-w-none max-sm:w-[190%]" /></div></Aparece>
          </section>

          <section className="mx-auto grid max-w-6xl gap-5 px-(--margem) pb-[16svh] lg:grid-cols-[1.35fr_1fr] xl:px-0">
            <Aparece className="vidro-noite rounded-[2rem] p-7 sm:p-10">
              <h2 className={`${TITULO} text-3xl sm:text-4xl`}>Cada evento com o seu endereço.</h2>
              <ul className="mt-9 grid gap-3 text-[clamp(1rem,1.7vw,1.35rem)]">
                {[['', 'biologia', `.${DOMINIO}`], [`${DOMINIO}/e/`, 'biologia', ''], ['', 'biologia', '.suafaculdade.edu.br']].map(([a, b, c]) => <li key={a + c} className="truncate rounded-full bg-white/10 px-5 py-3 text-white/75">{a}<b className="font-semibold text-white">{b}</b>{c}</li>)}
              </ul>
            </Aparece>
            <Aparece className="vidro-noite rounded-[2rem] p-7 sm:p-10">
              <h2 className={`${TITULO} text-3xl sm:text-4xl`}>Com a conta que a pessoa já tem.</h2>
              <ul className="mt-9 flex flex-wrap gap-2.5 text-lg font-semibold">{['SUAP', 'Google', 'Microsoft', 'E-mail'].map((x) => <li key={x} className="rounded-full bg-white px-5 py-2.5 text-[#141b2b]">{x}</li>)}</ul>
            </Aparece>
          </section>

          <section className="flex min-h-svh flex-col items-center px-(--margem) pt-[20svh] pb-6 text-center">
            <Aparece><h2 className={cn(GRANDE, 'max-w-[11ch]')}>Amanhã pode ser o seu.</h2><Criar className="mt-9" /><p className="mt-6 text-lg">Servidor publica na hora. Estudante pede e a instituição libera.</p></Aparece>
            <footer className="mt-auto flex w-full flex-wrap items-center justify-between gap-x-8 gap-y-1 pt-24 text-[15px]"><span>Nasceu no NADIC, IFRN Campus Pau dos Ferros</span><a href="./e/etal/" className="py-2 font-semibold underline-offset-4 hover:underline">Ver o primeiro evento, o ETAL</a></footer>
          </section>
        </div>
      </main>
    </div>
  );
}
