import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from 'cn';
import { tonsDe } from './cor';
import { CrachaParado, Pendurado, useArtes, useTresD } from './Cracha';
import { DOMINIO, enderecoDe, EXEMPLO, limpo, PLATAFORMA, TINTAS, type Evento } from './dados';
import { FONTE } from './composicao';
import { Letreiro } from './Letreiro';
import { Contas, Enderecos, Etal, Fim, Organizacao, TelasDoApp } from './Secoes';
import { Telao } from './Telao';

const H2 = 'titulo text-[clamp(36px,4.9vw,76px)]';

function useJanela() {
  const [j, setJ] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const ver = () => setJ({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', ver);
    return () => window.removeEventListener('resize', ver);
  }, []);
  return j;
}

export function App() {
  const [digitado, setDigitado] = useState('');
  const [cor, setCor] = useState<string>(TINTAS[0][1]);
  const [pessoa, setPessoa] = useState('');
  const [impresso, setImpresso] = useState(false);
  const [hora, setHora] = useState<string | null>(null);
  const [fontes, setFontes] = useState(false);
  const [saiuDoCartaz, setSaiu] = useState(false);
  const [rolou, setRolou] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const cartaz = useRef<HTMLElement>(null);
  const inscricao = useRef<HTMLElement>(null);

  const escolhido = limpo(digitado);
  const nome = escolhido || EXEMPLO;
  const slug = enderecoDe(nome);
  const tons = useMemo(() => tonsDe(cor), [cor]);
  const ev: Evento = { nome, slug, pessoa: impresso ? limpo(pessoa) || 'Seu nome' : null, hora };
  const criar = `painel.html#/novo${escolhido ? `?nome=${encodeURIComponent(escolhido)}` : ''}`;
  const artes = useArtes(ev, tons, fontes);
  const tresD = useTresD();

  /* Tamanho do crachá: por altura no computador, sem passar de 29% da largura. */
  const { w, h } = useJanela();
  const largo = w >= 1024;
  const tamanho = largo ? Math.min(0.6, (0.29 * w) / 0.711 / h) : 0.74;
  const larguraCracha = tamanho * h * 0.711;

  useEffect(() => {
    Promise.all([
      document.fonts.load(`860 100px ${FONTE}`, 'Aã'),
      document.fonts.load('450 40px "Onest Variable"', 'Aã'),
    ])
      .catch(() => null)
      .then(() => setFontes(true));
    document.title = document.title.replace('Connect', PLATAFORMA);
    const olhos = [
      new IntersectionObserver(([e]) => setSaiu(!e.isIntersecting), { rootMargin: '-90px 0px 0px' }),
      new IntersectionObserver(([e]) => e.isIntersecting && setImpresso(true), { rootMargin: '-45% 0px -45%' }),
    ];
    olhos[0].observe(cartaz.current!);
    olhos[1].observe(inscricao.current!);
    const rolar = () => setRolou(window.scrollY > 24);
    rolar();
    window.addEventListener('scroll', rolar, { passive: true });
    return () => {
      olhos.forEach((o) => o.disconnect());
      window.removeEventListener('scroll', rolar);
    };
  }, []);
  useLayoutEffect(() => {
    document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = tons.tinta;
    document.body.style.background = tons.papel;
  }, [tons]);

  function ler() {
    setImpresso(true);
    setHora(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
  }
  function trocarNome() {
    campo.current!.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }

  const variaveis = {
    '--ev': tons.tinta,
    '--ev-tinta': tons.sobre,
    '--ev-texto': tons.texto,
    '--ev-claro': tons.noEscuro,
    '--papel': tons.papel,
    '--coluna': largo ? `${Math.round(w * 0.83 - larguraCracha / 2 - 44)}px` : '100%',
  } as CSSProperties;
  const botaoCriar = 'bg-(--ev-tinta) text-(--ev) hover:bg-(--ev-tinta) hover:opacity-90';

  return (
    <div className="pagina" style={variaveis}>
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-white focus:px-4 focus:py-2"
      >
        Pular para o conteúdo
      </a>
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-40 px-(--margem) transition-colors duration-300',
          rolou ? 'vidro text-[#14130f]' : 'text-(--ev-tinta)',
        )}
      >
        <div className="flex h-[68px] items-center gap-6">
          <a href="#conteudo" className="py-2 font-cartaz text-2xl font-extrabold [font-stretch:128%]">
            {PLATAFORMA}
          </a>
          <a
            href="painel.html"
            className={cn(
              'ml-auto py-3 font-medium underline-offset-4 hover:underline',
              saiuDoCartaz && 'max-sm:hidden',
            )}
          >
            Entrar
          </a>
          {saiuDoCartaz && (
            <Button
              asChild
              className="h-11 rounded-xl bg-[#14130f] px-5 text-base font-semibold text-white hover:bg-black max-sm:ml-auto"
            >
              <a href={criar}>Criar meu evento</a>
            </Button>
          )}
        </div>
      </header>

      <main id="conteudo">
        {/* Um crachá só acompanha do cartaz até a lista. Ele balança por cima do fundo e por trás do texto. */}
        <div className="relative">
          {largo && (
            <div className="pointer-events-none absolute inset-0 z-10">
              <div className="sticky top-0 h-svh overflow-hidden">
                <div className="pointer-events-auto relative h-full" style={{ width: `${(0.83 / 0.73) * 100}%` }}>
                  <Pendurado
                    ev={ev}
                    artes={artes}
                    tons={tons}
                    tamanho={tamanho}
                    tresD={tresD}
                    ancora="right"
                    reserva={
                      <div className="absolute top-0" style={{ left: '73%', transform: 'translateX(-50%)' }}>
                        <CrachaParado ev={ev} artes={artes} largura={larguraCracha} fita={h * 0.17} />
                      </div>
                    }
                  />
                </div>
              </div>
            </div>
          )}

          <section ref={cartaz} aria-labelledby="titulo" className="relative text-(--ev-tinta)">
            <div className="absolute inset-0 bg-(--ev)" />
            <div className="pointer-events-none relative z-20 flex flex-col px-(--margem) pt-[84px] pb-8 lg:min-h-svh lg:w-(--coluna) lg:pr-0 [&_a]:pointer-events-auto [&_form]:pointer-events-auto">
              <h1
                id="titulo"
                className="max-w-[31em] font-sans text-[clamp(20px,1.6vw,25px)] leading-[1.3] font-medium text-pretty"
              >
                Página de inscrição, crachá e presença por QR para o evento da sua turma, do seu projeto ou do seu
                departamento.
              </h1>
              <Letreiro
                nome={nome}
                fontes={fontes}
                onClick={() => campo.current?.focus()}
                className="pointer-events-auto my-5 h-[62vw] max-h-[360px] cursor-text lg:h-auto lg:max-h-none lg:min-h-[180px] lg:flex-1 lg:basis-0"
              />
              <form
                className="vidro grid grid-cols-[minmax(0,1fr)] gap-x-5 gap-y-4 rounded-3xl p-5 text-[#14130f] md:grid-cols-[minmax(0,1fr)_auto]"
                onSubmit={(e) => {
                  e.preventDefault();
                  document.getElementById('criar')!.focus();
                }}
              >
                <div>
                  <label htmlFor="nome" className="font-semibold">
                    Escreva o nome do seu evento
                  </label>
                  <Input
                    ref={campo}
                    id="nome"
                    value={digitado}
                    onChange={(e) => setDigitado(e.target.value)}
                    maxLength={140}
                    autoComplete="off"
                    spellCheck={false}
                    enterKeyHint="done"
                    placeholder={EXEMPLO}
                    aria-describedby="onde"
                    className="mt-1.5 h-14 rounded-xl border-black/50 bg-white px-4 text-xl placeholder:text-[#66645c] md:text-[22px]"
                  />
                </div>
                <Button
                  asChild
                  className={cn(
                    'h-14 self-end rounded-xl px-7 text-lg font-semibold max-md:order-last',
                    'bg-[#14130f] text-white hover:bg-black',
                  )}
                >
                  <a id="criar" href={criar}>
                    Criar meu evento
                  </a>
                </Button>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3 md:col-span-2">
                  <Tintas cor={cor} mudar={setCor} />
                  <p id="onde" className="min-w-0 flex-1 basis-56 text-[16px] leading-snug [overflow-wrap:anywhere]">
                    Vai abrir em <b className="font-semibold">{`${DOMINIO}/e/${slug}`}</b>
                  </p>
                </div>
              </form>
            </div>
          </section>

          {!largo && (
            <div className="relative h-[470px]">
              <Pendurado
                ev={ev}
                artes={artes}
                tons={tons}
                tamanho={tamanho}
                tresD={tresD}
                ancora="center"
                reserva={<CrachaParado ev={ev} artes={artes} largura={236} fita={86} />}
              />
            </div>
          )}

          <div className="pointer-events-none relative z-20 px-(--margem) lg:w-(--coluna) lg:pr-0 [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_input]:pointer-events-auto [&_p]:max-w-[35em]">
            <section className="flex flex-col justify-center gap-5 pt-4 pb-16 lg:min-h-[78vh] lg:py-16">
              <h2 className={H2}>Comece com nome, data e&nbsp;local.</h2>
              <p>
                O evento nasce como rascunho, e só a sua equipe vê. No painel você monta a programação, escreve as
                perguntas da inscrição, define vagas e prazo e põe a sua marca.
              </p>
              <p>
                Servidor da instituição publica na hora. Estudantes e outras pessoas também criam o rascunho e pedem a
                publicação, que a administração da plataforma aprova.
              </p>
            </section>

            <section ref={inscricao} className="flex flex-col justify-center gap-5 py-8 lg:min-h-[78vh] lg:py-16">
              <h2 className={H2}>A inscrição imprime o&nbsp;crachá.</h2>
              <p>
                A pessoa abre o endereço do evento, responde às suas perguntas, escolhe as atividades e fica com o
                crachá no celular. Com a lista de espera ligada, quem ficou sem vaga é chamado quando alguém cancela.
              </p>
              <div className="max-w-[480px]">
                <label htmlFor="pessoa" className="font-semibold">
                  Faça a sua inscrição de teste. Como você se chama?
                </label>
                <Input
                  id="pessoa"
                  value={pessoa}
                  onChange={(e) => {
                    setPessoa(e.target.value);
                    setImpresso(true);
                  }}
                  maxLength={80}
                  autoComplete="off"
                  spellCheck={false}
                  enterKeyHint="done"
                  placeholder="Seu nome"
                  className="mt-2 h-14 rounded-xl border-black/50 bg-white px-4 text-xl placeholder:text-[#66645c] md:text-[22px]"
                />
                <p className="mt-2 text-[0.86em]">Fica só nesta página. Nada é enviado.</p>
              </div>
              {!largo && <CrachaParado ev={{ ...ev, hora: null }} artes={artes} largura={236} className="mt-2" />}
            </section>

            <section className="flex flex-col justify-center gap-5 py-14 lg:min-h-[90vh] lg:py-16">
              <h2 className={H2}>Na sala, o QR muda a cada 15&nbsp;segundos.</h2>
              <p>
                Ele aparece no telão ou no notebook da porta. Cada pessoa lê com o próprio celular, e a foto mandada no
                grupo da turma chega vencida.
              </p>
              <Telao nome={nome} hora={hora} ler={ler} />
              <p>
                Prefere papel? O evento também pode aceitar QR impresso. E os monitores conseguem registrar a presença
                lendo o crachá de quem está sem câmera.
              </p>
              {!largo && hora && <CrachaParado ev={ev} artes={artes} largura={236} className="mt-2" />}
            </section>

            <section className="flex flex-col justify-center gap-6 pt-8 pb-24 lg:min-h-[90vh] lg:pt-16 lg:pb-32">
              <h2 className={H2}>A leitura vira lista de&nbsp;presença.</h2>
              <Lista nome={nome} pessoa={limpo(pessoa) || 'Seu nome'} hora={hora} />
              <p>
                No painel você vê quem se inscreveu, quem chegou e quantas pessoas há em cada sala, e baixa a planilha
                no fim do dia. Com ela a sua instituição emite os certificados: essa parte continua sendo dela.
              </p>
            </section>
          </div>
        </div>

        <TelasDoApp />
        <Organizacao />
        <Enderecos slug={slug} />
        <Contas />
        <Etal />
        <Fim nome={nome} fontes={fontes} criar={criar} trocarNome={trocarNome} botao={botaoCriar} />
      </main>
    </div>
  );
}

function Tintas({ cor, mudar }: { cor: string; mudar: (c: string) => void }) {
  const propria = !TINTAS.some(([, c]) => c === cor);
  return (
    <fieldset className="flex min-w-0 flex-wrap items-center gap-1 sm:gap-1.5">
      <legend className="sr-only">Cor do evento</legend>
      {TINTAS.map(([rotulo, c]) => (
        <label
          key={c}
          title={rotulo}
          className="relative size-8 cursor-pointer sm:size-10 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/.18)] has-checked:shadow-[0_0_0_3px_#14130f] has-focus-visible:outline-3 has-focus-visible:outline-offset-4"
          style={{ background: c }}
        >
          <input
            type="radio"
            name="tinta"
            aria-label={rotulo}
            checked={cor === c}
            onChange={() => mudar(c)}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
      ))}
      <label
        className="relative flex h-8 cursor-pointer items-center rounded-full bg-white px-3 sm:ml-1 sm:h-10 sm:px-4 text-[15px] font-medium shadow-[0_0_0_1px_rgb(0_0_0/.18)] has-focus-visible:outline-3 has-focus-visible:outline-offset-4 data-[usada=true]:shadow-[0_0_0_3px_#14130f]"
        data-usada={propria}
      >
        Outra
        <input
          type="color"
          aria-label="Escolher outra cor"
          value={cor}
          onChange={(e) => mudar(e.target.value)}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </label>
    </fieldset>
  );
}

function Lista({ nome, pessoa, hora }: { nome: string; pessoa: string; hora: string | null }) {
  return (
    <table className="w-full max-w-[700px] table-fixed border-collapse overflow-hidden rounded-2xl bg-white text-left">
      <caption className="titulo rounded-t-2xl bg-(--ev) px-5 py-4 text-left text-2xl [overflow-wrap:anywhere] text-(--ev-tinta)">
        {nome}
      </caption>
      <thead>
        <tr className="border-b text-[0.88em]">
          <th scope="col" className="px-5 py-2 font-semibold">
            Participante
          </th>
          <th scope="col" className="w-[8.500em] px-5 py-2 font-semibold">
            Entrada
          </th>
        </tr>
      </thead>
      <tbody>
        <tr className="border-b text-[1.1em] font-semibold">
          <td className="px-5 py-3 [overflow-wrap:anywhere]">{pessoa}</td>
          <td className="px-5 py-3">{hora ?? 'sem leitura'}</td>
        </tr>
        {[0, 1, 2].map((i) => (
          <tr key={i} aria-hidden="true" className="h-12 border-b last:border-0">
            <td />
            <td />
          </tr>
        ))}
      </tbody>
    </table>
  );
}
