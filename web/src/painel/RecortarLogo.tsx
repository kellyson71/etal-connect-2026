/* Enquadrar a logo: arrastar, aproximar e escolher o que fica atrás dela. O recorte é do react-easy-crop. */
import { Minus, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import Cropper, { type Area } from 'react-easy-crop';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { corDeTela } from '@/lib/cor';
import { cn } from '@/lib/utils';

const LADO = 512, JANELA = 250, MIN = 0.25, MAX = 5;
const XADREZ = 'repeating-conic-gradient(#dfe4ec 0 25%, #fff 0 50%) 50% / 20px 20px';
const hex = (d: Uint8ClampedArray) => `#${[d[0], d[1], d[2]].map((x) => x.toString(16).padStart(2, '0')).join('')}`;

export function RecortarLogo({ src, cor, fechar, pronto }: { src: string | null; cor: string; fechar: () => void; pronto: (dados: string) => void }) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [fundo, setFundo] = useState('');
  const [canto, setCanto] = useState(0);
  const [daImagem, setDaImagem] = useState('');
  const [area, setArea] = useState<Area | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [erro, setErro] = useState('');
  const app = useRef<HTMLCanvasElement>(null), cracha = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    setImg(null); setArea(null); setCrop({ x: 0, y: 0 }); setErro('');
    if (!src) return;
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => {
      // Sem transparência, a cor do canto continua a imagem: uma logo em fundo branco não ganha emenda.
      let borda = '';
      try {
        const c = document.createElement('canvas'); c.width = c.height = 32;
        const x = c.getContext('2d')!; x.drawImage(i, 0, 0, 32, 32);
        const px = x.getImageData(0, 0, 1, 1).data;
        if (px[3] > 235) borda = hex(px);
      } catch { /* segue transparente */ }
      setDaImagem(borda); setFundo(borda); setCanto(borda ? 23 : 0); setImg(i);
    };
    i.onerror = () => setErro('Não deu para abrir esta imagem. Tente outra.');
    i.src = src;
  }, [src]);
  const pintar = (c: HTMLCanvasElement | null, lado: number, a: Area, base: string) => {
    if (!c || !img) return;
    c.width = c.height = lado;
    const x = c.getContext('2d')!, k = lado / a.width;
    x.imageSmoothingQuality = 'high';
    if (canto) { x.beginPath(); x.roundRect(0, 0, lado, lado, (lado * canto) / 100); x.clip(); }
    if (base) { x.fillStyle = base; x.fillRect(0, 0, lado, lado); }
    x.drawImage(img, -a.x * k, -a.y * k, img.naturalWidth * k, img.naturalHeight * k);
  };
  useEffect(() => { if (area) { pintar(app.current, 160, area, fundo); pintar(cracha.current, 160, area, fundo); } });
  const salvar = () => {
    if (!area) return;
    const c = document.createElement('canvas');
    pintar(c, LADO, area, fundo);
    pronto(c.toDataURL('image/png')); fechar();
  };
  const tom = corDeTela(cor);
  const fundos = [['', 'Transparente'], ['#ffffff', 'Branco'], [tom, 'Cor do evento'], ['#141b2b', 'Escuro'], ...(daImagem && !['#ffffff', tom, '#141b2b'].includes(daImagem) ? [[daImagem, 'Cor da imagem']] : [])];
  const outra = !fundos.some(([f]) => f === fundo);
  return (
    <Dialog open={!!src} onOpenChange={(v) => !v && fechar()}><DialogContent className="max-h-[96dvh] gap-4 overflow-y-auto rounded-[2rem] p-5 pb-0 sm:pb-7 sm:max-w-2xl sm:p-7">
      <DialogHeader><DialogTitle className="text-2xl">Ajuste a logo</DialogTitle><DialogDescription className="sr-only">Arraste para posicionar, aproxime e escolha o fundo</DialogDescription></DialogHeader>
      {erro ? <p role="alert" className="py-8 text-center font-medium text-destructive">{erro}</p> : <div className="grid gap-6 sm:grid-cols-[320px_minmax(0,1fr)]!">
        <div>
          <div className="relative mx-auto h-80 w-full max-w-80 overflow-hidden rounded-3xl" style={{ background: fundo || XADREZ }}>
            {img && <Cropper image={src!} crop={crop} zoom={zoom} minZoom={MIN} maxZoom={MAX} aspect={1} cropSize={{ width: JANELA, height: JANELA }} restrictPosition={false} showGrid={false} zoomSpeed={0.4} mediaProps={{ crossOrigin: 'anonymous' }}
              onCropChange={setCrop} onZoomChange={setZoom} onCropAreaChange={(_, px) => setArea(px)} onMediaLoaded={(m) => setZoom((JANELA / Math.max(m.width, m.height)) * (daImagem && Math.abs(m.width / m.height - 1) < 0.02 ? 1 : 0.86))}
              style={{ containerStyle: { background: 'transparent' }, cropAreaStyle: { borderRadius: `${canto}%`, border: '2px solid #fff', color: 'rgb(20 27 43 / 0.5)' } }} />}
          </div>
          <div className="mx-auto mt-4 flex max-w-80 items-center gap-2">
            <Button type="button" variant="ghost" size="icon" aria-label="Afastar" onClick={() => setZoom((z) => Math.max(MIN, z / 1.15))}><Minus /></Button>
            <input type="range" aria-label="Tamanho" min={Math.log(MIN)} max={Math.log(MAX)} step={0.01} value={Math.log(zoom)} onChange={(x) => setZoom(Math.exp(+x.target.value))} className="h-10 min-w-0 flex-1 cursor-pointer accent-ev" />
            <Button type="button" variant="ghost" size="icon" aria-label="Aproximar" onClick={() => setZoom((z) => Math.min(MAX, z * 1.15))}><Plus /></Button></div>
        </div>
        <div className="flex flex-col gap-6">
          <div><b id="fundo-logo" className="mb-3 block font-semibold">Fundo</b><div role="radiogroup" aria-labelledby="fundo-logo" className="flex flex-wrap gap-3">
            {fundos.map(([f, t]) => <button key={t} type="button" role="radio" aria-checked={fundo === f} aria-label={t} title={t} onClick={() => setFundo(f)} style={{ background: f || XADREZ }} className="size-11 rounded-full shadow-[inset_0_0_0_1px_#c5ccd8] outline-offset-3 outline-ring transition-transform hover:scale-110 focus-visible:outline-3 aria-checked:shadow-[inset_0_0_0_3px_#fff,0_0_0_3px_#141b2b]" />)}
            <label title="Outra cor" className={cn('relative grid size-11 cursor-pointer place-items-center rounded-full bg-[conic-gradient(#e5484d,#f2b705,#30a46c,#2f7dd1,#8e4ec6,#e5484d)] outline-offset-3 outline-ring focus-within:outline-3', outra && 'shadow-[0_0_0_3px_#fff,0_0_0_6px_#141b2b]')}><span className="size-5 rounded-full bg-white" style={outra ? { background: fundo } : undefined} /><input type="color" aria-label="Outra cor de fundo" value={fundo || '#ffffff'} onChange={(x) => setFundo(x.target.value)} className="absolute inset-0 cursor-pointer opacity-0" /></label></div></div>
          <label className="block"><b className="mb-1 block font-semibold">Cantos</b><span className="flex items-center gap-3"><i aria-hidden className="size-6 shrink-0 border-3 border-foreground" /><input type="range" aria-label="Arredondar os cantos" min={0} max={50} value={canto} onChange={(x) => setCanto(+x.target.value)} className="h-10 min-w-0 flex-1 cursor-pointer accent-ev" /><i aria-hidden className="size-6 shrink-0 rounded-full border-3 border-foreground" /></span></label>
          <div><b className="mb-3 block font-semibold">Como fica</b><div className="flex items-end gap-7 rounded-3xl bg-secondary/60 p-5 text-center text-[15px] text-muted-foreground">
            <span><canvas ref={app} aria-label="Logo no app" role="img" className="mb-2 size-20 rounded-[23%] shadow-md" style={{ background: fundo && canto ? 'transparent' : '#fff' }} />App</span><span><i className="mb-2 grid h-20 w-32 place-items-center rounded-t-2xl not-italic" style={{ background: tom }}><canvas ref={cracha} aria-label="Logo no crachá" role="img" className="size-14" /></i>Crachá</span></div></div>
          <Button type="button" size="lg" disabled={!area} onClick={salvar} className="sticky bottom-4 mt-auto mb-4 h-13 rounded-full text-base font-semibold shadow-[0_0_0_10px_var(--background)] sm:static sm:mb-0 sm:shadow-none">Usar esta logo</Button>
        </div></div>}
    </DialogContent></Dialog>
  );
}
