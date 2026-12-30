/* As cores do evento: a principal manda na tela, a secundária só acompanha. As sugestões saem da logo. */
import { Check, Equal, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { corVars } from '@/lib/api';
import { aproximar, aproximarAcento, combinam, coresDaLogo, corDeTela, ESPECTRO, PALETA, type Tom } from '@/lib/cor';
import { cn } from '@/lib/utils';

export const COR_PADRAO = PALETA[0].cor;
const foco = 'outline-ring focus-visible:outline-3 outline-offset-3';
const arco = 'bg-[conic-gradient(#e5484d,#f2b705,#30a46c,#2f7dd1,#8e4ec6,#e5484d)]';

/** As cores lidas da logo; vazia enquanto não há logo ou se a imagem não abrir. */
export function useCoresDaLogo(logo?: string | null) {
  const [r, setR] = useState<{ de: string; tons: Tom[] }>({ de: '', tons: [] });
  useEffect(() => {
    if (!logo) return;
    let vale = true;
    coresDaLogo(logo).catch(() => []).then((tons) => vale && setR({ de: logo, tons }));
    return () => { vale = false; };
  }, [logo]);
  return logo && r.de === logo ? r.tons : SEM;
}
const SEM: Tom[] = [];

/** Qualquer cor serve de ponto de partida: o que fica é o tom mais próximo que combina com o app. */
function OutraCor({ valor, usar, marcada, className }: { valor: string; usar: (c: string) => void; marcada: boolean; className?: string }) {
  return (
    <label title="Outra cor" className={cn('relative grid shrink-0 cursor-pointer place-items-center rounded-full outline-offset-3 outline-ring focus-within:outline-3', arco, className)}>
      <span className={cn('grid place-items-center rounded-full text-white', marcada ? 'size-[78%] border-2 border-white' : 'size-2/5 bg-white')} style={marcada ? { background: valor } : undefined}>{marcada && <Check aria-hidden className="size-1/2" strokeWidth={3} />}</span>
      <input type="color" aria-label={marcada ? `Outra cor, em uso: ${aproximar(valor).nome}` : 'Outra cor'} value={valor} onChange={(e) => usar(aproximar(e.target.value).cor)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
    </label>
  );
}

/** A paleta numa faixa só; o tom em uso se abre. */
export function Cores({ cor, mudar, rotulo = 'Cor', ocultar }: { cor: string; mudar: (c: string) => void; rotulo?: string; ocultar?: boolean }) {
  const naFaixa = ESPECTRO.some((t) => t.cor === cor);
  return (
    <div role="radiogroup" aria-label={rotulo} className="flex items-center gap-3">
      <div className="flex h-11 min-w-0 flex-1 rounded-full">
        {ESPECTRO.map((t, i) => <button key={t.cor} type="button" role="radio" aria-checked={t.cor === cor} aria-label={t.nome} title={t.nome} onClick={() => mudar(t.cor)} style={{ background: t.cor }}
          className={cn('grid min-w-0 flex-1 place-items-center text-white transition-[flex-grow] duration-300 focus-visible:z-10 hover:grow-[1.5]', foco, !i && 'rounded-l-full', i === ESPECTRO.length - 1 && 'rounded-r-full', t.cor === cor && 'grow-[2.2] hover:grow-[2.2]')}>{t.cor === cor && <Check aria-hidden className="size-5" strokeWidth={3} />}</button>)}
      </div>
      <OutraCor valor={corDeTela(cor)} usar={mudar} marcada={!naFaixa && !ocultar} className="size-11" />
    </div>
  );
}

type Props = { cor: string; cor2: string; mudar: (c: string) => void; mudar2: (c: string) => void; daLogo: Tom[] };
export function CoresDoEvento({ cor, cor2, mudar, mudar2, daLogo }: Props) {
  const tom = corDeTela(cor), nome = aproximar(tom).nome, padrao = daLogo[0]?.cor || COR_PADRAO;
  const sugeridas = combinam(tom, daLogo), fora = !!cor2 && !sugeridas.some((t) => t.cor === cor2);
  const bolinha = (ligada: boolean) => cn('grid size-7 shrink-0 place-items-center rounded-full text-white transition-transform hover:scale-115 max-sm:size-6 max-sm:[&:nth-of-type(6)]:hidden', foco, ligada && 'shadow-[0_0_0_2px_#fff,0_0_0_4px_#141b2b]');
  return (
    <section aria-label="Cores" style={corVars(cor, cor2)} className="overflow-hidden rounded-3xl bg-white shadow-sm">
      <div className="flex min-h-24 items-stretch">
        <p aria-live="polite" className="-mr-6 flex min-w-0 flex-1 items-end gap-2 bg-ev py-4 pr-10 pl-5 font-titulo text-2xl font-semibold text-ev-tinta transition-colors duration-300 max-sm:pl-4 max-sm:text-xl">{nome}</p>
        <div role="img" aria-label={`Secundária: ${cor2 ? aproximar(corDeTela(cor2)).nome : 'igual à principal'}`} className="flex items-center gap-3 rounded-l-3xl bg-white px-5 max-sm:px-4">
          <span className="flex h-8 items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--ev2)_13%,white)] px-3 text-sm font-semibold text-[color-mix(in_srgb,var(--ev2)_78%,black)] transition-colors duration-300"><Check className="size-4" />Inscrito</span>
          <i className="flex h-6 w-10 justify-end max-sm:hidden rounded-full bg-[var(--ev2)] p-0.5 transition-colors duration-300"><i className="size-5 rounded-full bg-white" /></i>
        </div>
      </div>
      <div className="grid gap-4 p-5">
        {!!daLogo.length && <div role="radiogroup" aria-label="Cores da logo" className="flex flex-wrap items-center gap-2"><span className="mr-1 text-[15px] font-semibold">Da logo</span>
          {daLogo.map((t) => <button key={t.cor} type="button" role="radio" aria-checked={t.cor === cor} onClick={() => mudar(t.cor)} className={cn('flex h-11 items-center gap-2 rounded-full pr-4 pl-1.5 font-medium transition-shadow', foco, t.cor === cor ? 'shadow-[0_0_0_2px_#141b2b]' : 'shadow-[0_0_0_1px_#141b2b26] hover:shadow-[0_0_0_1px_#141b2b80]')}><span aria-hidden className="grid size-8 place-items-center rounded-full text-white" style={{ background: t.cor }}>{t.cor === cor && <Check className="size-4" strokeWidth={3} />}</span>{t.nome}</button>)}</div>}
        <Cores rotulo="Cor principal" cor={cor} mudar={mudar} ocultar={daLogo.some((t) => t.cor === cor)} />
        <div className="flex min-h-9 items-center gap-2">
          <div role="radiogroup" aria-label="Cor secundária" className="flex items-center gap-3 max-sm:gap-2"><span className="text-sm text-muted-foreground">Secundária</span>
            <button type="button" role="radio" aria-checked={!cor2} aria-label="Igual à principal" title="Igual à principal" onClick={() => mudar2('')} style={{ background: tom }} className={bolinha(!cor2)}><Equal aria-hidden className="size-4" strokeWidth={3} /></button>
            {sugeridas.map((t) => <button key={t.cor} type="button" role="radio" aria-checked={t.cor === cor2} aria-label={t.nome} title={t.nome} onClick={() => mudar2(t.cor)} style={{ background: t.cor }} className={bolinha(t.cor === cor2)} />)}
            <OutraCor valor={cor2 || tom} usar={(c) => mudar2(aproximarAcento(c).cor)} marcada={fora} className="size-7 max-sm:size-6" />
          </div>
          {(cor !== padrao || !!cor2) && <button type="button" onClick={() => { mudar(padrao); mudar2(''); }} className={cn('ml-auto flex h-9 items-center gap-1.5 rounded-full px-2 text-sm max-sm:px-1 font-medium text-muted-foreground hover:text-foreground', foco)}><RotateCcw aria-hidden className="size-4" /><span className="max-sm:sr-only">Padrão</span></button>}
        </div>
      </div>
    </section>
  );
}
