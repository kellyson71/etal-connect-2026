/* Perfil do app: o que ele pergunta quando a pessoa abre pela primeira vez. Tudo se edita, com o celular ao lado. */
import { Download, Link2, Mail, Phone } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { EXEMPLO, corVars, useDados, type Pergunta } from '@/lib/api';
import { conta } from '@/lib/datas';
import { cn } from '@/lib/utils';
import { useEvento } from './App';
import { Salvar, Titulo, type Config, type PerfilDoApp } from './Ajustes';
import { Perguntas, conferirPerguntas } from './Perguntas';
import { Celular } from './Telas';
import { Abrindo, Campo, Chave, Falhou, entrada } from './pecas';

type Pronta = Omit<Pergunta, 'obrigatoria'>;
const EXTRAS: Pronta[] = [
  { id: 'areas', rotulo: 'O que te interessa?', ajuda: 'Toque em quantos quiser', tipo: 'varias', opcoes: ['Palestras', 'Oficinas', 'Pesquisa', 'Tecnologia', 'Cultura', 'Esportes'] },
  { id: 'open', rotulo: 'Está aberto a…', ajuda: '', tipo: 'varias', opcoes: ['Conhecer gente', 'Estágio', 'Projetos', 'Grupo de estudo'] },
  { id: 'contato', rotulo: 'Como falar com você', ajuda: 'Só aparece para quem você deixar ver', tipo: 'contato', opcoes: [] },
  { id: 'bio', rotulo: 'Uma frase sobre você', ajuda: '', tipo: 'texto', opcoes: [] },
  { id: 'langs', rotulo: 'Linguagens que você usa', ajuda: 'Mesmo que esteja começando', tipo: 'varias', opcoes: ['Python', 'JavaScript', 'TypeScript', 'Java', 'C', 'C++', 'PHP', 'SQL'] },
  { id: 'edicoes', rotulo: 'Já veio em outra edição?', ajuda: '', tipo: 'sim_nao', opcoes: [] },
  { id: 'instagram', rotulo: 'Seu Instagram', ajuda: '', tipo: 'texto', opcoes: [] },
];

function TelaPerfil({ p }: { p: PerfilDoApp }) {
  const { evento: e } = useEvento();
  const ficha = 'rounded-full bg-secondary px-4 py-2 text-[15px] font-medium';
  const caixa = 'flex h-12 items-center gap-3 rounded-xl bg-secondary/70 px-4 text-[15px] text-muted-foreground';
  return <div style={corVars(e.cor)} className="grid grid-cols-[minmax(0,1fr)] gap-4 px-4 pt-20 pb-28">
    <div className="px-2"><b className="block font-titulo text-[1.9rem] leading-[1.05] font-semibold tracking-[-0.02em]">{p.titulo || 'Monte seu perfil'}</b>{p.texto && <p className="mt-2 text-[15px] leading-snug text-muted-foreground">{p.texto}</p>}</div>
    {p.perguntas.map((q, i) => <div key={q.id} data-campo={q.id} className="placa animate-in p-4 duration-300 fade-in slide-in-from-bottom-3 motion-reduce:animate-none">
      <div className="mb-3 flex gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-ev text-sm font-semibold text-ev-tinta">{i + 1}</span><span className="min-w-0"><b className="block text-[17px] leading-snug font-semibold">{q.rotulo || 'Sua pergunta'}</b>{q.ajuda && <span className="block text-sm text-muted-foreground">{q.ajuda}</span>}</span></div>
      {q.tipo === 'contato' ? <div className="grid gap-2">{([[Phone, 'WhatsApp ou telefone'], [Mail, 'E-mail'], [Link2, 'GitHub, LinkedIn ou portfólio']] as const).map(([I, t]) => <span key={t} className={caixa}><I aria-hidden className="size-4.5" />{t}</span>)}</div>
        : q.opcoes.length ? <div className="flex flex-wrap gap-2">{q.opcoes.map((o, j) => <span key={o} className={cn(ficha, !j && 'bg-ev text-ev-tinta')}>{o}</span>)}</div>
        : q.tipo === 'sim_nao' ? <div className="flex gap-2"><span className={ficha}>Sim</span><span className={ficha}>Não</span></div>
        : <span className={cn(caixa, q.tipo === 'longo' && 'h-24')} />}</div>)}
    <span className="flex h-14 items-center justify-center rounded-2xl bg-ev text-lg font-semibold text-ev-tinta">Salvar perfil</span>
  </div>;
}

export function Perfil() {
  const { ev } = useEvento();
  const { dados: g, erro, recarregar } = useDados(() => ev.get<Config>('/org/configuracoes'), [ev]);
  if (erro) return <Falhou erro={erro} denovo={recarregar} />;
  return g ? <Editor g={g} recarregar={recarregar} /> : <Abrindo />;
}
function Editor({ g, recarregar }: { g: Config; recarregar: () => Promise<void> }) {
  const { ev } = useEvento();
  const { dados: n } = useDados(() => ev.get<{ preencheram: number }>('/org/perfil'), [ev]);
  const [salvo, setSalvo] = useState(g.emUso.perfil);
  const [f, setF] = useState(salvo);
  const p = (d: Partial<PerfilDoApp>) => setF((x) => ({ ...x, ...d }));
  const doEvento = g.arquivo.perfil.perguntas;
  const prontas = [...doEvento, ...EXTRAS.filter((x) => !doEvento.some((y) => y.id === x.id))];
  return <>
    <Titulo t="Perfil do app" />
    <div className="grid items-start gap-9 lg:grid-cols-[minmax(0,1fr)_300px]!">
      <Salvar sujo={JSON.stringify(f) !== JSON.stringify(salvo)} salvar={async () => {
        const perfil = { ...f, titulo: f.titulo.trim() || 'Monte seu perfil', texto: f.texto.trim(), perguntas: conferirPerguntas(f.perguntas) };
        await ev.put('/org/configuracoes', { ...g.ajustes, perfil });
        setSalvo(perfil); setF(perfil); await recarregar();
      }}>
        <Chave titulo="Perguntar quando a pessoa abrir o app" ligado={f.pedir} mudar={(pedir) => p({ pedir })} />
        <Campo rotulo="Título"><Input value={f.titulo} maxLength={60} onChange={(x) => p({ titulo: x.target.value })} className={entrada} /></Campo>
        <Campo rotulo="Convite"><Textarea rows={2} maxLength={240} value={f.texto} onChange={(x) => p({ texto: x.target.value })} className="bg-white text-base md:text-base" /></Campo>
        <Perguntas titulo="Perguntas" lista={f.perguntas} mudar={(perguntas) => p({ perguntas })} doPerfil prontas={prontas} />
        {!!n?.preencheram && <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5"><span>{conta(n.preencheram, 'pessoa preencheu', 'pessoas preencheram')}</span><Button asChild variant="outline" className="h-11 rounded-full bg-white px-5"><a href={EXEMPLO ? '#' : ev.url('/org/perfil.csv')}><Download />Baixar respostas</a></Button></div>}
      </Salvar>
      <aside aria-label="Como fica no app" className="mx-auto w-full max-w-75 lg:sticky lg:top-4"><Celular chaves={f.perguntas.map((x) => x.id)}><TelaPerfil p={f} /></Celular></aside>
    </div>
  </>;
}
