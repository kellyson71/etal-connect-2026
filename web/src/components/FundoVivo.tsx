/* Fundo na cor do evento. É só CSS: atrás de um crachá 3D e de vidro, um degradê animado custava um quadro inteiro.
   As dobras são um quadro parado do Silk (React Bits). */
import seda from '@/assets/seda.webp';
import { corDeTela } from '@/lib/cor';
import { cn } from '@/lib/utils';

export function FundoVivo({ cor, className }: { cor: string; className?: string }) {
  const c = corDeTela(cor);
  return <div aria-hidden style={{ background: `radial-gradient(58% 90% at 78% 8%, color-mix(in oklab, ${c} 82%, white) 0%, transparent 68%), radial-gradient(70% 90% at 0% 100%, color-mix(in oklab, ${c} 62%, #060b18) 0%, transparent 72%), radial-gradient(50% 70% at 100% 100%, color-mix(in oklab, ${c} 74%, #060b18) 0%, transparent 70%), ${c}` }} className={cn('pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]', className)}><img src={seda} alt="" className="size-full scale-125 object-cover opacity-20 mix-blend-screen" /></div>;
}
