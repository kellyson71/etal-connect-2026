import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TROCA_DO_QR } from './dados';
import { matrizQr } from './desenho';

const sorteio = () => crypto.getRandomValues(new Uint32Array(2)).join('');

function Qr({ texto }: { texto: string }) {
  const { size, d } = useMemo(() => {
    const m = matrizQr(texto);
    let d = '';
    for (let i = 0; i < m.size * m.size; i++) if (m.data[i]) d += `M${i % m.size} ${Math.floor(i / m.size)}h1v1h-1z`;
    return { size: m.size, d };
  }, [texto]);
  return (
    <svg
      viewBox={`-2 -2 ${size + 4} ${size + 4}`}
      role="img"
      aria-label="QR de exemplo da sala, que muda a cada 15 segundos"
      shapeRendering="crispEdges"
      className="block w-full rounded-xl bg-white"
    >
      <path d={d} fill="#14130f" />
    </svg>
  );
}

/* A tela da porta da sala, como o telão do app: o QR troca de verdade e a leitura carimba o crachá. */
export function Telao({ nome, hora, ler }: { nome: string; hora: string | null; ler: () => void }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [token, setToken] = useState(sorteio);
  const [resta, setResta] = useState(TROCA_DO_QR);
  const quieto = useReducedMotion();
  useEffect(() => {
    let naTela = false;
    const olho = new IntersectionObserver(([e]) => (naTela = e.isIntersecting));
    olho.observe(caixa.current!);
    const t = setInterval(() => naTela && !document.hidden && setResta((r) => r - 1), 1000);
    return () => {
      olho.disconnect();
      clearInterval(t);
    };
  }, []);
  useEffect(() => {
    if (resta > 0) return;
    setToken(sorteio());
    setResta(TROCA_DO_QR);
  }, [resta]);
  return (
    <div
      ref={caixa}
      className="relative grid max-w-[720px] items-center gap-7 overflow-hidden rounded-3xl bg-[#14130f] p-5 text-white sm:grid-cols-[minmax(0,260px)_minmax(0,1fr)]"
    >
      <div className="max-sm:max-w-[250px]">
        <Qr texto={`QR de exemplo, não registra presença: ${token}`} />
      </div>
      <div className="min-w-0">
        <p className="titulo line-clamp-3 text-[26px] [overflow-wrap:anywhere]">{nome}</p>
        <p className="mt-3 tabular-nums">
          Novo QR em <b>{resta}</b> s
        </p>
        <div className="mt-2 mb-5 h-2 overflow-hidden rounded-full bg-white/20" aria-hidden="true">
          <div
            className="h-full origin-left bg-(--ev-claro)"
            style={{
              transform: `scaleX(${resta / TROCA_DO_QR})`,
              transition: quieto || resta === TROCA_DO_QR ? 'none' : 'transform 1s linear',
            }}
          />
        </div>
        <Button
          onClick={ler}
          className="h-13 rounded-xl bg-white px-7 text-lg font-semibold text-[#14130f] hover:bg-white/90"
        >
          Ler o QR
        </Button>
        <div role="status" className="mt-3 h-7">
          <AnimatePresence>
            {hora && (
              <motion.p
                initial={quieto ? false : { y: 14, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                className="flex items-center gap-2 font-medium"
              >
                <Check className="size-5 text-(--ev-claro)" aria-hidden="true" />
                Presença registrada às {hora}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
