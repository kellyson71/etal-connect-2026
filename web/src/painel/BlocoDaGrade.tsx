/* O que aparece dentro de cada bloco da programação: nome, horário e sinais do que já foi preenchido. */
import { CalendarPlus2, Copy, EllipsisVertical, Paperclip, TicketCheck, TriangleAlert, UserRound, UserRoundPlus, type LucideIcon } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { Atividade } from '@/lib/api';
import { urlDaLogo } from '@/lib/marca';
import { cn } from '@/lib/utils';
import { useEvento } from './App';
import { vagas } from './Programacao';

/** Nestas ninguém precisa conduzir, então não há o que cobrar. */
const SEM_PESSOA = ['Intervalo', 'Credenciamento', 'Abertura', 'Encerramento'];
const bola = 'grid size-6 shrink-0 place-items-center overflow-hidden rounded-full';

function Sinal({ Ic, texto, falta }: { Ic: LucideIcon; texto: string; falta?: boolean }) {
  return (
    <span title={texto} className={cn(bola, falta ? 'border-[1.5px] border-dashed border-white/85' : 'bg-white/22')}>
      <Ic aria-hidden className="size-3.5" />
      <span className="sr-only">{texto}</span>
    </span>
  );
}

function Sinais({ a, comNome }: { a: Atividade; comNome: boolean }) {
  const { evento } = useEvento();
  const pessoas = [{ nome: a.speaker, foto: a.speakerPhoto }, ...(a.guests || []).map((g) => ({ nome: g.name, foto: g.speakerPhoto }))].filter(
    (p) => p.nome,
  );
  const nomes = pessoas.map((p) => p.nome).join(', ');
  return (
    <span className="flex min-w-0 items-center gap-1">
      {pessoas.length > 0 ? (
        <span title={nomes} className="flex min-w-0 items-center gap-1.5">
          <span className="flex -space-x-1.5">
            {pessoas.slice(0, 3).map((p, i) => (
              <span key={i} className={cn(bola, 'bg-white text-[#141b2b] ring-[1.5px] ring-white')}>
                {p.foto ? (
                  <img src={urlDaLogo(p.foto, evento.slug)} alt="" className="size-full object-cover" />
                ) : (
                  <UserRound aria-hidden className="size-3.5" />
                )}
              </span>
            ))}
          </span>
          <span className={comNome ? 'truncate text-[13px] font-medium' : 'sr-only'}>{nomes}</span>
        </span>
      ) : (
        !SEM_PESSOA.includes(a.type) && <Sinal Ic={UserRoundPlus} texto="Falta quem conduz" falta />
      )}
      {a.inscricao?.aberta && <Sinal Ic={TicketCheck} texto="Pede inscrição" />}
      {!!a.materials?.length && <Sinal Ic={Paperclip} texto="Tem materiais" />}
    </span>
  );
}

function Mais({ a, duplicar, outra }: { a: Atividade; duplicar: () => void; outra: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          data-menu
          aria-label={`Opções de ${a.title}`}
          className="absolute top-0.5 right-0.5 grid size-7 cursor-pointer place-items-center rounded-full outline-white hover:bg-white/22 focus-visible:outline-2 aria-expanded:bg-white/28"
        >
          <EllipsisVertical aria-hidden className="size-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 rounded-2xl p-1.5" onCloseAutoFocus={(x) => x.preventDefault()}>
        <DropdownMenuItem className="min-h-11 rounded-xl text-base" onSelect={duplicar}>
          <Copy />
          Duplicar
        </DropdownMenuItem>
        <DropdownMenuItem className="min-h-11 rounded-xl text-base" onSelect={outra}>
          <CalendarPlus2 />
          Criar outra neste horário
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function BlocoDaGrade({ a, titulo, horario, minutos, choque, duplicar, outra }: {
  a?: Atividade;
  titulo: string;
  horario: string;
  minutos: number;
  choque: boolean;
  /** Sem estas ações, o bloco não mostra os três pontinhos. */
  duplicar?: (a: Atividade) => void;
  outra?: (a: Atividade) => void;
}) {
  const menu = a && duplicar && outra;
  const curto = minutos <= 30;
  const alto = minutos >= 120;
  return (
    <div className={cn('relative flex h-full overflow-hidden px-2 leading-tight', menu && 'pr-8', alto ? 'flex-col gap-1 py-1' : 'items-start gap-1.5', !alto && (minutos > 60 ? 'py-1' : 'py-0.5'))}>
      <div className={cn('min-w-0', !alto && 'flex-1')}>
        <b className={cn('text-sm leading-[1.2] font-semibold', alto ? 'line-clamp-2' : 'line-clamp-1')}>
          {choque && <TriangleAlert aria-label="Mesma sala no mesmo horário" className="mr-1 inline size-3.5" />}
          {titulo}
        </b>
        {!curto && (
          <span className="block truncate text-[13px] leading-[1.2]">
            {horario}
            {a?.room ? `, ${a.room}` : ''}
            {a && vagas(a) ? `, ${vagas(a)}` : ''}
          </span>
        )}
      </div>
      {a && <Sinais a={a} comNome={alto} />}
      {menu && <Mais a={a} duplicar={() => duplicar(a)} outra={() => outra(a)} />}
    </div>
  );
}
