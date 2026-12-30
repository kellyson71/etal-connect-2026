import { ChevronLeft, ChevronRight, Cloud, ExternalLink, Globe, MousePointer2, Pause, Play, RotateCcw } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type Site = { nome: string; link?: string; caminho: string[]; nota: string };
type Linha = { tipo: string; curto: string; valor: string };
const estilos: Record<string, { topo: string; cor: string; menu: string[]; lateral: boolean }> = {
  registro: { topo: 'bg-[#007843] text-white', cor: '#006b40', menu: ['Domínios', 'Titular', 'DNS'], lateral: false },
  hostinger: { topo: 'bg-[#30205d] text-white', cor: '#6338cc', menu: ['Início', 'Sites', 'Domínios', 'DNS / Nameservers'], lateral: true },
  cloudflare: { topo: 'bg-white text-[#222]', cor: '#1556ad', menu: ['Visão geral', 'DNS', 'Registros', 'SSL/TLS'], lateral: true },
  godaddy: { topo: 'bg-[#111] text-white', cor: '#006b69', menu: ['Domínios', 'DNS', 'Configurações'], lateral: false },
  outro: { topo: 'bg-foreground text-white', cor: '#22386f', menu: ['Domínios', 'DNS'], lateral: false },
};

export function GuiaDns({ site, provedor, dominio, registros }: { site: Site; provedor: string; dominio: string; registros: Linha[] }) {
  const parado = useReducedMotion();
  const [passo, setPasso] = useState(0);
  const [auto, setAuto] = useState(!parado);
  const visual = estilos[provedor] || estilos.outro;
  const preenchidos = registros.filter((r) => r.valor);
  const passos = [...site.caminho, ...preenchidos.map((r) => 'Registro ' + r.tipo)];
  const n = Math.min(passo, passos.length - 1);
  const fim = n === passos.length - 1;
  const linha = preenchidos[n - site.caminho.length];
  const destino = passos[n];
  const noMenu = !linha && visual.menu.includes(destino);
  const ir = (i: number) => { setAuto(false); setPasso(i); };
  useEffect(() => {
    if (!auto || fim) return;
    const t = setTimeout(() => setPasso(n + 1), linha ? 6500 : 3800);
    return () => clearTimeout(t);
  }, [n, auto, fim, !!linha]);
  useEffect(() => { if (parado) setAuto(false); }, [parado]);
  const alvo = (texto: string) => <span className="relative inline-block max-w-full rounded-md px-3 py-2 text-center font-semibold text-white shadow-sm ring-4 ring-offset-2 [overflow-wrap:anywhere]"
    style={{ backgroundColor: visual.cor, '--tw-ring-color': visual.cor + '30' } as React.CSSProperties}>
    {texto}
    <motion.span key={n} aria-hidden className="absolute right-1 -bottom-4 drop-shadow-md"
      initial={parado ? false : { x: -60, y: 38, opacity: 0 }} animate={{ x: 0, y: 0, opacity: 1, scale: parado ? 1 : [1, 1, 0.8, 1] }}
      transition={{ duration: parado ? 0 : 0.75, ease: 'easeOut' }}><MousePointer2 className="size-6 fill-[#171923] stroke-white" /></motion.span>
  </span>;
  return <section aria-label={'Guia de ' + site.nome} className="min-w-0">
    <div className="overflow-hidden rounded-2xl border bg-[#f6f7fa] shadow-sm">
      <div aria-hidden className="flex items-center gap-1.5 bg-[#e6e9f0] px-3 py-2">
        {['#ec7b74', '#e5b552', '#49b087'].map((c) => <span key={c} style={{ background: c }} className="size-2 shrink-0 rounded-full" />)}
        <span className="mx-auto truncate rounded-md bg-white px-3 py-0.5 text-xs text-muted-foreground">{site.link ? new URL(site.link).hostname : dominio}</span>
      </div>
      <button type="button" aria-label={fim ? 'Rever os passos' : 'Avançar para ' + passos[n + 1]} onClick={() => ir(fim ? 0 : n + 1)}
        className="block w-full overflow-hidden text-left text-[13px] outline-ring focus-visible:outline-3 focus-visible:-outline-offset-3">
        <span aria-hidden className={cn('flex items-center gap-2 border-b px-4 py-3', visual.topo)}>
          {provedor === 'cloudflare' ? <Cloud className="size-6 shrink-0 fill-orange-500 text-orange-500" /> : <Globe className="size-4 shrink-0" />}
          <b className={cn('shrink-0 font-titulo text-base', provedor === 'hostinger' && 'text-sm tracking-widest uppercase')}>{site.nome}</b>
          <span className="ml-auto truncate">{dominio}</span>
        </span>
        <span aria-hidden className={cn('flex min-h-56', visual.lateral ? 'max-sm:flex-col' : 'flex-col')}>
          <span className={cn('flex flex-wrap gap-x-4 gap-y-2 bg-white p-3 text-xs text-[#495363]', visual.lateral ? 'sm:w-36 sm:shrink-0 sm:flex-col sm:gap-5 sm:border-r' : 'border-b')}>
            {visual.menu.map((x) => <span key={x} className="self-start">{x === destino ? alvo(x) : x}</span>)}
          </span>
          <span className="flex min-w-0 flex-1 flex-col justify-center gap-4 p-4 sm:p-6">
            <b className="truncate text-base">{linha ? site.caminho.at(-1) : n ? passos[n - 1] === 'Seu domínio' ? dominio : passos[n - 1] : site.nome}</b>
            {linha ? <span className="grid gap-2 rounded-xl border bg-white p-3">
              <span className="grid grid-cols-[auto_minmax(0,1fr)]! gap-2">
                <span>Tipo<b className="mt-1 block rounded border p-2 font-mono">{linha.tipo}</b></span>
                <span>Nome<b className="mt-1 block min-h-9 rounded border p-2 font-mono [overflow-wrap:anywhere]">{provedor === 'registro' && linha.curto === '@' ? '' : linha.curto}</b></span>
              </span>
              <span>Valor<b className="mt-1 block rounded border p-2 font-mono font-medium [overflow-wrap:anywhere]">{linha.valor}</b></span>
              {provedor === 'cloudflare' && linha.tipo !== 'TXT' && <span className="flex items-center gap-2"><Cloud className="size-5 fill-gray-400 text-gray-400" />Somente DNS</span>}
              <span className="my-2 self-end justify-self-end">{alvo('Salvar')}</span>
            </span> : <span className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4">
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{destino === 'Seu domínio' ? 'Domínios' : dominio}</span><span className="mt-3 block h-2 w-3/4 rounded-full bg-secondary" /></span>
              {!noMenu && alvo(destino === 'Seu domínio' ? dominio : destino)}
            </span>}
          </span>
        </span>
      </button>
      <div className="flex flex-wrap items-center gap-1 border-t bg-white p-2">
        <Button variant="ghost" size="icon" className="size-10 rounded-full" aria-label={fim ? 'Recomeçar' : auto ? 'Pausar guia' : 'Continuar guia'} onClick={() => { if (fim) setPasso(0); setAuto(fim || !auto); }}>
          {fim ? <RotateCcw /> : auto ? <Pause /> : <Play />}
        </Button>
        <span aria-live={auto && !fim ? 'off' : 'polite'} className="min-w-0 flex-1 text-sm font-medium [overflow-wrap:anywhere]">{n + 1}/{passos.length} · {destino}
          {linha && <span className="sr-only">, nome {provedor === 'registro' && linha.curto === '@' ? 'em branco' : linha.curto}, valor {linha.valor}</span>}
        </span>
        <Button variant="ghost" size="icon" aria-label="Passo anterior" disabled={!n} onClick={() => ir(n - 1)}><ChevronLeft /></Button>
        <Button variant="ghost" size="icon" aria-label="Próximo passo" disabled={fim} onClick={() => ir(n + 1)}><ChevronRight /></Button>
      </div>
    </div>
    <p className="mt-3 text-[15px] text-muted-foreground">{site.nota}</p>
    {site.link && <Button asChild variant="outline" className="mt-3 h-11 rounded-full bg-white px-5"><a href={site.link} target="_blank" rel="noopener noreferrer">Abrir {site.nome}<ExternalLink /></a></Button>}
  </section>;
}
