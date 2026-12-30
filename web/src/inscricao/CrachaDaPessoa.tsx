/* O crachá que a pessoa vai usar, com o modelo que a organização escolheu. Acompanha o que ela escreve. */
import { useDeferredValue, useEffect, useState } from 'react';
import { CrachaVivo, useFrentes, type Arte } from '@/components/CrachaVivo';
import { POSICOES, type CrachaSalvo } from '@/lib/arteCracha';
import { arteDoEvento } from '@/lib/arquivosCracha';
import { EXEMPLO, useDados, type Api, type Evento } from '@/lib/api';

/** Quem está se inscrevendo, do jeito que sai no crachá. */
export type Rosto = { nome: string; linha: string; foto?: string | null };

/* No lugar da foto enquanto ninguém se identificou. */
const SEM_FOTO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="#e6ebf3"/><g fill="#a5b1c7"><circle cx="200" cy="158" r="68"/><circle cx="200" cy="398" r="142"/></g></svg>')}`;

/** A arte pronta para desenhar; vazia até saber qual modelo o evento usa. */
export function useArteDaPessoa(ev: Api, e: Evento | undefined, { nome, linha, foto }: Rosto): Arte | null {
  const { dados } = useDados(() => ev.get<{ ajustes?: { cracha?: CrachaSalvo | null } }>('/marca').then((r) => ({ c: r.ajustes?.cracha })).catch(() => ({ c: null })), [ev]);
  if (!dados || !e) return null;
  const { c } = dados, daqui = (u?: string | null) => (u?.startsWith('/api/') && !EXEMPLO ? ev.url(u.slice(4)) : u || '');
  const modelo = c?.modelo || (c?.arte ? 'proprio' : 'classico'), proprio = modelo === 'proprio';
  return {
    ...arteDoEvento(e), logo: daqui(e.logo), modelo, fundo: proprio ? daqui(c?.arte) : '', posicoes: proprio ? c?.posicoes || POSICOES.proprio : null,
    pessoa: nome.trim() || 'Seu nome', foto: daqui(foto) || (nome.trim() ? '' : SEM_FOTO), campos: [['Curso', linha.trim() || 'Participante']],
  };
}

export function useLargo() {
  const [v, setV] = useState(() => matchMedia('(min-width: 1024px)').matches);
  useEffect(() => { const m = matchMedia('(min-width: 1024px)'), f = () => setV(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return v;
}

/** Pendurado no alto da página, ao lado do formulário. Na confirmação ele gira. */
export function CrachaPendurado({ arte, festa }: { arte: Arte; festa: boolean }) {
  // Vai ao verso e volta para o nome.
  const [virar, setVirar] = useState(0);
  useEffect(() => { if (!festa) return; const ts = [150, 1500].map((t, i) => setTimeout(() => setVirar(i + 1), t)); return () => ts.forEach(clearTimeout); }, [festa]);
  return <div className="pointer-events-none absolute inset-0 z-20"><div className="mx-auto h-full max-w-6xl">
    <div role="img" aria-label={`Crachá de ${arte.pessoa}`} className="pointer-events-auto sticky top-0 ml-auto h-[min(760px,100dvh)] w-[420px] animate-in duration-500 fade-in motion-reduce:animate-none">
      <CrachaVivo arte={arte} virar={virar} size={0.72} strapLength={0.3} breeze={0} damping={0.7} className="absolute! inset-0" /></div></div></div>;
}

/** O mesmo crachá, parado, para o celular. */
export function CrachaParado({ arte }: { arte: Arte }) {
  const [frente] = useFrentes([useDeferredValue(arte)], 560);
  return <div role="img" aria-label={`Crachá de ${arte.pessoa}`} className="relative mx-auto aspect-[1024/1440] w-full max-w-64 rounded-[1.2rem] bg-white shadow-[0_30px_50px_-26px_#141b2b99]">
    {frente && <img src={frente} alt="" className="size-full rounded-[inherit]" />}<span aria-hidden className="absolute top-[4.2%] left-[39.2%] h-[3.3%] w-[21.6%] rounded-full bg-background" /></div>;
}
