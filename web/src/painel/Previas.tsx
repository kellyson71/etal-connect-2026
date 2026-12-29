/* Como cada recurso aparece no celular de quem participa. Desenho com conteúdo de exemplo, na cor do evento. */
import { Check, CloudUpload, Heart, MapPin, Star, Trophy } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function Celular({ children }: { children: ReactNode }) {
  return <div className="mx-auto h-[560px] w-[290px] overflow-hidden rounded-[44px] border-[9px] border-[#141b2b] bg-[#f4f6f9] px-3 pt-9 shadow-[0_30px_60px_-28px_#141b2b80]">{children}</div>;
}
const Rosto = ({ n, i = 0 }: { n: string; i?: number }) => <span style={{ background: ['#d9480f', '#0b6b57', '#5b3a8e', '#2f6fb5'][i % 4] }} className="grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold text-white">{n}</span>;
const cartao = 'block rounded-2xl bg-white p-3 text-left text-[13px] leading-snug text-[#141b2b] shadow-sm';
const Estrelas = ({ n, g }: { n: number; g?: boolean }) => <span className="flex gap-0.5">{[1, 2, 3, 4, 5].map((i) => <Star key={i} className={cn(g ? 'size-8' : 'size-4', i <= n ? 'fill-[#f2b705] text-[#f2b705]' : 'text-[#c9d0db]')} />)}</span>;

function Mural({ grande }: { grande?: boolean }) {
  const posts = [['LM', 'Lara', 'Nossa oficina deu certo!', 24], ['RB', 'Rafael', 'Quem vai no minicurso das 14h?', 9]] as const;
  return <span className="grid gap-2.5">{posts.slice(0, grande ? 2 : 1).map(([s, n, t, c], i) => <span key={n} className={cartao}><span className="mb-2 flex items-center gap-2"><Rosto n={s} i={i} /><b>{n}</b></span>
    <span className="mb-2 block h-24 overflow-hidden rounded-xl"><img src="apresentacao/mural.webp" alt="" className={cn("size-full object-cover", i && "object-bottom")} /></span>
    {t}<span className="mt-1.5 flex items-center gap-1 font-semibold text-[#b3261e]"><Heart className="size-4 fill-current" />{c}</span></span>)}</span>;
}
function Avaliacoes({ grande }: { grande?: boolean }) {
  return <span className="grid gap-2.5"><span className={cn(cartao, 'grid justify-items-center gap-2 py-5 text-center')}><b className="font-titulo text-base">Minicurso de robótica</b><Estrelas n={4} g /></span>
    {(grande ? [['AS', 'Didática ótima', 5], ['JP', 'Queria mais tempo de prática', 4], ['MC', 'Aprendi muito', 5]] as const : [['AS', 'Didática ótima', 5]] as const).map(([s, t, n], i) => <span key={s} className={cn(cartao, 'flex items-center gap-3')}><Rosto n={s} i={i} /><span className="grid gap-1">{t}<Estrelas n={n} /></span></span>)}</span>;
}
function Campeonatos({ grande }: { grande?: boolean }) {
  const jogo = (a: string, x: number, b: string, y: number) => <span className={cn(cartao, 'grid gap-1.5')}>{[[a, x, x > y], [b, y, y > x]].map(([n, p, v]) => <span key={String(n)} className={cn('flex justify-between', v ? 'font-bold' : 'text-[#4a5468]')}><span>{n}</span><span className="tabular-nums">{p}</span></span>)}</span>;
  return <span className="grid gap-2.5"><span className="flex items-center gap-2 px-1 font-titulo font-semibold text-[#141b2b]"><Trophy className="size-5 text-[#b07d00]" />Semifinal</span>{jogo('Trovão', 3, 'Mandacaru', 1)}{jogo('Alfa', 0, 'Serrote', 2)}
    {grande && <><span className="mx-auto h-6 w-0.5 rounded bg-[#aab3c2]" /><span className="flex items-center gap-2 px-1 font-titulo font-semibold text-[#141b2b]">Final</span><span className="block rounded-2xl bg-ev p-4 text-center font-titulo text-lg font-semibold text-ev-tinta">Trovão × Serrote<span className="block text-sm font-normal">Quadra, 16h</span></span></>}</span>;
}
function MapaDoLugar({ grande }: { grande?: boolean }) {
  return <span className={cn(cartao, 'relative overflow-hidden p-0')}><svg viewBox={grande ? '0 0 250 380' : '0 0 250 170'} className="block w-full bg-[#e8edf0]"><g fill="#fff" stroke="#c3ccd8" strokeWidth="2"><path d="M16 16h92v58H16zM122 16h112v58H122zM16 92h58v62H16zM154 92h80v62h-80z" />{grande && <path d="M16 172h134v80H16zM166 172h68v80h-68zM16 270h218v90H16z" />}</g><path fill="var(--ev)" opacity=".9" d="M90 92h48v62H90z" /><g fontSize="11" fontWeight="600" fill="#4a5468" textAnchor="middle"><text x="62" y="49">Lab 1</text><text x="178" y="49">Biblioteca</text><text x="45" y="127">Sala 2</text><text x="194" y="127">Pátio</text>{grande && <><text x="83" y="216">Auditório</text><text x="200" y="216">Cantina</text><text x="125" y="319">Quadra</text></>}</g></svg><MapPin className="absolute left-[42%] size-9 fill-white text-(--ev-forte)" style={{ top: grande ? '24%' : '52%' }} /></span>;
}
function Suap({ grande }: { grande?: boolean }) {
  return <span className="grid gap-2.5"><span className={cn(cartao, 'flex items-center gap-3')}><img src="apresentacao/suap.svg" alt="SUAP" className="h-7" /><b className="mr-auto">Presenças</b><CloudUpload className="size-6 text-(--ev-forte)" /></span>
    {['Ana Souza', 'João Pedro', ...(grande ? ['Maria Clara', 'Pedro Lima', 'Lara Melo'] : [])].map((n, i) => <span key={n} className={cn(cartao, 'flex items-center gap-3')}><Rosto n={n.split(' ').map((x) => x[0]).join('')} i={i} /><b className="mr-auto">{n}</b><span className="grid size-6 place-items-center rounded-full bg-[#17653f] text-white"><Check className="size-4" strokeWidth={3} /></span></span>)}</span>;
}
const TELAS = { publicacoes: Mural, avaliacoes: Avaliacoes, campeonatos: Campeonatos, mapa: MapaDoLugar, suap: Suap };
export function Previa({ de, grande }: { de: keyof typeof TELAS; grande?: boolean }) { const T = TELAS[de]; return <T grande={grande} />; }
