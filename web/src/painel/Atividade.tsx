import {
  AlignLeft,
  Backpack,
  ChevronDown,
  CircleHelp,
  Copy,
  EllipsisVertical,
  ImagePlus,
  ListChecks,
  MapPin,
  Paperclip,
  Plus,
  Smartphone,
  Trash2,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { EXEMPLO, mensagem, type Atividade, costumaPedirInscricao } from '@/lib/api';
import { conta, diaDe, semana } from '@/lib/datas';
import { grupo } from '@/lib/formulario';
import { sairPara } from '@/lib/rota';
import { useAlturaRestante } from '@/lib/altura';
import { cn } from '@/lib/utils';
import { useEvento, useSujo } from './App';
import { enviarFoto, Foto, Materiais, type Imagem } from './AnexosAtividade';
import { salasDe, type Rascunho } from './Grade';
import { Confirmar, Escolha, Hora, Vagas, copiar, entrada } from './pecas';
import { InscricaoDaAtividade } from './InscricaoDaAtividade';
import { NomeDaAtividade } from './NomeDaAtividade';
import { Perguntas, conferirPerguntas } from './Perguntas';
import { TipoAtividade } from './TipoAtividade';
import { VerNoApp } from './VerNoApp';

type Pessoa = { nome: string; papel: string; foto: Imagem };
const vazia = (): Pessoa => ({ nome: '', papel: '', foto: '' });
const preenchida = (p: Pessoa) => !!(p.nome.trim() || p.papel.trim() || p.foto);
const texto = 'min-h-20 bg-white text-base md:text-base';
const partes: [string, string, LucideIcon][] = [
  ['quem', 'Quem conduz', Users],
  ['capa', 'Foto da atividade', ImagePlus],
  ['descricao', 'Descrição', AlignLeft],
  ['aprender', 'O que vai ter', ListChecks],
  ['requisitos', 'O que levar', Backpack],
  ['materiais', 'Materiais', Paperclip],
  ['perguntas', 'Perguntas na inscrição', CircleHelp],
];
/** Erro que abre a parte da ficha onde falta algo. */
class Falta extends Error {
  parte: string;
  constructor(parte: string, texto: string) {
    super(texto);
    this.parte = parte;
  }
}

function Participante({
  pessoa,
  indice,
  mudar,
  tirar,
}: {
  pessoa: Pessoa;
  indice: number;
  mudar: (v: Pessoa) => void;
  tirar?: () => void;
}) {
  const n = indice + 1;
  return (
    <div className="flex items-center gap-3">
      <Foto rotulo={`Foto da pessoa ${n}`} foto={pessoa.foto} mudar={(foto) => mudar({ ...pessoa, foto })} />
      <div className="grid min-w-0 flex-1 gap-1.5 sm:grid-cols-[3fr_2fr]">
        <Input
          className={entrada}
          value={pessoa.nome}
          maxLength={200}
          placeholder="Nome"
          aria-label={`Nome da pessoa ${n}`}
          onChange={(x) => mudar({ ...pessoa, nome: x.target.value })}
        />
        <Input
          className="h-9 border-0 bg-secondary/60 text-base shadow-none sm:h-11 md:text-[15px]"
          value={pessoa.papel}
          maxLength={200}
          placeholder="Papel"
          aria-label={`Papel da pessoa ${n}`}
          onChange={(x) => mudar({ ...pessoa, papel: x.target.value })}
        />
      </div>
      {tirar && (
        <Button type="button" variant="ghost" size="icon" aria-label={`Remover pessoa ${n}`} onClick={tirar}>
          <X />
        </Button>
      )}
    </div>
  );
}

// Ao entrar em um grupo já completo, mantenha o código dele e as inscrições existentes.
function grupoEscolhido(a: Atividade | null, outras: Atividade[], ids: string[], novo: string) {
  const escolhidas = outras.filter((x) => ids.includes(x.id));
  const atual = a && grupo(a);
  const completo = (g: string) => !outras.some((x) => grupo(x) === g && !ids.includes(x.id));
  if (!ids.length && (!atual || !completo(atual))) {
    if (a?.inscricao?.ocupadas) throw new Error('A atividade já tem inscritos. Mantenha o grupo atual.');
    return '';
  }
  const fixas = [...(a ? [a] : []), ...escolhidas].filter((x) => x.inscricao?.ocupadas);
  const fixo = fixas[0] && grupo(fixas[0]);
  if (fixo && (!completo(fixo) || fixas.some((x) => grupo(x) !== fixo)))
    throw new Error('Atividades com inscritos precisam manter o grupo atual.');
  if (fixo) return fixo;
  if (atual && completo(atual) && (a?.inscricao?.grupo || !ids.length)) return a?.inscricao?.grupo || '';
  const existente = escolhidas.find((x) => x.inscricao?.grupo && completo(grupo(x)));
  return existente ? grupo(existente) : novo;
}

type Props = {
  previa: (r: Rascunho & { id?: string }) => void;
  mudarDia: (d: string) => void;
  a: Atividade | null;
  rascunho?: Rascunho;
  ds: string[];
  todas: Atividade[];
  /** No modo "Direto no app", a atividade nova já nasce pedindo inscrição, conforme o tipo. */
  pedeInscricao?: boolean;
  fechar: () => void;
  salvo: (dia?: string) => Promise<void>;
};
export function Ficha({ previa, mudarDia, a, rascunho: r, ds, todas, pedeInscricao, fechar, salvo }: Props) {
  const { evento: e, ev } = useEvento();
  const parado = useReducedMotion();
  const [id, setId] = useState(a?.id);
  const atual = todas.find((x) => x.id === id) || a;
  const outras = todas.filter((x) => x.id !== id && x.inscricao?.aberta);
  const base = a || r?.modelo;
  const [inicial] = useState(() => ({
    titulo: a?.title || r?.titulo || '',
    tipo: a?.type || r?.tipo || 'Palestra',
    data: a?.date || r?.data || ds[0],
    inicio: a?.time || r?.inicio || '08:00',
    fim: a?.end || r?.fim || '09:00',
    sala: a?.room || r?.sala || '',
    vagas: base?.seats ?? null,
    principal: { nome: base?.speaker || '', papel: base?.role || '', foto: base?.speakerPhoto || '' } as Pessoa,
    convidados: (base?.guests || []).map<Pessoa>((c) => ({
      nome: c.name,
      papel: c.role || '',
      foto: c.speakerPhoto || '',
    })),
    capa: (base?.cover || '') as Imagem,
    descricao: base?.description || '',
    requisitos: base?.requirements || '',
    aprender: (base?.learn || []).join('\n'),
    // Arquivo pertence à atividade original; a cópia leva só os links.
    materiais: a ? a.materials || [] : (base?.materials || []).filter((m) => !m.file),
    aberta: a ? !!a.inscricao?.aberta : !!pedeInscricao && costumaPedirInscricao(r?.tipo || 'Palestra'),
    perguntas: base?.inscricao?.perguntas || [],
    escolhidas: outras.filter((x) => a && grupo(x) === grupo(a)).map((x) => x.id),
  }));
  const [f, setF] = useState(inicial);

  const { titulo, tipo, data, inicio, fim, sala } = f;
  useEffect(() => {
    previa({ id, titulo, tipo, data, inicio, fim, sala });
  }, [previa, id, titulo, tipo, data, inicio, fim, sala]);
  useEffect(() => {
    mudarDia(data);
  }, [data, mudarDia]);
  const [arquivos, anexar] = useState<File[]>([]);
  const [aberta, setAberta] = useState('');
  const [noApp, setNoApp] = useState<Atividade | null>(null);
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const [apagar, setApagar] = useState(false);
  const painel = useRef<HTMLElement>(null);
  const altura = useAlturaRestante(painel, 416);
  const nome = useRef<HTMLInputElement>(null);
  const p = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const aula = ['Minicurso', 'Oficina'].includes(f.tipo);
  const mesa = f.tipo === 'Mesa-redonda';
  const convidados = mesa && !f.convidados.length ? [vazia()] : f.convidados;
  const quem = aula ? 'Quem ensina' : mesa ? 'Quem conversa' : f.tipo === 'Palestra' ? 'Quem fala' : 'Quem conduz';
  const pessoas = [f.principal, ...f.convidados].map((x) => x.nome.trim()).filter(Boolean);
  const itens = f.aprender.split('\n').filter((t) => t.trim()).length;
  const anexos = f.materiais.length + arquivos.length;
  // O que já foi preenchido em cada parte aparece na própria linha.
  const resumo: Record<string, string> = {
    quem: pessoas.length > 1 ? `${pessoas[0]} e mais ${pessoas.length - 1}` : pessoas[0] || '',
    capa: f.capa ? 'Escolhida' : '',
    descricao: f.descricao.trim(),
    aprender: itens ? conta(itens, 'item', 'itens') : '',
    requisitos: f.requisitos.trim(),
    materiais: anexos ? conta(anexos, 'anexo', 'anexos') : '',
    perguntas: f.perguntas.length ? conta(f.perguntas.length, 'pergunta', 'perguntas') : '',
  };
  const abrir = (k: string) => {
    setAberta(k);
    if (!k) return;
    // Depois da animação, a parte aberta fica inteira à vista.
    setTimeout(() => {
      const secao = document.getElementById('parte-' + k);
      if (!resumo[k])
        secao
          ?.querySelector<HTMLElement>('textarea, input:not([type=file]):not([hidden])')
          ?.focus({ preventScroll: true });
      secao?.scrollIntoView({ block: 'nearest', behavior: parado ? 'instant' : 'smooth' });
    }, 220);
  };
  const naPrevia = (): Atividade => {
    const url = (x: Imagem) => (typeof x === 'string' ? x : URL.createObjectURL(x));
    const iniciais = (n: string) =>
      n
        .split(/\s+/)
        .filter((_, i, xs) => !i || i === xs.length - 1)
        .map((x) => x[0])
        .join('')
        .toUpperCase();
    const n = f.principal.nome.trim();
    const partesDoNome = n.split(/\s+/);
    return {
      ...atual,
      id: id || 'previa',
      title: f.titulo.trim() || 'Nome da atividade',
      short: f.titulo.trim() || 'Nome da atividade',
      type: f.tipo,
      date: f.data,
      time: f.inicio,
      end: f.fim,
      room: f.sala.trim(),
      description: f.descricao.trim(),
      requirements: f.requisitos.trim(),
      learn: f.aprender
        .split('\n')
        .map((t) => t.trim())
        .filter(Boolean),
      seats: f.vagas,
      taken: atual?.taken || 0,
      speaker: n,
      role: f.principal.papel.trim(),
      speakerPhoto: url(f.principal.foto),
      ...(n && {
        speakerShort: partesDoNome.length > 1 ? `${partesDoNome[0]} ${partesDoNome.at(-1)}` : n,
        initials: iniciais(n),
      }),
      cover: url(f.capa),
      guests: f.convidados.filter(preenchida).map((c) => ({
        name: c.nome.trim(),
        role: c.papel.trim(),
        initials: iniciais(c.nome.trim()),
        speakerPhoto: url(c.foto),
      })),
      materials: [...f.materiais, ...arquivos.map((x) => ({ kind: 'pdf' as const, name: x.name, meta: 'Arquivo' }))],
      inscricao: f.aberta ? { ...atual?.inscricao, aberta: true, vagas: f.vagas, perguntas: f.perguntas } : null,
    } as Atividade;
  };
  useEffect(() => {
    nome.current?.focus({ preventScroll: true });
    painel.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  const sair = () => {
    if (!indo) sairPara(fechar);
  };

  const enviar = async (): Promise<boolean> => {
    if (indo) return false;
    setErro('');
    if (f.titulo.trim().length < 2) {
      nome.current?.focus();
      setErro('Escreva o nome da atividade.');
      return false;
    }
    if (!f.inicio || !f.fim || f.fim <= f.inicio) {
      setErro('O fim precisa ser depois do começo.');
      return false;
    }
    setIndo(true);
    let gravada = false;
    try {
      let perguntas;
      try {
        perguntas = f.aberta ? conferirPerguntas(f.perguntas) : undefined;
      } catch (y) {
        throw new Falta('perguntas', mensagem(y));
      }
      const n = f.vagas;
      if (n !== null && (!Number.isInteger(n) || n < 1 || n > 5000)) throw new Error('Informe de 1 a 5000 vagas.');
      if (atual?.inscricao?.aberta && n !== null && n < atual.taken)
        throw new Error('O limite é menor que o número de inscritos.');
      const codigo = 'grupo-' + crypto.getRandomValues(new Uint32Array(3)).join('-');
      const grupoAtual = f.aberta ? grupoEscolhido(atual, outras, f.escolhidas, codigo) : atual?.inscricao?.grupo;
      const pessoas = f.convidados.filter(preenchida);
      if (pessoas.some((c) => !c.nome.trim()) || (preenchida(f.principal) && !f.principal.nome.trim()))
        throw new Falta('quem', 'Preencha o nome de quem conduz.');
      const aprender = f.aprender
        .split('\n')
        .map((t) => t.trim())
        .filter(Boolean);
      if (aprender.length > 50 || aprender.some((t) => t.length > 500))
        throw new Falta('aprender', 'Use até 50 linhas com 500 caracteres cada.');
      if (arquivos.length + f.materiais.length > 30) throw new Falta('materiais', 'Use até 30 materiais.');
      const materiais =
        f.materiais !== inicial.materiais || (!id && f.materiais.length)
          ? f.materiais.map((m) => {
              const url = m.url?.trim();
              if (m.kind === 'link' && (!url || !/^https?:\/\//i.test(url) || !URL.canParse(url)))
                throw new Falta('materiais', 'Confira o endereço do link.');
              return {
                nome: m.name.trim() || url?.slice(0, 120),
                tipo: m.kind,
                url,
                arquivo: m.file,
                mime: m.mime,
                detalhe: m.meta,
              };
            })
          : undefined;
      const capa = await enviarFoto(ev, f.capa, 1600);
      p('capa', capa);
      const fotoPalestrante = await enviarFoto(ev, f.principal.foto, 800);
      p('principal', { ...f.principal, foto: fotoPalestrante });
      const convidados = [];
      for (const c of pessoas)
        convidados.push({ nome: c.nome.trim(), papel: c.papel.trim(), foto: await enviarFoto(ev, c.foto, 800) });
      p('convidados', convidados);
      const dados = {
        titulo: f.titulo.trim(),
        tipo: f.tipo,
        data: f.data,
        inicio: f.inicio,
        fim: f.fim,
        sala: f.sala.trim(),
        vagas: n,
        palestrante: f.principal.nome.trim(),
        papel: f.principal.papel.trim(),
        descricao: f.descricao.trim(),
        requisitos: f.requisitos.trim(),
        aprender,
        capa,
        convidados,
        fotoPalestrante,
        ...(materiais && { materiais }),
      };
      const atividade = id
        ? await ev.patch<Atividade>(`/org/atividades/${id}`, dados)
        : await ev.post<Atividade>('/org/atividades', dados);
      // A próxima tentativa continua deste id e envia só os anexos pendentes.
      gravada = true;
      setId(atividade.id);
      const caminho = `/org/atividades/${atividade.id}`;
      if (f.aberta || atividade.inscricao?.aberta)
        await ev.put(caminho + '/inscricao', { aberta: f.aberta, vagas: n, grupo: grupoAtual, perguntas });
      if (f.aberta)
        for (const outra of outras) {
          if (f.escolhidas.includes(outra.id) && outra.inscricao?.grupo !== grupoAtual) {
            await ev.put(`/org/atividades/${outra.id}/inscricao`, { grupo: grupoAtual });
          }
        }
      for (const arq of arquivos) {
        const atualizado = await ev.post<Atividade>(
          caminho + '/arquivos?nome=' + encodeURIComponent(arq.name.slice(0, 120)),
          arq,
        );
        p('materiais', atualizado.materials || []);
        anexar((xs) => xs.filter((f) => f !== arq));
      }
      await salvo(f.data);
      toast.success('Programação salva');
      fechar();
      return true;
    } catch (y) {
      setErro(mensagem(y));
      if (y instanceof Falta) abrir(y.parte);
      if (gravada) await salvo(f.data);
      setIndo(false);
      return false;
    }
  };
  useSujo(!indo && (!!r?.modelo || !!arquivos.length || JSON.stringify(f) !== JSON.stringify(inicial)), enviar);
  const conteudo: Record<string, ReactNode> = {
    quem: (
      <>
        <Participante pessoa={f.principal} indice={0} mudar={(v) => p('principal', v)} />
        {convidados.map((c, i) => (
          <Participante
            key={i}
            pessoa={c}
            indice={i + 1}
            mudar={(v) =>
              p(
                'convidados',
                convidados.map((x, j) => (j === i ? v : x)),
              )
            }
            tirar={
              mesa && !f.convidados.length
                ? undefined
                : () =>
                    p(
                      'convidados',
                      convidados.filter((_, j) => i !== j),
                    )
            }
          />
        ))}
        {convidados.length < 30 && (
          <Button
            type="button"
            variant="ghost"
            className="justify-self-start rounded-full"
            onClick={() => p('convidados', [...convidados, vazia()])}
          >
            <Plus />
            Adicionar pessoa
          </Button>
        )}
      </>
    ),
    capa: <Foto rotulo="Foto da atividade" foto={f.capa} mudar={(v) => p('capa', v)} capa />,
    descricao: (
      <Textarea
        aria-label="Descrição"
        className={texto}
        maxLength={4000}
        value={f.descricao}
        onChange={(x) => p('descricao', x.target.value)}
      />
    ),
    aprender: (
      <Textarea
        aria-label="O que vai ter"
        className={texto}
        placeholder="Um assunto por linha"
        value={f.aprender}
        onChange={(x) => p('aprender', x.target.value)}
      />
    ),
    requisitos: (
      <Textarea
        aria-label="O que levar"
        className={texto}
        placeholder="Notebook, caderno…"
        maxLength={1000}
        value={f.requisitos}
        onChange={(x) => p('requisitos', x.target.value)}
      />
    ),
    materiais: <Materiais lista={f.materiais} mudar={(v) => p('materiais', v)} arquivos={arquivos} anexar={anexar} />,
    perguntas: <Perguntas titulo="" lista={f.perguntas} mudar={(v) => p('perguntas', v)} />,
  };
  const transicao = { duration: parado ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] as const };
  return (
    <aside
      ref={painel}
      aria-label={a ? 'Editar atividade' : 'Nova atividade'}
      className="placa relative min-w-0 scroll-mt-24 overflow-hidden"
    >
      <motion.div
        aria-hidden
        className="absolute inset-0 bg-ev"
        initial={parado ? false : { x: '100%' }}
        animate={{ x: 0 }}
        transition={transicao}
      />
      <motion.form
        aria-label="Dados da atividade"
        onSubmit={(x: FormEvent) => {
          x.preventDefault();
          void enviar();
        }}
        noValidate
        aria-busy={indo}
        initial={parado ? false : { x: '100%' }}
        animate={{ x: 0 }}
        transition={{ ...transicao, delay: parado ? 0 : 0.075 }}
        style={{ height: altura }}
        className="relative flex flex-col bg-white"
      >
        <div className="flex items-center gap-2 px-4 pt-4 pb-2 sm:px-6">
          <NomeDaAtividade grande ref={nome} desligado={indo} valor={f.titulo} mudar={(v) => p('titulo', v)} />
          {a && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className="rounded-full"
                  aria-label="Opções da atividade"
                  disabled={indo}
                >
                  <EllipsisVertical />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 rounded-2xl p-1.5">
                <DropdownMenuItem
                  className="min-h-11 rounded-xl text-base"
                  onSelect={() => copiar(`${e.url}#/atividade/${a.id}`)}
                >
                  <Copy />
                  Copiar link
                </DropdownMenuItem>
                <DropdownMenuItem
                  variant="destructive"
                  className="min-h-11 rounded-xl text-base"
                  onSelect={() => setApagar(true)}
                >
                  <Trash2 />
                  Apagar atividade
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className="rounded-full bg-secondary/60"
            aria-label="Fechar atividade"
            disabled={indo}
            onClick={sair}
          >
            <X />
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-1 pb-3 [scrollbar-width:thin] sm:px-6">
          <fieldset disabled={indo} className="grid min-w-0 gap-3">
            {/* Com a inscrição em outro site ou livre, só aparece onde já estava ligada, para poder desligar. */}
            {(pedeInscricao || !!a?.inscricao?.aberta) && (
              <InscricaoDaAtividade
                ligada={f.aberta}
                ligar={(v) => p('aberta', v)}
                quando={f}
                outras={outras}
                escolhidas={f.escolhidas}
                escolher={(v) => p('escolhidas', v)}
              />
            )}
            <div className={cn('grid gap-3', ds.length > 1 && 'grid-cols-[minmax(0,1fr)_7.5rem]')}>
              <div className="min-w-0">
                <TipoAtividade
                  todas={todas}
                  valor={f.tipo}
                  mudar={(v) =>
                    setF((x) => ({
                      ...x,
                      tipo: v,
                      ...(!a && pedeInscricao && x.aberta === costumaPedirInscricao(x.tipo)
                        ? { aberta: costumaPedirInscricao(v) }
                        : {}),
                    }))
                  }
                />
              </div>
              {ds.length > 1 && (
                <div>
                  <Escolha
                    rotulo="Dia"
                    valor={f.data}
                    mudar={(v) => p('data', v)}
                    opcoes={ds.map((d) => [d, `${semana(d)}, ${diaDe(d)}`])}
                  />
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Hora rotulo="Começa" valor={f.inicio} mudar={(v) => p('inicio', v)} />
              </div>
              <div>
                <Hora rotulo="Termina" valor={f.fim} mudar={(v) => p('fim', v)} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="relative">
                <MapPin
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  aria-label="Local"
                  value={f.sala}
                  list="locais"
                  maxLength={120}
                  placeholder="Local"
                  onChange={(x) => p('sala', x.target.value)}
                  className={cn(entrada, 'pl-10')}
                />
                <datalist id="locais">
                  {salasDe(todas).map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
              <div>
                <Vagas comUnidade rotulo="Vagas da atividade" max={5000} valor={f.vagas} mudar={(v) => p('vagas', v)} />
              </div>
            </div>
            <Accordion
              type="single"
              collapsible
              value={aberta}
              onValueChange={abrir}
              className="overflow-hidden rounded-2xl border"
            >
              {partes
                .filter(([k]) => k !== 'perguntas' || f.aberta)
                .map(([k, t, I]) => (
                  <AccordionItem key={k} value={k} id={'parte-' + k}>
                    <AccordionTrigger className="h-12 px-4 sm:h-10 hover:bg-secondary/50 data-[state=open]:bg-secondary/50">
                      <I
                        aria-hidden
                        className={cn('size-5 shrink-0', resumo[k] ? 'text-(--ev-forte)' : 'text-muted-foreground')}
                      />
                      <span className="shrink-0">{k === 'quem' ? quem : t}</span>
                      <span className="min-w-0 flex-1 truncate text-right font-normal text-muted-foreground group-data-[state=open]:invisible">
                        {resumo[k]}
                      </span>
                      {resumo[k] || aberta === k ? (
                        <ChevronDown
                          aria-hidden
                          className="size-5 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180"
                        />
                      ) : (
                        <Plus aria-hidden className="size-5 shrink-0 text-muted-foreground" />
                      )}
                    </AccordionTrigger>
                    <AccordionContent className="grid gap-3 px-4 py-3">{conteudo[k]}</AccordionContent>
                  </AccordionItem>
                ))}
            </Accordion>
          </fieldset>
        </div>
        <footer className="vidro flex flex-wrap items-center justify-end gap-2 border-t px-4 py-3 sm:px-6">
          <p role="alert" className="basis-full text-sm font-medium wrap-anywhere text-destructive empty:hidden">
            {erro}
          </p>
          {!EXEMPLO && (
            <Button
              type="button"
              variant="outline"
              className="mr-auto h-11 rounded-full px-5 text-base"
              onClick={() => setNoApp(naPrevia())}
            >
              <Smartphone />
              Ver no app
            </Button>
          )}
          <Button disabled={indo} className="foco h-11 rounded-full bg-ev px-6 text-base text-ev-tinta hover:bg-ev/90">
            {indo ? 'Salvando…' : id ? 'Salvar' : 'Criar atividade'}
          </Button>
        </footer>
      </motion.form>
      {noApp && <VerNoApp a={noApp} fechar={() => setNoApp(null)} />}
      {a && (
        <Confirmar
          aberto={apagar}
          fechar={() => setApagar(false)}
          titulo="Apagar atividade?"
          acao="Apagar"
          perigo
          fazer={async () => {
            await ev.del(`/org/atividades/${a.id}`);
            await salvo();
            toast.success('Atividade apagada');
            fechar();
          }}
        >
          <b>{a.title}</b> sai da programação{a.taken ? `, junto com ${conta(a.taken, 'inscrição', 'inscrições')}` : ''}
          . Não dá para desfazer.
        </Confirmar>
      )}
    </aside>
  );
}
