/* O crachá de verdade, pendurado no cordão (Lanyard, do React Bits). A arte é desenhada aqui, com os dados do evento. */
import { L, A, POSICOES, preencher, tela as novaTela, type Modelo, type Posicoes } from '@/lib/arteCracha';
import QRCode from 'qrcode';
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import seda from '@/assets/seda.webp';
import { corDeTela } from '@/lib/cor';
import { corValida, tinta } from '@/lib/datas';
import { desenharSimbolo, temFundo } from '@/lib/marca';
import { desenharRetrato } from '@/lib/retrato';

const Lanyard = lazy(() => import('@/components/bits/Lanyard'));
export type Arte = { /** Sem modelo, vale o desenho da entrada do app. */ modelo?: Modelo; posicoes?: Posicoes | null; fundo?: string; cor: string; evento: string; data: string; pessoa: string; retrato: number | null; campos?: readonly (readonly [string, string])[]; marca?: string; semente?: string; qr?: string; /** Linha pequena acima do nome do evento. */ acima?: string; papel?: string; fita?: string; vazio?: string; /** Endereço da foto da pessoa; sem ela, entra o retrato desenhado. */ foto?: string; /** Logo no lugar do nome do evento, no topo. */ logo?: string; /** Degradê do topo, quando a marca tem um. */ cores?: readonly [string, string]; /** A face mostra só o QR, grande. */ soQr?: boolean };

const TITULO = '"Geologica Variable"', TEXTO = '"Onest Variable"';

function linhas(ctx: CanvasRenderingContext2D, texto: string, largura: number) {
  const r: string[] = [];
  for (const p of texto.split(/\s+/)) {
    const j = r.length ? `${r[r.length - 1]} ${p}` : p;
    if (r.length && ctx.measureText(j).width <= largura) r[r.length - 1] = j; else r.push(p);
  }
  return r;
}
/* Um endereço comprido quebra antes do caminho (site.com /e/evento) ou depois do subdomínio. */
const quebravel = (v: string) => (v.includes('/') ? v.replace('/', ' /') : v.replace('.', ' .'));
const caber = (ctx: CanvasRenderingContext2D, t: string, largura: number) => {
  if (ctx.measureText(t).width <= largura) return t;
  while (t && ctx.measureText(`${t}…`).width > largura) t = t.slice(0, -1);
  return `${t}…`;
};
/* Diminui a letra até o texto caber na largura e no número de linhas. */
function escrever(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, largura: number, maximo: number, vezes: number, fonte = TITULO, minimo = 34) {
  let t = maximo, l: string[] = [];
  for (; t > minimo; t -= 4) {
    ctx.font = `${fonte === TITULO ? 700 : 600} ${t}px ${fonte}`;
    l = linhas(ctx, texto, largura);
    if (l.length <= vezes && l.every((x2) => ctx.measureText(x2).width <= largura)) break;
  }
  l.slice(0, vezes).forEach((x2, i) => ctx.fillText(caber(ctx, x2, largura), x, y + t * 0.8 + i * t * 1.02));
  return y + Math.min(l.length, vezes) * t * 1.02;
}
function qr(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, lado: number) {
  const m = QRCode.create(texto, { errorCorrectionLevel: 'L' }).modules, u = lado / m.size;
  for (let j = 0; j < m.size; j++) for (let i = 0; i < m.size; i++) if (m.get(j, i)) ctx.fillRect(x + i * u, y + j * u, u + 0.6, u + 0.6);
}
/* Logos já baixadas: com elas à mão, o desenho é imediato. */
const logos = new Map<string, HTMLImageElement | null>();
export const baixar = (src?: string) => new Promise<void>((ok) => {
  if (!src || logos.has(src)) return ok();
  const i = new Image(); i.crossOrigin = 'anonymous';
  i.onload = () => { logos.set(src, i); ok(); };
  i.onerror = () => { logos.set(src, null); ok(); };
  i.src = src;
});

const mistura = (cor: string, com: number, q: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(corValida(cor).slice(i, i + 2), 16) * (1 - q) + com * q).toString(16).padStart(2, '0')).join('')}`;
/* O fundo da marca: a cor em degradê, um brilho no canto e o cetim (Silk, do React Bits, em um quadro parado). */
function pintarMarca(ctx: CanvasRenderingContext2D, cor: string, alto: number, cores?: readonly [string, string]) {
  const escura = tinta(cor) === '#ffffff';
  const g = ctx.createLinearGradient(0, 0, L * 0.28, alto);
  g.addColorStop(0, cores?.[0] || mistura(cor, 255, escura ? 0.06 : 0.22)); g.addColorStop(1, cores?.[1] || mistura(cor, 0, escura ? 0.32 : 0.04));
  ctx.fillStyle = g; ctx.fillRect(0, 0, L, alto);
  if (!cores) {
  const luz = ctx.createRadialGradient(L * 0.88, 0, 0, L * 0.88, 0, L * 0.72);
  luz.addColorStop(0, `${mistura(cor, 255, escura ? 0.3 : 0.6)}cc`); luz.addColorStop(1, `${mistura(cor, 255, 0.3)}00`);
  ctx.fillStyle = luz; ctx.fillRect(0, 0, L, alto); }
  // Dobras de cetim por cima da cor. Cada cor pega um pedaço diferente do tecido.
  const pano = logos.get(seda);
  if (pano) { const corte = (parseInt(cor.slice(1), 16) % 5) / 5 * Math.max(0, A - alto); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, L, alto); ctx.clip(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.24; ctx.drawImage(pano, 0, -corte, L, A); ctx.restore(); }
}
/* O crachá da entrada do app: marca no topo, a foto na emenda, o nome, a faixa do QR e o rodapé.
   `marca` presente (mesmo vazia) faz o crachá do evento, com a logo no lugar da foto. Sem pessoa, fica em branco. */
const TOPO = 590;
/* A logo cabendo na caixa, ou o nome do evento quando não há logo. */
function marcaEm(ctx: CanvasRenderingContext2D, a: Arte, x: number, y: number, l: number, h: number, esquerda?: boolean) {
  const i = a.logo ? logos.get(a.logo) : null;
  if (i) { const k = Math.min(l / i.width, h / i.height); ctx.drawImage(i, esquerda ? x : x + (l - i.width * k) / 2, y + (h - i.height * k) / 2, i.width * k, i.height * k); return; }
  ctx.textAlign = esquerda ? 'left' : 'center'; ctx.letterSpacing = '-2px';
  escrever(ctx, a.evento, esquerda ? x : x + l / 2, y + h * 0.2, l, h * 0.72, 1, TITULO, 34); ctx.letterSpacing = '0px';
}
/* O fundo de cada modelo pronto, sem os dados da pessoa. */
function pintarModelo(ctx: CanvasRenderingContext2D, modelo: Modelo, a: Arte) {
  const { cor, cores, data, acima } = a, t = tinta(cores ? cores[0] : cor), papel = (a.papel || 'Participante').toLocaleUpperCase('pt-BR');
  const rodape = (x: number, y: number, c: string, tam = 38) => { ctx.fillStyle = c; ctx.textAlign = 'left'; ctx.font = `700 ${tam}px ${TITULO}`; ctx.letterSpacing = '7px'; ctx.fillText(papel, x, y); ctx.letterSpacing = '0px'; };
  if (modelo === 'proprio') { const i = a.fundo && logos.get(a.fundo); if (i) ctx.drawImage(i, 0, 0, L, A); return; }
  if (modelo === 'classico') {
    pintarMarca(ctx, cor, TOPO, cores); ctx.fillStyle = t; marcaEm(ctx, a, 162, 172, 700, 208);
    ctx.save(); ctx.shadowColor = 'rgba(15,28,64,.32)'; ctx.shadowBlur = 44; ctx.shadowOffsetY = 20; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(L / 2, TOPO, 182, 0, 7); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#f0f3f9'; ctx.beginPath(); ctx.roundRect(66, 1038, L - 132, 248, 46); ctx.fill();
    const onde = acima || '';
    ctx.textAlign = 'left';
    [['Quando', data], ...(onde ? [['Onde', onde]] : [])].forEach(([k, v], i, l) => { const y = l.length > 1 ? 1066 + i * 98 : 1114; ctx.fillStyle = '#5d6980'; ctx.font = `500 30px ${TEXTO}`; ctx.fillText(k, 330, y + 28); ctx.fillStyle = '#141b2b'; escrever(ctx, v, 330, y + 38, 600, 44, 1, TEXTO, 26); });
    ctx.fillStyle = mistura(cor, 255, 0.86); ctx.fillRect(0, 1326, L, A - 1326);
    return rodape(66, 1398, t === '#ffffff' ? corValida(cor) : '#141b2b');
  }
  if (modelo === 'limpo') {
    ctx.save(); ctx.translate(0, 1220); pintarMarca(ctx, cor, 220, cores); ctx.restore();
    ctx.strokeStyle = mistura(cor, 255, 0.8); ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(L / 2, 370, 218, 0, 7); ctx.stroke();
    ctx.fillStyle = t; marcaEm(ctx, a, 72, 1256, 440, 148, true);
    ctx.fillStyle = t; ctx.textAlign = 'right'; ctx.font = `600 40px ${TEXTO}`; ctx.fillText(data, L - 72, 1344);
    return;
  }
  pintarMarca(ctx, cor, A, cores);
  if (modelo === 'cheio') {
    ctx.fillStyle = t; marcaEm(ctx, a, 72, 164, 560, 156, true);
    ctx.fillStyle = t; ctx.textAlign = 'left'; ctx.font = `600 40px ${TEXTO}`; ctx.fillText(data, 72, 1294);
    return rodape(72, 1366, t);
  }
  ctx.fillStyle = t; marcaEm(ctx, a, 74, 1292, 380, 96, true);
}
function desenharModelo(ctx: CanvasRenderingContext2D, modelo: Modelo, a: Arte, imprimir: boolean) {
  pintarModelo(ctx, modelo, a);
  if (imprimir) return;
  const p = a.posicoes || POSICOES[modelo], doEvento = a.marca !== undefined;
  preencher(ctx, p, { nome: a.pessoa || a.evento, linha: doEvento ? a.data : a.campos?.[0]?.[1] || '', foto: logos.get(a.foto || a.marca || ''), inteira: doEvento, cor: corValida(a.cor) });
  if (p.qr) {
    const { x, y, l } = p.qr;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(x - l / 2, y - l / 2, l, l, l * 0.1); ctx.fill();
    ctx.fillStyle = '#141b2b'; qr(ctx, a.qr || `cracha:${a.evento}`, x - l * 0.4, y - l * 0.4, l * 0.8);
  }
}
/** Desenha o crachá numa tela já preparada; usada pelo editor de posições. */
export function pintarCracha(tela: HTMLCanvasElement, arte: Arte) { desenharFrente(tela, { ...arte, cor: corDeTela(arte.cor) }); }
export const prepararArte = (a: Arte) => Promise.all([fontes(), baixar(seda), baixar(a.marca), baixar(a.foto), baixar(a.logo), baixar(a.fundo)]);
export const imagemPronta = (src?: string) => (src ? logos.get(src) : null);
function desenharFrente(tela: HTMLCanvasElement, crua: Arte, imprimir = false) {
  const { cor, evento, data, pessoa, retrato, campos = [], marca, semente, qr: destino, acima, papel, vazio, foto, logo: topo, cores } = crua;
  const ctx = tela.getContext('2d')!, t = tinta(cores ? cores[0] : cor), doEvento = marca !== undefined, branco = !doEvento && !pessoa;
  ctx.save(); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, L, A);
  const modelo = crua.modelo || (crua.fundo ? 'proprio' : imprimir ? 'classico' : null);
  if (modelo) { desenharModelo(ctx, modelo, crua, imprimir); ctx.restore(); return; }
  pintarMarca(ctx, cor, TOPO, cores);
  ctx.textAlign = 'center'; ctx.fillStyle = t;
  const alto = acima || (doEvento ? '' : data);
  if (alto) { ctx.globalAlpha = 0.78; ctx.letterSpacing = '7px'; escrever(ctx, alto.toLocaleUpperCase('pt-BR'), L / 2 + 3, 158, L - 200, 36, 1, TEXTO, 22); ctx.globalAlpha = 1; }
  ctx.letterSpacing = '-4px';
  // Uma linha fica maior; duas descem um pouco para caber antes da foto.
  const tela2 = document.createElement('canvas').getContext('2d')!; tela2.font = `700 100px ${TITULO}`;
  const curta = tela2.measureText(evento).width < L - 150;
  const lt = topo ? logos.get(topo) : null;
  if (lt) { const k = Math.min(600 / lt.width, 196 / lt.height); ctx.drawImage(lt, (L - lt.width * k) / 2, 296 - (lt.height * k) / 2, lt.width * k, lt.height * k); }
  else escrever(ctx, evento, L / 2, curta ? 226 : 204, L - 130, curta ? 150 : 100, curta ? 1 : 2, TITULO, 40);
  ctx.letterSpacing = '0px';
  const R = 182, cx = L / 2, cy = TOPO;
  ctx.save(); ctx.shadowColor = 'rgba(15,28,64,.32)'; ctx.shadowBlur = 44; ctx.shadowOffsetY = 20; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill(); ctx.restore();
  const r = R - 17;
  if (branco) {
    ctx.fillStyle = '#f1f4f9'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#c3cddd'; ctx.lineWidth = 7; ctx.setLineDash([22, 16]); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = '#a5b1c7'; ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx, cy - 34, 36, 0, 7); ctx.moveTo(cx - 62, cy + 74); ctx.arc(cx, cy + 74, 62, Math.PI, 0); ctx.stroke();
  } else {
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
    const logo = marca ? logos.get(marca) : null;
    const rosto = foto ? logos.get(foto) : null;
    if (rosto) { const k = Math.max((r * 2) / rosto.width, (r * 2) / rosto.height); ctx.drawImage(rosto, cx - (rosto.width * k) / 2, cy - (rosto.height * k) / 2, rosto.width * k, rosto.height * k); }
    else if (!doEvento) desenharRetrato(ctx, retrato, cx - r, cy - r, r * 2);
    else if (logo) { const u = temFundo(logo) ? r * 2 : r * 1.32, k = Math.min(u / logo.width, u / logo.height), w = logo.width * k, h = logo.height * k; ctx.drawImage(logo, cx - w / 2, cy - h / 2, w, h); }
    else { const u = r * 1.24; ctx.fillStyle = tinta(cor) === '#ffffff' ? '#ffffff' : corValida(cor); ctx.fillRect(cx - r, cy - r, r * 2, r * 2); desenharSimbolo(ctx, semente ?? evento, cor, cx - u / 2, cy - u / 2, u); }
    ctx.restore();
  }
  ctx.letterSpacing = '-2px'; ctx.fillStyle = branco ? '#9aa6bc' : '#141b2b';
  const y = escrever(ctx, branco ? 'Seu nome' : doEvento ? data : pessoa, cx, 802, L - 150, 88, 2, TITULO, 44);
  ctx.letterSpacing = '0px';
  if (branco) { ctx.strokeStyle = '#ccd4e2'; ctx.lineWidth = 5; ctx.setLineDash([18, 13]); ctx.beginPath(); ctx.moveTo(230, y + 14); ctx.lineTo(L - 230, y + 14); ctx.stroke(); ctx.setLineDash([]); }
  const [sub, ...resto] = campos;
  if (sub) { ctx.fillStyle = branco ? '#8592aa' : '#4a5468'; escrever(ctx, sub[1], cx, Math.min(y + (branco ? 38 : 18), 978), L - 160, 48, 1, TEXTO, 30); }
  ctx.textAlign = 'start';
  ctx.fillStyle = '#f0f3f9'; ctx.beginPath(); ctx.roundRect(66, 1056, L - 132, 216, 46); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(88, 1078, 172, 172, 26); ctx.fill();
  if (branco) { ctx.strokeStyle = '#ccd4e2'; ctx.lineWidth = 5; ctx.setLineDash([16, 12]); ctx.stroke(); ctx.setLineDash([]); ctx.strokeStyle = '#a5b1c7'; ctx.lineWidth = 9; for (const [i, j] of [[0, 0], [1, 0], [0, 1]]) { ctx.beginPath(); ctx.roundRect(134 + i * 48, 1124 + j * 48, 32, 32, 8); ctx.stroke(); } ctx.fillStyle = '#a5b1c7'; ctx.fillRect(180, 1170, 14, 14); ctx.fillRect(202, 1192, 14, 14); }
  else { ctx.fillStyle = '#141b2b'; qr(ctx, destino || `cracha:${evento}:${pessoa}`, 104, 1094, 140); }
  if (branco) { ctx.fillStyle = '#5d6980'; ctx.font = `500 42px ${TEXTO}`; (vazio || 'Seu QR aparece aqui|depois de entrar').split('|').forEach((x, i, l) => ctx.fillText(x, 300, (l.length > 1 ? 1152 : 1180) + i * 54)); }
  else (resto.length ? resto : destino ? ([['Endereço', destino.replace(/^https?:\/\//, '').replace(/\/$/, '')]] as const) : []).slice(0, 2).forEach(([k, v], i, l) => { const b = l.length > 1 ? 1080 + i * 88 : k === 'Endereço' && v.length > 30 ? 1102 : 1118; ctx.fillStyle = '#5d6980'; ctx.font = `500 30px ${TEXTO}`; ctx.fillText(k, 300, b + 26); ctx.fillStyle = '#141b2b'; ctx.font = `600 34px ${TEXTO}`; const longo = k === 'Endereço' && ctx.measureText(v).width > L - 400; escrever(ctx, longo ? quebravel(v) : v, 300, b + 34, L - 400, longo ? 38 : 44, longo ? 2 : 1, TEXTO, 28); });
  ctx.fillStyle = branco ? '#e2e8f1' : mistura(cor, 255, 0.86); ctx.fillRect(0, 1314, L, A - 1314);
  ctx.fillStyle = branco ? '#7f8ba2' : tinta(cor) === '#ffffff' ? corValida(cor) : '#141b2b'; ctx.font = `700 40px ${TITULO}`; ctx.letterSpacing = '7px';
  ctx.fillText((papel || (doEvento ? 'Evento' : branco ? 'Credencial' : 'Participante')).toLocaleUpperCase('pt-BR'), 66, 1392);
  if (!doEvento && acima) { ctx.letterSpacing = '0px'; ctx.textAlign = 'right'; ctx.font = `600 38px ${TEXTO}`; ctx.fillStyle = '#4a5468'; ctx.fillText(data, L - 66, 1391); }
  ctx.restore();
}
function desenharVerso(tela: HTMLCanvasElement, { cor, evento, qr: destino, logo, cores }: Arte) {
  const ctx = tela.getContext('2d')!, lt = logo ? logos.get(logo) : null;
  ctx.save(); pintarMarca(ctx, cor, A, cores);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(142, 300, 740, 740, 84); ctx.fill();
  ctx.fillStyle = '#141b2b'; qr(ctx, destino || `chegada:${evento}`, 218, 376, 588);
  ctx.fillStyle = tinta(cor); ctx.textAlign = 'center'; ctx.letterSpacing = '-2px'; if (lt) { const k = Math.min(620 / lt.width, 220 / lt.height); ctx.drawImage(lt, (L - lt.width * k) / 2, 1210 - (lt.height * k) / 2, lt.width * k, lt.height * k); } else escrever(ctx, evento, L / 2, 1120, L - 170, 92, 2, TITULO, 44); ctx.restore();
}
let temFontes = false;
const fontes = () => Promise.all([document.fonts.load(`700 90px ${TITULO}`), document.fonts.load(`500 40px ${TEXTO}`), document.fonts.load(`600 40px ${TEXTO}`)]).catch(() => null).then(() => { temFontes = true; });
export async function fundoParaGrafica(arte: Arte) {
  await prepararArte(arte);
  if (arte.fundo && !logos.get(arte.fundo)) throw new Error('Não foi possível abrir a arte do crachá.');
  const frente = novaTela();
  desenharFrente(frente, { ...arte, cor: corDeTela(arte.cor) }, true);
  return frente;
}

/** A frente do crachá como imagem parada, para listas e paredes. Vazio até as fontes chegarem. */
export function useFrentes(artes: readonly Arte[], largura: number) {
  const [r, setR] = useState<string[]>([]);
  const chave = JSON.stringify(artes);
  useEffect(() => {
    let vale = true;
    const as = (JSON.parse(chave) as Arte[]).map((a) => ({ ...a, cor: corDeTela(a.cor) }));
    Promise.all([fontes(), baixar(seda), ...as.flatMap((a) => [baixar(a.marca), baixar(a.foto), baixar(a.logo), baixar(a.fundo)])]).then(() => {
      if (!vale) return;
      const grande = novaTela(), menor = document.createElement('canvas');
      menor.width = largura; menor.height = (largura * A) / L;
      const m = menor.getContext('2d')!;
      m.imageSmoothingQuality = 'high';
      setR(as.map((a) => { desenharFrente(grande, a); m.drawImage(grande, 0, 0, menor.width, menor.height); return menor.toDataURL('image/jpeg', 0.9); }));
    });
    return () => { vale = false; };
  }, [chave, largura]);
  return r;
}

const temWebgl = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
/* `virar`: a cada número novo o crachá gira, e a arte troca quando ele está de lado.
   A frente é redesenhada a cada letra; o verso, com o QR, só depois que a pessoa para de mexer. */
export function CrachaVivo({ arte: crua, virar = 0, lados, className, ...p }: { arte: Arte; virar?: number; /** Cada arte nova entra pelo verso: o crachá vira e já é outro. */ lados?: boolean; className?: string } & Partial<ComponentProps<typeof Lanyard>>) {
  const arte = { ...crua, cor: corDeTela(crua.cor) };
  const [telas] = useState(() => ({ frente: novaTela(), verso: novaTela() }));
  const [v, setV] = useState({ frente: 0, verso: 0 });
  const [vivo] = useState(temWebgl);
  const face = useRef(false), usou = useRef(false);
  const [virado, setVirado] = useState(false);
  const chave = JSON.stringify(arte), girou = useRef(virar);
  const chaveVerso = `${arte.cor}|${arte.evento}|${arte.qr}|${arte.logo}`;
  useLayoutEffect(() => {
    const a = JSON.parse(chave) as Arte;
    let vale = true;
    const pintar = () => { if (vale && lados) {
      const pinta = a.soQr ? desenharVerso : desenharFrente;
      if (vivo && usou.current) face.current = !face.current;
      usou.current = true;
      pinta(face.current ? telas.verso : telas.frente, a);
      setV((x) => ({ frente: x.frente + 1, verso: x.verso + 1 })); setVirado(face.current);
    } else if (vale) { desenharFrente(telas.frente, a); setV((x) => ({ frente: x.frente + 1, verso: x.verso || (desenharVerso(telas.verso, a), 1) })); } };
    const deLado = girou.current !== virar;
    girou.current = virar;
    if (deLado) { const t = setTimeout(pintar, 170); return () => { vale = false; clearTimeout(t); }; }
    const tem = (u?: string) => !u || logos.has(u);
    if (temFontes && tem(seda) && tem(a.marca) && tem(a.foto) && tem(a.logo) && tem(a.fundo)) pintar(); else Promise.all([fontes(), baixar(seda), baixar(a.marca), baixar(a.foto), baixar(a.logo), baixar(a.fundo)]).then(pintar);
    return () => { vale = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, telas]);
  useEffect(() => {
    if (lados) return;
    const t = setTimeout(() => { if (temFontes) { desenharVerso(telas.verso, JSON.parse(chave) as Arte); setV((x) => ({ ...x, verso: x.verso + 1 })); } }, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveVerso, telas]);
  const fita = arte.fita || mistura(arte.cor, 0, 0.42);
  const parada = useMemo(() => (!vivo && v.frente ? telas.frente.toDataURL('image/jpeg', 0.9) : ''), [vivo, v.frente, telas]);
  if (!v.frente) return <div className={className} />;
  if (!vivo) return <div className={className}><img src={parada} alt="" className="mx-auto h-[70%] translate-y-[12%] rounded-3xl shadow-2xl" /></div>;
  return <Suspense fallback={<div className={className} />}><Lanyard frontImage={telas.frente} backImage={telas.verso} versao={v.frente} versaoVerso={v.verso} cardColor="#ffffff" strapColor={fita} virar={virar} verso={virado} className={className} {...p} /></Suspense>;
}
