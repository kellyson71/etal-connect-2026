/* O que a pessoa preenche quando não entra com uma conta: dados prontos, perguntas do evento e a mensagem do fim. */
import { Check, Plus } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import type { Campos, FormInscricao } from '@/lib/api';
import { CAMPOS } from '@/lib/formulario';
import { cn } from '@/lib/utils';
import { Campo } from './pecas';
import { Perguntas } from './Perguntas';

export const PADRAO = Object.fromEntries(
  CAMPOS.map(([k]) => [k, ['email', 'matricula', 'curso', 'instituicao'].includes(k)]),
) as Campos;
const ficha = 'flex h-11 items-center gap-2 rounded-full px-4.5 font-medium';

export function Cadastro({ f, mudar }: { f: FormInscricao; mudar: (d: Partial<FormInscricao>) => void }) {
  const campos = f.campos || PADRAO;
  return (
    <>
      <div role="group" aria-label="Dados que a pessoa informa">
        <h3 className="mb-3 text-lg">Dados da pessoa</h3>
        <div className="flex flex-wrap gap-2">
          <span className={cn(ficha, 'bg-ev text-ev-tinta')}>
            <Check aria-hidden className="size-4.5" />
            Nome
          </span>
          {CAMPOS.map(([k, t]) => {
            const on = campos[k];
            const Ic = on ? Check : Plus;
            return (
              <button
                key={k}
                type="button"
                aria-pressed={on}
                onClick={() => mudar({ campos: { ...campos, [k]: !on } })}
                className={cn(
                  ficha,
                  'outline-ring transition-colors focus-visible:outline-3',
                  on ? 'bg-ev text-ev-tinta' : 'bg-secondary/60 text-muted-foreground hover:bg-secondary',
                )}
              >
                <Ic aria-hidden className="size-4.5" />
                {t}
              </button>
            );
          })}
        </div>
      </div>
      <Perguntas titulo="Perguntas" lista={f.perguntas} mudar={(perguntas) => mudar({ perguntas })} />
      <Campo rotulo="Mensagem depois de se inscrever">
        <Textarea
          rows={2}
          maxLength={600}
          value={f.mensagem}
          placeholder="Ex.: traga jaleco para as oficinas de laboratório"
          onChange={(x) => mudar({ mensagem: x.target.value })}
          className="bg-white text-base md:text-base"
        />
      </Campo>
    </>
  );
}
