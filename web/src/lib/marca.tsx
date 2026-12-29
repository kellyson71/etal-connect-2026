/* A logo do evento. Sem uma, ele ganha um símbolo próprio, sempre o mesmo para o mesmo nome. */
import { corDeTela } from '@/lib/cor';
import { cn } from '@/lib/utils';
import { doEvento, EXEMPLO } from './api';
import { corValida, tinta } from './datas';

const FORMAS = ['M0 0h40a40 40 0 0 1-40 40z', 'M40 0v40a40 40 0 0 1-40-40z', 'M40 40H0a40 40 0 0 1 40-40z', 'M0 40V0a40 40 0 0 1 40 40z', 'M20 0a20 20 0 1 0 0 40a20 20 0 1 0 0-40z', 'M0 0h40v20a20 20 0 0 1-40 0z', 'M0 40h40V20a20 20 0 0 0-40 0z', 'M0 0h40v40H0z'];
function partes(nome: string, cor: string) {
  let h = 2166136261;
  for (const c of nome.trim().toLowerCase()) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const clara = tinta(cor) !== '#ffffff', op = [1, 0.62, 0.84, 0.4];
  return { fundo: clara ? corValida(cor) : '#ffffff', traco: clara ? '#141b2b' : corValida(cor), itens: [0, 1, 2, 3].map((i) => ({ x: 12 + (i % 2) * 40, y: 12 + (i >> 1) * 40, op: op[(i + (h >>> 21)) % 4], d: FORMAS[(h >>> (i * 5)) % FORMAS.length] })) };
}
export function simbolo(nome: string, cor: string) {
  const p = partes(nome, cor);
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 104 104"><path fill="${p.fundo}" d="M0 0h104v104H0z"/>${p.itens.map((i) => `<path transform="translate(${i.x} ${i.y})" fill="${p.traco}" fill-opacity="${i.op}" d="${i.d}"/>`).join('')}</svg>`)}`;
}
export function desenharSimbolo(ctx: CanvasRenderingContext2D, nome: string, cor: string, x: number, y: number, lado: number) {
  const p = partes(nome, cor), k = lado / 104;
  ctx.fillStyle = p.fundo; ctx.fillRect(x, y, lado, lado); ctx.fillStyle = p.traco;
  for (const i of p.itens) { ctx.save(); ctx.globalAlpha = i.op; ctx.translate(x + i.x * k, y + i.y * k); ctx.scale(k, k); ctx.fill(new Path2D(i.d)); ctx.restore(); }
}
/** O endereço da logo enviada, já com o prefixo do evento. */
export const urlDaLogo = (logo: string | null | undefined, slug: string) => (!logo ? '' : logo.startsWith('/api/') && !EXEMPLO ? doEvento(slug).url(logo.slice(4)) : logo);
export function Marca({ nome, cor, logo, className }: { nome: string; cor: string; logo?: string; className?: string }) {
  return <span className={cn('grid shrink-0 place-items-center overflow-hidden rounded-[23%] bg-white shadow-sm', className)}><img src={logo || simbolo(nome, corDeTela(cor))} alt="" className={cn('size-full object-contain', logo && 'p-[9%]')} /></span>;
}
