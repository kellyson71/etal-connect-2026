import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ler = (arquivo) => readFileSync(new URL('../' + arquivo, import.meta.url), 'utf8');
const origem = 'https://eventos.test';
function armazenamento() {
  const dados = new Map();
  return {
    getItem: (k) => dados.get(k) ?? null,
    setItem: (k, v) => dados.set(k, String(v)),
    removeItem: (k) => dados.delete(k),
  };
}
function abrir(path, api = '', dados = {}) {
  const chamadas = [];
  const ctx = vm.createContext({
    location: new URL(path, origem),
    URL,
    ETAL_CONFIG: { api },
    chamadas,
    ...dados,
    document: { documentElement: { classList: { add() {}, remove() {} } } },
    fetch: async (url) => {
      chamadas.push(url);
      return { ok: true, json: async () => ({}) };
    },
    EventSource: class {
      constructor(url) {
        chamadas.push(url);
      }
    },
  });
  ctx.window = ctx;
  vm.runInContext(ler('evento.js'), ctx);
  vm.runInContext(ler('api.js'), ctx);
  return ctx;
}

test('API, upload, foto e avisos usam o mesmo evento, inclusive com proxy ou API externa', async () => {
  for (const [path, api, base] of [
    ['/', '', ''],
    ['https://feira.test/index.html', '', ''],
    ['/outra/e/feira/', '', ''],
    ['/e/feira/', '', '/e/feira'],
    ['/e/feira/admin.html', '/e/feira', '/e/feira'],
    ['/e/semana-26/', 'https://api.test/', 'https://api.test/e/semana-26'],
  ]) {
    const { ETAL_API: cliente, chamadas } = abrir(path, api);
    await cliente.get('/api/eu');
    await cliente.enviar('/api/arquivo', {});
    cliente.live({});
    assert.deepEqual(
      chamadas,
      ['eu', 'arquivo', 'ao-vivo'].map((p) => base + '/api/' + p),
    );
    assert.equal(cliente.url('/api/foto'), base + '/api/foto');
    assert.equal(cliente.url('assets/foto.jpg'), 'assets/foto.jpg');
  }
  assert.equal(abrir('/e/feira/', null).ETAL_API, null);
  assert.equal(abrir('/e/feira/demo').ETAL_API, null);
});

test('migração preserva o crachá e a sessão da raiz sem importá-los para outros eventos', () => {
  const dados = { localStorage: armazenamento(), sessionStorage: armazenamento() };
  dados.localStorage.setItem('etal-cartao:1', '{"nome":"Ana"}');
  dados.sessionStorage.setItem('etal-perfil', '{"id":1}');
  const evento = (path) => abrir(path, null, dados).ETAL_EVENTO;
  const raiz = evento('/');
  const a = evento('/e/feira/');
  const b = evento('/e/curso/');
  const etal = evento('/e/etal/');
  for (const [tipo, k, antes] of [
    ['localStorage', 'etal-cartao:1', '{"nome":"Ana"}'],
    ['sessionStorage', 'etal-perfil', '{"id":1}'],
  ]) {
    assert.equal(raiz[tipo].getItem(k), antes);
    assert.equal(etal[tipo].getItem(k), antes);
    assert.equal(a[tipo].getItem(k), null);
    a[tipo].setItem(k, 'feira');
    assert.equal(b[tipo].getItem(k), null);
    b[tipo].setItem(k, 'curso');
    assert.equal(evento('/e/feira/index.html')[tipo].getItem(k), 'feira');
    a[tipo].removeItem(k);
    assert.equal(b[tipo].getItem(k), 'curso');
    assert.equal(dados[tipo].getItem(k), antes);
  }
  assert.equal(evento('/demo').chave('etal-org'), 'etal-demo:etal-org');
  assert.notEqual(evento('/e/feira/demo').chave('etal-org'), a.chave('etal-org'));
});

test('QR e volta do login mantêm o evento e recusam retorno para outra origem ou evento', () => {
  const e = abrir('/e/feira/').ETAL_EVENTO;
  assert.equal(e.qr('/q/token'), origem + '/e/feira/q/token');
  for (const p of ['inscricao', '/inscricao', '/e/feira/inscricao'])
    assert.equal(e.destino(p + '?x=1#fim'), '/e/feira/inscricao?x=1#fim');
  assert.equal(e.destino('/e/curso/painel'), null);
  assert.equal(e.destino('//outro.test/painel'), null);
});

test('a inscrição própria aparece no início e a ausência da página mantém o início anterior', () => {
  const codigo = ler('app/07-inicio-e-agenda.js').match(/function inscricaoEvento\(pagina\) \{[\s\S]*?\n\}/)[0];
  const aviso = vm.runInNewContext(codigo + '; inscricaoEvento', { ic: () => '' });
  const inscricao = { modo: 'app' };
  assert.equal(aviso(null), '');
  assert.equal(aviso({ inscricao: { modo: 'livre' } }), '');
  assert.match(aviso({ inscricao }), /href="inscricao".*Inscreva-se/);
  for (const situacao of ['confirmada', 'espera', 'cancelada'])
    assert.ok(aviso({ inscricao, minhaInscricao: { situacao } }).includes(situacao));
});

test('o manifesto e a limpeza do cache ficam no evento, sem guardar API, QR ou páginas web', async () => {
  const m = JSON.parse(ler('manifest.webmanifest'));
  for (const path of ['/', '/e/feira/']) {
    const scope = origem + path;
    const manifesto = scope + 'manifest.webmanifest';
    const inicio = new URL(m.start_url, manifesto).href;
    assert.equal(inicio, scope + '?origem=app');
    assert.equal(new URL(m.scope, manifesto).href, scope);
    assert.equal(m.id ? new URL(m.id, origem).href : inicio, inicio);
    const removidos = [];
    const eventos = {};
    const ctx = vm.createContext({
      location: new URL(scope + 'sw.js'),
      URL,
      registration: { scope },
      fetch: async () => {
        throw new Error('Sem rede');
      },
      clients: { claim() {}, matchAll: () => [] },
      caches: {
        keys: () => ['etal-app-antigo', '/e/feira:etal-app-antigo', '/e/curso:etal-app-antigo'],
        delete: (k) => removidos.push(k),
        open: async (nome) => ({ match: (arquivo) => [nome, arquivo] }),
      },
      importScripts: (src) => vm.runInContext(ler(src), ctx),
      addEventListener: (tipo, fn) => (eventos[tipo] = fn),
    });
    ctx.self = ctx;
    vm.runInContext(ler('sw.js'), ctx);
    let pronto;
    eventos.activate({ waitUntil: (p) => (pronto = p) });
    await pronto;
    assert.deepEqual(removidos, [ctx.ETAL_EVENTO.cache + 'antigo']);
    eventos.fetch({
      request: { url: inicio, mode: 'navigate', method: 'GET' },
      respondWith: (p) => (pronto = p),
    });
    const [nome, arquivo] = await pronto;
    assert.ok(nome.startsWith(ctx.ETAL_EVENTO.cache));
    assert.equal(arquivo, 'index.html');
    for (const rota of ['api/eu', 'q/token', 'painel', 'inscricao?x=1', 'apresentacao.html', 'web/app.js', 'e/curso/'])
      eventos.fetch({
        request: { url: scope + rota, mode: 'navigate', method: 'GET' },
        respondWith: () => assert.fail(rota),
      });
  }
});
