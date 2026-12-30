/* A edição detalhada divide o espaço com a grade nos monitores maiores. */
import { FileUp, Plus } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ferramenta, programacao, useDados, type Atividade, type FormInscricao, inscreveAqui } from '@/lib/api';
import { conta, diaDe, hoje, listaDias, semana } from '@/lib/datas';
import { cn } from '@/lib/utils';
import { sairPara } from '@/lib/rota';
import { useEvento } from './App';
import { Ficha } from './Atividade';
import { Grade, type Rascunho } from './Grade';
import { Abrindo, Falhou } from './pecas';

export const min = (h: string) => +h.slice(0, 2) * 60 + +h.slice(3, 5);
export const choca = (a: Atividade, b: Atividade) =>
  a.id !== b.id &&
  a.date === b.date &&
  !!a.room &&
  a.room.trim().toLowerCase() === (b.room || '').trim().toLowerCase() &&
  a.time < b.end &&
  b.time < a.end;
export const vagas = (a: Atividade) =>
  a.seats ? (a.taken >= a.seats ? 'Lotada' : `${a.taken}/${a.seats}`) : a.taken ? conta(a.taken, 'pessoa', 'pessoas') : '';

export function Programacao() {
  const { evento: e, ev, q, recarregar: doEvento } = useEvento();
  const { dados, erro, recarregar } = useDados(() => programacao(ev), [ev]);
  const { dados: inscricao } = useDados(() => ev.get<FormInscricao>('/org/inscricao'), [ev]);
  const botao = useRef<HTMLButtonElement>(null);
  const [dia, setDia] = useState(e.inicio);
  const [aberta, setAberta] = useState<Atividade | Rascunho | null>(null);
  const [previa, setPrevia] = useState<(Rascunho & { id?: string }) | null>(null);
  const [nova, setNova] = useState(0);
  const ds = useMemo(
    () => [...new Set([...listaDias(e.inicio, e.fim), ...(dados || []).map((a) => a.date)])].sort(),
    [e.inicio, e.fim, dados],
  );
  const pedida = q.get('abrir');
  const [viu, setViu] = useState(false);
  useEffect(() => {
    if (!dados || viu) return;
    const a = dados.find((x) => x.id === pedida);
    if (a) {
      setDia(a.date);
      setAberta(a);
    } else if (q.get('nova')) setNova(1);
    else if (ds.includes(hoje())) setDia(hoje());
    else if (dados.length && !dados.some((x) => x.date === e.inicio)) setDia(dados.map((x) => x.date).sort()[0]);
    setViu(true);
  }, [dados, viu, pedida, ds]);
  if (erro && !dados) return <Falhou erro={erro} denovo={recarregar} />;
  if (!dados) return <Abrindo />;
  const ordem = [...dados].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const choques = ordem.flatMap((a, i) =>
    ordem
      .slice(i + 1)
      .filter((b) => choca(a, b))
      .map((b) => [a, b]),
  );
  const fechar = () => {
    setAberta(null);
    setPrevia(null);
    requestAnimationFrame(() => botao.current?.focus({ preventScroll: true }));
  };
  return (
    <div className={cn('relative grid min-w-0 items-start gap-5', aberta && 'min-[1100px]:grid-cols-[minmax(0,1fr)_min(48%,34rem)]')}>
      <div className={cn('min-w-0', aberta && 'max-[1100px]:hidden')}>
        <div className="flex flex-wrap items-center gap-x-3">
          {ds.length > 1 && (
            <ToggleGroup
              type="single"
              value={dia}
              onValueChange={(v) => v && setDia(v)}
              aria-label="Dia"
              spacing={1}
              className={cn(
                'mb-5 max-w-full overflow-x-auto [scrollbar-width:none]',
                aberta ? ds.length <= 2 && 'hidden' : [ds.length <= 5 && 'min-[1100px]:hidden', ds.length <= 3 && 'sm:hidden'],
              )}
            >
              {ds.map((d) => (
                <ToggleGroupItem
                  key={d}
                  value={d}
                  className="h-16 min-w-16 flex-col gap-0 rounded-2xl leading-tight data-[state=on]:bg-white data-[state=on]:shadow-sm"
                >
                  <span className="text-[13px] font-normal">{semana(d)}</span>
                  <b className="font-titulo text-2xl font-semibold">{diaDe(d)}</b>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          )}
          {/* No computador, os botões ficam na linha da barra de navegação, logo acima. */}
          {!aberta && (
            <div className="ml-auto flex gap-2 max-lg:mb-5 lg:absolute lg:-top-20.5 lg:right-0">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button asChild variant="ghost" size="icon" className="size-12 rounded-full bg-white shadow-sm">
                    <a href={ferramenta(e, 'programacao')} target="_blank" rel="noopener" aria-label="Importar planilha">
                      <FileUp />
                    </a>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Importar planilha</TooltipContent>
              </Tooltip>
              <Button id="nova-atividade" ref={botao} className="h-12 rounded-full px-6 text-base lg:max-[1120px]:w-12 lg:max-[1120px]:px-0" onClick={() => setNova((n) => n + 1)}>
                <Plus />
                <span className="lg:max-[1120px]:sr-only">Nova atividade</span>
              </Button>
            </div>
          )}
        </div>
        {erro && (
          <p role="alert" className="mb-3 text-destructive">
            {erro.message}
          </p>
        )}
        {choques.map(([a, b]) => (
          <p key={a.id + b.id} className="mb-3 rounded-xl bg-[#fdeccd] px-4 py-3 text-[#5a3100]">
            <b>{a.title}</b> e <b>{b.title}</b> estão na mesma sala ({a.room}) no mesmo horário.
          </p>
        ))}
        <Grade
          pedeInscricao={!!inscricao && inscreveAqui(inscricao.modo)}
          previa={previa}
          selecionada={previa?.id}
          as={dados}
          ds={ds}
          dia={dia}
          nova={nova}
          editando={!!aberta}
          abrir={(a) => {
            if (!aberta || !('id' in aberta) || a.id !== aberta.id)
              sairPara(() => {
                setDia(a.date);
                setAberta(a);
              });
          }}
          detalhar={(r) => {
            setDia(r.data);
            setAberta(r);
          }}
          salvo={async () => {
            await recarregar();
            doEvento();
          }}
        />
      </div>
      {aberta && (
        <Ficha
          previa={setPrevia}
          mudarDia={setDia}
          key={'id' in aberta ? 'editar-' + aberta.id : 'nova'}
          a={'id' in aberta ? aberta : null}
          rascunho={'id' in aberta ? undefined : aberta}
          ds={ds}
          todas={dados}
          pedeInscricao={!!inscricao && inscreveAqui(inscricao.modo)}
          fechar={fechar}
          salvo={async (d) => {
            if (d) setDia(d);
            await recarregar();
            doEvento();
          }}
        />
      )}
    </div>
  );
}
