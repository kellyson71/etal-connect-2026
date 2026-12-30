/* app/25-acoes-organizacao.js · ações de organizacao.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
ACOES['oq-abrir'] = (el, e, a) => {
  if (API && leCracha()) {
    const id = oqItens[+el.dataset.i]?.id;
    location.assign(`telao.html${id ? `?atividade=${encodeURIComponent(id)}` : ''}`);
    return;
  }
  openOverlay(
    `<div class="oq-full" role="dialog" aria-label="QR Code em tela cheia"><span class="oq-n"></span><button class="oq-x" data-act="closeov" aria-label="Fechar">${ic('x')}</button><div class="oq-qr"></div><b class="oq-t"></b><small class="oq-w"></small><div class="oq-acoes">${M.presenca?.monitorLe !== false ? `<button class="btn primary" data-act="oq-monitor">${ic('qr')}Ler QR do crachá</button>` : ''}${API ? '<button class="btn soft" data-act="oq-manual">Digitar matrícula</button>' : ''}</div><div class="oq-nav"><button data-act="oq-ant" aria-label="Anterior">${ic('back')}</button><button class="oq-baixar" data-act="oq-baixar">${ic('download')}Baixar imagem</button><button data-act="oq-prox" aria-label="Próximo">${ic('chev')}</button></div></div>`,
    'qrfull',
  );
  oqTela(+el.dataset.i);
  {
    const f = $('.oq-full', ov);
    let x0 = null;
    f.addEventListener(
      'touchstart',
      (e) => {
        x0 = e.touches[0].clientX;
      },
      { passive: true },
    );
    f.addEventListener('touchend', (e) => {
      if (x0 === null) return;
      const d = e.changedTouches[0].clientX - x0;
      if (Math.abs(d) > 50) oqTela(oqI + (d < 0 ? 1 : -1));
      x0 = null;
    });
  }
};

/* O monitor lê o QR do crachá de cada participante (marca.json, presenca.monitorLe): a câmera fica aberta e cada
   crachá lido registra a presença na atividade deste QR. */
ACOES['oq-monitor'] = () => {
  const q = oqItens[oqI];
  if (!q) return;
  closeOverlay(() => {
    monitorLe = { id: q.id || null, title: q.title };
    openOverlay(Overlays.scan('ler'), 'scan');
    setTimeout(camStart, 350);
  });
};

ACOES['oq-manual'] = (el) => {
  const q = oqItens[el.dataset.i === undefined ? oqI : Number(el.dataset.i)];
  if (!API || !q) return;
  openOverlay(
    `<form class="org-card" data-form="oq-manual" data-atividade="${esc(q.id || '')}">
    <h2>${esc(q.title)}</h2><p>${esc(oqOnde(q))}</p>
    <label>Matrícula ou e-mail<input name="pessoa" required maxlength="254" autocapitalize="none" autocomplete="off"></label>
    <button class="btn primary" type="submit">${q.id ? 'Confirmar presença' : 'Confirmar credenciamento'}</button>
    <p role="status"></p><button class="btn soft" type="button" data-act="closeov">Fechar</button></form>`,
    'manual',
  );
};

ACOES['oq-ant'] = (el, e, a) => {
  oqTela(oqI - 1);
};

ACOES['oq-prox'] = (el, e, a) => {
  oqTela(oqI + 1);
};

ACOES['oq-baixar'] = async (el) => {
  const q = oqItens[oqI];
  if (!q) return;
  el.disabled = true;
  try {
    await oqBaixar(q);
    toast('Imagem do QR baixada');
  } catch (_) {
    toast('Não foi possível gerar a imagem.');
  }
  el.disabled = false;
};

/* Uma imagem por QR, em sequência (o navegador pode pedir para permitir vários downloads). */
ACOES['oq-baixar-todos'] = async (el) => {
  if (!oqItens.length) return;
  el.disabled = true;
  try {
    for (const q of oqItens) {
      await oqBaixar(q);
      await new Promise((r) => setTimeout(r, 350));
    }
    toast(`${oqItens.length} imagens baixadas`);
  } catch (_) {
    toast('Não foi possível gerar as imagens.');
  }
  el.disabled = false;
};

ACOES['orgres'] = (el, e, a) => {
  torneioSalvar(el.dataset.t, (T) => {
    const k = el.dataset.k;
    const w = el.dataset.w === '' ? null : +el.dataset.w;
    /* mudar uma partida desfaz as que dependem dela */
    const depois = k[0] === 'q' ? [`s${Math.floor(+k[1] / 2)}`, 'f'] : k[0] === 's' ? ['f'] : [];
    depois.forEach((d) => delete T.res[d]);
    if (w === null) delete T.res[k];
    else T.res[k] = w;
  });
  rerender();
  toast(el.dataset.w === '' ? 'Resultado desfeito' : 'Resultado salvo');
};

ACOES['orgopen'] = (el, e, a) => {
  torneioSalvar(el.dataset.t, (T) => {
    T.open = !T.open;
  });
  rerender();
};

ACOES['orgrmjog'] = (el, e, a) => {
  torneioSalvar(el.dataset.t, (T) => {
    T.players[+el.dataset.i] = null;
  });
  rerender();
  toast('Jogador fora da chave');
};

ACOES['equipe-tirar'] = (el) => {
  el.disabled = true;
  API.del(`/api/org/equipe/${encodeURIComponent(el.dataset.id)}`)
    .then((r) => {
      equipeApp = r.membros;
      rerender();
      toast('Acesso retirado');
    })
    .catch((x) => {
      el.disabled = false;
      toast(x.message);
    });
};
