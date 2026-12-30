/* Onde vai ser: busca de endereços por cima do mapa. A busca é a do Photon, feita sobre o OpenStreetMap e aberta a
   sugestões enquanto a pessoa digita. Sem ela, o que foi escrito continua valendo como nome do local. */
import { MapPin, Search, X } from 'lucide-react';
import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import type { Lugar } from '@/lib/api';
import { cn } from '@/lib/utils';

const Mapa = lazy(() => import('./Mapa'));
export type Onde = { local: string; cidade: string; lugar: Lugar | null };
type Achado = { geometry: { coordinates: [number, number] }; properties: { name?: string; street?: string; housenumber?: string; district?: string; city?: string; county?: string; state?: string; osm_id: number } };
const PHOTON = 'https://photon.komoot.io';
const rua = (p: Achado['properties']) => [p.street, p.housenumber].filter(Boolean).join(', ');
const titulo = (p: Achado['properties']) => p.name || rua(p) || p.district || p.city || '';
const cidadeDe = (p: Achado['properties']) => p.city || p.county || (p.state && p.name) || '';
const ondeDe = (a: Achado): Onde => ({ local: titulo(a.properties).slice(0, 160), cidade: cidadeDe(a.properties).slice(0, 120), lugar: { lat: a.geometry.coordinates[1], lon: a.geometry.coordinates[0] } });

export function Local({ valor, mudar, foco, className }: { valor: Onde; mudar: (o: Partial<Onde>) => void; foco?: boolean; className?: string }) {
  const [achados, setAchados] = useState<Achado[]>([]);
  const [marcado, setMarcado] = useState(0);
  const [busca, setBusca] = useState('');
  const [centro, setCentro] = useState<Lugar | null>(null);
  const id = useId(), vez = useRef(0);
  useEffect(() => {
    if (busca.trim().length < 3) { setAchados([]); return; }
    const eu = ++vez.current, corta = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`${PHOTON}/api/?q=${encodeURIComponent(busca.trim())}&limit=5&lat=-6.1&lon=-38.2&zoom=5&bbox=-74,-34,-28,6`, { signal: corta.signal, referrerPolicy: 'origin' });
        const j = await r.json();
        if (eu === vez.current) { setAchados(j.features || []); setMarcado(0); }
      } catch { if (eu === vez.current) setAchados([]); }
    }, 280);
    return () => { clearTimeout(t); corta.abort(); };
  }, [busca]);
  // Local só escrito, sem ponto: o mapa abre na região, sem marcar nada pela pessoa.
  useEffect(() => {
    const q = [valor.local, valor.cidade].filter(Boolean).join(', ');
    if (valor.lugar) return;
    let vale = true;
    // Nada escrito ainda: pergunta onde a pessoa está e aproxima. Se ela recusar, o mapa fica como está.
    if (q.length < 3) {
      navigator.geolocation?.getCurrentPosition((g) => { if (vale) setCentro({ lat: g.coords.latitude, lon: g.coords.longitude }); }, () => {}, { timeout: 10000, maximumAge: 600000 });
      return () => { vale = false; };
    }
    fetch(`${PHOTON}/api/?q=${encodeURIComponent(q)}&limit=1&lat=-6.1&lon=-38.2&zoom=5&bbox=-74,-34,-28,6`, { referrerPolicy: 'origin' }).then((r) => r.json()).then((j) => { const a = j.features?.[0]; if (vale && a) setCentro(ondeDe(a).lugar); }).catch(() => {});
    return () => { vale = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const usar = (a: Achado) => { vez.current++; setBusca(''); setAchados([]); mudar(ondeDe(a)); };
  const noMapa = async (lugar: Lugar) => {
    mudar({ lugar });
    if (valor.local.trim() && valor.lugar) return; // só ajustou o pino
    const eu = ++vez.current;
    try {
      const j = await (await fetch(`${PHOTON}/reverse?lat=${lugar.lat}&lon=${lugar.lon}`, { referrerPolicy: 'origin' })).json();
      if (eu === vez.current && j.features?.[0]) mudar(valor.local.trim() ? { lugar, cidade: ondeDe(j.features[0]).cidade } : { ...ondeDe(j.features[0]), lugar });
    } catch { /* o pino vale mesmo sem o nome da rua */ }
  };
  return (
    <div className={cn('relative isolate overflow-hidden rounded-3xl bg-[#dfe6ea]', className)}>
      <Suspense><Mapa ponto={valor.lugar} centro={centro} mudar={noMapa} /></Suspense>
      <div className="absolute inset-x-3 top-3 z-10">
        <div className="vidro flex h-14 items-center gap-3 rounded-2xl bg-white/85! px-4 focus-within:outline-3 focus-within:outline-ring">
          {valor.lugar ? <MapPin aria-hidden className="size-5 shrink-0 text-(--ev-forte)" /> : <Search aria-hidden className="size-5 shrink-0 text-muted-foreground" />}
          <input role="combobox" aria-label="Local" aria-expanded={achados.length > 0} aria-controls={id} aria-activedescendant={achados.length ? `${id}-${marcado}` : undefined} autoComplete="off" autoFocus={foco} maxLength={160} value={valor.local} placeholder="Escola, auditório ou endereço"
            onChange={(x) => { mudar({ local: x.target.value, ...(x.target.value ? {} : { lugar: null, cidade: '' }) }); setBusca(x.target.value); }}
            onKeyDown={(x) => { if (!achados.length) return; if (x.key === 'ArrowDown' || x.key === 'ArrowUp') { x.preventDefault(); setMarcado((m) => (m + (x.key === 'ArrowDown' ? 1 : -1) + achados.length) % achados.length); } else if (x.key === 'Enter') { x.preventDefault(); usar(achados[marcado]); } else if (x.key === 'Escape') setAchados([]); }}
            onBlur={() => setTimeout(() => setAchados([]), 160)} className="h-full min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-muted-foreground" />
          {valor.cidade && <span className="max-w-[38%] shrink-0 truncate text-muted-foreground max-sm:hidden">{valor.cidade}</span>}
          {valor.local && <button type="button" aria-label="Limpar local" onClick={() => { setBusca(''); mudar({ local: '', cidade: '', lugar: null }); }} className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground outline-ring hover:bg-secondary focus-visible:outline-3"><X className="size-4.5" /></button>}
        </div>
        {achados.length > 0 && <ul id={id} role="listbox" aria-label="Lugares encontrados" className="mt-2 overflow-hidden rounded-2xl bg-white p-1.5 shadow-xl">{achados.map((a, i) => {
          const p = a.properties;
          return <li key={p.osm_id + i} id={`${id}-${i}`} role="option" aria-selected={i === marcado} onMouseEnter={() => setMarcado(i)} onMouseDown={(x) => { x.preventDefault(); usar(a); }} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 aria-selected:bg-secondary"><MapPin aria-hidden className="size-5 shrink-0 text-(--ev-forte)" /><span className="min-w-0"><b className="block truncate font-semibold">{titulo(p)}</b><span className="block truncate text-[15px] text-muted-foreground">{[p.name ? rua(p) : '', cidadeDe(p), p.state].filter(Boolean).join(', ')}</span></span></li>;
        })}</ul>}
      </div>
    </div>
  );
}
