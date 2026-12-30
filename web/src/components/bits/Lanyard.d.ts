import type { CSSProperties, JSX } from 'react';
export type LanyardProps = {
  frontImage?: string | HTMLCanvasElement; backImage?: string | HTMLCanvasElement; versao?: number; versaoVerso?: number; imageFit?: 'cover' | 'contain'; cardColor?: string; orientation?: 'portrait' | 'landscape';
  finish?: 'glossy' | 'matte' | 'holographic' | 'metallic'; cornerRadius?: number; size?: number; anchor?: 'left' | 'center' | 'right';
  strapLength?: number; strapImage?: string | HTMLCanvasElement; /** Onde o cordão pende, de -0.5 a 0.5 da largura; mudar faz o crachá andar balançando. */ lugar?: number | null; /** Mostra o verso. */ verso?: boolean; strapColor?: string; strapWidth?: number; metal?: 'graphite' | 'silver' | 'gold';
  gravity?: number; damping?: number; elasticity?: number; breeze?: number; interactive?: boolean; intro?: boolean; virar?: number;
  className?: string; style?: CSSProperties;
};
export default function Lanyard(props: LanyardProps): JSX.Element;
