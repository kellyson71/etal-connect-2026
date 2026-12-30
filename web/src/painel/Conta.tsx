/* Seu perfil: quem você é no crachá e as chaves que os seus eventos podem usar. */
import { Camera, Check, KeyRound, LogOut, Trash2 } from 'lucide-react';
import { useState, type ComponentType, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { iniciaisDe } from '@/lib/arteCracha';
import { api, fotoDaConta, mensagem, useDados, type Conta as Dados, type Plataforma } from '@/lib/api';
import { Salvar } from './Ajustes';
import { Credenciais, Logo, type Credencial } from './Entrada';
import { Abrindo, Campo, Falhou, entrada } from './pecas';

const NOMES: Record<string, string> = { suap: 'SUAP', sigaa: 'SIGAA', cafe: 'CAFe', google: 'Google', microsoft: 'Microsoft' };
/* Foto quadrada, pelo meio, leve para enviar. */
async function quadrada(f: File) {
  const i = new Image(); i.src = URL.createObjectURL(f);
  try {
    await i.decode();
    const c = document.createElement('canvas'), l = Math.min(i.naturalWidth, i.naturalHeight); c.width = c.height = 800;
    const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, 800, 800); x.imageSmoothingQuality = 'high';
    x.drawImage(i, (i.naturalWidth - l) / 2, (i.naturalHeight - l) * 0.35, l, l, 0, 0, 800, 800);
    return c.toDataURL('image/jpeg', 0.9);
  } catch { throw new Error('Não deu para abrir esta foto. Tente outra.'); } finally { URL.revokeObjectURL(i.src); }
}

function Chaves() {
  const { dados, erro, recarregar } = useDados(() => api.get<Credencial[]>('/plataforma/conta/chaves'), []);
  const [aberta, setAberta] = useState<string | null>(null);
  const c = dados?.find((x) => x.provedor === aberta);
  if (erro) return <Falhou erro={erro} denovo={recarregar} />;
  if (!dados) return <Abrindo />;
  return <>
    <ul className="grid gap-2.5">{dados.map((x) => <li key={x.provedor}><button type="button" onClick={() => setAberta(x.provedor)} className="flex w-full items-center gap-3 rounded-2xl bg-secondary/50 p-3 pr-5 text-left outline-ring transition-colors hover:bg-secondary focus-visible:outline-3">
      <Logo id={x.provedor} /><b className="flex-1 font-semibold">{NOMES[x.provedor]}</b>{x.configurada ? <span className="flex items-center gap-1.5 font-semibold text-[#17653f]"><Check aria-hidden className="size-5" strokeWidth={3} />Guardada</span> : <span className="flex items-center gap-1.5 whitespace-nowrap text-muted-foreground"><KeyRound aria-hidden className="size-4.5" />Colocar</span>}</button></li>)}</ul>
    <Dialog open={!!c} onOpenChange={(v) => !v && setAberta(null)}><DialogContent className="max-h-[94dvh] overflow-y-auto rounded-[2rem] sm:max-w-lg"><DialogHeader><DialogTitle className="flex items-center gap-3 text-2xl">{c && <Logo id={c.provedor} />}Chave do {c && NOMES[c.provedor]}</DialogTitle><DialogDescription className="sr-only">Guardada no seu perfil para usar nos seus eventos</DialogDescription></DialogHeader>
      {c && <Credenciais key={c.provedor} c={c} nome={NOMES[c.provedor]} ev={api} raiz="/plataforma/conta/chaves" fechar={() => setAberta(null)} mudou={recarregar} />}</DialogContent></Dialog>
  </>;
}

export function Conta({ p, recarregar, Casca }: { p: Plataforma; recarregar: () => Promise<void>; Casca: ComponentType<{ p: Plataforma; voltar?: boolean; children: ReactNode }> }) {
  const eu = p.pessoa!;
  const ler = (d: Dados) => ({ nome: d.nome, curso: d.curso || '', instituicao: d.instituicao || '', cidade: d.cidade || '' });
  const [salvo, setSalvo] = useState(() => ler(eu));
  const [f, setF] = useState(salvo);
  const [foto, setFoto] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const vista = foto ?? fotoDaConta(eu);
  const campo = (k: keyof typeof f, t: string, max: number, fixo = false) => <Campo rotulo={t}><Input value={f[k]} maxLength={max} readOnly={fixo} onChange={(x) => setF({ ...f, [k]: x.target.value })} className={`${entrada} read-only:bg-secondary/60`} /></Campo>;
  return (
    <Casca p={p} voltar><main id="conteudo" className="mx-auto grid max-w-[1100px] items-start gap-6 pt-8 pb-28 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <h1 className="sr-only">Seu perfil</h1>
      <section className="placa p-6 sm:p-8">
        <Salvar sujo={foto !== null || JSON.stringify(f) !== JSON.stringify(salvo)} salvar={async () => {
          if (!f.nome.trim()) throw new Error('Escreva seu nome.');
          const n = await api.put<Dados>('/plataforma/conta', { ...f, ...(foto !== null ? { foto } : {}) });
          await recarregar(); setSalvo(ler(n)); setF(ler(n)); setFoto(null);
        }}>
          <div className="flex items-center gap-6 max-sm:flex-col">
            <label className="group relative size-36 shrink-0 cursor-pointer overflow-hidden rounded-full bg-foreground text-background shadow-lg outline-offset-4 outline-ring focus-within:outline-3">
              {vista ? <img src={vista} alt="Sua foto" className="size-full object-cover" /> : <span className="grid size-full place-items-center font-titulo text-5xl font-semibold">{iniciaisDe(f.nome)}</span>}
              <span className="absolute inset-x-0 bottom-0 grid h-11 place-items-center bg-black/55 text-white"><Camera aria-hidden className="size-5" /></span>
              <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Trocar foto" className="absolute inset-0 cursor-pointer opacity-0" onChange={async (x) => { const a = x.target.files?.[0]; x.target.value = ''; if (!a) return; setErro(''); try { setFoto(await quadrada(a)); } catch (y) { setErro(mensagem(y)); } }} /></label>
            <div className="min-w-0 flex-1 max-sm:text-center"><p className="font-titulo text-3xl leading-tight font-semibold tracking-tight [overflow-wrap:anywhere]">{f.nome || 'Seu nome'}</p><p className="mt-1 text-lg text-muted-foreground">{[f.curso, f.instituicao].filter(Boolean).join(', ')}</p>
              {vista && <Button type="button" variant="ghost" className="mt-2 -ml-3 rounded-full text-muted-foreground max-sm:ml-0" onClick={() => setFoto('')}><Trash2 />Tirar foto</Button>}</div>
          </div>
          <p role="alert" className="font-medium text-destructive empty:hidden">{erro}</p>
          {campo('nome', 'Nome', 80)}
          <div className="grid gap-4 sm:grid-cols-2">{campo('curso', 'Curso ou função', 200, eu.daInstituicao)}{campo('instituicao', 'Instituição', 200, eu.daInstituicao)}{campo('cidade', 'Cidade', 120, eu.daInstituicao)}
            {(eu.matricula || eu.email) && <Campo rotulo={eu.matricula ? 'Matrícula' : 'E-mail'}><Input readOnly value={eu.matricula || eu.email || ''} className={`${entrada} read-only:bg-secondary/60`} /></Campo>}</div>
        </Salvar>
      </section>
      <section className="placa p-6 sm:p-8"><h2 className="mb-1 text-2xl">Suas chaves</h2><p className="mb-5 text-muted-foreground">Guarde uma vez e use nos seus eventos.</p><Chaves />
        <Button type="button" variant="ghost" className="mt-6 -ml-3 h-11 rounded-full text-base text-muted-foreground" onClick={async () => { try { await api.post('/auth/sair'); location.href = './'; } catch (x) { toast.error(mensagem(x)); } }}><LogOut />Sair da conta</Button></section>
    </main></Casca>
  );
}
