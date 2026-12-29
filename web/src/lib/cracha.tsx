/* O crachá do evento, em HTML: mesma forma na criação, na aparência e na inscrição. */
export function Cracha({ nome, linha, pessoa = 'Nome de quem vem' }: { nome: string; linha: string; pessoa?: string }) {
  return (
    <div className="w-full max-w-72 overflow-hidden rounded-2xl bg-white pb-5 text-center shadow-[0_24px_50px_-18px_#141b2b66]">
      <p className="relative bg-ev px-5 pt-10 pb-14 font-titulo text-xl leading-tight font-semibold text-ev-tinta [overflow-wrap:anywhere] before:absolute before:top-3.5 before:left-1/2 before:h-2 before:w-14 before:-translate-x-1/2 before:rounded-full before:bg-white">{nome}</p>
      <svg viewBox="0 0 92 92" aria-hidden className="relative mx-auto -mt-11 mb-3 size-[92px] rounded-full border-4 border-white bg-[#dfe4ec] fill-[#97a2b5]"><circle cx="46" cy="35" r="15" /><circle cx="46" cy="88" r="31" /></svg>
      <p className="font-titulo text-lg font-semibold">{pessoa}</p><p className="text-muted-foreground">Participante</p>
      <p className="mx-4 mt-4 border-t-2 border-dotted pt-3 text-[15px]">{linha}</p>
    </div>
  );
}
