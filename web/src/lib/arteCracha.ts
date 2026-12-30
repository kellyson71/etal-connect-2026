/* Onde fica cada coisa na frente do crachá, em pixels da folha de 1024 por 1440: o centro e a largura.
   O editor, o crachá em 3D, o app e o PDF da gráfica leem as mesmas posições. */
export const L = 1024, A = 1440;
/** O furo do cordão e o arredondado dos cantos, iguais aos do crachá em 3D. */
export const FURO = { x: 512, y: 85, l: 222, a: 48 }, CANTO = 76;

export type Caixa = { x: number; y: number; l: number };
export type CaixaFoto = Caixa & { forma: 'redonda' | 'quadrada' | 'reta' };
export type CaixaTexto = Caixa & { a: number; cor: string; lado: 'centro' | 'esquerda' };
export type Posicoes = { foto?: CaixaFoto | null; nome?: CaixaTexto | null; linha?: CaixaTexto | null; qr?: Caixa | null };
export type Peca = keyof Posicoes;
export type Modelo = 'classico' | 'cheio' | 'limpo' | 'retrato' | 'proprio';
export type CrachaSalvo = { modelo?: Modelo | null; arte?: string | null; posicoes?: Posicoes | null; minha?: { arte: string; posicoes?: Posicoes | null } | null };

const ESCURO = '#141b2b', CINZA = '#4a5468', centro = 'centro' as const, esquerda = 'esquerda' as const;
export const POSICOES: Record<Modelo, Required<Posicoes>> = {
  classico: {
    foto: { x: 512, y: 590, l: 330, forma: 'redonda' }, nome: { x: 512, y: 866, l: 874, a: 128, cor: ESCURO, lado: centro },
    linha: { x: 512, y: 972, l: 864, a: 54, cor: CINZA, lado: centro }, qr: { x: 190, y: 1162, l: 212 },
  },
  cheio: {
    foto: { x: 302, y: 596, l: 460, forma: 'quadrada' }, nome: { x: 512, y: 972, l: 880, a: 210, cor: '#ffffff', lado: esquerda },
    linha: { x: 512, y: 1118, l: 880, a: 54, cor: '#ffffff', lado: esquerda }, qr: { x: 834, y: 1270, l: 236 },
  },
  limpo: {
    foto: { x: 512, y: 370, l: 400, forma: 'redonda' }, nome: { x: 512, y: 678, l: 880, a: 150, cor: ESCURO, lado: centro },
    linha: { x: 512, y: 796, l: 864, a: 54, cor: CINZA, lado: centro }, qr: { x: 512, y: 1016, l: 288 },
  },
  retrato: {
    foto: { x: 512, y: 512, l: 1024, forma: 'reta' }, nome: { x: 384, y: 1130, l: 620, a: 130, cor: '#ffffff', lado: esquerda },
    linha: { x: 384, y: 1232, l: 620, a: 50, cor: '#ffffff', lado: esquerda }, qr: { x: 850, y: 1232, l: 248 },
  },
  proprio: {
    foto: { x: 512, y: 500, l: 340, forma: 'redonda' }, nome: { x: 512, y: 790, l: 860, a: 130, cor: ESCURO, lado: centro },
    linha: { x: 512, y: 898, l: 860, a: 54, cor: CINZA, lado: centro }, qr: { x: 512, y: 1140, l: 280 },
  },
};
export const alturaDe = (c: Caixa | CaixaTexto) => ('a' in c ? c.a : c.l);

type Pincel = CanvasRenderingContext2D;
export function tela(l = L, a = A) {
  const c = document.createElement('canvas');
  c.width = l;
  c.height = a;
  return c;
}

/** O contorno do crachá, com os cantos e o furo vazados. */
export function recorte(ctx: Pincel) {
  ctx.beginPath();
  ctx.roundRect(0, 0, L, A, CANTO);
  ctx.roundRect(FURO.x - FURO.l / 2, FURO.y - FURO.a / 2, FURO.l, FURO.a, FURO.a / 2);
}

/* A maior letra que cabe na caixa, em até `vezes` linhas. */
function encaixar(ctx: Pincel, texto: string, c: CaixaTexto, vezes: number, fonte: (t: number) => string) {
  const palavras = texto.trim().split(/\s+/);
  for (let t = Math.min(c.a * 0.92, 170); ; t -= 2) {
    ctx.font = fonte(t);
    const linhas = [''];
    for (const p of palavras) {
      const i = linhas.length - 1, junta = `${linhas[i]} ${p}`.trim();
      if (linhas[i] && linhas.length < vezes && ctx.measureText(junta).width > c.l) linhas.push(p); else linhas[i] = junta;
    }
    if (t <= 24 || (linhas.every((l) => ctx.measureText(l).width <= c.l) && linhas.length * t * 1.06 <= c.a)) return { t, linhas };
  }
}
function texto(ctx: Pincel, valor: string, c: CaixaTexto, vezes: number, fonte: (t: number) => string) {
  if (!valor.trim()) return;
  const { t, linhas } = encaixar(ctx, valor, c, vezes, fonte);
  ctx.fillStyle = c.cor;
  ctx.textAlign = c.lado === 'esquerda' ? 'left' : 'center';
  ctx.textBaseline = 'middle';
  const x = c.lado === 'esquerda' ? c.x - c.l / 2 : c.x;
  linhas.forEach((l, i) => ctx.fillText(l, x, c.y + (i - (linhas.length - 1) / 2) * t * 1.06 + t * 0.04, c.l));
}
export function contornoDaFoto(ctx: Pincel, { x, y, l, forma }: CaixaFoto) {
  ctx.beginPath();
  ctx.roundRect(x - l / 2, y - l / 2, l, l, forma === 'redonda' ? l / 2 : forma === 'quadrada' ? l * 0.13 : 0);
}
export const iniciaisDe = (nome: string) => { const p = nome.trim().split(/\s+/); return ((p[0]?.[0] || '') + (p.length > 1 ? p.at(-1)![0] : '')).toUpperCase(); };

export type Dados = { nome: string; linha: string; foto?: HTMLImageElement | null; /** A logo inteira, sem cortar. */ inteira?: boolean; cor: string };
/** A foto e os textos por cima do fundo. O QR fica com quem chama: na tela é imagem, no PDF é desenho. */
export function preencher(ctx: Pincel, p: Posicoes, d: Dados) {
  ctx.save();
  ctx.letterSpacing = '0px';
  if (p.foto) {
    const { x, y, l } = p.foto;
    ctx.save();
    contornoDaFoto(ctx, p.foto);
    ctx.clip();
    ctx.fillStyle = d.foto ? '#fff' : d.cor;
    ctx.fillRect(x - l / 2, y - l / 2, l, l);
    if (d.foto) {
      const k = (d.inteira ? Math.min : Math.max)(l / d.foto.width, l / d.foto.height) * (d.inteira ? 0.8 : 1), w = d.foto.width * k, h = d.foto.height * k;
      ctx.drawImage(d.foto, x - w / 2, y - h / 2, w, h);
    } else {
      ctx.fillStyle = 'rgb(255 255 255 / 0.88)';
      ctx.fillRect(x - l / 2, y - l / 2, l, l);
      ctx.fillStyle = d.cor;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `700 ${l * 0.38}px "Geologica Variable", sans-serif`;
      ctx.fillText(iniciaisDe(d.nome), x, y + l * 0.02);
    }
    ctx.restore();
  }
  if (p.nome) texto(ctx, d.nome, p.nome, 2, (t) => `700 ${t}px "Geologica Variable", sans-serif`);
  if (p.linha) texto(ctx, d.linha, p.linha, 1, (t) => `600 ${t}px "Onest Variable", sans-serif`);
  ctx.restore();
}
