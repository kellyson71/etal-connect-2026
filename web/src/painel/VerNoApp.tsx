/* A atividade no app de verdade, com o que está na ficha agora (mesmo sem salvar). */
import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import type { Atividade } from '@/lib/api';
import { ALTURA, AppVivo, LARGURA } from './AppVivo';
import { Lados } from './pecas';

const medida = () => Math.min(1, (innerHeight - 132) / ALTURA, (innerWidth - 48) / LARGURA);

export function VerNoApp({ a, fechar }: { a: Atividade; fechar: () => void }) {
  const [tela, setTela] = useState('atividade');
  const [z, setZ] = useState(medida);
  useEffect(() => {
    const f = () => setZ(medida());
    addEventListener('resize', f);
    return () => removeEventListener('resize', f);
  }, []);
  return (
    <Dialog open onOpenChange={(v) => !v && fechar()}>
      <DialogContent
        aria-describedby={undefined}
        className="w-max max-w-none justify-items-center gap-4 rounded-[2rem] p-5 sm:max-w-none"
      >
        <DialogTitle className="sr-only">{a.title} no app</DialogTitle>
        <Lados
          rotulo="Tela do app"
          valor={tela}
          mudar={setTela}
          opcoes={[
            ['atividade', 'Atividade'],
            ['agenda', 'Na agenda'],
          ]}
        />
        <AppVivo mensagem={{ tela, atividade: a }} escala={z} />
      </DialogContent>
    </Dialog>
  );
}
