/* O cadastro de quem é de fora: a conta (nome, e-mail e senha), o que mais o evento pergunta e a mensagem do fim. */
import { Check, KeyRound, Mail, Plus, UserRound } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import type { Campos, FormInscricao } from '@/lib/api';
import { CAMPOS, EXTRAS } from '@/lib/formulario';
import { cn } from '@/lib/utils';
import { Campo } from './pecas';
import { Perguntas } from './Perguntas';

export const PADRAO = Object.fromEntries(
  CAMPOS.map(([k]) => [k, ['email', 'matricula', 'curso', 'instituicao'].includes(k)]),
) as Campos;
const ficha = 'flex h-11 items-center gap-2 rounded-full px-4.5 font-medium';

/** Sempre presente: é com isto que a pessoa entra de novo depois. */
export function Conta() {
  return (
    <div role="group" aria-label="Conta da pessoa">
      <h3 className="mb-3 text-lg">A pessoa cria uma conta</h3>
      <ul className="grid grid-cols-3 gap-2">
        {([['Nome', UserRound], ['E-mail', Mail], ['Senha', KeyRound]] as const).map(([t, Ic]) => (
          <li key={t} className="flex h-13 min-w-0 items-center justify-center gap-2 rounded-2xl bg-secondary/60 font-semibold">
            <Ic aria-hidden className="size-5 shrink-0 text-(--ev-forte) max-sm:hidden" />
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Cadastro({ f, mudar }: { f: FormInscricao; mudar: (d: Partial<FormInscricao>) => void }) {
  const campos = f.campos || PADRAO;
  return (
    <>
      <Conta />
      <div role="group" aria-label="O que mais a pessoa informa">
        <h3 className="mb-3 text-lg">Pergunte também</h3>
        <div className="flex flex-wrap gap-2">
          {EXTRAS.map(([k, t]) => {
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
