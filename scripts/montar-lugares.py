"""Monta web/src/lib/lugares.json, a lista de lugares sugeridos no "Onde" do evento.

Uso: python scripts/montar-lugares.py [pasta]   (a pasta guarda as respostas, para não consultar de novo)

Lugares e cidades do OpenStreetMap (© colaboradores do OpenStreetMap, ODbL), pela Overpass; o município de cada lugar
vem dos limites do IBGE. O país inteiro entra com universidades, teatros e centros de eventos; o RN, o CE e a PB, também
com escolas, bibliotecas, hotéis e outros."""
import json
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
PASTA = Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/lugares')
NAC = '''[out:json][timeout:100];area["ISO3166-1"="BR"][admin_level=2]->.b;
(nwr[amenity~"^(university|college|conference_centre|exhibition_centre|events_venue|theatre)$"][name](area.b););out center tags;'''
REG = '''[out:json][timeout:100];(area["ISO3166-2"="BR-RN"];area["ISO3166-2"="BR-CE"];area["ISO3166-2"="BR-PB"];)->.b;
(nwr[amenity~"^(school|library|townhall|community_centre|arts_centre)$"][name](area.b);nwr[leisure~"^(stadium|sports_centre)$"][name](area.b);
nwr[tourism~"^(hotel|museum)$"][name](area.b););out center tags;'''
CID = '[out:json][timeout:100];area["ISO3166-1"="BR"][admin_level=2]->.b;(node[place~"^(city|town|village)$"][name](area.b););out;'
IBGE = 'https://servicodados.ibge.gov.br/api'
# 0 ensino superior, 1 lugar de evento, 2 escola e prédio público, 3 hotel e esporte
TIPO = {'university': 0, 'college': 0, 'conference_centre': 1, 'exhibition_centre': 1, 'events_venue': 1, 'theatre': 1, 'arts_centre': 1,
        'school': 2, 'library': 2, 'townhall': 2, 'community_centre': 2, 'museum': 2, 'stadium': 3, 'sports_centre': 3, 'hotel': 3}
SIGLAS = {'Universidade Federal Rural do Semi-Árido': 'UFERSA', 'Universidade do Estado do Rio Grande do Norte': 'UERN',
          'Universidade Federal do Rio Grande do Norte': 'UFRN', 'Universidade Federal do Ceará': 'UFC', 'Universidade Federal do Cariri': 'UFCA',
          'Universidade Federal da Paraíba': 'UFPB', 'Universidade Federal de Campina Grande': 'UFCG', 'Universidade Estadual da Paraíba': 'UEPB',
          'Universidade Estadual do Ceará': 'UECE', 'Universidade Regional do Cariri': 'URCA', 'Universidade Federal de Pernambuco': 'UFPE'}


def baixar(nome, url, dados=None):
    arq = PASTA / nome
    if not arq.exists():
        r = urllib.request.Request(url, data=dados and urllib.parse.urlencode({'data': dados}).encode(), headers={'User-Agent': 'event-map-builder/1.0'})
        arq.write_bytes(urllib.request.urlopen(r, timeout=120).read())
        time.sleep(1)
    return json.loads(arq.read_text())


def plano(s):
    return re.sub(r'[^a-z0-9]+', ' ', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode()).strip()


def dentro(x, y, anel):
    ok, j = False, len(anel) - 1
    for i, (xi, yi) in enumerate(anel):
        xj, yj = anel[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            ok = not ok
        j = i
    return ok


def main():
    PASTA.mkdir(parents=True, exist_ok=True)
    over = 'https://overpass-api.de/api/interpreter'
    lugares = baixar('nac.json', over, NAC)['elements'] + baixar('reg.json', over, REG)['elements']
    sedes = baixar('cidades.json', over, CID)['elements']
    municipios = {str(m['municipio-id']): (m['municipio-nome'], m['UF-sigla'], m['UF-id']) for m in baixar('mun.json', IBGE + '/v1/localidades/municipios?view=nivelado')}
    limites = []
    for uf in sorted({m[2] for m in municipios.values()}):
        for f in baixar(f'm{uf}.json', f'{IBGE}/v3/malhas/estados/{uf}?intrarregiao=municipio&qualidade=intermediaria&formato=application/vnd.geo%2Bjson')['features']:
            g = f['geometry']
            for p in g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]:
                xs, ys = [c[0] for c in p[0]], [c[1] for c in p[0]]
                limites.append((min(xs), min(ys), max(xs), max(ys), p[0], f['properties']['codarea']))
    grade = {}
    for q in limites:
        for gx in range(int(q[0] // 1), int(q[2] // 1) + 1):
            for gy in range(int(q[1] // 1), int(q[3] // 1) + 1):
                grade.setdefault((gx, gy), []).append(q)

    def municipio(x, y):
        return next((q[5] for q in grade.get((int(x // 1), int(y // 1)), ()) if q[0] <= x <= q[2] and q[1] <= y <= q[3] and dentro(x, y, q[4])), None)

    siglas = {plano(n): s for n, s in SIGLAS.items()}
    siglas |= {plano(i['nome']): i['sigla'] for i in json.loads((RAIZ / 'backend/app/instituicoes.json').read_text())}
    cidades, ordem = [], {}
    for e in sorted(sedes, key=lambda e: ('city', 'town', 'village').index(e['tags']['place'])):
        cod = municipio(e['lon'], e['lat'])
        if cod and cod not in ordem and plano(e['tags']['name']) == plano(municipios[cod][0]):
            ordem[cod] = len(cidades)
            cidades.append([municipios[cod][0], municipios[cod][1], round(e['lat'], 4), round(e['lon'], 4)])
    saida, vistos = [], set()
    for e in lugares:
        t, c = e['tags'], e.get('center', e)
        tipo = TIPO.get(t.get('amenity')) if t.get('amenity') in TIPO else TIPO.get(t.get('leisure') or t.get('tourism'))
        nome, cod = ' '.join(t['name'].split())[:120], municipio(c['lon'], c['lat'])
        if tipo is None or cod is None or len(plano(nome)) < 4 or re.fullmatch(r'(bloco|sala|laboratorio|auditorio|biblioteca|anexo|predio|setor|quadra)( \w{1,3})?', plano(nome)):
            continue
        if cod not in ordem:
            ordem[cod] = len(cidades)
            cidades.append([municipios[cod][0], municipios[cod][1], round(c['lat'], 4), round(c['lon'], 4)])
        # "Universidade Federal Rural do Semi-Árido Campus X" vira "UFERSA - Campus X": cabe no celular e mostra a logo
        partes, extenso = nome.split(), ''
        for f, s in siglas.items():
            k = next((k for k in range(1, len(partes)) if plano(' '.join(partes[:k])) == f), 0)
            resto = ' '.join(partes[k:]).lstrip('-–—,/ ') if k else ''
            resto = re.sub(r'^\((.*)\)$', r'\1', resto)
            resto = re.sub(rf'^\({re.escape(s)}\)[ –-]*', '', resto)
            if resto:
                extenso = f
                nome = resto if s in resto.split() else f'{s} - {resto}'
                break
        if (plano(nome), cod) in vistos:
            continue
        vistos.add((plano(nome), cod))
        n = plano(nome)
        outros = {s for f, s in siglas.items() if f in n} | set(re.findall(r'\b[A-Z][A-Za-z]*[A-Z]{2,}\b', ' '.join(t.get(k, '') for k in ('short_name', 'alt_name'))))
        if n.startswith('instituto federal') and municipios[cod][1] == 'RN':
            outros.add('IFRN')
        outros = sorted(o for o in outros | {extenso} if o and plano(o) not in n.split())
        saida.append([nome, ordem[cod], round(c['lat'], 4), round(c['lon'], 4), tipo] + ([' '.join(outros)] if outros else []))
    saida.sort(key=lambda x: (x[4], x[0]))
    destino = RAIZ / 'web/src/lib/lugares.json'
    destino.write_text(json.dumps({'cidades': cidades, 'lugares': saida}, ensure_ascii=False, separators=(',', ':')) + '\n')
    print(len(cidades), 'cidades,', len(saida), 'lugares,', destino.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main()
