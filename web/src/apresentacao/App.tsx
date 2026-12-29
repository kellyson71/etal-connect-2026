import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Historia } from './Historia';
import { Final, Recursos } from './Recursos';

export const GRANDE = 'font-titulo font-semibold tracking-[-0.045em] text-balance text-[clamp(2.6rem,5.4vw,5.6rem)] leading-[1]';
export const Criar = ({ className }: { className?: string }) => <Button asChild className={cn('h-15 rounded-full px-9 text-lg font-semibold max-sm:h-13', className)}><a href="painel/novo">Criar meu evento</a></Button>;

export function App() {
  return (
    <>
      <main><Historia /><Recursos /><Final /></main>
      <footer className="flex flex-wrap items-center justify-between gap-x-8 gap-y-1 bg-[#0c1226] px-(--margem) py-7 text-white"><span>Nasceu no NADIC, IFRN Campus Pau dos Ferros</span><a href="/e/etal/" className="py-2 font-semibold underline-offset-4 hover:underline">Ver o primeiro evento, o ETAL</a></footer>
    </>
  );
}
