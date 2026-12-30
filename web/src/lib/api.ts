import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { tinta } from './datas';
import { corDeAcento, corDeTela } from '@/lib/cor';

export type Lugar = { lat: number; lon: number };
export type Entradas = { instituicoes: { sigla: string; nome: string; uf: string; sistema: 'suap' | 'sigaa' | 'cafe'; pronta: boolean; padrao: boolean }[]; google: boolean; microsoft: boolean };
export type Evento = {
  slug: string; nome: string; sigla: string; resumo: string; descricao: string; inicio: string; fim: string; horaInicio: string | null; horaFim: string | null; fuso: string; padrao: boolean;
  local: string; cidade: string; modalidade: 'presencial' | 'online' | 'hibrido'; linkOnline: string; cor: string; cor2?: string; logo: string | null; lugar?: Lugar | null;
  situacao: 'rascunho' | 'publicado' | 'encerrado'; fase: 'rascunho' | 'antes' | 'aovivo' | 'depois'; papel: 'dono' | 'organizacao' | 'monitor';
  url: string; urlCaminho: string; link?: 'subdominio' | 'caminho'; dominio: string | null; publicacaoPedidaEm: string | null;
  faltas: { campo: string; texto: string }[]; numeros: { inscritos: number; credenciados: number; atividades: number };
};
export type Etiqueta = { opcao: string; texto: string; cor: string; logo?: string };
export type Pergunta = { etiquetas?: Etiqueta[]; id: string; rotulo: string; ajuda: string; tipo: string; obrigatoria: boolean; opcoes: string[] };
export type Material = { kind: string; name: string; url?: string | null; meta?: string; file?: string; mime?: string };
export type Atividade = {
  role?: string | null; speakerPhoto?: string; cover?: string; learn?: string[]; requirements?: string;
  guests?: { name: string; role?: string; initials?: string; speakerPhoto?: string }[];
  materials?: Material[];
  id: string; title: string; short: string; type: string; date: string; time: string; end: string; room: string | null; speaker: string | null;
  seats?: number | null; taken: number; description: string | null;
  inscricao?: { aberta?: boolean; vagas?: number | null; ocupadas?: number; grupo?: string | null; perguntas?: Pergunta[] } | null;
};
/** Na inscrição vale a lotação do formulário. A agenda também conta quem só salvou a atividade. */
export function vagasDaAtividade(a: Atividade): Atividade {
  const i = a.inscricao;
  if (!i?.aberta) return a;
  return { ...a, seats: i.vagas === undefined ? a.seats : i.vagas, taken: i.ocupadas ?? a.taken };
}
export type Inscrito = {
  pessoa: { id: number; nome: string; email: string | null; matricula: string | null; curso: string | null; instituicao: string | null } & Partial<Record<Campo, string | number | null>>;
  foto?: string | null; situacao: string | null; inscritoEm: string | null; credenciadoEm: string | null; trocaSenha?: boolean; atividades: string[]; respostas: Record<string, unknown>;
};
export type Campo = 'email' | 'telefone' | 'idade' | 'nascimento' | 'nacionalidade' | 'cidade' | 'genero' | 'escolaridade' | 'matricula' | 'curso' | 'instituicao';
export type Campos = Record<Campo, boolean>;
export type DadosDaPessoa = Partial<Record<keyof Campos, string | null>>;
export type FormInscricao = {
  campos?: Campos;
  /** agenda: direto no app; app: por formulário. */
  modo: 'agenda' | 'app' | 'externa' | 'livre'; link: string; abre: string | null; fecha: string | null; vagas: number | null;
  espera: boolean; aprovacao: boolean; perguntas: Pergunta[]; mensagem: string;
};
export type Plataforma = { nome: string; dominioBase: string | null; podeCriar: boolean; podePublicar: boolean; administra: boolean; pessoa: Conta | null };
export type Conta = { id: number; nome: string; email: string | null; foto: string | null; matricula: string | null; curso: string | null; instituicao: string | null; cidade: string | null; cor?: string | null; daInstituicao: boolean };
/** Endereço da foto da conta, que mora na API da plataforma. */
export const fotoDaConta = (c?: { foto: string | null } | null) => (!c?.foto ? '' : c.foto.startsWith('/api/') ? base + c.foto : new URL(c.foto, document.baseURI).href);

declare global {
  interface Window { ETAL_CONFIG?: { api: string | null } }
}
const cfg = window.ETAL_CONFIG;
/** Só é exemplo quando o config.js diz que não há API. Se o arquivo não carregou (rede caiu), as páginas tentam a
    API da mesma origem: melhor um erro visível do que alguém editar dados de mentira achando que são os dele. */
export const EXEMPLO = cfg ? cfg.api == null : import.meta.env.DEV;
// Dentro de /e/<slug>/ o config.js já traz o prefixo do evento. Aqui cada chamada diz de que evento é.
const base = String(cfg?.api || '').replace(/(\/e\/[a-z0-9-]+)?\/?$/, '');

export class ErroApi extends Error {
  constructor(texto: string, public status: number) { super(texto); }
}

async function pedir<T>(caminho: string, metodo = 'GET', corpo?: unknown): Promise<T> {
  if (EXEMPLO) {
    const { responder } = await import('./exemplo.js');
    return responder(caminho, metodo, corpo === undefined ? undefined : structuredClone(corpo)) as Promise<T>;
  }
  let r: Response;
  try {
    r = await fetch(base + caminho, {
      method: metodo, credentials: 'include',
      headers: corpo === undefined || corpo instanceof Blob ? {} : { 'Content-Type': 'application/json' },
      body: corpo instanceof Blob ? corpo : corpo === undefined ? undefined : JSON.stringify(corpo),
    });
  } catch {
    throw new ErroApi('Sem conexão com o servidor. O que você digitou continua aqui.', 0);
  }
  const j = await r.json().catch(() => null);
  if (r.ok) return j as T;
  const d = j?.detail;
  throw new ErroApi(
    typeof d === 'string' ? d : Array.isArray(d) ? d.map((x) => String(x.msg || '').replace(/^Value error, /, '')).join(' ') : d?.texto || 'O servidor não conseguiu fazer isso agora.',
    r.status,
  );
}
const metodos = (pre: string) => ({
  get: <T,>(c: string) => pedir<T>(pre + c),
  post: <T,>(c: string, b: unknown = {}) => pedir<T>(pre + c, 'POST', b),
  put: <T,>(c: string, b: unknown) => pedir<T>(pre + c, 'PUT', b),
  patch: <T,>(c: string, b: unknown) => pedir<T>(pre + c, 'PATCH', b),
  del: <T,>(c: string) => pedir<T>(pre + c, 'DELETE'),
  url: (c: string) => base + pre + c,
});
export type Api = ReturnType<typeof metodos>;
export const api = metodos('/api');
export async function programacao(ev: Api) {
  const { sessions } = await ev.get<{ sessions: Atividade[] }>('/programacao');
  return sessions.map(vagasDaAtividade);
}
export const doEvento = (slug: string) => metodos(`/e/${slug}/api`);
export const mensagem = (x: unknown) => (x instanceof Error ? x.message : 'Algo deu errado.');

/** Busca com recarga; resposta antiga nunca passa por cima da nova. */
export function useDados<T>(buscar: () => Promise<T>, deps: unknown[]) {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState<ErroApi | null>(null);
  const vez = useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fn = useCallback(buscar, deps);
  const recarregar = useCallback(async () => {
    const eu = ++vez.current;
    try {
      const d = await fn();
      if (eu === vez.current) { setDados(d); setErro(null); }
    } catch (x) {
      if (eu === vez.current) setErro(x as ErroApi);
    }
  }, [fn]);
  useEffect(() => { recarregar(); return () => { vez.current++; }; }, [recarregar]);
  return { dados, erro, recarregar, setDados };
}

/** Sem secundária, vale a principal. */
export const corVars = (c?: string | null, c2?: string | null) => ({ '--ev': corDeTela(c), '--ev2': c2 ? corDeAcento(c2) : corDeTela(c), '--ev-tinta': '#ffffff', '--ev-forte': 'color-mix(in oklab, var(--ev) 78%, #141b2b)' }) as CSSProperties;
export const enderecoCurto = (u: string) => u.replace(/^https?:\/\//, '').replace(/\/$/, '');
/** Ferramentas que ainda moram no painel anterior, abertas já no evento certo. */
export const ferramenta = (e: Evento, secao: string) => `${EXEMPLO ? '' : e.urlCaminho}admin.html#${secao}`;

/** A inscrição acontece aqui, na agenda do app ou por formulário. */
export const inscreveAqui = (modo: FormInscricao['modo']) => modo === 'agenda' || modo === 'app';

/** Quase toda atividade pede inscrição. Nestas, todo mundo entra. */
export const costumaPedirInscricao = (tipo: string) => !['Intervalo', 'Abertura', 'Encerramento'].includes(tipo);
