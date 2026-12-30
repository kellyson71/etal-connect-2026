/* app/25-acoes-entrada.js · ações de entrada.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* A página do SUAP (OAuth) é a entrada. Sem ela cadastrada, a matrícula e a senha abrem aqui mesmo. */
ACOES['suapoauth'] = (el, e, a) => {
  if (!API || LOGIN.modo === 'senha' || suapReserva || METODOS_SERVIDOR?.pagina === false) return lgSwap('suap');
  el.classList.add('loading');
  location.href = API.url('/api/auth/suap');
};

ACOES['googleoauth'] = (el, e, a) => {
  if (!API) return toast('Exemplo sem servidor: aqui abriria a conta Google.');
  el.classList.add('loading');
  location.href = API.url('/api/auth/google');
};

/* Microsoft, SIGAA e CAFe (app/rotas/entrada_externa.py) */
ACOES['externo'] = (el) => {
  const m = el.dataset.v;
  if (!API) return toast(`Exemplo sem servidor: aqui abriria a entrada pelo ${nomeExterno(m)}.`);
  el.classList.add('loading');
  location.href = API.url(`/api/auth/externo/${encodeURIComponent(m)}`);
};

/* Quem entrou por Google, e-mail ou outra forma liga a conta do SUAP depois (traz curso, matrícula e vínculo). */
ACOES['ligarsuap'] = (el) => {
  if (!API) return toast(`Exemplo sem servidor: aqui abriria a página do ${LOGIN.nome}.`);
  el.classList.add('loading');
  location.href = API.url('/api/auth/suap?ligar=1');
};

ACOES['lgmode'] = (el, e, a) => {
  suapReserva = false;
  lgSwap(el.dataset.v || null);
};

/* Entrar, criar conta ou pedir outra senha, sem perder o e-mail já digitado. */
ACOES['lgsenha'] = (el) => {
  const email = ($('#semail') || $('#gmail'))?.value;
  S.lgSenha = el.dataset.v || null;
  lgSwap(S.lgMode);
  const campo = $('#semail') || $('#gmail');
  if (campo && email) campo.value = email;
};

ACOES['lgenter'] = (el, e, a) => {
  lgOpenApp();
};

ACOES['lgredo'] = (el, e, a) => {
  lgPhys?.disarm?.();
  lgPending = null;
  Object.keys(D.person).forEach((k) => delete D.person[k]);
  Object.assign(D.person, DEMO_PERSON);
  store.del(SAVE_KEY);
  $('.lx-card', $('.login'))?.setAttribute('aria-hidden', 'true');
  $('.login')?.classList.remove('filled');
  lgSwap(S.lgMode);
  lgPhys?.kick(0, 0, -1.1, 1200);
};

ACOES['guestresume'] = (el, e, a) => {
  const g = guestSaved();
  if (g) {
    Object.keys(D.person).forEach((k) => delete D.person[k]);
    applyProfile(g);
    store.set(SAVE_KEY, g);
    lgFilled(g);
  }
};

ACOES['togglepwd'] = (el, e, a) => {
  const i = $('#pwd');
  i.type = i.type === 'password' ? 'text' : 'password';
};

/* O evento pede a matrícula uma vez a quem entrou sem ela, como pelo Google (marca.json, login.pedirMatricula). */
function pedirMatricula(pm) {
  openOverlay(
    `<form class="org-card" data-form="matricula">
    <h2>Qual é a sua ${esc((pm.rotulo || 'Matrícula').toLowerCase())}?</h2>
    <p>O ${esc(EVT)} usa para o certificado e a presença. Só pedimos uma vez.</p>
    <label>${esc(pm.rotulo || 'Matrícula')}<input name="matricula" required maxlength="40" inputmode="text" autocapitalize="none" autocomplete="off"></label>
    <button class="btn primary" type="submit">Salvar</button>
    <p role="status"></p><button class="btn soft" type="button" data-act="closeov">Depois</button></form>`,
    'manual',
  );
}
