/* app/25-acoes-lembretes-e-pwa.js · ações de lembretes e pwa.
   Parte do app.js: os arquivos de prototipo/app/ rodam juntos, na ordem dos números, no mesmo escopo
   (scripts/app/montar-app.mjs). */
ACOES['remind'] = (el, e, a) => {
  const id = el.dataset.id;
  const on = !S.reminders.has(id);
  const x = byId(id);
  if (on) {
    S.reminders.add(id);
    medir('lembrete_ativado', { atividade: id });
  } else {
    S.reminders.delete(id);
    remFired.delete(id);
  }
  prefs.set(REM_KEY, JSON.stringify([...S.reminders]));
  if (on)
    askNotify().then(() => {
      rerender();
      toast(`Lembrete às ${hhmm(toMin(x.time) - LEAD)} de ${dayOf(x.day).week.toLowerCase()}, ${x.day}`);
      checkReminders();
    });
  else {
    rerender();
    toast('Lembrete desligado');
  }
};

ACOES['remindtest'] = (el, e, a) => {
  deliver(byId(el.dataset.id), true);
};

ACOES['install'] = (el, e, a) => {
  installApp();
};

ACOES['instalar-fechar'] = (el, e, a) => {
  prefs.set('etal-instalar-oculto', '1');
  el.closest('.instalar')?.remove();
  toast('Dá para instalar depois em Perfil');
};

/* Atualizar: tela de carregamento na hora e a página recarrega com a versão nova. Se o aviso da troca de versão não
   chegar (a versão nova já assumiu noutra aba, ou foi descartada), em 4 s a cópia antiga do app sai do aparelho e a
   página recarrega pela rede: o botão nunca fica sem efeito. */
ACOES['update'] = (el, e, a) => {
  if (PWA.updating) return;
  PWA.updating = true;
  atualizandoTela();
  const recarregarDoZero = async () => {
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      await reg?.update();
      const ks = await caches.keys();
      await Promise.all(ks.filter((k) => k.startsWith('etal-app-')).map((k) => caches.delete(k)));
    } catch (_) {
      /* segue para o recarregamento */
    }
    location.reload();
  };
  setTimeout(recarregarDoZero, 4000);
  if (PWA.waiting && PWA.waiting.state !== 'redundant') PWA.waiting.postMessage({ type: 'skip' });
  else recarregarDoZero();
};
function atualizandoTela() {
  if ($('.atualizando')) return;
  const t = document.createElement('div');
  t.className = 'atualizando';
  t.setAttribute('role', 'status');
  t.innerHTML = `${mark('mark')}<i class="spin"></i><b>Atualizando o app…</b><small>Leva só alguns segundos.</small>`;
  (document.getElementById('device') || document.body).appendChild(t);
}
