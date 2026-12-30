/* Datas em pt-BR e cor do evento (com texto legível em cima dela). */
const d0 = (iso) => new Date(`${iso}T12:00:00`);
const f = (o) => new Intl.DateTimeFormat('pt-BR', o);
export const hoje = () => {
  const t = new Date();
  return [t.getFullYear(), t.getMonth() + 1, t.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
};
export const dias = (a, b) => Math.round((d0(b) - d0(a)) / 864e5);
export const somaDias = (iso, n) => {
  const d = d0(iso);
  d.setDate(d.getDate() + n);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
};
export const mesCurto = (iso) => f({ month: 'short' }).format(d0(iso)).replace('.', '');
export const diaDe = (iso) => +iso.slice(8, 10);
export const semana = (iso, longo) =>
  f({ weekday: longo ? 'long' : 'short' })
    .format(d0(iso))
    .replace('.', '');
export const dataLonga = (iso) => f({ weekday: 'long', day: 'numeric', month: 'long' }).format(d0(iso));
export const quando = (s) =>
  s ? f({ day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(s)) : '';
export function periodo(a, b, ano = true) {
  const mes = (x) => f({ month: 'long' }).format(d0(x));
  const fim = ano ? ` de ${b.slice(0, 4)}` : '';
  if (a === b) return `${diaDe(a)} de ${mes(a)}${fim}`;
  if (a.slice(0, 7) === b.slice(0, 7))
    return `${diaDe(a)} ${dias(a, b) === 1 ? 'e' : 'a'} ${diaDe(b)} de ${mes(b)}${fim}`;
  return `${diaDe(a)} de ${mes(a)} a ${diaDe(b)} de ${mes(b)}${fim}`;
}
export const listaDias = (a, b) => Array.from({ length: Math.min(dias(a, b), 60) + 1 }, (_, i) => somaDias(a, i));
export const conta = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/* ---------- cor do evento: texto legível em cima dela ---------- */
const luz = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contraste = (a, b) => {
  const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
export const corValida = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : '#22386f');
export const tinta = (c) => (contraste(corValida(c), '#ffffff') >= 4.5 ? '#ffffff' : '#141b2b');


