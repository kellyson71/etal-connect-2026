import { Iphone } from '@/components/ui/iphone';
import { imagem } from '@/apresentacao/dados';

const telas = {
  publicacoes: ['publicacoes', 'Publicações no mural'],
  avaliacoes: ['avaliar', 'Avaliação de uma atividade'],
  campeonatos: ['campeonato', 'Partidas do campeonato'],
  mapa: ['mapa', 'Mapa do evento'],
  suap: ['chegou', 'Confirmação de presença'],
} as const;

export function Previa({ de, grande }: { de: keyof typeof telas; grande?: boolean }) {
  const [arquivo, descricao] = telas[de];
  return <Iphone className="drop-shadow-xl">
    <img src={imagem(`app/${arquivo}.webp`)} alt={grande ? descricao : ''} loading={grande ? 'eager' : 'lazy'} className="size-full object-contain" />
    {de === 'campeonatos' && <span aria-hidden className="absolute inset-x-0 top-0 h-[6.3%] bg-[#150c0f]" />}
  </Iphone>;
}
