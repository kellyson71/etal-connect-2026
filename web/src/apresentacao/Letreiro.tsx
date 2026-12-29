import { useLayoutEffect, useRef, useState } from 'react';
import { cn } from 'cn';
import { compor } from './composicao';

/* O nome do evento ocupando a área toda. É desenho: o texto de verdade está nos títulos e no campo. */
export function Letreiro({
  nome,
  fontes,
  className,
  onClick,
}: {
  nome: string;
  fontes: boolean;
  className?: string;
  onClick?: () => void;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const [arte, setArte] = useState<ReturnType<typeof compor> | null>(null);
  useLayoutEffect(() => {
    const el = caixa.current!;
    const refaz = () => el.clientWidth && el.clientHeight && setArte(compor(nome, el.clientWidth, el.clientHeight));
    refaz();
    const olho = new ResizeObserver(refaz);
    olho.observe(el);
    return () => olho.disconnect();
  }, [nome, fontes]);
  return (
    <div
      ref={caixa}
      aria-hidden="true"
      onClick={onClick}
      className={cn('flex flex-col justify-center overflow-hidden', className)}
    >
      {arte?.linhas.map((l, i) => (
        <span
          key={i}
          className="block whitespace-nowrap font-cartaz font-[860] transition-[font-stretch] duration-200 motion-reduce:transition-none"
          style={{ fontSize: arte.corpo, lineHeight: arte.entrelinha, fontStretch: `${l.largura.toFixed(1)}%` }}
        >
          {l.texto}
        </span>
      ))}
    </div>
  );
}
