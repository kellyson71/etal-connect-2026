/* Posições no crachá da organização: arrasta no próprio desenho, puxa o canto para mudar o tamanho. */
import { AlignCenter, AlignLeft, Circle, EyeOff, Plus, RectangleHorizontal, Square, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { pintarCracha, prepararArte, type Arte } from '@/components/CrachaVivo';
import { A, CANTO, FURO, L, POSICOES, alturaDe, type Caixa, type CaixaFoto, type CaixaTexto, type Peca, type Posicoes } from '@/lib/arteCracha';
import { cn } from '@/lib/utils';

const PECAS: [Peca, string][] = [['foto', 'Foto'], ['nome', 'Nome'], ['linha', 'Curso'], ['qr', 'QR']];
const MENOR: Record<Peca, number> = { foto: 120, nome: 160, linha: 120, qr: 170 };
const entre = (v: number, a: number, b: number) => Math.round(Math.min(Math.max(v, a), Math.max(a, b)));
const por = (v: number, de: number) => `${(v / de) * 100}%`;
const Botao = ({ ligado, t, onClick, children }: { ligado?: boolean; t: string; onClick: () => void; children: ReactNode }) => <button type="button" aria-label={t} title={t} aria-pressed={ligado} onClick={onClick} className="grid size-11 shrink-0 place-items-center rounded-full outline-ring transition-colors hover:bg-secondary focus-visible:outline-3 aria-pressed:bg-foreground aria-pressed:text-background">{children}</button>;

export function EditorDoCracha({ arte, mudar }: { arte: Arte; mudar: (p: Posicoes) => void }) {
  const p = arte.posicoes || POSICOES.proprio;
  const [alvo, setAlvo] = useState<Peca>('foto');
  const [guia, setGuia] = useState(false);
  const folha = useRef<HTMLDivElement>(null), tela = useRef<HTMLCanvasElement>(null);
  const inicio = useRef<{ x: number; y: number; c: Caixa; tamanho: boolean } | null>(null);
  const chave = JSON.stringify(arte);
  useEffect(() => { let vale = true; const a = JSON.parse(chave) as Arte; prepararArte(a).then(() => { if (vale && tela.current) pintarCracha(tela.current, a); }); return () => { vale = false; }; }, [chave]);

  const trocar = (k: Peca, d: Partial<CaixaFoto & CaixaTexto>) => mudar({ ...p, [k]: { ...p[k], ...d } });
  const mover = (k: Peca, c: Caixa, x: number, y: number) => {
    const meia = c.l / 2, alta = alturaDe(c) / 2;
    const perto = Math.abs(x - L / 2) < 16;
    setGuia(perto);
    trocar(k, { x: entre(perto ? L / 2 : x, meia, L - meia), y: entre(y, alta, A - alta) });
  };
  const medir = (k: Peca, c: Caixa, dl: number, da: number) => {
    // Cresce para os dois lados do centro, sem sair da folha.
    const cabe = 2 * Math.min(c.x, L - c.x), alto = 2 * Math.min(c.y, A - c.y);
    if ('a' in c) trocar(k, { l: entre(c.l + dl, MENOR[k], cabe), a: entre((c as CaixaTexto).a + da, 36, Math.min(alto, 420)) });
    else trocar(k, { l: entre(c.l + (Math.abs(dl) > Math.abs(da) ? dl : da), MENOR[k], Math.min(cabe, alto)) });
  };
  const pegar = (k: Peca, tamanho: boolean) => (e: PointerEvent<HTMLElement>) => {
    if (e.button) return;
    e.stopPropagation(); setAlvo(k);
    e.currentTarget.setPointerCapture(e.pointerId);
    inicio.current = { x: e.clientX, y: e.clientY, c: { ...p[k]! }, tamanho };
  };
  const levar = (k: Peca) => (e: PointerEvent<HTMLElement>) => {
    const i = inicio.current;
    if (!i || !folha.current) return;
    e.stopPropagation();
    const u = L / folha.current.clientWidth, dx = (e.clientX - i.x) * u, dy = (e.clientY - i.y) * u;
    if (i.tamanho) medir(k, i.c, dx * 2, dy * 2); else mover(k, i.c, i.c.x + dx, i.c.y + dy);
  };
  const soltar = () => { inicio.current = null; setGuia(false); };
  const teclas = (k: Peca) => (e: KeyboardEvent) => {
    const d = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
    const c = p[k];
    if (!d || !c) return;
    e.preventDefault();
    if (e.shiftKey) medir(k, c, d[0] * 2, d[1] * 2); else trocar(k, { x: entre(c.x + d[0], c.l / 2, L - c.l / 2), y: entre(c.y + d[1], alturaDe(c) / 2, A - alturaDe(c) / 2) });
  };
  const c = p[alvo], texto = c && 'a' in c ? (c as CaixaTexto) : null;
  const formas: [CaixaFoto['forma'], string, LucideIcon][] = [['redonda', 'Redonda', Circle], ['quadrada', 'Cantos suaves', Square], ['reta', 'Reta', RectangleHorizontal]];
  const cores = ['#141b2b', '#ffffff', arte.cor];
  return (
    <div className="flex h-full min-h-0 flex-col items-center gap-3 p-4">
      <div className="flex min-h-0 w-full flex-1 items-center justify-center [container-type:size]">
        <div ref={folha} className="relative touch-none select-none bg-white shadow-[0_24px_50px_-24px_#0f1c4099]" style={{ width: `min(100cqw, ${(L / A) * 100}cqh)`, aspectRatio: `${L} / ${A}`, borderRadius: `${(CANTO / L) * 100}% / ${(CANTO / A) * 100}%` }}>
          <canvas ref={tela} width={L} height={A} aria-hidden className="absolute inset-0 size-full rounded-[inherit]" />
          <span aria-hidden className="absolute rounded-full bg-[#dfe5f0] shadow-[inset_0_1px_3px_#0006]" style={{ left: por(FURO.x - FURO.l / 2, L), top: por(FURO.y - FURO.a / 2, A), width: por(FURO.l, L), height: por(FURO.a, A) }} />
          {guia && <span aria-hidden className="absolute inset-y-0 left-1/2 w-px bg-[#ff2e7e]" />}
          {PECAS.map(([k, t]) => { const x = p[k]; if (!x) return null; const a = alturaDe(x), sel = k === alvo; return (
            <div key={k} role="button" tabIndex={0} aria-label={`${t}: arraste ou use as setas. Shift e setas mudam o tamanho.`} aria-pressed={sel} onFocus={() => setAlvo(k)} onKeyDown={teclas(k)}
              onPointerDown={pegar(k, false)} onPointerMove={levar(k)} onPointerUp={soltar} onPointerCancel={soltar}
              style={{ left: por(x.x - x.l / 2, L), top: por(x.y - a / 2, A), width: por(x.l, L), height: por(a, A), zIndex: sel ? 2 : 1 }}
              className={cn('absolute cursor-move rounded-md outline-offset-2 transition-[outline-color]', sel ? 'outline-2 outline-[#ff2e7e]' : 'outline-2 outline-dashed outline-[#ff2e7e]/40 hover:outline-[#ff2e7e]')}>
              {sel && <><span className={cn('pointer-events-none absolute left-0 rounded-full bg-[#ff2e7e] px-2 text-xs leading-5 font-semibold text-white', x.y - a / 2 < 60 ? 'top-1 left-1' : '-top-7')}>{t}</span>
                <span onPointerDown={pegar(k, true)} onPointerMove={levar(k)} onPointerUp={soltar} onPointerCancel={soltar} aria-hidden className="absolute -right-3.5 -bottom-3.5 grid size-7 cursor-nwse-resize place-items-center"><i className="size-4 rounded-full border-3 border-[#ff2e7e] bg-white" /></span></>}
            </div>); })}
        </div>
      </div>
      <div role="group" aria-label="Opções" className="flex min-h-13 max-w-full items-center gap-1 overflow-x-auto rounded-full bg-white p-1 shadow-sm">
        {c && alvo === 'foto' && formas.map(([f, t, I]) => <Botao key={f} t={t} ligado={(c as CaixaFoto).forma === f} onClick={() => trocar('foto', { forma: f })}><I className="size-5" /></Botao>)}
        {texto && <>
          {cores.map((x) => <button key={x} type="button" aria-label={`Cor ${x}`} aria-pressed={texto.cor === x} onClick={() => trocar(alvo, { cor: x })} style={{ background: x }} className="mx-1 size-7 shrink-0 rounded-full shadow-[inset_0_0_0_1px_#b9c1cf] outline-offset-3 outline-ring focus-visible:outline-3 aria-pressed:shadow-[0_0_0_2px_#fff,0_0_0_4px_#141b2b]" />)}
          <label title="Outra cor" className="relative mx-1 size-7 shrink-0 cursor-pointer rounded-full bg-[conic-gradient(#e5484d,#f2b705,#30a46c,#2f7dd1,#8e4ec6,#e5484d)] outline-ring focus-within:outline-3"><input type="color" aria-label="Outra cor do texto" value={texto.cor} onChange={(e) => trocar(alvo, { cor: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" /></label>
          <Botao t="À esquerda" ligado={texto.lado === 'esquerda'} onClick={() => trocar(alvo, { lado: 'esquerda' })}><AlignLeft className="size-5" /></Botao>
          <Botao t="No centro" ligado={texto.lado === 'centro'} onClick={() => trocar(alvo, { lado: 'centro' })}><AlignCenter className="size-5" /></Botao></>}
        {c && <Botao t="Tirar do crachá" onClick={() => mudar({ ...p, [alvo]: null })}><EyeOff className="size-5" /></Botao>}
        {PECAS.filter(([k]) => !p[k]).map(([k, t]) => <button key={k} type="button" onClick={() => { mudar({ ...p, [k]: POSICOES.proprio[k] }); setAlvo(k); }} className="flex h-11 shrink-0 items-center gap-1 rounded-full px-3 font-semibold outline-ring hover:bg-secondary focus-visible:outline-3"><Plus className="size-4" />{t}</button>)}
      </div>
    </div>
  );
}
