/* Painel do professor do ETAL Connect (professor.html).
   Os alunos dos diários do professor no SUAP (lidos no login) e o que cada um fez no evento: presenças com os horários
   das leituras do QR, alertas, inscrição no SUAP e favos da colmeia. Tudo vem de /api/professor/painel
   (backend/app/professor.py); a página só organiza e filtra. */
(() => {
  'use strict';
  const API = window.ETAL_API;
  const D = window.DATA || {};
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const raiz = $('#raiz');

  const IC = {
    check: '<path d="M20 6 9 17l-5-5"/>',
    alert: '<path d="M12 3 2 20h20Z"/><path d="M12 10v4M12 17v.01"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
    chev: '<path d="m9 6 6 6-6 6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    out: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  };
  const ic = (n, cls = 'i') =>
    `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;

  /* veredito do aluno e de cada presença */
  const VEREDITOS = {
    confirmar: { rotulo: 'Pode confirmar', classe: 'ok', icone: 'check' },
    revisar: { rotulo: 'Revisar', classe: 'atencao', icone: 'alert' },
    'sem-inscricao': { rotulo: 'Sem inscrição no SUAP', classe: 'erro', icone: 'x' },
    faltou: { rotulo: 'Inscrição sem presença', classe: 'neutro', icone: 'info' },
    'sem-presenca': { rotulo: 'Sem presença', classe: 'apagado', icone: 'info' },
  };
  const FILTROS = [
    ['todos', 'Todos'],
    ['confirmar', 'Pode confirmar'],
    ['revisar', 'Revisar'],
    ['sem-inscricao', 'Sem inscrição'],
    ['faltou', 'Faltaram'],
    ['sem-app', 'Não usaram o app'],
  ];
  const pill = (v) => {
    const x = VEREDITOS[v] || VEREDITOS['sem-presenca'];
    return `<span class="pf-pill ${x.classe}">${ic(x.icone)}${x.rotulo}</span>`;
  };

  const estado = { turma: null, filtro: 'todos', busca: '', aberto: null };
  let dados = null;
  let porMatricula = {};

  /* ---------- formatação ---------- */
  const SEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const dia = (iso) => {
    const d = new Date(`${iso}T12:00:00`);
    return `${SEM[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  };
  const dur = (m) => {
    m = Math.abs(m);
    return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`;
  };
  const doInicio = (m) =>
    m === 0 ? 'na hora do início' : m > 0 ? `${dur(m)} após o início` : `${dur(m)} antes do início`;
  const horas = (h) => `${String(Math.round(h * 10) / 10).replace('.', ',')} h`;
  const iniciais = (nome) => {
    const p = String(nome).trim().split(/\s+/);
    return ((p[0]?.[0] || '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
  };
  const titulo = (s) =>
    String(s)
      .toLowerCase()
      .replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase())
      .replace(/\s(De|Da|Do|Das|Dos|E)\s/g, (m) => m.toLowerCase());
  const nomeBonito = (n) => (n === n.toUpperCase() || n === n.toLowerCase() ? titulo(n) : n);
  const atv = (id) => dados.atividades[id] || { curto: id, titulo: id, tipo: '' };

  /* ---------- favos (os mesmos da colmeia do app, data.js) ---------- */
  const HEX = 'M0-15.3 13.25-7.65V7.65L0 15.3-13.25 7.65V-7.65Z';
  const favosDe = (a) => {
    const got = new Set(a.favos);
    return (D.combs || [])
      .map((c) => (c.troca && !got.has(c.id) ? c.troca : c))
      .map((c) => ({ ...c, on: got.has(c.id) }));
  };
  const hex = (on) =>
    `<svg class="pf-hex ${on ? 'on' : ''}" viewBox="-15 -16 30 32" aria-hidden="true"><path d="${HEX}"/></svg>`;
  const colmeia = (a) => {
    const f = favosDe(a);
    const n = f.filter((c) => c.on).length;
    return `<span class="pf-favos" title="${n} de ${f.length} favos: ${esc(
      f
        .filter((c) => c.on)
        .map((c) => c.title)
        .join(', ') || 'nenhum',
    )}">${f.map((c) => hex(c.on)).join('')}<b>${n}</b></span>`;
  };

  /* ---------- turmas e alunos ---------- */
  const turmaAtual = () => dados.turmas.find((t) => t.id === estado.turma);
  const alunosDaTurma = () => {
    const t = turmaAtual();
    return (t ? t.alunos : Object.keys(porMatricula)).map((m) => porMatricula[m]).filter(Boolean);
  };
  const passa = (a, f) => (f === 'todos' ? true : f === 'sem-app' ? !a.usouApp : a.veredito === f);
  const casa = (a) => {
    const q = estado.busca.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    if (!q) return true;
    return `${a.nome} ${a.matricula}`.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().includes(q);
  };

  function navTurmas() {
    const meus = dados.turmas.filter((t) => !t.id.startsWith('curso:'));
    const cursos = dados.turmas.filter((t) => t.id.startsWith('curso:'));
    const revisar = (t) =>
      t.alunos.filter((m) => ['revisar', 'sem-inscricao'].includes(porMatricula[m]?.veredito)).length;
    const item = (t) =>
      `<li><button class="pf-turma ${estado.turma === t.id ? 'on' : ''}" data-turma="${esc(t.id)}"><span class="pf-sigla">${esc(t.sigla || '?')}</span><span class="pf-turma-tx"><b>${esc(t.nome)}</b><small>${t.alunos.length} ${t.alunos.length === 1 ? 'aluno' : 'alunos'}${t.horarios?.length ? ` · ${esc(t.horarios[0])}` : ''}</small></span>${revisar(t) ? `<em title="Para revisar">${revisar(t)}</em>` : ''}</button></li>`;
    return `<nav class="pf-turmas" aria-label="Turmas">
      ${meus.length ? `<h2>Suas turmas no SUAP</h2><ul>${meus.map(item).join('')}</ul>` : ''}
      ${!meus.length && !cursos.length ? '<p class="pf-vazio">Nenhum diário encontrado no SUAP.</p>' : ''}
      ${cursos.length ? `<h2>Participantes por curso</h2><ul>${cursos.map(item).join('')}</ul>` : ''}
    </nav>`;
  }

  function linhaAluno(a) {
    const aberto = estado.aberto === a.matricula;
    const chips = [
      ...a.presencas.map((p) => {
        const x = atv(p.atividade);
        return `<span class="pf-chip ${VEREDITOS[p.veredito].classe}" title="${esc(`${x.titulo} · entrada ${p.entrada}`)}">${esc(x.curto)}<small>${p.entrada}</small></span>`;
      }),
      ...a.faltas.map(
        (id) =>
          `<span class="pf-chip falta" title="${esc(`${atv(id).titulo} · inscrição sem presença`)}">${esc(atv(id).curto)}<small>faltou</small></span>`,
      ),
    ];
    return `<li class="pf-aluno ${aberto ? 'aberto' : ''}">
      <button class="pf-linha" data-aluno="${esc(a.matricula)}" aria-expanded="${aberto}">
        ${a.foto ? `<img class="pf-foto" src="${esc(a.foto)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="pf-foto pf-ini">${esc(iniciais(a.nome))}</span>`}
        <span class="pf-quem-aluno"><b>${esc(nomeBonito(a.nome))}</b><small>${esc(a.matricula)}${a.curso ? ` · ${esc(a.curso)}` : ''}${a.usouApp ? '' : ' · não usou o app'}</small></span>
        <span class="pf-chips">${chips.join('') || '<span class="pf-sem">Nenhuma atividade</span>'}</span>
        ${a.usouApp ? colmeia(a) : '<span class="pf-favos vazio"></span>'}
        ${a.usouApp || a.faltas.length ? pill(a.veredito) : '<span class="pf-pill apagado">Não usou o app</span>'}
        ${ic('chev', 'i pf-seta')}
      </button>
      ${aberto ? detalhe(a) : ''}
    </li>`;
  }

  function detalhe(a) {
    const presencas = a.presencas.map((p) => {
      const x = atv(p.atividade);
      const inscr = x.comInscricao
        ? p.inscrito
          ? `<span class="pf-insc ok">${ic('check')}Inscrito no SUAP</span>`
          : `<span class="pf-insc erro">${ic('x')}Sem inscrição no SUAP</span>`
        : p.inscrito
          ? `<span class="pf-insc ok">${ic('check')}Inscrito no SUAP</span>`
          : '<span class="pf-insc">Sem inscrição prévia</span>';
      return `<tr>
        <th scope="row"><b>${esc(x.titulo)}</b><small>${esc(x.tipo)} · ${dia(x.data)} · ${x.inicio} às ${x.fim}${x.sala ? ` · ${esc(x.sala)}` : ''}</small></th>
        <td><b class="num">${p.entrada}</b><small>${doInicio(p.minutosDoInicio)}</small></td>
        <td>${p.saida ? `<b class="num">${p.saida}</b><small>${dur(p.duracao)} depois da entrada</small>` : '<span class="pf-sem">Sem leitura de saída</span>'}</td>
        <td>${inscr}</td>
        <td>${pill(p.veredito)}${p.alertas.length ? `<ul class="pf-alertas">${p.alertas.map((al) => `<li class="${al.forte ? 'forte' : ''}">${ic(al.forte ? 'alert' : 'info')}${esc(al.texto)}</li>`).join('')}</ul>` : ''}</td>
      </tr>`;
    });
    const faltas = a.faltas.map((id) => {
      const x = atv(id);
      return `<tr class="pf-falta"><th scope="row"><b>${esc(x.titulo)}</b><small>${esc(x.tipo)} · ${dia(x.data)} · ${x.inicio} às ${x.fim}</small></th><td colspan="2"><span class="pf-sem">Nenhuma leitura do QR</span></td><td><span class="pf-insc ok">${ic('check')}Inscrito no SUAP</span></td><td>${pill('faltou')}</td></tr>`;
    });
    const f = favosDe(a);
    const perfil = a.perfil || {};
    return `<div class="pf-detalhe">
      ${
        presencas.length || faltas.length
          ? `<div class="pf-tabela-rolagem"><table class="pf-tabela"><thead><tr><th>Atividade</th><th>Entrada</th><th>Saída</th><th>Inscrição</th><th>Veredito</th></tr></thead><tbody>${presencas.join('')}${faltas.join('')}</tbody></table></div>`
          : `<p class="pf-sem">${a.usouApp ? 'Entrou no app, mas não registrou presença em nenhuma atividade.' : 'Não entrou no ETAL Connect com esta matrícula.'}</p>`
      }
      <div class="pf-detalhe-pe">
        ${
          a.usouApp
            ? `<section><h3>Colmeia</h3><ul class="pf-lista-favos">${f.map((c) => `<li class="${c.on ? 'on' : ''}">${hex(c.on)}${esc(c.title)}</li>`).join('')}</ul></section>
        <section><h3>No evento</h3><dl class="pf-resumo"><div><dt>Credenciamento</dt><dd>${a.credenciadoEm ? `${dia(a.credenciadoEm.slice(0, 10))}, ${a.credenciadoEm.slice(11, 16)}` : 'Não leu o QR da recepção'}</dd></div><div><dt>Atividades</dt><dd>${a.presencas.length}</dd></div><div><dt>Tempo nas atividades</dt><dd>${horas(a.horas)}</dd></div></dl></section>`
            : ''
        }
        ${
          perfil.bio || perfil.areas?.length || perfil.langs?.length
            ? `<section><h3>Perfil</h3>${perfil.bio ? `<p>${esc(perfil.bio)}</p>` : ''}${[...(perfil.areas || []), ...(perfil.langs || [])].length ? `<p class="pf-tags">${[...(perfil.areas || []), ...(perfil.langs || [])].map((t) => `<span>${esc(t)}</span>`).join('')}</p>` : ''}</section>`
            : ''
        }
      </div>
    </div>`;
  }

  function conteudo() {
    const t = turmaAtual();
    const todos = alunosDaTurma();
    const conta = Object.fromEntries(FILTROS.map(([f]) => [f, todos.filter((a) => passa(a, f)).length]));
    const lista = todos.filter((a) => passa(a, estado.filtro) && casa(a));
    return `<section class="pf-conteudo" aria-live="polite">
      <header class="pf-cab">
        <div><h1>${esc(t ? t.nome : 'Todos os alunos')}</h1>
        <p>${t ? esc([t.codigo, t.nivel, t.curso && `Curso ${t.curso}`, ...(t.horarios || [])].filter(Boolean).join(' · ')) : ''}</p></div>
        <label class="pf-busca">${ic('search')}<span class="sr">Buscar aluno</span><input id="busca" type="search" placeholder="Buscar por nome ou matrícula" value="${esc(estado.busca)}" autocomplete="off"></label>
      </header>
      <div class="pf-filtros" role="group" aria-label="Filtrar alunos">${FILTROS.map(([f, rot]) => `<button class="${estado.filtro === f ? 'on' : ''} f-${f}" data-filtro="${f}" aria-pressed="${estado.filtro === f}"><b class="num">${conta[f]}</b>${rot}</button>`).join('')}</div>
      ${lista.length ? `<ul class="pf-alunos">${lista.map(linhaAluno).join('')}</ul>` : `<p class="pf-vazio">${todos.length ? 'Nenhum aluno com este filtro.' : 'Esta turma não tem alunos no SUAP.'}</p>`}
      ${dados.listasSuap ? '' : '<p class="pf-nota">As listas de inscritos do SUAP ainda não foram carregadas no servidor: por enquanto, a inscrição só aparece para quem tem o minicurso na agenda do app.</p>'}
    </section>`;
  }

  function render() {
    const foco = document.activeElement?.id;
    raiz.innerHTML = `<div class="pf-grade">${navTurmas()}${conteudo()}</div>`;
    if (foco === 'busca') {
      const b = $('#busca');
      b.focus();
      b.setSelectionRange(b.value.length, b.value.length);
    }
  }

  /* ---------- entrada ---------- */
  function telaEntrar(msg = '') {
    $('#quem').innerHTML = '';
    raiz.innerHTML = `<section class="pf-entrar">
      <h1>Painel do professor</h1>
      <p>Entre com a sua conta de servidor do SUAP. O painel mostra os alunos dos seus diários e o que cada um fez no ETAL: presenças, horários das leituras do QR e inscrição no SUAP.</p>
      <form id="entrar" class="pf-form">
        <label>Matrícula<input name="matricula" autocomplete="username" required inputmode="numeric"></label>
        <label>Senha do SUAP<input name="senha" type="password" autocomplete="current-password" required></label>
        <p class="pf-erro" role="alert">${esc(msg)}</p>
        <button class="pf-btn primario" type="submit">Entrar com o SUAP</button>
      </form>
      <a class="pf-btn" href="${esc(API.url('/api/auth/suap?volta=professor'))}">Entrar pela página do SUAP</a>
      <small>A senha vai direto ao SUAP; o ETAL não a guarda. As turmas são lidas do SUAP a cada entrada.</small>
    </section>`;
  }

  function telaSemAcesso(msg) {
    raiz.innerHTML = `<section class="pf-entrar"><h1>Painel do professor</h1><p>${esc(msg)}</p><p>Se você é professor e acabou de entrar pelo app, saia e entre de novo para o painel ler os seus diários no SUAP.</p><button class="pf-btn" data-act="sair">${ic('out')}Sair</button></section>`;
  }

  async function carregar() {
    if (!API) {
      raiz.innerHTML =
        '<section class="pf-entrar"><h1>Painel do professor</h1><p>O painel precisa do servidor do ETAL Connect.</p></section>';
      return;
    }
    try {
      dados = await API.get('/api/professor/painel');
    } catch (e) {
      if (e.status === 401) return telaEntrar();
      if (e.status === 403) return telaSemAcesso(e.message);
      raiz.innerHTML = `<section class="pf-entrar"><h1>Painel do professor</h1><p>${esc(e.message)}</p><button class="pf-btn" data-act="recarregar">${ic('refresh')}Tentar de novo</button></section>`;
      return;
    }
    porMatricula = Object.fromEntries(dados.alunos.map((a) => [a.matricula, a]));
    if (!dados.turmas.some((t) => t.id === estado.turma)) estado.turma = dados.turmas[0]?.id || null;
    const quando = dados.atualizadoEm ? new Date(dados.atualizadoEm) : null;
    $('#quem').innerHTML =
      `<span><b>${esc(dados.professor.nome)}</b>${quando ? `<small>Turmas lidas do SUAP em ${quando.toLocaleDateString('pt-BR')}, ${quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</small>` : ''}</span><button class="pf-btn fino" data-act="sair">${ic('out')}Sair</button>`;
    render();
  }

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove('show'), 3200);
  }

  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-turma],[data-filtro],[data-aluno],[data-act]');
    if (!el) return;
    if (el.dataset.turma) {
      estado.turma = el.dataset.turma;
      estado.aberto = null;
      render();
      $('.pf-conteudo h1')?.scrollIntoView({ block: 'nearest' });
    } else if (el.dataset.filtro) {
      estado.filtro = el.dataset.filtro;
      render();
    } else if (el.dataset.aluno) {
      estado.aberto = estado.aberto === el.dataset.aluno ? null : el.dataset.aluno;
      render();
    } else if (el.dataset.act === 'sair') {
      await API.post('/api/auth/sair').catch(() => {});
      dados = null;
      telaEntrar();
    } else if (el.dataset.act === 'recarregar') carregar();
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'busca') {
      estado.busca = e.target.value;
      render();
    }
  });
  document.addEventListener('submit', async (e) => {
    if (e.target.id !== 'entrar') return;
    e.preventDefault();
    const f = new FormData(e.target);
    const botao = e.target.querySelector('button');
    botao.disabled = true;
    botao.textContent = 'Entrando…';
    try {
      await API.post('/api/auth/suap/senha', { matricula: f.get('matricula'), senha: f.get('senha') });
      toast('Lendo as suas turmas no SUAP…');
      await carregar();
    } catch (erro) {
      telaEntrar(erro.message);
    }
  });

  if (new URLSearchParams(location.search).has('login')) history.replaceState(null, '', location.pathname);
  carregar();
})();
