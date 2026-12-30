/* Entrar no painel: de um lado o crachá em branco, que ganha a matrícula enquanto a pessoa digita; do outro, as contas. */
import { useEffect, useState } from 'react';
import SplitText from '@/components/bits/SplitText';
import { CrachaVivo } from '@/components/CrachaVivo';
import { FundoVivo } from '@/components/FundoVivo';
import { api, corVars } from '@/lib/api';
import { PALETA } from '@/lib/cor';
import { FormasDeEntrar } from '@/lib/entrar';

const COR = PALETA[0].cor;
export function Entrar({ q }: { q: URLSearchParams }) {
  const nome = q.get('nome');
  const falhou = new URLSearchParams(location.search).has('login');
  const [matricula, setMatricula] = useState('');
  useEffect(() => { document.title = 'Entrar no painel'; }, []);
  return (
    <main style={corVars(COR)} className="grid min-h-dvh bg-white lg:grid-cols-[1.08fr_1fr]">
      <section className="relative isolate overflow-hidden bg-ev text-ev-tinta max-lg:h-[38dvh] lg:m-3 lg:rounded-[44px]"><FundoVivo cor={COR} />
        <CrachaVivo arte={{ cor: COR, evento: nome || 'Seus eventos', data: '', pessoa: matricula, retrato: null, vazio: 'Entre para ver|os seus eventos', papel: 'Organização', campos: matricula ? [['Conta', 'Matrícula']] : [] }} size={0.64} strapLength={0.34} breeze={0} damping={0.7} className="absolute! inset-0" />
      </section>
      <section className="relative z-10 flex flex-col justify-center rounded-t-[36px] bg-white px-6 py-10 max-lg:-mt-9 sm:px-12"><div className="mx-auto w-full max-w-md">
        <h1 className="mb-8 text-left text-[clamp(2.4rem,4.6vw,3.6rem)] leading-[1.02] tracking-[-0.035em]"><SplitText textAlign="left" text={nome ? `Falta só entrar para criar ${nome}` : 'Entre no seu evento'} /></h1>
        {falhou && <p role="alert" className="mb-5 rounded-2xl bg-[#fdeccd] px-5 py-3.5 font-medium text-[#5a3100]">A entrada não deu certo. Tente de novo ou use outra conta.</p>}
        <FormasDeEntrar ev={api} volta={location.pathname.slice(location.pathname.indexOf('/painel') + 1) + location.search} entrou={() => location.reload()} digitou={setMatricula} />
      </div></section>
    </main>
  );
}
