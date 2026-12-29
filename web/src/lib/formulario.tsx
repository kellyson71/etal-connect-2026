/* Peças do formulário de inscrição. A página pública e a prévia do painel usam as mesmas. */
import type { ReactNode } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { Cidade, Lista, Nacionalidade, Telefone } from '@/lib/campos';
import type { Atividade, Campo, DadosDaPessoa, Pergunta } from '@/lib/api';
import { conta } from '@/lib/datas';
import { cn } from '@/lib/utils';

export const CAMPOS: [Campo, string][] = [['email', 'E-mail'], ['telefone', 'Telefone'], ['idade', 'Idade'], ['nascimento', 'Data de nascimento'], ['nacionalidade', 'Nacionalidade'], ['cidade', 'Cidade'], ['genero', 'Gênero'], ['escolaridade', 'Escolaridade'], ['matricula', 'Matrícula'], ['curso', 'Curso'], ['instituicao', 'Instituição']];
const LISTAS: Partial<Record<Campo, string[]>> = { genero: ['Feminino', 'Masculino', 'Não binário', 'Outro', 'Prefiro não dizer'], escolaridade: ['Ensino fundamental', 'Ensino médio', 'Ensino técnico', 'Ensino superior', 'Pós-graduação'] };
const hojeIso = () => new Date().toLocaleDateString('sv');
/** O que está errado neste campo, ou vazio se está certo. O servidor confere de novo. */
export function erroDoCampo(k: Campo, v: string) {
  if (!v) return 'Preencha seus dados.';
  if (k === 'email' && !/^\S+@\S+\.\S{2,}$/.test(v)) return 'Confira o e-mail.';
  if (k === 'telefone' && !(v.startsWith('+55') ? /^\+55[1-9][1-9](9\d{8}|[2-8]\d{7})$/.test(v) : /^\+\d{8,15}$/.test(v))) return 'Confira o telefone, com DDD.';
  if (k === 'idade' && !(Number.isInteger(+v) && +v >= 1 && +v <= 120)) return 'Confira a idade.';
  if (k === 'nascimento' && !(v >= '1900-01-01' && v <= hojeIso())) return 'Confira a data de nascimento.';
  return '';
}
const campo = 'h-12 bg-white text-base md:text-base';
/** Só o que o evento pede e a conta ainda não tem. */
export function DadosPedidos({ lista, valor, mudar, nome, mudarNome }: { lista: Campo[]; valor: DadosDaPessoa; mudar: (d: DadosDaPessoa) => void; nome?: string; mudarNome?: (n: string) => void }) {
  return <div className="@container"><div className="grid grid-cols-[minmax(0,1fr)] gap-4 @md:grid-cols-[repeat(2,minmax(0,1fr))]">
    {mudarNome && <label className="block @md:col-span-2"><span className="mb-1.5 block text-[17px] font-semibold">Seu nome</span><Input id="p-nome" autoComplete="name" maxLength={120} value={nome} onChange={(x) => mudarNome(x.target.value)} className={campo} /></label>}
    {CAMPOS.filter(([k]) => lista.includes(k)).map(([k, t]) => {
      const v = String(valor[k] ?? ''), id = `d-${k}`, troca = (x: string) => mudar({ ...valor, [k]: x });
      return <div key={k} data-campo={k} className="min-w-0 animate-in duration-300 fade-in slide-in-from-bottom-3 motion-reduce:animate-none"><label htmlFor={id} className="mb-1.5 block text-[17px] font-semibold">{t}</label>
        {k === 'telefone' ? <Telefone id={id} valor={v} mudar={troca} />
          : k === 'nacionalidade' ? <Nacionalidade id={id} valor={v} mudar={troca} />
          : k === 'cidade' ? <Cidade id={id} valor={v} mudar={troca} />
          : LISTAS[k] ? <Lista id={id} valor={v} mudar={troca} opcoes={LISTAS[k]} />
          : k === 'nascimento' ? <Input id={id} type="date" autoComplete="bday" min="1900-01-01" max={hojeIso()} value={v} onChange={(x) => troca(x.target.value)} className={campo} />
          : k === 'idade' ? <Input id={id} inputMode="numeric" autoComplete="off" maxLength={3} value={v} onChange={(x) => troca(x.target.value.replace(/\D/g, ''))} className={campo} />
          : <Input id={id} type={k === 'email' ? 'email' : 'text'} autoComplete={k === 'email' ? 'email' : k === 'instituicao' ? 'organization' : 'off'} maxLength={k === 'email' ? 254 : k === 'matricula' ? 40 : 120} value={v} onChange={(x) => troca(x.target.value)} className={campo} />}</div>; })}</div></div>;
}

export const bate = (a: Atividade, b: Atividade) => a.id !== b.id && a.date === b.date && a.time < b.end && b.time < a.end;
export const grupo = (a: Atividade) => a.inscricao?.grupo || a.id;

export function Opcao({ a, escolhida, choca, troca, children }: { a: Atividade; escolhida: boolean; choca?: Atividade; troca: () => void; children: ReactNode }) {
  const livres = a.seats ? a.seats - a.taken : null;
  const cheia = livres !== null && livres <= 0;
  const travada = !escolhida && (cheia || !!choca);
  const id = `a-${a.id}`;
  return (
    <div className={cn('rounded-2xl border-2 border-transparent bg-secondary/60 transition-colors', escolhida ? 'border-ev bg-ev/8' : !travada && 'hover:bg-secondary', travada && 'text-muted-foreground')}>
      <label htmlFor={id} className={cn('grid min-h-20 grid-cols-[auto_minmax(0,1fr)_28px] items-center gap-x-4 p-4 sm:gap-x-6 sm:px-5', travada ? 'cursor-not-allowed' : 'cursor-pointer')}>
        <span className="font-titulo text-xl leading-tight font-semibold tabular-nums sm:text-2xl">{a.time}<span className="block font-sans text-sm font-normal text-muted-foreground">{a.end}</span></span>
        <span className="min-w-0"><b className="block text-[17px] leading-snug font-semibold sm:text-lg">{a.title}</b><span className="mt-0.5 block text-[15px] text-muted-foreground">{[a.room, a.speaker].filter(Boolean).join(', ')}</span>
          {choca && !escolhida && !cheia ? <span className="mt-1.5 block text-[15px] font-medium text-[#8a4b00]">Mesmo horário de {choca.title}</span>
            : (cheia || (livres !== null && livres <= 10)) && <span className={cn('mt-1.5 block w-fit rounded-full px-2.5 py-0.5 text-sm font-medium', cheia ? 'bg-secondary' : 'bg-[#fdeccd] text-[#5a3100]')}>{cheia ? 'Lotada' : conta(livres!, 'vaga', 'vagas')}</span>}</span>
        <Checkbox id={id} checked={escolhida} disabled={travada} onCheckedChange={troca} className="size-7 rounded-full border-input bg-white data-[state=checked]:border-ev data-[state=checked]:bg-ev data-[state=checked]:text-ev-tinta" />
      </label>
      {escolhida && <div className="grid gap-6 px-5 pb-5 empty:hidden">{children}</div>}
    </div>
  );
}

export function Resposta({ p, id, valor, mudar, ruim }: { p: Pergunta; id: string; valor: unknown; mudar: (v: unknown) => void; ruim: boolean }) {
  const opcao = 'flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-input bg-white px-5 py-2 font-medium has-[[data-state=checked]]:border-ev has-[[data-state=checked]]:bg-ev has-[[data-state=checked]]:text-ev-tinta has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ring';
  const v = valor as string | undefined;
  const lista = (valor as string[]) || [];
  const grupoDe = p.tipo === 'escolha' || p.tipo === 'sim_nao' || p.tipo === 'varias';
  return (
    <div id={`p-${id}`} role={grupoDe ? 'group' : undefined} aria-labelledby={`r-${id}`} className={cn(ruim && 'rounded-xl outline-2 outline-offset-8 outline-destructive')}>
      <label id={`r-${id}`} htmlFor={grupoDe ? undefined : `c-${id}`} className="mb-2 block text-[17px] font-semibold">{p.rotulo}{!p.obrigatoria && <span className="font-normal text-muted-foreground"> (opcional)</span>}</label>
      {p.ajuda && <p className="-mt-1 mb-2 text-[15px] text-muted-foreground">{p.ajuda}</p>}
      {p.tipo === 'escolha' ? <RadioGroup value={v || ''} onValueChange={mudar} aria-labelledby={`r-${id}`} className="flex flex-wrap gap-2">{p.opcoes.map((o) => <label key={o} className={opcao}><RadioGroupItem value={o} className="sr-only" />{o}</label>)}</RadioGroup>
        : p.tipo === 'sim_nao' ? <RadioGroup value={valor === undefined ? '' : valor ? 's' : 'n'} onValueChange={(x) => mudar(x === 's')} aria-labelledby={`r-${id}`} className="flex gap-2">{[['s', 'Sim'], ['n', 'Não']].map(([k, t]) => <label key={k} className={opcao}><RadioGroupItem value={k} className="sr-only" />{t}</label>)}</RadioGroup>
        : p.tipo === 'varias' ? <div className="flex flex-wrap gap-2">{p.opcoes.map((o) => <label key={o} className={opcao}><Checkbox checked={lista.includes(o)} onCheckedChange={(x) => mudar(x === true ? [...lista, o] : lista.filter((y) => y !== o))} className="size-5" />{o}</label>)}</div>
        : p.tipo === 'longo' ? <Textarea id={`c-${id}`} rows={4} maxLength={5000} value={v || ''} onChange={(x) => mudar(x.target.value)} className="bg-white text-base md:text-base" />
        : p.tipo === 'numero' ? <Input id={`c-${id}`} type="number" step="any" value={(valor as number) ?? ''} onChange={(x) => mudar(x.target.value === '' ? undefined : x.target.valueAsNumber)} className={cn(campo, 'max-w-52')} />
        : p.tipo === 'telefone' ? <Telefone id={`c-${id}`} valor={v || ''} mudar={(x) => mudar(x || undefined)} />
        : <Input id={`c-${id}`} type="text" maxLength={500} value={v || ''} onChange={(x) => mudar(x.target.value)} className={campo} />}
    </div>
  );
}

