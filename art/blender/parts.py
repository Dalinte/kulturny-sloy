"""Наборы деталей пяти эпох поверх kit.py и порядок сборки одного файла эпохи.

    from parts import *
    begin(2)
    @building('temple', stay=['front'])        # остальное: параметры K.ruin
    def _(m): ...
    finish('public/models/era2.glb')
"""
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit as K
from mathutils import Matrix, Vector

SOIL = {1: '#5b4437', 2: '#d8c29a', 3: '#77785c', 4: '#8a4a31', 5: '#a8b3b6'}
PALETTE = {
    'wood': '#a56c3d', 'woodDark': '#6d4428', 'stone': '#c2baa9', 'stoneDark': '#8f8879', 'metal': '#8e9ba3', 'iron': '#59636b', 'dark': '#2b2320',
    'gold': '#f0bd3c', 'brass': '#d99c45', 'copper': '#d4743f', 'bone': '#efe4cb', 'clay': '#c06c49', 'leaf': '#86a64c', 'leafDark': '#5a7a38', 'grass': '#7f9b4a',
    'glow': '#ffc766', 'fire': '#ff7a1f', 'fireHot': '#ffd152', 'water': '#5aa9c4', 'smoke': '#d9d3ca', 'cloth': '#f0e4c8',
    'hide': '#c08a55', 'hideDark': '#8b5a37', 'boulder': '#a59b8b', 'boulderDark': '#7c7266', 'ochre': '#b8482a', 'thatch': '#d3ab5e', 'flint': '#5d646b',
    'marble': '#f6eddb', 'marbleDark': '#ddd0b7', 'tile': '#b9583a', 'tileDark': '#8d422c', 'plaster2': '#ecd3a0', 'sand': '#e6cb92', 'azure': '#3b86a8', 'terra': '#c4603c',
    'plaster': '#efe2c6', 'timber': '#5f3d28', 'castle': '#b5b0a0', 'castleDark': '#8d8a7e', 'bordeaux': '#9c2f3f', 'slate': '#53657f', 'slateDark': '#3f4e63', 'banner': '#c8323a',
    'brick': '#a54c36', 'brickDark': '#773626', 'roof4': '#56606c', 'cream': '#ead9b8', 'green4': '#3f6b5c', 'glass4': '#a9d8d2', 'lilac': '#b57be8',
    'concrete': '#d8dcd8', 'concreteDark': '#a3adb0', 'white': '#f7f7f2', 'teal': '#2fa39b', 'glass5': '#7fd0d6', 'glassDark': '#3a7f92', 'red': '#de4632', 'yellow': '#f5b52e', 'steel': '#aebbc2', 'ice': '#8fe3ff',
}
ERA, NAMES = 0, []


def begin(era):
    global ERA
    ERA = era; NAMES.clear(); K.start(palette={**PALETTE, 'soil': SOIL.get(era, '#77785c')}, seed=era, metal=(.55, .34))


def building(name, **opts):
    """Собирает модель и сразу её руину. Имя служит зерном, поэтому правка одного здания не меняет соседей."""
    def run(fn):
        for cell in (.2, .28, .4, .6):
            random.seed(name)
            with K.model(name, cell=cell) as m: fn(m)
            if K.triangles(K.MODELS[-1]) <= 1500 or cell == .6: break
            K.drop(K.MODELS[-1])
        K.ruin(name, name + '_ruin', dust=SOIL[ERA], **{'limit': 690, **opts}); NAMES.append(name); return fn
    return run


def thing(name, ground=True):
    def run(fn):
        random.seed(name)
        with K.model(name, ground=ground) as m: fn(m)
        NAMES.append(name); return fn
    return run


def finish(path, limit=(1500, 700), width=.93):
    for o in K.MODELS:
        n = o.name; hang = n.startswith(('ground', 'edge')) or n in ('rock1', 'rock2', 'rock3', 'windmill_sails')
        for v in o.data.vertices:
            if not hang and v.co.z < 0: v.co.z = 0   # наклонённые камни не уходят под землю
            if n.startswith('soil'): v.co.x = max(-.5, min(.5, v.co.x)); v.co.y = max(-.08, v.co.y); v.co.z = min(.42, v.co.z)
        co = [v.co for v in o.data.vertices]; lo, hi = ([f(c[k] for c in co) for k in range(3)] for f in (min, max)); t = K.triangles(o); cap = limit[1] if o.name.endswith('_ruin') else limit[0]
        note = [f'треугольников {t} > {cap}'] * (t > cap) + [f'ширина {hi[0] - lo[0]:.2f}×{hi[1] - lo[1]:.2f}'] * (max(-lo[0], hi[0], -lo[1], hi[1]) > width / 2 + .02) + [f'высота'] * (o.name.endswith('_ruin') and hi[2] > .4) + [f'низ {lo[2]:.2f}'] * (lo[2] < -.03)
        print(f'{o.name:22} h={hi[2]:.2f} т={t}', '  ВНИМАНИЕ: ' + ', '.join(note) if note else '')
    K.export(path)


# --- общее ---------------------------------------------------------------------
def tube(m, paint, pts, r, sides=5, **k):
    """Труба, бивень или рельс по точкам. r: число или список радиусов, ноль даёт остриё."""
    pts = [Vector(p) for p in pts]; n = len(pts); r = [r] * n if isinstance(r, (int, float)) else r; v, rows = [], []; up = None
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        if up is None: up = Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((1, 0, 0))
        x = t.cross(up).normalized(); y = x.cross(t).normalized(); up = y
        if r[i] < 1e-4: rows.append([len(v)]); v.append(tuple(p)); continue
        rows.append(list(range(len(v), len(v) + sides)))
        v += [tuple(p + (x * math.cos(2 * math.pi * (j + .5) / sides) + y * math.sin(2 * math.pi * (j + .5) / sides)) * r[i]) for j in range(sides)]
    f = []
    for a, b in zip(rows, rows[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            if len(a) == 1: f.append((a[0], b[j], b[i]))
            elif len(b) == 1: f.append((a[i], a[j], b[0]))
            else: f.append((a[i], a[j], b[j], b[i]))
    if len(rows[0]) > 1: f.append(tuple(rows[0]))
    if len(rows[-1]) > 1: f.append(tuple(rows[-1]))
    return m.poly(paint, v, f, **k)


def arc(a, b, lift, n=5, side=(0, 0, 0)):
    """Точки дуги от a до b с подъёмом lift и сносом side в середине."""
    a, b, s = Vector(a), Vector(b), Vector(side)
    return [a.lerp(b, t) + (Vector((0, 0, lift)) + s) * math.sin(math.pi * t) for t in (i / (n - 1) for i in range(n))]


def rock(m, paint, size, at=(0, 0, 0), rot=0, sides=6, rough=.14, tilt=(0, 0), top=.55, **k):
    """Валун: size это ширина, глубина, высота."""
    v = []
    for r, z in ((.86, 0), (1, .42), (top, .86)):
        for i in range(sides):
            a = 2 * math.pi * i / sides; q = r * random.uniform(1 - rough, 1 + rough)
            v.append((math.cos(a) * q * size[0] / 2, math.sin(a) * q * size[1] / 2, size[2] * (z + (random.uniform(-.06, .06) if z else 0))))
    v.append((0, 0, size[2])); n = sides
    f = [(i + n * j, (i + 1) % n + n * j, (i + 1) % n + n * (j + 1), i + n * (j + 1)) for j in range(2) for i in range(n)] + [(2 * n + i, 2 * n + (i + 1) % n, 3 * n) for i in range(n)] + [tuple(range(n))]
    return m.poly(paint, v, f, at, rot, tilt=tilt, jitter=k.pop('jitter', .06), **k)


def patch(m, paint, r, h=.02, at=(0, 0, 0), sides=11, squash=1):
    """Плоское пятно земли, песка или плит под зданием."""
    k = [random.uniform(.88, 1.08) for _ in range(sides)]
    v = [(math.cos(2 * math.pi * i / sides) * r * q * k[i], math.sin(2 * math.pi * i / sides) * r * q * k[i] * squash, z) for q, z in ((1, 0), (.9, h)) for i in range(sides)]
    m.poly(paint, v, [(i, (i + 1) % sides, sides + (i + 1) % sides, sides + i) for i in range(sides)] + [tuple(range(sides, 2 * sides))], at)


def tongue(m, paint, at, h, r, lean=(0, 0), sides=6):
    x, y, z = at; a, b = lean
    tube(m, paint, [(x, y, z), (x + a * .1, y + b * .1, z + h * .22), (x + a * .5, y + b * .5, z + h * .6), (x + a, y + b, z + h)], [r * .6, r, r * .5, 0], sides, jitter=.05)


def flame(m, at=(0, 0, 0), h=.4, r=.12):
    """Огонь из нескольких языков: рыжие сзади, жёлтые спереди."""
    with m.part('fx'), m.move(at):
        tongue(m, 'glow:fire', (0, .02, 0), h, r, (r * .5, 0)); tongue(m, 'glow:fire', (-r * .75, 0, 0), h * .66, r * .62, (-r * .4, 0)); tongue(m, 'glow:fire', (r * .8, -.01, 0), h * .54, r * .56, (r * .4, 0))
        tongue(m, 'glow:fireHot', (-r * .15, -r * .75, 0), h * .56, r * .56, (-r * .1, 0)); tongue(m, 'glow:fireHot', (r * .5, -r * .7, 0), h * .34, r * .4, (r * .2, 0))


def puffs(m, at, n=3, r=.07, rise=.12, drift=(.04, 0), grow=1.25, paint='smoke'):
    """Клубы дыма или пара."""
    with m.part('fx'):
        x, y, z = at
        for i in range(n): m.ball(paint, r * grow ** i, at=(x + drift[0] * i, y + drift[1] * i, z + rise * i), sides=7, rows=4, smooth=True, jitter=.01)


def arch(w, h, n=5):
    """Контур арочного проёма (x, z): w ширина, h полная высота."""
    r = w / 2
    return [(-r, 0)] + [(-r * math.cos(math.pi * i / n), h - r + r * math.sin(math.pi * i / n)) for i in range(n + 1)] + [(r, 0)]


def arcade(m, paint, width, height, depth, n, opening=.64, rise=.8, at=(0, 0, 0), rot=0, seg=5, **k):
    """Стена с рядом сквозных арок."""
    step = width / n; pts = [(-width / 2, height), (-width / 2, 0)]
    for i in range(n):
        c = -width / 2 + step * (i + .5); pts += [(c + x, z) for x, z in arch(step * opening, height * rise, seg)]
    return m.extrude(paint, pts + [(width / 2, 0), (width / 2, height)], depth, at, rot, **k)


def win(m, at=(0, 0, 0), size=(.07, .11), rot=0, frame='stone', pane='glow:glow', arched=False, bar=False):
    """Дешёвое окно на стене, которая смотрит на -Y. at это середина низа."""
    w, h = size
    with m.move(at, rot):
        if arched:
            m.poly(frame, [(x * 1.38, -.012, z * 1.1 - .01) for x, z in arch(w, h, 4)], [tuple(range(7))]); m.poly(pane, [(x, -.018, z) for x, z in arch(w, h, 4)], [tuple(range(7))], jitter=.05)
        else:
            a, b, c = w * .7, -h * .12, h * 1.12; m.poly(frame, [(-a, -.012, b), (a, -.012, b), (a, -.012, c), (-a, -.012, c), (-a, .01, b), (a, .01, b), (a, .01, c), (-a, .01, c)], [(0, 1, 2, 3), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
            m.poly(pane, [(-w / 2, -.018, 0), (w / 2, -.018, 0), (w / 2, -.018, h), (-w / 2, -.018, h)], [(0, 1, 2, 3)], jitter=.05)
        if bar: m.poly(frame, [(-w * .06, -.023, 0), (w * .06, -.023, 0), (w * .06, -.023, h), (-w * .06, -.023, h)], [(0, 1, 2, 3)])


def face(m, paint, pts, y, at=(0, 0, 0), rot=0, **k):
    """Плоская наклейка на стене, контур (x, z)."""
    return m.poly(paint, [(x, y, z) for x, z in pts], [tuple(range(len(pts)))], at, rot, **k)


def wins(m, n, x0, x1, y, z, size=(.07, .11), rot=0, **k):
    with m.move(rot=rot):
        for i in range(n): win(m, (x0 + (x1 - x0) * (i / (n - 1) if n > 1 else .5), y, z), size, **k)


def disc(m, paint, r, depth, at=(0, 0, 0), sides=12, rot=0, **k):
    """Диск лицом на -Y: монета, часы, роза, люк."""
    with m.move(at, rot, tilt=(90, 0)): return m.cyl(paint, r, depth, sides=sides, **k)


def hoop(m, paint, r, w, depth, at=(0, 0, 0), sides=12, rot=0, a0=0, a1=360, **k):
    """Кольцо лицом на -Y."""
    n = sides; full = a1 - a0 >= 360; c = n if full else n + 1; v = []
    for i in range(c):
        a = math.radians(a0 + (a1 - a0) * i / n)
        v += [(math.cos(a) * q, y, math.sin(a) * q) for q, y in ((r, -depth / 2), (r + w, -depth / 2), (r + w, depth / 2), (r, depth / 2))]
    f = [tuple((4 * i + p, 4 * i + (p + 1) % 4, 4 * ((i + 1) % c) + (p + 1) % 4, 4 * ((i + 1) % c) + p)) for i in range(n) for p in range(4)]
    if not full: f += [(0, 1, 2, 3), tuple(4 * n + p for p in (3, 2, 1, 0))]
    return m.poly(paint, v, f, at, rot, **k)


def band(m, paint, r, w, h, at=(0, 0, 0), a0=0, a1=360, sides=12, **k):
    """Дуга или кольцо лежит на земле: грядка, скамья, дорожка. Углы от +X, 90 это даль, 270 перед."""
    full = a1 - a0 >= 360; c = sides if full else sides + 1; v = []
    for i in range(c):
        a = math.radians(a0 + (a1 - a0) * i / sides); v += [(math.cos(a) * q, math.sin(a) * q, z) for q, z in ((r, 0), (r + w, 0), (r + w, h), (r, h))]
    f = [(4 * i + p, 4 * i + (p + 1) % 4, 4 * ((i + 1) % c) + (p + 1) % 4, 4 * ((i + 1) % c) + p) for i in range(sides) for p in range(4)]
    if not full: f += [(0, 1, 2, 3), tuple(4 * sides + p for p in (3, 2, 1, 0))]
    return m.poly(paint, v, f, at, **k)


def around(n, r, a0, a1, c=(0, 0)):
    """Точки по дуге: x, y, угол поворота наружу для m.move."""
    for i in range(n): a = math.radians(a0 + (a1 - a0) * (i / (n - 1) if n > 1 else .5)); yield c[0] + math.cos(a) * r, c[1] + math.sin(a) * r, math.degrees(a) + 90


def man(m, c, at=(0, 0, 0), s=1, rot=0, left=((-.2, -.02, .62), (-.22, -.12, .45)), right=((.2, -.02, .62), (.22, -.12, .45)), skirt=None, head=None, sides=6):
    """Фигура высотой 1·s лицом на -Y. left и right: локоть и кисть."""
    with m.move(at, rot, scale=s):
        for x in (-1, 1): tube(m, c, [(x * .09, 0, 0), (x * .075, 0, .45)], [.055, .07], 5)
        m.lathe(skirt or c, [(.17, .32), (.12, .52)], sides, turn=.5); m.box(c, (.24, .15, .28), at=(0, 0, .5), bevel=0, taper=(1.25, 1)); m.ball(head or c, .095, at=(0, 0, .9), sides=7, rows=4)
        for x, (e, h) in ((-1, left), (1, right)): tube(m, c, [(x * .15, 0, .75), e, h], [.05, .045, .04], 5)


def horse(m, at, s=1, rot=0, c='#8a5a3c', cloth=None, legs=((.0, 0), (.0, 0))):
    """Конь мордой на -Y, высота холки .55·s. legs: вынос передних и задних ног вперёд и вверх."""
    with m.move(at, rot, scale=s):
        m.box(cloth or c, (.24, .62, .27), at=(0, 0, .33), bevel=0, taper=(.8, .95)); tube(m, c, [(0, -.25, .5), (0, -.4, .78)], [.11, .075], 5); m.beam(c, (0, -.37, .8), (0, -.6, .68), .1, bevel=0, taper=.7); tube(m, 'dark', [(0, .3, .56), (0, .42, .42), (0, .4, .2)], [.03, .04, 0], 4)
        if cloth: m.box(cloth, (.27, .56, .18), at=(0, .02, .2), bevel=0, taper=(.9, 1))
        for x in (-.08, .08):
            for y, (f, u) in ((-.24, legs[0]), (.24, legs[1])): tube(m, c, [(x, y, .4), (x, y - f, u)], [.05, .035], 4)


# --- каменный век ----------------------------------------------------------------
def pole(m, a, b, r=.014, paint='woodDark', sides=4): tube(m, paint, [a, b], [r * 1.15, r * .85], sides)


def tusk(m, a, b, lift=.1, r=.035, side=(0, 0, 0), paint='bone', n=5): tube(m, paint, arc(a, b, lift, n, side), [r * q for q in (1, .92, .75, .5, 0)] if n == 5 else [r * (1 - (i / (n - 1)) ** 2) for i in range(n)], 6)


def skull(m, at=(0, 0, 0), s=.1, rot=0, paint='bone', tusks=False, tilt=(0, 0)):
    with m.move(at, rot, tilt, s):
        m.ball(paint, .5, at=(0, .1, .5), sides=7, rows=4, squash=.95); m.box(paint, (.55, .4, .45), at=(0, -.25, .02), bevel=0, taper=(.9, 1))
        for x in (-.2, .2): m.box('dark', (.2, .1, .2), at=(x, -.36, .42), bevel=0)
        if tusks:
            for x in (-.25, .25): tusk(m, (x, -.4, .15), (x * 3, -1.1, .55), -.3, .12, (x, -.2, 0))


def mini(m, x, z, y, s=.1):
    """Дешёвый череп для стен и флагов."""
    m.ball('bone', s * .5, at=(x, y, z + s * .5), sides=6, rows=3, jitter=.05); [m.poly('dark', [(x + q - s * .13, y - s * .5, z + s * .4), (x + q + s * .13, y - s * .5, z + s * .4), (x + q + s * .1, y - s * .46, z + s * .68), (x + q - s * .1, y - s * .46, z + s * .68)], [(0, 1, 2, 3)]) for q in (-s * .2, s * .2)]; m.box('bone', (s * .5, s * .3, s * .25), at=(x, y - s * .22, z), bevel=0)


def tent(m, r, h, at=(0, 0, 0), paint='hide', sides=8, open_=.3, poles=5):
    """Шатёр из шкур с торчащими жердями и тёплым входом."""
    with m.move(at):
        v = [(math.cos(2 * math.pi * (i + .5) / sides) * r * random.uniform(.93, 1.05), math.sin(2 * math.pi * (i + .5) / sides) * r * random.uniform(.93, 1.05), 0) for i in range(sides)]
        v += [(x * .5, y * .5, h * .55) for x, y, _ in v] + [(x * .13, y * .13, h) for x, y, _ in v[:sides]]
        for i in range(sides):
            j = (i + 1) % sides; p = paint if i % 2 else 'hideDark' if i % 4 else paint
            m.poly(p, [v[i], v[j], v[sides + j], v[sides + i], v[2 * sides + j], v[2 * sides + i]], [(0, 1, 2, 3), (3, 2, 4, 5)], toward=(v[i][0] + v[j][0], v[i][1] + v[j][1], .2))
        for i in range(poles): a = 2 * math.pi * i / poles; pole(m, (math.cos(a) * -r * .1, math.sin(a) * -r * .1, h * .93), (math.cos(a) * r * .24, math.sin(a) * r * .24, h * 1.2), .012)
        w = r * open_; m.poly('glow:glow', [(-w, -r * .97, .005), (w, -r * .97, .005), (0, -r * .6, h * .5)], [(0, 1, 2)]); m.poly('bone', [(-w * 1.3, -r * .955, 0), (w * 1.3, -r * .955, 0), (0, -r * .555, h * .58)], [(0, 1, 2)])


# --- древность ---------------------------------------------------------------------
def column(m, h, r=.03, at=(0, 0, 0), paint='marble', sides=8, base=True):
    with m.move(at):
        z = r * .7 if base else 0
        if base: m.box(paint, (r * 2.8, r * 2.8, z), bevel=0)
        m.lathe(paint, [(r, z), (r * .82, h - r * .9), (r * 1.25, h - r * .55)], sides, smooth=False); m.box(paint, (r * 3, r * 3, r * .6), at=(0, 0, h - r * .6), bevel=0)


def tiled(m, size, at=(0, 0, 0), rot=0, paint='tile', rib='tileDark', wall='marble', ribs=5, thick=.035):
    """Черепичная двускатная крыша с рёбрами, конёк вдоль X."""
    x, y, z = size
    with m.move(at, rot):
        m.gable(paint, size, thick=thick, wall=wall); m.beam(rib, (-x / 2, 0, z + thick), (x / 2, 0, z + thick), .03, bevel=0)
        for i in range(ribs):
            px = -x / 2 + x * (i + .5) / ribs
            for s in (-1, 1): m.beam(rib, (px, s * y * .5, thick * .7), (px, 0, z + thick * .9), .016, bevel=0)


def shed(m, paint, size, at=(0, 0, 0), rot=0, thick=.03, stripes=None, bevel=0):
    """Односкатный навес: задний край выше на size[2]. stripes это второй цвет полос."""
    w, d, h = size; n = 5 if stripes else 1
    with m.move(at, rot):
        for i in range(n):
            a, b = -w / 2 + w * i / n, -w / 2 + w * (i + 1) / n
            v = [(q, y, z) for q in (a, b) for y, z in ((-d / 2, 0), (d / 2, h), (d / 2, h + thick), (-d / 2, thick))]
            m.poly(stripes if stripes and i % 2 else paint, v, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], bevel=bevel)


def amphora(m, s=.1, at=(0, 0, 0), paint='clay', tilt=(0, 0), rot=0, sides=7):
    with m.move(at, rot, tilt, s): m.lathe(paint, [(.12, 0), (.36, .55), (.3, .85), (.12, 1.02), (.2, 1.2)], sides)


# --- средневековье -------------------------------------------------------------------
def merlons(m, sx, sy, z, n=4, s=.045, h=.05, paint='castle', at=(0, 0, 0)):
    """Зубцы по краю прямоугольной площадки."""
    with m.move(at):
        for i in range(n):
            t = -.5 + (i + .5) / n
            for a in (-1, 1): m.box(paint, (s, s * .8, h), at=(t * sx, a * (sy / 2 - s * .4), z), bevel=0)
            if 0 < i < n - 1:
                for a in (-1, 1): m.box(paint, (s * .8, s, h), at=(a * (sx / 2 - s * .4), t * sy, z), bevel=0)


def turret(m, r, h, at=(0, 0, 0), paint='castle', roof=None, cone=.2, sides=8, crown=True):
    """Круглая башня: с зубцами или с острой крышей."""
    with m.move(at):
        m.lathe(paint, [(r * 1.1, 0), (r, h * .15), (r, h * .84), (r * 1.2, h * .9), (r * 1.2, h)], sides)
        if roof: m.spire(roof, r * 1.42, cone, at=(0, 0, h), sides=sides)
        elif crown:
            for i, _ in m.ring(5, r * 1.05): m.box(paint, (r * .55, r * .4, r * .5), at=(0, 0, h), bevel=0)


def timber(m, size, at=(0, 0, 0), rot=0, roof='bordeaux', pitch=.26, over=.05, braces=True, wall='plaster', along=False):
    """Фахверковый дом: белёная стена, тёмные балки, крутая крыша. along=True: конёк вдоль фасада."""
    w, d, h = size; b = .026
    with m.move(at, rot):
        m.box(wall, size, bevel=0)
        for y, s in ((-d / 2, -1),):
            for x in (-w / 2, 0, w / 2): m.box('timber', (b, b, h), at=(x, y, 0), bevel=0)
            for z in (0, h * .52, h - b): m.box('timber', (w + b, b, b), at=(0, y, z), bevel=0)
            if braces:
                for q in (-1, 1): m.beam('timber', (q * w * .47, y - .003, h * .1), (q * w * .06, y - .003, h * .5), b * .8, bevel=0)
        for x in (-w / 2, w / 2):
            m.box('timber', (b, b, h), at=(x, d / 2, 0), bevel=0); m.box('timber', (b, d, b), at=(x, 0, h * .52), bevel=0)
        if along: m.gable(roof, (w + over * 2, d + over * 2, pitch), at=(0, 0, h), wall=wall)
        else:
            m.gable(roof, (d + over * 2, w + over * 2, pitch), at=(0, 0, h), rot=90, wall=wall)
            for q in (-1, 1): m.beam('timber', (q * w * .5, -d / 2 - over * .1, h + .01), (0, -d / 2 - over * .1, h + pitch * .92), b, bevel=0)


# --- век пара ------------------------------------------------------------------------
def stack(m, r, h, at=(0, 0, 0), paint='brick', rim='brickDark', sides=8, top=.72, smoke=0):
    """Заводская труба с поясом и копотью."""
    with m.move(at):
        t = r * top; m.lathe(paint, [(r * 1.25, 0), (r * 1.2, h * .1), (r, h * .12), (t, h * .86)], sides); m.lathe(rim, [(t * 1.05, h * .84), (t * 1.4, h * .9), (t * 1.4, h * .97), (t * 1.1, h)], sides); m.cyl('dark', t * .8, .012, at=(0, 0, h), sides=sides)
        if smoke: puffs(m, (0, 0, h + r * .9), smoke, r * 1.05, r * 1.7, (r * .7, 0))


def hall(m, size, at=(0, 0, 0), rot=0, paint='brick', trim='cream', base='stoneDark', bevel=0):
    """Кирпичный корпус с цоколем и карнизом."""
    w, d, h = size
    with m.move(at, rot):
        m.box(paint, size, bevel=bevel); m.box(base, (w + .03, d + .03, h * .12), bevel=0); m.box(trim, (w + .035, d + .035, .025), at=(0, 0, h - .012), bevel=0)


def pipe(m, pts, r=.022, paint='metal:brass', sides=6, flange=True):
    tube(m, paint, pts, r, sides)
    if flange:
        for p, q in ((pts[0], pts[1]), (pts[-1], pts[-2])):
            d = (Vector(q) - Vector(p)).normalized() * r * .7; tube(m, paint, [Vector(p) - d * .2, Vector(p) + d], r * 1.45, sides)


def rivets(m, r, z, n=10, s=.012, paint='metal:iron'):
    for i, _ in m.ring(n, r): m.box(paint, (s, s, s), at=(0, 0, z), bevel=0)


# --- век атома -------------------------------------------------------------------------
def slab(m, w, d, h=.03, at=(0, 0, 0), paint='concreteDark', bevel=.006): m.box(paint, (w, d, h), at=at, bevel=bevel)


def curtain(m, size, at=(0, 0, 0), rot=0, floors=3, bays=4, glass='glass:glass5', frame='white', lit=.35, sides=True):
    """Стеклянная стена: плиты этажей, стойки, часть окон горит."""
    w, d, h = size; step = h / floors
    with m.move(at, rot):
        m.box(glass, (w * .97, d * .97, h), bevel=0)
        for i in range(floors + 1): m.box(frame, (w, d, step * .2), at=(0, 0, min(i * step, h - step * .2)), bevel=0)
        for y, r, ww in ((-d / 2, 0, w), *(((-w / 2, 90, d), (-w / 2, -90, d)) if sides else ())):
            for f in range(floors):
                for b in range(bays):
                    if random.random() < lit:
                        x = ww * (-.5 + (b + .5) / bays); q = ww / bays * .36
                        with m.move(rot=r): m.poly('glow:glow', [(x - q, y - .001, f * step + step * .22), (x + q, y - .001, f * step + step * .22), (x + q, y - .001, (f + 1) * step - .008), (x - q, y - .001, (f + 1) * step - .008)], [(0, 1, 2, 3)], jitter=.08)


def lamp(m, at, r=.018, paint='glow:red'): m.ball(paint, r, at=at, sides=5, rows=3)
