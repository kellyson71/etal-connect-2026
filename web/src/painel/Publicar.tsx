import { ArrowRight, CalendarDays, ExternalLink, Globe, MapPin, Send } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { EXEMPLO, enderecoCurto, type Atividade, type FormInscricao } from '@/lib/api';
import { periodo } from '@/lib/datas';
import { CAMPOS } from '@/lib/formulario';
import { urlDaLogo } from '@/lib/marca';
import { PAINEL } from '@/lib/rota';
import { cn } from '@/lib/utils';
import { useEvento } from './App';
import { Celular, TelaInscricao } from './Telas';

export type Previa = { i: FormInscricao; as: Atividade[] };

export function Telefone({ dados, className }: { dados: Previa; className?: string }) {
  const { evento: e } = useEvento();
  const parado = useReducedMotion();
  const { i, as } = dados;
  const campos = CAMPOS.map(([k]) => k).filter((k) => i.campos?.[k] ?? ['email', 'matricula', 'curso', 'instituicao'].includes(k));
  return <motion.div aria-hidden inert className={cn('pointer-events-none relative mx-auto w-full max-w-72 text-foreground', className)}
    initial={parado ? false : { y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}>
    <Celular className="absolute! inset-x-0 top-0"><TelaInscricao
      e={{ nome: e.nome, cor: e.cor, logo: urlDaLogo(e.logo, e.slug), quando: periodo(e.inicio, e.fim, false), local: e.modalidade === 'online' ? 'Online' : e.local }}
      modo={i.modo} campos={campos} perguntas={i.perguntas} atividades={as.filter((a) => a.inscricao?.aberta)} /></Celular>
  </motion.div>;
}

export function Publicar({ dados, resolver }: { dados?: Previa; resolver: (campo: string) => void }) {
  const { evento: e, podePublicar, mudarEstado } = useEvento();
  const [indo, setIndo] = useState(false);
  const parado = useReducedMotion();
  const esperando = !!e.publicacaoPedidaEm && !podePublicar;
  const publicar = async () => {
    if (indo) return;
    setIndo(true);
    try {
      if (!parado) await new Promise((ok) => setTimeout(ok, 400));
      await mudarEstado('publicar');
    } finally { setIndo(false); }
  };
  const local = e.modalidade === 'online' ? 'Online' : e.local && [e.local, e.cidade].filter(Boolean).join(', ');
  return <div className="grid flex-1 grid-cols-[minmax(0,1fr)] items-stretch gap-5 sm:grid-cols-[minmax(0,1fr)_42%] lg:gap-8">
    <div className="flex min-w-0 flex-col justify-center gap-5 sm:py-6 lg:gap-7">
      <h2 className="text-[clamp(1.9rem,3.5vw,3.25rem)] leading-[1.04] tracking-[-0.04em] [overflow-wrap:anywhere]">{e.nome}</h2>
      <div className="grid gap-3 text-[16px] font-medium [overflow-wrap:anywhere] [&_svg]:size-5 [&_svg]:shrink-0 [&_svg]:text-(--ev-forte)">
        <p className="flex items-center gap-3"><CalendarDays />{periodo(e.inicio, e.fim, false)}{e.horaInicio && ' · ' + e.horaInicio}</p>
        {local ? <p className="flex items-center gap-3"><MapPin />{local}</p> :
          <button onClick={() => resolver('local')} className="flex w-fit items-center gap-3 rounded-lg hover:underline focus-visible:outline-2"><MapPin />Definir local</button>}
        <a className="flex items-center gap-3 rounded-lg hover:underline focus-visible:outline-2" href={`${PAINEL}/${e.slug}/ajustes?ir=endereco`}><Globe />{enderecoCurto(new URL(e.url, location.origin).href)}</a>
      </div>
      {e.faltas.map((f) => <button key={f.campo} onClick={() => resolver(f.campo)} className="flex items-center justify-between gap-3 rounded-2xl bg-[#fdeccd] p-4 text-left font-medium text-[#5a3100] focus-visible:outline-3">{f.texto}<ArrowRight className="size-5 shrink-0" /></button>)}
      {esperando ? <p role="status" className="font-semibold">Aguardando publicação</p> :
        <Button size="lg" disabled={indo || !!e.faltas.length} onClick={publicar} className="h-15 overflow-hidden rounded-full px-8 text-lg font-semibold disabled:opacity-80 sm:self-start">
          <motion.span animate={indo && !parado ? { x: [0, -3, 42], y: [0, 3, -47] } : { x: 0, y: 0 }} transition={{ duration: 0.4 }}><Send className="size-5" /></motion.span>
          {indo ? (podePublicar ? 'Publicando…' : 'Enviando…') : podePublicar ? 'Publicar' : 'Pedir publicação'}
        </Button>}
    </div>
    <div className="relative isolate flex min-h-72 flex-col overflow-hidden rounded-3xl bg-[color-mix(in_srgb,var(--ev)_11%,white)] px-4 pt-4 sm:min-h-[26rem]">
      {EXEMPLO ? <a className="vidro mb-5 inline-flex h-10 items-center gap-2 self-center rounded-full px-4 text-sm font-semibold focus-visible:outline-3" href={`${PAINEL}/${e.slug}/inscricao`}>Ver inscrição<ArrowRight className="size-4" /></a> :
      <a href={e.urlCaminho + 'inscricao'} target="_blank" rel="noopener" className="vidro mb-5 inline-flex h-10 items-center gap-2 self-center rounded-full px-4 text-sm font-semibold focus-visible:outline-3">Ver página<ExternalLink className="size-4" /></a>}
      {dados && <Telefone dados={dados} className="flex-1" />}
    </div>
  </div>;
}
