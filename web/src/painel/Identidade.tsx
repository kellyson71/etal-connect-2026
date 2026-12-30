/* Cor, logo e endereço: as mesmas peças em "Novo evento" e em Ajustes. */
import { Check, CircleHelp, Crop, ExternalLink, ImagePlus, LoaderCircle, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { corDeTela, PALETA } from '@/lib/cor';
import { cn } from '@/lib/utils';
import { Marca } from '@/lib/marca';
import { RecortarLogo } from './RecortarLogo';

export const CORES = PALETA.map((x) => x.cor);
export function Cores({ cor, mudar, rotulo = 'Cor do evento' }: { cor: string; mudar: (c: string) => void; rotulo?: string }) {
  return (
    <div role="radiogroup" aria-label={rotulo} className="flex flex-wrap items-center gap-2.5">
      {PALETA.map(({ cor: c, nome }) => <button key={c} type="button" role="radio" aria-checked={c === cor} aria-label={nome} title={nome} onClick={() => mudar(c)} style={{ background: c }} className="size-10 rounded-full outline-offset-3 outline-ring transition-transform hover:scale-110 focus-visible:outline-3 aria-checked:shadow-[inset_0_0_0_3px_#fff,0_0_0_3px_#141b2b]" />)}
      <label title="Outra cor" className="relative grid size-10 cursor-pointer place-items-center overflow-hidden rounded-full bg-[conic-gradient(#e5484d,#f2b705,#30a46c,#2f7dd1,#8e4ec6,#e5484d)] outline-offset-3 outline-ring transition-transform focus-within:outline-3 hover:scale-110"><span className="size-4 rounded-full bg-white" /><input type="color" aria-label="Outra cor" value={cor} onChange={(e) => mudar(corDeTela(e.target.value))} className="absolute inset-0 cursor-pointer opacity-0" /></label>
    </div>
  );
}

// O recorte sai pequeno (512 px): a imagem de origem pode ser grande.
const LOGO_MAX = 15 * 1024 * 1024;
export function EscolherLogo({ nome, cor, logo, escolher, tirar }: { nome: string; cor: string; logo: string; escolher: (dados: string) => void; tirar?: () => void }) {
  const [erro, setErro] = useState('');
  const [sobre, setSobre] = useState(false);
  // A imagem inteira fica guardada: ajustar de novo parte dela, não do recorte.
  const [origem, setOrigem] = useState('');
  const [aberta, setAberta] = useState<string | null>(null);
  const ler = (arq?: File) => {
    setErro('');
    if (!arq) return;
    if (!/^image\/(png|jpeg|webp)$/.test(arq.type)) return setErro('Use uma imagem PNG, JPG ou WebP.');
    if (arq.size > LOGO_MAX) return setErro('A imagem passa de 15 MB. Escolha uma menor.');
    const r = new FileReader(); r.onload = () => { const d = String(r.result); setOrigem(d); setAberta(d); }; r.readAsDataURL(arq);
  };
  return (
    <div>
      <div onDragOver={(e) => { e.preventDefault(); setSobre(true); }} onDragLeave={() => setSobre(false)} onDrop={(e) => { e.preventDefault(); setSobre(false); ler(e.dataTransfer.files[0]); }} className={cn('flex items-center gap-5 rounded-3xl bg-white p-4 shadow-sm transition-shadow', sobre && 'shadow-[0_0_0_3px_var(--ev)]')}>
        <Marca nome={nome} cor={cor} logo={logo} className="size-24 bg-secondary shadow-none" />
        <div className="flex flex-wrap items-center gap-2"><label className="flex h-12 cursor-pointer items-center gap-2 rounded-full bg-secondary px-6 font-semibold outline-ring transition-colors focus-within:outline-3 hover:bg-[#d5dbe5]"><ImagePlus aria-hidden className="size-5" />{logo ? 'Trocar logo' : 'Enviar logo'}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { ler(e.target.files?.[0]); e.target.value = ''; }} /></label>
          {logo && <button type="button" onClick={() => setAberta(origem || logo)} className="flex h-12 items-center gap-2 rounded-full bg-secondary px-6 font-semibold outline-ring transition-colors hover:bg-[#d5dbe5] focus-visible:outline-3"><Crop aria-hidden className="size-5" />Ajustar</button>}
          {logo && tirar && <button type="button" onClick={() => { setOrigem(''); tirar(); }} className="grid size-12 place-items-center rounded-full text-muted-foreground outline-ring hover:bg-secondary focus-visible:outline-3" aria-label="Tirar logo"><X className="size-5" /></button>}</div>
      </div>
      <p role="alert" className="mt-2 font-medium text-destructive empty:hidden">{erro}</p>
      <RecortarLogo src={aberta} cor={cor} fechar={() => setAberta(null)} pronto={escolher} />
    </div>
  );
}

/** O domínio que se registra: de semana.escola.com.br, é escola.com.br. */
const registravel = (d: string) => { const p = d.split('.'); return p.slice(p.at(-1) === 'br' && p.length > 2 ? -3 : -2).join('.'); };
export const dominioValido = (d: string) => /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(d);
export function DominioProprio({ valor, mudar, sugestao }: { valor: string; mudar: (v: string) => void; sugestao: string }) {
  const [r, setR] = useState<{ d: string; livre: boolean | null } | null>(null);
  const d = valor.trim().toLowerCase(), ok = dominioValido(d);
  useEffect(() => {
    if (!ok) { setR(null); return; }
    const reg = registravel(d), corta = new AbortController();
    const t = setTimeout(async () => {
      try {
        const x = await fetch(reg.endsWith('.br') ? `https://rdap.registro.br/domain/${reg}` : `https://rdap.org/domain/${reg}`, { signal: corta.signal, referrerPolicy: 'no-referrer' });
        setR({ d: reg, livre: x.status === 404 ? true : x.ok ? false : null });
      } catch { if (!corta.signal.aborted) setR({ d: reg, livre: null }); }
    }, 500);
    return () => { clearTimeout(t); corta.abort(); };
  }, [d, ok]);
  const atual = ok && r?.d === registravel(d) ? r : null;
  const lojas: [string, string][] = [[/\.br$/.test(d) ? 'Registro.br' : 'Cloudflare', /\.br$/.test(d) ? `https://registro.br/busca-dominio/?fqdn=${encodeURIComponent(registravel(d))}` : 'https://www.cloudflare.com/products/registrar/'], ['Hostinger', 'https://www.hostinger.com/br/registro-de-dominio']];
  return (
    <div>
      <label className="flex h-15 items-center gap-3 rounded-2xl bg-white pr-4 pl-5 text-lg shadow-sm focus-within:outline-3 focus-within:outline-ring"><input aria-label="Seu domínio" value={valor} onChange={(e) => mudar(e.target.value.toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''))} autoCapitalize="none" spellCheck={false} placeholder={sugestao} className="h-full min-w-0 flex-1 bg-transparent font-semibold outline-none placeholder:font-normal" />{ok && (atual ? atual.livre ? <Check aria-hidden className="size-5 text-[#17653f]" /> : <CircleHelp aria-hidden className="size-5 text-muted-foreground" /> : <LoaderCircle aria-hidden className="size-5 animate-spin text-muted-foreground" />)}</label>
      {!valor && <button type="button" onClick={() => mudar(sugestao)} className="mt-2 rounded-full px-1 font-medium underline underline-offset-4 outline-ring focus-visible:outline-3">Usar {sugestao}</button>}
      <div aria-live="polite">{atual && <div className="mt-3 flex min-h-11 flex-wrap items-center gap-2"><span className="mr-1">{atual.livre ? <><b className="font-semibold text-[#17653f]">Livre.</b> Compre em</> : atual.livre === false ? <><b className="font-semibold">{atual.d}</b> já tem dono. Se é seu, é só conectar.</> : 'Não deu para conferir se está livre.'}</span>
        {atual.livre !== false && lojas.map(([t, u]) => <a key={t} href={u} target="_blank" rel="noopener noreferrer" className="flex h-10 items-center gap-2 rounded-full bg-white px-4 font-semibold shadow-sm outline-ring hover:shadow-md focus-visible:outline-3">{t}<ExternalLink aria-hidden className="size-4" /></a>)}</div>}</div>
    </div>
  );
}
