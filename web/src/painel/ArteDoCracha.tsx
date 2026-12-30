import { useEffect, useRef, useState } from 'react';
import { ChevronDown, FileDown, ImageUp, Scissors } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useFrentes, type Arte } from '@/components/CrachaVivo';
import type { Modelo } from '@/lib/arteCracha';
import { mensagem } from '@/lib/api';
import { baixarModelo, exportar, lerArte } from '@/lib/arquivosCracha';
import { useEvento } from './App';

const MODELOS: [Modelo, string][] = [['classico', 'Clássico'], ['cheio', 'Cor inteira'], ['limpo', 'Claro'], ['retrato', 'Foto grande']];
type Props = { arte: Arte; modelo: Modelo; minha: string; escolher: (m: Modelo) => void; enviada: (url: string) => void; enviando: (valor: boolean) => void };

export function ArteDoCracha({ arte, modelo, minha, escolher, enviada, enviando }: Props) {
  const { ev, evento } = useEvento();
  const [erro, setErro] = useState('');
  const [etapa, setEtapa] = useState('');
  const [gerando, setGerando] = useState(false);
  const [aberto, setAberto] = useState(false);
  const controle = useRef<AbortController | null>(null), arquivo = useRef<HTMLInputElement>(null);
  useEffect(() => () => controle.current?.abort(), []);
  const frentes = useFrentes([...MODELOS.map(([m]) => ({ ...arte, modelo: m, posicoes: null, fundo: '' })), ...(minha ? [{ ...arte, modelo: 'proprio' as const, fundo: minha }] : [])], 260);
  const fazer = async (acao: (sinal: AbortSignal) => Promise<void>, grafica = false) => {
    const c = new AbortController();
    controle.current = c;
    setErro(''); setEtapa('Preparando arquivo'); setGerando(grafica);
    try { await acao(c.signal); }
    catch (x) { if (!c.signal.aborted) setErro(mensagem(x)); }
    finally { setGerando(false); setEtapa(''); }
  };
  const enviar = async (f: File) => {
    enviando(true);
    await fazer(async () => {
      setEtapa('Lendo a arte');
      const dados = await lerArte(f);
      setEtapa('Enviando a arte');
      enviada((await ev.post<{ url: string }>('/org/configuracoes/imagem', { dados })).url);
    });
    enviando(false);
  };
  const pdf = (todos: boolean) => fazer((sinal) => exportar(ev, evento, arte, todos, setEtapa, sinal), true);
  const cartao = 'group grid gap-2 rounded-2xl p-1.5 text-center text-[15px] font-semibold outline-ring transition-colors hover:bg-secondary/60 focus-visible:outline-3 aria-checked:bg-[color-mix(in_srgb,var(--ev)_12%,white)]';
  const folha = 'aspect-[1024/1440] w-full rounded-xl shadow-[0_10px_22px_-14px_#0f1c4099,0_0_0_1px_#0f1c4014] transition-transform duration-300 group-aria-checked:shadow-[0_0_0_3px_var(--ev)] motion-safe:group-hover:-translate-y-0.5';
  const usado = modelo === 'proprio' ? 4 : MODELOS.findIndex(([m]) => m === modelo);
  return <section>
    <h3 id="modelos" className="mb-3 text-[15px] font-semibold">Crachá</h3>
    <fieldset disabled={!!etapa} className="min-w-0">
      <div className="flex items-center gap-4 rounded-3xl p-3 shadow-[inset_0_0_0_1px_#e3e7ee]">
        {frentes[usado] ? <img src={frentes[usado]} alt="" className="w-16 rounded-lg shadow-[0_8px_18px_-12px_#0f1c4099,0_0_0_1px_#0f1c4014]" /> : <span className="aspect-[1024/1440] w-16 rounded-lg bg-secondary" />}
        <b className="min-w-0 flex-1 text-lg font-semibold">{modelo === 'proprio' ? 'O seu' : MODELOS[usado][1]}</b>
        <Button type="button" variant="secondary" aria-expanded={aberto} aria-controls="outros-modelos" className="h-12 rounded-full px-5 text-base font-semibold" onClick={() => setAberto(!aberto)}>{aberto ? 'Fechar' : <span>Outros<span className="max-sm:sr-only"> modelos</span></span>}<ChevronDown className={aberto ? 'rotate-180 transition-transform' : 'transition-transform'} /></Button>
      </div>
      <div id="outros-modelos" hidden={!aberto} className="mt-3">
      <div role="radiogroup" aria-labelledby="modelos" className="grid grid-cols-5 gap-1.5 max-sm:grid-cols-3">
        {MODELOS.map(([m, t], i) => <button key={m} type="button" role="radio" aria-checked={modelo === m} onClick={() => escolher(m)} className={cartao}>{frentes[i] ? <img src={frentes[i]} alt="" className={folha} /> : <span className={`${folha} bg-secondary`} />}{t}</button>)}
        <button type="button" role="radio" aria-checked={modelo === 'proprio'} onClick={() => (minha ? escolher('proprio') : arquivo.current?.click())} className={cartao}>
          {minha && frentes[4] ? <img src={frentes[4]} alt="" className={folha} /> : <span className="grid aspect-[1024/1440] w-full place-items-center rounded-xl border-2 border-dashed border-[#a9b4c8] text-(--ev-forte)"><ImageUp aria-hidden className="size-7" /></span>}O seu</button>
      </div>
      </div>
      <input ref={arquivo} className="sr-only" tabIndex={-1} aria-label="Enviar a arte do crachá" type="file" accept="image/png,image/jpeg,application/pdf" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) enviar(f); }} />
      {(aberto || modelo === 'proprio') && <div className="mt-4 flex flex-wrap items-center gap-2">
        {([['png', 'Recorte em PNG'], ['pdf', 'Em PDF']] as const).map(([tipo, t]) => <Button type="button" key={tipo} variant="outline" className="h-11 rounded-full bg-white" onClick={() => fazer(() => baixarModelo(tipo))}><Scissors />{t}</Button>)}
        {minha && <Button type="button" variant="outline" className="h-11 rounded-full bg-white" onClick={() => arquivo.current?.click()}><ImageUp />Trocar a arte</Button>}
      </div>}
      <h3 className="mt-6 mb-2 text-[15px] font-semibold">PDF para a gráfica</h3>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="h-11 rounded-full bg-white" onClick={() => pdf(false)}><FileDown />Em branco</Button>
        <Button type="button" variant="outline" className="h-11 rounded-full bg-white" onClick={() => pdf(true)}><FileDown />Inscritos confirmados</Button>
      </div>
    </fieldset>
    <div className="flex items-center justify-between"><span role="status" className="mt-2 font-medium">{etapa}</span>{gerando && <Button type="button" variant="ghost" onClick={() => controle.current?.abort()}>Cancelar</Button>}</div>
    <p role="alert" className="text-destructive empty:hidden">{erro}</p>
  </section>;
}
