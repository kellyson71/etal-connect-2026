/* Mapa do OpenStreetMap (Leaflet). Um toque ou arrastar o pino escolhe o ponto. */
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import type { Lugar } from '@/lib/api';

const PINO = '<svg viewBox="0 0 40 52" width="40" height="52"><path d="M20 51C9 36 2 29 2 19a18 18 0 1 1 36 0c0 10-7 17-18 32z" fill="var(--ev)" stroke="#fff" stroke-width="3"/><circle cx="20" cy="19" r="6.5" fill="#fff"/></svg>';
export default function Mapa({ ponto, centro, mudar }: { ponto: Lugar | null; centro?: Lugar | null; mudar: (p: Lugar) => void }) {
  const caixa = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null), pino = useRef<L.Marker | null>(null), avisar = useRef(mudar), daqui = useRef(false);
  avisar.current = mudar;
  useEffect(() => {
    const m = L.map(caixa.current!, { zoomControl: false, scrollWheelZoom: false }).setView(ponto ? [ponto.lat, ponto.lon] : [-9.5, -45], ponto ? 16 : 4);
    L.control.zoom({ position: 'bottomright', zoomInTitle: 'Aproximar', zoomOutTitle: 'Afastar' }).addTo(m);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(m);
    m.on('click', (e) => { daqui.current = true; avisar.current({ lat: e.latlng.lat, lon: e.latlng.lng }); });
    mapa.current = m;
    const o = new ResizeObserver(() => m.invalidateSize());
    o.observe(caixa.current!);
    return () => { o.disconnect(); m.remove(); mapa.current = null; pino.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (centro && !pino.current) { if (matchMedia('(prefers-reduced-motion: reduce)').matches) mapa.current?.setView([centro.lat, centro.lon], 14); else mapa.current?.flyTo([centro.lat, centro.lon], 14, { duration: 1.6 }); } }, [centro]);
  const lat = ponto?.lat, lon = ponto?.lon;
  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    if (lat === undefined || lon === undefined) { pino.current?.remove(); pino.current = null; return; }
    if (!pino.current) {
      pino.current = L.marker([lat, lon], { draggable: true, icon: L.divIcon({ html: PINO, className: '', iconSize: [40, 52], iconAnchor: [20, 51] }), title: 'Arraste para ajustar', alt: 'Local do evento' }).addTo(m);
      pino.current.on('dragend', () => { const p = pino.current!.getLatLng(); daqui.current = true; avisar.current({ lat: p.lat, lon: p.lng }); });
    } else pino.current.setLatLng([lat, lon]);
    if (!daqui.current) { if (matchMedia('(prefers-reduced-motion: reduce)').matches) m.setView([lat, lon], 16); else m.flyTo([lat, lon], 16, { duration: 1.1 }); }
    daqui.current = false;
  }, [lat, lon]);
  return <div ref={caixa} className="isolate size-full" />;
}
