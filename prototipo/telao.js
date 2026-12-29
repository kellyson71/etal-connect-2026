/* Tela de QR da sala (telao.html): mostra o QR da presença no telão, no computador ou no celular da equipe.
   O QR troca a cada `passo` segundos (marca.json, presenca.passo). A API entrega os QRs dos próximos minutos de uma vez,
   então a tela segue certa se a internet cair por um tempo; a hora vem do relógio do servidor, não do aparelho. */
(() => {
  const M = window.MARCA;
  const API = window.ETAL_API;
  const $ = (s) => document.getElementById(s);
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const params = new URLSearchParams(location.search);

  $('marca').textContent = `${M.app.nome} · Tela de QR`;
  document.title = `Tela de QR · ${M.app.nome}`;
  document.documentElement.style.setProperty('--brand', M.app.cor);
  $('passos').innerHTML = [
    `Abra o <b>${esc(M.app.nome)}</b> no celular`,
    'Toque em <b>Presença</b> e depois em <b>Ler QR</b>',
    'Aponte a câmera para esta tela',
  ]
    .map((x) => `<li>${x}</li>`)
    .join('');

  let dados = null; // resposta de /api/sala/telao
  let desvio = 0; // relógio do servidor − relógio do aparelho, em ms
  let mostrada = null; // janela do QR na tela
  let buscando = false;

  function aviso(texto) {
    $('aviso').hidden = !texto;
    $('aviso').innerHTML = texto || '';
  }

  /* Sem API (protótipo): QRs de exemplo, só para ver a tela. Não registram presença. */
  function exemplo(id, titulo, onde) {
    const passo = (M.presenca && M.presenca.passo) || 15;
    const j0 = Math.floor(Date.now() / 1000 / passo);
    const qrs = Array.from({ length: 41 }, (_, i) => ({
      janela: j0 + i,
      url: `${location.origin}/q/exemplo-${id || 'credenciamento'}-${j0 + i}`,
    }));
    return { activity: id, title: titulo, where: onde, passo, agora: Date.now(), qrs };
  }

  async function atividades() {
    if (!API) {
      aviso('Exemplo sem servidor: este QR não registra presença.');
      return [
        { id: null, title: 'Credenciamento', where: 'Recepção' },
        { id: 'abertura', title: 'Abertura', where: 'Auditório' },
      ];
    }
    try {
      return await API.get('/api/sala/atividades');
    } catch (e) {
      if (e.status === 401 || e.status === 403)
        aviso(
          `Entre no <a href="index.html">${esc(M.app.nome)}</a> com uma conta da organização, de monitor ou de professor e volte aqui.`,
        );
      else aviso(esc(e.message));
      return [];
    }
  }

  async function carregar() {
    const sel = $('atividade');
    const it = sel.selectedOptions[0];
    if (!it) return;
    buscando = true;
    try {
      const id = it.value || null;
      dados = API
        ? await API.get(`/api/sala/telao${id ? `?atividade=${encodeURIComponent(id)}` : ''}`)
        : exemplo(id, it.dataset.titulo, it.dataset.onde);
      desvio = dados.agora - Date.now();
      mostrada = null;
      $('titulo').textContent = dados.title;
      $('onde').textContent = dados.where || '';
      $('troca').textContent = `O QR troca a cada ${dados.passo} s. Foto do QR não vale.`;
      if (API) aviso('');
      history.replaceState(null, '', id ? `?atividade=${encodeURIComponent(id)}` : location.pathname);
    } catch (e) {
      if (!dados) aviso(esc(e.message));
    } finally {
      buscando = false;
    }
  }

  function quadro() {
    if (!dados) return;
    const agora = Date.now() + desvio;
    const passoMs = dados.passo * 1000;
    const janela = Math.floor(agora / passoMs);
    const resta = passoMs - (agora % passoMs);
    $('barra').style.width = `${(resta / passoMs) * 100}%`;
    $('resta').textContent = `${Math.ceil(resta / 1000)} s`;
    if (janela !== mostrada) {
      const qr = dados.qrs.find((q) => q.janela === janela);
      if (qr) {
        $('qr').innerHTML = window.QRCode.svg(window.ETAL_EVENTO.qr(qr.url), { margin: 1, dark: '#0e1726' });
        mostrada = janela;
      } else {
        $('qr').innerHTML = '';
        aviso('Sem internet há muito tempo: a tela não tem mais QRs válidos. Confira a conexão.');
      }
    }
    /* Busca os próximos minutos com folga, antes de acabar a lista. */
    const ultima = dados.qrs[dados.qrs.length - 1].janela;
    if (!buscando && ultima - janela < 8) carregar();
  }

  $('atividade').addEventListener('change', carregar);
  $('cheia').addEventListener('click', () => {
    const el = document.documentElement;
    if (el.requestFullscreen) el.requestFullscreen().catch(() => document.body.classList.add('cheia'));
    else document.body.classList.add('cheia');
  });
  document.addEventListener('fullscreenchange', () =>
    document.body.classList.toggle('cheia', !!document.fullscreenElement),
  );
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.body.classList.remove('cheia');
  });

  atividades().then((lista) => {
    const pedida = params.get('atividade');
    $('atividade').innerHTML = lista
      .map(
        (a) =>
          `<option value="${esc(a.id || '')}" data-titulo="${esc(a.title)}" data-onde="${esc(a.where || '')}"${
            (a.id || '') === (pedida || '') ? ' selected' : ''
          }>${esc(a.title)}${a.where ? ` · ${esc(a.where)}` : ''}</option>`,
      )
      .join('');
    carregar();
    setInterval(quadro, 250);
  });
})();
