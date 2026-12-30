/* O nome que a pessoa escolhe no endereço grátis: feira.site.com.br, ou site/feira quando não há domínio para isso. */
import { Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

type Resposta = { slug: string; livre: boolean; motivo: string; sugestao: string };
export type Livre = { ok: boolean; motivo: string; sugestao: string } | null;

/** Confere se o nome está livre enquanto a pessoa digita. Sem pedido, não confere nada. */
export function useLivre(pedido: string, responder?: (r: Resposta) => boolean | void) {
  const [livre, setLivre] = useState<Livre>(null);
  useEffect(() => {
    if (pedido.trim().length < 3) {
      setLivre(null);
      return;
    }
    let vale = true;
    const t = setTimeout(async () => {
      try {
        const r = await api.get<Resposta>(`/eventos/endereco?slug=${encodeURIComponent(pedido)}`);
        if (vale) setLivre({ ok: responder?.(r) || r.livre, motivo: r.motivo, sugestao: r.sugestao });
      } catch {
        /* ao salvar, o servidor confere de novo */
      }
    }, 300);
    return () => {
      vale = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedido]);
  return livre;
}

export function NomeDoEndereco({
  valor,
  mudar,
  base,
  livre,
  desligado,
  className,
  children,
}: {
  valor: string;
  mudar: (v: string) => void;
  /** Domínio dos endereços grátis. Sem ele, o evento abre em <site>/<nome>. */
  base: string | null;
  livre: Livre;
  desligado?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const fixo = 'shrink-0 text-muted-foreground max-sm:max-w-[45%] max-sm:truncate';
  return (
    <>
      <div
        className={cn(
          'flex min-h-15 items-center gap-2 rounded-2xl pr-2 pl-4 sm:pl-5 sm:text-lg focus-within:outline-3 focus-within:outline-ring',
          className,
        )}
      >
        <label className="flex min-w-0 flex-1 items-center">
          {!base && <span className={fixo}>{location.host}/</span>}
          <input
            aria-label="Nome no endereço"
            value={valor}
            disabled={desligado}
            onChange={(x) => mudar(x.target.value.toLowerCase().replace(/\s+/g, '-'))}
            maxLength={40}
            autoCapitalize="none"
            spellCheck={false}
            placeholder="seu-evento"
            className={cn(
              'h-13 min-w-0 bg-transparent font-semibold outline-none',
              base ? 'field-sizing-content max-w-full min-w-8 shrink-0' : 'flex-1',
            )}
          />
          {base && <span className="min-w-0 truncate text-muted-foreground">.{base}</span>}
        </label>
        {livre?.ok && <Check className="size-5 shrink-0 text-[#17653f]" aria-label="Livre" />}
        {children}
      </div>
      {livre && !livre.ok && (
        <p role="status" className="mt-2 flex flex-wrap items-center gap-3 font-medium text-destructive">
          {livre.motivo}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="text-foreground"
            onClick={() => mudar(livre.sugestao)}
          >
            Usar {livre.sugestao}
          </Button>
        </p>
      )}
    </>
  );
}
