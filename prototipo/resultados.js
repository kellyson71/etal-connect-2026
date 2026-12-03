/* Chave de uma modalidade: o painel e o app consultam a mesma versão no servidor. */
window.abrirChave = async function (alvo, jogo, editar, esc) {
  const api = window.ETAL_API;
  const url = '/api/jogos/' + encodeURIComponent(jogo) + '/chave';
  let chave;

  function pintar() {
    alvo.innerHTML =
      chave.blocos
        .map(
          (b) => `<section><h3>${esc(b.titulo)} · ${b.dia}/12, ${esc(b.turno)}</h3>
      ${b.nota ? `<p>${esc(b.nota)}</p>` : ''}${b.partidas
        .map((p) => {
          const nomes = p.opcoes.map((n, i) => esc(n || p.vagas[i])).join(p.opcoes.length === 2 ? ' × ' : ' · ');
          const titulo = p.quantidade === 1 ? 'Vencedor' : 'Classificados';
          const seletores = Array.from(
            { length: p.quantidade },
            (_, i) => `<label>${p.quantidade === 1 ? titulo : i + 1 + 'º lugar'} <select required>
          <option value="">Escolher</option>${p.opcoes.map((n) => `<option ${n === p.resultado[i] ? 'selected' : ''} value="${esc(n)}">${esc(n)}</option>`).join('')}</select></label>`,
          ).join('');
          return `<article><b>${esc(p.nome)} · ${esc(p.hora)}</b><p>${nomes}</p>
          ${p.resultado.length ? `<strong>${titulo}: ${p.resultado.map(esc).join(' · ')}</strong>` : ''}
          ${
            editar && p.opcoes.every(Boolean)
              ? `<details><summary>${p.resultado.length ? 'Corrigir resultado' : 'Registrar resultado'}</summary><form data-partida="${esc(p.id)}">
          ${seletores}<button class="btn soft" type="submit">Salvar resultado</button>${p.resultado.length ? '<button class="btn ghost" value="desfazer" formnovalidate>Desfazer resultado</button>' : ''}</form></details>`
              : ''
          }</article>`;
        })
        .join('')}</section>`,
        )
        .join('') + '<p role="status"></p>';
  }

  const avisar = (msg) => {
    alvo.querySelector('[role=status]').textContent = msg;
  };
  try {
    chave = await api.get(url);
    pintar();
  } catch (e) {
    const msg = document.createElement('p');
    msg.textContent = 'Resultados indisponíveis. ' + e.message;
    alvo.prepend(msg);
    return;
  }
  alvo.onsubmit = async (e) => {
    const f = e.target;
    if (!f.dataset.partida) return;
    e.preventDefault();
    const partida = chave.blocos.flatMap((b) => b.partidas).find((p) => p.id === f.dataset.partida);
    const nomes = e.submitter?.value === 'desfazer' ? [] : Array.from(f.querySelectorAll('select'), (s) => s.value);
    if (new Set(nomes).size !== nomes.length) {
      window.alert('Escolha pessoas diferentes para cada posição.');
      return;
    }
    if (
      partida.resultado.length &&
      JSON.stringify(nomes) !== JSON.stringify(partida.resultado) &&
      !window.confirm('Alterar este resultado e limpar os resultados das partidas que dependem dele?')
    )
      return;
    if (alvo.ariaBusy === 'true') return;
    alvo.ariaBusy = 'true';
    try {
      chave = await api.put(
        '/api/org/jogos/' + encodeURIComponent(jogo) + '/partidas/' + encodeURIComponent(partida.id),
        { versao: chave.versao, classificados: nomes },
      );
      pintar();
      avisar('Resultado salvo.');
    } catch (e) {
      if (e.status === 409) {
        try {
          chave = await api.get(url);
          pintar();
        } catch {
          /* Permite tentar de novo. */
        }
      }
      window.alert(e.message);
    } finally {
      alvo.ariaBusy = 'false';
    }
  };
};
