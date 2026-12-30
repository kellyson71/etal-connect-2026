#!/usr/bin/env python3
"""Servidor local do protótipo: entrega os arquivos e simula o login com o SUAP via suapy.

A senha só passa pela memória deste processo durante o login: não é gravada nem registrada.
O navegador recebe apenas os campos que a interface usa (sem CPF, e-mail ou tokens).
Uso: .venv/bin/python server.py   (porta padrão 8770; mude com PORT=...)
Com ETAL_API=http://127.0.0.1:8011 o app usa a API de verdade (backend/) em vez dos dados de exemplo.
"""
import base64
import http.client
import json
import os
import re
import subprocess
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from suapy import Suap, SuapAuthError, SuapError

ROOT = Path(__file__).resolve().parent
DIST = ROOT.parent / 'web/dist'
PAGINAS_WEB = {'painel.html', 'inscricao.html', 'apresentacao.html'}
PORT = int(os.environ.get('PORT', '8770'))
HOSTS = {f'127.0.0.1:{PORT}', f'localhost:{PORT}'}
# REDE=<ip> libera o acesso pela rede local, só para esse endereço. Sem HTTPS: usar apenas em rede de confiança.
REDE = os.environ.get('REDE', '').strip()
if REDE:
    HOSTS.add(f'{REDE}:{PORT}')
# HTTPS=1 (com REDE): serve em HTTPS com o certificado de prototipo/.certs/ (rodar.sh gera com mkcert). O celular só
# libera a câmera do leitor de QR em HTTPS; o certificado é local, então o navegador avisa uma vez e é preciso aceitar.
HTTPS = os.environ.get('HTTPS', '') == '1'
ESQUEMA = 'https' if HTTPS else 'http'
API = os.environ.get('ETAL_API', '').strip().rstrip('/')
PLATAFORMA = os.getenv('PLATAFORMA', '').strip().lower()
if PLATAFORMA:
    HOSTS.add(f'{PLATAFORMA}:{PORT}')
# <evento>.localhost abre o evento na raiz, como o endereço grátis no ar (com ETAL_DOMINIO_BASE=localhost na API).
# BASE=<nome> (com REDE) faz o mesmo para os outros aparelhos: 192-168-0-6.sslip.io aponta para 192.168.0.6.
BASE = os.environ.get('BASE', '').strip().lower()
SUBDOMINIO = re.compile(rf'^[a-z0-9-]{{3,40}}\.({"|".join(re.escape(b) for b in ("localhost", BASE) if b)}):{PORT}$')
EVENTO = re.compile(r'^/e/[a-z0-9-]{3,40}(?=/|$)')
# <site>/<evento> leva a /e/<evento>/. Só vale para o que não é página nem arquivo do site.
CURTO = re.compile(r'^/([a-z0-9-]{3,40})(?:/(inscricao)?)?$')
ROTA_API = re.compile(r'^(/e/[a-z0-9-]{3,40})?/(api|q)/')
SALTO = {'connection', 'transfer-encoding', 'keep-alive', 'upgrade', 'proxy-authenticate', 'proxy-authorization',
         'trailer', 'te'}
TYPES = {'.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
         '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
         '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.pdf': 'application/pdf', '.webmanifest': 'application/manifest+json'}
PUBLIC = {'index.html', 'homologacao.html', 'homologacao.js', 'qrs.html', 'professor.html', 'professor.js', 'professor.css', 'vendor/qrcode.js', 'vendor/html-to-image.js', 'vendor/jsQR.js', 'vendor/zxing-reader.js', 'vendor/zxing_reader.wasm', 'config.js', 'marca.js', 'api.js', 'admin.html', 'admin.js', 'admin.css', 'app.js', 'app.css', 'community.js', 'community.css', 'data.js', 'chaves-2026.js', 'resultados.js', 'plan-data.js', 'campus-data.js', 'campus-fundo.js', 'campus-limpo.js', 'campus-entorno.js', 'campus-verde.js', 'sprites.js', 'campus3d.js', 'sw.js', 'manifest.webmanifest', 'admin.html', 'admin.js', 'admin.css'}
PUBLIC.update(f'{pagina}.{tipo}' for pagina in ('apresentacao', 'painel', 'inscricao', 'telao')
              for tipo in ('html', 'css', 'js'))
PUBLIC.update(('marca-ajustes.js', 'evento.js'))
PREFIXES = ('Tecnologia em ', 'Técnico Integrado em ', 'Técnico Subsequente em ', 'Técnico em ', 'Bacharelado em ', 'Licenciatura em ')
CAMPUS = {'PF': 'Campus Pau dos Ferros'}
# Marca do evento (backend/app/marca.json, ou o arquivo em MARCA=): de onde vem a foto do perfil no login.
MARCA = json.loads(Path(os.environ.get('MARCA') or ROOT.parent / 'backend/app/marca.json').read_text(encoding='utf-8'))
SUAP_HOST = urllib.parse.urlsplit(MARCA['login']['url']).netloc


def montar_se_preciso():
    """app.js e app.css são montados a partir das partes (prototipo/app/ e prototipo/estilos/): se alguma parte
    mudou depois da última montagem, monta de novo antes de entregar."""
    partes = [*(ROOT / 'app').glob('*.js'), *(ROOT / 'estilos').glob('*.css')]
    alvos = [ROOT / 'app.js', ROOT / 'app.css']
    if not partes:
        return
    if all(a.exists() for a in alvos) and max(q.stat().st_mtime for q in partes) <= min(a.stat().st_mtime for a in alvos):
        return
    subprocess.run(['node', str(ROOT.parent / 'scripts/app/montar-app.mjs')], check=False)


def photo_data_uri(url):
    """Baixa a foto do perfil e devolve data URI, só de hosts do SUAP e com limite de tamanho."""
    if not url or not url.startswith((f'https://{SUAP_HOST}/', f'https://cdn.{SUAP_HOST}/')):
        return None
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'etal-connect-prototipo'})
        with urllib.request.urlopen(req, timeout=12) as r:
            kind = r.headers.get_content_type()
            data = r.read(1_500_001)
        if not kind.startswith('image/') or len(data) > 1_500_000:
            return None
        return f'data:{kind};base64,{base64.b64encode(data).decode()}'
    except OSError:
        return None


def consultar(matricula, senha):
    with Suap() as suap:
        suap.login(matricula, senha)
        perfil = suap.obter_perfil()
        vinculo = perfil.vinculo_aluno_ativo
        try:
            dados = suap.ensino.obter_dados_aluno() or {}
        except SuapError:
            dados = {}
    nome = ' '.join(p if p.lower() in ('de', 'da', 'do', 'das', 'dos', 'e') else p[:1].upper() + p[1:] for p in (perfil.nome or matricula).split())
    partes = nome.split()
    curso = (vinculo.curso if vinculo else '') or dados.get('curso') or 'Sem curso informado'
    curto = curso
    for prefixo in PREFIXES:
        if curto.startswith(prefixo):
            curto = curto[len(prefixo):]
            break
    periodo = dados.get('periodo_referencia')
    return {
        'name': nome,
        'first': partes[0],
        'initials': (partes[0][0] + (partes[-1][0] if len(partes) > 1 else '')).upper(),
        'course': curto,
        'courseFull': curso,
        'year': f'{periodo}º período' if periodo else (perfil.tipo_usuario or ''),
        'campus': CAMPUS.get(perfil.campus, perfil.campus or ''),
        'id': perfil.matricula or matricula,
        'photo': photo_data_uri(perfil.foto),
        'source': 'suap',
    }


class Handler(BaseHTTPRequestHandler):
    server_version = 'etal-prototipo'
    sys_version = ''

    def log_message(self, fmt, *args):
        print(f'{self.command} {self.path.split("?")[0]} {args[1] if len(args) > 1 else ""}')

    def _send(self, code, body, kind):
        self.send_response(code)
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        self.wfile.write(body)

    def _json(self, code, data):
        self._send(code, json.dumps(data, ensure_ascii=False).encode(), 'application/json; charset=utf-8')

    @staticmethod
    def _conhecido(host):
        return host in HOSTS or bool(API and SUBDOMINIO.match(host))

    def _host_ok(self):
        # Bloqueia DNS rebinding e chamadas de outros sites ao servidor local.
        origin = self.headers.get('Origin')
        host = self.headers.get('Host', '')
        return self._conhecido(host) and (origin is None or origin == f'{ESQUEMA}://{host}')

    def _encaminhar(self):
        """Mantém o prefixo, os cookies e o fluxo de avisos ao vivo."""
        if not API or not ROTA_API.match(self.path) or not self._host_ok():
            return self._json(403, {'erro': 'Requisição não permitida.'})
        try:
            tamanho = int(self.headers.get('Content-Length', '0'))
            if tamanho < 0 or self.headers.get('Transfer-Encoding'):
                raise ValueError
        except ValueError:
            return self._json(400, {'erro': 'Tamanho de pedido inválido.'})
        destino = urllib.parse.urlsplit(API)
        classe = http.client.HTTPSConnection if destino.scheme == 'https' else http.client.HTTPConnection
        con = classe(destino.hostname, destino.port, timeout=90)
        cab = {k: v for k, v in self.headers.items() if k.lower() not in SALTO
               and not k.lower().startswith(('forwarded', 'x-forwarded-', 'x-real-ip'))}
        cab.update({'X-Forwarded-Proto': ESQUEMA, 'X-Forwarded-For': self.client_address[0],
                    'X-Forwarded-Host': self.headers['Host']})
        try:
            corpo = self.rfile.read(tamanho) if tamanho else None
            con.request(self.command, destino.path + self.path, body=corpo, headers=cab)
            resposta = con.getresponse()
        except (OSError, http.client.HTTPException):
            con.close()
            return self._json(502, {'erro': 'A API não respondeu.'})
        try:
            self.send_response(resposta.status)
            for chave, valor in resposta.getheaders():
                if chave.lower() not in SALTO | {'server', 'date'}:
                    self.send_header(chave, valor)
            self.end_headers()
            while bloco := resposta.read1(65536):
                self.wfile.write(bloco)
                self.wfile.flush()
        except (OSError, http.client.HTTPException):
            self.close_connection = True
        finally:
            con.close()

    do_DELETE = do_PATCH = do_PUT = do_OPTIONS = _encaminhar

    def do_GET(self):
        host = self.headers.get('Host', '').lower()
        if not self._conhecido(host):
            return self._json(403, {'erro': 'Host não permitido.'})
        if API and ROTA_API.match(self.path):
            return self._encaminhar()
        caminho, sep, consulta = self.path.partition('?')
        evento = EVENTO.match(caminho)
        prefixo = evento.group() if evento else ''
        if prefixo and caminho == prefixo:
            self.send_response(308)
            self.send_header('Location', caminho + '/' + sep + consulta)
            self.end_headers()
            return
        rel = caminho[len(prefixo):].lstrip('/') or 'index.html'
        # Com PLATAFORMA, os outros hosts locais imitam o domínio próprio de um evento.
        if caminho == '/' and not SUBDOMINIO.match(host) and PLATAFORMA in ('', host.split(':')[0]):
            rel = 'apresentacao.html'
        if re.fullmatch(r'painel(/[a-z0-9-]+){1,2}/?', rel):  # cada tela do painel tem endereço próprio
            rel = 'painel'
        if rel in ('homologacao', 'professor', 'painel', 'inscricao', 'apresentacao'):
            rel += '.html'
        if rel in PAGINAS_WEB or rel.startswith(('web/', 'apresentacao/')):
            arquivo = DIST / rel
            if ('..' not in arquivo.parts and arquivo.suffix in TYPES
                    and arquivo.resolve().is_relative_to(DIST) and arquivo.is_file()):
                return self._send(200, arquivo.read_bytes(), TYPES[arquivo.suffix])
        rel = {'demo': 'index.html', 'demo-admin': 'admin.html'}.get(rel.rstrip('/'), rel)
        is_asset = rel.startswith('assets/') and '..' not in rel and Path(rel).suffix in ('.svg', '.png', '.jpg', '.webp', '.pdf')
        if rel == 'mapa3d/': rel = 'mapa3d/index.html'
        is_map = rel.startswith('mapa3d/') and '..' not in rel and Path(rel).suffix in ('.html', '.js', '.css', '.glb')
        file = ROOT / rel
        if rel == 'config.js' and API:
            return self._send(200, f"window.ETAL_CONFIG = {{ api: {json.dumps(prefixo)}, demo: {str(os.environ.get('ETAL_DEMO') == '1').lower()} }};".encode(), TYPES['.js'])
        if rel in ('app.js', 'app.css'):
            montar_se_preciso()
        if (rel in PUBLIC or is_asset or is_map) and file.is_file():
            return self._send(200, file.read_bytes(), TYPES[file.suffix])
        curto = CURTO.match(caminho)
        if API and curto and not SUBDOMINIO.match(host):
            self.send_response(302)
            self.send_header('Location', f'/e/{curto[1]}/{curto[2] or ""}{sep}{consulta}')
            self.end_headers()
            return
        self._json(404, {'erro': 'Não encontrado.'})

    def do_POST(self):
        if API and ROTA_API.match(self.path):
            return self._encaminhar()
        if EVENTO.sub('', self.path) != '/api/login' or not self._host_ok():
            return self._json(403, {'erro': 'Requisição não permitida.'})
        if self.headers.get_content_type() != 'application/json':
            return self._json(415, {'erro': 'Envie JSON.'})
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if not 0 < size <= 4096:
                raise ValueError
            body = json.loads(self.rfile.read(size))
            matricula, senha = str(body['matricula']).strip(), str(body['senha'])
        except (ValueError, KeyError, TypeError):
            return self._json(400, {'erro': 'Informe matrícula e senha.'})
        try:
            self._json(200, {'perfil': consultar(matricula, senha)})
        except SuapAuthError:
            self._json(401, {'erro': 'Matrícula ou senha incorretas.'})
        except (SuapError, OSError):
            self._json(502, {'erro': 'O SUAP não respondeu. Tente de novo.'})
        except Exception as erro:  # resposta inesperada do SUAP: avisa em vez de derrubar a conexão (sem registrar dados)
            print(f'login: erro inesperado {type(erro).__name__}')
            self._json(502, {'erro': 'O SUAP respondeu de um jeito inesperado. Tente de novo ou entre como visitante.'})


if __name__ == '__main__':
    # A fila padrão (5) derruba conexões quando várias abas abrem juntas.
    ThreadingHTTPServer.request_queue_size = 128
    srv = ThreadingHTTPServer(('0.0.0.0' if REDE else '127.0.0.1', PORT), Handler)
    if HTTPS:
        import ssl
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        ctx.load_cert_chain(ROOT / '.certs/rede.pem', ROOT / '.certs/rede-key.pem')
        srv.socket = ctx.wrap_socket(srv.socket, server_side=True)
    print(f'ETAL Connect em {ESQUEMA}://{REDE or "127.0.0.1"}:{PORT}', flush=True)
    srv.serve_forever()
