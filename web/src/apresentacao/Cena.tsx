/* Um dia de evento: o céu amanhece no começo da página e anoitece no fim. O celular nasce e se põe atrás da mata. */
import { motion, useTransform, type MotionValue } from 'motion/react';
import { useState, type CSSProperties } from 'react';
import { Mata, Serras } from '@/components/Paisagem';
import { cn } from '@/lib/utils';
import { imagem } from './dados';

/* Mesmas horas do céu do app, com o alto mais fechado para o texto branco ser lido por cima. */
const HORAS = [6, 8.5, 13, 16, 18, 19.5, 22];
const CORES = {
  '--ceu1': ['#27407f', '#1a57a8', '#14539f', '#2a4688', '#2a2c62', '#121a3d', '#080d26'],
  '--ceu2': ['#8a5f80', '#2e74bd', '#2a71bb', '#7d5a80', '#7f4460', '#2c2d60', '#121a42'],
  '--ceu3': ['#ffc98a', '#bfe0f4', '#b5dcf5', '#ffcf86', '#f29a5c', '#7a4e74', '#28325f'],
  '--longe': ['#8d6a86', '#7ba9ce', '#73a5cd', '#a47a80', '#7a4a62', '#3a3862', '#1a2350'],
  '--meio': ['#4f4a72', '#3f74a1', '#3b719f', '#66506e', '#4a3252', '#25274d', '#111a3e'],
  '--perto': ['#1b2145', '#12375a', '#123655', '#2a2444', '#1d1735', '#0d1230', '#060a1e'],
} as const;
const TELAS = [['tela-inscricao.webp', 'Página de inscrição de um evento'], ['tela-inicio.webp', 'App do evento com o crachá da participante'], ['tela-presenca.webp', 'Presença confirmada na sala, com horário']];

export function Cena({ hora, subida, passo }: { hora: MotionValue<number>; subida: MotionValue<string>; passo: number }) {
  const cores = Object.fromEntries(Object.entries(CORES).map(([k, v]) => [k, useTransform(hora, HORAS, [...v])]));
  const [largo] = useState(() => window.innerWidth >= 1024);
  /* No celular o sol passa entre o texto e o aparelho. */
  const solX = useTransform(hora, [6, 18.5], largo ? ['47%', '90%'] : ['16%', '92%']);
  const solY = useTransform(hora, [6, 9, 12, 15, 18, 19.5], largo ? ['70%', '22%', '11%', '24%', '66%', '100%'] : ['56%', '43%', '40%', '43%', '64%', '100%']);
  const luaY = useTransform(hora, [18.5, 22], ['70%', '16%']);
  const noite = useTransform(hora, [18, 20.5], [0, 1]);
  const tela = Math.max(0, passo - 1);
  return (
    <motion.div className="fixed inset-0 overflow-hidden bg-[linear-gradient(180deg,var(--ceu1)_0%,var(--ceu2)_48%,var(--ceu3)_82%)]" style={cores as unknown as CSSProperties}>
      <motion.i aria-hidden className="estrelas absolute inset-0" style={{ opacity: noite }} />
      <motion.i aria-hidden className="absolute size-[clamp(64px,8vw,120px)] -translate-1/2 rounded-full bg-[#fff0c9] shadow-[0_0_120px_50px_#ffe7b088]" style={{ left: solX, top: solY }} />
      <motion.i aria-hidden className="absolute left-[78%] size-[clamp(44px,5vw,72px)] rounded-full shadow-[inset_-16px_-7px_0_0_#f3efd8]" style={{ top: luaY, opacity: noite }} />
      <Serras semente={41} largura={760} className="absolute inset-x-0 bottom-0 h-[44svh] w-full" />
      <motion.div className="absolute top-[45svh] left-1/2 aspect-[390/844] h-[62svh] -translate-x-1/2 overflow-hidden rounded-[2.6rem] border-[7px] border-[#0b0f1f] bg-[#0b0f1f] shadow-[0_0_0_1.5px_#ffffff40,0_40px_80px_-20px_#060a1ecc] lg:top-[12svh] lg:left-[73%] lg:h-[78svh]" style={{ y: subida }}>
        {TELAS.map(([a, alt], i) => <img key={a} src={imagem(a)} alt={i === tela ? alt : ''} width={780} height={1688} className={cn('absolute inset-0 size-full rounded-[2.1rem] object-cover object-top transition-[opacity,scale] duration-500', i === tela ? 'opacity-100' : 'scale-[1.04] opacity-0')} />)}
      </motion.div>
      <Mata semente={12} largura={760} clareira={largo ? [485, 630] : [300, 462]} className="absolute inset-x-0 bottom-0 h-[30svh] w-full" />
    </motion.div>
  );
}
