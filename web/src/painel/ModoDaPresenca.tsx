/* Como a presença funciona: o QR que troca, um QR só, ou a equipe lendo o crachá de cada pessoa. */
import { Check, IdCard, Printer, QrCode, RefreshCw, type LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { mensagem, type Api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Lados } from './pecas';

export type Modo = 'muda' | 'fixo' | 'os_dois' | 'cracha';
export type Regras = { qr: Modo; passo: number; carencia: number };
const MODOS: [Modo, string, string, LucideIcon][] = [
  ['muda', 'QR que troca', 'Muda sozinho na tela', RefreshCw],
  ['fixo', 'QR fixo', 'Um só, dá para imprimir', QrCode],
  ['cracha', 'Ler o crachá', 'A equipe escaneia cada pessoa', IdCard],
];
const com = (v: number, opcoes: [string, string][], un: string) => (opcoes.some(([k]) => k === String(v)) ? opcoes : [...opcoes, [String(v), `${v} ${un}`] as [string, string]].sort((a, b) => +a[0] - +b[0]));

export function ModoDaPresenca({ ev, regras, aberto, fechar, mudou }: { ev: Api; regras: Regras; aberto: boolean; fechar: () => void; mudou: () => void }) {
  const [r, setR] = useState(regras);
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  useEffect(() => { if (aberto) { setR({ ...regras, qr: regras.qr === 'os_dois' ? 'muda' : regras.qr }); setErro(''); } }, [aberto, regras]);
  const salvar = async () => {
    setIndo(true); setErro('');
    try { await ev.put('/org/configuracoes/presenca', r); toast.success('Presença atualizada'); mudou(); fechar(); } catch (x) { setErro(mensagem(x)); } finally { setIndo(false); }
  };
  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && fechar()}>
      <DialogContent className="max-h-[94dvh] gap-5 overflow-y-auto rounded-[2rem] p-6 sm:max-w-lg">
        <DialogHeader><DialogTitle className="text-2xl">Como registrar a presença</DialogTitle><DialogDescription className="sr-only">Escolha entre o QR que troca, o QR fixo e a leitura do crachá</DialogDescription></DialogHeader>
        <RadioGroup value={r.qr} onValueChange={(qr) => setR({ ...r, qr: qr as Modo })} aria-label="Como registrar a presença" className="grid gap-2">
          {MODOS.map(([k, t, nota, Ic]) => { const sim = r.qr === k; return (
            <label key={k} className={cn('flex cursor-pointer items-center gap-4 rounded-3xl p-3 transition-colors has-focus-visible:outline-3 has-focus-visible:outline-ring', sim ? 'bg-[color-mix(in_srgb,var(--ev)_13%,white)]' : 'bg-secondary/70 hover:bg-secondary')}>
              <span className={cn('grid size-14 shrink-0 place-items-center rounded-2xl transition-colors', sim ? 'bg-ev text-ev-tinta' : 'bg-white text-muted-foreground')}><motion.span key={String(sim)} initial={sim && k === 'muda' ? { rotate: -180 } : false} animate={{ rotate: 0 }}><Ic aria-hidden className="size-6" /></motion.span></span>
              <span className="min-w-0 flex-1"><b className="block text-[17px] font-semibold">{t}</b><span className="text-[15px] text-muted-foreground">{nota}</span></span>
              <RadioGroupItem value={k} className="sr-only" /><span aria-hidden className={cn('mr-1 grid size-7 place-items-center rounded-full', sim ? 'bg-ev text-ev-tinta' : 'border-2 border-input bg-white')}>{sim && <Check className="size-4" />}</span>
            </label>); })}
        </RadioGroup>
        {r.qr === 'muda' && <div className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold">Troca a cada</span><Lados rotulo="Troca a cada" valor={String(r.passo)} mudar={(v) => setR({ ...r, passo: +v })} opcoes={com(r.passo, [['15', '15 s'], ['30', '30 s'], ['60', '1 min']], 's')} /></div>
          <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold">Tempo para fazer login</span><Lados rotulo="Tempo para fazer login" valor={String(r.carencia)} mudar={(v) => setR({ ...r, carencia: +v })} opcoes={com(r.carencia, [['2', '2 min'], ['5', '5 min'], ['10', '10 min']], 'min')} /></div>
        </div>}
        {r.qr === 'fixo' && regras.qr === 'fixo' && <Button asChild variant="secondary" className="h-12 rounded-full text-base"><a href={ev.url('/org/qrs')} target="_blank" rel="noopener"><Printer />Imprimir os QRs</a></Button>}
        <p role="alert" className="font-medium text-destructive empty:hidden">{erro}</p>
        <Button disabled={indo} onClick={salvar} className="h-13 rounded-full bg-ev text-base font-semibold text-ev-tinta hover:bg-ev/90">{indo ? 'Salvando…' : 'Salvar'}</Button>
      </DialogContent>
    </Dialog>
  );
}
