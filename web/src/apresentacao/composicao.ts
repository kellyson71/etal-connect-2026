/* Composição do nome como em cartaz de tipo de madeira: cada linha estica ou aperta a letra até ocupar a largura. */
const LARGURAS = [50, 100, 150];
export const FONTE = '"Anybody Variable", "Arial Narrow", sans-serif';
export type Linha = { texto: string; largura: number };
type Medida = number[];

let regua: HTMLDivElement | null = null;
/* Largura de cada palavra a 100 px nas três larguras da fonte; a última medida é a do espaço. */
function medir(palavras: string[]): Medida[] {
  if (!regua) {
    regua = document.createElement('div');
    regua.setAttribute('aria-hidden', 'true');
    regua.style.cssText = `position:absolute;left:0;top:0;width:0;height:0;overflow:hidden;visibility:hidden;white-space:pre;font:860 100px ${FONTE}`;
    document.body.append(regua);
  }
  const spans = [...palavras, '\u00a0'].map((p) =>
    LARGURAS.map((l) => {
      const s = document.createElement('span');
      s.style.cssText = `position:absolute;font-stretch:${l}%`;
      s.textContent = p;
      regua!.append(s);
      return s;
    }),
  );
  const medidas = spans.map((tres) => tres.map((s) => s.getBoundingClientRect().width));
  regua.textContent = '';
  return medidas;
}

/* Divide as palavras em n linhas deixando a mais larga o menor possível. */
function dividir(pesos: number[], espaco: number, n: number): number[] {
  const memo = new Map<string, { max: number; cortes: number[] }>();
  const custo = (de: number, linhas: number): { max: number; cortes: number[] } => {
    const k = `${de}|${linhas}`;
    const pronto = memo.get(k);
    if (pronto) return pronto;
    let melhor = { max: Infinity, cortes: [] as number[] };
    let soma = -espaco;
    for (let ate = de + 1; ate <= pesos.length - linhas + 1; ate++) {
      soma += pesos[ate - 1] + espaco;
      if (linhas === 1 && ate < pesos.length) continue;
      const resto = linhas === 1 ? { max: 0, cortes: [] } : custo(ate, linhas - 1);
      const max = Math.max(soma, resto.max);
      if (max < melhor.max) melhor = { max, cortes: [ate, ...resto.cortes] };
    }
    memo.set(k, melhor);
    return melhor;
  };
  return custo(0, n).cortes;
}

function larguraPara(m: Medida, corpo: number, alvo: number) {
  const t = (alvo / corpo) * 100;
  if (t <= m[0]) return 50;
  if (t >= m[2]) return 150;
  const i = t < m[1] ? 0 : 1;
  return LARGURAS[i] + (50 * (t - m[i])) / (m[i + 1] - m[i] || 1);
}

export function compor(nome: string, W: number, H: number, maximo = 4) {
  /* Palavra sem fim é cortada em pedaços; o resto fica como a pessoa escreveu. */
  const palavras = nome
    .toLocaleUpperCase('pt-BR')
    .split(' ')
    .flatMap((p) => ([...p].length > 20 ? (p.match(/.{1,14}/gu) ?? [p]) : [p]));
  const medidas = medir(palavras);
  const espaco = medidas[medidas.length - 1];
  const entrelinha = /[\u0300-\u036f]/.test(nome.normalize('NFD')) ? 0.92 : 0.8;
  let melhor = { area: -1, corpo: 10, linhas: [] as { texto: string; m: Medida }[] };
  for (let n = 1; n <= Math.min(palavras.length, maximo + (palavras.length > 9 ? 2 : 0)); n++) {
    let de = 0;
    const linhas = dividir(
      medidas.slice(0, -1).map((m) => m[0]),
      espaco[0],
      n,
    ).map((ate) => {
      const m = LARGURAS.map(
        (_, i) => medidas.slice(de, ate).reduce((s, x) => s + x[i], 0) + espaco[i] * (ate - de - 1),
      );
      const texto = palavras.slice(de, ate).join(' ');
      de = ate;
      return { texto, m };
    });
    const corpo = Math.min(H / (n * entrelinha + 0.1), ...linhas.map((l) => (W * 98.5) / l.m[0]));
    const area = linhas.reduce((s, l) => s + Math.min(W, (l.m[2] * corpo) / 100) * corpo, 0);
    if (area > melhor.area) melhor = { area, corpo, linhas };
  }
  return {
    corpo: melhor.corpo,
    entrelinha,
    linhas: melhor.linhas.map((l): Linha => ({ texto: l.texto, largura: larguraPara(l.m, melhor.corpo, W * 0.985) })),
  };
}
