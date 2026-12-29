import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { cn } from 'cn';
import type { Tons } from './cor';
import type { Evento } from './dados';
import { desenharFita, desenharFrente, desenharVerso } from './desenho';

const Lanyard = lazy(() => import('@/components/bits/Lanyard'));

export type Artes = { frente: string; verso: string; fita: string };
/* Redesenha com uma folga curta, para não gerar uma imagem por tecla. */
export function useArtes(ev: Evento, tons: Tons, fontes: boolean) {
  const [artes, setArtes] = useState<Artes | null>(null);
  const { nome, slug, pessoa, hora } = ev;
  useEffect(() => {
    if (!fontes) return;
    const t = setTimeout(() => {
      const e = { nome, slug, pessoa, hora };
      setArtes({ frente: desenharFrente(e, tons), verso: desenharVerso(e, tons), fita: desenharFita(nome, tons) });
    }, 90);
    return () => clearTimeout(t);
  }, [nome, slug, pessoa, hora, tons, fontes]);
  return artes;
}

function temWebgl() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}
/* O crachá em 3D só entra com WebGL e sem pedido de movimento reduzido. */
export function useTresD() {
  const [pode, setPode] = useState(false);
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)');
    const gl = temWebgl();
    const ver = () => setPode(gl && !m.matches);
    ver();
    m.addEventListener('change', ver);
    return () => m.removeEventListener('change', ver);
  }, []);
  return pode;
}

const descricao = (ev: Evento) =>
  `Crachá de exemplo: ${ev.nome}${ev.pessoa ? `, ${ev.pessoa}` : ', ainda sem participante'}${ev.hora ? `, presente às ${ev.hora}` : ''}`;

export function CrachaParado({
  ev,
  artes,
  largura,
  fita = 90,
  className,
}: {
  ev: Evento;
  artes: Artes | null;
  largura: number;
  fita?: number;
  className?: string;
}) {
  return (
    <div className={cn('relative mx-auto', className)} style={{ width: largura, paddingTop: fita }}>
      <div
        className="absolute top-0 left-1/2 w-7 -translate-x-1/2 overflow-hidden"
        style={{ height: fita + 12 }}
        aria-hidden="true"
      >
        {artes && (
          <div
            className="absolute top-0 left-full h-7 origin-top-left rotate-90 bg-[length:auto_100%] bg-repeat-x"
            style={{ width: fita + 12, backgroundImage: `url(${artes.fita})` }}
          />
        )}
      </div>
      <div
        className="relative overflow-hidden rounded-[7%/5%] bg-white shadow-[0_30px_50px_-24px_rgb(20_19_15/.55)]"
        style={{ aspectRatio: '1024/1440' }}
      >
        {artes && <img src={artes.frente} alt={descricao(ev)} className="size-full" />}
        <i className="absolute top-[4%] left-[39.500%] h-[3%] w-[21%] rounded-full bg-black/55" aria-hidden="true" />
      </div>
    </div>
  );
}

class SeFalhar extends Component<{ reserva: ReactNode; children: ReactNode }, { falhou: boolean }> {
  state = { falhou: false };
  static getDerivedStateFromError() {
    return { falhou: true };
  }
  render() {
    return this.state.falhou ? this.props.reserva : this.props.children;
  }
}

export function Pendurado({
  ev,
  artes,
  tons,
  tamanho,
  reserva,
  tresD,
  ancora,
}: {
  ev: Evento;
  artes: Artes | null;
  tons: Tons;
  tamanho: number;
  reserva: ReactNode;
  tresD: boolean;
  ancora: 'center' | 'right';
}) {
  if (!tresD || !artes) return reserva;
  return (
    <SeFalhar reserva={reserva}>
      <Suspense fallback={null}>
        <p className="sr-only">{descricao(ev)}</p>
        <Lanyard
          frontImage={artes.frente}
          backImage={artes.verso}
          strapImage={artes.fita}
          strapColor={tons.fita}
          size={tamanho}
          anchor={ancora}
          strapLength={0.16}
          strapWidth={0.8}
          cornerRadius={0.35}
          finish="glossy"
          breeze={0}
          damping={0.6}
        />
      </Suspense>
    </SeFalhar>
  );
}
