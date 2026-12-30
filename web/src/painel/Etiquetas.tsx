import { Tag, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Etiqueta, Pergunta } from '@/lib/api';
import { corDeTela } from '@/lib/cor';
import { urlDaLogo } from '@/lib/marca';
import { useEvento } from './App';
import { EscolherLogo } from './Identidade';
import { Selo, type Selecao } from './PreviaPerfil';
import { Campo, entrada } from './pecas';

const deEscolha = (q: Pergunta) => q.tipo === 'escolha' || q.tipo === 'varias';
export function conferirEtiquetas(q: Pergunta) {
  if (!q.etiquetas?.length) return q;
  return { ...q, etiquetas: q.etiquetas.filter((e) => deEscolha(q) && q.opcoes.includes(e.opcao)) };
}

type Props = {
  perguntas: Pergunta[];
  escolha: Selecao | null;
  selecionar: (valor: Selecao) => void;
  atualizar: (alvo: Selecao, e?: Etiqueta) => void;
  enviarLogo: (alvo: Selecao, dados: string) => void;
  enviando: boolean;
};
export function Etiquetas({ perguntas, escolha, selecionar, atualizar, enviarLogo, enviando }: Props) {
  const { evento } = useEvento();
  const lista = perguntas.filter((q) => deEscolha(q) && q.opcoes.length);
  const q = lista.find((x) => x.id === escolha?.id) || lista.find((x) => x.etiquetas?.length) || lista[0];
  if (!q) return <section><h3 className="text-lg">Etiquetas do cartão</h3><p className="text-muted-foreground">Adicione uma pergunta de escolha.</p></section>;
  const opcao = escolha?.id === q.id && q.opcoes.includes(escolha.opcao) ? escolha.opcao : q.etiquetas?.[0]?.opcao || q.opcoes[0];
  const alvo = { id: q.id, opcao };
  const e = q.etiquetas?.find((x) => x.opcao === opcao);
  return <section className="grid gap-3 rounded-3xl bg-secondary/60 p-4 sm:p-5">
    <h3 className="text-lg">Etiquetas do cartão</h3>
    <Select value={q.id} onValueChange={(id) => {
      const nova = lista.find((x) => x.id === id)!;
      selecionar({ id, opcao: nova.etiquetas?.[0]?.opcao || nova.opcoes[0] });
    }}>
      <SelectTrigger aria-label="Pergunta da etiqueta" className="h-11! w-full min-w-0 bg-white text-base [&_span]:truncate"><SelectValue /></SelectTrigger>
      <SelectContent position="popper" className="max-w-[var(--radix-select-trigger-width)]">{lista.map((x) => <SelectItem key={x.id} value={x.id} className="whitespace-normal [overflow-wrap:anywhere]">{x.rotulo || 'Sua pergunta'}</SelectItem>)}</SelectContent>
    </Select>
    <div className="flex flex-wrap gap-2" role="group" aria-label="Opção da pergunta">
      {q.opcoes.map((o) => {
        const atual = q.etiquetas?.find((x) => x.opcao === o);
        return <button key={o} type="button" aria-pressed={o === opcao} onClick={() => selecionar({ id: q.id, opcao: o })}
          className="flex min-h-10 min-w-0 items-center gap-2 rounded-full bg-white px-3 text-left text-[15px] font-medium outline-ring hover:shadow-sm focus-visible:outline-3 aria-pressed:ring-2 aria-pressed:ring-ev">
          {atual && <Tag size={15} style={{ color: corDeTela(atual.cor) }} aria-label="Com etiqueta" />}<span className="truncate">{o}</span>
        </button>;
      })}
    </div>
    {e ? <div className="grid gap-3" key={JSON.stringify(alvo)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span aria-live="polite" className="min-w-0"><Selo e={e} /></span>
        <Button variant="ghost" type="button" onClick={() => atualizar(alvo)}><X />Tirar etiqueta</Button>
      </div>
      <div className="flex items-end gap-3">
        <Campo rotulo="Texto da etiqueta" className="flex-1"><Input className={entrada} value={e.texto} maxLength={24} onChange={(x) => atualizar(alvo, { ...e, texto: x.target.value })} /></Campo>
        <Campo rotulo="Cor"><input type="color" aria-label="Cor da etiqueta" className="block size-11 cursor-pointer rounded-xl bg-white p-1 outline-ring focus-visible:outline-3" value={e.cor} onChange={(x) => atualizar(alvo, { ...e, cor: corDeTela(x.target.value) })} /></Campo>
      </div>
      <details className="group min-w-0" open={!!e.logo || undefined}>
        <summary className="cursor-pointer rounded-lg py-2 font-medium outline-ring focus-visible:outline-3">Logo da etiqueta</summary>
        <fieldset disabled={enviando} className="min-w-0 [&_.size-24]:size-14 [&_.rounded-3xl]:flex-wrap">
          <EscolherLogo nome={e.texto || opcao} cor={e.cor} logo={urlDaLogo(e.logo, evento.slug)} escolher={(dados) => enviarLogo(alvo, dados)} tirar={() => atualizar(alvo, { ...e, logo: undefined })} />
        </fieldset>
      </details>
      {enviando && <span role="status">Enviando logo</span>}
    </div> : <Button className="h-11 justify-self-start rounded-full bg-ev px-5 text-ev-tinta" type="button" onClick={() => {
      selecionar(alvo); atualizar(alvo, { opcao, texto: opcao.slice(0,24), cor: corDeTela(evento.cor) });
    }}><Tag />Criar etiqueta</Button>}
  </section>;
}
