/* app/06-entrada.js · entrada pelo crachá: SUAP, visitante e abertura do app.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
/* ---------------- entrada: o crachá ----------------
     Um crachá em branco pendurado no cordão. Enquanto a pessoa digita, os dados aparecem nele; ao entrar,
     o cartão vira e mostra o crachá preenchido. Para abrir o app, puxa-se o crachá para baixo e a tela desce.
     Padrão dos apps de evento: o ingresso é um QR no app (Web Summit) e a conta serve ao credenciamento (Doity). */
const guestSaved = () => {
  try {
    return JSON.parse(localStorage.getItem('etal-visitante'));
  } catch (_) {
    return null;
  }
};
const GUEST_KINDS = [
  ['estudante', 'Estudante'],
  ['professor', 'Professor(a)'],
  ['profissional', 'Profissional'],
  ['comunidade', 'Comunidade'],
];
let lgPending = null;
let lgPhys = null;

function suapFields() {
  /* /demo: ambiente de teste, sem servidor; não pede (nem envia) a senha do SUAP */
  if (window.ETAL_DEMO)
    return `<div class="login-form">
        <p class="lg-nota">Ambiente de demonstração: dados de exemplo, nada vai para o servidor nem para o SUAP.</p>
        <button class="btn primary big" type="button" data-act="demo"><span>Entrar com dados de exemplo</span></button>
      </div>`;
  /* A matrícula e a senha só aparecem quando a página do SUAP (OAuth) não está cadastrada ou não respondeu. */
  const reserva =
    API && suapReserva
      ? `<p class="lg-nota">A página do ${LOGIN.nome} não respondeu. Entre com a matrícula e a senha.</p>`
      : '';
  /* Outras instituições com SUAP (login.outras): a pessoa escolhe de onde é antes da matrícula. */
  const outras = LOGIN.outras || [];
  const onde = outras.length
    ? `<label class="field" for="linst"><span>Instituição</span><select id="linst">${[{ sigla: INST.sigla, nome: INST.nome }, ...outras].map((o) => `<option value="${esc(o.sigla)}">${esc(o.nome || o.sigla)}</option>`).join('')}</select></label>`
    : '';
  return `<form class="login-form" data-form="login" novalidate>
        ${reserva}${onde}<label class="field" for="mat"><span>Matrícula</span><input id="mat" inputmode="numeric" autocomplete="username" placeholder="Sua matrícula do ${LOGIN.nome}" required></label>
        <label class="field" for="pwd"><span>Senha</span><div class="pwd"><input id="pwd" type="password" autocomplete="current-password" placeholder="A mesma senha do ${LOGIN.nome}" required><button type="button" class="iconbtn sm" data-act="togglepwd" aria-label="Mostrar senha">${ic('eye')}</button></div></label>
        <p class="lg-err" id="lgerr" role="alert" hidden></p>
        <button class="btn primary big" type="submit"><span>Entrar com o ${LOGIN.nome}</span><i class="spin"></i></button>
${API ? '' : '<button class="btn ghost" type="button" id="lgdemo" data-act="demo" hidden>Entrar com dados de exemplo</button>'}
        ${voltarBtn()}
      </form>`;
}
/* Uma forma de entrar aparece se está ligada na marca e, com servidor, se o servidor diz que está pronta. Sem servidor
   (protótipo), aparece para mostrar como fica, e o toque só avisa que é exemplo. */
const pronto = (m) => !!METODOS[m] && (!API || !METODOS_SERVIDOR || !!METODOS_SERVIDOR[m]);
const NOME_EXTERNO = { microsoft: 'Microsoft', sigaa: 'SIGAA', cafe: 'CAFe' };
const nomeExterno = (m) => METODOS_SERVIDOR?.nomes?.[m] || LOGIN.provedores?.[m]?.nome || NOME_EXTERNO[m];
/* Só a palavra da logo, na cor do texto: o slogan embaixo dela não se lê num botão. */
const SUAP_NOME =
  '<svg class="suap-nome" viewBox="0 0 3476 1742" role="img" aria-label="SUAP" fill="currentColor"><g transform="translate(0 1804) scale(.5 -.5)"><path d="M643 3605 c-44 -2 -97 -10 -149 -23 -13 -4 -26 -7 -29 -8 -20 -6 -26 -8 -40 -14 -148 -54 -263 -154 -323 -281 -10 -21 -11 -24 -16 -35 -26 -65 -38 -138 -35 -213 1 -32 2 -42 7 -68 28 -144 134 -270 307 -366 41 -23 109 -55 158 -74 240 -92 318 -145 362 -245 16 -38 25 -113 17 -152 -1 -6 -3 -16 -4 -22 -18 -88 -89 -162 -188 -194 -30 -9 -48 -13 -97 -20 -21 -3 -119 -3 -142 0 -41 5 -49 7 -78 12 -42 9 -79 19 -124 34 -18 6 -22 7 -48 17 -37 15 -93 41 -121 57 -19 11 -18 11 -26 -12 -3 -12 -8 -26 -10 -32 -2 -6 -8 -26 -14 -44 -6 -18 -15 -46 -20 -63 -5 -16 -12 -36 -14 -44 -2 -8 -7 -22 -10 -32 -10 -27 -11 -25 33 -47 54 -27 118 -53 170 -67 39 -11 52 -14 86 -21 16 -4 64 -12 82 -14 10 -1 24 -3 31 -4 50 -7 198 -7 252 0 111 14 191 37 271 75 166 80 278 226 303 396 1 8 3 20 4 28 3 18 3 119 0 139 -6 39 -6 41 -13 71 -33 138 -130 253 -293 343 -21 12 -89 46 -91 46 0 0 -7 3 -14 6 -7 3 -14 6 -14 6 0 0 -7 3 -13 6 -7 3 -18 7 -24 9 -29 11 -76 30 -88 35 -6 3 -13 6 -13 6 0 0 -7 3 -14 6 -7 3 -13 6 -14 6 -1 0 -30 14 -56 26 -123 59 -181 120 -201 209 -4 16 -4 80 0 96 20 91 72 151 163 187 19 8 42 14 80 20 19 4 120 4 143 0 43 -6 54 -8 74 -12 54 -12 97 -26 151 -49 9 -5 69 -35 78 -40 4 -2 7 -3 8 -2 3 2 83 244 82 246 -2 4 -27 18 -59 33 -28 14 -34 16 -43 20 -3 1 -7 3 -9 4 -16 6 -42 15 -60 20 -5 1 -11 3 -14 4 -20 6 -60 15 -86 20 -7 1 -17 3 -22 4 -5 1 -17 3 -26 4 -9 1 -24 3 -33 4 -16 2 -142 4 -174 3z M3989 3605 c-51 -2 -125 -12 -191 -25 -34 -6 -82 -19 -118 -30 -38 -11 -93 -31 -121 -44 -4 -2 -12 -6 -18 -8 -33 -15 -73 -36 -97 -51 -4 -3 -8 -5 -8 -6 0 0 5 -14 11 -32 6 -18 20 -59 31 -91 30 -89 35 -104 37 -106 1 -1 6 1 12 5 19 13 99 55 104 55 0 0 7 3 14 6 7 3 14 6 16 6 1 0 3 1 4 1 2 3 60 23 85 29 61 17 100 24 173 32 30 4 154 4 177 0 44 -6 58 -9 89 -19 101 -30 173 -95 218 -197 4 -10 16 -47 19 -59 1 -5 3 -13 4 -17 9 -35 15 -96 14 -144 l-1 -35 -25 0 c-45 -1 -152 -5 -179 -7 -100 -6 -205 -21 -291 -40 -4 -1 -11 -3 -17 -4 -5 -1 -17 -4 -26 -6 -9 -2 -19 -5 -23 -6 -4 -1 -10 -3 -14 -4 -5 -1 -11 -3 -14 -4 -42 -11 -106 -34 -140 -49 -209 -94 -333 -223 -388 -406 -7 -25 -14 -62 -20 -106 -3 -24 -3 -123 0 -144 13 -83 27 -130 60 -193 49 -95 128 -173 226 -222 38 -19 72 -32 120 -44 59 -16 135 -22 217 -18 25 1 52 3 59 4 45 7 60 10 94 19 150 38 288 127 371 239 11 14 15 18 18 18 5 -1 4 4 17 -98 1 -9 3 -23 4 -30 1 -7 3 -20 4 -29 1 -9 3 -23 4 -32 1 -9 3 -23 4 -31 1 -8 3 -15 4 -17 3 -3 302 -5 308 -1 3 2 2 23 -2 49 -5 33 -12 117 -16 188 -5 99 -6 191 -6 576 0 262 -1 418 -2 435 -3 40 -6 72 -8 85 -6 39 -7 47 -13 78 -5 22 -7 31 -9 39 -1 4 -3 14 -6 22 -36 139 -116 262 -218 338 -24 18 -33 24 -58 39 -38 22 -98 47 -148 61 -5 1 -11 3 -14 4 -3 1 -8 2 -12 3 -4 1 -10 2 -14 3 -29 6 -55 11 -77 14 -9 1 -23 3 -32 4 -15 2 -159 4 -192 3z m463 -1146 c0 -119 0 -179 -2 -194 -19 -182 -190 -349 -386 -379 -8 -1 -22 -3 -30 -4 -20 -3 -99 -3 -118 0 -153 25 -237 111 -262 266 -2 16 -3 98 0 111 1 6 3 16 4 24 15 90 69 169 152 224 61 41 141 72 227 91 4 1 12 3 17 4 5 1 14 3 20 4 6 1 16 3 22 4 6 1 15 2 19 3 4 1 14 2 21 3 35 5 71 9 123 12 21 1 38 3 39 3 0 1 35 1 77 1 l76 -1 1 -172z M1476 3021 c0 -299 0 -572 0 -607 0 -35 1 -73 2 -86 4 -46 8 -81 12 -105 5 -27 6 -35 11 -59 3 -14 6 -27 6 -30 1 -3 3 -11 5 -19 2 -8 5 -18 6 -22 79 -286 286 -457 569 -471 43 -2 124 0 147 4 6 1 18 3 26 4 8 1 19 3 23 4 4 1 17 4 27 6 176 40 343 159 437 312 7 11 13 20 14 20 3 0 5 -13 7 -56 1 -18 3 -47 4 -65 1 -18 3 -45 4 -62 1 -16 3 -45 4 -63 3 -56 4 -62 9 -63 9 -2 300 -1 303 2 1 1 1 11 0 27 -11 163 -14 291 -14 746 0 189 -1 519 -1 735 l-2 391 -172 0 -172 -1 -1 -604 c-1 -333 -2 -607 -3 -610 -1 -3 -2 -12 -3 -20 -21 -172 -163 -341 -331 -395 -85 -28 -183 -31 -266 -10 -151 39 -246 158 -285 359 -5 26 -9 55 -12 81 -1 10 -3 28 -4 39 -2 15 -3 158 -3 586 -1 311 -1 568 -2 571 l-1 4 -172 0 -172 0 0 -543z"/><path d="M6074 3605 c-25 -1 -69 -6 -95 -11 -68 -13 -125 -29 -165 -48 -6 -2 -14 -6 -19 -8 -13 -6 -42 -20 -51 -25 -17 -10 -22 -13 -32 -19 -20 -13 -60 -42 -77 -56 -63 -54 -113 -113 -159 -187 -12 -20 -13 -17 -16 30 -4 64 -10 171 -16 261 l-1 21 -156 1 -156 0 2 -25 c14 -264 13 -236 14 -1916 l0 -1496 170 -1 c94 0 172 0 175 1 l4 1 0 895 c0 582 1 895 2 895 1 0 8 -9 16 -21 77 -115 208 -209 343 -245 143 -38 275 -42 413 -12 20 4 25 6 40 10 283 77 501 302 588 606 1 5 3 12 5 16 1 4 2 9 3 12 1 3 4 13 6 23 8 34 11 48 14 65 1 7 3 17 4 22 5 29 10 67 16 129 3 28 3 201 0 227 -5 50 -8 76 -12 101 -4 23 -6 36 -8 44 -1 4 -3 13 -4 20 -4 21 -17 69 -23 89 -49 155 -118 276 -216 376 -60 61 -140 120 -205 150 -24 12 -38 18 -39 18 -1 0 -5 2 -10 4 -17 8 -67 25 -89 30 -20 5 -24 6 -32 8 -20 4 -35 7 -72 12 -15 2 -128 4 -162 3z m-7 -275 c175 -11 307 -87 405 -233 9 -14 16 -25 16 -26 0 -1 2 -4 4 -7 4 -5 26 -49 34 -66 16 -36 33 -87 43 -129 12 -49 17 -75 25 -143 11 -89 0 -255 -22 -347 -1 -4 -3 -12 -4 -17 -7 -31 -21 -78 -34 -109 -45 -112 -106 -195 -191 -259 -58 -44 -143 -80 -219 -92 -7 -1 -18 -3 -25 -4 -20 -3 -88 -5 -117 -2 -46 4 -58 6 -111 20 -3 1 -11 3 -18 6 -7 2 -16 6 -21 7 -19 6 -74 35 -97 50 -108 72 -184 175 -219 297 -7 25 -11 41 -14 60 -1 7 -3 19 -4 27 -3 20 -5 386 -2 425 2 31 3 38 12 85 1 7 3 16 4 21 2 14 13 52 18 63 1 2 5 12 8 21 59 153 187 277 339 326 44 15 73 21 124 25 17 1 31 3 32 3 1 0 17 -1 34 -2z"/></g></svg>';
const LOGO_CONTA = {
  google:
    '<svg viewBox="0 0 18 18" width="20" height="20" aria-hidden="true"><path fill="#4285F4" d="M17.6 9.2c0-.6-.1-1.2-.2-1.8H9v3.4h4.8a4.1 4.1 0 0 1-1.8 2.7v2.2h2.9c1.7-1.6 2.7-3.9 2.7-6.5z"/><path fill="#34A853" d="M9 18c2.4 0 4.5-.8 6-2.2l-2.9-2.2c-.8.5-1.8.9-3.1.9-2.4 0-4.4-1.6-5.1-3.8H.9v2.3A9 9 0 0 0 9 18z"/><path fill="#FBBC05" d="M3.9 10.7a5.4 5.4 0 0 1 0-3.4V5H.9a9 9 0 0 0 0 8z"/><path fill="#EA4335" d="M9 3.6c1.3 0 2.5.5 3.5 1.4l2.6-2.6A9 9 0 0 0 .9 5l3 2.3C4.6 5.2 6.6 3.6 9 3.6z"/></svg>',
  microsoft:
    '<svg viewBox="0 0 18 18" width="19" height="19" aria-hidden="true"><path fill="#F25022" d="M1 1h7.5v7.5H1z"/><path fill="#7FBA00" d="M9.5 1H17v7.5H9.5z"/><path fill="#00A4EF" d="M1 9.5h7.5V17H1z"/><path fill="#FFB900" d="M9.5 9.5H17V17H9.5z"/></svg>',
};
/* As outras formas de entrar, em grade, embaixo do botão da instituição. O e-mail abre os campos na própria tela. */
function outrasContas() {
  const externas = ['google', 'microsoft', 'sigaa', 'cafe'].filter(pronto).map((m) => {
    const nome = m === 'google' ? 'Google' : esc(nomeExterno(m));
    const act = m === 'google' ? 'data-act="googleoauth"' : `data-act="externo" data-v="${m}"`;
    return `<button class="lg-conta" type="button" ${act} aria-label="Entrar com ${nome}">${LOGO_CONTA[m] || ic('id')}<span>${nome}</span></button>`;
  });
  if (METODOS.email || comFormulario())
    externas.push(
      `<button class="lg-conta" type="button" data-act="lgmode" data-v="guest">${ic('mail')}<span>${externas.length ? 'E-mail' : 'Entrar com e-mail'}</span></button>`,
    );
  return externas;
}
/* A primeira tela: a conta da instituição em destaque e o resto embaixo. */
function lgOpcoes() {
  const contas = outrasContas();
  const suap = METODOS.instituicao
    ? `<button class="btn primary big lg-suap" type="button" data-act="suapoauth"><span>Entrar com ${/^suap$/i.test(LOGIN.nome) ? SUAP_NOME : esc(LOGIN.nome)}</span></button>`
    : '';
  return `<div class="login-form">
        <p class="lg-err" id="lgerr" role="alert" hidden></p>
        ${suap}${suap && contas.length ? '<p class="lx-or">ou</p>' : ''}
        ${contas.length ? `<div class="lg-contas">${contas.join('')}</div>` : ''}
        ${comFormulario() ? '<div class="lg-pe"><a href="./inscricao?como=formulario">Criar conta</a></div>' : ''}
      </div>`;
}
/* Só o e-mail ligado: não há o que escolher, os campos já aparecem. */
const soEmail = () => !METODOS.instituicao && outrasContas().length < 2 && (METODOS.email || comFormulario());
const voltarBtn = () =>
  window.ETAL_DEMO || soEmail()
    ? ''
    : `<div class="lg-pe"><button type="button" data-act="lgmode">${ic('back')}Outras formas de entrar</button></div>`;
const lgCampos = (mode) =>
  mode === 'guest' || soEmail() ? guestFields() : mode === 'suap' || window.ETAL_DEMO ? suapFields() : lgOpcoes();
/* Quem é de fora cria a conta no cadastro do evento, com e-mail e senha, e depois entra por aqui. */
const comFormulario = () => !!METODOS_SERVIDOR?.formulario;
const comSenha = () => !!API && !!METODOS_SERVIDOR && (comFormulario() || METODOS.email);
const olhoDaSenha = () =>
  `<button type="button" class="iconbtn sm" data-act="togglepwd" aria-label="Mostrar senha">${ic('eye')}</button>`;
function senhaForm() {
  const esqueci = S.lgSenha === 'esqueci';
  const criar = comFormulario()
    ? '<a href="./inscricao?como=formulario">Criar conta</a>'
    : '<button type="button" data-act="lgsenha" data-v="criar">Criar conta</button>';
  return `<form class="login-form" data-form="senha" novalidate>
        <label class="field" for="semail"><span>E-mail</span><input id="semail" type="email" inputmode="email" autocomplete="username" required></label>
        ${esqueci ? '' : `<label class="field" for="pwd"><span>Senha</span><div class="pwd"><input id="pwd" type="password" autocomplete="current-password" required>${olhoDaSenha()}</div></label>`}
        <p class="lg-err" id="lgerr" role="alert" hidden></p>
        <button class="btn primary big" type="submit"><span>${esqueci ? 'Receber o link' : 'Entrar'}</span><i class="spin"></i></button>
        <div class="lg-pe">${esqueci ? '<button type="button" data-act="lgsenha">Voltar</button>' : `${criar}<button type="button" data-act="lgsenha" data-v="esqueci">Esqueci a senha</button>`}</div>
      </form>`;
}
function guestFields() {
  if (comSenha() && S.lgSenha !== 'criar') return senhaForm() + voltarBtn();
  const saved = guestSaved();
  return `${saved ? `<button class="lx-resume" type="button" data-act="guestresume"><span class="lx-ic">${esc(saved.initials)}</span><span><b>Continuar como ${esc(saved.first)}</b><small>Conta de visitante neste aparelho</small></span>${ic('chev')}</button><p class="lx-or">ou crie outra conta</p>` : ''}
      <form class="login-form guest-form" data-form="guest" novalidate>
        <label class="field" for="gname"><span>Nome completo</span><input id="gname" autocomplete="name" placeholder="Como vai aparecer no crachá" required></label>
        <label class="field" for="gmail"><span>E-mail</span><input id="gmail" type="email" inputmode="email" autocomplete="email" placeholder="Para receber o certificado" required></label>
        ${comSenha() ? `<label class="field" for="pwd"><span>Crie uma senha</span><div class="pwd"><input id="pwd" type="password" autocomplete="new-password" placeholder="8 caracteres ou mais" required>${olhoDaSenha()}</div></label>` : ''}
        <fieldset class="g-kind"><legend>Você é</legend>${GUEST_KINDS.map(([v, t], i) => `<label><input type="radio" name="gkind" value="${v}" ${i ? '' : 'checked'}><span>${t}</span></label>`).join('')}</fieldset>
        <div class="g-two">
          <label class="field" for="ginst"><span>Instituição</span><input id="ginst" autocomplete="organization" placeholder="Opcional"></label>
          <label class="field" for="gcity"><span>Cidade</span><input id="gcity" list="gcities" autocomplete="address-level2" placeholder="Sua cidade" required></label>
        </div>
        <datalist id="gcities">${(INST.cidades || []).map((c) => `<option value="${c}">`).join('')}</datalist>
        <label class="g-ok"><input type="checkbox" id="gok" required><span>Concordo que o ${EVT} use estes dados só para o credenciamento e os certificados.</span></label>
        <p class="lg-err" id="lgerr" role="alert" hidden></p>
        <button class="btn primary big" type="submit"><span>Criar conta</span><i class="spin"></i></button>
        ${comSenha() ? '<div class="lg-pe"><button type="button" data-act="lgsenha">Já tenho conta</button></div>' : ''}
      </form>${voltarBtn()}`;
}
/* Frente do crachá. Sem perfil, é o cartão em branco que vai se preenchendo enquanto a pessoa digita. */
const bxClip =
  '<svg class="bx-clip" viewBox="0 0 40 44" aria-hidden="true"><circle cx="20" cy="7" r="5.200" fill="none" stroke="#98a2b3" stroke-width="2.800"/><rect x="13" y="11" width="14" height="15" rx="3.500" fill="#c4cbd7"/><rect x="15.500" y="13" width="3.500" height="11" rx="1.750" fill="#eef1f6"/><rect x="4" y="27" width="32" height="12" rx="3.500" fill="rgba(255,255,255,.6)" stroke="rgba(110,125,150,.55)"/></svg>';
function badgeFace(p) {
  const blank = !p;
  const av = blank
    ? `<span class="bx-av ph">${ic('user')}</span>`
    : p.photo
      ? `<span class="bx-av"><img src="${esc(assetUrl(p.photo))}" alt=""></span>`
      : `<span class="bx-av ini">${esc(p.initials)}</span>`;
  const role = blank ? ['ph', 'Credencial'] : p.source === 'visitante' ? ['guest', 'Visitante'] : ['', 'Participante'];
  return `<i class="bx-slot"></i>
      <div class="bx-head"><span class="bx-ed">${INST.curto}</span><span class="bx-brand">${mark('mark')}<b>${M.app.palavra}</b></span>${blank ? '' : '<i class="bx-holo"></i>'}</div>
      <span class="bx-photo">${av}${blank ? '' : `<button class="badge-photo-edit" data-act="profile-edit" aria-label="Editar nome e foto do crachá">${ic('pencil')}</button>`}</span>
      <div class="bx-body">
        ${
          blank
            ? `<b class="bx-name ph" data-live="name">Seu nome</b><span class="bx-sub" data-live="sub">${S.lgMode === 'suap' ? 'Matrícula do SUAP' : 'Participante'}</span>`
            : `<b class="bx-name">${esc(p.name)}</b>${officialName(p) !== p.name ? `<small class="bx-real">${ic('lock')}${esc(officialName(p))}</small>` : ''}<span class="bx-sub">${esc(p.course || '')}</span><small class="bx-sub2">${esc([p.year, p.campus].filter(Boolean).join(' · '))}</small>`
        }
        <div class="bx-row">${
          blank
            ? `<span class="bx-qr ph">${ic('qr')}</span><small data-live="state">Seu QR aparece aqui depois de entrar</small>`
            : `<span class="bx-qr">${qrPerfil(p)}</span><small><span>Seu código</span><b>${esc(p.id)}</b></small>`
        }</div>
      </div>
      <div class="bx-role ${role[0]}"><b>${role[1]}</b><span>${periodoEvento()}</span></div>
      <i class="bx-sheen"></i>`;
}
const yardText = `${M.app.palavra} · ${M.app.complemento} · `.toUpperCase().repeat(16);

Screens.login = () => {
  if (suapReserva && !S.lgMode && METODOS.instituicao) S.lgMode = 'suap';
  const guest = S.lgMode === 'guest' || soEmail();
  return {
    chrome: false,
    mount: (el) => mountBadgeLogin(el),
    html: `<div class="login lx lx-cracha${guest ? ' guest-mode' : ''}">
        <header class="lx-brand dark">${mark('mark xs')}${wordmark()}</header>
        <div class="lx-hang" id="lxhang">
          <svg class="lx-yard" aria-hidden="true">${['lyA', 'lyB'].map((id) => `<g class="ly"><path class="ly-e"/><path class="ly-m" id="${id}"/><text dy="2.600"><textPath href="#${id}">${yardText}</textPath></text></g>`).join('')}</svg>
          <div class="lx-card" aria-hidden="true"><div class="bx">${bxClip}<div class="bx-flip"><div class="bx-face blank">${badgeFace(null)}</div><div class="bx-face filled"></div></div></div></div>
        </div>
        <p class="lx-pull" aria-hidden="true"><span class="lx-arrow">${ic('chev')}</span><span class="t1">Puxe o crachá para baixo</span><span class="t2">Solte para abrir</span></p>
        <div class="lx-bottom">
          <div class="lx-start">
            <div class="lx-form">${lgCampos(S.lgMode)}</div>
          </div>
          <div class="lx-done" role="status">
            <h2 class="lx-q" data-live="hello">Tudo certo!</h2>
            <button class="btn ghost badge-edit" data-act="profile-edit" type="button">${ic('pencil')}Editar nome e foto</button>
            <button class="btn primary big" data-act="lgenter" type="button">Entrar no ${EVT}</button>
            <button class="btn ghost" data-act="lgredo" type="button">Não sou eu</button>
          </div>
        </div>
      </div>`,
  };
};

/* Física do crachá. O cartão pende do cordão como um pêndulo de mola: segue o dedo com resistência elástica,
     balança com o movimento e volta quicando. Depois de entrar, o cordão tem uma folga; passou dela, o cordão
     estica e puxa a própria tela, que desce e mostra o app já montado por baixo. */
function mountBadgeLogin(el) {
  const lg = $('.login', el);
  const hang = $('#lxhang', el);
  const piv = $('.lx-card', el);
  const bx = $('.bx', el);
  const yard = [...el.querySelectorAll('.ly')].map((g) => [...g.querySelectorAll('path')]);
  const P = {
    x: 0,
    y: 0,
    a: reduce ? 0 : 0.32,
    vx: 0,
    vy: 0,
    va: 0,
    cv: 0,
    vc: 0,
    drag: null,
    app: null,
    going: false,
    raf: 0,
    last: 0,
    until: 0,
    touch: 0,
    filledAt: 0,
    ready: false,
  };
  lgPhys = P;
  const SLACK = 64;
  const OPEN = 120;
  const rb = (d, c) => c * (1 - 1 / ((d / c) * 0.55 + 1));
  const rbs = (d, c) => (d < 0 ? -rb(-d, c) : rb(d, c));
  const live = (k, v) => {
    const n = $(`[data-live="${k}"]`, el);
    if (n) {
      n.textContent = v;
      n.classList.toggle('typed', true);
    }
  };

  function draw() {
    const W = hang.clientWidth;
    const L = parseFloat(getComputedStyle(lg).getPropertyValue('--L')) || 46;
    piv.style.setProperty('--px', `${P.x.toFixed(2)}px`);
    piv.style.setProperty('--py', `${P.y.toFixed(2)}px`);
    piv.style.setProperty('--pa', `${P.a.toFixed(4)}rad`);
    bx.style.setProperty('--tilt', P.a.toFixed(3));
    const px = W / 2 + P.x;
    const py = L + P.y;
    const tp = -110;
    const ends = [
      [W / 2 - 46, px - 3.5],
      [W / 2 + 46, px + 3.5],
    ];
    yard.forEach(([e, m], i) => {
      const d = `M${ends[i][0].toFixed(1)} ${tp}L${ends[i][1].toFixed(1)} ${py.toFixed(1)}`;
      e.setAttribute('d', d);
      m.setAttribute('d', d);
    });
    if (P.app && !P.going) {
      const k = Math.min(1, P.cv / Math.max(1, el.clientHeight));
      el.style.transform = P.cv > 0.3 ? `translate3d(0,${P.cv.toFixed(1)}px,0)` : '';
      P.app.style.transform = `scale(${(0.92 + 0.08 * k).toFixed(4)})`;
      P.app.style.filter = `brightness(${(0.7 + 0.3 * k).toFixed(3)})`;
      el.classList.toggle('lx-moving', P.cv > 0.3);
    }
  }
  function step(t) {
    P.raf = 0;
    if (!el.isConnected) return;
    const dt = Math.min(0.033, Math.max(0.001, (t - (P.last || t - 16)) / 1000));
    P.last = t;
    if (!P.drag) {
      P.vx += (-240 * P.x - 13 * P.vx) * dt;
      P.vy += (-240 * P.y - 13 * P.vy) * dt;
      P.x += P.vx * dt;
      P.y += P.vy * dt;
      if (P.app && !P.going) {
        P.vc += (-280 * P.cv - 26 * P.vc) * dt;
        P.cv += P.vc * dt;
        if (P.cv < 0) {
          P.cv = 0;
          P.vc = 0;
        }
      }
    }
    /* O cartão atrasa em relação ao ponto de pendurar: quem anda para a direita faz ele girar para a esquerda. */
    const aT = Math.max(-0.75, Math.min(0.75, -P.vx * 0.00085));
    P.va += (-70 * (P.a - aT) - 3.2 * P.va) * dt;
    P.a += P.va * dt;
    draw();
    const motion =
      Math.abs(P.x) +
      Math.abs(P.y) +
      Math.abs(P.vx) * 0.05 +
      Math.abs(P.vy) * 0.05 +
      Math.abs(P.a) * 200 +
      Math.abs(P.va) * 60 +
      P.cv +
      Math.abs(P.vc) * 0.05;
    if (motion > 0.25 || P.drag || P.going || t < P.until) wake();
    else {
      P.last = 0;
      P.x = P.y = P.a = 0;
      draw();
    }
  }
  function wake(ms) {
    if (ms) P.until = Math.max(P.until, performance.now() + ms);
    if (!P.raf) P.raf = requestAnimationFrame(step);
  }
  P.kick = (vx = 0, vy = 0, va = 0, ms = 0) => {
    if (reduce) {
      wake(ms);
      return;
    }
    P.vx += vx;
    P.vy += vy;
    P.va += va;
    wake(ms);
  };

  /* O app é montado por baixo assim que a pessoa começa a puxar; se ela desistir, ele fica lá esperando. */
  function arm() {
    if (P.app || !lgPending) return;
    navReset();
    S.auth = true;
    S.tab = 'home';
    el.style.animation = 'none';
    el.classList.remove('in-fade', 'in-push', 'in-pop');
    const app = build(top());
    app.classList.add('lx-under');
    vp.insertBefore(app, el);
    if (app._mount) app._mount(app);
    P.app = app;
    draw();
  }
  P.disarm = () => {
    if (!P.app) return;
    P.app.remove();
    P.app = null;
    S.auth = false;
    P.cv = P.vc = 0;
    el.style.transform = '';
    el.classList.remove('lx-moving');
  };
  P.commit = (v = 0) => {
    if (P.going) return;
    arm();
    if (!P.app) return;
    const prof = lgPending;
    lgPending = null;
    P.going = true;
    S.lgMode = null;
    const app = P.app;
    const H = el.clientHeight + 60;
    const dur = reduce ? 1 : Math.round(Math.max(260, Math.min(600, (H - P.cv) / Math.max(1.5, v / 1000))));
    setChrome(app);
    el.classList.add('lx-moving');
    el.style.transition = `transform ${dur}ms cubic-bezier(.3,.6,.25,1)`;
    app.style.transition = `transform ${dur}ms cubic-bezier(.2,.7,.2,1), filter ${dur}ms ease-out`;
    void el.offsetWidth;
    el.style.transform = `translate3d(0,${H}px,0)`;
    app.style.transform = 'none';
    app.style.filter = 'none';
    P.kick(0, 420, 0.9);
    buzz([10, 30, 18]);
    setTimeout(() => {
      el.remove();
      app.style.transition = app.style.transform = app.style.filter = '';
      app.classList.remove('lx-under');
      if (!abrirLinkPendente()) {
        qrPendente();
        cardIntro(660);
      }
    }, dur + 40);
    if (prof.source === 'visitante')
      setTimeout(
        () =>
          notify(
            `Boas-vindas, ${prof.first}!`,
            'Sua conta de visitante está pronta. Mostre o QR do crachá na recepção.',
          ),
        dur + 350,
      );
  };

  el.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'mat') live('sub', t.value.trim() ? `Matrícula ${t.value.trim()}` : 'Matrícula do SUAP');
    if (t.id === 'gname') live('name', t.value.trim() || 'Seu nome');
    if (t.id === 'gcity' || t.name === 'gkind') {
      const kind = (GUEST_KINDS.find(([v]) => v === ($('[name=gkind]:checked', el) || {}).value) || GUEST_KINDS[0])[1];
      live('sub', ['Visitante', kind, $('#gcity', el)?.value.trim()].filter(Boolean).join(' · '));
    }
    if (/^(mat|gname|gcity)$/.test(t.id) || t.name === 'gkind') P.kick(0, 0, (Math.random() - 0.5) * 0.7);
  });
  el.addEventListener('change', (e) => {
    if (e.target.name === 'gkind') e.target.dispatchEvent(new Event('input', { bubbles: true }));
  });

  let samples = [];
  hang.addEventListener('pointerdown', (e) => {
    if (P.going || e.button > 0 || e.target.closest('button')) return;
    P.drag = { x0: e.clientX, y0: e.clientY, bx: P.x, by: P.y + P.cv, moved: false };
    samples = [{ t: e.timeStamp, x: e.clientX, y: e.clientY }];
    P.vc = 0;
    P.touch = performance.now();
    hang.setPointerCapture(e.pointerId);
    lg.classList.add('pulling');
    wake();
  });
  hang.addEventListener('pointermove', (e) => {
    const d = P.drag;
    if (!d) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) > 5) d.moved = true;
    samples.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
    while (samples.length > 2 && e.timeStamp - samples[0].t > 90) samples.shift();
    const s0 = samples[0];
    const sdt = Math.max(10, e.timeStamp - s0.t);
    P.vx = ((e.clientX - s0.x) / sdt) * 1000;
    P.vy = ((e.clientY - s0.y) / sdt) * 1000;
    P.x = d.bx + rbs(dx, 70);
    const yy = d.by + dy;
    if (lgPending) {
      if (yy > SLACK * 0.4) arm();
      if (yy <= SLACK) {
        P.y = yy < 0 ? -rb(-yy, 28) : yy;
        P.cv = 0;
      } else {
        const ex = yy - SLACK;
        const st = rb(ex, 22);
        P.y = SLACK + st;
        P.cv = ex - st;
      }
      const rdy = P.cv > OPEN;
      if (rdy !== P.ready) {
        P.ready = rdy;
        lg.classList.toggle('ready', rdy);
        buzz(rdy ? 14 : 6);
      }
    } else P.y = rbs(yy, yy > 0 ? 80 : 28);
    P.touch = performance.now();
  });
  const release = () => {
    const d = P.drag;
    if (!d) return;
    P.drag = null;
    lg.classList.remove('pulling');
    if (!d.moved) {
      P.kick(0, 0, (Math.random() < 0.5 ? -1 : 1) * 1.8);
      return;
    }
    if (lgPending && (P.cv > OPEN || (P.vy > 650 && P.cv > 14))) {
      P.commit(P.vy);
      return;
    }
    if (P.cv > 0) {
      P.vc = Math.min(0, P.vy) * 0.4;
      P.vy = 0;
    }
    P.ready = false;
    lg.classList.remove('ready');
    wake();
  };
  hang.addEventListener('pointerup', release);
  hang.addEventListener('pointercancel', release);
  hang.addEventListener('keydown', (e) => {
    if (e.target.closest('button')) return;
    if (lgPending && (e.key === 'ArrowDown' || e.key === 'Enter')) P.commit();
  });

  /* Até a pessoa mexer, o crachá dá um puxãozinho sozinho para mostrar que dá para puxar. */
  const nudge = setInterval(() => {
    if (!el.isConnected) {
      clearInterval(nudge);
      return;
    }
    const now = performance.now();
    if (lgPending && !P.drag && !P.going && now - P.touch > 2600 && now - P.filledAt > 1500) P.kick(0, 520, 0, 0);
  }, 2800);
  new ResizeObserver(() => wake(50)).observe(hang);
  wake(reduce ? 50 : 400);
}
/* Entrou: o cartão vira e mostra o crachá preenchido. */
function lgFilled(prof) {
  if (API && irParaDestino()) return;
  prof.officialName = prof.officialName || prof.name;
  Object.assign(prof, profileLocal(prof.id));
  applyProfile(prof);
  lgPending = prof;
  const lg = $('.login');
  if (!lg) return;
  $('.bx-face.filled', lg).innerHTML = badgeFace(prof);
  $('.lx-card', lg).removeAttribute('aria-hidden');
  $('.bx-face.blank', lg).setAttribute('aria-hidden', 'true');
  $('[data-live="hello"]', lg).textContent = `Tudo certo, ${prof.first}!`;
  lg.classList.add('filled');
  buzz([14, 40, 14]);
  if (lgPhys) {
    lgPhys.filledAt = performance.now();
    lgPhys.kick(0, 0, 1.3, 1400);
  }
  setTimeout(() => $('[data-act="lgenter"]', lg)?.focus({ preventScroll: true }), 700);
  /* Quem chegou pelo QR da porta já é credenciado: mostra o crachá e entra sem pedir outro toque. */
  if (API && localStorage.getItem('etal-qr')) setTimeout(lgOpenApp, 1100);
}
/* A tela de entrada desce e o app aparece por trás. */
function lgOpenApp() {
  if (lgPending && lgPhys) lgPhys.commit(0);
}
function lgShake(msg) {
  lgPhys?.kick(950, 0, 0.6);
  buzz(40);
  const s = $('[data-live="state"]');
  if (s) s.textContent = msg || 'Confira os dados abaixo';
}
/* Conta de visitante: só o necessário para o crachá e o certificado. */
function guestProfile(f) {
  const name = f.name.replace(/\s+/g, ' ').trim();
  const parts = name.split(' ');
  const kind = (GUEST_KINDS.find(([v]) => v === f.kind) || GUEST_KINDS[0])[1];
  let h = 0;
  for (const ch of f.email.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return {
    name,
    first: parts[0],
    initials: (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : parts[0][1] || '')).toUpperCase(),
    course: 'Visitante',
    courseFull: `Visitante · ${kind}${f.inst ? ` · ${f.inst}` : ''}`,
    year: kind,
    campus: f.city,
    id: `VIS${String(h % 1000000).padStart(6, '0')}`,
    email: f.email,
    institution: f.inst || '',
    source: 'visitante',
    photo: null,
  };
}

function badge() {
  const ok = !!S.credAt;
  const pinsSvg =
    '<svg class="pins" viewBox="0 0 60 20" aria-hidden="true"><path d="M8 20V9M30 20V9M52 20V9"/><circle cx="8" cy="5.500" r="3.400"/><circle cx="30" cy="5.500" r="3.400"/><circle cx="52" cy="5.500" r="3.400"/></svg>';
  return `<section class="badge st" ${st(0)}>
      <div class="flip ${S.flipSeen ? '' : 'hint'}" data-act="flip" role="button" tabindex="0" aria-label="Virar crachá. Toque duas vezes para abrir Meu QR">
        <div class="flip-in">
          <div class="face front">
            <div class="b-top"><span class="b-mark">${mark('mark xs')}${esc(M.app.palavra)}</span>${pinsSvg}</div>
            <div class="b-id">${meAv('av')}<span class="b-name"><strong>${esc(D.person.name)}${nadicSelo(souBolsista())}</strong><span>${esc(D.person.course)}</span><small>${esc([D.person.year, D.person.campus].filter(Boolean).join(' · '))}</small></span></div>
            <span class="flip-tip">${ic('qr')}Dois toques: Meu QR</span>
          </div>
          <div class="face back">
            <div class="back-qr ${ok ? '' : 'locked-qr'}">${qrPerfil()}${ok ? '' : `<i>${ic('lock')}</i>`}</div>
            <div class="back-tx"><b>${ok ? 'Seu código' : 'Código bloqueado'}</b><span>${ok ? 'Mostre quando a organização pedir.' : 'Libera depois da leitura na recepção.'}</span><small>${esc(D.person.id)}</small></div>
          </div>
        </div>
      </div>
      ${
        ok
          ? `<button class="b-strip ok" data-go="credential">${ic('check', 'i dot')}<span><b>Credenciamento confirmado</b><small>Entrada às ${S.credAt} na recepção</small></span>${ic('chev')}</button>`
          : `<button class="b-strip pend" data-act="scan">${ic('qr', 'i dot')}<span><b>Credenciamento pendente</b><small>Leia o QR da recepção</small></span>${ic('chev')}</button>`
      }
    </section>`;
}
