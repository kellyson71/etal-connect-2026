import { Button } from '@/components/ui/button';
import { cn } from 'cn';
import { DOMINIO, imagem, PLATAFORMA } from './dados';
import { Letreiro } from './Letreiro';

const H2 = 'titulo scroll-mt-28 text-[clamp(34px,4vw,60px)]';

const TELAS = [
  [
    'tela-inicio.webp',
    'Crachá e atividade de agora',
    'Tela inicial do app: crachá da participante, credenciamento pendente e o minicurso que está acontecendo',
    '',
  ],
  [
    'tela-agenda.webp',
    'Aviso dez minutos antes',
    'Agenda do dia com horários, salas, palestrantes e filtros por tipo de atividade',
    'lg:mt-16',
  ],
  [
    'tela-presenca.webp',
    'Presença na hora',
    'Confirmação de presença em um minicurso, com sala e horário da leitura',
    'lg:mt-6',
  ],
] as const;

export function TelasDoApp() {
  return (
    <section
      aria-labelledby="t-telas"
      className="relative z-20 grid gap-10 overflow-hidden bg-(--ev) px-(--margem) py-20 text-(--ev-tinta) lg:grid-cols-[1.1fr_3fr] lg:pt-24 lg:pb-0"
    >
      <div className="flex flex-col gap-5">
        <h2 id="t-telas" className={`${H2} lg:text-[3.1vw]!`}>
          O que o participante vê
        </h2>
        <p>Abre no navegador e continua abrindo se a internet cair.</p>
        <p className="text-[0.88em]">
          Telas do ETAL, com dados de demonstração.
        </p>
      </div>
      <div className="-mx-(--margem) flex snap-x gap-5 overflow-x-auto px-(--margem) pb-3 lg:mx-0 lg:h-[620px] lg:gap-[2.200vw] lg:overflow-visible lg:px-0 lg:pb-0">
        {TELAS.map(([arquivo, legenda, alt, margem]) => (
          <figure
            key={arquivo}
            className={cn(
              'relative w-[76vw] max-w-[320px] shrink-0 snap-center lg:w-auto lg:max-w-none lg:flex-1',
              margem,
            )}
          >
            <div className="h-[560px] overflow-hidden rounded-[34px] border-[6px] border-[#14130f] bg-[#14130f] lg:h-[680px]">
              <img
                src={imagem(arquivo)}
                width={780}
                height={1688}
                loading="lazy"
                alt={alt}
                className="w-full rounded-[28px]"
              />
            </div>
            <figcaption className="vidro-escuro absolute inset-x-4 bottom-4 rounded-2xl px-4 py-3 text-[16px] leading-snug text-white lg:bottom-6">
              {legenda}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

export function Organizacao() {
  return (
    <section
      aria-labelledby="t-org"
      className="grid items-center gap-10 overflow-hidden py-20 pl-(--margem) lg:grid-cols-[1fr_1.7fr] lg:gap-[5vw] lg:py-28"
    >
      <div className="flex flex-col gap-5 max-lg:pr-(--margem)">
        <h2 id="t-org" className={H2}>
          O que a organização vê
        </h2>
        <p>
          Você abre e já sabe quantos vêm e o que falta fazer.
        </p>
        
      </div>
      <img
        src={imagem('painel.webp')}
        width={1440}
        height={900}
        loading="lazy"
        alt="Resumo de um evento de exemplo no painel: 134 inscritos de 200, curva de inscrições e vagas por atividade"
        className="w-full max-w-none rounded-l-2xl shadow-[0_30px_70px_-30px_rgb(20_19_15/.5)] ring-1 ring-black/10 max-lg:w-[175%]"
      />
    </section>
  );
}

export function Enderecos({ slug }: { slug: string }) {
  const curto = slug.split('-').sort((a, b) => b.length - a.length)[0];
  const evento = 'font-[850] text-(--ev-texto)';
  const linhas = [
    [
      <>
        {DOMINIO}/e/
        <wbr />
        <b className={evento}>{slug}</b>
      </>,
      'Já vem pronto',
    ],
    [
      <>
        <b className={evento}>{slug}</b>
        <wbr />
        <span className="whitespace-nowrap">.{DOMINIO}</span>
      </>,
      'Com o nome na frente',
    ],
    [
      <>
        <b className={evento}>{curto}</b>
        <wbr />
        <span className="whitespace-nowrap">.suainstituicao.edu.br</span>
      </>,
      'No domínio que você já tem',
    ],
  ] as const;
  return (
    <section aria-labelledby="t-end" className="px-(--margem) pt-4 pb-20 lg:pb-28">
      <h2 id="t-end" className={cn(H2, 'mb-10 max-w-[13em]')}>
        Um endereço que dá para escrever no quadro
      </h2>
      <dl>
        {linhas.map(([endereco, texto], i) => (
          <div
            key={i}
            className="grid items-baseline gap-x-12 gap-y-3 border-t-2 border-[#14130f] py-7 lg:grid-cols-[2.1fr_1fr]"
          >
            <dt className="font-cartaz text-[clamp(25px,3vw,48px)] leading-[1.1] font-[560] [font-stretch:60%] [overflow-wrap:anywhere]">
              {endereco}
            </dt>
            <dd>{texto}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function Contas() {
  return (
    <section aria-labelledby="t-contas" className="bg-white px-(--margem) py-20 lg:py-28">
      <h2 id="t-contas" className={cn(H2, 'max-w-[19em]')}>
        Cada pessoa entra com a conta que já tem: SUAP, Google, Microsoft ou só o&nbsp;e-mail.
      </h2>
      <div className="mt-11 grid gap-x-[4.400vw] gap-y-5 lg:grid-cols-[1fr_1fr_1.35fr]">
        <p>
          <b>SUAP</b> precisa que a TI da instituição cadastre o app uma vez.
        </p>
        <p>
          <b>E-mail</b> não pede senha: chega um link para entrar.
        </p>
        <p>
          <b>SIGAA e CAFe</b> dependem de a sua instituição liberar o acesso.
        </p>
      </div>
    </section>
  );
}

export function Etal() {
  return (
    <section
      aria-labelledby="t-etal"
      className="grid items-center gap-10 bg-[#22386f] px-(--margem) pb-20 text-white lg:grid-cols-[1fr_1.7fr] lg:gap-[5vw]"
    >
      <div className="relative mx-auto w-[250px] pt-28">
        <div className="absolute top-0 left-1/2 h-32 w-7 -translate-x-1/2 bg-[#4f9e22]" aria-hidden="true" />
        <div className="relative rounded-[18px] bg-white px-6 pt-20 pb-16 shadow-[0_30px_50px_-20px_rgb(0_0_0/.6)]">
          <i
            className="absolute top-3.5 left-1/2 h-2.5 w-14 -translate-x-1/2 rounded-full bg-[#22386f]"
            aria-hidden="true"
          />
          <img
            src={imagem('etal-logo.png')}
            width={720}
            height={267}
            loading="lazy"
            alt="ETAL, Encontro de Tecnologia do Alto Oeste Potiguar"
          />
        </div>
      </div>
      <div className="flex flex-col items-start gap-5 lg:pt-20">
        <h2 id="t-etal" className={H2}>
          O primeiro crachá foi do ETAL.
        </h2>
        <p className="max-w-[34em]">
          O encontro de tecnologia do IFRN em Pau dos Ferros, onde o app nasceu.
        </p>
        <a href="./e/etal/" className="py-2 text-[1.1em] font-semibold underline decoration-2 underline-offset-4">
          Abrir o app do ETAL
        </a>
      </div>
    </section>
  );
}

export function Fim({
  nome,
  fontes,
  criar,
  trocarNome,
  botao,
}: {
  nome: string;
  fontes: boolean;
  criar: string;
  trocarNome: () => void;
  botao: string;
}) {
  return (
    <section
      aria-labelledby="t-fim"
      className="flex flex-col bg-(--ev) px-(--margem) pt-12 pb-6 text-(--ev-tinta) lg:min-h-svh"
    >
      <Letreiro nome={nome} fontes={fontes} className="h-[76vw] lg:h-auto lg:min-h-[46vh] lg:flex-1 lg:basis-0" />
      <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-5">
        <h2 id="t-fim" className={cn(H2, 'flex-[1_1_9em]')}>
          O nome já está aí. Falta&nbsp;a&nbsp;data.
        </h2>
        <Button asChild className={cn('h-15 rounded-xl px-8 text-xl font-semibold max-md:w-full', botao)}>
          <a href={criar}>Criar meu evento</a>
        </Button>
        <button
          type="button"
          onClick={trocarNome}
          className="py-3 font-semibold underline decoration-2 underline-offset-4"
        >
          Trocar o nome
        </button>
      </div>
      <footer className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-2 border-t-2 border-current pt-4 text-[16px]">
        <span className="font-cartaz text-xl font-extrabold [font-stretch:128%]">{PLATAFORMA}</span>
        <span>Nasceu no NADIC, IFRN Campus Pau dos Ferros</span>
        <a href="painel.html" className="py-2 md:ml-auto">
          Entrar
        </a>
      </footer>
    </section>
  );
}
