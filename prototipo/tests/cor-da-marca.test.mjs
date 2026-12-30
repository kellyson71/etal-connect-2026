/* A cor da marca: os tons saem de app.cor, app.cores manda quando existe, e toda página recebe as variáveis. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { coresDaMarca, aplicarMarca, lerMarca, lerPerfis, marcaComPerfil } from '../../scripts/app/montar-app.mjs';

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

test('a marca do ETAL, pelo perfil Pau dos Ferros, mantém os azuis e as cores dos gráficos de antes', () => {
  const c = coresDaMarca(lerMarca());
  assert.deepEqual(c, {
    principal: '#22386f',
    clara: '#2c4785',
    escura: '#1b2d5c',
    noite: '#3f64b5',
    tintaNoite: '#c3d6ff',
    membros: '#3b63b8',
    membrosNoite: '#8fb0ee',
    visitantes: '#4f9a22',
  });
});

test('perfil dá o que a marca não disser, e a marca troca o que quiser', () => {
  const perfis = lerPerfis();
  const m = marcaComPerfil({ app: { nome: 'X' }, visual: { perfil: 'pau-dos-ferros' } }, perfis);
  assert.equal(m.app.cor, '#22386f');
  assert.equal(m.visual.horizonte, 'campus');
  const outra = marcaComPerfil(
    {
      app: { cor: '#0f7a5a' },
      graficos: { visitantes: '#aa5500' },
      visual: { perfil: 'pau-dos-ferros', horizonte: 'serra' },
    },
    perfis,
  );
  assert.deepEqual(outra.app.cores, {}, 'outra cor não herda os tons azuis do perfil');
  assert.equal(outra.visual.horizonte, 'serra');
  assert.equal(coresDaMarca(outra).visitantes, '#aa5500');
  assert.throws(() => marcaComPerfil({ app: {}, visual: { perfil: 'nao-existe' } }, perfis));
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

test('marca verde ganha visitantes em âmbar, para as barras não se confundirem', () => {
  assert.equal(coresDaMarca({ app: { cor: '#0f7a5a' } }).visitantes, '#b36b14');
  assert.equal(coresDaMarca({ app: { cor: '#7a1f2b' } }).visitantes, '#4f9a22');
});

test('outra marca troca o ícone e o nome no topo do painel e do professor', () => {
  const m = lerMarca();
  const pagina =
    '<!-- marca:marca-painel -->\nx\n<!-- /marca:marca-painel -->\n<!-- marca:icone -->\nx\n<!-- /marca:icone -->';
  const html = aplicarMarca(pagina, {
    ...m,
    app: { ...m.app, palavra: 'presente', complemento: '', icone: 'assets/marcas/presente.svg' },
  });
  assert.match(html, /<b>presente<\/b>/);
  assert.match(html, /href="assets\/marcas\/presente.svg"/);
  assert.doesNotMatch(html, /etal/);
});
