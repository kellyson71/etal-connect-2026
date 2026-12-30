/* Servidor de exemplo, só na memória: responde as mesmas rotas da API quando config.js não aponta para uma. Serve para
   conhecer o painel. Pessoas e números são inventados. */
import { hoje, somaDias } from './datas.js';

const CONTA = { id: 1, nome: 'Helena Marques', email: 'helena@exemplo.br', foto: null, matricula: null, curso: 'Organização', instituicao: 'IFRN', cidade: 'Pau dos Ferros', daInstituicao: false };
const H = hoje();
const erro = (status, texto) => {
  throw Object.assign(new Error(texto), { status });
};
const slugDe = (t) =>
  t
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
const ev = (o) => ({
  resumo: '', descricao: '', horaInicio: '08:00', horaFim: '18:00', fuso: 'America/Fortaleza', cidade: 'Pau dos Ferros',
  modalidade: 'presencial', linkOnline: '', logo: null, dominio: null, publicacaoPedidaEm: null, padrao: false, papel: 'dono', ...o,
});
const E = [
  ev({ slug: 'semana-de-quimica', nome: 'Semana de Química do Alto Oeste', sigla: 'SEQUI', inicio: somaDias(H, 23), fim: somaDias(H, 25), local: 'IFRN Campus Pau dos Ferros', cor: '#0b6b57', situacao: 'publicado', resumo: 'Três dias de oficinas, palestras e laboratório aberto.' }),
  ev({ slug: 'robotica-na-escola', nome: 'Robótica na Escola', sigla: 'Robótica', inicio: somaDias(H, 71), fim: somaDias(H, 71), local: '', cor: '#d9480f', situacao: 'rascunho' }),
  ev({ slug: 'etal', nome: 'Encontro de Tecnologia do Alto Oeste Potiguar', sigla: 'VIII ETAL', inicio: '2026-12-03', fim: '2026-12-04', local: 'IFRN Campus Pau dos Ferros', cor: '#22386f', situacao: 'encerrado', padrao: true }),
];
const at = (id, title, type, dia, time, end, room, speaker, seats, taken, extra = {}) => ({ id, title, short: title, type, date: dia, time, end, room, speaker, seats, taken, description: '', inscricao: null, ...extra });
const d1 = E[0].inicio, d2 = somaDias(d1, 1), d3 = E[0].fim;
const A = {
  'semana-de-quimica': [
    at('cred', 'Credenciamento', 'Credenciamento', d1, '08:00', '09:00', 'Hall de entrada', '', null, 0),
    at('abertura', 'A química do sal: das salinas à indústria', 'Palestra', d1, '09:00', '10:30', 'Auditório', 'Helena Marques', 180, 96),
    at('sabao', 'Sabão a partir de óleo de cozinha', 'Oficina', d1, '14:00', '17:00', 'Laboratório de Química', 'Rogério Lins', 20, 20, { inscricao: { aberta: true, vagas: 20, perguntas: [] } }),
    at('titulacao', 'Titulação na prática', 'Minicurso', d1, '14:00', '18:00', 'Laboratório 2', 'Bianca Freire', 24, 17, { inscricao: { aberta: true, vagas: 24, perguntas: [] } }),
    at('cosmeticos', 'Cosméticos com plantas da caatinga', 'Oficina', d2, '08:00', '11:00', 'Laboratório de Química', 'Tainá Queiroz', 20, 13, { inscricao: { aberta: true, vagas: 20, perguntas: [] } }),
    at('mesa', 'Mulheres na ciência do semiárido', 'Mesa-redonda', d2, '19:00', '21:00', 'Auditório', 'Helena Marques e convidadas', 180, 71),
    at('feira', 'Mostra de trabalhos', 'Mostra', d3, '08:00', '12:00', '', '', null, 0),
  ],
  'robotica-na-escola': [],
  etal: [at('agentes', 'Entendendo e programando com agentes', 'Oficina', '2026-12-03', '14:00', '18:00', 'Lab 14', 'Kellyson Raphael', 20, 20)],
};
const NOMES = 'Ana Beatriz Fontes,Caio Medeiros,Dávila Souza,Emanuel Rocha,Francisca Lima,Gabriel Pinheiro,Heloísa Dantas,Ícaro Bezerra,Joana Queiroz,Kauã Oliveira,Larissa Paiva,Mateus Aquino,Nívea Carvalho,Otávio Leite,Paula Regina Alves,Rian Nogueira,Sabrina Torres,Tiago Morais,Vitória Freitas,Wesley Andrade'.split(',');
const gente = (n) =>
  Array.from({ length: n }, (_, i) => {
    const nome = i < 20 ? NOMES[i] : `${NOMES[i % 20].split(' ')[0]} ${NOMES[(i * 7 + 3 * Math.floor(i / 20)) % 20].split(' ').at(-1)}`;
    return {
      pessoa: { id: i + 1, nome, email: `${slugDe(nome).replace(/-/g, '.')}@exemplo.edu.br`, matricula: i % 4 ? `2024109404${String(i).padStart(4, '0')}` : null, curso: ['Química', 'Informática', 'Alimentos', null][i % 4], instituicao: i % 4 ? 'IFRN' : 'EE José Fernandes' },
      situacao: i > 128 ? 'espera' : 'confirmada', inscritoEm: `${somaDias(H, -(i % 14))}T${String(8 + (i % 12)).padStart(2, '0')}:20:00`, credenciadoEm: null,
      atividades: ['abertura', ...(i % 6 ? [] : ['sabao']), ...(i % 5 ? [] : ['cosmeticos'])], respostas: { camiseta: ['P', 'M', 'G'][i % 3] },
    };
  });
const P = { 'semana-de-quimica': gente(134), 'robotica-na-escola': [], etal: [] };
const insc = (o) => ({ modo: 'agenda', link: '', abre: null, fecha: null, vagas: null, espera: true, aprovacao: false, perguntas: [], mensagem: '', ...o });
const I = {
  'semana-de-quimica': insc({ abre: `${somaDias(H, -14)}T08:00`, fecha: `${somaDias(H, 20)}T23:59`, vagas: 200, perguntas: [
    { id: 'camiseta', rotulo: 'Tamanho da camiseta', ajuda: '', tipo: 'escolha', obrigatoria: true, opcoes: ['P', 'M', 'G', 'GG'] },
    { id: 'alergia', rotulo: 'Alergia a algum reagente ou alimento?', ajuda: 'A equipe do laboratório lê antes da oficina.', tipo: 'texto', obrigatoria: false, opcoes: [] },
  ] }),
  'robotica-na-escola': insc({}),
  etal: insc({ modo: 'externa', link: 'https://suap.ifrn.edu.br/' }),
};
const AV = { 'semana-de-quimica': [{ id: 1, title: 'Traga seu jaleco', text: 'As oficinas de laboratório pedem jaleco e calçado fechado.', at: `${somaDias(H, -2)}T10:12:00` }], 'robotica-na-escola': [], etal: [] };
const EQ = { 'semana-de-quimica': [{ id: '1998001', nome: 'Você', papel: 'dono', fixo: true }, { id: 'bianca.freire@exemplo.edu.br', nome: 'Bianca Freire', papel: 'organizacao' }, { id: '20241094040012', nome: null, papel: 'monitor' }], 'robotica-na-escola': [{ id: '1998001', nome: 'Você', papel: 'dono', fixo: true }], etal: [{ id: '1998001', nome: 'Você', papel: 'dono', fixo: true }] };
const DOM = {};
const MINHA = {};
const CFG = {};
const cfgDe = (s) => (CFG[s] ||= { metodos: { instituicao: true, email: true, google: true, microsoft: false, sigaa: false, cafe: false }, modulos: { mapa: false, campeonatos: false, publicacoes: true, avaliacoes: true, suap: false }, app: {} });

const faltas = (e) => (e.modalidade !== 'presencial' && !e.linkOnline ? [{ campo: 'linkOnline', texto: 'Informe o link para participar pela internet.' }] : []);
const fase = (e) => (e.situacao === 'rascunho' ? 'rascunho' : e.situacao === 'encerrado' || e.fim < H ? 'depois' : e.inicio <= H ? 'aovivo' : 'antes');
const sai = (e) => ({ ...e, fase: fase(e), link: e.link || 'subdominio', url: e.dominio ? `https://${e.dominio}` : e.link === 'caminho' || e.padrao ? `https://connect.exemplo.br/${e.slug}/` : `https://${e.slug}.connect.exemplo.br/`, urlCaminho: `/e/${e.slug}/`, faltas: faltas(e), numeros: { inscritos: P[e.slug].filter((p) => p.situacao !== 'cancelada').length, credenciados: P[e.slug].filter((p) => p.credenciadoEm).length, atividades: A[e.slug].length } });
const achar = (s) => E.find((e) => e.slug === s) || erro(404, 'Evento não encontrado.');

function rotaEvento(slug, c, m, b, q) {
  const e = achar(slug);
  const as = A[slug];
  const id = c.split('/').at(-1);
  if (c === '/programacao') return { sessions: as };
  if (c === '/eu') return { person: { name: 'Helena Marques' } };
  if (c === '/pagina') return { evento: sai(e), atividades: as, inscricao: { ...I[slug], ocupadas: P[slug].length, situacao: ['agenda', 'app'].includes(I[slug].modo) ? 'aberta' : I[slug].modo }, minhaInscricao: MINHA[slug] || null };
  if (c === '/eu/inscricao') {
    if (m === 'DELETE') MINHA[slug] = null;
    else MINHA[slug] = { situacao: I[slug].aprovacao ? 'espera' : 'confirmada', respostas: b.respostas, atividades: b.atividades, inscritoEm: new Date().toISOString(), conflitos: [] };
    return MINHA[slug] || {};
  }
  if (c === '/org/configuracoes/imagem') return { url: b.dados };
  if (c === '/org/atividades' || c.startsWith('/org/atividades/')) {
    const [, , , aid, sub] = c.split('/');
    const a = aid ? as.find((x) => x.id === aid) || erro(404, 'Atividade não encontrada.')
      : at(slugDe(b.titulo) + '-' + Math.random().toString(36).slice(2, 6), b.titulo, b.tipo, b.data, b.inicio, b.fim, b.sala, b.palestrante, b.vagas, 0);
    if (!aid) as.push(a);
    if (sub === 'inscricao') a.inscricao = { ...a.inscricao, ...b };
    else if (sub === 'arquivos') {
      const file = Math.random().toString(36).slice(2);
      const kind = b.type.startsWith('image/') ? 'imagem' : b.type.includes('zip') ? 'zip' : b.type === 'text/plain' ? 'texto' : b.type === 'application/pdf' ? 'pdf' : 'slides';
      (a.materials ||= []).push({ file, kind, mime: b.type, name: q.get('nome'), url: URL.createObjectURL(b) });
    } else if (m === 'DELETE') as.splice(as.indexOf(a), 1);
    else {
      const campos = { titulo: 'title', tipo: 'type', data: 'date', inicio: 'time', fim: 'end', sala: 'room', palestrante: 'speaker', vagas: 'seats', descricao: 'description', papel: 'role', capa: 'cover', fotoPalestrante: 'speakerPhoto', aprender: 'learn', requisitos: 'requirements' };
      for (const [k, v] of Object.entries(campos)) if (k in b) a[v] = b[k];
      if (b.convidados) a.guests = b.convidados.map(({ nome, papel, foto }) => ({ name: nome, role: papel, speakerPhoto: foto }));
      if (b.materiais) a.materials = b.materiais.map(({ nome, tipo, url, arquivo, mime, detalhe }) => ({ name: nome, kind: tipo, url, file: arquivo, mime, meta: detalhe }));
    }
    return a;
  }
  if (c === '/org/inscricao') return m === 'PUT' ? (I[slug] = b) : I[slug];
  if (c === '/org/inscritos/por-dia') {
    const n = {};
    for (const p of P[slug]) if (p.inscritoEm && p.situacao !== 'cancelada') n[p.inscritoEm.slice(0, 10)] = (n[p.inscritoEm.slice(0, 10)] || 0) + 1;
    return Object.entries(n).map(([dia, k]) => ({ dia, n: k }));
  }
  if (c === '/org/inscritos') {
    const t = (q.get('q') || '').toLowerCase();
    const s = q.get('situacao');
    const l = P[slug].filter((p) => (!t || `${p.pessoa.nome} ${p.pessoa.email} ${p.pessoa.matricula}`.toLowerCase().includes(t)) && (!s || (s === 'credenciada' ? p.credenciadoEm : p.situacao === s)) && (!q.get('atividade') || p.atividades.includes(q.get('atividade'))));
    const pg = +(q.get('pagina') || 1);
    return { total: l.length, porPagina: 50, itens: l.slice((pg - 1) * 50, pg * 50) };
  }
  if (c.startsWith('/org/inscritos/')) {
    const p = P[slug].find((x) => x.pessoa.id === +id);
    p.situacao = b.situacao;
    return p;
  }
  if (c.startsWith('/org/credenciar/')) {
    P[slug].find((x) => x.pessoa.id === +id).credenciadoEm = m === 'DELETE' ? null : new Date().toISOString();
    return {};
  }
  if (c === '/avisos') return AV[slug];
  if (c === '/org/avisos') {
    AV[slug].unshift({ id: Date.now(), title: b.titulo, text: b.texto, at: new Date().toISOString() });
    return AV[slug][0];
  }
  if (c === '/org/equipe') {
    if (m === 'POST') EQ[slug].push({ id: b.identificador, nome: null, papel: b.papel });
    return { membros: EQ[slug] };
  }
  if (c.startsWith('/org/equipe/')) {
    EQ[slug] = EQ[slug].filter((x) => x.id !== decodeURIComponent(id));
    return { membros: EQ[slug] };
  }
  if (c === '/org/convites/dia') {
    let x = CV[slug]?.find((k) => k.doDia);
    if (!x) (CV[slug] ||= []).push((x = { id: 'dia', papel: 'monitor', doDia: true, expiraEm: new Date(Date.now() + 6048e5).toISOString() }));
    return { ...x, url: `https://connect.exemplo.br/painel/convite/dia-${slug}` };
  }
  if (c === '/org/convites') {
    CV[slug] ??= [];
    if (m !== 'POST') return CV[slug].map(({ url, ...x }) => x);
    const t = Math.random().toString(36).slice(2, 14);
    CV[slug].push({ id: Date.now(), papel: b.papel, url: `${location.origin}/painel/convite/${t}`, expiraEm: new Date(Date.now() + 6048e5).toISOString() });
    return CV[slug].at(-1);
  }
  if (c.startsWith('/org/convites/')) { CV[slug] = CV[slug].filter((x) => String(x.id) !== id); return {}; }
  if (c === '/marca') return { ajustes: { cracha: cfgDe(slug).cracha } };
  if (c === '/org/perfil') return { preencheram: 0 };
  const regras = (cfgDe(slug).presenca ||= { qr: 'muda', passo: 15, carencia: 5 });
  if (c === '/sala') return { evento: { nome: e.nome, sigla: e.sigla, cor: e.cor, logo: e.logo, slug }, regras: { ...regras }, monitorLe: true, podeMudar: true, equipe: true, atividades: as };
  if (c === '/sala/telao') {
    const j = Math.floor(Date.now() / 1000 / regras.passo);
    return { modo: regras.qr, passo: regras.passo, agora: Date.now(), qrs: Array.from({ length: 40 }, (_, i) => ({ janela: j + i, url: `https://connect.exemplo.br/e/${slug}/q/exemplo-${q.get('atividade') || 'chegada'}-${j + i}` })) };
  }
  if (c === '/org/configuracoes/presenca') return Object.assign(regras, b);
  if (c === '/org/configuracoes') {
    const perfil = { pedir: true, titulo: 'Monte seu perfil', texto: '', perguntas: [
      { id: 'areas', tipo: 'varias', rotulo: 'O que te interessa?', ajuda: 'Toque em quantos quiser', obrigatoria: false, opcoes: ['Palestras', 'Oficinas', 'Pesquisa', 'Tecnologia', 'Cultura', 'Esportes'] },
      { id: 'contato', tipo: 'contato', rotulo: 'Como falar com você', ajuda: '', obrigatoria: false, opcoes: [] },
    ] };
    const g = cfgDe(slug);
    if (m === 'PUT') {
      Object.assign(g.metodos, b.login?.metodos);
      Object.assign(g.modulos, b.modulos);
      Object.assign(g.app, b.app);
      if ('cracha' in b) g.cracha = b.cracha;
      if (b.perfil) g.perfil = b.perfil;
      if (b.app?.icone) e.logo = b.app.icone;
    }
    const ajustes = { app: g.app, login: { metodos: g.metodos }, modulos: g.modulos, perfil: g.perfil || perfil, cracha: g.cracha };
    return { arquivo: { perfil }, ajustes, emUso: ajustes };
  }
  if (c === '/org/credenciais') return ['suap', 'sigaa', 'cafe', 'google', 'microsoft'].map((provedor) => ({ provedor, configurada: false, clientId: null, atualizadaEm: null, retorno: `https://connect.exemplo.br/api/auth/externo/${provedor}/volta` }));
  if (c.startsWith('/org/credenciais/')) return {};
  if (c === '/org/configuracoes/logo' || c === '/org/configuracoes/imagem') return { url: b.dados };
  if (c === '/org/integracoes')
    return [
      { id: 'suap', nome: 'SUAP', situacao: 'pronta', detalhe: 'Quem é do IFRN entra com a própria conta.', quemResolve: 'servidor' },
      { id: 'email', nome: 'Link por e-mail', situacao: 'pronta', detalhe: 'Para quem vem de fora, sem senha.', quemResolve: 'servidor' },
      { id: 'google', nome: 'Google', situacao: 'pronta', detalhe: 'Qualquer conta Google confirmada.', quemResolve: 'servidor' },
      { id: 'microsoft', nome: 'Microsoft', situacao: 'falta_configurar', detalhe: 'Falta cadastrar a chave do aplicativo no servidor.', quemResolve: 'servidor' },
      { id: 'sigaa', nome: 'SIGAA', situacao: 'falta_configurar', detalhe: 'A universidade precisa liberar o acesso à API dela.', quemResolve: 'instituicao' },
      { id: 'cafe', nome: 'CAFe', situacao: 'falta_configurar', detalhe: 'Depende do cadastro da instituição na federação da RNP.', quemResolve: 'instituicao' },
    ];
  if (c.startsWith('/org/integracoes/')) return { ok: true, detalhe: 'Respondeu normalmente.' };
  if (c.startsWith('/org/dominio')) {
    if (m === 'PUT') {
      if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(b.dominio)) erro(422, 'Escreva só o domínio, como semana.ifrn.edu.br.');
      DOM[slug] = { dominio: b.dominio, situacao: 'pendente', registros: [
        { tipo: 'CNAME', nome: b.dominio.split('.')[0], esperado: 'eventos.connect.exemplo.br', encontrado: null, situacao: 'falta' },
        { tipo: 'TXT', nome: `_evento.${b.dominio.split('.')[0]}`, esperado: 'evento=7f3a91c2', encontrado: null, situacao: 'falta' },
      ] };
    } else if (m === 'DELETE') {
      delete DOM[slug];
      e.dominio = null;
    } else if (m === 'POST') {
      const d = DOM[slug];
      const r = d.registros.find((x) => x.situacao !== 'ok');
      if (r) Object.assign(r, { situacao: 'ok', encontrado: [r.esperado] });
      if (d.registros.every((x) => x.situacao === 'ok')) {
        d.situacao = 'conferido';
        e.dominio = d.dominio;
      }
    }
    return DOM[slug] || { dominio: null };
  }
  return erro(404, 'Esta parte não existe no exemplo.');
}

const CV = {};

export async function responder(url, m, b) {
  await new Promise((r) => setTimeout(r, 60));
  const u = new URL(url, 'http://x');
  const c = u.pathname;
  const doEv = c.match(/^\/e\/([^/]+)\/api(\/.*)$/);
  if (doEv) return structuredClone(rotaEvento(doEv[1], doEv[2], m, b, u.searchParams));
  if (c === '/api/plataforma') return { nome: 'Connect', dominioBase: 'connect.exemplo.br', podeCriar: true, podePublicar: true, administra: false, pessoa: CONTA };
  if (c === '/api/plataforma/conta') return Object.assign(CONTA, b);
  if (c === '/api/plataforma/conta/chaves') return ['suap', 'sigaa', 'cafe', 'google', 'microsoft'].map((provedor) => ({ provedor, configurada: false, clientId: null, atualizadaEm: null, retorno: `https://connect.exemplo.br/api/auth/externo/${provedor}/volta` }));
  if (c.startsWith('/api/plataforma/conta/chaves/')) return {};
  if (c === '/api/plataforma/entradas') return { google: true, microsoft: true, instituicoes: [['IFRN', 'Rio Grande do Norte', 'RN'], ['IFAL', 'Alagoas', 'AL'], ['IFB', 'Brasília', 'DF'], ['IFMA', 'Maranhão', 'MA'], ['IFMG', 'Minas Gerais', 'MG'], ['IFPE', 'Pernambuco', 'PE'], ['IFPI', 'Piauí', 'PI'], ['IFS', 'Sergipe', 'SE'], ['IFTO', 'Tocantins', 'TO']].map(([sigla, n, uf]) => ({ sigla, nome: `Instituto Federal de ${n}`, uf, sistema: 'suap', pronta: true, padrao: sigla === 'IFRN' })).concat({ sigla: 'UFRN', nome: 'Universidade Federal do Rio Grande do Norte', uf: 'RN', sistema: 'sigaa', pronta: false, padrao: false }, { sigla: 'UERN', nome: 'Universidade do Estado do Rio Grande do Norte', uf: 'RN', sistema: 'cafe', pronta: false, padrao: false }, { sigla: 'UFERSA', nome: 'Universidade Federal Rural do Semi-Árido', uf: 'RN', sistema: 'cafe', pronta: false, padrao: false }) };
  if (c.startsWith('/api/convites/')) return c.endsWith('/aceitar') ? {} : { evento: { nome: E[0].nome, cor: E[0].cor, slug: E[0].slug, logo: null }, papel: 'organizacao', quem: 'Helena Marques' };
  if (c === '/api/eventos/endereco') {
    const s = slugDe(u.searchParams.get('slug'));
    const livre = s.length > 2 && !E.some((e) => e.slug === s);
    return { slug: s, livre, motivo: livre ? '' : s.length < 3 ? 'Use pelo menos 3 letras.' : 'Este endereço já é de outro evento.', sugestao: livre ? s : `${s}-${H.slice(0, 4)}` };
  }
  if (c === '/api/eventos') {
    if (m === 'GET') return E.map(sai);
    const slug = b.slug || slugDe(b.nome);
    if (E.some((e) => e.slug === slug)) erro(409, 'Este endereço já é de outro evento.');
    E.push(ev({ ...b, slug, sigla: b.sigla || b.nome, situacao: 'rascunho' }));
    A[slug] = []; P[slug] = []; AV[slug] = []; I[slug] = insc({}); EQ[slug] = [{ id: '1998001', nome: 'Você', papel: 'dono', fixo: true }];
    return sai(achar(slug));
  }
  const [, , , slug, acao] = c.split('/');
  const e = achar(slug);
  if (acao === 'publicar') {
    if (faltas(e).length) erro(422, 'Ainda falta preencher o que está na lista.');
    e.situacao = 'publicado';
  } else if (acao === 'encerrar') e.situacao = 'encerrado';
  else if (acao === 'reabrir') e.situacao = 'publicado';
  else if (acao === 'despublicar') e.situacao = 'rascunho';
  else if (acao === 'duplicar') {
    const s = slugDe(b.nome);
    E.push(ev({ ...e, ...b, slug: s, fim: somaDias(b.inicio, 0), situacao: 'rascunho', dominio: null, padrao: false }));
    A[s] = structuredClone(A[slug]); P[s] = []; AV[s] = []; I[s] = insc({ perguntas: I[slug].perguntas }); EQ[s] = [EQ[slug][0]];
    return sai(achar(s));
  } else if (m === 'PATCH') Object.assign(e, b);
  else if (m === 'DELETE') {
    E.splice(E.indexOf(e), 1);
    return {};
  }
  return sai(e);
}
