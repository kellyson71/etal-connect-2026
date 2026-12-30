/* Medidas em pixels na frente do crachá. O app usa essas mesmas posições em porcentagem. */
export const L = 1024, A = 1440;
export const foto = { x: 512, y: 442, raio: 166 };
export const nome = { x: 64, y: 636, largura: 896, altura: 244 };
export const codigo = { x: 296, y: 928, lado: 432 };
export const padrao = {
  foto: { x: 512, y: 590, raio: 182 },
  nome: { ...nome, y: 786 },
  codigo: { x: 366, y: 1040, lado: 292 },
};
export const proprio = { foto, nome, codigo };
type Pincel = CanvasRenderingContext2D;

export function tela(l = L, a = A) {
  const c = document.createElement('canvas');
  c.width = l;
  c.height = a;
  return c;
}

export function reservas(ctx: Pincel, modelo = false) {
  ctx.save();
  ctx.strokeStyle = '#456284';
  ctx.setLineDash([14, 10]);
  ctx.lineWidth = 4;
  ctx.textAlign = 'center';
  ctx.font = 'bold 40px sans-serif';
  const marcar = (texto: string, x: number, y: number) => {
    ctx.fillStyle = modelo ? '#e8eef9' : 'white';
    ctx.fill();
    if (modelo) {
      ctx.stroke();
      ctx.fillStyle = '#284368';
      ctx.fillText(texto, x, y + 14);
    }
  };
  // A margem cobre também a suavização das bordas e a compressão da imagem enviada.
  const m = modelo ? 16 : 0;
  ctx.beginPath();
  ctx.arc(foto.x, foto.y, foto.raio - m, 0, 2 * Math.PI);
  marcar('Foto', foto.x, foto.y);
  ctx.beginPath();
  ctx.roundRect(nome.x + m, nome.y + m, nome.largura - 2*m, nome.altura - 2*m, 36);
  marcar('Nome e curso', L/2, nome.y + nome.altura/2);
  ctx.beginPath();
  ctx.roundRect(codigo.x + m, codigo.y + m, codigo.lado - 2*m, codigo.lado - 2*m, 36);
  marcar('QR', L/2, codigo.y + codigo.lado/2);
  ctx.restore();
}

export function identificar(ctx: Pincel, pessoa: string, linha: string) {
  const largura = nome.largura - 72;
  ctx.save();
  ctx.fillStyle = '#141b2b';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const palavras = pessoa.trim().split(/\s+/);
  let linhas: string[] = [];
  let tamanho = 82;
  for (; tamanho >= 36; tamanho -= 2) {
    ctx.font = `700 ${tamanho}px "Geologica Variable", sans-serif`;
    linhas = [''];
    for (const palavra of palavras) {
      const i = linhas.length - 1;
      const juntas = (linhas[i] + ' ' + palavra).trim();
      if (!i && linhas[i] && ctx.measureText(juntas).width > largura) linhas.push(palavra);
      else linhas[i] = juntas;
    }
    if (linhas.every((l) => ctx.measureText(l).width <= largura)) break;
  }
  const centro = nome.altura / 2 - (linha ? 30 : 0);
  linhas.forEach((l, i) => ctx.fillText(l, nome.largura/2, centro + (i - (linhas.length - 1)/2) * tamanho, largura));
  ctx.font = '600 44px "Onest Variable", sans-serif';
  ctx.fillStyle = '#4a5468';
  ctx.fillText(linha, nome.largura/2, nome.altura - 43, largura);
  ctx.restore();
}
