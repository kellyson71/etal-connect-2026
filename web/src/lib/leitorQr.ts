/* Leitor de QR pela câmera. Usa o do navegador e, onde ele não existe (iPhone, alguns computadores), o ZXing do app. */
import { useEffect, useRef, useState, type RefObject } from 'react';

type ZXing = {
  prepareZXingModule: (o: unknown) => Promise<unknown>;
  readBarcodes: (i: ImageData, o: unknown) => Promise<{ isValid: boolean; text: string }[]>;
};
type Janela = Window & {
  ZXingWASM?: ZXing;
  BarcodeDetector?: {
    new (o: { formats: string[] }): { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
    getSupportedFormats?: () => Promise<string[]>;
  };
};
const w = window as Janela;
const vendor = (f: string) => new URL(`vendor/${f}`, document.baseURI).href;

let zxing: Promise<ZXing> | null = null;
const carregarZXing = () =>
  (zxing ||= new Promise<ZXing>((ok, no) => {
    const s = document.createElement('script');
    s.src = vendor('zxing-reader.js');
    s.onerror = () => { zxing = null; no(new Error('leitor')); };
    s.onload = () =>
      w.ZXingWASM!.prepareZXingModule({
        overrides: { locateFile: (f: string, pre: string) => (f.endsWith('.wasm') ? vendor('zxing_reader.wasm') : pre + f) },
        fireImmediately: true,
      }).then(() => ok(w.ZXingWASM!), no);
    document.head.append(s);
  }));

async function criarLeitor(video: HTMLVideoElement): Promise<() => Promise<string | null>> {
  if (w.BarcodeDetector) {
    const formatos = await w.BarcodeDetector.getSupportedFormats?.().catch(() => [] as string[]);
    if (!formatos || formatos.includes('qr_code')) {
      const d = new w.BarcodeDetector({ formats: ['qr_code'] });
      return async () => (await d.detect(video))[0]?.rawValue || null;
    }
  }
  const z = await carregarZXing();
  const c = document.createElement('canvas');
  const x = c.getContext('2d', { willReadFrequently: true })!;
  return async () => {
    if (!video.videoWidth) return null;
    const k = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
    c.width = video.videoWidth * k;
    c.height = video.videoHeight * k;
    x.drawImage(video, 0, 0, c.width, c.height);
    const r = await z.readBarcodes(x.getImageData(0, 0, c.width, c.height), { formats: ['QRCode'], tryHarder: true, maxNumberOfSymbols: 1 });
    return r.find((q) => q.isValid && q.text)?.text || null;
  };
}

export type EstadoDaCamera = 'abrindo' | 'lendo' | 'negada' | 'falhou';
/** Lê sem parar enquanto a tela está aberta. O mesmo QR só conta de novo depois de alguns segundos. */
export function useLeitorQr(video: RefObject<HTMLVideoElement | null>, aoLer: (texto: string) => Promise<void>, vez: number) {
  const [estado, setEstado] = useState<EstadoDaCamera>('abrindo');
  const ler = useRef(aoLer);
  useEffect(() => { ler.current = aoLer; });
  useEffect(() => {
    let vivo = true;
    let faixa: MediaStream | null = null;
    let relogio = 0;
    let ultimo = '';
    let ate = 0;
    (async () => {
      setEstado('abrindo');
      try {
        faixa = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } } });
        const v = video.current;
        if (!vivo || !v) return faixa.getTracks().forEach((t) => t.stop());
        v.srcObject = faixa;
        await v.play();
        const leitor = await criarLeitor(v);
        if (!vivo) return;
        setEstado('lendo');
        const passo = async () => {
          const t = await leitor().catch(() => null);
          if (!vivo) return;
          if (t && (t !== ultimo || Date.now() > ate)) {
            ultimo = t;
            await ler.current(t);
            ate = Date.now() + 5000;
          }
          if (vivo) relogio = window.setTimeout(passo, 140);
        };
        passo();
      } catch (x) {
        if (vivo) setEstado(x instanceof DOMException && x.name === 'NotAllowedError' ? 'negada' : 'falhou');
      }
    })();
    return () => { vivo = false; clearTimeout(relogio); faixa?.getTracks().forEach((t) => t.stop()); };
  }, [video, vez]);
  return estado;
}
