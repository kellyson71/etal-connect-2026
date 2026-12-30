import { useEffect, useRef } from 'react';
import { Check, ChevronLeft, Contact, IdCard, Link2, Lock, Mail, Phone } from 'lucide-react';
import { Iphone } from '@/components/ui/iphone';
import { corVars, fotoDaConta, type Etiqueta, type Pergunta } from '@/lib/api';
import { corDeTela } from '@/lib/cor';
import { urlDaLogo } from '@/lib/marca';
import { useEvento } from './App';
import type { PerfilDoApp } from './Ajustes';
import nadic from '../../../prototipo/assets/nadic-logo.svg';
import './PreviaPerfil.css';

export function Selo({ e }: { e: Etiqueta }) {
  const { evento } = useEvento();
  return <span className="ct-etiqueta inline-flex max-w-full items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold text-white [overflow-wrap:anywhere]" style={{ background: corDeTela(e.cor) }}>
    {e.logo && <img src={urlDaLogo(e.logo, evento.slug)} alt="" className="size-5 rounded-full bg-white object-contain" />}{e.texto || e.opcao}
  </span>;
}

const dicas: Record<string, string> = {
  areas: 'Seus interesses são o que mais ajuda a te achar',
  open: 'Conte o que você procura no evento',
  contato: 'Deixe um jeito de falarem com você',
  bio: 'Uma frase sobre você e pronto',
};
function Resposta({ q, valores }: { q: Pergunta; valores: string[] }) {
  if (q.tipo === 'contato') return ([[Phone, 'WhatsApp ou telefone'], [Mail, 'E-mail'], [Link2, 'GitHub, LinkedIn ou portfólio']] as const).map(([Icone, t]) =>
    <span key={t} className="ct-field"><Icone aria-hidden className="i" /><input placeholder={t} disabled /></span>);
  if (q.id === 'nadic') return <div className="ct-seg ct-seg-big">{q.opcoes.map((o, i) =>
    <label key={o}><input type="radio" value={i ? o : 'bolsista'} checked={valores.includes(o)} readOnly /><span>{!i && <img src={nadic} alt="" />}{o}</span></label>)}</div>;
  const opcoes = q.tipo === 'sim_nao' ? ['Sim', 'Não'] : ['escolha','varias'].includes(q.tipo) ? q.opcoes : [];
  if (opcoes.length) return <div className="ct-chips">{opcoes.map((o) =>
    <label key={o} className="ct-chip"><input type={q.tipo === 'varias' ? 'checkbox' : 'radio'} checked={valores.includes(o)} readOnly /><span>{o}</span></label>)}</div>;
  return q.id === 'bio' || q.tipo === 'longo'
    ? <span className="ct-field area"><textarea rows={2} disabled />{q.id === 'bio' && <em className="ct-count">0/140</em>}</span>
    : <span className="ct-field"><input disabled /></span>;
}

export type Selecao = { id: string; opcao: string };
export function PreviaPerfil({ p, escolha, suap, arte }: { p: PerfilDoApp; escolha: Selecao | null; suap: boolean; arte: boolean }) {
  const { evento, eu } = useEvento();
  const rolo = useRef<HTMLDivElement>(null);
  // O cartão de quem está no painel, como ela mesma vai se ver no app.
  const nome = eu?.nome || 'Seu nome', foto = fotoDaConta(eu);
  const iniciais = nome.split(' ').filter(Boolean).filter((_, i, l) => !i || i === l.length - 1).map((x) => x[0]).join('').toUpperCase();
  const etiquetas: Etiqueta[] = [];
  const interesses: string[] = [];
  const passos = p.perguntas.map((q) => {
    const opcoes = ['escolha','varias'].includes(q.tipo) ? q.opcoes : [];
    const atual = escolha?.id === q.id && opcoes.includes(escolha.opcao) ? escolha.opcao : '';
    const marcadas = (q.etiquetas || []).map((e) => e.opcao);
    const interessesDoPerfil = ['areas', 'langs'].includes(q.id);
    const amostra = interessesDoPerfil ? opcoes.slice(0, q.id === 'areas' ? 3 : 2) : [];
    const valores = q.tipo === 'escolha' ? [atual || marcadas[0] || (q.id === 'nadic' ? opcoes[0] : '')].filter(Boolean)
      : [...new Set([...amostra, ...marcadas])];
    etiquetas.push(...(q.etiquetas || []).filter((e) => valores.includes(e.opcao)));
    if (interessesDoPerfil) interesses.push(...valores.filter((v) => !marcadas.includes(v)));
    return { q, valores };
  });
  const bolsista = passos.some(({ q, valores }) => q.id === 'nadic' && !q.etiquetas?.length && valores[0] === q.opcoes[0]);
  const pendente = passos.find(({ valores }) => !valores.length)?.q;
  const progresso = passos.length ? Math.round(100 * passos.filter(({ valores }) => valores.length).length / passos.length) : 100;
  const selos = JSON.stringify(etiquetas);
  useEffect(() => { rolo.current?.scrollTo(0, 0); }, [selos]);
  return <Iphone className="drop-shadow-xl">
    <div ref={rolo} className="previa-perfil focus-visible:outline-4 focus-visible:-outline-offset-4" style={corVars(evento.cor)} tabIndex={0} role="region" aria-label="Prévia do perfil no celular">
      <ChevronLeft aria-hidden className="mb-2 size-6" />
      <div className="ct-form ct-guiado">
        <div className="ct-hello"><small>Leva 1 minuto</small><h2>{p.titulo || 'Monte seu perfil'}</h2>{p.texto && <p>{p.texto}</p>}</div>
        <div className="ct-preview"><div className="ct-card"><i className="ct-glow" />
          <div className="ct-top">
            <span className={foto ? 'av has-photo' : 'av'}>{foto ? <img src={foto} alt="" /> : iniciais}</span>
            <div><b>{nome}{bolsista && <img className="nadic-selo" src={nadic} alt="Bolsista do NADIC" />}</b>
              {!!etiquetas.length && <span className="ct-etiquetas">{etiquetas.map((e,i) => <Selo key={i} e={e} />)}</span>}
              {(eu?.curso || eu?.instituicao) && <small>{eu.curso || eu.instituicao}</small>}</div>
            {bolsista && <span className="ct-nadic"><img src={nadic} alt="NADIC" />Bolsista</span>}
          </div>
          <p className="ct-real"><Lock aria-hidden className="i" />{suap ? 'Nome confirmado pelo SUAP' : 'Cadastro de visitante confirmado'}</p>
          {interesses.length ? <div className="ct-tags">{interesses.slice(0,8).map((o,i) => <span key={i}>{o}</span>)}</div> : <div className="ct-tags empty"><span>Seus interesses aparecem aqui</span></div>}
          {(!!interesses.length || !!etiquetas.length || bolsista) && <p className="ct-none"><Contact aria-hidden className="i" />Nenhum contato adicionado</p>}
        </div></div>
        <div className="ct-prog"><div className="ct-prog-bar" role="progressbar" aria-label="Perfil completo" aria-valuenow={progresso}><i style={{ width: progresso + '%' }} /></div>
          <p><b>{pendente ? progresso + '% completo' : 'Perfil completo!'}</b><small>{pendente ? dicas[pendente.id] || pendente.rotulo : 'Seu crachá está com a sua cara.'}</small></p>
        </div>
        {passos.map(({ q, valores }, i) => <section key={q.id} className={`ct-sec ct-passo ${valores.length ? 'feito' : ''}`}>
          <h3><span className="ct-n">{i+1}</span><span className="ct-tt"><b>{q.rotulo || 'Sua pergunta'}</b>{q.ajuda && <small>{q.ajuda}</small>}</span><i className="ct-ok"><Check aria-hidden className="i" /></i></h3>
          <span className="sr-only">{q.opcoes.map((o) => valores.includes(o) ? o + ' selecionado' : o).join(', ')}</span>
          <div inert className="contents"><Resposta q={q} valores={valores} /></div>
        </section>)}
        {!arte && <section className="ct-sec ct-extra">
          <h3><span className="ct-n"><IdCard aria-hidden className="i" /></span><span className="ct-tt"><b>Fundo do crachá</b><small>Aparece quando você mostra o crachá</small></span></h3>
          <div className="ct-temas" inert>{[['etal',evento.sigla],['noite','Noite'],['favo','Favo'],['codigo','Código'],['por-do-sol','Pôr do sol'],['mata','Caatinga']].map(([id,t]) =>
            <label className="ct-tema" key={id}><input type="radio" readOnly checked={id === 'etal'} /><span className={`bxt-${id}`}><i />{t}</span></label>)}</div>
        </section>}
        <div className="ct-switch" inert><span><b>Perfil visível</b><small>Para quem buscar seu nome ou ler seu QR</small></span><input type="checkbox" disabled checked /><i /></div>
      </div>
      <div className="ct-barra"><b><Check aria-hidden size={20} />Salvar perfil</b><small>Agora não</small></div>
    </div>
  </Iphone>;
}
