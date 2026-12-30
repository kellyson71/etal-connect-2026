import { baixar as trazer, fundoParaGrafica, imagemPronta, type Arte } from '@/components/CrachaVivo';
import type { Api, Evento, Inscrito } from './api';
import { A, FURO, CANTO, L, POSICOES, alturaDe, preencher, recorte, tela, type CrachaSalvo } from './arteCracha';
import { corDeTela } from './cor';
import { periodo } from './datas';
import { urlDaLogo } from './marca';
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
/** Só o formato do crachá, com o furo e os cantos vazados: a equipe desenha por cima. */
export async function baixarModelo(tipo: 'png' | 'pdf') {
  if (tipo === 'png') {
    const c = tela(), ctx = c.getContext('2d')!;
    recorte(ctx);
    ctx.fillStyle = '#fff';
    ctx.fill('evenodd');
    return baixar(await imagem(c, 'image/png'), 'cracha-recorte.png');
  }
  const { jsPDF } = await import('jspdf');
  const k = 90 / L, pdf = new jsPDF({ unit: 'mm', format: [90, A * k] });
  pdf.setLineWidth(0.2).setDrawColor(120);
  pdf.roundedRect(0.1, 0.1, 89.8, A * k - 0.2, CANTO * k, CANTO * k);
  pdf.roundedRect((FURO.x - FURO.l / 2) * k, (FURO.y - FURO.a / 2) * k, FURO.l * k, FURO.a * k, FURO.a * k / 2, FURO.a * k / 2);
  baixar(pdf.output('blob'), 'cracha-recorte.pdf');
}

/** Refaz o fundo de um modelo pronto com o que o evento tem agora e devolve o que se guarda nos ajustes. */
export async function pintarFundo(ev: Api, arte: Arte): Promise<string> {
  const c = await fundoParaGrafica(arte);
  return (await ev.post<{ url: string }>('/org/configuracoes/imagem', { dados: c.toDataURL('image/jpeg', 0.92) })).url;
}
export const arteDoEvento = (e: Evento, cor = e.cor, logo = e.logo): Arte => ({
  evento: e.sigla || e.nome, cor, data: periodo(e.inicio, e.fim, false), acima: e.local || e.cidade, logo: urlDaLogo(logo, e.slug), pessoa: '', retrato: null, qr: e.url,
});
/** Data, nome ou local mudaram: o fundo guardado, que o app e a gráfica usam, acompanha. */
export async function atualizarCracha(ev: Api, e: Evento) {
  const { ajustes } = await ev.get<{ ajustes: { cracha?: CrachaSalvo | null } & Record<string, unknown> }>('/org/configuracoes');
  const c = ajustes.cracha;
  if (!c?.modelo || c.modelo === 'proprio') return;
  await ev.put('/org/configuracoes', { ...ajustes, cracha: { ...c, arte: await pintarFundo(ev, { ...arteDoEvento(e), modelo: c.modelo }) } });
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
      const viewport = pagina.getViewport({ scale: Math.max(L / base.width, A / base.height) });
      await pagina.render({ canvas: c, viewport, transform: [1, 0, 0, 1, (L - viewport.width) / 2, (A - viewport.height) / 2] }).promise;
    } catch { throw new Error('Não foi possível ler a primeira página do PDF.'); }
    finally { await tarefa.destroy(); }
  } else {
    if (!['image/jpeg', 'image/png'].includes(arquivo.type)) throw new Error('Escolha um PNG, JPG ou PDF.');
    const img = new Image();
    img.src = URL.createObjectURL(arquivo);
    try {
      await img.decode();
      ctx.imageSmoothingQuality = 'high';
      const k = Math.max(L / img.naturalWidth, A / img.naturalHeight), l = img.naturalWidth * k, a = img.naturalHeight * k;
      // Atrás, a mesma arte um pouco maior: a cor continua nos cantos e no furo vazados, e a gráfica corta sem sobrar branco.
      for (const z of [1.15, 1]) ctx.drawImage(img, (L - l * z) / 2, (A - a * z) / 2, l * z, a * z);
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
  const base = await fundoParaGrafica(arte);
  const fundo = await jpg(comSangria(base));
  const p = arte.posicoes || POSICOES[arte.modelo || (arte.fundo ? 'proprio' : 'classico')];
  const folhas: Folha[] = [];
  if (inscritos) {
    const c = tela(), ctx = c.getContext('2d')!;
    const ids = new Set<number>();
    let pagina = 1, lidos = 0;
    for (;;) {
      sinal.throwIfAborted();
      const { itens, total } = await ev.get<{ itens: Inscrito[]; total: number }>(`/org/inscritos?situacao=confirmada&pagina=${pagina++}`);
      for (const { pessoa, foto, situacao } of itens) {
        sinal.throwIfAborted();
        if (situacao !== 'confirmada' || ids.has(pessoa.id)) continue;
        ids.add(pessoa.id);
        const url = new URL(evento.url, location.origin);
        url.search = '';
        url.hash = '';
        url.searchParams.set('perfil', String(pessoa.id));
        const retrato = !p.foto || !foto ? undefined : foto.startsWith('/api/') ? ev.url(foto.slice(4)) : foto;
        await trazer(retrato);
        ctx.drawImage(base, 0, 0);
        preencher(ctx, p, { nome: pessoa.nome, linha: pessoa.curso || pessoa.instituicao || '', foto: imagemPronta(retrato), cor: corDeTela(arte.cor) });
        const partes: Folha['partes'] = [];
        for (const caixa of [p.foto, p.nome, p.linha]) {
          if (!caixa) continue;
          const l = caixa.l, a = alturaDe(caixa), x = Math.round(caixa.x - l / 2), y = Math.round(caixa.y - a / 2), pedaco = tela(l, a);
          pedaco.getContext('2d')!.drawImage(c, -x, -y);
          partes.push({ dados: await jpg(pedaco), x, y, l, a });
        }
        folhas.push({ partes, url: url.href });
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
      worker.postMessage({ fundo, qr: p.qr || null, folhas } satisfies Lote);
    });
    baixar(arquivo, `cracha-${evento.slug}-${inscritos ? 'confirmados' : 'em-branco'}.pdf`);
  } finally { worker.terminate(); }
}
