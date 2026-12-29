"""Formato das respostas: o mesmo das atividades do protótipo (prototipo/data.js), para o app trocar os dados de exemplo pelos reais."""
from .modelos import Atividade, Avaliacao, Aviso, Pessoa


def atividade(a: Atividade, inscritos: int = 0) -> dict:
    d = {**(a.extra or {}), 'id': a.id, 'type': a.tipo, 'title': a.titulo, 'short': a.curto, 'description': a.descricao,
            'speaker': a.palestrante, 'role': a.papel_palestrante, 'date': a.data.isoformat(), 'day': a.data.day,
            'time': a.inicio, 'end': a.fim, 'floor': a.andar, 'zone': a.zona, 'room': a.sala, 'seats': a.vagas, 'taken': inscritos}
    # Os links da inscrição (HackerRank...) são só de quem se inscreveu: saem da programação (app/rotas/inscricoes.py).
    if isinstance(d.get('inscricao'), dict):
        d['inscricao'] = {k: v for k, v in d['inscricao'].items() if k not in ('links', 'depois')}
    # O app trata "sem sala" como campo ausente (credenciamento, abertura no pátio).
    return {k: v for k, v in d.items() if v is not None or k not in ('floor', 'zone', 'seats')}


def aviso(v: Aviso) -> dict:
    return {'id': v.id, 'title': v.titulo, 'text': v.texto, 'activity': v.atividade_id, 'time': v.em.strftime('%H:%M'), 'at': v.em.isoformat()}


def nome_de(p: Pessoa) -> str:
    """O nome que os outros veem: o escolhido no app, senão o do SUAP (ou do cadastro do visitante)."""
    return p.nome_exibido or p.nome


def foto_de(p: Pessoa) -> str | None:
    return p.foto_exibida or p.foto_url


def pessoa(p: Pessoa) -> dict:
    nome = nome_de(p)
    partes = nome.split()
    return {'id': p.id, 'name': nome, 'officialName': p.nome, 'first': partes[0] if partes else nome, 'initials': ''.join(x[0] for x in partes[:1] + partes[-1:]).upper() if partes else '',
            'source': p.tipo, 'matricula': p.matricula, 'course': p.curso, 'campus': p.campus, 'institution': p.instituicao,
            'city': p.cidade, 'photo': foto_de(p), 'org': p.organiza, 'papel': p.papel, 'bond': p.vinculo or None,
            'credentialedAt': p.credenciado_em.isoformat() if p.credenciado_em else None}


def avaliacao(v: Avaliacao) -> dict:
    return {'n': v.nota, 'quick': v.rapidos or [], 'text': v.comentario or '', 'at': v.em.isoformat() if v.em else None}
