import {
  AlignLeft,
  Backpack,
  Copy,
  ImagePlus,
  ListChecks,
  Paperclip,
  Plus,
  TicketCheck,
  Trash2,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { mensagem, type Atividade, temVagaLimitada } from '@/lib/api';
import { conta, diaDe, semana } from '@/lib/datas';
import { grupo } from '@/lib/formulario';
import { sairPara } from '@/lib/rota';
import { cn } from '@/lib/utils';
import { useEvento, useSujo } from './App';
import { enviarFoto, Foto, Materiais, type Imagem } from './AnexosAtividade';
import { salasDe, type Rascunho } from './Grade';
import { Campo, Chave, Confirmar, Escolha, Hora, Vagas, copiar, entrada } from './pecas';
import { Perguntas, conferirPerguntas } from './Perguntas';
import { TipoAtividade } from './TipoAtividade';

type Pessoa = { nome: string; papel: string; foto: Imagem };
const vazia = (): Pessoa => ({ nome: '', papel: '', foto: '' });
const preenchida = (p: Pessoa) => !!(p.nome.trim() || p.papel.trim() || p.foto);
const rotulo = 'mb-1.5 block text-[15px] font-semibold';
const texto = 'min-h-20 bg-white text-base md:text-base';
const partes: [string, string, LucideIcon][] = [
  ['quem', 'Quem conduz', Users],
  ['capa', 'Foto da atividade', ImagePlus],
  ['descricao', 'Descrição', AlignLeft],
  ['aprender', 'O que vai ter', ListChecks],
  ['requisitos', 'O que levar', Backpack],
  ['materiais', 'Materiais', Paperclip],
];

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
      <div className="grid min-w-0 flex-1 gap-1.5">
        <Input
          className={entrada}
          value={pessoa.nome}
          maxLength={200}
          placeholder="Nome"
          aria-label={`Nome da pessoa ${n}`}
          onChange={(x) => mudar({ ...pessoa, nome: x.target.value })}
        />
        <Input
          className="h-9 border-0 bg-secondary/60 text-base shadow-none md:text-[15px]"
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
  /** No modo "Direto no app", minicurso e oficina já nascem pedindo inscrição. */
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
  const [inicial] = useState(() => ({
    titulo: a?.title || r?.titulo || '',
    tipo: a?.type || r?.tipo || 'Palestra',
    data: a?.date || r?.data || ds[0],
    inicio: a?.time || r?.inicio || '08:00',
    fim: a?.end || r?.fim || '09:00',
    sala: a?.room || r?.sala || '',
    vagas: a?.seats ?? null,
    principal: { nome: a?.speaker || '', papel: a?.role || '', foto: a?.speakerPhoto || '' } as Pessoa,
    convidados: (a?.guests || []).map<Pessoa>((c) => ({ nome: c.name, papel: c.role || '', foto: c.speakerPhoto || '' })),
    capa: (a?.cover || '') as Imagem,
    descricao: a?.description || '',
    requisitos: a?.requirements || '',
    aprender: (a?.learn || []).join('\n'),
    materiais: a?.materials || [],
    aberta: a ? !!a.inscricao?.aberta : !!pedeInscricao && temVagaLimitada(r?.tipo || 'Palestra'),
    perguntas: a?.inscricao?.perguntas || [],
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
  const [extras, mostrar] = useState<string[]>([]);
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const [apagar, setApagar] = useState(false);
  const painel = useRef<HTMLElement>(null);
  const nome = useRef<HTMLInputElement>(null);
  const p = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const aula = ['Minicurso', 'Oficina'].includes(f.tipo);
  const mesa = f.tipo === 'Mesa-redonda';
  const quem = aula ? 'Quem ensina' : mesa ? 'Quem conversa' : f.tipo === 'Palestra' ? 'Quem fala' : 'Quem conduz';
  const abertas: Record<string, boolean> = {
    quem: aula || mesa || f.tipo === 'Palestra' || preenchida(inicial.principal) || !!f.convidados.length || preenchida(f.principal),
    requisitos: aula || !!inicial.requisitos || !!f.requisitos,
    capa: !!inicial.capa || !!f.capa,
    descricao: !!inicial.descricao,
    aprender: !!inicial.aprender,
    materiais: !!inicial.materiais.length,
  };
  const disponiveis = partes.filter(([k]) => !abertas[k] && !extras.includes(k));
  const abrir = (k: string) => {
    mostrar((xs) => [...xs, k]);
    requestAnimationFrame(() => {
      const secao = document.getElementById('parte-' + k);
      secao?.querySelector<HTMLElement>('textarea, input:not([hidden]), button')?.focus({ preventScroll: true });
      secao?.scrollIntoView({ block: 'nearest', behavior: parado ? 'instant' : 'smooth' });
    });
  };
  const parte = (k: string, conteudo: ReactNode) =>
    (abertas[k] || extras.includes(k)) && (
      <motion.section
        id={'parte-' + k}
        aria-labelledby={'titulo-' + k}
        initial={parado ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16 }}
        className="grid scroll-my-4 gap-3 border-t pt-4"
      >
        <h3 id={'titulo-' + k} className="text-lg">
          {k === 'quem' ? quem : partes.find((x) => x[0] === k)?.[1]}
        </h3>
        {conteudo}
      </motion.section>
    );
  useEffect(() => {
    nome.current?.focus({ preventScroll: true });
    painel.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  useSujo(!indo && (!!arquivos.length || JSON.stringify(f) !== JSON.stringify(inicial)));
  const sair = () => {
    if (!indo) sairPara(fechar);
  };
  const convidados = mesa && !f.convidados.length ? [vazia()] : f.convidados;

  const enviar = async (x: FormEvent) => {
    x.preventDefault();
    if (indo) return;
    setErro('');
    if (f.titulo.trim().length < 2) {
      nome.current?.focus();
      return setErro('Escreva o nome da atividade.');
    }
    if (!f.inicio || !f.fim || f.fim <= f.inicio) return setErro('O fim precisa ser depois do começo.');
    setIndo(true);
    let gravada = false;
    try {
      const perguntas = f.aberta ? conferirPerguntas(f.perguntas) : undefined;
      const n = f.vagas;
      if (n !== null && (!Number.isInteger(n) || n < 1 || n > 5000)) throw new Error('Informe de 1 a 5000 vagas.');
      if (atual?.inscricao?.aberta && n !== null && n < atual.taken) throw new Error('O limite é menor que o número de inscritos.');
      const codigo = 'grupo-' + crypto.getRandomValues(new Uint32Array(3)).join('-');
      const grupoAtual = f.aberta ? grupoEscolhido(atual, outras, f.escolhidas, codigo) : atual?.inscricao?.grupo;
      const pessoas = f.convidados.filter(preenchida);
      if (pessoas.some((c) => !c.nome.trim()) || (preenchida(f.principal) && !f.principal.nome.trim()))
        throw new Error('Preencha o nome de quem conduz.');
      const aprender = f.aprender
        .split('\n')
        .map((t) => t.trim())
        .filter(Boolean);
      if (aprender.length > 50 || aprender.some((t) => t.length > 500)) throw new Error('Use até 50 linhas com 500 caracteres cada.');
      if (arquivos.length + f.materiais.length > 30) throw new Error('Use até 30 materiais.');
      const materiais =
        f.materiais !== inicial.materiais
          ? f.materiais.map((m) => {
              const url = m.url?.trim();
              if (m.kind === 'link' && (!url || !/^https?:\/\//i.test(url) || !URL.canParse(url)))
                throw new Error('Confira o endereço do link.');
              return { nome: m.name.trim() || url?.slice(0, 120), tipo: m.kind, url, arquivo: m.file, mime: m.mime, detalhe: m.meta };
            })
          : undefined;
      const capa = await enviarFoto(ev, f.capa, 1600);
      p('capa', capa);
      const fotoPalestrante = await enviarFoto(ev, f.principal.foto, 800);
      p('principal', { ...f.principal, foto: fotoPalestrante });
      const convidados = [];
      for (const c of pessoas) convidados.push({ nome: c.nome.trim(), papel: c.papel.trim(), foto: await enviarFoto(ev, c.foto, 800) });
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
      const atividade = id ? await ev.patch<Atividade>(`/org/atividades/${id}`, dados) : await ev.post<Atividade>('/org/atividades', dados);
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
        const atualizado = await ev.post<Atividade>(caminho + '/arquivos?nome=' + encodeURIComponent(arq.name.slice(0, 120)), arq);
        p('materiais', atualizado.materials || []);
        anexar((xs) => xs.filter((f) => f !== arq));
      }
      await salvo(f.data);
      toast.success('Programação salva');
      fechar();
    } catch (y) {
      setErro(mensagem(y));
      if (gravada) await salvo(f.data);
      setIndo(false);
    }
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
        onSubmit={enviar}
        noValidate
        aria-busy={indo}
        initial={parado ? false : { x: '100%' }}
        animate={{ x: 0 }}
        transition={{ ...transicao, delay: parado ? 0 : 0.075 }}
        className="relative flex h-[max(26rem,calc(100dvh-12.5rem))] flex-col bg-white lg:h-[max(30rem,calc(100dvh-14rem))]"
      >
        <div className="flex items-center gap-2 px-4 pt-4 pb-2 sm:px-6">
          <Input
            ref={nome}
            disabled={indo}
            aria-label="Nome da atividade"
            placeholder="Nome da atividade"
            value={f.titulo}
            maxLength={300}
            onChange={(x) => p('titulo', x.target.value)}
            className="h-13 min-w-0 flex-1 border-0 px-2 font-titulo text-xl leading-normal font-semibold shadow-none focus-visible:ring-inset md:text-2xl"
          />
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
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-2 pb-6 sm:px-6">
          <fieldset disabled={indo} className="grid min-w-0 gap-5">
            <div className={cn('grid gap-3', ds.length > 1 && 'grid-cols-[minmax(0,1fr)_7.5rem]')}>
              <div className="min-w-0">
                <span className={rotulo}>Tipo</span>
                <TipoAtividade todas={todas} valor={f.tipo} mudar={(v) => setF((x) => ({ ...x, tipo: v, ...(!a && pedeInscricao ? { aberta: temVagaLimitada(v) } : {}) }))} />
              </div>
              {ds.length > 1 && (
                <div>
                  <span className={rotulo}>Dia</span>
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
                <span className={rotulo}>Começa</span>
                <Hora rotulo="Começa" valor={f.inicio} mudar={(v) => p('inicio', v)} />
              </div>
              <div>
                <span className={rotulo}>Termina</span>
                <Hora rotulo="Termina" valor={f.fim} mudar={(v) => p('fim', v)} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo rotulo="Local">
                <Input
                  value={f.sala}
                  list="locais"
                  maxLength={120}
                  placeholder="Auditório"
                  onChange={(x) => p('sala', x.target.value)}
                  className={entrada}
                />
                <datalist id="locais">
                  {salasDe(todas).map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </Campo>
              <div>
                <span className={rotulo}>Vagas</span>
                <Vagas rotulo="Vagas da atividade" max={5000} valor={f.vagas} mudar={(v) => p('vagas', v)} />
              </div>
            </div>
            {parte(
              'quem',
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
                    className="w-fit rounded-full"
                    type="button"
                    variant="secondary"
                    onClick={() => p('convidados', [...convidados, vazia()])}
                  >
                    <Plus />
                    Adicionar pessoa
                  </Button>
                )}
              </>,
            )}
            {parte('capa', <Foto rotulo="Foto da atividade" foto={f.capa} mudar={(v) => p('capa', v)} capa />)}
            {parte(
              'descricao',
              <Textarea
                aria-label="Descrição"
                className={texto}
                maxLength={4000}
                value={f.descricao}
                onChange={(x) => p('descricao', x.target.value)}
              />,
            )}
            {parte(
              'aprender',
              <Textarea
                aria-label="O que vai ter"
                className={texto}
                placeholder="Um assunto por linha"
                value={f.aprender}
                onChange={(x) => p('aprender', x.target.value)}
              />,
            )}
            {parte(
              'requisitos',
              <Textarea
                aria-label="O que levar"
                className={texto}
                placeholder="Notebook, caderno…"
                maxLength={1000}
                value={f.requisitos}
                onChange={(x) => p('requisitos', x.target.value)}
              />,
            )}
            {parte('materiais', <Materiais lista={f.materiais} mudar={(v) => p('materiais', v)} arquivos={arquivos} anexar={anexar} />)}
            {!!disponiveis.length && (
              <div>
                <h3 className="mb-2 text-base">Adicionar</h3>
                <div className="flex flex-wrap gap-2">
                  {disponiveis.map(([k, t, I]) => (
                    <Button
                      type="button"
                      key={k}
                      variant="secondary"
                      aria-label={`Adicionar ${t.toLowerCase()}`}
                      onClick={() => abrir(k)}
                      className="rounded-full bg-secondary/70 hover:bg-ev/10"
                    >
                      <I className="text-(--ev-forte)" />
                      {t}
                    </Button>
                  ))}
                </div>
              </div>
            )}
            <section className="grid gap-4">
              <div className={cn('rounded-2xl px-4', f.aberta ? 'bg-ev/10' : 'bg-secondary/60')}>
                <Chave Ic={TicketCheck} titulo="Pedir inscrição" ligado={f.aberta} mudar={(v) => p('aberta', v)} />
              </div>
              {f.aberta && (
                <>
                  {!!outras.length && (
                    <fieldset className="grid min-w-0 gap-1">
                      <legend className="mb-2 font-semibold">Escolher só uma entre</legend>
                      {outras.map((o) => (
                        <label key={o.id} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-2 hover:bg-secondary">
                          <Checkbox
                            className="size-5"
                            checked={f.escolhidas.includes(o.id)}
                            onCheckedChange={(v) => p('escolhidas', v ? [...f.escolhidas, o.id] : f.escolhidas.filter((x) => x !== o.id))}
                          />
                          <span className="min-w-0 flex-1 wrap-anywhere font-medium">
                            {o.title}
                            <span className="block text-sm font-normal text-muted-foreground">
                              {semana(o.date)}, {diaDe(o.date)} · {o.time}
                            </span>
                          </span>
                        </label>
                      ))}
                    </fieldset>
                  )}
                  <Perguntas titulo="Perguntas desta atividade" lista={f.perguntas} mudar={(v) => p('perguntas', v)} />
                </>
              )}
            </section>
            {a && (
              <div className="flex flex-wrap justify-between gap-2 border-t pt-4">
                <Button type="button" variant="outline" onClick={() => copiar(`${e.url}#/atividade/${a.id}`)}>
                  <Copy />
                  Copiar link
                </Button>
                <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setApagar(true)}>
                  <Trash2 />
                  Apagar atividade
                </Button>
              </div>
            )}
          </fieldset>
        </div>
        <footer className="vidro flex flex-wrap items-center justify-end gap-2 border-t px-4 py-3 sm:px-6">
          <p role="alert" className="mr-auto min-w-0 flex-1 basis-36 text-sm font-medium wrap-anywhere text-destructive empty:hidden">
            {erro}
          </p>
          <Button disabled={indo} className="foco h-11 rounded-full bg-ev px-6 text-base text-ev-tinta hover:bg-ev/90">
            {indo ? 'Salvando…' : id ? 'Salvar' : 'Criar atividade'}
          </Button>
        </footer>
      </motion.form>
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
          <b>{a.title}</b> sai da programação{a.taken ? `, junto com ${conta(a.taken, 'inscrição', 'inscrições')}` : ''}. Não dá para
          desfazer.
        </Confirmar>
      )}
    </aside>
  );
}
