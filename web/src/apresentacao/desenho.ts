/* Desenha a frente, o verso e a fita do crachá em canvas. O texto digitado só passa por fillText. */
import QRCode from 'qrcode';
import type { Tons } from './cor';
import { PRETO } from './cor';
import { compor, FONTE } from './composicao';
import { DOMINIO, type Evento } from './dados';

const L = 1024;
const A = 1440;
const TEXTO = '"Onest Variable", system-ui, sans-serif';
type Ctx = CanvasRenderingContext2D;
const PASSOS: [CanvasFontStretch, number][] = [
  ['ultra-condensed', 50],
  ['extra-condensed', 62.5],
  ['condensed', 75],
  ['semi-condensed', 87.5],
  ['normal', 100],
  ['semi-expanded', 112.5],
  ['expanded', 125],
  ['extra-expanded', 150],
];
const esticar = (c: Ctx, largura: number) => {
  c.fontStretch = PASSOS.reduce((a, b) => (Math.abs(b[1] - largura) < Math.abs(a[1] - largura) ? b : a))[0];
};
function folha(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const tela = document.createElement('canvas');
  tela.width = w;
  tela.height = h;
  return [tela, tela.getContext('2d')!];
}
export function matrizQr(texto: string) {
  const { size, data } = QRCode.create(texto, { errorCorrectionLevel: 'M' }).modules;
  return { size, data };
}
function qr(c: Ctx, texto: string, x: number, y: number, lado: number) {
  const { size, data } = matrizQr(texto);
  const p = lado / size;
  c.fillStyle = PRETO;
  for (let i = 0; i < size * size; i++)
    if (data[i]) c.fillRect(x + (i % size) * p, y + Math.floor(i / size) * p, p + 0.6, p + 0.6);
}
function letreiro(c: Ctx, nome: string, x: number, y: number, w: number, h: number) {
  const arte = compor(nome, w, h);
  const altura = arte.corpo * arte.entrelinha;
  c.font = `860 ${arte.corpo}px ${FONTE}`;
  c.textBaseline = 'alphabetic';
  arte.linhas.forEach((l, i) => {
    esticar(c, l.largura);
    const real = c.measureText(l.texto).width;
    /* Com a fonte no limite de 150% a linha curta não chega à borda, e deve ficar assim. */
    const escala = l.largura >= 150 ? 1 : (w * 0.985) / real;
    c.save();
    c.translate(x, y + h - altura * (arte.linhas.length - 1 - i) - arte.corpo * 0.06);
    c.scale(escala, 1);
    c.fillText(l.texto, 0, 0);
    c.restore();
  });
  c.fontStretch = 'normal';
}
/* Quebra em até n linhas; o que passar disso termina em reticências. */
function linhas(c: Ctx, texto: string, w: number, n: number) {
  const saida: string[] = [];
  let atual = '';
  for (const letra of texto) {
    if (c.measureText(atual + letra).width <= w) {
      atual += letra;
      continue;
    }
    const corte = Math.max(...[' ', '-', '/'].map((s) => atual.lastIndexOf(s)));
    if (saida.length === n - 1) {
      while (atual && c.measureText(`${atual}…`).width > w) atual = atual.slice(0, -1);
      return [...saida, `${atual.trimEnd()}…`];
    }
    saida.push(corte > 0 ? atual.slice(0, corte + 1).trimEnd() : atual);
    atual = (corte > 0 ? atual.slice(corte + 1) : '') + letra;
  }
  return [...saida, atual];
}

export function desenharFrente(ev: Evento, tons: Tons) {
  const [tela, c] = folha(L, A);
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, L, A);
  c.fillStyle = tons.tinta;
  c.beginPath();
  c.roundRect(56, 176, L - 112, 590, 34);
  c.fill();
  c.fillStyle = tons.sobre;
  letreiro(c, ev.nome, 104, 224, L - 208, 494);

  if (ev.pessoa === null) {
    c.fillStyle = '#c9c7bf';
    c.fillRect(56, 900, L - 112, 4);
    c.fillRect(56, 1010, L - 112, 4);
    c.strokeStyle = '#c9c7bf';
    c.lineWidth = 4;
    c.strokeRect(58, 1090, 290, 290);
    return tela.toDataURL('image/png');
  }
  c.fillStyle = PRETO;
  c.font = `720 116px ${FONTE}`;
  c.fontStretch = 'condensed';
  const nome = linhas(c, ev.pessoa, L - 112, 2);
  nome.forEach((l, i) => c.fillText(l, 56, 892 + i * 112));
  c.fontStretch = 'normal';
  c.font = `450 46px ${TEXTO}`;
  if (nome.length < 2) c.fillText('Participante', 56, 966);
  qr(c, 'Crachá de exemplo', 56, 1090, 290);
  if (!ev.hora) {
    c.font = `450 44px ${TEXTO}`;
    ['Este QR é só seu.', 'Mostre na recepção.'].forEach((l, i) => c.fillText(l, 396, 1314 + i * 58));
    return tela.toDataURL('image/png');
  }
  c.save();
  c.translate(690, 1236);
  c.rotate(-0.13);
  c.strokeStyle = c.fillStyle = tons.texto;
  c.lineWidth = 13;
  c.textAlign = 'center';
  c.font = `860 104px ${FONTE}`;
  c.fontStretch = 'condensed';
  const caixa = c.measureText('Presente').width + 76;
  c.strokeRect(-caixa / 2, -118, caixa, 236);
  c.fillText('Presente', 0, -4);
  c.fontStretch = 'semi-expanded';
  c.font = `860 78px ${FONTE}`;
  c.fillText(ev.hora, 0, 84);
  c.restore();
  return tela.toDataURL('image/png');
}

export function desenharVerso(ev: Evento, tons: Tons) {
  const [tela, c] = folha(L, A);
  c.fillStyle = tons.tinta;
  c.fillRect(0, 0, L, A);
  c.fillStyle = tons.sobre;
  c.font = `760 96px ${FONTE}`;
  c.fontStretch = 'semi-condensed';
  c.fillText('Minhas presenças', 72, 330);
  c.font = `500 50px ${TEXTO}`;
  c.fontStretch = 'normal';
  const registros = [ev.hora ? `Entrada às ${ev.hora}` : 'Nenhuma leitura ainda'];
  for (let i = 0; i < 5; i++) {
    c.fillText(registros[i] ?? '', 72, 480 + i * 130);
    c.fillRect(72, 516 + i * 130, L - 144, 4);
  }
  linhas(c, `${DOMINIO}/e/${ev.slug}`, L - 144, 2).forEach((l, i) => c.fillText(l, 72, 1290 + i * 64));
  return tela.toDataURL('image/png');
}

/* A fita repete o nome do evento, tecido ao longo dela. */
export function desenharFita(nome: string, tons: Tons) {
  const [, regua] = folha(1, 1);
  const curto = [...nome.toLocaleUpperCase('pt-BR')].slice(0, 60).join('');
  const fonte = `800 92px ${FONTE}`;
  regua.font = fonte;
  const w = Math.ceil(regua.measureText(curto).width + 110);
  const [tela, c] = folha(w, 192);
  c.fillStyle = tons.fita;
  c.fillRect(0, 0, w, 192);
  c.fillStyle = tons.fitaLetra;
  c.font = fonte;
  c.fillText(curto, 55, 129);
  return tela.toDataURL('image/png');
}
