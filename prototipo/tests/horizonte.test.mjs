import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/* Horizonte da tela inicial conforme a marca (marca.json → visual.horizonte). */
const ceu = readFileSync(new URL('../app/11-ceu.js', import.meta.url), 'utf8');
const pega = (re) => ceu.match(re)[0];
const trechos = [
  pega(/const HORIZONTE = [^\n]+/),
  pega(/const predioArt = [\s\S]*?`;\n/),
  pega(/function skyline\(\) \{[\s\S]*?\n\}/),
].join('\n');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function horizonte(visual) {
  const ctx = vm.createContext({ M: { visual }, esc });
  return vm.runInContext(`${trechos}; skyline();`, ctx);
}

test('sem visual na marca: só a serra, que serve para qualquer lugar', () => {
  assert.doesNotMatch(horizonte(undefined), /class="sl-win"/);
  assert.match(horizonte(undefined), /class="sl-hill"/);
});
test('campus: o prédio de Pau dos Ferros, que vem do perfil', () => {
  assert.match(horizonte({ horizonte: 'campus' }), /class="sl-win"/);
});
test('serra: só serra, mata e carnaúbas, sem o prédio', () => {
  const svg = horizonte({ horizonte: 'serra' });
  assert.match(svg, /class="sl-hill"/);
  assert.doesNotMatch(svg, /sl-win|sl-b"/);
});
test('endereço: usa a imagem da instituição, com o endereço escapado', () => {
  const html = horizonte({ horizonte: 'assets/campus"x.png' });
  assert.match(html, /<img class="hm-skyline hm-skyline-img" src="assets\/campus&quot;x.png"/);
});
