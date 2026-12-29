import { useEffect } from 'react';
import { api } from '@/lib/api';
import { FormasDeEntrar } from '@/lib/entrar';

/* Sem sessão: a mesma conta do app dos participantes. */
export function Entrar({ q }: { q: URLSearchParams }) {
  const nome = q.get('nome');
  useEffect(() => { document.title = 'Entrar no painel'; }, []);
  return (
    <main className="mx-auto max-w-md px-5 pt-[14vh] pb-16">
      <h1 className="text-3xl leading-tight">{nome ? `Entre para criar ${nome}` : 'Entre para cuidar dos seus eventos'}</h1>
      <p className="mt-3 mb-7 text-lg text-muted-foreground">É a mesma conta do app dos participantes.</p>
      <FormasDeEntrar ev={api} volta={`painel.html${location.hash}`} entrou={() => location.reload()} />
    </main>
  );
}
