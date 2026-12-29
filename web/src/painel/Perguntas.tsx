/* Editor de perguntas, o mesmo na inscrição do evento e na de cada atividade. */
import { ArrowDown, ArrowUp, Lock, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { Pergunta } from '@/lib/api';
import { Escolha, entrada } from './pecas';

const TIPOS: [string, string][] = [['texto', 'Resposta curta'], ['longo', 'Resposta longa'], ['escolha', 'Escolher uma'], ['varias', 'Escolher várias'], ['sim_nao', 'Sim ou não'], ['numero', 'Número'], ['telefone', 'Telefone']];
const temOpcoes = (t: string) => t === 'escolha' || t === 'varias';
const limpas = (o: string[]) => o.map((x) => x.trim()).filter(Boolean);

export function conferirPerguntas(ps: Pergunta[]) {
  return ps.map((p, i) => {
    const rotulo = p.rotulo.trim();
    if (!rotulo) throw new Error(`A pergunta ${i + 1} está sem texto.`);
    const opcoes = temOpcoes(p.tipo) ? limpas(p.opcoes) : [];
    if (temOpcoes(p.tipo) && opcoes.length < 2) throw new Error(`“${rotulo}” precisa de pelo menos duas opções.`);
    return { ...p, rotulo, ajuda: p.ajuda.trim(), opcoes };
  });
}

export function Perguntas({ titulo, fixas, lista, mudar }: { titulo: string; fixas?: string[]; lista: Pergunta[]; mudar: (l: Pergunta[]) => void }) {
  const troca = (i: number, d: Partial<Pergunta>) => mudar(lista.map((p, j) => (j === i ? { ...p, ...d } : p)));
  const move = (i: number, j: number) => { const l = [...lista]; [l[i], l[j]] = [l[j], l[i]]; mudar(l); };
  return (
    <section><h3 className="mb-3 text-lg">{titulo}</h3>
      {fixas && <ul className="mb-3 flex flex-wrap gap-2" aria-label="Já vêm da conta">{fixas.map((x) => <li key={x} className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-[15px] text-muted-foreground"><Lock className="size-3.5" aria-hidden />{x}</li>)}</ul>}
      <ol className="grid gap-3">{lista.map((p, i) => (
        <li key={p.id} className="rounded-2xl border bg-white p-3.5">
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_180px]"><Input autoFocus={!p.rotulo} value={p.rotulo} maxLength={200} placeholder="Escreva a pergunta" aria-label={`Pergunta ${i + 1}`} onChange={(e) => troca(i, { rotulo: e.target.value })} className={`${entrada} font-semibold`} /><Escolha rotulo="Tipo de resposta" valor={p.tipo} mudar={(tipo) => troca(i, { tipo })} opcoes={TIPOS} /></div>
          {temOpcoes(p.tipo) && <Textarea rows={Math.max(2, p.opcoes.length)} value={p.opcoes.join('\n')} placeholder="Uma opção por linha" aria-label="Opções, uma por linha" onChange={(e) => troca(i, { opcoes: e.target.value.split('\n') })} className="mt-2 bg-white text-base md:text-base" />}
          <Input value={p.ajuda} maxLength={300} placeholder="Explicação (opcional)" aria-label={`Explicação da pergunta ${i + 1}`} onChange={(e) => troca(i, { ajuda: e.target.value })} className="mt-2 border-transparent bg-transparent text-[15px] shadow-none" />
          <div className="mt-1 flex items-center justify-between pl-3"><label className="flex min-h-10 cursor-pointer items-center gap-2.5"><Checkbox checked={p.obrigatoria} onCheckedChange={(v) => troca(i, { obrigatoria: v === true })} className="size-5" />Obrigatória</label>
            <span className="flex"><Button type="button" variant="ghost" size="icon" disabled={!i} aria-label="Subir" onClick={() => move(i, i - 1)}><ArrowUp /></Button><Button type="button" variant="ghost" size="icon" disabled={i === lista.length - 1} aria-label="Descer" onClick={() => move(i, i + 1)}><ArrowDown /></Button><Button type="button" variant="ghost" size="icon" aria-label="Tirar pergunta" onClick={() => mudar(lista.filter((_, j) => j !== i))}><Trash2 /></Button></span></div>
        </li>))}</ol>
      <Button type="button" variant="outline" className="mt-3 bg-white" onClick={() => mudar([...lista, { id: `p${Date.now().toString(36)}`, rotulo: '', ajuda: '', tipo: 'texto', obrigatoria: false, opcoes: [] }])}><Plus />Adicionar pergunta</Button>
    </section>
  );
}
