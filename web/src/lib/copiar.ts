/** Copia o texto. Fora do HTTPS (o site aberto pelo IP da rede) o navegador não libera a área de transferência, então
 *  copia pela seleção. O campo fica junto do botão tocado, porque um diálogo aberto não deixa o foco sair dele. */
export async function copiarTexto(texto: string): Promise<boolean> {
  if (window.isSecureContext && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(texto);
      return true;
    } catch {
      /* sem permissão: tenta pela seleção */
    }
  }
  const foco = document.activeElement as HTMLElement | null;
  const campo = document.createElement('textarea');
  campo.value = texto;
  campo.readOnly = true;
  campo.setAttribute('aria-hidden', 'true');
  campo.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
  (foco?.closest('[role="dialog"], [role="alertdialog"]') || document.body).append(campo);
  campo.focus({ preventScroll: true });
  campo.select();
  let foi = false;
  try {
    foi = document.execCommand('copy');
  } catch {
    /* o navegador recusou */
  }
  campo.remove();
  foco?.focus({ preventScroll: true });
  return foi;
}
