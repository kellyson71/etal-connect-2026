/* A cor da marca: os tons saem de app.cor, app.cores manda quando existe, e toda página recebe as variáveis. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { coresDaMarca, aplicarMarca, lerMarca } from '../../scripts/app/montar-app.mjs';

const hexa = /^#[0-9a-f]{6}$/;

test('outra cor gera os cinco tons, todos em #rrggbb', () => {
  const c = coresDaMarca({ app: { cor: '#0F7A5A' } });
  assert.equal(c.principal, '#0f7a5a');
  for (const v of Object.values(c)) assert.match(v, hexa);
  assert.notEqual(c.clara, c.principal);
  assert.notEqual(c.escura, c.principal);
});

test('app.cores substitui só os tons informados', () => {
  const c = coresDaMarca({ app: { cor: '#22386f', cores: { escura: '#000000' } } });
  assert.equal(c.escura, '#000000');
  assert.equal(c.principal, '#22386f');
});

test('a marca do ETAL mantém os azuis de antes', () => {
  const c = coresDaMarca(lerMarca());
  assert.deepEqual(c, {
    principal: '#22386f',
    clara: '#2c4785',
    escura: '#1b2d5c',
    noite: '#3f64b5',
    tintaNoite: '#c3d6ff',
  });
});

test('cor fora do formato para a montagem', () => {
  assert.throws(() => coresDaMarca({ app: { cor: 'azul' } }));
  const m = lerMarca();
  assert.throws(() =>
    aplicarMarca('<!-- marca:cor -->\n<style></style>\n<!-- /marca:cor -->', {
      ...m,
      app: { ...m.app, cores: { clara: 'red;}body{display:none' } },
    }),
  );
});

test('todas as páginas carregam as variáveis da cor', () => {
  const m = lerMarca();
  const verde = { ...m, app: { ...m.app, cor: '#0f7a5a', cores: undefined } };
  for (const p of ['index', 'admin', 'professor', 'homologacao', 'qrs', 'telao']) {
    const html = fs.readFileSync(new URL(`../${p}.html`, import.meta.url), 'utf8');
    assert.match(html, /--marca:#22386f;/, p);
    assert.match(aplicarMarca(html, verde), /--marca:#0f7a5a;--marca-clara:#139a71;/, p);
  }
});
