/* Sugestões de lugar que não dependem de ninguém: a lista vem junto do painel (scripts/montar-lugares.py) e só é
   baixada quando a pessoa chega ao mapa. */
import type { Lugar } from '@/lib/api';

export type Sugestao = Lugar & { nome: string; cidade: string; uf: string; tipo: 'ensino' | 'evento' | 'predio' | 'outro' | 'cidade' };
type Linha = [nome: string, cidade: number, lat: number, lon: number, tipo: number, outros?: string];
type Arquivo = { cidades: [nome: string, uf: string, lat: number, lon: number][]; lugares: Linha[] };
type Item = Sugestao & { palavras: string[]; daCidade: string[] };

const TIPOS = ['ensino', 'evento', 'predio', 'outro'] as const;
const PESO = { ensino: 0, evento: 0.6, cidade: 0.8, predio: 1.6, outro: 2.4 };
const palavras = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
let pronta: Promise<Item[]> | null = null;
export const carregarLugares = () => (pronta ??= import('./lugares.json').then(({ default: d }) => {
  const { cidades, lugares } = d as unknown as Arquivo;
  return [
    ...cidades.map(([nome, uf, lat, lon]): Item => ({ nome, cidade: nome, uf, lat, lon, tipo: 'cidade', palavras: palavras(nome), daCidade: palavras(uf) })),
    ...lugares.map(([nome, c, lat, lon, t, outros]): Item => ({ nome, cidade: cidades[c][0], uf: cidades[c][1], lat, lon, tipo: TIPOS[t], palavras: palavras(`${nome} ${outros || ''}`), daCidade: palavras(`${cidades[c][0]} ${cidades[c][1]}`) })),
  ];
}).catch((e) => { pronta = null; throw e; }));

export const km = (a: Lugar, b: Lugar) => {
  const r = Math.PI / 180, x = (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r), y = (b.lat - a.lat) * r;
  return 6371 * Math.hypot(x, y);
};
const LIGA = new Set(['de', 'do', 'da', 'dos', 'das', 'e', 'em', 'no', 'na']);
/** Os lugares em que toda palavra digitada começa alguma palavra do nome, da sigla ou da cidade; os de perto primeiro. */
export async function procurar(texto: string, perto: Lugar, quantos = 6): Promise<Sugestao[]> {
  const todas = palavras(texto), termos = todas.filter((t, i) => i === todas.length - 1 || !LIGA.has(t));
  if (termos.join('').length < 2) return [];
  const achados: { i: Item; nota: number }[] = [];
  for (const i of await carregarLugares()) {
    let nota = PESO[i.tipo], noNome = 0;
    const serve = termos.every((t) => {
      const p = i.palavras.findIndex((x) => x.startsWith(t));
      if (p >= 0) { noNome++; nota += i.palavras[p] === t ? 0 : 0.4; if (p) nota += 0.3; return true; }
      nota += 0.5;
      return i.daCidade.some((x) => x.startsWith(t));
    });
    if (!serve || !noNome) continue;
    // Digitou a cidade inteira: ela vem antes dos lugares que só têm o nome dela.
    if (i.tipo === 'cidade' && termos.length >= i.palavras.filter((x) => !LIGA.has(x)).length) nota -= 1.2;
    achados.push({ i, nota: nota + Math.log2(1 + km(perto, i) / 25) * 0.7 });
  }
  return achados.sort((a, b) => a.nota - b.nota || a.i.nome.localeCompare(b.i.nome)).slice(0, quantos).map(({ i: { palavras: _p, daCidade: _c, ...s } }) => s);
}
/** O que fica no ponto tocado (até 150 m) e a cidade mais próxima, para quando o serviço de endereços não responde. */
export async function noPonto(p: Lugar): Promise<{ local: string; cidade: string }> {
  let aqui: Item | null = null, cidade: Item | null = null, a = 0.15, c = 25;
  for (const i of await carregarLugares()) { const d = km(p, i); if (i.tipo === 'cidade') { if (d < c) { c = d; cidade = i; } } else if (d < a) { a = d; aqui = i; } }
  return { local: aqui?.nome || '', cidade: aqui?.cidade || cidade?.cidade || '' };
}
