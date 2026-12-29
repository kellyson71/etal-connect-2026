#!/bin/sh
# Monta o site estático da Vercel a partir do protótipo. A API vem de api/index.py.
set -e
sh scripts/app/montar-site.sh
# A raiz passa por api/raiz.py para escolher o HTML pelo Host.
mv publico/index.html publico/evento.html
# Na Vercel a API fica na mesma origem e os avisos chegam por consulta periódica.
echo "window.ETAL_CONFIG = { api: location.pathname.match(/^\/e\/[a-z0-9-]+(?=\/)/)?.[0] || '', vivo: 'consulta' }; document.documentElement.classList.add('prod');" > publico/config.js
