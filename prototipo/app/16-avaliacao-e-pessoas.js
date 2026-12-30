/* app/16-avaliacao-e-pessoas.js · avaliação no fim da atividade, crachá para mostrar e busca de pessoas.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */

/* ---------------- avaliação ----------------
   Fluxo: a pessoa lê o QR da sala na entrada (presença) e de novo no fim (saída). A saída libera uma folha curta: nota
   em estrelas, comentários rápidos de um toque e um comentário aberto opcional. A organização vê tudo sem o nome. */
const RAPIDOS_BONS = [
  'Didática clara',
  'Conteúdo prático',
  'Bom ritmo',
  'Material útil',
  'Tirou minhas dúvidas',
  'Quero mais',
];
const RAPIDOS_RUINS = [
  'Rápido demais',
  'Faltou prática',
  'Difícil de acompanhar',
  'Problema técnico',
  'Sala desconfortável',
];
const NOTA_TXT = ['', 'Não gostei', 'Poderia ser melhor', 'Foi ok', 'Gostei', 'Amei'];
/* nota guardada: número (versões antigas) ou { n, quick, text } */
const notaDe = (id) => {
  const r = S.ratings[id];
  return typeof r === 'number' ? r : r?.n || 0;
};
const saidaAbre = (s) => hhmm(toMin(s.end) - 20);
const oQue = (s) => ({ mini: 'a aula', pal: 'a palestra', mesa: 'a mesa' })[tipoDe(s).g] || 'a atividade';

Overlays.avaliar = (id, pre = 0) => {
  const s = byId(id);
  const r = S.ratings[id] && typeof S.ratings[id] === 'object' ? S.ratings[id] : { n: notaDe(id), quick: [], text: '' };
  const n = pre || r.n || 0;
  const chip = (t) =>
    `<label class="av-chip"><input type="checkbox" name="quick" value="${esc(t)}" ${r.quick?.includes(t) ? 'checked' : ''}><span>${esc(t)}</span></label>`;
  return `<form class="sheet av-sheet" data-form="avaliar" data-id="${esc(id)}" role="dialog" aria-modal="true" aria-labelledby="av-tt"><i class="grab"></i>
      <header class="av-head">${hxBadge(`tp-${tipoDe(s).k}`)}<div><small>Você ficou até o fim</small><h2 id="av-tt">Como foi ${oQue(s)}?</h2><p>${esc(s.short)}</p></div></header>
      <fieldset class="av-stars" data-nota="${n}"><legend class="sr">Nota de 1 a 5</legend>${[1, 2, 3, 4, 5].map((k) => `<label><input type="radio" name="n" value="${k}" ${k === n ? 'checked' : ''}><span aria-label="${k} de 5">${ic('star')}</span></label>`).join('')}</fieldset>
      <p class="av-nota-tx" aria-live="polite">${n ? NOTA_TXT[n] : 'Toque nas estrelas'}</p>
      <div class="av-rapidos" ${n ? '' : 'hidden'}>
        <small class="av-rot">${n >= 4 ? 'O que você mais curtiu?' : 'O que pode melhorar?'}</small>
        <div class="av-chips">${(n >= 4 ? [...RAPIDOS_BONS, ...RAPIDOS_RUINS] : [...RAPIDOS_RUINS, ...RAPIDOS_BONS]).map(chip).join('')}</div>
        <label class="av-texto"><span class="sr">Comentário</span><textarea name="text" rows="2" maxlength="600" placeholder="Quer contar mais? (opcional)">${esc(r.text || '')}</textarea></label>
      </div>
      <button class="btn primary big" type="submit" ${n ? '' : 'disabled'}>${ic('check')}Enviar avaliação</button>
      <p class="av-anon">${ic('lock')}A organização vê as notas e os comentários sem o seu nome.</p>
    </form>`;
};
/* estrelas e chips vivos dentro da folha, sem redesenhar a folha inteira */
document.addEventListener('change', (e) => {
  const f = e.target.closest('[data-form="avaliar"]');
  if (!f || e.target.name !== 'n') return;
  const n = +e.target.value;
  $('.av-stars', f).dataset.nota = n;
  $('.av-nota-tx', f).textContent = NOTA_TXT[n];
  const box = $('.av-rapidos', f);
  const novo = box.hidden;
  box.hidden = false;
  $('.av-rot', f).textContent = n >= 4 ? 'O que você mais curtiu?' : 'O que pode melhorar?';
  /* na primeira nota, ordena os chips pelo tom (bons primeiro em nota alta); depois não mexe no que já foi tocado */
  if (novo) {
    const chips = $('.av-chips', f);
    const ordem = n >= 4 ? [...RAPIDOS_BONS, ...RAPIDOS_RUINS] : [...RAPIDOS_RUINS, ...RAPIDOS_BONS];
    ordem.forEach((t) => {
      const el = [...chips.children].find((c) => c.querySelector('input').value === t);
      if (el) chips.appendChild(el);
    });
  }
  $('[type="submit"]', f).disabled = false;
  buzz(8);
});
document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (f.dataset.form !== 'avaliar') return;
  e.preventDefault();
  const id = f.dataset.id;
  const d = new FormData(f);
  const v = {
    n: +d.get('n') || 0,
    quick: d.getAll('quick').slice(0, 6),
    text: String(d.get('text') || '')
      .trim()
      .slice(0, 600),
  };
  if (!v.n) return;
  const btn = $('[type="submit"]', f);
  if (API) {
    btn.disabled = true;
    try {
      await API.put(`/api/eu/avaliacoes/${encodeURIComponent(id)}`, {
        nota: v.n,
        rapidos: v.quick,
        comentario: v.text,
      });
    } catch (x) {
      btn.disabled = false;
      toast(x.message);
      return;
    }
  }
  S.ratings[id] = v;
  buzz(14);
  closeOverlay(() => {
    rerender();
    toast(v.n >= 4 ? 'Valeu! Avaliação enviada' : 'Obrigado pela sinceridade! Avaliação enviada');
  });
});
/* Cartão da saída no leitor: confirma a saída e chama para avaliar (ou mostra a nota já dada). */
function exitResult(q, { rated }) {
  const s = byId(q);
  const t = tipoDe(s);
  const n = notaDe(q);
  return `<div class="sr-hero">${hxBadge(`tp-${t.k}`)}<div><small class="sr-kick">Saída registrada às ${S.left[q]}</small><h2>${esc(s.short)}</h2><p>${esc(s.room)} · entrada às ${S.present[q]}</p></div></div>
      ${rated || n ? `<p class="sr-fim ok">${ic('check')}<span>Você avaliou com <b>${n} ${n === 1 ? 'estrela' : 'estrelas'}</b>. Dá para mudar até o fim do evento.</span></p>` : ''}
      <div class="sr-actions"><button class="btn primary big" data-act="avaliar" data-id="${q}">${ic('star')}${rated || n ? 'Mudar avaliação' : `Avaliar ${oQue(s)}`}</button><button class="btn soft" data-act="scanagain">${ic('qr')}Ler outro QR</button></div>`;
}
ACOES['avaliar'] = (el) => {
  const id = el.dataset.id;
  const abrir = () => openOverlay(Overlays.avaliar(id, +el.dataset.n || 0), 'ask');
  if (ov.classList.contains('open')) closeOverlay(abrir);
  else abrir();
};
/* Bloco de avaliação na tela da aula: trancado até a saída, com a hora em que libera. */
function rateBlock(id) {
  const s = byId(id);
  const n = notaDe(id);
  if (!S.left[id])
    return `<section class="block rate-lock"><span class="rl-ic">${ic('qr')}</span><span><b>Avalie no fim ${oQue(s) === 'a aula' ? 'da aula' : oQue(s) === 'a palestra' ? 'da palestra' : 'da atividade'}</b><small>A partir das ${saidaAbre(s)}, leia o QR da sala de novo. Isso registra a sua saída e libera a avaliação.</small></span></section>`;
  return `<section class="block rate"><h2 class="h">${n ? 'Sua avaliação' : 'Avalie esta atividade'}</h2><div class="stars" role="group" aria-label="Nota">${[1, 2, 3, 4, 5].map((k) => `<button class="${n >= k ? 'on' : ''}" data-act="avaliar" data-id="${id}" data-n="${k}" aria-label="${k} de 5">${ic('star')}</button>`).join('')}</div>${n ? `<small class="rate-tx">${NOTA_TXT[n]}${S.ratings[id]?.quick?.length ? ` · ${esc(S.ratings[id].quick.join(', '))}` : ''}</small>` : `<small class="rate-tx">Saída às ${S.left[id]}. Toque nas estrelas.</small>`}</section>`;
}

/* ---------------- crachá para mostrar ----------------
   O mesmo crachá da tela de entrada, com o fundo que a pessoa escolheu no perfil e o QR de verdade, grande, para o colega
   ler. Aparece em "Meu QR" e na credencial. */
function qrPerfil(p = D.person) {
  const id = API ? p.serverId : p.id;
  if (!id) return '';
  const url = new URL(location.pathname.replace(/\/index\.html$/, '/'), location.href);
  url.searchParams.set('perfil', id);
  /* com o código assinado, o monitor registra a presença lendo este QR (marca.json, presenca.monitorLe) */
  if (p === D.person && p.qrPresenca) url.searchParams.set('c', p.qrPresenca);
  return window.QRCode.svg(url.href, { margin: 4 }).replace('<svg ', '<svg class="qrcode" ');
}
function idPerfilQr(texto) {
  try {
    const url = new URL(texto);
    if (url.origin !== location.origin || url.pathname !== location.pathname.replace(/\/index\.html$/, '/'))
      return null;
    const id = url.searchParams.get('perfil') || '';
    return (API ? /^\d+$/ : /^[\w-]{1,80}$/).test(id) ? id : null;
  } catch (_) {
    return null;
  }
}
function abrirPerfilPendente() {
  const id = sessionStorage.getItem('etal-perfil-qr');
  if (!id || !S.auth) return false;
  sessionStorage.removeItem('etal-perfil-qr');
  push('pessoa', { id });
  return true;
}
const lugarNoCracha = ({ x, y, l, a = l }) =>
  `left:${(x - l / 2) / 10.24}%;top:${(y - a / 2) / 14.4}%;width:${l / 10.24}%;height:${a / 14.4}%`;
/* A maior letra que cabe na caixa, como no painel. */
function textoNoCracha(classe, texto, c, vezes) {
  const ctx = document.createElement('canvas').getContext('2d');
  const medir = (t, s) => {
    ctx.font = `700 ${s}px ${getComputedStyle(document.body).fontFamily}`;
    return ctx.measureText(t).width * 1.04;
  };
  let tam = Math.min(c.a * 0.92, 170);
  for (; tam > 24; tam -= 2) {
    const linhas = [''];
    for (const p of String(texto).trim().split(/\s+/)) {
      const i = linhas.length - 1;
      const junta = `${linhas[i]} ${p}`.trim();
      if (linhas[i] && linhas.length < vezes && medir(junta, tam) > c.l) linhas.push(p);
      else linhas[i] = junta;
    }
    if (linhas.every((l) => medir(l, tam) <= c.l) && linhas.length * tam * 1.06 <= c.a) break;
  }
  const cor = /^#[a-f0-9]{6}$/i.test(c.cor) ? c.cor : '#141b2b';
  return `<span class="cr-texto ${classe}" style="${lugarNoCracha(c)};color:${cor};font-size:${tam / 10.24}cqw;text-align:${c.lado === 'esquerda' ? 'left' : 'center'}"><span>${esc(texto)}</span></span>`;
}
function crachaGrande(p = D.person, c = cardGet() || {}, { qrHtml = qrPerfil(p), legenda = '' } = {}) {
  if (p !== D.person && c.publish === false) c = {};
  const av = p.photo
    ? `<span class="bx-av"><img src="${esc(assetUrl(p.photo))}" alt=""></span>`
    : `<span class="bx-av ini">${esc(p.initials || '?')}</span>`;
  const nadic = !nadicOriginal
    ? ''
    : c.nadic === 'bolsista'
      ? `Bolsista do ${GRUPO.sigla}`
      : c.nadic === 'ex'
        ? `Ex-bolsista do ${GRUPO.sigla}`
        : '';
  const detalhes = detalhesDoCartao(c);
  const tags = detalhes.tags.slice(0, 3);
  const nome = `<b class="cr-nome">${esc(p.name)}${nadicSelo(nadicOriginal && c.nadic === 'bolsista')}</b>
    <span class="cr-sub">${esc(p.course || p.role || (isGuest(p) ? 'Visitante' : ''))}</span>`;
  const etiquetas = nadic
    ? `<span class="cr-nadic"><img src="${esc(GRUPO.logo)}" alt="">${esc(nadic)}</span>${detalhes.etiquetas}`
    : detalhes.etiquetas;
  const rodape = legenda ? `<small class="cr-leg">${legenda}</small>` : '';
  if (arteDoCracha) {
    const { foto, nome: nm, linha, qr } = LUGARES_CRACHA;
    const sub = p.course || p.role || (isGuest(p) ? 'Visitante' : '');
    const raio = foto && { redonda: '50%', quadrada: '13%' }[foto.forma];
    return `<div class="cracha cr-proprio"><div class="cr-arte">
      <img class="cr-fundo" src="${arteDoCracha}" alt="">
      <i class="cr-furo"></i>
      ${foto ? `<span class="cr-foto" style="${lugarNoCracha(foto)};border-radius:${raio || 0}">${av}</span>` : ''}
      ${nm ? textoNoCracha('cr-nome', p.name, nm, 2) : ''}
      ${linha ? textoNoCracha('cr-sub', sub, linha, 1) : ''}
      ${qr ? `<span class="cr-qr" style="${lugarNoCracha(qr)}">${qrHtml || ic('contact')}</span>` : ''}
    </div>${etiquetas || rodape ? `<div class="cr-dados">${etiquetas}${rodape}</div>` : ''}</div>`;
  }
  return `<div class="cracha bxt-${esc(c.tema || 'etal')}">
      <i class="bx-slot"></i>
      <div class="bx-head"><span class="bx-ed">${esc(INST.curto || '')}</span><span class="bx-brand">${mark('mark')}<b>${esc(M.app.palavra)}</b></span><i class="bx-holo"></i></div>
      <span class="bx-photo">${av}</span>
      <div class="cr-body">
        ${nome}${etiquetas}
        ${tags.length ? `<span class="cr-tags">${tags.map((x) => `<i>${esc(x)}</i>`).join('')}</span>` : ''}
        ${qrHtml ? `<span class="cr-qr">${qrHtml}</span>` : ''}
        ${rodape}
      </div>
      <div class="cr-pe"><span>${isGuest(p) ? 'Visitante' : 'Participante'}</span><span>${periodoEvento()}</span></div>
    </div>`;
}

/* ---------------- pessoas ----------------
   Busca por nome e perfil de cada pessoa: o que ela mostrou no perfil, o que fez no ETAL (minicursos, palestras),
   o que conduziu e como foi nos campeonatos. Com servidor, vem de /api/pessoas; sem ele, das pessoas de exemplo. */
const pessoasCache = new Map();
function pessoasLocais() {
  const out = new Map();
  const nomes = new Set();
  /* a mesma pessoa pode vir de mais de uma fonte com códigos diferentes (perfil de exemplo e chave do campeonato) */
  const add = (p) => {
    if (!p?.id || !p.name || out.has(String(p.id)) || nomes.has(fold(p.name))) return;
    nomes.add(fold(p.name));
    out.set(String(p.id), p);
  };
  for (const [id, p] of Object.entries(D.demoProfiles || {})) add({ id, ...p });
  D.peers.forEach(add);
  communityPeople().forEach((p) => add({ ...p, ...(otherProfile(p.id) || {}), name: p.name, photo: p.photo }));
  for (const t of D.tournaments || [])
    for (const pl of t.players || []) if (pl?.[4]) add({ id: pl[4], name: pl[1], initials: pl[2] });
  return [...out.values()].filter((p) => String(p.id) !== String(D.person.id));
}
/* Colocação de alguém num campeonato, pelo id ou pelo nome do jogador na chave. */
function colocacao(t, pessoa) {
  const stt = tourSt(t);
  const pl = stt.players.find((x) => x && (String(x[4]) === String(pessoa.id) || fold(x[1]) === fold(pessoa.name)));
  if (!pl) return null;
  const R = window.TOUR.rounds(stt);
  if (R.champ === pl) return { k: 'ouro', t: 'Campeão' };
  if (R.f && R.f.w !== null && (R.f.a === pl || R.f.b === pl)) return { k: 'prata', t: 'Vice-campeão' };
  if (R.s.some((m) => m.w !== null && (m.a === pl || m.b === pl) && m.win !== pl))
    return { k: 'bronze', t: 'Semifinal' };
  if (R.q.some((m) => m.w !== null && (m.a === pl || m.b === pl) && m.win !== pl))
    return { k: '', t: 'Quartas de final' };
  return { k: '', t: stt.open ? 'Inscrito na chave' : 'Na disputa' };
}
const pessoaItem = (p) => {
  const c = p.card || {};
  const tags = c.publish === false ? [] : [...(c.areas || []), ...(c.langs || [])].slice(0, 3);
  return `<li class="ps-item" data-go="pessoa" data-id="${esc(p.id)}">${personAv(p)}<span><b>${esc(p.name)}</b><small>${esc(p.course || (p.source === 'visitante' ? 'Visitante' : ''))}${GRUPO && c.nadic === 'bolsista' ? ` · ${GRUPO.sigla}` : ''}</small>${tags.length ? `<em>${tags.map(esc).join(' · ')}</em>` : ''}</span>${ic('chev', 'i chev')}</li>`;
};
Screens.pessoas = () => ({
  html: `${header('Encontrar pessoas')}<div class="pad stack pessoas">
      <label class="ps-busca">${ic('search')}<input type="search" name="q" placeholder="Nome de quem você procura" autocomplete="off" enterkeyhint="search" aria-label="Buscar pessoa pelo nome"></label>
      <ul class="ps-lista" aria-live="polite"></ul>
    </div>`,
  mount: (page) => {
    const inp = $('.ps-busca input', page);
    const lista = $('.ps-lista', page);
    let t = null;
    let pedido = 0;
    const vazio = (titulo, sub) => `<li class="ps-vazio">${illo('people')}<b>${titulo}</b><small>${sub}</small></li>`;
    const mostrar = (rows, q) => {
      lista.innerHTML = rows.length
        ? rows.map(pessoaItem).join('')
        : q.length < 2
          ? vazio(
              'Procure pelo nome',
              'Digite pelo menos duas letras para achar um colega, um ministrante ou quem jogou no campeonato.',
            )
          : vazio('Ninguém com esse nome', 'Confira a grafia ou tente só o primeiro nome.');
    };
    const buscar = async () => {
      const q = inp.value.trim();
      const n = ++pedido;
      if (fold(q).length < 2) return mostrar([], q);
      if (!API)
        return mostrar(
          pessoasLocais()
            .filter((p) => fold(p.name).includes(fold(q)))
            .slice(0, 30),
          q,
        );
      try {
        const rows = await API.get(`/api/pessoas?q=${encodeURIComponent(q)}`);
        if (n !== pedido) return;
        rows.forEach((p) => pessoasCache.set(String(p.id), p));
        mostrar(
          rows.filter((p) => String(p.id) !== String(D.person.serverId)),
          q,
        );
      } catch (x) {
        if (n === pedido) lista.innerHTML = vazio('Não foi possível buscar', x.message);
      }
    };
    inp.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(buscar, API ? 280 : 60);
    });
    mostrar([], '');
    setTimeout(() => inp.focus({ preventScroll: true }), 420);
  },
});
function estadoLeitura(s, entrou, saiu) {
  if (saiu) return 'Entrada e saída registradas';
  if (!entrou) return 'QR de entrada não lido';
  const agora = Date.now();
  const relogioDoEvento = API && !window.ETAL_CONFIG?.demo && s.date;
  const passou = relogioDoEvento ? agora >= Date.parse(`${s.date}T${s.end}:00-03:00`) : acabou(s);
  if (passou && !['mini', 'pal', 'mesa'].includes(tipoDe(s).g)) return 'Entrada registrada';
  if (passou) return 'Esqueceu de escanear novamente · saída sem registro';
  const emAndamento = relogioDoEvento ? agora >= Date.parse(`${s.date}T${s.time}:00-03:00`) : isNow(s);
  return emAndamento ? 'Em andamento · entrada registrada' : 'Entrada registrada';
}
function linhaEstadoQr(s, entrou, saiu) {
  return `<small data-estado-qr="${esc(s.id)}" data-entrada="${entrou ? '1' : ''}" data-saida="${saiu ? '1' : ''}">${estadoLeitura(s, entrou, saiu)}</small>`;
}
function minhasLeituras() {
  const guardadas = new Set(pendentes().map((p) => p.q));
  const atividades = D.sessions
    .filter((s) => s.type?.toLowerCase() !== 'credenciamento' && s.type !== 'Intervalo')
    .sort(emOrdem);
  if (!atividades.length) return '';
  const linha = (s) =>
    `<li ${goOf(s)}><span class="ps-dia"><small>${esc(dayOf(s.day)?.week || '')}</small><b>${s.day}</b></span><span><b>${esc(s.short)}</b><small>${s.time}–${s.end}</small>${guardadas.has(s.id) ? '<small>Leitura guardada · aguardando envio</small>' : linhaEstadoQr(s, S.present[s.id], S.left[s.id])}</span>${ic('chev', 'i chev')}</li>`;
  const minhas = atividades.filter((s) => S.present[s.id] || S.saved.has(s.id) || inscrito(s) || guardadas.has(s.id));
  const outras = atividades.filter((s) => !minhas.includes(s));
  return `<section class="ps-bloco"><h2 class="h">Minhas leituras de QR</h2>${minhas.length ? `<ul class="splist">${minhas.map(linha).join('')}</ul>` : '<p class="note">Ainda sem leituras ou atividades na sua agenda.</p>'}${outras.length ? `<details><summary>Outras atividades sem leitura (${outras.length})</summary><ul class="splist">${outras.map(linha).join('')}</ul></details>` : ''}</section>`;
}
function pessoaConteudo(p, extra = {}) {
  const c = p.card || {};
  const priv = c.publish === false;
  const att = (extra.attended || []).map(byId).filter(Boolean);
  const fez = att.filter((x) => ['mini'].includes(tipoDe(x).g));
  const viu = att.filter((x) => ['pal', 'mesa'].includes(tipoDe(x).g));
  const outras = att.filter((x) => !fez.includes(x) && !viu.includes(x));
  const deu = (extra.taught || []).map(byId).filter(Boolean);
  const camps = (D.tournaments || []).map((t) => [t, colocacao(t, p)]).filter(([, r]) => r);
  const linha = (x) =>
    `<li ${goOf(x)}><span class="ps-dia"><small>${dayOf(x.day)?.week || ''}</small><b>${x.day}</b></span><span><b>${esc(x.short)}</b><small>${esc(x.type)} · ${esc(x.room || '')}</small>${att.includes(x) && Array.isArray(extra.left) ? linhaEstadoQr(x, true, extra.left.includes(x.id)) : ''}</span>${ic('chev', 'i chev')}</li>`;
  const bloco = (titulo, icone, itens) =>
    itens.length
      ? `<section class="ps-bloco"><h2 class="h">${ic(icone)}${titulo}</h2><ul class="splist">${itens.join('')}</ul></section>`
      : '';
  const semEntrada = Array.isArray(extra.attended)
    ? D.sessions
        .filter((s) => s.type?.toLowerCase() !== 'credenciamento' && s.type !== 'Intervalo' && !att.includes(s))
        .sort(emOrdem)
    : [];
  const nada = !fez.length && !viu.length && !outras.length && !deu.length && !camps.length;
  return `<div class="ps-cracha">${crachaGrande(p, priv ? {} : c, { qrHtml: arteDoCracha && !priv ? qrPerfil({ ...p, serverId: p.id }) : '' })}</div>
      ${priv ? '' : cardPreview(c, p, { own: false, taught: false })}
      ${
        priv
          ? `<div class="ct-empty">${ic('eye')}<span><b>Perfil privado</b><small>Esta pessoa preferiu não mostrar o que fez no evento.</small></span></div>`
          : `${bloco('Conduziu', 'mic', deu.map(linha))}
      ${bloco('Minicursos que fez', 'laptop', fez.map(linha))}
      ${bloco('Palestras e mesas', 'chat', viu.map(linha))}
      ${bloco('Outras atividades', 'cal', outras.map(linha))}
      ${bloco(
        'Campeonatos',
        'trophy',
        camps.map(
          ([t, r]) =>
            `<li data-go="tournament" data-id="${esc(t.id)}"><span class="ps-medalha ${r.k}">${ic('trophy')}</span><span><b>${esc(t.name)}</b><small>${r.t} · ${esc(t.place || '')}</small></span>${ic('chev', 'i chev')}</li>`,
        ),
      )}
      ${semEntrada.length ? `<details class="ps-bloco"><summary>Atividades sem leitura de entrada (${semEntrada.length})</summary><ul class="splist">${semEntrada.map(linha).join('')}</ul></details>` : ''}
      ${nada ? `<p class="note">${API ? `Ainda sem presenças registradas no ${EVT}.` : 'As atividades de cada pessoa aparecem aqui quando o app está ligado ao servidor.'}</p>` : ''}`
      }`;
}
Screens.pessoa = ({ id }) => {
  const base = pessoasCache.get(String(id)) ||
    (!API && String(id) === String(D.person.id) ? { ...D.person, card: cardGet() } : null) ||
    pessoasLocais().find((p) => String(p.id) === String(id)) || { id, name: 'Participante' };
  const local = !API
    ? { attended: [], taught: D.sessions.filter((a) => a.speakerId === String(id)).map((a) => a.id) }
    : null;
  return {
    html: `${header('Participante')}<div class="pad stack pessoa">${pessoaConteudo(base, local || {})}</div>`,
    mount: async (page) => {
      if (!API) return;
      try {
        const p = await API.get(`/api/pessoas/${encodeURIComponent(id)}`);
        pessoasCache.set(String(id), p);
        const box = $('.pessoa', page);
        if (box) box.innerHTML = pessoaConteudo(p, p);
      } catch (x) {
        toast(x.message);
      }
    },
  };
};
