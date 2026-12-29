"""Página inicial na Vercel: a apresentação no endereço da plataforma, o app no endereço próprio de um evento."""
import os
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit


def da_plataforma(host: str) -> bool:
    principal = (os.getenv('PLATAFORMA') or urlsplit(os.getenv('ETAL_URL_PUBLICA', '')).hostname or '').lower()
    base = os.getenv('ETAL_DOMINIO_BASE', '').lower().strip('.')
    if host == principal or host.endswith('.vercel.app'):
        return True
    return not principal and not (base and host.endswith('.' + base))


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if da_plataforma(self.headers.get('Host', '').split(':')[0].lower()):
            # A apresentação é compilada na montagem do site e não existe dentro desta função.
            consulta = urlsplit(self.path).query
            self.send_response(302)
            self.send_header('Location', '/apresentacao' + ('?' + consulta if consulta else ''))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            return
        corpo = (Path(__file__).resolve().parents[1] / 'prototipo/index.html').read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)
