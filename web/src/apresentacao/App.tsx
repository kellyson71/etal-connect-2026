import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Abertura } from './Abertura';
import { PLATAFORMA } from './dados';
import { Final } from './Final';
import { Facil } from './Facil';
import { Integracao } from './Integracao';
import PillNav from '@/components/bits/PillNav';

const TITULO = 'font-titulo font-semibold tracking-[-0.04em] text-balance';
export const GRANDE = `${TITULO} text-[clamp(2.7rem,5.6vw,5.6rem)] leading-[0.98]`;
export const MEDIO = `${TITULO} text-[clamp(2.2rem,4.6vw,4.4rem)] leading-[1.02]`;
export const Criar = ({ className }: { className?: string }) => <Button asChild className={cn('h-15 rounded-full px-9 text-lg font-semibold', className)}><a href="painel.html#/novo">Criar meu evento</a></Button>;

export function App() {
  return (
    <>
      <header className="absolute inset-x-0 top-0 z-30 mx-auto flex h-24 max-w-[1400px] items-center justify-between px-(--margem) text-white">
        <a href="./" className="font-titulo text-2xl font-bold">{PLATAFORMA}</a>
        <div className="flex min-w-0 flex-1 justify-end max-md:hidden"><PillNav items={[{ label: 'Integrações', href: '#integracoes' }, { label: 'Como funciona', href: '#como-funciona' }, { label: 'Entrar', href: 'painel.html' }]} activeHref="" theme="light" size="lg" indicator="none" itemStyle="plain" hoverEffect="fill" highlightColor="#141b2b" textColor="#141b2b" barColor="#ffffff" ariaLabel="Principal" /></div>
        <a href="painel.html" className="flex h-12 items-center rounded-full bg-white px-6 text-lg font-semibold text-[#141b2b] md:hidden">Entrar</a>
      </header>
      <main>
        <Abertura />
        <Integracao />
        <Facil />
        <Final />
      </main>
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-x-8 gap-y-1 bg-[#0b101c] px-(--margem) py-6 text-white"><span>Nasceu no NADIC, IFRN Campus Pau dos Ferros</span><a href="/e/etal/" className="py-2 font-semibold underline-offset-4 hover:underline">Ver o primeiro evento, o ETAL</a></footer>
    </>
  );
}
