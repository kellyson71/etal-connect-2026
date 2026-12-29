/* O crachá de verdade, pendurado no cordão (Lanyard, do React Bits). A arte é desenhada aqui, com os dados do evento. */
import QRCode from 'qrcode';
import { lazy, Suspense, useEffect, useMemo, useState, type ComponentProps } from 'react';
import { corValida, tinta } from '@/lib/datas';
import { desenharRetrato } from '@/lib/retrato';

const Lanyard = lazy(() => import('@/components/bits/Lanyard'));
export type Arte = { cor: string; evento: string; data: string; pessoa: string; retrato: number | null; campos?: readonly (readonly [string, string])[] };
const L = 1024, A = 1440;
const TITULO = '"Geologica Variable"', TEXTO = '"Onest Variable"';

function linhas(ctx: CanvasRenderingContext2D, texto: string, largura: number) {
  const r: string[] = [];
  for (const p of texto.split(/\s+/)) {
    const j = r.length ? `${r[r.length - 1]} ${p}` : p;
    if (r.length && ctx.measureText(j).width <= largura) r[r.length - 1] = j; else r.push(p);
  }
  return r;
}
/* Diminui a letra até o texto caber na largura e no número de linhas. */
function escrever(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, largura: number, maximo: number, vezes: number, fonte = TITULO) {
  let t = maximo, l: string[] = [];
  for (; t > 34; t -= 6) {
    ctx.font = `600 ${t}px ${fonte}`;
    l = linhas(ctx, texto, largura);
    if (l.length <= vezes && l.every((x2) => ctx.measureText(x2).width <= largura)) break;
  }
  l.slice(0, vezes).forEach((x2, i) => ctx.fillText(x2, x, y + t * 0.8 + i * t * 1.02));
  return y + Math.min(l.length, vezes) * t * 1.02;
}
function qr(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, lado: number) {
  const m = QRCode.create(texto, { errorCorrectionLevel: 'L' }).modules, u = lado / m.size;
  for (let j = 0; j < m.size; j++) for (let i = 0; i < m.size; i++) if (m.get(j, i)) ctx.fillRect(x + i * u, y + j * u, u + 0.6, u + 0.6);
}
function desenhar({ cor, evento, data, pessoa, retrato, campos }: Arte, soFrente?: number) {
  const tela = document.createElement('canvas');
  tela.width = L; tela.height = A;
  const ctx = tela.getContext('2d')!;
  const c = corValida(cor), t = tinta(cor);
  const fundo = () => { ctx.fillStyle = c; ctx.fillRect(0, 0, L, A); };
  fundo();
  ctx.fillStyle = t; ctx.letterSpacing = '-3px';
  const y = escrever(ctx, evento, 76, 196, L - 152, 138, 3);
  ctx.letterSpacing = '0px'; ctx.font = `500 46px ${TEXTO}`; ctx.fillText(data, 78, Math.min(y + 74, 664));
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(44, 716, L - 88, A - 760, 60); ctx.fill();
  desenharRetrato(ctx, retrato, 92, 764, 236);
  ctx.fillStyle = '#141b2b'; ctx.letterSpacing = '-1px'; escrever(ctx, pessoa, 372, 786, 540, 82, 2); ctx.letterSpacing = '0px';
  (campos || []).forEach(([k, v], i) => {
    const b = 1086 + i * 136;
    ctx.fillStyle = '#4a5468'; ctx.font = `500 36px ${TEXTO}`; ctx.fillText(k, 94, b);
    ctx.fillStyle = '#141b2b'; escrever(ctx, v, 94, b + 14, 500, 50, 1, TEXTO);
  });
  ctx.fillStyle = '#141b2b'; qr(ctx, `cracha:${evento}:${pessoa}`, L - 92 - 272, A - 92 - 272, 272);
  if (soFrente) {
    const menor = document.createElement('canvas');
    menor.width = soFrente; menor.height = (soFrente * A) / L;
    const m = menor.getContext('2d')!;
    m.imageSmoothingQuality = 'high'; m.drawImage(tela, 0, 0, menor.width, menor.height);
    return { frente: menor.toDataURL('image/jpeg', 0.9), verso: '' };
  }
  const frente = tela.toDataURL('image/jpeg', 0.92);
  fundo();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(152, 330, 720, 720, 70); ctx.fill();
  ctx.fillStyle = '#141b2b'; qr(ctx, `chegada:${evento}`, 222, 400, 580);
  ctx.fillStyle = t; ctx.textAlign = 'center'; escrever(ctx, evento, L / 2, 1130, L - 200, 76, 2);
  return { frente, verso: tela.toDataURL('image/jpeg', 0.92) };
}

const fontes = () => Promise.all([document.fonts.load(`600 90px ${TITULO}`), document.fonts.load(`500 40px ${TEXTO}`), document.fonts.load(`600 40px ${TEXTO}`)]).catch(() => null);
/** A frente do crachá como imagem parada, para listas e paredes. Vazio até as fontes chegarem. */
export function useFrentes(artes: readonly Arte[], largura: number) {
  const [r, setR] = useState<string[]>([]);
  const chave = JSON.stringify(artes);
  useEffect(() => {
    let vale = true;
    fontes().then(() => vale && setR((JSON.parse(chave) as Arte[]).map((a) => desenhar(a, largura).frente)));
    return () => { vale = false; };
  }, [chave, largura]);
  return r;
}

const temWebgl = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
/* `virar`: a cada número novo o crachá gira, e a arte troca quando ele está de lado. */
export function CrachaVivo({ arte, virar = 0, className, ...p }: { arte: Arte; virar?: number; className?: string } & Partial<ComponentProps<typeof Lanyard>>) {
  const [faces, setFaces] = useState<{ frente: string; verso: string } | null>(null);
  const [vivo] = useState(temWebgl);
  const chave = JSON.stringify(arte);
  useEffect(() => {
    let vale = true;
    const t = setTimeout(async () => {
      await fontes();
      if (vale) setFaces(desenhar(JSON.parse(chave) as Arte));
    }, 170);
    return () => { vale = false; clearTimeout(t); };
  }, [chave]);
  const fita = useMemo(() => {
    const [r, g, b] = [1, 3, 5].map((i) => Math.round(parseInt(corValida(arte.cor).slice(i, i + 2), 16) * 0.55));
    return `rgb(${r}, ${g}, ${b})`;
  }, [arte.cor]);
  if (!faces) return <div className={className} />;
  if (!vivo) return <div className={className}><img src={faces.frente} alt="" className="mx-auto h-[70%] translate-y-[12%] rounded-3xl shadow-2xl" /></div>;
  return <Suspense fallback={<div className={className} />}><Lanyard frontImage={faces.frente} backImage={faces.verso} cardColor="#ffffff" strapColor={fita} virar={virar} className={className} {...p} /></Suspense>;
}
