/* A cor do evento nunca vai crua para a tela. Aqui ela vira um tom da mesma família: a matiz é de quem escolheu,
   a luminosidade e a intensidade ficam numa faixa em que texto branco sempre se lê e nada estoura. A conta é em OKLCH. */
import { corValida } from './datas';

const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gama = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
function paraOklch(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, C: Math.hypot(A, B), h: Math.atan2(B, A) };
}
function deOklch(L: number, C: number, h: number): string {
  for (let c = C; ; c -= 0.005) {
    const a = Math.max(c, 0) * Math.cos(h), b = Math.max(c, 0) * Math.sin(h);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
    if (c <= 0 || rgb.every((v) => v > -0.0005 && v < 1.0005)) return `#${rgb.map((v) => Math.round(gama(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, '0')).join('')}`;
  }
}
const feitas = new Map<string, string>();
export function corDeTela(cor?: string | null): string {
  const c = corValida(cor);
  let r = feitas.get(c);
  if (!r) { const { L, C, h } = paraOklch(c); r = deOklch(Math.min(0.47, Math.max(0.3, L)), Math.min(0.13, C), h); feitas.set(c, r); feitas.set(r, r); }
  return r;
}
/** Dez tons do mesmo peso: qualquer um combina com o painel, com o crachá e com os outros. */
const G = Math.PI / 180;
export const PALETA = ([['Azul', 262, 0.125], ['Índigo', 285, 0.13], ['Ameixa', 325, 0.115], ['Vinho', 12, 0.12], ['Terracota', 38, 0.115], ['Ocre', 72, 0.095], ['Oliva', 118, 0.085], ['Verde', 160, 0.095], ['Petróleo', 215, 0.085], ['Grafite', 262, 0.022]] as const).map(([nome, h, c]) => ({ nome, cor: deOklch(0.42, c, h * G) }));
