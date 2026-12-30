/* As mesmas pessoas do painel de exemplo, inclusive nas páginas seguintes. */
import type { Api, Atividade, Inscrito } from '@/lib/api';

export async function pessoas(ev: Api) {
  const lista: Inscrito[] = [];
  for (let pagina = 1; ; pagina++) {
    const { itens, total } = await ev.get<{ itens: Inscrito[]; total: number }>(`/org/inscritos?pagina=${pagina}`);
    lista.push(...itens);
    if (!itens.length || lista.length >= total) return lista;
  }
}

const presencas = new Map<string, Set<number>>();
const chave = (ev: Api, atividade: string) => ev.url('/org/presenca-manual/') + atividade;
export async function resumoExemplo(ev: Api) {
  const lista = await pessoas(ev);
  const ativas = lista.filter((p) => p.situacao !== 'cancelada' && p.inscritoEm);
  const ultimas = ativas.sort((a, b) => b.inscritoEm!.localeCompare(a.inscritoEm!)).slice(0, 5)
    .map(({ pessoa, inscritoEm }) => ({ id: pessoa.id, nome: pessoa.nome, em: inscritoEm! }));
  const curva = await ev.get<{ dia: string; n: number }[]>('/org/inscritos/por-dia');
  const total = [...presencas].reduce((n, [k, ids]) => k.startsWith(chave(ev, '')) ? n + ids.size : n, 0);
  return { ultimas, curva, espera: lista.filter((p) => p.situacao === 'espera').length, presencas: total };
}

export async function lancarExemplo(ev: Api, atividade: string, assinaturas: number[], texto: string) {
  const lista = await pessoas(ev);
  const marcadas = presencas.get(chave(ev, atividade)) ?? new Set<number>();
  const resultado = { lancadas: [] as string[], ja_tinham: [] as string[], nao_encontradas: [] as string[] };
  const ids = new Set(assinaturas);
  for (const valor of new Set(texto.toLowerCase().split(/[\s,;]+/).filter(Boolean))) {
    const candidatas = lista.filter(({ pessoa }) => [pessoa.matricula, pessoa.email].some((x) => x?.toLowerCase() === valor));
    if (candidatas.length === 1) ids.add(candidatas[0].pessoa.id);
    else resultado.nao_encontradas.push(valor);
  }
  const selecionadas = lista.filter((x) => ids.has(x.pessoa.id));
  await Promise.all(selecionadas.filter((p) => !p.credenciadoEm).map((p) => ev.post('/org/credenciar/' + p.pessoa.id)));
  for (const { pessoa: p, credenciadoEm } of selecionadas) {
    const ja = atividade ? marcadas.has(p.id) : !!credenciadoEm;
    if (atividade) marcadas.add(p.id);
    (ja ? resultado.ja_tinham : resultado.lancadas).push(p.nome);
  }
  if (atividade) presencas.set(chave(ev, atividade), marcadas);
  return resultado;
}

export async function nomesExemplo(ev: Api, atividade: string) {
  return nomesDaFolha(await pessoas(ev), atividade);
}

export function nomesDaFolha(lista: Inscrito[], atividade: string) {
  return lista.filter((p) => p.situacao === 'confirmada' && (!atividade || p.atividades.includes(atividade)))
    .map(({ pessoa: p }) => ({ id: p.id, nome: p.nome, contato: p.matricula || p.email }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export async function baixarExemplo(ev: Api, as: Atividade[], arquivo: string) {
  const lista = await pessoas(ev);
  const linhas = arquivo === 'inscritos'
    ? [['Nome', 'Situação'], ...lista.map((p) => [p.pessoa.nome, p.situacao || ''])]
    : [['Nome', 'Atividade'], ...as.flatMap((a) => {
        const ids = presencas.get(chave(ev, a.id));
        return lista.filter((p) => ids?.has(p.pessoa.id)).map((p) => [p.pessoa.nome, a.title]);
      })];
  const celula = (v: string) => '"' + v.replace(/^[=+@-]/, "'$&").replaceAll('"', '""') + '"';
  const csv = linhas.map((l) => l.map(celula).join(';')).join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  link.download = arquivo + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
