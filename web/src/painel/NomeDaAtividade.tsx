import { Pencil } from 'lucide-react';
import type { Ref } from 'react';
import { cn } from '@/lib/utils';

/** Nome com cara de título. Vazio, fica marcado para ninguém achar que já está definido. */
export function NomeDaAtividade({ valor, mudar, ref, desligado, grande }: { valor: string; mudar: (v: string) => void; ref?: Ref<HTMLInputElement>; desligado?: boolean; grande?: boolean }) {
  const vazio = !valor.trim();
  return (
    <label
      className={cn(
        'group flex min-w-0 flex-1 cursor-text items-center gap-2.5 rounded-xl border-2 px-3 transition-colors focus-within:border-solid focus-within:border-(--ev-forte) focus-within:bg-white',
        grande ? 'h-13' : 'h-12',
        vazio ? 'border-dashed border-[color-mix(in_srgb,var(--ev)_55%,white)] bg-[color-mix(in_srgb,var(--ev)_7%,white)]' : 'border-transparent hover:bg-secondary/60',
      )}
    >
      <Pencil aria-hidden className={cn('size-4.5 shrink-0', vazio ? 'text-(--ev-forte)' : 'text-muted-foreground')} />
      <input
        ref={ref}
        autoFocus={!grande}
        disabled={desligado}
        aria-label="Nome da atividade"
        placeholder="Nome da atividade"
        value={valor}
        maxLength={300}
        onChange={(x) => mudar(x.target.value)}
        className={cn(
          'h-full min-w-0 flex-1 bg-transparent font-titulo text-xl font-semibold outline-none placeholder:font-medium placeholder:text-muted-foreground',
          grande && 'md:text-2xl',
        )}
      />
    </label>
  );
}
