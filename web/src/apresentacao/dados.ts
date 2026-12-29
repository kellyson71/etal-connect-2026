/* O nome e o endereço da plataforma ainda não foram decididos: trocar só aqui. */
export const PLATAFORMA = 'Connect';
export const DOMINIO = 'connect.exemplo';

export const EXEMPLO = 'Semana de Biologia';
export const TROCA_DO_QR = 15;

export const TINTAS = [
  ['Amarelo', '#ffc60a'],
  ['Laranja', '#ff6f1f'],
  ['Rosa', '#ff9cc2'],
  ['Vermelho', '#cf2417'],
  ['Azul', '#2546e8'],
  ['Verde', '#00704a'],
] as const;

export const imagem = (nome: string) => `${import.meta.env.BASE_URL}apresentacao/${nome}`;
export const limpo = (v: string) => v.replace(/\s+/g, ' ').trim();

export function enderecoDe(nome: string) {
  const slug = nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 40)
    .replace(/^-+|-+$/g, '');
  return slug.length < 3 ? 'seu-evento' : slug;
}

/* O que o crachá e a página sabem do evento em cada momento. */
export type Evento = { nome: string; slug: string; pessoa: string | null; hora: string | null };
