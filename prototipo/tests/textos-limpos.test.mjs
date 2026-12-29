import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/* Quem organiza um evento escreve nome, local e avisos; o app monta as telas com HTML em texto. */
const ler = (n) => readFileSync(new URL(`../${n}`, import.meta.url), 'utf8');

function api(textos) {
  const window = { ETAL_CONFIG: { api: '' } };
  const document = {
    documentElement: { dataset: { textos }, classList: { add() {}, remove() {} } },
    addEventListener() {},
  };
  const fetch = async () => ({
    ok: true,
    json: async () => ({ titulo: '<img src=x onerror="a()">', lista: [{ n: 1, t: 'a > b' }], vazio: null }),
  });
  const ctx = vm.createContext({ window, document, fetch, location: { pathname: '/', href: 'https://x.org/' }, URL });
  vm.runInContext(ler('evento.js'), ctx);
  window.ETAL_EVENTO = ctx.ETAL_EVENTO;
  vm.runInContext(ler('api.js'), ctx);
  return window.ETAL_API;
}

test('no app, a resposta do servidor não abre etiqueta nem atributo', async () => {
  const r = await api('limpos').get('/api/avisos');
  assert.doesNotMatch(JSON.stringify([r.titulo, r.lista[0].t]).replace(/^\["|"\]$|","/g, ''), /[<>"]/);
  assert.equal(r.lista[0].n, 1);
  assert.equal(r.vazio, null);
});

test('no painel, o texto chega como foi escrito', async () => {
  const r = await api(undefined).get('/api/avisos');
  assert.equal(r.titulo, '<img src=x onerror="a()">');
});

test('a página do app liga a limpeza antes de carregar os dados', () => {
  assert.match(ler('index.html'), /<html data-textos="limpos"/);
});
