/* Só entra no navegador ao pedir o arquivo da gráfica. A mesma imagem de fundo serve para todas as páginas. */
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { A, FURO, L, type Caixa } from './arteCracha';

export type Folha = { partes: { dados: Uint8Array; x: number; y: number; l: number; a: number }[]; url: string };
export type Lote = { fundo: Uint8Array; qr: Caixa | null; folhas: Folha[] };

const mm = 90 / L, altura = mm * A, margem = 8, sangria = 3;
const pos = (px: number) => margem + px * mm;
const larguraTotal = 90 + 2*margem, alturaTotal = altura + 2*margem;
function caixa(recuo: number) {
  const pt = 72 / 25.4;
  return { bottomLeftX: recuo*pt, bottomLeftY: recuo*pt, topRightX: (larguraTotal-recuo)*pt, topRightY: (alturaTotal-recuo)*pt };
}

function cortes(doc: jsPDF) {
  const pagina = doc as jsPDF & { getCurrentPageInfo(): { pageContext: Record<string, unknown> } };
  Object.assign(pagina.getCurrentPageInfo().pageContext, { trimBox: caixa(margem), bleedBox: caixa(margem-sangria) });
  doc.setLineWidth(0.1).setDrawColor(0);
  for (const x of [margem, margem+90]) for (const y of [margem, margem+altura]) {
    const dx = x === margem ? -1 : 1, dy = y === margem ? -1 : 1;
    doc.line(x+4*dx, y, x+7*dx, y);
    doc.line(x, y+4*dy, x, y+7*dy);
  }
  // O furo do cordão.
  doc.setDrawColor(150).roundedRect(pos(FURO.x-FURO.l/2), pos(FURO.y-FURO.a/2), FURO.l*mm, FURO.a*mm, FURO.a*mm/2, FURO.a*mm/2);
}

function gerar({ fundo, qr, folhas }: Lote) {
  const doc = new jsPDF({ unit: 'mm', format: [larguraTotal, alturaTotal], compress: true, floatPrecision: 5 });
  const inicio = margem - sangria;
  for (let i = 0; i < Math.max(1, folhas.length); i++) {
    if (i) doc.addPage();
    doc.addImage(fundo, 'JPEG', inicio, inicio, 96, altura + 6, 'arte');
    cortes(doc);
    const folha = folhas[i];
    if (!folha) continue;
    folha.partes.forEach((p, n) => doc.addImage(p.dados, 'JPEG', pos(p.x), pos(p.y), p.l*mm, p.a*mm, `p${i}-${n}`));
    if (qr) {
    const codigo = { x: qr.x-qr.l/2, y: qr.y-qr.l/2, lado: qr.l };
    doc.setFillColor(255, 255, 255).roundedRect(pos(codigo.x), pos(codigo.y), qr.l*mm, qr.l*mm, qr.l*mm*0.06, qr.l*mm*0.06, 'F');
    // QR vetorial, com quatro módulos livres nas bordas.
    const m = QRCode.create(folha.url, { errorCorrectionLevel: 'M' }).modules;
    const u = codigo.lado * mm / (m.size + 8);
    doc.setFillColor(0, 0, 0);
    for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size;) {
      if (!m.get(y, x)) { x++; continue; }
      const primeiro = x++;
      while (x < m.size && m.get(y, x)) x++;
      doc.rect(pos(codigo.x)+(4+primeiro)*u, pos(codigo.y)+(4+y)*u, (x-primeiro)*u, u, 'F');
    }
    }
    if (i % 5 === 0 || i+1 === folhas.length) self.postMessage({ feitas: i+1 });
  }
  self.postMessage({ arquivo: doc.output('blob') });
}
self.onmessage = (e: MessageEvent<Lote>) => {
  try { gerar(e.data); }
  catch { self.postMessage({ erro: 'Não foi possível montar o PDF.' }); }
};
