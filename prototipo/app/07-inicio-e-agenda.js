/* app/07-inicio-e-agenda.js · início e agenda.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* linha da agenda na home: minicurso inscrito ganha o selo "Inscrito" (a inscrição é no SUAP) */
const nextRow = (n) =>
  `<li data-go="activity" data-id="${n.id}"><span class="date"><small>${dayOf(n.day).week}</small><b>${n.day}</b></span><span class="next-tx"><b>${n.short}</b><small>${n.time} · ${n.room}</small>${inscrito(n) ? `<em class="selo-inscrito">${ic('check')}Inscrito</em>` : ''}</span>
            <button class="remind ${S.reminders.has(n.id) ? 'on' : ''}" data-act="remind" data-id="${n.id}" aria-pressed="${S.reminders.has(n.id)}" aria-label="Lembrar 10 minutos antes">${ic('alarm')}</button></li>`;
/* Destaque da home, junto com a agenda: a atividade da pessoa (minicurso em que está inscrita ou atividade que salvou)
   que está acontecendo; senão, a próxima dela; sem nada dela, o que acontece agora (ou a seguir) aberto a todos. */
const acabou = (x) => x.day < D.now.day || (x.day === D.now.day && x.end <= D.now.time);
const emOrdem = (a, b) => a.day - b.day || a.time.localeCompare(b.time);
function destaqueHome() {
  const validas = D.sessions.filter((x) => !x.simple && !acabou(x)).sort(emOrdem);
  const minhas = validas.filter((x) => S.saved.has(x.id) || S.present[x.id]);
  const s =
    minhas.find((x) => S.present[x.id] && isNow(x)) ||
    minhas.find(isNow) ||
    minhas[0] ||
    validas.find((x) => isNow(x) && !comInscricao(x)) ||
    validas.find((x) => !comInscricao(x)) ||
    validas[0];
  if (!s) return { s: null, titulo: '', minhas };
  const minha = minhas.includes(s);
  const titulo = isNow(s)
    ? minha
      ? 'Agora'
      : `Agora no ${EVT}`
    : minha
      ? 'Sua próxima atividade'
      : `A seguir no ${EVT}`;
  return { s, titulo, minhas: minhas.filter((x) => x !== s) };
}
/* Ao lado do título do Início: antes do evento, quanto falta; durante, o dia e a hora; depois, encerrado. */
function quandoAgora() {
  if (D.now.fixo === '00:00' && D.days[0]?.date) {
    const hoje = new Date(new Date().toDateString());
    const n = Math.round((new Date(`${D.days[0].date}T00:00`) - hoje) / 864e5);
    return n <= 1 ? 'Começa amanhã' : `Começa em ${n} dias`;
  }
  if (D.now.fixo && !D.now.demo) return 'Evento encerrado';
  return `${dayOf(D.now.day).week}, ${diaMes(D.now.day)} · <span id="nowclock">${skyClock()}</span>`;
}
function destaqueCard(s) {
  const here = S.present[s.id];
  const agora = isNow(s);
  const selo = here
    ? `<span class="tag ok">${ic('check')}Presente</span>`
    : inscrito(s)
      ? `<span class="tag ok">${ic('check')}Inscrito</span>`
      : S.saved.has(s.id)
        ? `<span class="tag salva">${ic('bookmark')}Na sua agenda</span>`
        : comInscricao(s) && !inscApp(s)
          ? `<span class="tag">Inscrição no SUAP</span>`
          : inscApp(s)
            ? `<span class="tag">Inscrição pelo app</span>`
            : `<span class="tag aberta">Aberto a todos</span>`;
  const comoChegar = semMapa(s)
    ? ''
    : `<button class="btn primary" data-act="openmap" data-floor="${s.floor}" data-zone="${s.zone}">Como chegar</button>`;
  const segundo = agora
    ? `<button class="btn soft" data-act="scan">${ic('qr')}Presença</button>`
    : comInscricao(s) && !inscApp(s) && !inscrito(s) && linkInscricao(s)
      ? `<a class="btn soft" href="${esc(linkInscricao(s))}" target="_blank" rel="noopener">${ic('open')}Inscrever-se</a>`
      : inscAberta(s) && !inscMinha(s)
        ? `<button class="btn soft" ${inscDireta() ? 'data-act="insc-ja"' : 'data-go="inscricao"'} data-id="${s.id}">${ic('id')}Inscrever-se</button>`
        : !comInscricao(s) && !S.saved.has(s.id)
          ? `<button class="btn soft" data-act="save" data-id="${s.id}">${ic('bookmark')}Salvar</button>`
          : `<button class="btn soft remind-btn ${S.reminders.has(s.id) ? 'on' : ''}" data-act="remind" data-id="${s.id}" aria-pressed="${S.reminders.has(s.id)}">${ic('alarm')}${S.reminders.has(s.id) ? 'Lembrete ligado' : 'Lembrar'}</button>`;
  return `<article class="now st" ${st(3)} data-go="activity" data-id="${s.id}">
            <div class="now-top"><span class="kind">${s.type}</span>${selo}</div>
            <h3>${s.title}</h3>
            ${s.speakerShort ? `<div class="now-sp">${spAv(s)}<span>${s.speakerShort}</span></div>` : ''}
            <p class="m">${ic('clock')}${agora ? '' : `${dayOf(s.day).week}, ${diaMes(s.day)} · `}${s.time} às ${s.end}</p>
            <p class="m">${ic('pin')}${whereOf(s)}</p>
            <div class="now-actions">${here ? `<button class="btn primary" data-go="activity" data-id="${s.id}">Abrir aula</button>` : comoChegar + segundo}</div>
          </article>`;
}
function inscricaoEvento(pagina) {
  if (pagina?.inscricao?.modo !== 'app') return '';
  const minha = pagina.minhaInscricao ?? pagina.minha;
  const texto = {
    confirmada: 'Inscrição confirmada',
    espera: 'Inscrição na lista de espera',
    cancelada: 'Inscrição cancelada',
  }[minha?.situacao ?? minha];
  return `<a class="org-cta" href="inscricao">${ic('id')}<span><b>${texto || 'Inscreva-se no evento'}</b><small>${texto ? 'Ver inscrição' : 'Abrir formulário'}</small></span>${ic('chev')}</a>`;
}

Screens.home = () => {
  const d = destaqueHome();
  const speakers = speakersList();
  /* atalhos numa fileira só; Mapa e Avisos já estão na barra de baixo e no sino */
  const actions = [
    ['cal', 'Programação', 'data-act="programacao"'],
    ['mic', 'Palestrantes', 'data-go="speakers"'],
    ['file', 'Materiais', 'data-go="materials"'],
    ['award', 'Certificados', 'data-go="certificates"'],
    ['contact', 'Contatos', 'data-go="network"'],
    MOD.campeonatos && ['trophy', 'Campeonatos', 'data-go="games"'],
  ].filter(Boolean);
  return {
    sky: UI.sky,
    mount: mountHome,
    html: `<section class="${UI.sky ? 'hm-sky' : 'hm-plain'}">${UI.sky ? skyArt() : ''}
          <header class="apphead"><span class="wm ${UI.sky ? 'on-sky' : ''}">${mark('mark xs')}${wordmark()}</span>
          <span class="hd-acts"><button class="iconbtn ${UI.sky ? 'on-sky' : ''}" data-act="tema" aria-label="${isDark() ? 'Usar o tema claro' : 'Usar o tema escuro'}">${ic(isDark() ? 'sun' : 'moon')}</button>
          <button class="iconbtn ${UI.sky ? 'on-sky' : ''}" data-go="notices" aria-label="Avisos, ${D.notices.filter((n) => n.fresh).length} novos">${ic('bell')}${D.notices.some((n) => n.fresh) ? `<u class="badge-num">${D.notices.filter((n) => n.fresh).length}</u>` : ''}</button>${profileShortcut()}</span></header>
        </section>
        <div class="pad stack home">
          ${badge()}
          ${S.inscricaoEvento || formularioEventoSuap()}
          ${inscBanner()}
          ${S.professor ? `<a class="org-cta hm-prof st" ${st(1)} href="professor.html">${ic('list')}<span><small>Seus alunos no ${EVT}</small><b>Painel do professor</b></span>${ic('chev')}</a>` : ''}
          ${UI.home.live ? `<button class="hm-live st" ${st(1)} aria-live="polite"><span class="hm-live-tag"><i></i>${D.now.fixo === '00:00' ? 'Em breve' : D.now.fixo && !D.now.demo ? 'Encerrado' : 'Ao vivo'}</span><span class="hm-live-row"><span class="hm-live-msg"></span></span>${ic('chev')}</button>` : ''}

          ${
            d.s
              ? `<div class="sec st" ${st(2)}><h2>${d.titulo}</h2>${d.minhas.length || S.saved.size ? '<button data-act="mine">Minha agenda</button>' : `<span>${quandoAgora()}</span>`}</div>
          ${destaqueCard(d.s)}
          ${
            UI.home.agenda
              ? d.minhas.length
                ? `<p class="next-cap rv">Depois, na sua agenda</p><ul class="next rv">${d.minhas.map(nextRow).join('')}</ul>`
                : S.saved.size
                  ? ''
                  : `<button class="next-vazio rv" data-act="programacao">${ic('bookmark')}<span><b>Monte sua agenda</b><small>Na programação, salve palestras e mesas. Minicursos entram quando você se inscreve no SUAP.</small></span>${ic('chev')}</button>`
              : ''
          }`
              : ''
          }
          ${UI.home.atalhos ? `<nav class="quick rv" aria-label="Atalhos">${actions.map(([i, t, a], n) => `<button ${a} style="--n:${n}"><span>${ic(i)}</span><em>${t}</em></button>`).join('')}</nav>` : ''}

          ${!standalone() && !prefs.get('etal-instalar-oculto') ? `<div class="instalar rv"><button class="inst-main" data-act="install">${ic('download')}<span><b>Instale o ${esc(M.app.nome)}</b><small>${MOD.mapa ? 'Lembretes no celular e mapa sem internet' : 'Lembretes no celular e programação sem internet'}</small></span></button><button class="inst-x" data-act="instalar-fechar" aria-label="Agora não">${ic('x')}</button></div>` : ''}
          ${UI.home.colmeia ? combCard() : ''}

          ${
            UI.home.palestrantes
              ? `<div class="sec rv"><h2>Palestrantes</h2><button data-go="speakers">Ver todos</button></div>
          <div class="people rv">${speakers.map((o) => `<button data-go="speaker" data-id="${o.id}">${spAv(o, true)}<b>${o.speakerShort.split(' ')[0]}</b><small>${o.type}</small></button>`).join('')}</div>`
              : ''
          }

          <footer class="made rv">
            ${
              GRUPO
                ? `<div><small>Desenvolvido por</small><button data-go="nadic" aria-label="Sobre o ${GRUPO.sigla}"><img src="${GRUPO.logo}" alt="${GRUPO.sigla}" width="64" height="28"></button></div>
            <i></i>`
                : ''
            }
            ${
              INST.site
                ? `<div><small>Em parceria com</small><span><a href="${INST.site}" target="_blank" rel="noopener" aria-label="${INST.nome}, abre em nova aba" class="made-ifrn">${INST.sigla}</a><button data-go="etal" aria-label="O que é o ${EVT}">${mark('mark xs')}<b>${M.app.palavra}</b></button></span></div>`
                : ''
            }
          </footer>
        </div>`,
  };
};

function savedEmpty(day) {
  const d = dayOf(day);
  const week = d.long.split(',')[0].toLowerCase();
  const others = D.days
    .filter((x) => x.day !== day)
    .map((x) => [x, D.sessions.filter((q) => q.day === x.day && S.saved.has(q.id)).length])
    .filter(([, n]) => n);
  const ideas = D.sessions.filter((q) => q.day === day && !q.simple && !comInscricao(q)).slice(0, 3);
  return `<div class="empty-saved">
      ${illo('mark')}
      <h3 class="st" ${st(1)}>Nada salvo na ${week}</h3>
      <p class="st" ${st(2)}>Toque no marcador de uma palestra ou mesa e ela entra na sua agenda. Atividades em que você se inscreveu no SUAP aparecem aqui sozinhas.</p>
      ${others.length ? `<div class="es-days st" ${st(3)}>${others.map(([x, n]) => `<button data-act="day" data-day="${x.day}">${x.week} ${x.day}<b>${n} ${n === 1 ? 'salva' : 'salvas'}</b></button>`).join('')}</div>` : ''}
      ${ideas.length ? `<section class="es-ideas st" ${st(4)}><h4>Sugestões para esse dia</h4><ul>${ideas.map((q) => `<li ${goOf(q)}><time>${q.time}</time><span><b>${q.short}</b><small>${q.type} · ${q.room}</small></span><button class="bm" data-act="save" data-id="${q.id}" aria-label="Salvar ${q.short}">${ic('bookmark')}</button></li>`).join('')}</ul></section>` : ''}
      <button class="btn soft st" ${st(5)} data-act="filter" data-f="all">Ver toda a programação</button>
    </div>`;
}
Screens.agenda = () => {
  const day = S.agendaDay,
    f = S.agendaFilter;
  let list = D.sessions.filter((s) => s.day === day);
  if (['pal', 'mesa', 'mini', 'camp'].includes(f)) list = list.filter((s) => tipoDe(s).g === f);
  if (f === 'saved') list = list.filter((s) => S.saved.has(s.id) || s.speakerId === String(D.person.id));
  /* vindo do mapa: só as atividades de um lugar (prédio, auditório, pátio) */
  const lugar = S.agendaLugar;
  if (lugar) list = list.filter((s) => lugar.ids.includes(s.id));
  const slots = [...new Set(list.map((s) => s.time))];
  const idx = D.days.findIndex((d) => d.day === day);
  const filters = [
    ['all', 'Tudo'],
    ['saved', 'Minha agenda'],
    ['pal', 'Palestras'],
    ['mesa', 'Mesas'],
    ['mini', 'Minicursos'],
    ['camp', 'Campeonatos'],
  ].filter(([k]) => !TIPOS_G.has(k) || D.sessions.some((x) => tipoDe(x).g === k));
  /* Cada tipo tem a sua cor (a mesma do filtro) e a fileira é curta: tipo e até que horas, título, quem e onde, vagas. */
  const tp = (k) => (TIPOS_G.has(k) ? k : 'out');
  /* Card no padrão dos apps de evento (Whova, Sched, Google I/O): título forte, uma linha só com quem e onde, o
       marcador à direita. O tipo aparece no hexágono colorido (as cores são as dos hexágonos do logo do ETAL), não em
       texto; a legenda das cores são os filtros logo acima. Vagas só aparecem quando acabando ou esgotadas. */
  const bm = (s) =>
    inscDireta() && inscPede(s)
      ? inscNaAgenda(s)
      : comInscricao(s) || inscrito(s)
        ? ''
        : `<button class="bm ${S.saved.has(s.id) ? 'on' : ''}" data-act="save" data-id="${s.id}" aria-label="${S.saved.has(s.id) ? 'Remover dos salvos' : 'Salvar'}">${ic('bookmark')}</button>`;
  const hexa = (s) =>
    `<span class="ses-hex" role="img" aria-label="${s.type}"><svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="M0-18.5 16-9.25v18.5L0 18.5-16 9.25v-18.5Z"/></svg>${ic(iconeDe(s))}</span>`;
  const selo = (s) => {
    /* minicurso: inscrito no SUAP, ou as vagas preenchidas (discreto) */
    if (inscrito(s)) return `<span class="ses-selo inscrito">${ic('check')}Inscrito</span>`;
    if (comInscricao(s) || (inscDireta() && inscPede(s))) return vagasLinha(s);
    if (s.emBreve) return '<span class="ses-selo breve">Detalhes em breve</span>';
    /* "agora" já aparece na linha do tempo */ if (!s.seats) return '';
    const n = s.seats - s.taken;
    return n <= 0
      ? '<span class="ses-selo cheio">Esgotado</span>'
      : n <= 5
        ? `<span class="ses-selo pouca">${n === 1 ? 'Última vaga' : `Últimas ${n}`}</span>`
        : '';
  };
  const rosto = (s) => {
    if (!s.initials && !s.speakerShort) return '';
    const ps = pessoasDe(s);
    return ps.length > 1
      ? `<span class="ses-rostos">${ps
          .slice(0, 4)
          .map((p) => spAv(p))
          .join('')}${ps.length > 4 ? `<span class="ava">+${ps.length - 4}</span>` : ''}</span>`
      : spAv(s);
  };
  /* minicurso em sala comum (sem computadores): quem vai leva o próprio notebook */
  const leveNotebook = `<span class="ses-selo notebook">${ic('laptop')}Leve notebook</span>`;
  const card = (s, quem) =>
    `<li class="ses tp-${tipoDe(s).k} ${S.saved.has(s.id) || s.speakerId === String(D.person.id) ? 'mine' : ''}" ${goOf(s)}>${hexa(s)}<div class="ses-tx"><h4>${s.title}</h4><p class="ses-meta">${rosto(s)}${quem ? `<span class="ses-quem">${quem}</span>` : ''}<span class="ses-onde">${s.room}</span></p>${s.notebook ? `<span class="ses-selos">${selo(s)}${leveNotebook}</span>` : selo(s)}</div>${bm(s)}</li>`;
  /* selo curto do campeonato: só o que importa para decidir (vagas, ao vivo, fim) */
  const chipCurto = (stt) => {
    const [k, l] = window.TOUR.status(stt);
    const curto = (l.match(/\d+ vagas?/) || [l.split(' · ')[0]])[0];
    return `<span class="t-chip ${k}">${k === 'live' ? '<i></i>' : ''}${curto}</span>`;
  };
  const CARDS = {
    pal: (s) => card(s, s.speakerShort),
    mesa: (s) => card(s, ''), // os rostos já dizem quem conversa
    mini: (s) => card(s, s.speakerShort),
    /* campeonato: a arte do jogo (o banner do FIFA, a do Mortal Kombat) é o card */
    camp: (s) => {
      const t = D.tournaments.find((x) => x.id === s.tournament);
      if (!t) return CARDS.out(s);
      const stt = tourSt(t);
      const me = tourMine(stt) >= 0;
      return `<li class="ses-camp ${t.theme}" ${goOf(s)}>${gameArt(t)}<span class="ses-camp-tx">${titleOf(t)}<small>${s.room} · ${t.format}</small></span><span class="ses-camp-chip">${me ? `<span class="t-chip me">${ic('check')}Na chave</span>` : chipCurto(stt)}</span></li>`;
    },
    out: (s) => card(s, s.speakerShort || s.type),
  };
  const row = (s) => (CARDS[tipoDe(s).g] || CARDS.out)(s);
  const agora = list.filter(isNow).length;
  const meus = D.sessions.filter((x) => x.day === day && S.saved.has(x.id)).length;
  const dia = dayOf(day);
  return {
    html: `<header class="apphead"><h1 class="title">${f === 'saved' ? 'Minha agenda' : 'Programação'}</h1><button class="iconbtn" data-act="finder" aria-label="Buscar">${ic('search')}</button></header>
      <div class="pad stack agenda">
        <div class="days st" style="--i:0;--k:${idx};--n:${D.days.length}"><i class="days-ind"></i>${D.days.map((d) => `<button class="${d.day === day ? 'on' : ''}" data-act="day" data-day="${d.day}">${d.week}<b>${d.day}</b></button>`).join('')}</div>
        <p class="ag-resumo st" ${st(1)}><b>${dia.long ? dia.long.split(',')[0] : dia.week}</b><span>${list.length} ${list.length === 1 ? 'atividade' : 'atividades'}${agora ? ` · <em>${agora} agora</em>` : ''}${meus ? ` · ${meus} ${meus === 1 ? 'sua' : 'suas'}` : ''}</span></p>
        ${inscAte() ? `<p class="ag-prazo st" ${st(1)}>${ic('clock')}<span>Inscrições até <b>${inscAte()}</b></span></p>` : ''}
        ${lugar ? `<p class="ag-lugar st" ${st(1)}>${ic('map')}<span>Só no <b>${lugar.nome}</b></span><button data-act="agendaLugar" aria-label="Mostrar todos os lugares">${ic('x')}</button></p>` : ''}
        <div class="chips ag-chips st" ${st(1)}>${filters.map(([k, t]) => `<button class="${k === f ? 'on' : ''} f-${tp(k)}" data-act="filter" data-f="${k}">${TIPOS_G.has(k) ? '<i></i>' : ''}${k === 'saved' ? ic('bookmark') : ''}${t}</button>`).join('')}</div>
        <div class="agenda-list ag-trilho" data-swap>
        ${
          slots.length
            ? slots
                .map((t, si) => {
                  const noSlot = list.filter((s) => s.time === t);
                  const vivo = noSlot.some(isNow);
                  return `<div class="slot st ${vivo ? 'now' : ''}" ${st(2 + si)}><time>${t}${vivo ? '<em>agora</em>' : ''}</time><div>${noSlot.filter((s) => S.saved.has(s.id)).length > 1 ? `<p class="clash">${ic('info')}Você salvou mais de uma atividade neste horário.</p>` : ''}<ul class="ag">${noSlot.map(row).join('')}</ul></div></div>`;
                })
                .join('')
            : f === 'saved'
              ? savedEmpty(day)
              : `<div class="empty st" ${st(2)}>${illo('mark')}<h3>Nada neste dia</h3><p>Escolha outro filtro para ver mais atividades.</p><button class="btn soft" data-act="filter" data-f="all">Ver tudo</button></div>`
        }
        </div>

      </div>`,
  };
};

/* Materiais: arquivos enviados (PDF, imagem, ZIP, slides) e links (GitHub, YouTube, Drive, sites). Tocar abre o
     visualizador dentro do app; o GitHub vira um cartão com os dados públicos do repositório. */
const GH = /github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#]|$)/i;
const YT = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([\w-]{6,})/i;

function formularioEventoSuap() {
  const cadastro = S.cadastroSuap;
  if (!S.auth || !cadastro || cadastro.pessoa !== D.person.serverId) return '';
  if (cadastro.enviado)
    return '<section class="card"><b>Inscrição no SUAP</b><p>Dados enviados à organização. Aguarde a importação no SUAP.</p></section>';
  return `<button type="button" class="org-cta" data-abrir-suap aria-haspopup="dialog"><span><b>Sua inscrição no SUAP está pendente</b><small>Preencher cadastro do evento</small></span>${ic('chev')}</button><dialog class="suap-modal" aria-labelledby="suap-titulo">
    <header><img src="assets/suap-logo.svg" alt="SUAP"><button type="button" data-fechar-suap aria-label="Fechar">×</button></header>
    <h2 id="suap-titulo">Complete sua inscrição</h2>
    <form data-form="cadastro-evento-suap"><p>Falta só o seu CPF. A equipe do ${EVT} envia seus dados ao SUAP.</p>
    <dl class="suap-conta"><dt>Nome</dt><dd>${esc(cadastro.nome)}</dd>${cadastro.email ? `<dt>E-mail</dt><dd>${esc(cadastro.email)}</dd>` : ''}</dl>
    <label>CPF<input placeholder="000.000.000-00" name="cpf" required inputmode="numeric" maxlength="14" autocomplete="off"></label>
    ${cadastro.email ? '' : '<label>E-mail<input name="email" type="email" required maxlength="254" autocomplete="email"></label>'}
    <button class="btn primary" type="submit">Enviar para a organização</button><p role="status"></p></form></dialog>`;
}

document.addEventListener('click', (event) => {
  const abrir = event.target.closest('[data-abrir-suap]');
  if (abrir) abrir.nextElementSibling.showModal();
  const fechar = event.target.closest('[data-fechar-suap]');
  if (fechar) fechar.closest('dialog').close();
});
