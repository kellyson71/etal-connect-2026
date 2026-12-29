/* Peças do painel: rótulos, seletores, confirmação e estados de espera, todas em cima do shadcn/ui. */
import { CalendarDays, Check, Copy } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { ptBR } from 'react-day-picker/locale';
import { toast } from 'sonner';
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { mensagem, type ErroApi, type Evento } from '@/lib/api';
import { dias, hoje, periodo } from '@/lib/datas';
import { cn } from '@/lib/utils';

export const entrada = 'h-11 bg-white text-base md:text-base';

export function Campo({ rotulo, nota, erro, children, className }: { rotulo: string; nota?: ReactNode; erro?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block min-w-0', className)}>
      <span className="mb-1.5 block text-[15px] font-semibold">{rotulo}</span>
      {children}
      {(erro || nota) && <span className={cn('mt-1.5 block text-sm', erro ? 'font-medium text-destructive' : 'text-muted-foreground')}>{erro || nota}</span>}
    </label>
  );
}

const NADA = '__nada';
export function Escolha({ valor, mudar, opcoes, rotulo, className }: { valor: string; mudar: (v: string) => void; opcoes: [string, string][]; rotulo: string; className?: string }) {
  return (
    <Select value={valor || NADA} onValueChange={(v) => mudar(v === NADA ? '' : v)}>
      <SelectTrigger aria-label={rotulo} className={cn('w-full bg-white text-base data-[size=default]:h-11', className)}><SelectValue /></SelectTrigger>
      <SelectContent>{opcoes.map(([v, t]) => <SelectItem key={v} value={v || NADA} className="min-h-9 text-[15px]">{t}</SelectItem>)}</SelectContent>
    </Select>
  );
}

export function Chave({ ligado, mudar, titulo, nota, extra }: { ligado: boolean; mudar: (v: boolean) => void; titulo: string; nota?: string; extra?: ReactNode }) {
  return (
    <div className="flex items-center gap-4 border-t py-3.5 first:border-t-0">
      <label className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-5">
        <span><b className="block font-semibold">{titulo}</b>{nota && <span className="block text-sm text-muted-foreground">{nota}</span>}</span>
        <Switch checked={ligado} onCheckedChange={mudar} aria-label={titulo} className="scale-125 data-[state=checked]:bg-[#17653f] data-[state=unchecked]:bg-[#7c879b]" />
      </label>
      {extra}
    </div>
  );
}

const isoDe = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
const dataDe = (s: string) => new Date(`${s}T12:00:00`);
/** Começo e fim no mesmo calendário: escolher o período é um gesto só. */
export function Periodo({ inicio, fim, mudar }: { inicio: string; fim: string; mudar: (i: string, f: string) => void }) {
  const [aberto, setAberto] = useState(false);
  const n = dias(inicio, fim) + 1;
  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="h-11 w-full justify-start bg-white text-base font-normal">
          <CalendarDays className="text-muted-foreground" />{periodo(inicio, fim)}<span className="ml-auto text-sm text-muted-foreground">{n === 1 ? '1 dia' : `${n} dias`}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2">
        <Calendar mode="range" locale={ptBR} defaultMonth={dataDe(inicio)} selected={{ from: dataDe(inicio), to: dataDe(fim) }}
          onSelect={(r) => r?.from && mudar(isoDe(r.from), isoDe(r.to || r.from))} className="[--cell-size:2.5rem]" />
        <p className="px-3 pb-2 text-sm text-muted-foreground">Toque no primeiro e no último dia.</p>
      </PopoverContent>
    </Popover>
  );
}

export async function copiar(texto: string, aviso = 'Link copiado') {
  try { await navigator.clipboard.writeText(texto); toast.success(aviso); } catch { toast.error(`Não deu para copiar. Selecione e copie: ${texto}`); }
}
export function BotaoCopiar({ texto, children, className, ...p }: { texto: string; children?: ReactNode; className?: string } & Pick<React.ComponentProps<typeof Button>, 'variant' | 'size'>) {
  const [ok, setOk] = useState(false);
  return (
    <Button type="button" variant="outline" aria-label={children ? undefined : 'Copiar'} className={className} {...p}
      onClick={() => { copiar(texto, 'Copiado'); setOk(true); setTimeout(() => setOk(false), 1600); }}>
      {ok ? <Check /> : <Copy />}{children}
    </Button>
  );
}

/** Pergunta antes do que não tem volta. O erro aparece nela mesma. */
export function Confirmar({ aberto, fechar, titulo, children, acao, perigo, fazer }: { aberto: boolean; fechar: () => void; titulo: string; children: ReactNode; acao: string; perigo?: boolean; fazer: () => Promise<unknown> }) {
  const [indo, setIndo] = useState(false);
  const [erro, setErro] = useState('');
  return (
    <AlertDialog open={aberto} onOpenChange={(v) => { if (!v) { setErro(''); fechar(); } }}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{titulo}</AlertDialogTitle><AlertDialogDescription asChild><div className="text-base text-muted-foreground">{children}</div></AlertDialogDescription></AlertDialogHeader>
        <p role="alert" className="text-sm font-medium text-destructive empty:hidden">{erro}</p>
        <AlertDialogFooter>
          <AlertDialogCancel>Voltar</AlertDialogCancel>
          <Button variant={perigo ? 'destructive' : 'default'} disabled={indo} onClick={async () => {
            setIndo(true); setErro('');
            try { await fazer(); fechar(); } catch (x) { setErro(mensagem(x)); } finally { setIndo(false); }
          }}>{acao}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export const Abrindo = () => <p className="abrindo py-10 text-muted-foreground" role="status">Abrindo…</p>;
export const Falhou = ({ erro, denovo }: { erro: ErroApi; denovo: () => void }) => (
  <div className="placa p-8"><p className="mb-4">{erro.message}</p><Button variant="outline" onClick={denovo}>Tentar de novo</Button></div>
);

export function faseTexto(e: Evento) {
  const h = hoje();
  if (e.fase === 'rascunho') return e.publicacaoPedidaEm ? 'Esperando aprovação' : 'Rascunho';
  if (e.fase === 'aovivo') return dias(e.inicio, e.fim) ? `Acontecendo, dia ${dias(e.inicio, h) + 1} de ${dias(e.inicio, e.fim) + 1}` : 'Acontecendo hoje';
  if (e.fase === 'depois') return 'Encerrado';
  const n = dias(h, e.inicio);
  return n === 1 ? 'Começa amanhã' : `Faltam ${n} dias`;
}
