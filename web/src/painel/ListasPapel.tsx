import { ClipboardCheck, Printer, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { EXEMPLO, mensagem, useDados, type Api, type Atividade, type Evento } from '@/lib/api';
import { conta, dataLonga, hoje, listaDias } from '@/lib/datas';
import { useEvento, useSujo } from './App';
import { Abrindo, Confirmar, Escolha, Falhou } from './pecas';

type Nome = { id: number; nome: string; contato: string | null };
type Resultado = { lancadas: string[]; ja_tinham: string[]; nao_encontradas: string[] };
const rotulos = { lancadas: 'Presenças lançadas', ja_tinham: 'Já tinham presença', nao_encontradas: 'Não encontramos' };
const nomes = async (ev: Api, id: string) => EXEMPLO
  ? (await import('./exemploPainel')).nomesExemplo(ev, id)
  : ev.get<Nome[]>('/org/listas-papel/inscritos' + (id ? '?atividade=' + encodeURIComponent(id) : ''));

/* Sem servidor, a folha usa os mesmos nomes do lançamento. O DOM escapa os valores. */
async function folhaLocal(ev: Api, e: Evento, dia: string, as: Atividade[], ids: string[]) {
  const doc = document.implementation.createHTMLDocument('Listas em papel');
  doc.documentElement.lang = 'pt-BR';
  const estilo = doc.createElement('style');
  estilo.textContent = `@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font:10pt system-ui;color:#141b2b}
    section{width:210mm;min-height:296mm;padding:12mm;background:white}section+section{break-before:page}
    header{border-bottom:2px solid;padding-bottom:3mm;font-weight:bold}h1{font-size:16pt}
    table{width:100%;table-layout:fixed;border-collapse:collapse}td,th{border:1px solid #999;height:10mm;padding:1mm;text-align:left;overflow-wrap:anywhere;font-size:9pt}
    td:first-child,th:first-child{width:7%}tr{break-inside:avoid}img{width:12mm;height:12mm;object-fit:contain;vertical-align:middle;margin-right:3mm}
    @media screen{body{background:#e9ecf1}section{margin:4mm auto}}`;
  doc.head.append(estilo);
  const { pessoas, nomesDaFolha } = await import('./exemploPainel');
  const inscritas = await pessoas(ev);
  for (const id of ids) {
    const a = as.find((x) => x.id === id);
    const lista = nomesDaFolha(inscritas, id);
    const total = Math.max(a ? a.seats || 0 : 60, lista.length + 15);
    for (let inicio = 0; inicio < total; inicio += 20) {
      const folha = doc.createElement('section');
      doc.body.append(folha);
      const criar = (tag: string, valor: string) => {
        const el = doc.createElement(tag);
        el.textContent = valor;
        folha.append(el);
        return el;
      };
      const cab = criar('header', e.nome + ' · Folha ' + (inicio / 20 + 1) + ' de ' + Math.ceil(total / 20));
      if (e.logo && /^(data:image\/|https:\/\/|\/api\/marca\/logo\/)/.test(e.logo)) {
        const logo = doc.createElement('img');
        logo.src = e.logo;
        logo.alt = '';
        cab.prepend(logo);
      }
      criar('h1', a?.title || 'Credenciamento');
      criar('p', [dataLonga(dia), a && a.time + ' às ' + a.end, a?.room, a?.speaker].filter(Boolean).join(' · '));
      const tabela = doc.createElement('table');
      folha.append(tabela);
      const cabecalho = tabela.createTHead().insertRow();
      for (const titulo of ['Nº', 'Nome', 'Matrícula ou e-mail', 'Assinatura']) {
        const th = doc.createElement('th');
        th.textContent = titulo;
        cabecalho.append(th);
      }
      const corpo = tabela.createTBody();
      for (let j = inicio; j < Math.min(total, inicio + 20); j++) {
        const linha = corpo.insertRow();
        for (const valor of [String(j + 1), lista[j]?.nome, lista[j]?.contato, '']) linha.insertCell().textContent = valor || '';
      }
    }
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}

function PreviaPapel({ dia, as, ids }: { dia: string; as: Atividade[]; ids: string[] }) {
  const { ev, evento } = useEvento();
  const quadro = useRef<HTMLIFrameElement>(null);
  const [pronta, setPronta] = useState(false);
  const [inteira, setInteira] = useState(true);
  const { dados, erro, recarregar } = useDados(async () => {
    if (EXEMPLO) return folhaLocal(ev, evento, dia, as, ids);
    const q = new URLSearchParams({ data: dia, credenciamento: String(ids.includes('')) });
    if (ids.includes('') || ids.length !== as.length) ids.filter(Boolean).forEach((id) => q.append('incluir', id));
    const r = await fetch(ev.url('/org/listas-papel?' + q), { credentials: 'include' });
    if (!r.ok || !r.headers.get('content-type')?.includes('text/html')) throw new Error('Não foi possível abrir as folhas.');
    return r.text();
  }, [ev, dia, ids]);
  useEffect(() => {
    const iframe = quadro.current;
    const doc = iframe?.contentDocument;
    if (!iframe || !doc || !pronta) return;
    const estilo = doc.createElement('style');
    doc.head.append(estilo);
    const ro = new ResizeObserver(() => {
      const escala = inteira ? Math.min(1, (iframe.clientWidth - 18) / (210 * 96 / 25.4)) : 1;
      estilo.textContent = `@media screen { body { zoom: ${escala} } }`;
    });
    ro.observe(iframe);
    return () => { ro.disconnect(); estilo.remove(); };
  }, [pronta, inteira]);
  if (erro) return <Falhou erro={erro} denovo={recarregar} />;
  if (!dados) return <Abrindo />;
  return <div className="min-w-0">
    <iframe ref={quadro} title="Prévia das folhas A4" sandbox="allow-same-origin allow-modals" srcDoc={dados}
      onLoad={() => setPronta(true)} className="h-[46dvh] w-full rounded-2xl bg-secondary focus-visible:outline-3 sm:h-[60dvh]" />
    <div className="mt-3 flex items-center justify-between gap-2">
      <Button variant="ghost" onClick={() => setInteira(!inteira)}>{inteira ? 'Ampliar' : 'Folha inteira'}</Button>
      <Button disabled={!pronta} onClick={() => quadro.current?.contentWindow?.print()} className="h-12 rounded-full px-6 text-base"><Printer />Imprimir</Button>
    </div>
  </div>;
}

function Imprimir({ dia, as }: { dia: string; as: Atividade[] }) {
  const opcoes = [{ id: '', title: 'Credenciamento', time: '' }, ...as];
  const [ids, setIds] = useState(() => as.length ? as.map((a) => a.id) : ['']);
  const todas = ids.length === opcoes.length;
  return <div className="grid gap-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]!">
    <fieldset className="min-w-0"><legend className="sr-only">Folhas para imprimir</legend>
      <button type="button" onClick={() => setIds(todas ? [] : opcoes.map((a) => a.id))} className="mb-1 min-h-10 rounded-lg font-medium text-(--ev-forte) hover:underline focus-visible:outline-3">{todas ? 'Desmarcar todas' : 'Selecionar todas'}</button>
      <div className="max-h-52 overflow-y-auto md:max-h-[51dvh]">{opcoes.map((a) => <label key={a.id} className="flex min-h-13 cursor-pointer items-center gap-3 border-t px-1 py-2">
        <Checkbox className="size-5" checked={ids.includes(a.id)} onCheckedChange={(v) => setIds(opcoes.filter((x) => x.id === a.id ? v : ids.includes(x.id)).map((x) => x.id))} />
        <span className="min-w-0 [overflow-wrap:anywhere]">{a.time && <b className="mr-2 text-sm tabular-nums">{a.time}</b>}{a.title}</span>
      </label>)}</div>
    </fieldset>
    {ids.length ? <PreviaPapel key={JSON.stringify(ids)} dia={dia} as={as} ids={ids} /> : <p role="status" className="self-center rounded-xl bg-secondary p-5">Selecione uma folha.</p>}
  </div>;
}

function Lancar({ as, sujo, ocupado }: { as: Atividade[]; sujo: (v: boolean) => void; ocupado: (v: boolean) => void }) {
  const { ev, recarregar } = useEvento();
  const [id, setId] = useState(as[0]?.id ?? '');
  const [marcas, setMarcas] = useState<number[]>([]);
  const [texto, setTexto] = useState('');
  const [busca, setBusca] = useState('');
  const [todos, setTodos] = useState(false);
  const [indo, setIndo] = useState(false);
  const [falha, setFalha] = useState('');
  const [res, setRes] = useState<Resultado | null>(null);
  const [proxima, setProxima] = useState<string | null>(null);
  const { dados, erro, recarregar: ler } = useDados(async () => {
    const lista = await nomes(ev, id);
    const ids = new Set(lista.map((p) => p.id));
    const demais = id && todos ? (await nomes(ev, '')).filter((p) => !ids.has(p.id)) : [];
    return { id, lista: [...lista, ...demais] };
  }, [ev, id, todos]);
  const resultado = useRef<HTMLDivElement>(null);
  const mudou = !!(marcas.length || texto.trim());
  useSujo(mudou && !indo);
  useEffect(() => { sujo(mudou); return () => sujo(false); }, [mudou, sujo]);
  useEffect(() => { if (res) resultado.current?.focus(); }, [res]);
  const trocar = (v: string) => {
    setTodos(false); setId(v); setTexto(''); setMarcas([]); setBusca(''); setRes(null); setFalha('');
  };
  const enviar = async () => {
    if (indo || !mudou) return;
    setIndo(true); ocupado(true); setFalha(''); setRes(null);
    try {
      const r = EXEMPLO ? await (await import('./exemploPainel')).lancarExemplo(ev, id, marcas, texto)
        : await ev.post<Resultado>('/org/presenca-manual', { atividade: id || null, assinaturas: marcas, pessoas: texto });
      setRes(r); setMarcas([]); setTexto(''); setBusca(''); recarregar();
    } catch (x) { setFalha(mensagem(x)); }
    finally { setIndo(false); ocupado(false); }
  };
  const lista = dados?.id === id ? dados.lista : null;
  const filtrada = lista?.filter((p) => (p.nome + ' ' + (p.contato || '')).toLowerCase().includes(busca.trim().toLowerCase()));
  return <div className="grid gap-4">
    <label className="grid gap-1 font-medium">Atividade
      <select value={id} disabled={indo} onChange={(x) => mudou ? setProxima(x.target.value) : trocar(x.target.value)} className="h-12 w-full min-w-0 rounded-xl border bg-white px-3 text-base focus-visible:outline-3">
        <option value="">Credenciamento</option>{as.map((a) => <option key={a.id} value={a.id}>{a.time} · {a.title}</option>)}
      </select>
    </label>
    <div className="grid items-start gap-5 md:grid-cols-2!">
      <div>{erro ? <Falhou erro={erro} denovo={ler} /> : !lista ? <Abrindo /> : !lista.length ? <p>Sem nomes na folha.</p> : <>
        <Input type="search" aria-label="Buscar por nome ou contato" placeholder="Buscar por nome ou contato" value={busca} onChange={(x) => setBusca(x.target.value)} className="mb-2 h-11" />
        <fieldset className="max-h-[32dvh] min-w-0 overflow-y-auto"><legend className="sr-only">Quem assinou</legend>
          {filtrada?.map((p) => <label key={p.id} className="flex min-h-13 cursor-pointer items-center gap-3 border-t px-1 py-2">
            <Checkbox disabled={indo} className="size-5" checked={marcas.includes(p.id)} onCheckedChange={(v) => setMarcas(v ? [...marcas, p.id] : marcas.filter((k) => k !== p.id))} />
            <span className="min-w-0 [overflow-wrap:anywhere]">{p.nome}<span className="block text-sm text-muted-foreground">{p.contato}</span></span>
          </label>)}
          {!filtrada?.length && <p role="status">Nenhum nome encontrado.</p>}
        </fieldset></>}
        {id && !todos && <Button variant="link" className="mt-1 px-1" onClick={() => setTodos(true)}>Incluir os demais inscritos</Button>}
      </div>
      <div className="grid gap-3">
        <label className="grid gap-2 font-medium">Quem escreveu à mão
          <Textarea value={texto} disabled={indo} rows={4} maxLength={60000} onChange={(x) => setTexto(x.target.value)} placeholder="Matrículas ou e-mails, um por linha" className="min-h-28 text-base" /></label>
        <p role="status" className="text-sm">{conta(marcas.length, 'assinatura marcada', 'assinaturas marcadas')}</p>
        <Button disabled={!mudou || indo} onClick={enviar} className="h-12 rounded-full text-base"><ClipboardCheck />{indo ? 'Lançando…' : 'Lançar presenças'}</Button>
        {falha && <p role="alert" className="text-destructive">{falha}</p>}
      </div>
    </div>
    {res && <div ref={resultado} role="status" tabIndex={-1} className="grid gap-3 rounded-2xl bg-secondary p-4 [overflow-wrap:anywhere]">
      {(Object.keys(rotulos) as (keyof Resultado)[]).map((k) => res[k].length > 0 && <div key={k}><h3 className={k === 'nao_encontradas' ? 'text-[#8a4b00]' : ''}>{rotulos[k]} ({res[k].length})</h3><p>{res[k].join(', ')}</p></div>)}
    </div>}
    <Confirmar aberto={proxima !== null} fechar={() => setProxima(null)} titulo="Trocar de atividade?" acao="Trocar" fazer={async () => trocar(proxima!)}>As marcações desta folha serão perdidas.</Confirmar>
  </div>;
}

export function ListasPapel({ as, children }: { as: Atividade[]; children: ReactElement }) {
  const { evento: e } = useEvento();
  const dias = [...new Set([...listaDias(e.inicio, e.fim), ...as.map((a) => a.date)])].sort();
  const [dia, setDia] = useState(dias.includes(hoje()) ? hoje() : dias[0]);
  const [aberto, setAberto] = useState(false);
  const [aba, setAba] = useState('imprimir');
  const [sujo, setSujo] = useState(false);
  const [indo, setIndo] = useState(false);
  const [sair, setSair] = useState<(() => void) | null>(null);
  const mudar = (fn: () => void) => { if (!indo) { if (sujo) setSair(() => fn); else fn(); } };
  const atividades = as.filter((a) => a.date === dia && a.type.toLowerCase() !== 'credenciamento');
  return <Dialog open={aberto} onOpenChange={(v) => mudar(() => setAberto(v))}>
    <DialogTrigger asChild>{children}</DialogTrigger>
    <DialogContent showCloseButton={false} className="max-h-[94dvh] overflow-y-auto rounded-[28px] p-4 sm:max-w-5xl sm:p-6">
      <DialogHeader><DialogTitle className="pr-9 text-left text-2xl">Listas em papel</DialogTitle>
        <DialogDescription className="sr-only">Escolha o dia e as atividades para imprimir ou registrar assinaturas.</DialogDescription></DialogHeader>
      <DialogClose asChild><Button variant="ghost" size="icon" aria-label="Fechar" className="absolute top-3 right-3"><X /></Button></DialogClose>
      <Tabs value={aba} onValueChange={(v) => mudar(() => setAba(v))} className="min-w-0 gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList className="h-12 w-full rounded-full sm:w-auto"><TabsTrigger value="imprimir" className="rounded-full px-4"><Printer />Imprimir</TabsTrigger><TabsTrigger value="lancar" className="rounded-full px-4"><ClipboardCheck />Lançar lista</TabsTrigger></TabsList>
          <Escolha rotulo="Dia da lista" valor={dia} mudar={(v) => mudar(() => setDia(v))} opcoes={dias.map((d) => [d, dataLonga(d)])} className="max-w-full sm:w-auto" />
        </div>
        <TabsContent value="imprimir"><Imprimir key={dia} dia={dia} as={atividades} /></TabsContent>
        <TabsContent value="lancar"><Lancar key={dia} as={atividades} sujo={setSujo} ocupado={setIndo} /></TabsContent>
      </Tabs>
      <Confirmar aberto={!!sair} fechar={() => setSair(null)} titulo="Descartar marcações?" acao="Descartar" perigo fazer={async () => sair?.()}>As presenças ainda não foram lançadas.</Confirmar>
    </DialogContent>
  </Dialog>;
}
