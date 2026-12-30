import { fundoParaGrafica, type Arte } from '@/components/CrachaVivo';
import type { Api, Evento, Inscrito } from './api';
import { A, L, tela, reservas, nome, identificar } from './arteCracha';
import type { Folha, Lote } from './grafica.worker';

function baixar(dados: Blob, arquivo: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(dados);
  a.download = arquivo;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function imagem(c: HTMLCanvasElement, tipo = 'image/jpeg') {
  return new Promise<Blob>((ok, falha) => c.toBlob((b) => b ? ok(b) : falha(new Error('Não foi possível gerar a imagem.')), tipo, 0.95));
}
async function jpg(c: HTMLCanvasElement) {
  return new Uint8Array(await (await imagem(c)).arrayBuffer());
}
export async function baixarModelo(tipo: 'png' | 'pdf') {
  const c = tela(), ctx = c.getContext('2d')!;
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, L, A);
  reservas(ctx, true);
  const png = await imagem(c, 'image/png');
  if (tipo === 'png') return baixar(png, 'modelo-cracha.png');
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'px', hotfixes: ['px_scaling'], format: [L, A], compress: true });
  pdf.addImage(new Uint8Array(await png.arrayBuffer()), 'PNG', 0, 0, L, A);
  baixar(pdf.output('blob'), 'modelo-cracha.pdf');
}

export async function lerArte(arquivo: File) {
  const c = tela(), ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, L, A);
  if (arquivo.type === 'application/pdf' || /\.pdf$/i.test(arquivo.name)) {
    const [pdf, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?worker&url')]);
    pdf.GlobalWorkerOptions.workerSrc = worker.default;
    const tarefa = pdf.getDocument({ data: await arquivo.arrayBuffer() });
    try {
      const pagina = await (await tarefa.promise).getPage(1);
      const base = pagina.getViewport({ scale: 1 });
      const viewport = pagina.getViewport({ scale: L / base.width });
      await pagina.render({ canvas: c, viewport, transform: [1, 0, 0, A/viewport.height, 0, 0] }).promise;
    } catch { throw new Error('Não foi possível ler a primeira página do PDF.'); }
    finally { await tarefa.destroy(); }
  } else {
    if (!['image/jpeg', 'image/png'].includes(arquivo.type)) throw new Error('Escolha um PNG, JPG ou PDF.');
    const img = new Image();
    img.src = URL.createObjectURL(arquivo);
    try {
      await img.decode();
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, L, A);
    } catch { throw new Error('Não foi possível abrir a imagem.'); }
    finally { URL.revokeObjectURL(img.src); }
  }
  for (const qualidade of [0.94, 0.84, 0.7, 0.55]) {
    const dados = c.toDataURL('image/jpeg', qualidade);
    if (dados.length < 2 * 1024 * 1024) return dados;
  }
  throw new Error('Escolha uma imagem menor.');
}

/* Estende as bordas espelhadas, sem mudar a escala da arte dentro do corte. */
function comSangria(frente: HTMLCanvasElement) {
  const b = Math.round(3*L/90);
  const c = tela(L+2*b, A+2*b), ctx = c.getContext('2d')!;
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) {
    ctx.setTransform(x ? -1 : 1, 0, 0, y ? -1 : 1, b + (x > 0 ? 2*L : 0), b + (y > 0 ? 2*A : 0));
    ctx.drawImage(frente, 0, 0);
  }
  return c;
}

export async function exportar(ev: Api, evento: Evento, arte: Arte, inscritos: boolean, avisar: (texto: string) => void, sinal: AbortSignal) {
  avisar('Preparando a arte');
  const fundo = await jpg(comSangria(await fundoParaGrafica(arte)));
  const folhas: Folha[] = [];
  if (inscritos) {
    const c = tela(nome.largura - 72, nome.altura), ctx = c.getContext('2d')!;
    const ids = new Set<number>();
    let pagina = 1, lidos = 0;
    for (;;) {
      sinal.throwIfAborted();
      const { itens, total } = await ev.get<{ itens: Inscrito[]; total: number }>(`/org/inscritos?situacao=confirmada&pagina=${pagina++}`);
      for (const { pessoa: p, situacao } of itens) {
        sinal.throwIfAborted();
        if (situacao !== 'confirmada' || ids.has(p.id)) continue;
        ids.add(p.id);
        const url = new URL(evento.url, location.origin);
        url.search = '';
        url.hash = '';
        url.searchParams.set('perfil', String(p.id));
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.save(); ctx.translate(-36, 0);
        identificar(ctx, p.nome, p.curso || p.instituicao || 'Participante');
        ctx.restore();
        const partes = p.nome.trim().split(/\s+/);
        const iniciais = (partes[0][0] + (partes.length > 1 ? partes.at(-1)![0] : '')).toUpperCase().replace(/[^A-ZÀ-Ü]/g, '');
        folhas.push({ nome: await jpg(c), iniciais, url: url.href });
        if (folhas.length % 5 === 1) avisar(`Nomes · ${folhas.length} de ${total}`);
      }
      lidos += itens.length;
      if (lidos >= total || !itens.length) break;
    }
    if (!folhas.length) throw new Error('Ainda não há inscrições confirmadas.');
  }
  sinal.throwIfAborted();
  avisar('Montando o PDF');
  const worker = new Worker(new URL('./grafica.worker.ts', import.meta.url), { type: 'module' });
  try {
    const arquivo = await new Promise<Blob>((ok, falha) => {
      sinal.addEventListener('abort', () => falha(sinal.reason), { once: true });
      worker.onerror = () => falha(new Error('Não foi possível gerar o PDF.'));
      worker.onmessage = ({ data }) => {
        if (data.erro) falha(new Error(data.erro));
        else if (data.arquivo) ok(data.arquivo);
        else avisar(`QR · ${data.feitas} de ${folhas.length}`);
      };
      worker.postMessage({ fundo, personalizado: !!arte.fundo, folhas } satisfies Lote);
    });
    baixar(arquivo, `cracha-${evento.slug}-${inscritos ? 'confirmados' : 'em-branco'}.pdf`);
  } finally { worker.terminate(); }
}
