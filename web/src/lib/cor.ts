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

/* A gama inteira: a paleta e os tons entre eles. Toda cor escolhida ou lida de uma logo vira o vizinho mais próximo
   daqui, então amarelo-limão, preto ou rosa-bebê chegam ao app num tom que se lê e que combina. */
const ENTRE = ([['Cereja', 354, 0.125], ['Tijolo', 25, 0.125], ['Âmbar', 55, 0.1], ['Musgo', 96, 0.085], ['Mata', 140, 0.1], ['Esmeralda', 178, 0.08], ['Turquesa', 197, 0.08], ['Oceano', 240, 0.1], ['Violeta', 304, 0.13], ['Magenta', 340, 0.12]] as const).map(([nome, h, c]) => ({ nome, cor: deOklch(0.42, c, h * G) }));
export type Tom = { nome: string; cor: string };
const GAMA = [...PALETA, ...ENTRE].map((t) => ({ ...t, h: paraOklch(t.cor).h / G }));
const GRAFITE = GAMA.find((t) => t.nome === 'Grafite')!;
for (const t of GAMA) feitas.set(t.cor, t.cor);
const porNome = (n: string) => GAMA.find((t) => t.nome === n)!;
const longe = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
const porMatiz = (h: number) => GAMA.filter((t) => t !== GRAFITE).reduce((m, t) => (longe(t.h, h) < longe(m.h, h) ? t : m));
// Amarelo escurecido vira oliva na conta, mas quem escolhe amarelo espera um dourado.
const maisProximo = (hex: string) => { const { L, C, h } = paraOklch(corValida(hex)), g = h / G; return C < 0.031 ? GRAFITE : porMatiz(L > 0.8 && g > 80 && g < 118 ? 72 : g); };
/** A secundária aparece em peças pequenas: mais clara e mais viva que a principal, ainda com texto branco legível. */
export function corDeAcento(cor: string): string { const { C, h } = paraOklch(corValida(cor)); return deOklch(0.55, C < 0.031 ? C : 0.16, h); }
const acento = (t: Tom): Tom => ({ nome: t.nome, cor: corDeAcento(t.cor) });
export const aproximarAcento = (hex: string) => acento(aproximar(hex));
export const aproximar = (hex: string): Tom => GAMA.find((t) => t.cor === hex) || maisProximo(hex);
/** Na ordem do arco-íris, com o neutro no fim. */
export const ESPECTRO: Tom[] = [...PALETA].sort((a, b) => (a.nome === 'Grafite' ? 1 : b.nome === 'Grafite' ? -1 : aproximarMatiz(a) - aproximarMatiz(b)));
function aproximarMatiz(t: Tom) { return (paraOklch(t.cor).h / G + 360) % 360; }

/** As cores que mandam na logo, da que mais aparece para a que menos aparece. Fundo branco e serrilhado não contam. */
export async function coresDaLogo(src: string): Promise<Tom[]> {
  const i = new Image(); i.crossOrigin = 'anonymous'; i.src = src;
  await i.decode();
  const c = document.createElement('canvas'), lado = 72; c.width = c.height = lado;
  const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(i, 0, 0, lado, lado);
  const px = x.getImageData(0, 0, lado, lado).data, peso = new Map<string, number>();
  let viva = 0, escura = 0, visto = 0;
  for (let p = 0; p < px.length; p += 4) {
    if (px[p + 3] < 160) continue;
    visto++;
    const hex = `#${[0, 1, 2].map((k) => px[p + k].toString(16).padStart(2, '0')).join('')}`, { L, C, h } = paraOklch(hex), g = (h / G + 360) % 360;
    if (C < 0.045) { if (L < 0.75) escura++; continue; }
    const t = maisProximo(hex), v = (0.4 + Math.min(C, 0.2) * 2 + (1 - L) * 0.9) * (L > 0.65 && g > 40 && g < 118 ? 0.5 : 1); // laranja e amarelo vivos escurecem para marrom: só mandam se não houver outra
    viva += v; peso.set(t.nome, (peso.get(t.nome) || 0) + v);
  }
  const r: typeof GAMA = [];
  if (viva > visto * 0.01) for (const [nome, v] of [...peso].sort((a, b) => b[1] - a[1])) {
    const t = GAMA.find((g) => g.nome === nome)!;
    if (v >= viva * 0.05 && r.length < 4 && r.every((o) => longe(o.h, t.h) > 24)) r.push(t);
  }
  if (!r.length || escura > visto * 0.25) r.push(GRAFITE);
  return r;
}

/** O que combina com a principal: primeiro as outras cores da logo, depois a oposta, as duas do triângulo e a vizinha. */
export function combinam(cor: string, daLogo: Tom[] = []): Tom[] {
  const eu = GAMA.find((t) => t.nome === aproximar(cor).nome)!;
  const nomes = eu === GRAFITE ? ['Azul', 'Terracota', 'Petróleo', 'Ocre', 'Vinho'].map((n) => GAMA.find((t) => t.nome === n)!) : [180, 120, 240, 42].map((g) => { const t = porMatiz((eu.h + g) % 360); return t.nome === 'Musgo' || t.nome === 'Oliva' ? GAMA.find((o) => o.nome === (eu.nome === 'Ocre' ? 'Verde' : 'Ocre'))! : t; }).concat(GRAFITE);
  const r: Tom[] = [];
  for (const t of [...daLogo, ...nomes]) if (t.nome !== eu.nome && !r.some((o) => o.nome === t.nome) && (eu === GRAFITE || t.nome === 'Grafite' || longe(porNome(t.nome).h, eu.h) > 28)) r.push(acento(t));
  return r.slice(0, 5);
}
