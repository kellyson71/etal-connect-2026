/* Uma cor escolhida por quem visita tinge a página toda; os tons derivados garantem o contraste. */
type Rgb = [number, number, number];
export const PRETO = '#14130f';

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
const luz = (c: Rgb) => {
  const [r, g, b] = c.map((n) => {
    const v = n / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a: Rgb, b: Rgb) => {
  const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
const mistura = (a: Rgb, b: Rgb, t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as Rgb;
const hex = (c: Rgb) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;

/* Leva a cor na direção de outra até ter contraste suficiente com o fundo. */
function ate(cor: Rgb, rumo: Rgb, fundo: Rgb, minimo: number) {
  let c = cor;
  for (let t = 0.04; contraste(c, fundo) < minimo && t <= 1; t += 0.04) c = mistura(cor, rumo, t);
  return c;
}

export function tonsDe(escolhida: string) {
  const preto = rgb(PRETO);
  const branco: Rgb = [255, 255, 255];
  const zero: Rgb = [0, 0, 0];
  let cor = rgb(escolhida);
  if (Math.max(contraste(cor, preto), contraste(cor, branco)) < 4.6) cor = ate(cor, zero, branco, 4.6);
  const clara = contraste(cor, preto) >= contraste(cor, branco);
  const papel = mistura(branco, cor, 0.08);
  return {
    clara,
    tinta: hex(cor),
    sobre: clara ? PRETO : '#ffffff',
    texto: hex(ate(cor, zero, papel, 4.7)),
    noEscuro: hex(ate(cor, branco, preto, 4.6)),
    papel: hex(papel),
    fita: clara ? PRETO : hex(mistura(cor, zero, 0.55)),
    fitaLetra: clara ? hex(cor) : '#ffffff',
  };
}
export type Tons = ReturnType<typeof tonsDe>;
