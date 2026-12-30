/* O app de verdade dentro de um celular, no modo de prévia: mostra o que ainda não foi salvo e não grava nada. */
import { useEffect, useRef, useState } from 'react';
import { Iphone } from '@/components/ui/iphone';
import { cn } from '@/lib/utils';
import { useEvento } from './App';

export const LARGURA = 436;
export const ALTURA = 904;

export function AppVivo({
  mensagem,
  escala,
  titulo = 'Prévia no app',
  aoTocar,
  className,
}: {
  /** O que o app deve mostrar; a cada mudança, ele se redesenha. */
  mensagem: Record<string, unknown>;
  escala: number;
  titulo?: string;
  /** Toques que o painel atende, como abrir o cadastro. */
  aoTocar?: (alvo: string) => void;
  className?: string;
}) {
  const { evento: e } = useEvento();
  const quadro = useRef<HTMLIFrameElement>(null);
  const [pronta, setPronta] = useState(false);
  const [fundo, setFundo] = useState('');
  const tocar = useRef(aoTocar);
  useEffect(() => {
    tocar.current = aoTocar;
  });
  useEffect(() => {
    const f = (x: MessageEvent) => {
      if (x.origin !== location.origin || x.source !== quadro.current?.contentWindow) return;
      if (x.data?.type === 'etal:previa:pronta') setPronta(true);
      if (x.data?.type === 'etal:previa:tela') setFundo(x.data.fundo || '#fff');
      if (x.data?.type === 'etal:previa:toque') tocar.current?.(x.data.alvo);
    };
    addEventListener('message', f);
    return () => removeEventListener('message', f);
  }, []);
  const texto = JSON.stringify(mensagem);
  useEffect(() => {
    if (pronta)
      quadro.current?.contentWindow?.postMessage({ type: 'etal:previa', ...JSON.parse(texto) }, location.origin);
  }, [pronta, texto]);
  return (
    <div className={cn('shrink-0', className)} style={{ width: LARGURA * escala, height: ALTURA * escala }}>
      <div style={{ width: LARGURA, transform: `scale(${escala})`, transformOrigin: '0 0' }}>
        <Iphone className="drop-shadow-[0_34px_50px_rgb(20_27_43/0.28)]">
          <div className="flex h-full flex-col bg-white transition-colors" style={{ background: fundo }}>
            {/* A faixa da câmera e da hora, que no celular fica acima do app. */}
            <span aria-hidden className="h-13 shrink-0" />
            <iframe
              ref={quadro}
              title={titulo}
              src={`${new URL(e.urlCaminho, location.origin).pathname}?previa=1`}
              className="min-h-0 w-full flex-1 border-0 transition-opacity duration-300"
              style={{ opacity: fundo ? 1 : 0 }}
            />
          </div>
        </Iphone>
      </div>
    </div>
  );
}
