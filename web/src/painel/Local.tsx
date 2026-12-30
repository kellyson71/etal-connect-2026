/* Onde vai ser: busca de lugares por cima do mapa. As sugestões saem na hora da lista que vem com o painel
   (lib/lugares.ts). O Photon, aberto a buscas enquanto se digita, acrescenta ruas quando responde. O Nominatim só é
   consultado quando a pessoa pede ou toca no mapa, como manda a regra de uso dele. Sem nenhum, o que foi escrito vale. */
import { Building2, GraduationCap, LoaderCircle, MapPin, MapPinned, Search, Theater, X } from 'lucide-react';
import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import type { Lugar } from '@/lib/api';
import { carregarLugares, km, noPonto, procurar, type Sugestao } from '@/lib/lugares';
import { cn } from '@/lib/utils';
import { LogoInstituicao } from './Instituicoes';

const Mapa = lazy(() => import('./Mapa'));
export type Onde = { local: string; cidade: string; lugar: Lugar | null };
type Achado = Lugar & { nome: string; detalhe: string; cidade: string; tipo?: Sugestao['tipo'] };
type Photon = { geometry: { coordinates: [number, number] }; properties: { name?: string; street?: string; housenumber?: string; district?: string; city?: string; county?: string; state?: string } };
type Nominatim = { lat: string; lon: string; name?: string; error?: string; address?: Record<string, string> };

const NORDESTE: Lugar = { lat: -6.1, lon: -38.2 };
const NOMINATIM = 'https://nominatim.openstreetmap.org';
const junta = (...t: (string | undefined)[]) => [...new Set(t.filter(Boolean))].join(', ');
const daLista = (s: Sugestao): Achado => ({ ...s, detalhe: s.tipo === 'cidade' ? s.uf : `${s.cidade}, ${s.uf}` });
const doPhoton = ({ geometry: { coordinates: [lon, lat] }, properties: p }: Photon): Achado => {
  const rua = [p.street, p.housenumber].filter(Boolean).join(', '), nome = p.name || rua || p.district || p.city || '', cidade = p.city || p.county || '';
  return { lat, lon, nome, cidade, detalhe: junta(p.name ? rua : '', cidade, p.state) };
};
const doNominatim = (n: Nominatim): Achado => {
  const a = n.address || {}, rua = [a.road, a.house_number].filter(Boolean).join(', '), cidade = a.city || a.town || a.village || a.municipality || '';
  const nome = n.name || rua || a.suburb || cidade;
  return { lat: +n.lat, lon: +n.lon, nome, cidade, detalhe: junta(nome === rua ? a.suburb : rua, cidade, a.state) };
};
const buscarJson = async (url: string, sinal?: AbortSignal) => {
  const r = await fetch(url, { signal: AbortSignal.any([AbortSignal.timeout(6000), ...(sinal ? [sinal] : [])]), referrerPolicy: 'origin' });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
};
let photonFora = false; // caiu uma vez: não insiste a cada letra
const ICONE = { ensino: GraduationCap, evento: Theater, predio: Building2, outro: MapPin, cidade: MapPinned };
function Marca({ a }: { a: Achado }) {
  const sigla = a.nome.match(/\b(IF[A-Z]{1,9}|UFERSA|UERN)\b/)?.[1], Icone = ICONE[a.tipo || 'outro'];
  return <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary/70 text-(--ev-forte)">{sigla ? <LogoInstituicao i={{ sigla }} className="size-6.5" /> : <Icone aria-hidden className="size-5" />}</span>;
}

export function Local({ valor, mudar, foco, className }: { valor: Onde; mudar: (o: Partial<Onde>) => void; foco?: boolean; className?: string }) {
  const [achados, setAchados] = useState<Achado[]>([]);
  const [marcado, setMarcado] = useState(0);
  const [busca, setBusca] = useState('');
  const [centro, setCentro] = useState<Lugar | null>(null);
  const [mapa, setMapa] = useState<'' | 'indo' | 'nada' | 'falhou'>('');
  const [aberta, setAberta] = useState(false);
  const id = useId(), vez = useRef(0), entrada = useRef<HTMLInputElement>(null);
  const perto = valor.lugar || centro || NORDESTE, texto = busca.trim();
  const pedeMapa = texto.length > 2, total = achados.length + (pedeMapa ? 1 : 0), mostra = aberta && total > 0;
  useEffect(() => { carregarLugares().catch(() => {}); }, []);
  useEffect(() => {
    setMapa(''); setMarcado(0);
    if (texto.length < 2) { setAchados([]); return; }
    const eu = ++vez.current, corta = new AbortController();
    const lista = procurar(texto, perto).then((l) => l.map(daLista)).catch(() => [] as Achado[]);
    void lista.then((l) => { if (eu === vez.current) setAchados(l); });
    const t = setTimeout(async () => {
      if (photonFora || texto.length < 3) return;
      try {
        const j = await buscarJson(`https://photon.komoot.io/api/?q=${encodeURIComponent(texto)}&limit=5&lat=${perto.lat.toFixed(2)}&lon=${perto.lon.toFixed(2)}&zoom=5&bbox=-74,-34,-28,6`, corta.signal);
        const l = await lista, novos = ((j.features || []) as Photon[]).map(doPhoton).filter((n) => n.nome && !l.some((x) => km(x, n) < 0.3));
        if (eu === vez.current) setAchados([...l, ...novos].slice(0, 7));
      } catch { if (!corta.signal.aborted) photonFora = true; }
    }, 280);
    return () => { clearTimeout(t); corta.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto]);
  useEffect(() => {
    const q = [valor.local, valor.cidade].filter(Boolean).join(' ');
    if (valor.lugar) return;
    let vale = true;
    // Nada escrito ainda: pergunta onde a pessoa está e aproxima. Se ela recusar, o mapa fica como está.
    if (q.length < 3) navigator.geolocation?.getCurrentPosition((g) => { if (vale) setCentro({ lat: g.coords.latitude, lon: g.coords.longitude }); }, () => {}, { timeout: 10000, maximumAge: 600000 });
    // Local só escrito, sem ponto: o mapa abre na região, sem marcar nada pela pessoa.
    else procurar(q, NORDESTE, 1).then(async ([a]) => { a ??= (await procurar(valor.cidade, NORDESTE, 1))[0]; if (vale && a) setCentro({ lat: a.lat, lon: a.lon }); }).catch(() => {});
    return () => { vale = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const usar = (a: Achado) => { vez.current++; setBusca(''); setAchados([]); setAberta(false); mudar({ local: a.nome.slice(0, 160), cidade: a.cidade.slice(0, 120), lugar: { lat: a.lat, lon: a.lon } }); };
  const procurarNoMapa = async () => {
    if (mapa === 'indo') return;
    const eu = ++vez.current;
    setMapa('indo');
    try {
      const { lat, lon } = perto, j: Nominatim[] = await buscarJson(`${NOMINATIM}/search?q=${encodeURIComponent(texto)}&format=jsonv2&addressdetails=1&limit=6&countrycodes=br&accept-language=pt-BR&viewbox=${lon - 2},${lat + 2},${lon + 2},${lat - 2}`);
      if (eu !== vez.current) return;
      setAchados(j.map(doNominatim).filter((a) => a.nome)); setMarcado(0); setMapa(j.length ? '' : 'nada');
    } catch { if (eu === vez.current) setMapa('falhou'); }
    entrada.current?.focus();
  };
  const noMapa = async (lugar: Lugar) => {
    mudar({ lugar });
    if (valor.local.trim() && valor.lugar) return; // só ajustou o pino
    const eu = ++vez.current, escrito = valor.local.trim();
    const aqui = await noPonto(lugar).catch(() => ({ local: '', cidade: '' }));
    if (!aqui.local) {
      try { const n = doNominatim(await buscarJson(`${NOMINATIM}/reverse?lat=${lugar.lat}&lon=${lugar.lon}&format=jsonv2&accept-language=pt-BR`)); aqui.local = n.nome; aqui.cidade = n.cidade || aqui.cidade; } catch { /* o pino vale mesmo sem o nome da rua */ }
    }
    if (eu === vez.current) mudar({ lugar, cidade: aqui.cidade.slice(0, 120), ...(!escrito && aqui.local ? { local: aqui.local.slice(0, 160) } : {}) });
  };
  const escolher = (n: number) => (n < achados.length ? usar(achados[n]) : void procurarNoMapa());
  const opcao = 'flex min-h-14 cursor-pointer items-center gap-3 rounded-xl px-2 py-2 aria-selected:bg-secondary';
  return (
    <div className={cn('relative isolate overflow-hidden rounded-3xl bg-[#dfe6ea]', className)}>
      <Suspense><Mapa ponto={valor.lugar} centro={centro} mudar={noMapa} /></Suspense>
      <div className="pointer-events-none absolute inset-3 z-10 flex flex-col *:pointer-events-auto">
        <div className="vidro flex h-14 shrink-0 items-center gap-3 rounded-2xl bg-white/85! px-4 focus-within:outline-3 focus-within:outline-ring">
          {valor.lugar ? <MapPin aria-hidden className="size-5 shrink-0 text-(--ev-forte)" /> : <Search aria-hidden className="size-5 shrink-0 text-muted-foreground" />}
          <input ref={entrada} role="combobox" aria-label="Local" aria-expanded={mostra} aria-autocomplete="list" aria-controls={id} aria-activedescendant={mostra ? `${id}-${marcado}` : undefined} autoComplete="off" autoFocus={foco} maxLength={160} value={valor.local} placeholder="Escola, auditório ou endereço"
            onChange={(x) => { mudar({ local: x.target.value, ...(x.target.value ? {} : { lugar: null, cidade: '' }) }); setBusca(x.target.value); setAberta(true); }}
            onFocus={() => setAberta(true)}
            onKeyDown={(x) => { if (!mostra) return; if (x.key === 'ArrowDown' || x.key === 'ArrowUp') { x.preventDefault(); setMarcado((m) => (m + (x.key === 'ArrowDown' ? 1 : -1) + total) % total); } else if (x.key === 'Enter') { x.preventDefault(); escolher(marcado); } else if (x.key === 'Escape') setAberta(false); }}
            onBlur={() => setAberta(false)} className="h-full min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-muted-foreground" />
          {valor.cidade && <span className="max-w-[38%] shrink-0 truncate text-muted-foreground max-sm:hidden">{valor.cidade}</span>}
          {valor.local && <button type="button" aria-label="Limpar local" onClick={() => { setBusca(''); mudar({ local: '', cidade: '', lugar: null }); }} className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground outline-ring hover:bg-secondary focus-visible:outline-3"><X className="size-4.5" /></button>}
        </div>
        {mostra && <ul id={id} role="listbox" aria-label="Lugares encontrados" onMouseDown={(x) => x.preventDefault()} className="mt-2 max-h-[27rem] min-h-0 overflow-y-auto overscroll-contain rounded-2xl bg-white p-1.5 pb-0 shadow-xl">
          {achados.map((a, i) => <li key={`${a.nome}${a.lat}${a.lon}`} id={`${id}-${i}`} role="option" aria-selected={i === marcado} onMouseEnter={() => setMarcado(i)} onClick={() => usar(a)} className={opcao}><Marca a={a} /><span className="min-w-0"><b className="block truncate font-semibold">{a.nome}</b><span className="block truncate text-[15px] text-muted-foreground">{a.detalhe}</span></span></li>)}
          {pedeMapa && <li id={`${id}-${achados.length}`} role="option" aria-selected={marcado === achados.length} onMouseEnter={() => setMarcado(achados.length)} onClick={() => void procurarNoMapa()} className={cn(opcao, 'sticky bottom-0 bg-white', achados.length > 0 && 'min-h-13 rounded-t-none border-t py-1')}><span className="grid size-10 shrink-0 place-items-center text-muted-foreground">{mapa === 'indo' ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : <Search aria-hidden className="size-5" />}</span><span role="status" className="min-w-0 truncate">{mapa === 'nada' ? 'Não achei. Toque no mapa para marcar.' : mapa === 'falhou' ? 'A busca não respondeu. Toque no mapa para marcar.' : <>Procurar <b className="font-semibold">{texto}</b> no mapa</>}</span></li>}
        </ul>}
      </div>
    </div>
  );
}
