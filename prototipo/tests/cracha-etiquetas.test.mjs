import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const ler = (arquivo) => readFileSync(new URL('../app/' + arquivo + '.js', import.meta.url), 'utf8');
const base = ler('04-telas-base');
const pessoas = ler('16-avaliacao-e-pessoas');
const esc = ler('00-base').match(/const esc = .+/)[0];
const logo = '/api/marca/logo/' + 'a'.repeat(32);
const grupo = { sigla: 'NADIC', logo: 'assets/nadic-logo.svg' };
const pessoa = { name: 'Ana', course: 'Química' };
function telas(perguntas, cartao, arte) {
  const ctx = vm.createContext({
    M: { perfil: { perguntas }, app: { palavra: 'Evento' }, cracha: { arte } },
    EVT: 'Evento',
    ACOES: {},
    document: { addEventListener() {} },
    GRUPO: grupo,
    INST: { curto: 'IF' },
    D: { person: {}, sessions: [] },
    assetUrl: (src) => '/e/evento' + src,
    ic: () => '',
    mark: () => '',
    periodoEvento: () => '',
    pessoa,
    cartao,
  });
  return vm.runInContext(
    `${esc}
    ${base}
    ${pessoas}
    ({
      cartao: cardPreview(cartao, pessoa, {own:false, taught:false}),
      cracha: crachaGrande(pessoa, cartao, {qrHtml:'<svg></svg>'}),
      progresso: cardProgresso(cartao)
    })`,
    ctx,
  );
}

test('a resposta que virou etiqueta aparece só uma vez e conta no progresso', () => {
  const etiqueta = { opcao: 'A', texto: 'Equipe <A>', cor: '#ffffee', logo };
  const perguntas = [{ id: 'time', rotulo: 'Time', tipo: 'escolha', opcoes: ['A', 'B'], etiquetas: [etiqueta] }];
  const t = telas(perguntas, { respostas: { time: 'A' } }, logo);
  assert.equal(t.progresso, 100);
  for (const html of [t.cartao, t.cracha]) {
    assert.match(html, /Equipe &lt;A&gt;/);
    assert.match(html, /color:#000/);
    assert.match(html, /src="\/e\/evento\/api\/marca\/logo\//);
    assert.doesNotMatch(html, /ct-extras|ainda não personalizado/);
  }
  assert.match(t.cracha, /cr-fundo/);
  assert.match(t.cracha, /cr-qr/);
  const oculto = telas(perguntas, { publish: false, respostas: { time: 'A' } });
  assert.doesNotMatch(oculto.cartao, /Equipe/);
  assert.doesNotMatch(oculto.cracha, /Equipe/);
});

test('outras opções continuam nos interesses e nos detalhes', () => {
  const etiqueta = { opcao: 'Robótica', texto: 'Equipe', cor: '#001122' };
  const opcoes = ['Robótica', 'Ciências'];
  const perguntas = ['areas', 'time'].map((id) => ({
    id,
    tipo: 'varias',
    rotulo: 'Grupo',
    opcoes,
    etiquetas: [etiqueta],
  }));
  const t = telas(perguntas, { areas: opcoes, respostas: { time: opcoes } });
  assert.match(t.cartao, /<dd>Ciências<\/dd>/);
  for (const html of [t.cartao, t.cracha]) {
    assert.match(html, /color:#fff/);
    assert.match(html, /Ciências/);
    assert.doesNotMatch(html, /Robótica/);
  }
});

test('o código antigo de bolsista corresponde à primeira opção do NADIC', () => {
  const q = { id: 'nadic', tipo: 'escolha', opcoes: ['Sou bolsista', 'Já fui', 'Não sou'] };
  const c = { nadic: 'bolsista' };
  const antes = telas([q], c);
  assert.match(antes.cartao, /nadic-selo/);
  assert.match(antes.cracha, /Bolsista do NADIC/);
  const depois = telas([{ ...q, etiquetas: [{ opcao: q.opcoes[0], texto: 'Pesquisa', cor: '#123456' }] }], c);
  for (const html of [depois.cartao, depois.cracha]) {
    assert.match(html, /Pesquisa/);
    assert.doesNotMatch(html, /nadic-selo/);
  }
});
