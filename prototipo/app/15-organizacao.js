/* app/15-organizacao.js · painel da organização no celular (por matrícula).
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---- painel da organização: números simulados para a demonstração ---- */
const roomsAll = () =>
  P.floors.flatMap((f) =>
    f.zones
      .filter((z) => z.numeravel)
      .map((z) => ({
        floor: f.level,
        zone: z.id,
        name: !z.roomNumber ? zoneName(z) : z.kind === 'laboratory' ? `Lab ${z.roomNumber}` : `Sala ${z.roomNumber}`,
      })),
  );
/* ---- Organização: por matrícula (D.organizadores + os acrescentados no painel, em etal-org.organizadores) ---- */
const organizadores = () => {
  const extra = orgRead().organizadores || [];
  return [...D.organizadores, ...extra.filter((o) => !D.organizadores.some((d) => d.matricula === o.matricula))];
};
/* Com servidor, quem é da organização diz a API (ETAL_ORGANIZACAO); a lista de matrículas é a do exemplo. */
const orgComServidor = () => API && !window.ETAL_CONFIG?.demo;
const orgDe = () =>
  orgComServidor()
    ? D.person.org
      ? { matricula: String(D.person.id || ''), papel: 'Organização' }
      : null
    : organizadores().find((o) => o.matricula === String(D.person.id || '')) ||
      /* no /demo todo mundo vê as telas da organização, para testar */
      (window.ETAL_DEMO ? { matricula: String(D.person.id || ''), papel: 'Organização (demonstração)' } : null);
const semAcesso = () => ({
  html: `${header('Painel da organização')}<div class="pad stack"><div class="empty st" ${st(0)}>${illo('mark')}<h3>Só para a organização</h3><p>O painel abre para as matrículas cadastradas como organizadoras do ${EVT}.</p></div></div>`,
});
/* Painel no celular: números do momento e atalhos para o que a equipe faz durante o evento. */
/* Galeria de QR Codes para a equipe: com servidor, os QRs assinados (/api/org/qrs/lista); sem servidor, os de teste
     (etal:<atividade>). Tocar abre em tela cheia, branco, para mostrar ao celular de quem não está conseguindo ler. */
let oqItens = [];
let oqI = 0;
async function oqCarregar() {
  if (API)
    return (await API.get('/api/org/qrs/lista')).map((q) => ({
      ...q,
      texto: EVENTO.qr(q.url || `/q/${q.token}`),
    }));
  const exemplo = (id) => (EVENTO.prefixo ? new URL(`?qr=etal:${id}`, location.href).href : `etal:${id}`);
  return [
    { id: null, title: 'Credenciamento', where: 'Recepção', texto: exemplo('recepcao') },
    ...D.sessions
      .filter((x) => x.type?.toLowerCase() !== 'credenciamento')
      .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time))
      .map((x) => ({ id: x.id, title: x.title, where: x.room, day: x.day, time: x.time, texto: exemplo(x.id) })),
  ];
}
const oqOnde = (q) => [q.where, q.day ? `${dayOf(q.day).week} ${q.day}` : '', q.time].filter(Boolean).join(' · ');
function oqTela(i) {
  oqI = (i + oqItens.length) % oqItens.length;
  const q = oqItens[oqI];
  const el = $('.oq-full', ov);
  if (!el) return;
  $('.oq-qr', el).innerHTML = window.QRCode.svg(q.texto, { margin: 2 });
  $('.oq-t', el).textContent = q.title;
  $('.oq-w', el).textContent = oqOnde(q);
  $('.oq-n', el).textContent = `${oqI + 1} / ${oqItens.length}`;
  oqMudar(q);
}
/* QR que muda (marca.json, presenca.qr = "muda"): em tela cheia, o QR troca sozinho pela janela do relógio do servidor,
   com os QRs dos próximos minutos que a API entrega de uma vez (/api/org/telao). */
const QR_MUDA = (M.presenca || {}).qr === 'muda';
let oqTimer = 0;
async function oqMudar(q) {
  clearInterval(oqTimer);
  if (!API || !QR_MUDA) return;
  let t;
  try {
    t = await API.get(`/api/org/telao${q.id ? `?atividade=${encodeURIComponent(q.id)}` : ''}`);
  } catch (_) {
    return;
  }
  const desvio = t.agora - Date.now();
  let mostrada = null;
  const quadro = () => {
    const el = $('.oq-full', ov);
    if (!el || oqItens[oqI] !== q) return clearInterval(oqTimer);
    const j = Math.floor((Date.now() + desvio) / 1000 / t.passo);
    if (j === mostrada) return;
    const x = t.qrs.find((k) => k.janela === j);
    if (!x) return clearInterval(oqTimer);
    $('.oq-qr', el).innerHTML = window.QRCode.svg(EVENTO.qr(x.url), { margin: 2 });
    mostrada = j;
  };
  quadro();
  oqTimer = setInterval(quadro, 500);
}
/* Baixar o QR como imagem (PNG), com o nome da atividade e o local embaixo, pronto para mandar ou imprimir. */
const oqArquivo = (q) =>
  `qr-${(q.title || 'etal')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}.png`;
async function oqPng(q) {
  const QR = window.QRCode;
  const svg = QR.svg(q.texto, { margin: 2 });
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  const img = new Image();
  await new Promise((ok, no) => {
    img.onload = ok;
    img.onerror = no;
    img.src = url;
  });
  const W = 1080;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = 1300;
  const cx = cv.getContext('2d');
  cx.fillStyle = '#fff';
  cx.fillRect(0, 0, W, cv.height);
  cx.imageSmoothingEnabled = false;
  cx.drawImage(img, 90, 70, 900, 900);
  URL.revokeObjectURL(url);
  const fam = getComputedStyle(document.body).fontFamily;
  cx.textAlign = 'center';
  cx.fillStyle = '#1f2f57';
  cx.font = `600 52px ${fam}`;
  const palavras = q.title.split(' ');
  const linhas = [''];
  palavras.forEach((w) => {
    const l = linhas[linhas.length - 1];
    if (cx.measureText(`${l} ${w}`).width > W - 140 && l) linhas.push(w);
    else linhas[linhas.length - 1] = l ? `${l} ${w}` : w;
  });
  linhas.slice(0, 2).forEach((l, i) => cx.fillText(l, W / 2, 1050 + i * 64));
  cx.fillStyle = '#6a7896';
  cx.font = `400 36px ${fam}`;
  cx.fillText(oqOnde(q), W / 2, 1060 + Math.min(linhas.length, 2) * 64);
  return new Promise((ok) => cv.toBlob(ok, 'image/png'));
}
async function oqBaixar(q) {
  const blob = await oqPng(q);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = oqArquivo(q);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
Screens.orgQrs = () => {
  if (!orgDe() && !D.person.org) return semAcesso();
  return {
    html: `${header('QR Codes das salas')}<div class="pad stack oq">
        <p class="oq-nota st" ${st(0)}>${ic('info')}<span>${
          QR_MUDA
            ? `O QR muda a cada ${M.presenca.passo} s e foto dele não vale. Toque num QR para mostrar em tela cheia, ou <a href="telao.html" target="_blank" rel="noopener">abra a tela de QR</a> no telão ou no computador da sala.`
            : 'QR rasgado ou que não lê? Toque nele para abrir em tela cheia e mostre para a câmera do participante.'
        }</span></p>
        <label class="oq-busca st" ${st(1)}>${ic('search')}<input type="search" placeholder="Buscar atividade ou sala" aria-label="Buscar QR"></label>
        <div class="oq-lista st" ${st(2)}><p class="oq-vazio">Carregando os QR Codes…</p></div>
        <button class="btn soft st" ${st(3)} data-act="oq-baixar-todos">${ic('download')}Baixar todas as imagens</button>
        ${API ? `<a class="btn soft st" ${st(3)} href="${esc(API.url('/api/org/qrs'))}" target="_blank" rel="noopener">${ic('file')}Versão para imprimir</a>` : ''}
      </div>`,
    mount: async (page) => {
      const lista = $('.oq-lista', page);
      try {
        const itens = await oqCarregar();
        const QR = window.QRCode;
        oqItens = itens;
        const pinta = (f = '') => {
          const t = fold(f);
          lista.innerHTML =
            oqItens
              .map((q, i) => ({ q, i }))
              .filter(({ q }) => !t || fold(`${q.title} ${q.where}`).includes(t))
              .map(
                ({ q, i }) =>
                  `<button class="oq-item" data-act="oq-abrir" data-i="${i}"><span class="oq-mini">${QR.svg(q.texto, { margin: 1 })}</span><b>${esc(q.title)}</b><small>${esc(oqOnde(q))}</small></button>${API ? `<button class="btn soft" data-act="oq-manual" data-i="${i}">Credenciar alguém</button>` : ''}`,
              )
              .join('') || '<p class="oq-vazio">Nada encontrado.</p>';
        };
        pinta();
        $('.oq-busca input', page).addEventListener('input', (e) => pinta(e.target.value));
      } catch (x) {
        lista.innerHTML = `<p class="oq-vazio">${esc(x.message || 'Não foi possível carregar os QR Codes.')}</p>`;
      }
    },
  };
};
/* Com servidor, os números do painel são os reais (/api/org/resumo e /api/lotacao); sem ele, os do exemplo. */
let orgReal = null;
async function orgRealCarregar() {
  if (orgReal && Date.now() - orgReal.em < 30000) return;
  try {
    const [resumo, lotacao] = await Promise.all([API.get('/api/org/resumo'), API.get('/api/lotacao')]);
    orgReal = { resumo, lotacao, em: Date.now() };
    if (top().s === 'org') rerender();
  } catch (_) {
    /* fica o que já havia */
  }
}
Screens.org = () => {
  const eu = orgDe();
  if (!eu) return semAcesso();
  const now = D.sessions.filter((x) => isNow(x) && x.seats);
  const present = (x) =>
    orgComServidor() ? orgReal?.lotacao?.[x.id] || 0 : Math.min(x.seats, Math.round(x.taken * 0.86 + 1));
  const inRooms = now.reduce((n, x) => n + present(x), 0);
  const o = orgRead();
  const manuais = Object.keys(o.manuais || {}).length;
  /* aviso, sala, campeonatos, credenciamento e equipe aqui gravam só neste aparelho: com servidor, ficam no painel
     completo (admin.html), que fala com a API */
  const todas = [
    ['bell', 'Enviar aviso', 'Para todo mundo, na hora', 'orgAviso'],
    ['route', 'Trocar sala', 'E avisar os inscritos', 'orgSala'],
    MOD.campeonatos && ['trophy', 'Campeonatos', 'Resultados, regras e chave', 'orgJogos'],
    ['id', 'Credenciar', 'Cadastro manual de quem não consegue', 'orgCred'],
    [
      'users',
      'Equipe',
      orgComServidor()
        ? 'Dar acesso a monitores pela matrícula'
        : `${organizadores().length} matrículas na organização`,
      'orgEquipe',
    ],
    MOD.publicacoes && ['flag', 'Moderação', 'Denúncias e conteúdo da comunidade', 'orgCommunity'],
    ['qr', 'QR Codes das salas', 'Para quando o impresso rasga ou não lê', 'orgQrs'],
  ].filter(Boolean);
  const ferramentas = orgComServidor()
    ? todas.filter(([, , , go]) => ['orgCommunity', 'orgQrs', 'orgEquipe', 'orgJogos'].includes(go))
    : todas;
  return {
    html: `${header('Painel da organização')}<div class="pad stack org">
        <div class="org-eu st" ${st(0)}>${meAv('av')}<span><b>${esc(D.person.first || D.person.name)}</b><small>${esc(eu.papel)} · matrícula ${esc(eu.matricula)}</small></span></div>
        <div class="org-kpis st" ${st(1)}>
          ${
            orgComServidor()
              ? `<div><b>${orgReal ? orgReal.resumo.credenciados : '…'}</b><small>credenciados</small><em>de ${orgReal ? orgReal.resumo.pessoas : '…'} no app</em></div>`
              : `<div><b>${liveCred + manuais}</b><small>credenciados</small><em>de ${D.org.inscritos} inscritos</em></div>`
          }
          <div><b>${inRooms}</b><small>pessoas em sala</small><em>${now.length} atividades agora</em></div>
        </div>
        <div class="org-ferr st" ${st(2)}>${ferramentas.map(([i, t, sub, go]) => `<button data-go="${go}">${ic(i)}<b>${t}</b><small>${sub}</small></button>`).join('')}</div>
        ${
          now.length
            ? `<section class="org-card st" ${st(3)}><h2>Lotação agora</h2><ul class="org-rooms">${now
                .map((x) => {
                  const n = present(x);
                  const pc = Math.round((n / x.seats) * 100);
                  return `<li data-go="activity" data-id="${x.id}"><span><b>${esc(x.short)}</b><small>${esc(whereOf(x))}</small></span><span class="org-meter ${pc >= 90 ? 'full' : ''}"><i style="width:${pc}%"></i></span><em>${n}/${x.seats}</em></li>`;
                })
                .join('')}</ul></section>`
            : ''
        }
        <a class="org-desk st" ${st(4)} href="${window.ETAL_DEMO ? 'demo-admin' : 'admin.html'}" target="_blank" rel="noopener">${ic('laptop')}<span><b>Painel completo no computador</b><small>Planta ao vivo, participantes e CSV</small></span>${ic('open')}</a>

      </div>`,
    mount: () => {
      if (orgComServidor()) orgRealCarregar();
    },
  };
};
Screens.orgAviso = () =>
  orgDe()
    ? {
        html: `${header('Enviar aviso')}<div class="pad stack org">
      <form class="org-card st" ${st(0)} data-form="orgnotice">
        <label class="field" for="ontitle"><span>Título</span><input id="ontitle" maxlength="70" placeholder="Ex.: Palestra de encerramento às 17:00" required></label>
        <label class="field" for="ontext"><span>Texto</span><textarea id="ontext" rows="3" maxlength="180" placeholder="Detalhes para quem está no evento"></textarea></label>
        <button class="btn primary" type="submit">${ic('bell')}Enviar para todos</button>
      </form>
      ${
        (orgRead().notices || []).length
          ? `<section class="org-card st" ${st(1)}><h2>Enviados</h2><ul class="org-lista">${orgRead()
              .notices.slice(0, 6)
              .map((n) => `<li><b>${esc(n.title)}</b><small>${esc(n.time || '')} · ${esc(n.text || '')}</small></li>`)
              .join('')}</ul></section>`
          : ''
      }
    </div>`,
      }
    : semAcesso();
Screens.orgSala = () => {
  if (!orgDe()) return semAcesso();
  const ativ = D.sessions.filter((x) => x.floor !== undefined && x.zone && !x.simple);
  return {
    html: `${header('Trocar sala')}<div class="pad stack org">
      <form class="org-card st" ${st(0)} data-form="orgroom">
        <label class="field" for="orx"><span>Atividade</span><select id="orx">${ativ.map((x) => `<option value="${x.id}">${esc(dayOf(x.day).week)} ${x.time} · ${esc(x.short)} · ${esc(x.room)}</option>`).join('')}</select></label>
        <label class="field" for="ory"><span>Nova sala</span><select id="ory">${roomsAll()
          .map((r) => `<option value="${r.floor}|${r.zone}">${r.name} · ${floorOf(r.floor).label}</option>`)
          .join('')}</select></label>
        <button class="btn primary" type="submit">${ic('route')}Mudar e avisar os inscritos</button>
      </form></div>`,
  };
};
Screens.orgJogos = () =>
  orgDe()
    ? {
        html: `${header('Campeonatos')}<div class="pad stack org">${API ? window.JOGOS.jogos.map((g) => `<button class="btn soft" data-go="jogoRegras" data-id="${esc(g.id)}">${esc(g.nome)}</button>`).join('') : ''}${D.tournaments
          .map((t, i) => {
            const stt = tourSt(t);
            const [, l] = window.TOUR.status(stt);
            return `<button class="org-jogo st" ${st(i)} data-go="orgJogo" data-id="${t.id}"><span class="org-jogo-arte ${t.theme}">${gameArt(t)}</span><span><b>${esc(t.name)}</b><small>${l} · ${8 - stt.free}/8 na chave</small></span>${ic('chev')}</button>`;
          })
          .join('')}</div>`,
      }
    : semAcesso();
/* Um campeonato: quem ganhou cada partida (toque no vencedor), abrir ou fechar a chave, inscrever ou tirar alguém e editar as regras. */
Screens.orgJogo = ({ id }) => {
  if (!orgDe()) return semAcesso();
  const t = D.tournaments.find((x) => x.id === id);
  const stt = tourSt(t);
  const R = window.TOUR.rounds(stt);
  const partida = (m, nome) =>
    `<li class="org-partida">${nome ? `<small>${nome}</small>` : ''}<div>${[m.a, m.b].map((p, w) => (p ? `<button class="${m.w === w ? 'on' : m.w !== null ? 'fora' : ''}" ${m.a && m.b ? `data-act="orgres" data-t="${t.id}" data-k="${m.k}" data-w="${w}"` : 'disabled'}>${esc(p[0])}${m.w === w ? ic('check') : ''}</button>` : `<button disabled>—</button>`)).join('<i>×</i>')}${m.w !== null ? `<button class="desf" data-act="orgres" data-t="${t.id}" data-k="${m.k}" data-w="" aria-label="Desfazer resultado">${ic('rotate')}</button>` : ''}</div></li>`;
  return {
    html: `${header(t.name)}<div class="pad stack org">
      <button class="org-switch st ${stt.open ? 'on' : ''}" ${st(0)} data-act="orgopen" data-t="${t.id}" aria-pressed="${stt.open}">${ic('trophy')}<span><b>Inscrições ${stt.open ? 'abertas' : 'fechadas'}</b><small>${stt.free} ${stt.free === 1 ? 'vaga livre' : 'vagas livres'}</small></span><i class="switch"></i></button>
      <section class="org-card st" ${st(1)}><h2>Resultados</h2><p class="org-dica">Toque em quem ganhou. A chave e o app atualizam na hora.</p>
        <ul class="org-partidas">${R.q.map((m, i) => partida(m, `Quartas · ${t.times[i]}`)).join('')}${R.s.map((m, i) => partida(m, `Semifinal ${i + 1}`)).join('')}${partida(R.f, 'Final')}</ul></section>
      <section class="org-card st" ${st(2)}><h2>Jogadores</h2><ul class="org-lista">${stt.players.map((p, i) => (p ? `<li><b>${esc(p[0])}</b><small>${esc(p[1])}${p[3] ? ` · ${esc(p[3])}` : ''}</small>${R.played ? '' : `<button class="org-x" data-act="orgrmjog" data-t="${t.id}" data-i="${i}" aria-label="Tirar ${esc(p[0])} da chave">${ic('x')}</button>`}</li>` : '')).join('')}</ul>
        ${stt.free ? `<form class="org-mini" data-form="orgjog" data-t="${t.id}"><h3>Inscrever alguém</h3><input name="nick" maxlength="14" placeholder="Apelido na chave" required><input name="nome" maxlength="40" placeholder="Nome" required><select name="pick">${t.picks.map((x) => `<option>${esc(x)}</option>`).join('')}</select><button class="btn soft" type="submit">${ic('plus')}Pôr na chave</button></form>` : ''}</section>
      <form class="org-card st" ${st(3)} data-form="orgregra" data-t="${t.id}"><h2>Regras</h2><textarea name="regras" rows="5">${esc(stt.rules || t.rules)}</textarea><button class="btn soft" type="submit">Salvar regras</button></form>
    </div>`,
  };
};
Screens.orgCred = () => {
  if (!orgDe()) return semAcesso();
  const man = Object.entries(orgRead().manuais || {});
  return {
    html: `${header('Credenciar')}<div class="pad stack org">
      <form class="org-card st" ${st(0)} data-form="orgcred"><p class="org-dica">Para quem não consegue entrar no app: o credenciamento fica registrado pela organização.</p>
        <label class="field"><span>Nome</span><input name="nome" maxlength="60" required placeholder="Nome e sobrenome"></label>
        <label class="field"><span>Matrícula ou documento</span><input name="mat" maxlength="20" required inputmode="numeric" placeholder="Ex.: 20231094010012"></label>
        <button class="btn primary" type="submit">${ic('check')}Credenciar agora</button>
      </form>
      ${man.length ? `<section class="org-card st" ${st(1)}><h2>Credenciados pela organização</h2><ul class="org-lista">${man.map(([m, x]) => `<li><b>${esc(x.nome)}</b><small>${esc(m)} · ${esc(x.hora)}</small></li>`).join('')}</ul></section>` : ''}
    </div>`,
  };
};
/* Com servidor, a equipe vem da API (/api/org/equipe): dar e tirar o acesso pela matrícula, na hora. */
let equipeApp = null;
const equipeCarregar = () =>
  API.get('/api/org/equipe')
    .then((v) => {
      equipeApp = v.membros;
      rerender();
    })
    .catch((x) => toast(x.message));
const equipeServidor = () => {
  if (!equipeApp) equipeCarregar();
  return {
    html: `${header('Equipe')}<div class="pad stack org">
      <form class="org-card" data-form="orgequipe"><h2>Dar acesso</h2>
        <label class="field"><span>Matrícula ou e-mail</span><input name="mat" maxlength="254" required autocomplete="off"></label>
        <button class="btn soft" type="submit">${ic('plus')}Adicionar</button>
      </form>
      <section class="org-card"><h2>Quem tem acesso</h2>${
        !equipeApp
          ? '<p>Carregando…</p>'
          : `<ul class="org-lista">${equipeApp
              .map(
                (m) =>
                  `<li><b>${esc(m.nome || 'Ainda não entrou no app')}</b><small>${esc(m.id)}${m.fixo ? ' · fixo no servidor' : ''}</small>${m.fixo ? '' : `<button class="btn ghost" type="button" data-act="equipe-tirar" data-id="${esc(m.id)}">Tirar</button>`}</li>`,
              )
              .join('')}</ul>`
      }</section></div>`,
  };
};
Screens.orgEquipe = () =>
  orgDe() && orgComServidor()
    ? equipeServidor()
    : orgDe()
      ? {
          html: `${header('Equipe')}<div class="pad stack org">
      <section class="org-card st" ${st(0)}><h2>Organizadores</h2><ul class="org-lista">${organizadores()
        .map((o) => `<li><b>${esc(o.papel)}</b><small>matrícula ${esc(o.matricula)}</small></li>`)
        .join('')}</ul></section>
      <form class="org-card st" ${st(1)} data-form="orgequipe"><h2>Acrescentar</h2>
        <label class="field"><span>Matrícula</span><input name="mat" maxlength="20" required inputmode="numeric"></label>
        <label class="field"><span>Papel</span><input name="papel" maxlength="40" required placeholder="Ex.: Campeonatos, Recepção"></label>
        <button class="btn soft" type="submit">${ic('plus')}Dar acesso ao painel</button>
      </form></div>`,
        }
      : semAcesso();
/* Leitura pelo monitor (marca.json, presenca.monitorLe): a atividade em que cada crachá lido registra a presença.
   null = leitor comum. */
let monitorLe = null;
async function monitorRegistrar(texto, id) {
  if (!API) {
    const p = pessoasLocais().find((x) => String(x.id) === String(id));
    toast(`Exemplo sem servidor: presença de ${p ? p.name : 'participante'} em ${monitorLe.title}`);
    return;
  }
  try {
    const r = await API.post('/api/org/presenca-lida', { qr: texto, atividade: monitorLe.id });
    buzz(r.nova ? [20, 30, 20] : 10);
    toast(r.nova ? `Presença de ${r.nome} registrada` : `${r.nome} já estava com presença`);
  } catch (x) {
    toast(x.message || 'Não deu para registrar. Tente de novo.');
  }
}
