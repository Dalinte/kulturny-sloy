"""Сверяет .glb с кодами зданий и договором о размерах: python3 art/blender/check.py"""
import json, re, struct, glob, os
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); os.chdir(root); bad = []; mats = set(); total = 0
HILL = [f'{a}{i}' for a in ('ground', 'soil') for i in range(1, 6)] + 'edge rock1 rock2 rock3 spring vein cave cliff bog shore crater wall wallTower station shaft scaffold capsule raidFlag ram ash volcano mountain tree1 tree2 bridge train'.split() + [f'deco{i}{c}' for i in range(1, 6) for c in 'abc']
def read(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); out = {}
    mats.update(m['name'] for m in j['materials'])
    for node in j['nodes']:
        ps = j['meshes'][node['mesh']]['primitives']; A = [j['accessors'][p['attributes']['POSITION']] for p in ps]
        lo = [min(a['min'][k] for a in A) for k in range(3)]; hi = [max(a['max'][k] for a in A) for k in range(3)]
        out[node['name']] = (sum(j['accessors'][p['indices']]['count'] for p in ps) // 3, lo, hi)
    return out
for era, f in enumerate(('stone', 'antiquity', 'medieval', 'steam', 'atom'), 1):
    ids = re.findall(r"^\s*(?:id: '|\{ id: ')(\w+)'", open(f'src/content/buildings/{f}.ts').read(), re.M); g = read(f'public/models/era{era}.glb')
    ids += re.findall(rf"id: '(\w+)', era: {era},", open('src/content/buildings/second.ts').read())
    if len(ids) != 19: bad.append(f'{f}: нашёл {len(ids)} кодов')
    for i in ids:
        for n, cap, top in ((i, 1500, 1.6), (i + '_ruin', 700, .4)):
            if n not in g: bad.append(f'нет {n}'); continue
            t, lo, hi = g[n]; total += t
            if t > cap: bad.append(f'{n}: треугольников {t}')
            if hi[1] > top or lo[1] < -.02: bad.append(f'{n}: высота {lo[1]:.2f}…{hi[1]:.2f}')
            if max(-lo[0], hi[0], -lo[2], hi[2]) > .5: bad.append(f'{n}: вылезает за клетку {[round(x, 2) for x in lo + hi]}')
    bad += [f'лишняя {n}' for n in g if n.replace('_ruin', '') not in ids and n != 'windmill_sails']
    if era == 3:
        t, lo, hi = g['windmill_sails']; total += t
        if max(abs(hi[k] + lo[k]) for k in (0, 1)) > .1: bad.append(f'windmill_sails: центр не в начале координат {lo} {hi}')
g = read('public/models/hill.glb'); bad += [f'нет {n}' for n in HILL if n not in g]; total += sum(v[0] for v in g.values())
for n, (t, lo, hi) in g.items():
    if n.startswith('ground') and (hi[1] > .03 or abs(lo[1] + .14) > .001 or max(hi[0], hi[2], -lo[0], -lo[2]) > .5001): bad.append(f'{n}: {lo} {hi}')
    if n.startswith('soil') and (abs(hi[1] - .42) > .001 or hi[2] > .08 or hi[0] > .5001 or lo[0] < -.5001 or lo[2] < -.1001): bad.append(f'{n}: {lo} {hi}')
    if n.startswith('deco') and t > 200: bad.append(f'{n}: треугольников {t}')
print('моделей всего', 191 + len(g), 'треугольников', total, 'материалы', sorted(mats)); print('\n'.join(bad) or 'ВСЁ СХОДИТСЯ')
