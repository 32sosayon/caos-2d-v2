# Convierte datos de OpenStreetMap (ODbL, (c) OpenStreetMap contributors) a un mapa compacto en metros.
# Uso: python tools/build-bajo-map.py osm.json www/bajo/mapa.json
import json, math, sys
src, dst = sys.argv[1], sys.argv[2]
LAT0, LON0 = -33.6215, -70.6000
K_LAT = 111320.0; K_LON = 111320.0 * math.cos(math.radians(LAT0))
def xy(lat, lon): return [round((lon - LON0) * K_LON, 1), round((lat - LAT0) * K_LAT, 1)]
def simplify(pts, eps=1.2):
    if len(pts) < 3: return pts
    a, b = pts[0], pts[-1]; dmax, idx = 0, 0
    dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy)
    for i in range(1, len(pts) - 1):
        if L < 1e-6: d = math.hypot(pts[i][0] - a[0], pts[i][1] - a[1])
        else: d = abs(dy * pts[i][0] - dx * pts[i][1] + b[0] * a[1] - b[1] * a[0]) / L
        if d > dmax: dmax, idx = d, i
    if dmax > eps:
        return simplify(pts[:idx + 1], eps)[:-1] + simplify(pts[idx:], eps)
    return [a, b]
d = json.load(open(src, encoding='utf-8'))
roads, blds, areas = [], [], []
for e in d['elements']:
    if e.get('type') != 'way' or 'geometry' not in e: continue
    t = e.get('tags', {}); pts = [xy(g['lat'], g['lon']) for g in e['geometry']]
    if 'highway' in t:
        hw = t['highway']
        if hw in ('footway', 'path', 'cycleway', 'proposed', 'construction'): continue
        w = {'motorway': 14, 'trunk': 12, 'primary': 11, 'secondary': 9, 'tertiary': 8, 'residential': 7, 'living_street': 6, 'service': 5, 'track': 4}.get(hw.replace('_link', ''), 6)
        roads.append([w, 1 if hw in ('primary', 'secondary', 'tertiary', 'motorway', 'trunk') else 0, simplify(pts, .8)])
    elif 'building' in t and len(pts) >= 3:
        lv = t.get('building:levels') or t.get('levels')
        try: h = float(lv) * 3.0 if lv else 0
        except ValueError: h = 0
        if not h: h = 9.0 if t.get('building') in ('apartments', 'residential', 'yes') and len(pts) and 0 else 6.0
        ring = pts[:-1] if pts[0] == pts[-1] else pts
        p = simplify(ring, .6)
        if len(p) >= 3: blds.append([round(h, 1), p])
    elif 'landuse' in t or 'natural' in t:
        kind = t.get('landuse') or t.get('natural')
        areas.append([kind, simplify(pts, 1.5)])
out = {'origin': [LAT0, LON0], 'attribution': '© OpenStreetMap contributors (ODbL)', 'roads': roads, 'buildings': blds, 'areas': areas}
json.dump(out, open(dst, 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False)
print('roads', len(roads), 'buildings', len(blds), 'areas', len(areas))
