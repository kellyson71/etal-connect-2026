import type { CSSProperties } from 'react';

/* O nome da plataforma ainda não foi decidido: trocar só aqui. */
export const PLATAFORMA = 'Connect';
export const imagem = (nome: string) => `${import.meta.env.BASE_URL}apresentacao/${nome}`;

/* Eventos de tipos bem diferentes; o crachá e a página trocam de cor junto. */
export const EVENTOS = [
  { nome: 'ETAL', conta: 'suap', logo: imagem('etal.webp'), data: '26 a 28 nov', cor: '#23397a', cores: ['#2c4899', '#142453'], fita: '#58a82a', onde: 'IFRN · Pau dos Ferros' },
  { nome: 'Go!RN', conta: 'microsoft', logo: imagem('gorn.svg'), data: '18 e 19 set', cor: '#a3155f', cores: ['#fb37a2', '#fbc752'], fita: '#17111c', onde: 'Centro de Convenções de Natal' },
  { nome: 'ECOP', conta: 'sigaa', logo: imagem('ecop.webp'), data: '18 a 20 mai', cor: '#4a1fd6', cores: ['#6316ef', '#169fee'], fita: '#0f1b4d', onde: 'UFERSA · Pau dos Ferros' },
  { nome: 'Python Nordeste', conta: 'google', logo: imagem('python-nordeste.svg'), data: '13 a 15 ago', cor: '#2b3692', cores: ['#3a48b8', '#1d2566'], fita: '#f7aa1c', onde: 'Estácio Via Corpvs · Fortaleza' },
  { nome: 'FLISOL', conta: 'cafe', logo: imagem('flisol.webp'), data: '18 abr', cor: '#c2570c', cores: ['#cf5f10', '#8f3205'], fita: '#1b1b1f', onde: 'IFRN · Natal-Central' },
] as const;

/* Quem deu minicurso no ETAL, com foto autorizada para a divulgação. Instituição, e-mail e matrícula são de exemplo. */
const foto = (n: string) => imagem(`pessoas/${n}.webp`);
export const PESSOAS = [
  { nome: 'Beatriz Soares', foto: foto('beatriz-soares') }, { nome: 'João Manoel', foto: foto('joao-manoel') }, { nome: 'Hian Sebasthian', foto: foto('hian-sebasthian') }, { nome: 'Lucas Nunes', foto: foto('lucas-nunes') },
  { nome: 'Adryan Erik', foto: foto('adryan-erik') }, { nome: 'Kellyson Raphael', foto: foto('kellyson-raphael') }, { nome: 'Jilcimar Fernandes', foto: foto('jilcimar-fernandes') }, { nome: 'Samuel Franklin', foto: foto('samuel-franklin') },
];

/* Só exemplos de tipos de evento, para a parede do fim. */
export const PAREDE: [string, string, string][] = [
  ['Semana de Química', '21 a 23 de maio', '#0b6b4c'], ['Jogos Internos', '9 a 13 de junho', '#b93a0c'], ['Mostra de Cinema', '4 de agosto', '#2b45c4'], ['Feira de Ciências', '12 de setembro', '#f2b705'],
  ['Congresso de Enfermagem', '3 a 5 de outubro', '#8a1c3b'], ['Hackathon', '18 e 19 de abril', '#1a1a1a'], ['Festival de Teatro', '27 de junho', '#c2255c'], ['Aula Inaugural', '2 de março', '#2f7dd1'],
  ['Encontro de Egressos', '30 de novembro', '#5b3a1e'], ['Olimpíada de Matemática', '16 de agosto', '#0f766e'], ['Semana da Agronomia', '7 a 10 de julho', '#4d7c0f'], ['Mostra de Extensão', '22 de outubro', '#d9480f'],
];

export type Conta = 'suap' | 'sigaa' | 'cafe' | 'google' | 'microsoft';
/* O que cada entrada entrega de verdade ao app (backend/app/rotas/auth.py e entrada_externa.py). */
export const CONTAS: { id: Conta; quem: number; onde: string; campos: [string, string][]; nome: string; traz: string[]; nota: string }[] = [
  { id: 'suap', quem: 0, onde: 'Instituto Federal', campos: [['Matrícula', '20261044010032'], ['Campus', 'Pau dos Ferros'], ['E-mail', 'beatriz@instituto.edu.br']], nome: 'SUAP', traz: ['Nome', 'Foto', 'Matrícula', 'Campus', 'E-mail'], nota: 'A lista de presença ainda pode voltar para o SUAP.' },
  { id: 'sigaa', quem: 1, onde: 'Universidade Federal', campos: [['Matrícula', '2026010457'], ['E-mail', 'joao@universidade.edu.br']], nome: 'SIGAA', traz: ['Nome', 'Foto', 'Matrícula', 'E-mail'], nota: 'Funciona quando a universidade libera a API.' },
  { id: 'cafe', quem: 2, onde: 'Rede CAFe', campos: [['Vínculo', 'Aluno'], ['E-mail', 'hian@campus.edu.br']], nome: 'CAFe', traz: ['Nome', 'E-mail', 'Vínculo'], nota: 'Para instituições da federação da RNP.' },
  { id: 'google', quem: 3, onde: 'escola.edu.br', campos: [['E-mail', 'lucas@escola.edu.br'], ['Vínculo', 'Aluno']], nome: 'Google', traz: ['Nome', 'Foto', 'E-mail', 'Vínculo'], nota: 'O e-mail da instituição mostra quem é aluno e quem é servidor.' },
  { id: 'microsoft', quem: 4, onde: 'faculdade.edu.br', campos: [['E-mail', 'adryan@faculdade.edu.br'], ['Vínculo', 'Aluno']], nome: 'Microsoft', traz: ['Nome', 'E-mail', 'Vínculo'], nota: 'O e-mail da instituição mostra quem é aluno e quem é servidor.' },
];
export const cor = (c: string, extra?: Record<string, string>) => ({ '--c': c, ...extra }) as CSSProperties;
