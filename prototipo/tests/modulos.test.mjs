import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/* Barra de abas do app conforme os módulos do evento (marca.json → modulos). */
const nav = readFileSync(new URL('../app/19-navegacao.js', import.meta.url), 'utf8');
const corpo = nav.match(/function renderTabbar\(\) \{[\s\S]*?\n\}/)[0];

function abas(mod) {
  const classes = new Set();
  const tabbar = { innerHTML: '', classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) } };
  const ctx = vm.createContext({ MOD: mod, S: { tab: 'home' }, ic: () => '', tabbar });
  vm.runInContext(`${corpo}; renderTabbar();`, ctx);
  const ids = [...tabbar.innerHTML.matchAll(/data-tab="(\w+)"|class="qrbtn"/g)].map((m) => m[1] || 'qr');
  return { ids, t3: classes.has('t3') };
}

test('com todos os módulos: Início, Programação, QR, Mapa, Publicações', () => {
  assert.deepEqual(abas({ mapa: true, publicacoes: true }).ids, ['home', 'agenda', 'qr', 'map', 'community']);
});
test('sem mapa: o Perfil ocupa a vaga e o QR continua no meio', () => {
  assert.deepEqual(abas({ mapa: false, publicacoes: true }).ids, ['home', 'agenda', 'qr', 'community', 'profile']);
});
test('sem mapa e sem publicações: três abas com o QR no meio', () => {
  const r = abas({ mapa: false, publicacoes: false });
  assert.deepEqual(r.ids, ['home', 'qr', 'agenda']);
  assert.equal(r.t3, true);
});
