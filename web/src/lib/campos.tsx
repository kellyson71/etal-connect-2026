/* Campos que precisam de mais que uma caixa de texto. No celular, as listas abrem no seletor do próprio aparelho. */
import { ChevronDown } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { defaultCountries, parseCountry, usePhoneInput } from 'react-international-phone';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

type Peca = { id: string; valor: string; mudar: (v: string) => void };
const caixa = 'h-12 bg-white text-base md:text-base';
const nomeDe = new Intl.DisplayNames('pt-BR', { type: 'region' });
const PAISES = defaultCountries.map((c) => { const p = parseCountry(c); return { iso: p.iso2, codigo: p.dialCode, nome: nomeDe.of(p.iso2.toUpperCase()) || p.name }; })
  .sort((a, b) => Number(b.iso === 'br') - Number(a.iso === 'br') || a.nome.localeCompare(b.nome, 'pt-BR'));
const bandeira = (iso: string) => String.fromCodePoint(...[...iso.toUpperCase()].map((c) => 127397 + c.charCodeAt(0)));

function Seletor({ className, children, ...p }: React.ComponentProps<'select'>) {
  return <span className={cn('relative block min-w-0', className)}><select {...p} className="h-12 w-full appearance-none truncate rounded-md border border-input bg-white pr-9 pl-3 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50">{children}</select><ChevronDown aria-hidden className="pointer-events-none absolute top-4 right-3 size-4 text-muted-foreground" /></span>;
}
export const Lista = ({ id, valor, mudar, opcoes }: Peca & { opcoes: string[] }) => <Seletor id={id} value={valor} onChange={(x) => mudar(x.target.value)}><option value="">Escolha</option>{opcoes.map((o) => <option key={o}>{o}</option>)}</Seletor>;
export const Nacionalidade = (p: Peca) => <Lista {...p} opcoes={PAISES.map((x) => x.nome)} />;

/** Guarda o número inteiro, com o código do país (+5584999998888), e mostra no formato de cada país. */
export function Telefone({ id, valor, mudar }: Peca) {
  const [inicial] = useState(valor);
  const { inputValue, country, setCountry, handlePhoneValueChange, inputRef } = usePhoneInput({ defaultCountry: 'br', value: inicial, disableDialCodeAndPrefix: true, onChange: (d) => mudar(/\d/.test(d.inputValue) ? d.phone : '') });
  return (
    <span className="flex h-12 items-center rounded-md border border-input bg-white shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
      <span className="relative flex h-full shrink-0 items-center gap-1.5 border-r pr-2 pl-3 text-base"><span aria-hidden>{bandeira(country.iso2)}</span><span aria-hidden className="tabular-nums">+{country.dialCode}</span><ChevronDown aria-hidden className="size-3.5 text-muted-foreground" />
        <select aria-label="País do telefone" value={country.iso2} onChange={(x) => setCountry(x.target.value, { focusOnInput: true })} className="absolute inset-0 cursor-pointer opacity-0">{PAISES.map((p) => <option key={p.iso} value={p.iso}>{p.nome} +{p.codigo}</option>)}</select></span>
      <input id={id} ref={inputRef} type="tel" autoComplete="tel-national" value={inputValue} onChange={handlePhoneValueChange} placeholder={country.iso2 === 'br' ? '(84) 99999-9999' : undefined} className="h-full min-w-0 flex-1 bg-transparent px-3 text-base tabular-nums outline-none placeholder:text-muted-foreground/70" />
    </span>
  );
}
/** +5584999998888 vira (84) 99999-8888. O de outro país fica como está. */
export const telefoneLegivel = (v: string) => v.replace(/^\+55(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3');

const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
/** Estado e cidade. A lista de cidades vem do IBGE; sem ela, é só escrever. */
export function Cidade({ id, valor, mudar }: Peca) {
  const tem = valor.match(/^(.*), ([A-Z]{2})$/);
  const [uf, setUf] = useState(tem?.[2] || '');
  const [cidade, setCidade] = useState(tem?.[1] ?? valor);
  const [lista, setLista] = useState<string[]>([]);
  const dados = useId();
  useEffect(() => {
    setLista([]);
    if (!UFS.includes(uf)) return;
    const corta = new AbortController();
    fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf}/municipios`, { signal: corta.signal, referrerPolicy: 'no-referrer' }).then((r) => r.json()).then((l: { nome: string }[]) => setLista(l.map((x) => x.nome))).catch(() => {});
    return () => corta.abort();
  }, [uf]);
  const juntar = (c: string, u: string) => { setCidade(c); setUf(u); mudar(c.trim() ? (UFS.includes(u) ? `${c.trim()}, ${u}` : c.trim()) : ''); };
  return <span className="grid grid-cols-[5.6rem_minmax(0,1fr)]! gap-2"><Seletor aria-label="Estado" value={uf} onChange={(x) => juntar('', x.target.value)}><option value="">UF</option>{UFS.map((u) => <option key={u}>{u}</option>)}<option value="fora">Fora do Brasil</option></Seletor>
    <Input id={id} list={dados} autoComplete="off" maxLength={100} value={cidade} onChange={(x) => juntar(x.target.value, uf)} className={caixa} /><datalist id={dados}>{lista.map((c) => <option key={c} value={c} />)}</datalist></span>;
}
