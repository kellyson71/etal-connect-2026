import type { CSSProperties } from 'react';

/* O nome da plataforma ainda não foi decidido: trocar só aqui. */
export const PLATAFORMA = 'Connect';
export const imagem = (nome: string) => `${import.meta.env.BASE_URL}apresentacao/${nome}`;

/* Eventos de tipos bem diferentes: a página inteira assume a cor de cada um. */
export const EVENTOS = [
  { nome: 'Semana de Química', data: '21 a 23 de maio', cor: '#0b6b4c', fita: '#07432f', conta: 'suap', pessoa: 'Lívia Fernandes', campos: [['Matrícula', '20261044010032'], ['Campus', 'Pau dos Ferros']] },
  { nome: 'Jogos Internos', data: '9 a 13 de junho', cor: '#b93a0c', fita: '#7c2406', conta: 'google', pessoa: 'Caio Bezerra', campos: [['E-mail', 'caio@aluno.edu.br'], ['Vínculo', 'Aluno']] },
  { nome: 'Mostra de Cinema', data: '4 de agosto', cor: '#2b45c4', fita: '#1a2b85', conta: 'microsoft', pessoa: 'Marina Sales', campos: [['E-mail', 'marina@escola.edu.br'], ['Vínculo', 'Servidora']] },
] as const;

/* Só exemplos de tipos de evento, para a parede do fim. */
export const PAREDE: [string, string, string][] = [
  ['Semana de Química', '21 a 23 de maio', '#0b6b4c'], ['Jogos Internos', '9 a 13 de junho', '#b93a0c'], ['Mostra de Cinema', '4 de agosto', '#2b45c4'], ['Feira de Ciências', '12 de setembro', '#f2b705'],
  ['Congresso de Enfermagem', '3 a 5 de outubro', '#8a1c3b'], ['Hackathon', '18 e 19 de abril', '#1a1a1a'], ['Festival de Teatro', '27 de junho', '#c2255c'], ['Aula Inaugural', '2 de março', '#2f7dd1'],
  ['Encontro de Egressos', '30 de novembro', '#5b3a1e'], ['Olimpíada de Matemática', '16 de agosto', '#0f766e'], ['Semana da Agronomia', '7 a 10 de julho', '#4d7c0f'], ['Mostra de Extensão', '22 de outubro', '#d9480f'],
];

export type Conta = 'suap' | 'sigaa' | 'cafe' | 'google' | 'microsoft';
/* O que cada entrada entrega de verdade ao app (backend/app/rotas/auth.py e entrada_externa.py). */
export const CONTAS: { id: Conta; nome: string; traz: string[]; nota: string }[] = [
  { id: 'suap', nome: 'SUAP', traz: ['Nome', 'Foto', 'Matrícula', 'Campus', 'E-mail'], nota: 'A lista de presença ainda pode voltar para o SUAP.' },
  { id: 'sigaa', nome: 'SIGAA', traz: ['Nome', 'Foto', 'Matrícula', 'E-mail'], nota: 'Funciona quando a universidade libera a API.' },
  { id: 'cafe', nome: 'CAFe', traz: ['Nome', 'E-mail', 'Vínculo'], nota: 'Para instituições da federação da RNP.' },
  { id: 'google', nome: 'Google', traz: ['Nome', 'Foto', 'E-mail', 'Vínculo'], nota: 'O e-mail da instituição mostra quem é aluno e quem é servidor.' },
  { id: 'microsoft', nome: 'Microsoft', traz: ['Nome', 'E-mail', 'Vínculo'], nota: 'O e-mail da instituição mostra quem é aluno e quem é servidor.' },
];
export const cor = (c: string, extra?: Record<string, string>) => ({ '--c': c, ...extra }) as CSSProperties;
