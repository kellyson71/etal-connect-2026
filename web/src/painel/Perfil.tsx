/* Perfil do app: o que ele pergunta quando a pessoa abre pela primeira vez. Tudo se edita, com o celular ao lado. */
import { Download } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { EXEMPLO, mensagem, useDados, type Etiqueta, type Pergunta } from '@/lib/api';
import { conta } from '@/lib/datas';
import { corDeTela } from '@/lib/cor';
import { useEvento } from './App';
import { Salvar, Titulo, type Config, type PerfilDoApp } from './Ajustes';
import { Perguntas, conferirPerguntas } from './Perguntas';
import { PreviaPerfil, type Selecao } from './PreviaPerfil';
import { conferirEtiquetas, Etiquetas } from './Etiquetas';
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
  const [escolha, selecionar] = useState<Selecao | null>(null);
  const [enviando, enviar] = useState(false);
  const [falha, setFalha] = useState('');
  const alterar = ({ id, opcao }: Selecao, mudar: (e?: Etiqueta) => Etiqueta | undefined) => {
    setF((anterior) => ({ ...anterior, perguntas: anterior.perguntas.map((q) => {
      if (q.id !== id || !q.opcoes.includes(opcao)) return q;
      const lista = q.etiquetas || [];
      const atual = lista.find((x) => x.opcao === opcao);
      const nova = mudar(atual);
      const etiquetas = lista.filter((x) => x !== atual);
      if (nova) etiquetas.push(nova);
      return { ...q, etiquetas };
    }) }));
  };
  const enviarLogo = async (alvo: Selecao, dados: string) => {
    enviar(true); setFalha('');
    try {
      const { url } = await ev.post<{ url: string }>('/org/configuracoes/logo', { dados });
      alterar(alvo, (e) => e && { ...e, logo: url });
    } catch (x) { setFalha(mensagem(x)); }
    finally { enviar(false); }
  };
  const doEvento = g.arquivo.perfil.perguntas;
  const prontas = [...doEvento, ...EXTRAS.filter((x) => !doEvento.some((y) => y.id === x.id))];
  return <>
    <Titulo t="Perfil do app" />
    <div className="grid items-start gap-9 lg:grid-cols-[minmax(0,1fr)_350px]!">
      <Salvar sujo={JSON.stringify(f) !== JSON.stringify(salvo)} salvar={async () => {
        if (enviando) throw new Error('Aguarde o envio da logo.');
        const perguntas = conferirPerguntas(f.perguntas).map(conferirEtiquetas).map((q) => ({
          ...q, etiquetas: q.etiquetas?.map((e) => ({ ...e, cor: corDeTela(e.cor), texto: e.texto.trim() || e.opcao.slice(0,24) })),
        }));
        const perfil = { ...f, titulo: f.titulo.trim() || 'Monte seu perfil', texto: f.texto.trim(), perguntas };
        await ev.put('/org/configuracoes', { ...g.ajustes, perfil });
        setSalvo(perfil); setF(perfil); await recarregar();
      }}>
        <Chave titulo="Perguntar quando a pessoa abrir o app" ligado={f.pedir} mudar={(pedir) => p({ pedir })} />
        <Campo rotulo="Título"><Input value={f.titulo} maxLength={60} onChange={(x) => p({ titulo: x.target.value })} className={entrada} /></Campo>
        <Campo rotulo="Convite"><Textarea rows={2} maxLength={240} value={f.texto} onChange={(x) => p({ texto: x.target.value })} className="bg-white text-base md:text-base" /></Campo>
        <Etiquetas perguntas={f.perguntas} escolha={escolha} selecionar={selecionar} atualizar={(alvo, e) => alterar(alvo, () => e)} enviarLogo={enviarLogo} enviando={enviando} />
        <p role="alert" className="text-destructive empty:hidden">{falha}</p>
        <Perguntas titulo="Perguntas" lista={f.perguntas} mudar={(perguntas) => p({ perguntas: perguntas.map(conferirEtiquetas) })} doPerfil prontas={prontas} />
        {!!n?.preencheram && <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5"><span>{conta(n.preencheram, 'pessoa preencheu', 'pessoas preencheram')}</span><Button asChild variant="outline" className="h-11 rounded-full bg-white px-5"><a href={EXEMPLO ? '#' : ev.url('/org/perfil.csv')}><Download />Baixar respostas</a></Button></div>}
      </Salvar>
      <aside aria-label="Como fica no app" className="mx-auto w-full max-w-[min(350px,39dvh)] max-lg:row-start-1 lg:sticky lg:top-22"><PreviaPerfil p={f} escolha={escolha} suap={!!g.emUso.login?.metodos?.instituicao} arte={!!g.ajustes.cracha?.arte} /></aside>
    </div>
  </>;
}
