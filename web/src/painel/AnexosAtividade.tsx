import { Camera, FilePlus2, ImagePlus, Link2, Paperclip, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Api, Material } from '@/lib/api';
import { urlDaLogo } from '@/lib/marca';
import { cn } from '@/lib/utils';
import { useEvento } from './App';
import { entrada } from './pecas';

export type Imagem = string | File;
export async function enviarFoto(ev: Api, foto: Imagem, lado: number) {
  if (typeof foto === 'string') return foto;
  const img = await createImageBitmap(foto).catch(() => {
    throw new Error('Não foi possível abrir a foto.');
  });
  const escala = Math.min(1, lado / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * escala));
  c.height = Math.max(1, Math.round(img.height * escala));
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  for (const qualidade of [0.87, 0.72, 0.55, 0.4]) {
    const dados = c.toDataURL('image/jpeg', qualidade);
    if (dados.length <= 2_000_000) return (await ev.post<{ url: string }>('/org/configuracoes/imagem', { dados })).url;
  }
  throw new Error('Escolha uma foto menor.');
}

export function Foto({ foto, rotulo, mudar, capa }: { foto: Imagem; rotulo: string; mudar: (f: Imagem) => void; capa?: boolean }) {
  const { evento } = useEvento();
  const [src, mostrar] = useState('');
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (typeof foto === 'string') {
      mostrar(urlDaLogo(foto, evento.slug));
      return;
    }
    const url = URL.createObjectURL(foto);
    mostrar(url);
    return () => URL.revokeObjectURL(url);
  }, [foto, evento.slug]);
  return (
    <div className="relative shrink-0">
      <input
        hidden
        type="file"
        ref={campo}
        accept="image/jpeg,image/webp,image/png"
        onChange={(x) => {
          const arq = x.target.files?.[0];
          if (arq) mudar(arq);
          x.target.value = '';
        }}
      />
      <button
        type="button"
        aria-label={rotulo}
        onClick={() => campo.current?.click()}
        className={cn(
          'grid place-items-center overflow-hidden bg-secondary text-(--ev-forte) outline-ring hover:bg-ev/12 focus-visible:outline-3',
          capa ? 'w-full rounded-2xl' : 'size-16 rounded-full',
        )}
      >
        {src ? (
          <img className={capa ? 'aspect-video w-full object-cover' : 'size-16 object-cover'} src={src} alt="" />
        ) : capa ? (
          <span className="flex h-24 items-center gap-2">
            <ImagePlus />
            Escolher foto
          </span>
        ) : (
          <Camera aria-hidden />
        )}
      </button>
      {foto && (
        <Button
          type="button"
          size="icon-sm"
          variant="outline"
          className={cn('absolute rounded-full bg-white', capa ? 'top-2 right-2' : '-right-1 -bottom-2')}
          aria-label={`Remover ${rotulo.toLowerCase()}`}
          onClick={() => mudar('')}
        >
          <X />
        </Button>
      )}
    </div>
  );
}

export function Materiais({
  lista,
  arquivos,
  mudar,
  anexar,
}: {
  lista: Material[];
  arquivos: File[];
  mudar: (ms: Material[]) => void;
  anexar: (fs: File[]) => void;
}) {
  const campo = useRef<HTMLInputElement>(null);
  const [erro, avisar] = useState('');
  const linha = (nome: string, tirar: () => void) => (
    <div className="flex min-w-0 items-center gap-2">
      <Paperclip aria-hidden className="size-4 shrink-0" />
      <span className="flex-1 truncate">{nome}</span>
      <Button type="button" aria-label={`Remover ${nome}`} size="icon" variant="ghost" onClick={tirar}>
        <X />
      </Button>
    </div>
  );
  return (
    <div className="grid gap-2">
      {lista.map((m, i) => {
        const tirar = () => mudar(lista.filter((_, j) => j !== i));
        const editar = (d: Partial<Material>) => mudar(lista.map((x, j) => (j === i ? { ...x, ...d } : x)));
        return (
          <div key={i}>
            {m.kind !== 'link' || m.file ? (
              linha(m.name, tirar)
            ) : (
              <div className="flex items-center gap-1">
                <div className="grid flex-1 gap-1.5">
                  <Input
                    aria-label="Nome do link"
                    className={entrada}
                    placeholder="Nome do link"
                    maxLength={120}
                    value={m.name}
                    onChange={(x) => editar({ name: x.target.value })}
                  />
                  <Input
                    aria-label="Endereço do link"
                    className={entrada}
                    placeholder="https://"
                    type="url"
                    maxLength={500}
                    value={m.url || ''}
                    onChange={(x) => editar({ url: x.target.value })}
                  />
                </div>
                <Button type="button" aria-label="Remover link" size="icon" variant="ghost" onClick={tirar}>
                  <X />
                </Button>
              </div>
            )}
          </div>
        );
      })}
      {arquivos.map((f, i) => (
        <div key={i}>{linha(f.name, () => anexar(arquivos.filter((_, j) => j !== i)))}</div>
      ))}
      <input
        ref={campo}
        hidden
        type="file"
        multiple
        accept=".pdf,.zip,.png,.jpg,.jpeg,.webp,.ppt,.pptx,.txt"
        onChange={(x) => {
          const novos = Array.from(x.target.files || []);
          x.target.value = '';
          if (novos.some((f) => !f.size || f.size > 15 * 1024 * 1024)) return avisar('Escolha arquivos de até 15 MB, com conteúdo.');
          avisar('');
          anexar([...arquivos, ...novos]);
        }}
      />
      {erro && (
        <p role="alert" className="text-destructive">
          {erro}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="button" variant="secondary" className="rounded-full" onClick={() => campo.current?.click()}>
          <FilePlus2 />
          Arquivo
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="rounded-full"
          onClick={() => mudar([...lista, { kind: 'link', name: '', url: '' }])}
        >
          <Link2 />
          Link
        </Button>
      </div>
    </div>
  );
}
