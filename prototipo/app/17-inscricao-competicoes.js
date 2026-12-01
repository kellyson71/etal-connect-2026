/* app/17-inscricao-competicoes.js · inscrição nas competições feita no app (CTF e competição de programação).
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). A atividade diz o que perguntar em `inscricao` (campos, cursos, turnos, grupo e
   regulamento); nome e matrícula vêm do login. Com servidor, a inscrição vai para /api/eu/inscricoes, que devolve
   também os links que só quem se inscreveu vê (HackerRank); sem servidor, fica neste aparelho. S.compInsc guarda as
   inscrições por grupo: atividades do mesmo grupo (os dois turnos da competição de programação) aceitam uma só. */
const INSC_LOCAL = 'etal-inscricoes';
S.compInsc = {};
const inscApp = (x) => (x && x.inscricao && typeof x.inscricao === 'object' ? x.inscricao : null);
const inscGrupo = (x) => inscApp(x)?.grupo || x.id;
const inscIrmas = (x) =>
  D.sessions
    .filter((y) => inscApp(y) && inscGrupo(y) === inscGrupo(x))
    .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
/* a inscrição da pessoa no grupo da atividade (em qualquer turno) */
const inscMinha = (x) => (inscApp(x) && S.compInsc[inscGrupo(x)]) || null;
const inscAberta = (x) => !!inscApp(x) && !isNow(x) && !acabou(x);
/* vagas que restam (null quando a competição não tem limite); `ocupadas` vem da programação do servidor */
const inscVagas = (x) => {
  const c = inscApp(x);
  return c && c.vagas > 0 ? Math.max(0, c.vagas - (c.ocupadas || 0)) : null;
};
const inscLotada = (x) => inscVagas(x) === 0 && inscMinha(x)?.activity !== x.id;
const inscVagasTxt = (x) => {
  const n = inscVagas(x);
  return n == null ? '' : n === 0 ? 'Esgotado' : `${n} ${n === 1 ? 'vaga' : 'vagas'}`;
};
const inscPessoas = (d) => 1 + ((d && d.integrantes) || []).length;
const inscHora = (h) => h.replace(/^0/, '').replace(':', 'h');
const inscTurno = (x) => `${dayOf(x.day).week} ${inscHora(x.time)}`;
/* matrícula de quem entrou pelo SUAP (o id da pessoa no app é a matrícula) */
const inscMatricula = () =>
  D.person.matricula || (/^\d{6,}$/.test(String(D.person.id || '')) ? String(D.person.id) : '');
/* curso do SUAP ("Tecnologia em Análise e Desenvolvimento de Sistemas") na lista curta do formulário ("ADS") */
const inscCursoSuap = (opcoes) => {
  const c = (D.person.courseFull || D.person.course || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (!c) return '';
  if (c.includes('analise e desenvolvimento') && opcoes.includes('ADS')) return 'ADS';
  return (
    opcoes.find((o) =>
      c.includes(
        o
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase(),
      ),
    ) || ''
  );
};

async function inscCarregar() {
  if (!API) {
    try {
      S.compInsc = JSON.parse(localStorage.getItem(INSC_LOCAL) || '{}') || {};
    } catch (_) {
      S.compInsc = {};
    }
    return;
  }
  try {
    const r = await API.get('/api/eu/inscricoes');
    S.compInsc = Object.fromEntries((r.inscricoes || []).map((i) => [i.group, i]));
    if (S.auth && ['activity', 'inscricao', 'agenda', 'home'].includes(top().s)) rerender();
  } catch (_) {
    /* sem rede: fica o que já havia */
  }
}
function inscGuardarLocal() {
  try {
    localStorage.setItem(INSC_LOCAL, JSON.stringify(S.compInsc));
  } catch (_) {
    /* navegador sem espaço: a inscrição vale até fechar o app */
  }
}

/* "Equipe Os Recursivos · 3 pessoas", "ADS · Noturno", "Individual"... */
function inscResumo(i) {
  const d = i.data || {};
  if (d.modalidade === 'equipe')
    return `Equipe ${esc(d.equipe)} · ${1 + (d.integrantes || []).length} pessoas${i.role === 'integrante' ? `, inscrita por ${esc(i.by)}` : ''}`;
  if (d.modalidade === 'individual') return 'Individual';
  return [d.curso, d.turno].filter(Boolean).map(esc).join(' · ') || 'Individual';
}
const inscLinks = (i) =>
  (i.links || [])
    .map(
      (l) =>
        `<a class="btn primary" href="${esc(l.url)}" target="_blank" rel="noopener">${ic('open')}${esc(l.label || 'Abrir')}</a>`,
    )
    .join('');

/* Bloco da inscrição no detalhe da atividade */
function inscBloco(s) {
  const i = inscMinha(s);
  if (i && i.activity !== s.id) {
    const outra = byId(i.activity);
    return `<div class="inscricao st" ${st(3)}>${ic('id')}<span><b>Você se inscreveu ${outra ? `no turno de ${esc(inscTurno(outra))}` : 'em outro turno'}</b><small>Cada pessoa entra em uma inscrição só. Para trocar de turno, abra a inscrição.</small></span></div>`;
  }
  if (i)
    return `<div class="inscricao ok insc-feita st" ${st(3)}>${ic('check')}<span><b>Inscrição feita</b><small>${inscResumo(i)}</small></span></div>${
      i.links?.length || i.after
        ? `<section class="insc-depois st" ${st(3)}>${i.after ? `<p>${esc(i.after)}</p>` : ''}${inscLinks(i)}</section>`
        : ''
    }`;
  if (inscAberta(s) && inscLotada(s))
    return `<div class="inscricao st" ${st(3)}>${ic('id')}<span><b>Vagas esgotadas</b><small>Todas as vagas deste horário foram preenchidas.${inscIrmas(s).some((y) => y.id !== s.id && inscAberta(y) && !inscLotada(y)) ? ' Ainda há vagas no outro turno.' : ''}</small></span></div>`;
  return `<div class="inscricao st" ${st(3)}>${ic('id')}<span><b>${inscAberta(s) ? `Inscrição pelo app${inscVagas(s) != null ? ` · ${inscVagasTxt(s)}` : ''}` : 'Inscrições encerradas'}</b><small>${inscAberta(s) ? 'Nome e matrícula já vêm do seu login. Responda as perguntas e confirme; dá para mudar até a atividade começar.' : 'A atividade já começou.'}</small></span></div>`;
}

/* Botão de baixo no detalhe: inscrever-se ou ver a inscrição, enquanto as inscrições estão abertas */
const inscBotao = (s) =>
  inscAberta(s) && !(inscLotada(s) && !inscMinha(s))
    ? `<button class="btn ${inscMinha(s) ? 'soft' : 'primary'} big" data-go="inscricao" data-id="${s.id}">${ic('id')}${!inscMinha(s) ? 'Inscrever-se' : inscMinha(s).role === 'integrante' ? 'Ver inscrição' : 'Ver ou mudar inscrição'}</button>`
    : '';

const inscCampoTxt = (id, rot, attrs = '') =>
  `<label class="field" for="${id}"><span>${rot}</span><input id="${id}" ${attrs}></label>`;

Screens.inscricao = ({ id }) => {
  const s = byId(id);
  const c = inscApp(s);
  if (!s || !c)
    return {
      html: `${header('Inscrição')}<div class="pad"><p class="vazio">Atividade sem inscrição pelo app.</p></div>`,
    };
  const i = inscMinha(s);
  const d = i?.data || {};
  const campos = c.campos || [];
  const irmas = inscIrmas(s).filter(inscAberta);
  const quem = `<p class="insc-quem st" ${st(1)}>${meAv('av')}<span>Você se inscreve como <b>${esc(D.person.name)}</b>${inscMatricula() ? `<small>Matrícula ${esc(inscMatricula())}</small>` : ''}</span></p>`;
  if (i?.role === 'integrante')
    return {
      html: `${header('Inscrição')}<div class="pad stack insc">
        <h1 class="title-lg st" ${st(0)}>${esc(s.title)}</h1>
        <div class="inscricao ok st" ${st(1)}>${ic('check')}<span><b>Você está numa equipe</b><small>${inscResumo(i)}. Para mudar algo, fale com quem fez a inscrição.</small></span></div>
        ${i.links?.length || i.after ? `<section class="insc-depois st" ${st(2)}>${i.after ? `<p>${esc(i.after)}</p>` : ''}${inscLinks(i)}</section>` : ''}
      </div>`,
    };
  const sel = (nome, rot, opcoes, atual) =>
    `<label class="field" for="insc-${nome}"><span>${rot}</span><select id="insc-${nome}" name="${nome}" required><option value="">Escolha</option>${opcoes
      .map((o) => `<option ${o === atual ? 'selected' : ''}>${esc(o)}</option>`)
      .join('')}</select></label>`;
  const equipe = d.modalidade === 'equipe';
  const integ = (n) => {
    const x = (d.integrantes || [])[n - 1] || {};
    return `<div class="insc-integrante"><b>${n + 1}ª pessoa${n === 2 ? ' <small>(se houver)</small>' : ''}</b>${inscCampoTxt(`insc-n${n}`, 'Nome completo', `name="nome${n}" maxlength="200" autocomplete="off" value="${esc(x.nome || '')}" ${n === 1 && equipe ? 'required' : ''}`)}${inscCampoTxt(`insc-m${n}`, 'Matrícula no SUAP (se tiver)', `name="matricula${n}" maxlength="32" inputmode="numeric" autocomplete="off" value="${esc(x.matricula || '')}"`)}</div>`;
  };
  const turnos =
    irmas.length > 1
      ? `<fieldset class="insc-opcoes st" ${st(2)}><legend>Turno</legend>${irmas
          .map(
            (x) =>
              `<label><input type="radio" name="atividade" value="${x.id}" ${(i ? i.activity === x.id : x.id === s.id && !inscLotada(x)) ? 'checked' : ''} ${inscLotada(x) ? 'disabled' : ''}><span><b>${x.time < '12:00' ? 'Matutino' : 'Vespertino'}</b><small>${esc(inscTurno(x))} às ${inscHora(x.end)}${inscVagas(x) != null ? ` · ${inscVagasTxt(x)}` : ''}</small></span></label>`,
          )
          .join('')}</fieldset>`
      : '';
  const form = `<form class="insc-form stack" data-form="inscricao" data-id="${s.id}" novalidate>
      ${turnos}
      ${campos.includes('curso') ? sel('curso', 'Curso', c.cursos || [], d.curso || inscCursoSuap(c.cursos || [])) : ''}
      ${campos.includes('turno') ? sel('turno', 'Turno em que você estuda', c.turnos || [], d.turno) : ''}
      ${
        campos.includes('modalidade')
          ? `<fieldset class="insc-opcoes"><legend>Como vai participar</legend>
          <label><input type="radio" name="modalidade" value="individual" ${d.modalidade === 'individual' ? 'checked' : ''} required><span><b>Sozinho</b><small>Modalidade individual</small></span></label>
          <label><input type="radio" name="modalidade" value="equipe" ${equipe ? 'checked' : ''}><span><b>Em equipe</b><small>Até 3 pessoas, com você</small></span></label>
        </fieldset>
        <div class="insc-equipe stack" ${equipe ? '' : 'hidden'}>
          ${inscCampoTxt('insc-equipe', 'Nome da equipe', `name="equipe" maxlength="60" autocomplete="off" value="${esc(d.equipe || '')}" ${equipe ? 'required' : ''}`)}
          ${integ(1)}${integ(2)}
          <p class="insc-nota">Com a matrícula, a outra pessoa também vê a inscrição no app dela. Cada pessoa entra em uma equipe só.</p>
        </div>`
          : ''
      }
      ${campos.includes('contato') ? inscCampoTxt('insc-contato', 'WhatsApp ou e-mail para contato', `name="contato" maxlength="120" required value="${esc(d.contato || '')}" placeholder="É por aqui que avisamos quem ganhou"`) : ''}
      ${c.regulamento ? `<a class="insc-regulamento" href="${esc(assetUrl(c.regulamento))}" target="_blank" rel="noopener">${ic('open')}<span><b>Regulamento</b><small>Leia antes de confirmar</small></span></a>` : ''}
      <label class="insc-aceite"><input type="checkbox" name="aceite" ${i ? 'checked' : ''} required><span>Li o regulamento e aceito as regras</span></label>
      <button class="btn primary big" type="submit">${ic('check')}${i ? 'Salvar mudanças' : 'Confirmar inscrição'}</button>
      ${i ? `<button class="btn soft insc-cancelar" type="button" data-act="insc-cancelar" data-id="${i.activity}">Cancelar inscrição</button>` : ''}
    </form>`;
  return {
    html: `${header('Inscrição')}<div class="pad stack insc">
      <span class="kind kind-tp tp-${tipoDe(s).k} st" ${st(0)}>${ic(iconeDe(s))}${esc(s.type)}</span>
      <h1 class="title-lg st" ${st(0)}>${esc(s.title)}</h1>
      ${quem}
      ${
        !inscAberta(s)
          ? `<div class="inscricao st" ${st(2)}>${ic('id')}<span><b>Inscrições encerradas</b><small>A atividade já começou.</small></span></div>`
          : !i && irmas.every(inscLotada)
            ? `<div class="inscricao st" ${st(2)}>${ic('id')}<span><b>Vagas esgotadas</b><small>Todas as vagas foram preenchidas.</small></span></div>`
            : form
      }
    </div>`,
  };
};

/* mostra ou esconde os campos da equipe conforme a modalidade */
document.addEventListener('change', (e) => {
  const f = e.target.closest('[data-form="inscricao"]');
  if (!f || e.target.name !== 'modalidade') return;
  const equipe = e.target.value === 'equipe';
  const box = $('.insc-equipe', f);
  box.hidden = !equipe;
  ['equipe', 'nome1'].forEach((n) => {
    const el = f.elements[n];
    if (el) el.required = equipe;
  });
});

document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (f.dataset?.form !== 'inscricao') return;
  e.preventDefault();
  if (f.dataset.busy) return;
  const s = byId(f.dataset.id);
  const v = (n) => String(f.elements[n]?.value || '').trim();
  /* primeiro campo obrigatório vazio: foco nele e o motivo num aviso */
  const falta = [...f.elements].find(
    (el) =>
      el.required &&
      !el.closest('[hidden]') &&
      (el.type === 'radio'
        ? ![...f.elements[el.name]].some((r) => r.checked)
        : el.type === 'checkbox'
          ? !el.checked
          : !el.value.trim()),
  );
  if (falta) {
    falta.focus();
    toast(
      falta.name === 'aceite'
        ? 'Confirme que leu o regulamento.'
        : falta.name === 'modalidade'
          ? 'Escolha se participa sozinho ou em equipe.'
          : 'Preencha os campos que faltam.',
    );
    return;
  }
  const atividade = v('atividade') || s.id;
  const modalidade = v('modalidade');
  const corpo = {
    curso: v('curso'),
    turno: v('turno'),
    modalidade,
    equipe: modalidade === 'equipe' ? v('equipe') : '',
    integrantes:
      modalidade === 'equipe'
        ? [1, 2].map((n) => ({ nome: v(`nome${n}`), matricula: v(`matricula${n}`) })).filter((x) => x.nome)
        : [],
    contato: v('contato'),
    aceite: !!f.elements.aceite?.checked,
  };
  const grupo = inscGrupo(s);
  const antes = S.compInsc[grupo];
  let feita;
  f.dataset.busy = '1';
  try {
    if (API) feita = await API.put(`/api/eu/inscricoes/${encodeURIComponent(atividade)}`, corpo);
    else {
      const campos = inscApp(s).campos || [];
      const data = Object.fromEntries(
        Object.entries(corpo).filter(([k, val]) => campos.includes(k) && (Array.isArray(val) ? val.length : val)),
      );
      feita = {
        activity: atividade,
        group: grupo,
        role: 'titular',
        data,
        by: D.person.name,
        at: new Date().toISOString(),
        links: [],
        after: '',
      };
    }
  } catch (x) {
    delete f.dataset.busy;
    toast(x.message || 'Não foi possível fazer a inscrição.');
    return;
  }
  S.compInsc[grupo] = feita;
  const conta = (id, delta) => {
    const c = inscApp(byId(id));
    if (c) c.ocupadas = Math.max(0, (c.ocupadas || 0) + delta);
  };
  if (antes) conta(antes.activity, -inscPessoas(antes.data));
  conta(atividade, inscPessoas(feita.data));
  if (antes && antes.activity !== atividade) S.saved.delete(antes.activity);
  S.saved.add(atividade);
  if (!API) inscGuardarLocal();
  medir(antes ? 'inscricao_alterada' : 'inscricao_feita', {
    competicao: grupo,
    atividade,
    modalidade: modalidade || 'individual',
  });
  buzz?.([20, 40, 20]);
  toast(antes ? 'Inscrição atualizada' : 'Inscrição feita');
  ACOES.back();
});

ACOES['insc-cancelar'] = async (el) => {
  if (!el.dataset.certeza) {
    el.dataset.certeza = '1';
    el.textContent = 'Toque de novo para cancelar';
    setTimeout(() => {
      if (el.isConnected) {
        delete el.dataset.certeza;
        el.textContent = 'Cancelar inscrição';
      }
    }, 4000);
    return;
  }
  const s = byId(el.dataset.id);
  try {
    if (API) await API.del(`/api/eu/inscricoes/${encodeURIComponent(s.id)}`);
  } catch (x) {
    toast(x.message || 'Não foi possível cancelar.');
    return;
  }
  const antes = S.compInsc[inscGrupo(s)];
  if (antes) inscApp(s).ocupadas = Math.max(0, (inscApp(s).ocupadas || 0) - inscPessoas(antes.data));
  delete S.compInsc[inscGrupo(s)];
  S.saved.delete(s.id);
  medir('inscricao_cancelada', { competicao: inscGrupo(s), atividade: s.id });
  if (!API) inscGuardarLocal();
  toast('Inscrição cancelada');
  ACOES.back();
};

/* No início, logo abaixo do crachá: as competições com inscrição aberta em que a pessoa ainda não entrou, no mesmo
   formato das outras seções (título, linhas no cartão). O ícone vai no hexágono da marca, na cor da competição. Cada
   linha leva direto ao formulário; a seção some quando a pessoa já se inscreveu em todas ou as inscrições fecham. */
function inscBanner() {
  const grupos = new Map();
  D.sessions.forEach((x) => {
    if (inscAberta(x) && !inscMinha(x) && !grupos.has(inscGrupo(x))) grupos.set(inscGrupo(x), x);
  });
  if (!grupos.size) return '';
  const linhas = [...grupos.values()].map((x) => {
    const turnos = inscIrmas(x).filter((y) => inscAberta(y) && !inscLotada(y));
    const alvo = turnos[0] || x;
    const quando = turnos.length
      ? `${dayOf(x.day).week} ${turnos.map((y) => inscHora(y.time)).join(' ou ')}`
      : 'Vagas esgotadas';
    const vagas = turnos.reduce((n, y) => (inscVagas(y) == null ? n : (n ?? 0) + inscVagas(y)), null);
    return `<li><button class="cp-linha cp-${esc(x.icon || 'desafio')}" data-go="inscricao" data-id="${alvo.id}" ${turnos.length ? '' : 'disabled'}>
        <span class="cp-hex" aria-hidden="true">${ic(iconeDe(x))}</span>
        <span class="cp-tx"><b>${esc(x.title.split(' · ')[0])}</b><small>${esc(quando)}${inscApp(x).chamada ? ` · ${esc(inscApp(x).chamada)}` : ''}</small>${vagas != null && turnos.length ? `<em>${vagas} ${vagas === 1 ? 'vaga' : 'vagas'}</em>` : ''}</span>
        <span class="cp-ir">${turnos.length ? 'Inscrever' : ''}</span>
      </button></li>`;
  });
  return `<section class="competicoes st" ${st(1)} aria-labelledby="cp-tit"><div class="sec"><h2 id="cp-tit">Competições</h2><span>Inscrição pelo app</span></div><ul class="cp-lista">${linhas.join('')}</ul></section>`;
}

/* Link do site (?inscrever=<id>): depois do login, o formulário abre direto, por cima do início; ao confirmar ou
   voltar, a pessoa cai no início e segue no app normalmente. */
function inscAbrirDireto(id) {
  const s = byId(id);
  if (!S.auth || !s || !inscApp(s)) return;
  if (ov.classList.contains('open')) closeOverlay();
  if (S.tab !== 'home' || S.stacks.home.length > 1) {
    S.tab = 'home';
    S.stacks.home = [{ s: 'home' }];
    show(build(top()), 'fade');
  }
  medir('inscricao_pelo_site', { competicao: inscGrupo(s), atividade: id });
  setTimeout(() => push('inscricao', { id }), 300);
}
