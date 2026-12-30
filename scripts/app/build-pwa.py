"""Atualiza a lista de arquivos guardados pelo service worker e a versão do app.

Rodar depois de mudar qualquer arquivo do protótipo: a versão é um hash do conteúdo,
então o celular percebe a mudança e oferece "Atualizar".
Uso: python3 scripts/app/build-pwa.py
"""
import subprocess
import sys
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2] / 'prototipo'
subprocess.run([sys.executable, str(ROOT.parent / 'scripts/app/empacotar-mapa3d.py')], check=True)
# A raiz da plataforma pode servir a apresentação. A cópia offline do app é sempre index.html.
PAGES = ['index.html', 'manifest.webmanifest', 'config.js', 'evento.js', 'marca.js', 'marca-ajustes.js', 'api.js', 'vendor/html-to-image.js', 'vendor/jsQR.js', 'vendor/qrcode.js', 'vendor/zxing-reader.js', 'vendor/zxing_reader.wasm', 'app.js', 'app.css', 'community.js', 'community.css', 'data.js', 'chaves-2026.js', 'resultados.js', 'plan-data.js', 'campus-data.js',
         'campus-fundo.js', 'campus-limpo.js', 'campus-entorno.js', 'campus-verde.js', 'sprites.js', 'campus3d.js']
ASSETS = sorted(str(p.relative_to(ROOT)) for p in (ROOT / 'assets').rglob('*') if p.suffix in ('.svg', '.png', '.jpg', '.webp', '.pdf') and 'ref2012' not in p.parts)  # plantas de 2012: só o painel
ASSETS += sorted(str(p.relative_to(ROOT)) for p in (ROOT / 'mapa3d').rglob('*') if p.suffix in ('.js', '.css', '.html', '.glb'))
files = PAGES + ASSETS
digest = hashlib.sha256()
for f in files:
    digest.update(f.encode())
    digest.update((ROOT / f).read_bytes())
version = digest.hexdigest()[:10]
block = f"/* <gerado> */\nconst VERSION = '{version}';\nconst CORE = {json.dumps(files, ensure_ascii=False)};\n/* </gerado> */"
sw = ROOT / 'sw.js'
text = re.sub(r'/\* <gerado> \*/.*?/\* </gerado> \*/', lambda _: block, sw.read_text(), flags=re.S)
sw.write_text(text)
print(f'sw.js: versão {version}, {len(files)} arquivos guardados')
