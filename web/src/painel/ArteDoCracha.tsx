import { useEffect, useRef, useState } from 'react';
import { Download, FileDown, ImageUp, PencilRuler, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Arte } from '@/components/CrachaVivo';
import { mensagem } from '@/lib/api';
import { baixarModelo, exportar, lerArte } from '@/lib/arquivosCracha';
import { useEvento } from './App';

export function ArteDoCracha({ arte, mudar, enviando }: { arte: Arte; mudar: (url: string) => void; enviando: (valor: boolean) => void }) {
  const { ev, evento } = useEvento();
  const [erro, setErro] = useState('');
  const [etapa, setEtapa] = useState('');
  const [gerando, setGerando] = useState(false);
  const controle = useRef<AbortController | null>(null);
  useEffect(() => () => controle.current?.abort(), []);
  const fazer = async (acao: (sinal: AbortSignal) => Promise<void>, grafica = false) => {
    const c = new AbortController();
    controle.current = c;
    setErro(''); setEtapa('Preparando arquivo'); setGerando(grafica);
    try { await acao(c.signal); }
    catch (x) { if (!c.signal.aborted) setErro(mensagem(x)); }
    finally { setGerando(false); setEtapa(''); }
  };
  const enviar = async (arquivo: File) => {
    enviando(true);
    await fazer(async () => {
      setEtapa('Lendo a arte');
      const dados = await lerArte(arquivo);
      setEtapa('Enviando a arte');
      mudar((await ev.post<{ url: string }>('/org/configuracoes/imagem', { dados })).url);
    });
    enviando(false);
  };
  const pdf = (todos: boolean) => fazer((sinal) => exportar(ev, evento, arte, todos, setEtapa, sinal), true);
  const icone = 'grid size-10 shrink-0 place-items-center rounded-full bg-white text-(--ev-forte) shadow-sm';
  return <section className="border-t pt-4">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-1">
      <h3 className="text-xl">Arte do crachá</h3>
      {arte.fundo && <Button type="button" variant="ghost" disabled={!!etapa} onClick={() => mudar('')}><RotateCcw />Voltar ao padrão</Button>}
    </div>
    <fieldset disabled={!!etapa} className="min-w-0">
      <ol className="grid gap-3 rounded-3xl bg-secondary/60 p-4 text-[15px] font-semibold">
        <li className="flex flex-wrap items-center gap-2"><span className={icone}><Download aria-hidden size={19} /></span>Baixar modelo
          <span className="ml-auto flex gap-1">{(['png','pdf'] as const).map((tipo) => <Button type="button" key={tipo} variant="outline" aria-label={`Baixar modelo em ${tipo.toUpperCase()}`} className="rounded-full bg-white px-3" onClick={() => fazer(() => baixarModelo(tipo))}>{tipo.toUpperCase()}</Button>)}</span></li>
        <li className="flex items-center gap-2"><span className={icone}><PencilRuler aria-hidden size={19} /></span>Desenhar<span className="ml-auto text-sm font-medium text-muted-foreground">1024 × 1440 px</span></li>
        <li className="flex flex-wrap items-center gap-2">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-ev px-4 text-ev-tinta outline-ring focus-within:outline-3"><ImageUp aria-hidden size={19} />Enviar arte<input className="sr-only" type="file" accept="image/png,image/jpeg,application/pdf" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) enviar(f); }} /></label>
          <span className="ml-auto text-sm font-medium text-muted-foreground">PNG, JPG ou 1ª página do PDF</span>
        </li>
      </ol>
      <h3 className="mt-5 text-lg">PDF para a gráfica</h3>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="h-11 rounded-full bg-white" onClick={() => pdf(false)}><FileDown />Em branco</Button>
        <Button type="button" variant="outline" className="h-11 rounded-full bg-white" onClick={() => pdf(true)}><FileDown />Inscritos confirmados</Button>
      </div>
    </fieldset>
    <div className="flex items-center justify-between"><span role="status" className="mt-2 font-medium">{etapa}</span>{gerando && <Button type="button" variant="ghost" onClick={() => controle.current?.abort()}>Cancelar</Button>}</div>
    <p role="alert" className="text-destructive empty:hidden">{erro}</p>
  </section>;
}
