import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { coresDaMarca } from '../../scripts/app/montar-app.mjs';

/* Ajustes da marca feitos em Configurações do evento (prototipo/marca-ajustes.js), aplicados ao abrir a página. */
const codigo = readFileSync(new URL('../marca-ajustes.js', import.meta.url), 'utf8');

function abrir(guardado, marca) {
  const store = new Map(guardado ? [['marca-ajustes', JSON.stringify(guardado)]] : []);
  const estilos = [];
  const el = () => ({ setAttribute() {}, querySelector: () => null });
  const document = {
    title: `Programação · ${marca.app.nome}`,
    readyState: 'complete',
    head: { appendChild: (s) => estilos.push(s.textContent) },
    createElement: () => ({}),
    querySelector: () => el(),
    querySelectorAll: () => [],
    addEventListener() {},
  };
  const window = { MARCA: JSON.parse(JSON.stringify(marca)), ETAL_CONFIG: { api: null } };
  const ctx = vm.createContext({
    window,
    document,
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
    sessionStorage: { getItem: () => null, setItem() {} },
    location: { pathname: '/', reload() {} },
  });
  vm.runInContext(readFileSync(new URL('../evento.js', import.meta.url), 'utf8'), ctx);
  window.ETAL_EVENTO = ctx.ETAL_EVENTO;
  vm.runInContext(codigo, ctx);
  return { M: window.MARCA, base: window.MARCA_BASE, estilos, titulo: document.title, api: window.MARCA_AJUSTES };
}

const MARCA = {
  app: {
    nome: 'ETAL Connect',
    curto: 'ETAL',
    palavra: 'etal',
    complemento: 'connect',
    cor: '#22386f',
    cor2: '#4f9e22',
    simbolo: 'hexagonos',
  },
  evento: { logo: 'assets/etal-logo.png' },
  login: { metodos: { instituicao: true, google: true, sigaa: false } },
  modulos: { mapa: true, campeonatos: true },
};

test('sem ajustes, a marca fica como veio do arquivo e nenhuma cor nova entra', () => {
  const r = abrir(null, MARCA);
  assert.equal(r.M.app.nome, 'ETAL Connect');
  assert.equal(r.estilos.length, 0);
});

test('com ajustes: nome, formas de entrar e módulos por cima do arquivo, e o arquivo guardado como padrão', () => {
  const r = abrir(
    {
      ajustes: {
        app: { nome: 'Evento Teste', palavra: 'teste', cor: '#5c36bd', icone: 'assets/marcas/teste.svg' },
        login: { metodos: { instituicao: false, sigaa: true } },
        modulos: { mapa: false },
      },
    },
    MARCA,
  );
  assert.equal(r.M.app.nome, 'Evento Teste');
  assert.equal(r.M.app.curto, 'ETAL');
  assert.deepEqual({ ...r.M.login.metodos }, { instituicao: false, google: true, sigaa: true });
  assert.equal(r.M.modulos.mapa, false);
  assert.equal(r.M.modulos.campeonatos, true);
  assert.equal(r.M.app.simbolo, 'logo');
  assert.equal(r.M.evento.logo, 'assets/marcas/teste.svg');
  assert.equal(r.titulo, 'Programação · Evento Teste');
  assert.equal(r.base.app.nome, 'ETAL Connect');
  assert.match(r.estilos[0], /^html:root\{--marca:#5c36bd;/);
});

test('os tons da cor saem iguais aos da montagem do app', () => {
  const { api } = abrir(null, MARCA);
  for (const cor of ['#22386f', '#5c36bd', '#1d7a3a', '#c0392b', '#0f766e', '#f59e0b']) {
    const c = coresDaMarca({ app: { cor } });
    const t = api.tons(cor);
    assert.deepEqual(
      [t['--marca'], t['--marca-clara'], t['--marca-escura'], t['--marca-noite'], t['--marca-tinta-noite']],
      [c.principal, c.clara, c.escura, c.noite, c.tintaNoite],
      cor,
    );
    assert.equal(t['--marca-grafico-1'], c.membros, cor);
    assert.equal(t['--marca-grafico-1-noite'], c.membrosNoite, cor);
    assert.equal(t['--marca-grafico-2'], c.visitantes, cor);
  }
});

test('a secundária escolhida vira os tons do app; sem ela, vale a principal', () => {
  const css = (app) => abrir({ ajustes: { app } }, MARCA).estilos.join('');
  assert.match(css({ cor: '#444a5a', cor2: '#8a3b12' }), /--marca-2:#8a3b12;/);
  assert.match(css({ cor: '#444a5a', cor2: '' }), /--marca-2:#444a5a;/);
  /* o ETAL continua com o verde dele */
  assert.doesNotMatch(css({ cor: '#22386f' }), /--marca-2/);
  /* só a secundária mudou: a principal do arquivo não é refeita */
  assert.doesNotMatch(css({ cor2: '#8a3b12' }), /--marca:/);
});
