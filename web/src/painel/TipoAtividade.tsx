import {
  BadgeCheck,
  Check,
  ChevronsUpDown,
  Coffee,
  GraduationCap,
  Hammer,
  Images,
  MessagesSquare,
  Mic,
  Plus,
  Tag,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { Atividade } from '@/lib/api';

const tipos = new Map<string, [string, LucideIcon]>([
  ['Palestra', ['#2f5fb3', Mic]],
  ['Minicurso', ['#0b766f', GraduationCap]],
  ['Oficina', ['#ac501b', Hammer]],
  ['Mesa-redonda', ['#8a3b7a', MessagesSquare]],
  ['Mostra', ['#57721e', Images]],
  ['Competição', ['#b02a37', Trophy]],
  ['Credenciamento', ['#4a5468', BadgeCheck]],
  ['Intervalo', ['#585570', Coffee]],
]);
const chave = (t: string) => t.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
export function tom(t: string) {
  const fixo = tipos.get(t);
  if (fixo) return fixo[0];
  let h = 0;
  for (const c of chave(t)) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${h} 56% 33%)`;
}

export const iconeDoTipo = (t: string) => tipos.get(t)?.[1] || Tag;

function Sinal({ tipo }: { tipo: string }) {
  const Icone = iconeDoTipo(tipo);
  return (
    <span className="grid size-7 shrink-0 place-items-center rounded-[9px] text-white" style={{ backgroundColor: tom(tipo) }}>
      <Icone aria-hidden className="size-4 text-white" />
    </span>
  );
}

export function TipoAtividade({ valor, mudar, todas }: { valor: string; mudar: (v: string) => void; todas: Atividade[] }) {
  const [aberto, abrir] = useState(false);
  const [busca, buscar] = useState('');
  const [criando, setCriando] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const nomes = new Set(['outro']);
  const filtrar = (t: string) => {
    const k = chave(t);
    if (!k || nomes.has(k)) return false;
    nomes.add(k);
    return k.includes(chave(busca));
  };
  const usadas = todas.map((a) => a.type).filter(filtrar);
  const sugestoes = [...tipos.keys()].filter(filtrar);
  const novo = busca.trim();
  const existe = nomes.has(chave(novo));
  const podeCriar = novo.length >= 2 && !existe;
  const escolher = (t: string) => {
    mudar(t);
    abrir(false);
  };
  const grupo = (titulo: string, lista: string[]) =>
    lista.length > 0 && (
      <CommandGroup heading={titulo}>
        {lista.map((t) => (
          <CommandItem key={t} value={t} onSelect={() => escolher(t)} className="min-h-11 cursor-pointer rounded-xl text-base">
            <Sinal tipo={t} />
            <span className="min-w-0 flex-1 wrap-anywhere">{t}</span>
            {valor === t && <Check aria-label="Selecionado" />}
          </CommandItem>
        ))}
      </CommandGroup>
    );
  return (
    <Popover
      open={aberto}
      onOpenChange={(v) => {
        buscar('');
        setCriando(false);
        abrir(v);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              buscar('');
              setCriando(false);
              abrir(true);
            }
          }}
          aria-expanded={aberto}
          aria-label={`Tipo, ${valor}`}
          className="flex h-11 w-full min-w-0 items-center gap-2.5 rounded-lg border border-input bg-white pr-3 pl-2 text-left font-medium shadow-xs outline-ring focus-visible:outline-3"
        >
          <Sinal tipo={valor} />
          <span className="flex-1 truncate">{valor}</span>
          <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={12}
        aria-label="Tipo de atividade"
        className="w-[max(17rem,var(--radix-popover-trigger-width))] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl p-1 shadow-xl"
      >
        <Command shouldFilter={false} label="Tipo de atividade" className="**:data-[slot=command-input-wrapper]:h-11">
          <CommandInput
            ref={campo}
            placeholder={criando ? 'Nome do novo tipo' : 'Buscar tipo'}
            maxLength={40}
            value={busca}
            onValueChange={buscar}
            onKeyDown={(e) => {
              // Enter escolhe o tipo encontrado; só cria quando a pessoa pediu ou quando nada combina.
              if (e.key !== 'Enter' || (!criando && (usadas.length || sugestoes.length))) return;
              if (podeCriar) {
                e.preventDefault();
                escolher(novo);
              }
            }}
            className="text-base"
          />
          {!(novo && existe) && (
            <button
              type="button"
              disabled={criando && !podeCriar}
              onClick={() => {
                if (podeCriar) return escolher(novo);
                setCriando(true);
                campo.current?.focus();
              }}
              className="foco m-1 mt-2 flex min-h-12 items-center gap-2.5 rounded-xl bg-ev px-3 text-left font-semibold text-ev-tinta outline-ring transition-opacity hover:bg-ev/90 focus-visible:outline-3 disabled:opacity-45"
            >
              <Plus aria-hidden className="size-5 shrink-0" />
              <span className="min-w-0 flex-1 wrap-anywhere">{podeCriar ? `Criar “${novo}”` : 'Criar tipo'}</span>
            </button>
          )}
          <CommandList className="max-h-[min(19rem,42dvh)]">
            {(!criando || novo) && grupo('Neste evento', usadas)}
            {(!criando || novo) && grupo('Sugestões', sugestoes)}
            {chave(novo) === 'outro' && (
              <p role="status" className="p-3 text-sm text-muted-foreground">
                Escreva um nome mais específico.
              </p>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
