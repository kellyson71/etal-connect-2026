"""Página inicial na Vercel, conforme o host configurado no servidor."""
import os
from http.server import BaseHTTPRequestHandler
from pathlib import Path


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        host = self.headers.get('Host', '').split(':')[0].lower()
        plataforma = os.getenv('PLATAFORMA', '').lower()
        pagina = 'apresentacao.html' if plataforma and host == plataforma else 'index.html'
        arquivo = Path(__file__).resolve().parents[1] / 'prototipo' / pagina
        if not arquivo.is_file():
            return self.send_error(404)
        corpo = arquivo.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)
