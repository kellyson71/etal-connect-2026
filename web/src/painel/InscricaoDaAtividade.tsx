/* Topo da ficha: se a atividade pede inscrição e com quais outras ela não combina. */
import { CalendarX2, TicketCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { Atividade } from '@/lib/api';
import { diaDe, semana } from '@/lib/datas';
import { cn } from '@/lib/utils';

const nomes = (as: Atividade[]) => (as.length === 1 ? as[0].title : `${as.length} atividades`);
const item = 'h-8 rounded-full px-4 text-[15px] font-medium data-[state=on]:bg-ev data-[state=on]:text-ev-tinta';

export function InscricaoDaAtividade({
  ligada,
  ligar,
  quando,
  outras,
  escolhidas,
  escolher,
}: {
  ligada: boolean;
  ligar: (v: boolean) => void;
  quando: { data: string; inicio: string; fim: string };
  /** As outras atividades que pedem inscrição. */
  outras: Atividade[];
  /** As que não podem ser feitas junto com esta. */
  escolhidas: string[];
  escolher: (ids: string[]) => void;
}) {
  const bate = (o: Atividade) => o.date === quando.data && o.time < quando.fim && quando.inicio < o.end;
  const batem = outras.filter(bate);
  const marcadas = batem.filter((o) => escolhidas.includes(o.id)).length;
  const separadas = outras.filter((o) => !bate(o) && escolhidas.includes(o.id));
  const semAsQueBatem = escolhidas.filter((id) => !batem.some((o) => o.id === id));
  return (
    <section
      aria-label="Inscrição"
      className={cn(
        'rounded-2xl px-4 transition-colors',
        ligada ? 'bg-[color-mix(in_srgb,var(--ev)_9%,white)]' : 'bg-secondary/60',
      )}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
        <label className="flex min-h-9 flex-1 cursor-pointer items-center gap-2.5 font-semibold whitespace-nowrap">
          <TicketCheck aria-hidden className="size-5 shrink-0 text-(--ev-forte)" />
          Pedir inscrição
          <Switch
            checked={ligada}
            onCheckedChange={ligar}
            aria-label="Pedir inscrição"
            className="ml-2 scale-125 data-[state=checked]:bg-[#17653f] data-[state=unchecked]:bg-[#7c879b]"
          />
        </label>
        {ligada && outras.length > 0 && (
          <Popover>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" className="h-9 max-w-full rounded-full bg-white">
                <CalendarX2 className="text-(--ev-forte)" />
                <span className="truncate">Não pode junto com {separadas.length ? nomes(separadas) : '…'}</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="start"
              collisionPadding={12}
              aria-label="Não pode junto com"
              className="max-h-[min(22rem,55dvh)] w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-2xl p-2 shadow-xl [scrollbar-width:thin]"
            >
              <p className="px-2 pt-1 pb-2 font-semibold">Quem se inscrever nesta não entra em:</p>
              {[...batem, ...outras.filter((o) => !bate(o))].map((o) => (
                <label
                  key={o.id}
                  className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-2 py-1 hover:bg-secondary"
                >
                  <Checkbox
                    className="size-5"
                    checked={escolhidas.includes(o.id)}
                    onCheckedChange={(v) => escolher(v ? [...escolhidas, o.id] : escolhidas.filter((x) => x !== o.id))}
                  />
                  <span className="min-w-0 flex-1 leading-tight font-medium wrap-anywhere">
                    {o.title}
                    <span className="block text-sm font-normal text-muted-foreground">
                      {bate(o) ? 'Mesmo horário' : `${semana(o.date)}, ${diaDe(o.date)} às ${o.time}`}
                    </span>
                  </span>
                </label>
              ))}
            </PopoverContent>
          </Popover>
        )}
      </div>
      {ligada && batem.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 rounded-xl bg-white py-1.5 pr-1.5 pl-3.5">
          <span className="min-w-0 flex-1 basis-44 truncate" title={batem.map((o) => o.title).join(', ')}>
            <span className="text-muted-foreground">Bate horário com </span>
            <b className="font-semibold">{nomes(batem)}</b>
          </span>
          <ToggleGroup
            type="single"
            aria-label="Quantas a pessoa pode escolher"
            spacing={1}
            className="rounded-full bg-secondary p-0.5"
            value={marcadas === batem.length ? 'uma' : marcadas ? '' : 'todas'}
            onValueChange={(v) =>
              v && escolher(v === 'uma' ? [...semAsQueBatem, ...batem.map((o) => o.id)] : semAsQueBatem)
            }
          >
            <ToggleGroupItem value="todas" className={item}>
              {batem.length > 1 ? 'Todas' : 'As duas'}
            </ToggleGroupItem>
            <ToggleGroupItem value="uma" className={item}>
              Só uma
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
      )}
    </section>
  );
}
