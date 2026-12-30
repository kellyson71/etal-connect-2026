/* Retratos desenhados, para exemplos: em SVG na página e em canvas no crachá 3D. Nenhuma pessoa de verdade aparece. */
const FUNDO = ['#cfe6dc', '#fbdccb', '#d5dbfa'], PELE = ['#f2b8a0', '#c98a63', '#8d5a3c'], CABELO = ['#2b1a14', '#1d1512', '#5a2f1b'], ROUPA = ['#0b6b4c', '#b93a0c', '#2b45c4'];
const curto = (i: number) => i % 3 === 1;
const tracos = (i: number): [string, string][] => {
  const n = i % 3;
  return [
    [FUNDO[n], 'M0 0h80v80H0z'],
    [CABELO[n], curto(i) ? 'M24 34c-2-18 34-20 33-1l-2 7H26z' : 'M20 58c-3-46 43-46 40 0z'],
    [ROUPA[n], 'M12 82c1-19 14-22 28-22s27 3 28 22z'],
    [PELE[n], 'M34 50h12v12c-3 5-9 5-12 0zM27 39a13 15.5 0 1 0 26 0a13 15.5 0 1 0-26 0z'],
    [CABELO[n], curto(i) ? 'M27 34c2-9 23-11 26-1-8 1-18-1-26 1z' : 'M26 38c1-15 27-17 28 0-6-1-12-4-15-9-2 5-7 8-13 9z'],
  ];
};
const VAZIO: [string, string][] = [['#dfe4ec', 'M0 0h80v80H0z'], ['#97a2b5', 'M27 32a13 13 0 1 0 26 0a13 13 0 1 0-26 0zM12 82c1-22 14-28 28-28s27 6 28 28z']];

export const Retrato = ({ i, className }: { i: number; className?: string }) => <svg viewBox="0 0 80 80" aria-hidden className={className}>{tracos(i).map(([c, d]) => <path key={d} fill={c} d={d} />)}</svg>;
export function desenharRetrato(ctx: CanvasRenderingContext2D, i: number | null, x: number, y: number, lado: number) {
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, lado, lado, lado * 0.2); ctx.clip();
  ctx.translate(x, y); ctx.scale(lado / 80, lado / 80);
  for (const [c, d] of i === null ? VAZIO : tracos(i)) { ctx.fillStyle = c; ctx.fill(new Path2D(d)); }
  ctx.restore();
}
