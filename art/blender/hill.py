"""Холм: плитки, стенки слоёв, рельеф, дела эпох, набег, мелочь и дали."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *
begin(0)
R = random


# --- верх участка: 1×1, верх на нуле, низ на -0.14 ------------------------------------
def tile(m, top, era, stones=(), n=5):
    """Плитка с ровными краями: бока цвета земли эпохи, верх слегка волнистый внутри."""
    s = SOIL[era]; z = -.14; e = .5
    m.poly(s, [(-e, -e, z), (e, -e, z), (e, e, z), (-e, e, z), (-e, -e, -.03), (e, -e, -.03), (e, e, -.03), (-e, e, -.03)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (3, 2, 1, 0)], jitter=.04)
    m.poly(top, [(-e, -e, -.03), (e, -e, -.03), (e, e, -.03), (-e, e, -.03), (-e, -e, 0), (e, -e, 0), (e, e, 0), (-e, e, 0)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], jitter=.02)
    v = [(-e + i / n, -e + j / n, 0 if i in (0, n) or j in (0, n) else R.uniform(0, .008)) for j in range(n + 1) for i in range(n + 1)]
    m.poly(top, v, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)], jitter=.05, toward=(0, 0, 1))


def tuft(m, x, y, c='leaf', s=1): [m.poly(c, [(x + q * .016 * s - .009 * s, y, 0), (x + q * .016 * s + .009 * s, y, 0), (x + q * .03 * s, y + .004, .034 * s), (x + q * .016 * s, y + .012 * s, 0)], [(0, 1, 2), (1, 3, 2), (3, 0, 2)]) for q in (-1, 0, 1)]


@thing('ground1', ground=False)
def _(m):
    tile(m, '#7f9b4a', 1)
    for x, y in ((-.41, -.4), (.36, -.42), (.43, .1), (-.44, .22), (.1, .44), (-.2, .42), (.4, .42)): tuft(m, x, y, R.choice(('leaf', 'leafDark')), .8)
    for x, y, s in ((.42, -.28, .05), (-.43, -.1, .04), (-.38, .4, .05)): rock(m, 'boulder', (s, s, s * .5), at=(x, y, 0), sides=5)


def pavers(m, rows, cols, c, gap=.012, h=.016, off=False, skip=.0):
    """Камни мостовой внутри плитки, шов виден цветом основы. На краю ряд обрезан ровно."""
    d = 1 / rows
    for j in range(rows):
        x = -.5; k = 0; w = 1 / cols
        cuts = [-.5] + [-.5 + w * (i + (.5 if off and j % 2 else 0)) for i in range(1 if not (off and j % 2) else 0, cols)] + [.5]
        for a, b in zip(cuts, cuts[1:]):
            if b - a < .02 or R.random() < skip: continue
            z = h * R.uniform(.7, 1.1); y0, y1 = -.5 + j * d + gap / 2, -.5 + (j + 1) * d - gap / 2; a += gap / 2; b -= gap / 2; i = .008
            m.poly(R.choice(c), [(a, y0, 0), (b, y0, 0), (b, y1, 0), (a, y1, 0), (a + i, y0 + i, z), (b - i, y0 + i, z), (b - i, y1 - i, z), (a + i, y1 - i, z)], [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], jitter=.05)


@thing('ground2', ground=False)
def _(m): tile(m, '#b7a27a', 2, n=2); pavers(m, 4, 4, ['#dccba6', '#d2bf98', '#e4d6b6'], .02, .014, off=True)


@thing('ground3', ground=False)
def _(m):
    tile(m, '#6f7f4a', 3, n=2); pavers(m, 7, 6, ['#a09a89', '#938d7c', '#aca695'], .026, .018, off=True, skip=.16)
    tuft(m, -.42, -.36, 'leaf', .8); tuft(m, .4, .3, 'leaf', .8)


@thing('ground4', ground=False)
def _(m):
    tile(m, '#4d423c', 4, n=2); pavers(m, 8, 6, ['#7d6f66', '#6f625b', '#897a70'], .02, .015, off=True)
    for y in (-.45, -.36): m.box('metal:metal', (1, .016, .024), at=(0, y, 0), bevel=0)


@thing('ground5', ground=False)
def _(m):
    tile(m, '#a9b3b4', 5, n=2); pavers(m, 2, 2, ['#c3cbcb', '#bac3c4', '#cbd2d1'], .01, .005)
    for i in range(4): m.box('#f0ede2', (.12, .025, .003), at=(-.375 + i * .25, -.455, .005), bevel=0)


# --- задняя стенка галереи: 1×0.42, лицом на -Y -----------------------------------------
def wallface(m, era, tone, nx=7, nz=4, bump=.05):
    """Земляная стенка. Боковые края одинаковы у всех кусков, поэтому соседи сходятся."""
    edge = [0, -.018, -.008, -.022, 0]; g = {}
    for j in range(nz + 1):
        for i in range(nx + 1): g[i, j] = len(g)
    v = [(-.5 + i / nx + (0 if i in (0, nx) else R.uniform(-.03, .03)), (edge[j] if i in (0, nx) else -R.uniform(0, bump)), .42 * j / nz + (0 if j in (0, nz) or i in (0, nx) else R.uniform(-.02, .02))) for j in range(nz + 1) for i in range(nx + 1)]
    f = []
    for j in range(nz):
        for i in range(nx):
            a, b, c, d = g[i, j], g[i + 1, j], g[i + 1, j + 1], g[i, j + 1]; f += [(a, b, c), (a, c, d)] if R.random() < .5 else [(a, b, d), (b, c, d)]
    m.poly(SOIL[era], v, f, jitter=.09, toward=(0, -1, 0))
    m.poly(tone, [(-.5, 0, 0), (.5, 0, 0), (.5, .1, 0), (-.5, .1, 0), (-.5, 0, .42), (.5, 0, .42), (.5, .1, .42), (-.5, .1, .42)], [(0, 1, 2, 3), (4, 5, 6, 7), (1, 2, 6, 5), (3, 0, 4, 7), (2, 3, 7, 6)], jitter=.02)


def stud(m, c, x, z, s, sq=.75):
    """Камень торчит из стенки."""
    with m.move((x, .012, z), tilt=(90, 0)): rock(m, c, (s, s * sq, .075), sides=6, rough=.18)


def root(m, x, z, l, c='#7a563a', k=1):
    tube(m, c, [(x, .01, z), (x + .02 * k, -.045, z - l * .35), (x - .015 * k, -.04, z - l * .7), (x + .03 * k, -.03, z - l)], [.013, .011, .008, 0], 4)


def bone_(m, x, z, l, r=25):
    with m.move((x, -.045, z), tilt=(0, r)):
        tube(m, 'bone', [(-l / 2, 0, 0), (l / 2, 0, 0)], .014, 5); [m.ball('bone', .02, at=(s * l / 2, 0, q), sides=5, rows=3) for s in (-1, 1) for q in (-.013, .013)]


@thing('soil1', ground=False)
def _(m):
    wallface(m, 1, '#3d2c24')
    for x, z, s in ((-.33, .1, .15), (.37, .3, .12), (.12, .07, .1), (-.08, .33, .08)): stud(m, '#6f6259', x, z, s)
    bone_(m, -.2, .27, .17, 20); skull(m, (.22, -.02, .14), .1, 12); tusk(m, (.3, -.03, .1), (.44, -.05, .26), .0, .02, (.05, 0, 0)); tube(m, '#c4512d', [(-.42, -.04, .3), (-.34, -.05, .32), (-.26, -.05, .3)], .012, 4)


@thing('soil2', ground=False)
def _(m):
    wallface(m, 2, '#b9a279', bump=.035)
    for x, z, w in ((-.36, .3, .2), (-.12, .3, .2), (-.25, .2, .22), (.34, .08, .2)): m.box('marbleDark', (w, .06, .085), at=(x, -.02, z - .04), bevel=.008)
    with m.move((.12, -.03, .2), tilt=(0, 72)): m.lathe('marble', [(.05, -.1), (.045, .1)], 8); m.box('marble', (.12, .12, .025), at=(0, 0, .1), bevel=0)
    amphora(m, .17, (.37, -.02, .2), 'terra', (0, 20)); [m.poly('terra', [(x, -.055, z), (x + .05, -.055, z + .012), (x + .03, -.055, z + .05), (x, .0, z)], [(0, 1, 2), (0, 2, 3), (1, 3, 2), (0, 3, 1)]) for x, z in ((-.05, .07), (-.36, .07), (.22, .06))]


@thing('soil3', ground=False)
def _(m):
    wallface(m, 3, '#5b5b45')
    for x, z, s in ((-.38, .1, .14), (-.23, .08, .13), (-.31, .2, .12), (.4, .32, .11), (.06, .1, .1)): stud(m, '#a39d8c', x, z, s, .8)
    root(m, -.12, .41, .26, k=1); root(m, .2, .41, .2, k=-1); root(m, .24, .41, .3, k=1)
    with m.move((.2, -.05, .14), tilt=(0, 65)): m.box('metal:metal', (.028, .014, .2), at=(0, 0, 0), bevel=0); m.box('metal:brass', (.09, .02, .02), at=(0, 0, 0), bevel=0); m.box('wood', (.02, .02, .06), at=(0, 0, -.06), bevel=0)
    m.cyl('metal:gold', .025, .012, at=(.38, -.045, .16), sides=8, tilt=(80, 0))


@thing('soil4', ground=False)
def _(m):
    wallface(m, 4, '#5f3423', bump=.035)
    for j in range(3):
        for i in range(3 - j % 2):
            if (i, j) != (2, 2): m.box(R.choice(('brick', 'brickDark', '#b8674c')), (.105, .05, .048), at=(-.36 + i * .115 + (j % 2) * .055, -.02, .2 + j * .056), bevel=0)
    tube(m, 'metal:copper', [(-.5, -.025, .1), (-.05, -.035, .1), (0, -.04, .14), (.02, -.03, .42)], .026, 6); tube(m, 'metal:iron', [(-.09, -.03, .1), (-.05, -.034, .1)], .038, 6)
    with m.move((.27, -.02, .2), tilt=(90, 0)): m.gear('metal:brass', .11, 9, .035)
    for x, z, s in ((.4, .07, .1), (.14, .06, .08), (.42, .34, .08)): stud(m, '#4b403b', x, z, s)


@thing('soil5', ground=False)
def _(m):
    wallface(m, 5, '#7d8a8e', bump=.03)
    for x, z, w in ((-.3, .28, .26), (.32, .12, .24)): m.box('concrete', (w, .06, .1), at=(x, -.02, z), bevel=.006, tilt=(0, 6))
    for x, y in ((-.14, .3), (-.14, .34), (.17, .15)): tube(m, 'metal:iron', [(x, -.02, y), (x + .09, -.045, y + .01), (x + .13, -.05, y - .03)], .007, 4)
    tube(m, '#2f6fa8', [(-.5, -.03, .13), (-.2, -.045, .1), (.1, -.045, .16), (.5, -.03, .13)], .014, 5); tube(m, '#de4632', [(-.5, -.03, .09), (-.2, -.045, .07), (.1, -.045, .1), (.5, -.03, .09)], .012, 5)
    m.box('glow:teal', (.05, .02, .025), at=(.3, -.05, .3), bevel=0); m.box('#5d686c', (.12, .05, .09), at=(.3, -.02, .27), bevel=0)


@thing('edge', ground=False)
def _(m):
    n = 12; dz = [.045] + [R.uniform(.04, .098) for _ in range(n - 1)] + [.045]; top = [(-.5 + i / n, 0, .0) for i in range(n + 1)]; mid = [(-.5 + i / n, -.045 if 0 < i < n else -.035, -.012) for i in range(n + 1)]; low = [(-.5 + i / n, -.03, -d) for i, d in enumerate(dz)]; back = [(x, 0, z * .9) for x, _, z in low]
    for i in range(n): m.poly('grass' if i % 2 else 'leaf', [top[i], top[i + 1], mid[i + 1], mid[i], low[i + 1], low[i], back[i + 1], back[i]], [(0, 1, 2, 3), (3, 2, 4, 5), (5, 4, 6, 7)], toward=(0, -1, .3), jitter=.05)
    for i in range(5): x = -.4 + i * .2 + R.uniform(-.04, .04); m.poly('leafDark', [(x - .02, -.046, -.01), (x + .02, -.046, -.01), (x + R.uniform(-.01, .01), -.05, -R.uniform(.06, .1))], [(0, 1, 2)])


def cliffwall(name, seed_c):
    @thing(name, ground=False)
    def _(m):
        nx, nz = 7, 6; H = .9; edge = [-.03, -.05, -.02, -.055, -.03, -.05, 0]
        v = [(-.5 + i / nx + (0 if i in (0, nx) else R.uniform(-.04, .04)), edge[j] if i in (0, nx) else (0 if j == nz else -R.uniform(0, .14)), -H + H * j / nz + (0 if j in (0, nz) or i in (0, nx) else R.uniform(-.04, .04))) for j in range(nz + 1) for i in range(nx + 1)]; w = nx + 1; f = []
        for j in range(nz):
            for i in range(nx): a, b, c, d = j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i; f += [(a, b, c), (a, c, d)] if R.random() < .5 else [(a, b, d), (b, c, d)]
        m.poly(seed_c, v, f, jitter=.09, toward=(0, -1, .1)); m.poly('#5d5750', [(-.5, 0, 0), (.5, 0, 0), (.5, .1, 0), (-.5, .1, 0)], [(0, 1, 2, 3)], toward=(0, 0, 1))
        for x, z, s, h in seed_r[name]: rock(m, R.choice(('#8a8278', '#787067')), (s, s * .7, h), at=(x, -.03, z), sides=6)
        for x, z in seed_g[name]: m.ball('leafDark', .05, at=(x, -.1, z), sides=6, rows=3, squash=.6)


seed_r = {'rock1': ((-.3, -.88, .3, .3), (.05, -.6, .26, .26), (.36, -.9, .24, .4)), 'rock2': ((.25, -.9, .34, .36), (-.2, -.45, .28, .24), (-.38, -.9, .22, .24)), 'rock3': ((-.12, -.9, .36, .42), (.33, -.55, .24, .3))}
seed_g = {'rock1': ((.3, -.12),), 'rock2': ((-.2, -.2), (.3, -.52)), 'rock3': ((.3, -.24),)}
for n_, c_ in (('rock1', '#7f776d'), ('rock2', '#7f776d'), ('rock3', '#7f776d')): cliffwall(n_, c_)


# --- рельеф: предметы по краям, середина свободна -----------------------------------------
@thing('spring')
def _(m):
    patch(m, '#7aa39a', .2, .012, at=(.3, -.34, 0), sides=10, squash=.6); m.cyl('water', .15, .016, at=(.31, -.35, 0), sides=10); tube(m, 'water', [(.38, -.3, .013), (.45, .0, .01), (.44, .3, .01), (.3, .44, .01)], [.04, .03, .028, .03], 5)
    for a in range(9): rock(m, 'boulder', (.08, .07, .055), at=(.31 + math.cos(a * .7) * .165, -.35 + math.sin(a * .7) * .12, 0), sides=5)
    rock(m, 'boulderDark', (.14, .12, .16), at=(.42, -.26, 0), sides=5); tube(m, 'glow:#a6e6f5', [(.4, -.3, .13), (.36, -.33, .1), (.34, -.35, .02)], [.018, .022, .03], 5)
    for x, y in ((.16, -.44), (.46, -.44), (.45, .16)): tuft(m, x, y, 'leaf', 1.6)


@thing('vein')
def _(m):
    for x, y, s, c in ((-.42, -.38, 1.2, 'metal:copper'), (-.32, -.45, .7, 'metal:gold'), (-.45, -.22, .7, 'metal:copper'), (.43, .4, 1.1, 'metal:copper'), (.44, .24, .6, 'metal:gold'), (.42, -.44, .8, 'metal:gold'), (-.43, .42, .8, 'metal:copper')):
        rock(m, 'boulderDark', (.13 * s, .11 * s, .05 * s), at=(x, y, 0), sides=5)
        for k in range(3): a = k * 2.1 + x * 9; tube(m, c, [(x, y, 0), (x + math.cos(a) * .02 * s, y + math.sin(a) * .02 * s, .09 * s), (x + math.cos(a) * .045 * s, y + math.sin(a) * .045 * s, .16 * s)], [.03 * s, .026 * s, 0], 5)


@thing('cave')
def _(m):
    m.poly('#1c1512', [(-.46, -.47, .006), (-.3, -.42, .006), (-.05, -.46, .006), (.2, -.41, .006), (.45, -.46, .006), (.3, -.38, .006), (.05, -.39, .006), (-.2, -.35, .006), (-.4, -.4, .006)], [tuple(range(9))], toward=(0, 0, 1)); m.poly('#1c1512', [(.45, -.46, .006), (.38, -.2, .006), (.46, .1, .006), (.4, .4, .006), (.44, .1, .006), (.42, -.2, .006), (.47, -.4, .006)], [tuple(range(7))], toward=(0, 0, 1))
    for x, y, s in ((-.46, -.34, .1), (-.2, -.46, .08), (.12, -.47, .09), (.46, -.36, .12), (.35, -.35, .07), (.46, .22, .09), (.37, .06, .06)): rock(m, 'boulderDark', (s, s * .8, s * .7), at=(x, y, 0), sides=5)
    with m.move((-.38, -.36, 0), rot=-25):   # устье пещеры в углу
        rock(m, '#6f675d', (.24, .2, .2), at=(0, .03, 0), sides=7, top=.7); face(m, '#1c1512', arch(.12, .13, 4), -.085); [rock(m, 'boulderDark', (.06, .07, .13), at=(q * .085, -.07, 0), sides=5) for q in (-1, 1)]; m.ball('glow:#8fd0ff', .012, at=(-.02, -.09, .06), sides=5, rows=3); m.ball('glow:#8fd0ff', .012, at=(.02, -.09, .06), sides=5, rows=3)
    m.ball('glow:#8fd0ff', .016, at=(.0, -.425, .012), sides=5, rows=3); m.ball('glow:#8fd0ff', .016, at=(.05, -.422, .012), sides=5, rows=3)


@thing('cliff')
def _(m):
    for x, y, w, d, h in ((-.44, .4, .2, .22, .4), (-.24, .45, .24, .14, .28), (.0, .46, .2, .12, .2), (-.46, .18, .14, .24, .24), (-.46, -.05, .1, .16, .13), (.2, .46, .16, .1, .13)): rock(m, R.choice(('#8f877b', '#7d756a')), (w, d, h), at=(x, y, 0), sides=6, top=.75)
    m.ball('grass', .08, at=(-.43, .4, .39), sides=7, rows=3, squash=.4); m.ball('leafDark', .06, at=(-.24, .45, .27), sides=6, rows=3, squash=.5); m.tree(at=(-.44, .4, .38), r=.05, height=.2, kind='pine')


@thing('bog')
def _(m):
    for x, y, r in ((.34, -.4, .13), (-.4, -.42, .1), (.43, .1, .09)): patch(m, '#4f6b52', r, .008, at=(x, y, 0), sides=9, squash=.7)
    for x, y in ((-.42, -.3), (-.28, -.46), (.18, -.46), (.46, -.26), (.45, .25), (-.45, .05)): m.ball('#6d8040', .055, at=(x, y, .0), sides=6, rows=3, squash=.7); tuft(m, x, y, 'leaf', 1.4)
    for x, y, h in ((.42, -.42, .22), (.37, -.45, .17), (.46, -.38, .18), (-.46, -.44, .2), (-.41, -.47, .15), (.47, .06, .19), (.45, .14, .15)): m.cyl('leafDark', .006, h, at=(x, y, 0), sides=3); m.cyl('#6b4226', .014, .055, at=(x, y, h - .02), sides=5)


@thing('shore')
def _(m):
    m.poly('#e2c98f', [(-.5, -.5, .008), (.5, -.5, .008), (.5, -.3, .008), (.2, -.36, .008), (-.1, -.32, .008), (-.5, -.36, .008)], [tuple(range(6))], toward=(0, 0, 1)); m.poly('water', [(-.5, -.5, .012), (.5, -.5, .012), (.5, -.44, .012), (.1, -.46, .012), (-.3, -.43, .012), (-.5, -.45, .012)], [tuple(range(6))], toward=(0, 0, 1))
    with m.move((.3, -.4, .012), rot=14):
        O = [(-.15, 0), (-.1, -.05), (.06, -.05), (.17, 0), (.06, .05), (-.1, .05)]; n = 6; v = [(x * .8, y * .7, 0) for x, y in O] + [(x, y, .06 + abs(x) * .15) for x, y in O] + [(x * .85, y * .7, .055 + abs(x) * .12) for x, y in O] + [(x * .7, y * .5, .02) for x, y in O]
        m.poly('wood', v, [(i + n * r, (i + 1) % n + n * r, (i + 1) % n + n * (r + 1), i + n * (r + 1)) for r in range(3) for i in range(n)] + [tuple(range(n)), tuple(range(3 * n, 4 * n))]); m.box('woodDark', (.03, .08, .01), at=(-.02, 0, .045), bevel=0); pole(m, (-.1, .06, .05), (.12, .08, .07), .008, 'woodDark')
    shell_ = [(.0, 0), (.03, .01), (.02, .03), (-.02, .03), (-.03, .01)]
    for x, y in ((-.35, -.4), (-.12, -.39)): m.ball('bone', .022, at=(x, y, .01), sides=6, rows=3, squash=.5)
    rock(m, 'boulder', (.09, .07, .06), at=(-.44, -.36, 0), sides=5)


@thing('crater')
def _(m):
    for i in range(14):
        a = 2 * math.pi * i / 14; s = R.uniform(.1, .15); rock(m, R.choice(('#6b5a4c', '#5a4c42', '#776655')), (s * 1.3, s * .8, s * .55), at=(max(-.45, min(.45, math.cos(a) * .52)), max(-.45, min(.45, math.sin(a) * .52)), 0), rot=math.degrees(a) + 90, sides=5)
    for x, y, s in ((-.43, -.4, 1.2), (.44, -.28, .7), (.4, .43, .9)): 
        for k in range(3): a = k * 2.1; tube(m, 'metal:#5f8fd0', [(x, y, .02), (x + math.cos(a) * .025 * s, y + math.sin(a) * .025 * s, .1 * s), (x + math.cos(a) * .05 * s, y + math.sin(a) * .05 * s, .15 * s)], [.035 * s, .03 * s, 0], 4)
        m.ball('glow:#7fc4ff', .02 * s, at=(x + .02, y - .05 * s, .05), sides=5, rows=3)


# --- дела эпох ------------------------------------------------------------------------
@thing('wall')
def _(m):
    m.box('castle', (1, .1, .27), bevel=0); m.box('castleDark', (1, .14, .05), bevel=0); m.box('castleDark', (1, .14, .03), at=(0, 0, .245), bevel=0)
    for i in range(6): m.box('castle', (.1, .14, .065), at=(-.5 + (i + .5) / 6, 0, .275), bevel=0)
    for i in range(9): s = -1 if i % 2 else 1; x, z = -.44 + (i % 5) * .21, .08 + (i % 3) * .055; m.box(R.choice(('castleDark', '#c4bfae')), (.09, .104, .035), at=(x, 0, z), bevel=0)


@thing('wallTower')
def _(m):
    m.box('castle', (.2, .2, .41), bevel=.006); m.box('castleDark', (.23, .23, .05), bevel=0); m.box('castleDark', (.24, .24, .04), at=(0, 0, .4), bevel=0); merlons(m, .24, .24, .44, 3, .055, .06)
    win(m, (0, -.1, .2), (.035, .08), arched=True, frame='castleDark')


@thing('station')
def _(m):
    m.box('stoneDark', (.96, .1, .035), at=(0, -.44, 0), bevel=0); m.box('yellow', (.96, .014, .004), at=(0, -.392, .035), bevel=0)
    pts = [(-.445, -.38), (-.445, .4), (-.4, .445), (.4, .445), (.445, .4), (.445, -.38)]
    for a, b in zip(pts, pts[1:]):
        a, b = Vector((*a, .0)), Vector((*b, .0)); d = b - a; k = max(1, round(d.length / .11)); nrm = Vector((-d.y, d.x, 0)).normalized()
        for i in range(k): p = a.lerp(b, (i + .5) / k); m.beam('woodDark', p - nrm * .05 + Vector((0, 0, .01)), p + nrm * .05 + Vector((0, 0, .01)), .022, bevel=0)
        for q in (-.026, .026): m.beam('metal:metal', a + nrm * q + Vector((0, 0, .03)), b + nrm * q + Vector((0, 0, .03)), .012, bevel=0)
    for x in (-.42, .42): m.cyl('metal:iron', .01, .2, at=(x, -.46, .03), sides=5); m.ball('glow:glow', .025, at=(x, -.46, .24), sides=6, rows=3)
    m.box('green4', (.16, .012, .05), at=(.2, -.47, .14), bevel=0); [m.cyl('metal:iron', .006, .12, at=(x, -.47, .03), sides=4) for x in (.14, .26)]; m.box('wood', (.12, .035, .02), at=(-.15, -.45, .055), bevel=0); m.box('metal:iron', (.1, .02, .02), at=(-.15, -.45, .035), bevel=0)


@thing('shaft')
def _(m):
    x, y = .3, .42; m.box('dark', (.16, .1, .02), at=(x, y, 0), bevel=0); W = 'woodDark'
    for a, b in ((-1, -1), (1, -1), (-1, 1), (1, 1)): m.beam('wood', (x + a * .1, y + b * .05, 0), (x + a * .045, y + b * .03, .5), .026, bevel=0)
    for z in (.18, .36): m.box(W, (.17 - z * .1, .09, .018), at=(x, y, z), bevel=0)
    m.beam('wood', (x - .28, y, 0), (x - .04, y, .48), .024, bevel=0); m.box(W, (.13, .1, .025), at=(x, y, .49), bevel=0)
    with m.move((x, y, .57)): hoop(m, 'metal:iron', .06, .018, .025, sides=10); [m.beam('metal:iron', (-math.cos(a) * .06, 0, -math.sin(a) * .06), (math.cos(a) * .06, 0, math.sin(a) * .06), .01, bevel=0) for a in (0, 1.05, 2.1)]
    m.beam('metal:iron', (x, y, .5), (x, y, .02), .008, bevel=0); m.beam('metal:iron', (x - .06, y, .57), (x - .33, y, .08), .007, bevel=0); m.lathe('wood', [(.045, -.05), (.045, .05)], 7, at=(x - .33, y, .07), tilt=(90, 0)); m.ball('glow:glow', .02, at=(x + .08, y - .06, .3), sides=5, rows=3)
    for px, py, s in ((.45, .33, .06), (.46, .42, .05), (.4, .34, .045)): rock(m, 'boulderDark', (s * 1.3, s * 1.2, s), at=(px, py, 0), sides=5)


@thing('scaffold')
def _(m):
    e = .455; P = [(-e, -e), (0, -e), (e, -e), (e, 0), (e, e), (0, e), (-e, e), (-e, 0)]
    for x, y in P: pole(m, (x, y, 0), (x, y, .52), .012, 'wood')
    for i in range(8):
        a, b = P[i], P[(i + 1) % 8]
        for z in (.2, .42): m.beam('wood', (*a, z), (*b, z), .014, bevel=0)
        if i in (0, 3, 6): m.beam('woodDark', (*a, .02), (*b, .42), .011, bevel=0)
    m.box('wood', (.5, .07, .012), at=(.22, -e, .43), bevel=0); m.box('wood', (.07, .5, .012), at=(-e, .2, .43), bevel=0); m.box('wood', (.07, .46, .012), at=(e, .22, .21), bevel=0)
    for q in (0, .035): m.beam('woodDark', (-.2 + q, -.475, 0), (-.2 + q, -.462, .44), .01, bevel=0)
    for i in range(5): m.box('woodDark', (.045, .01, .01), at=(-.182, -.47, .06 + i * .08), bevel=0)
    m.box('cloth', (.05, .05, .05), at=(.3, -e, .442), bevel=0); m.box('brick', (.06, .04, .03), at=(.16, -e, .442), bevel=0)


@thing('capsule')
def _(m):
  with m.move((.13, .15, 0), scale=1.38):
    m.cyl('concreteDark', .08, .025, at=(-.34, -.4, 0), sides=10); m.lathe('metal:#e8edf0', [(.045, .025), (.055, .05), (.055, .17), (.045, .2), (.02, .215)], 10, at=(-.34, -.4, 0)); m.lathe('glow:ice', [(.0565, .1), (.058, .105), (.058, .13), (.0565, .135)], 10, at=(-.34, -.4, 0), open=True); m.lathe('metal:gold', [(.056, .06), (.059, .07), (.056, .08)], 10, at=(-.34, -.4, 0), open=True); m.ball('metal:gold', .018, at=(-.34, -.4, .225), sides=6, rows=3)


# --- набег ------------------------------------------------------------------------------
@thing('raidFlag')
def _(m):
    pole(m, (0, 0, 0), (0, 0, .62), .014); v = [(0, 0, .32), (.1, -.03, .33), (.2, .02, .31), (.3, -.02, .35), (.27, -.02, .44), (.31, -.02, .56), (.2, .02, .58), (.1, -.03, .57), (0, 0, .6)]; w = [(x, y + .01, z) for x, y, z in v]
    m.poly('#26222a', v, [(0, 1, 7, 8), (1, 2, 6, 7), (2, 3, 4), (2, 4, 5, 6)], toward=(0, -1, 0), jitter=.08); m.poly('#26222a', w, [(0, 1, 7, 8), (1, 2, 6, 7), (2, 3, 4), (2, 4, 5, 6)], toward=(0, 1, 0), jitter=.08)
    with m.move((.12, -.02, .4)): mini(m, 0, 0, 0, .11)
    for q in (-1, 1): m.beam('red', (.12 - q * .06, -.045, .37), (.12 + q * .06, -.045, .42), .012, bevel=0)
    m.lathe('metal:iron', [(.018, .61), (0, .7)], 4); [rock(m, 'boulderDark', (.06, .05, .04), at=(math.cos(a) * .045, math.sin(a) * .045, 0), sides=5) for a in (0, 2.1, 4.2)]


@thing('ram')
def _(m):
    for x in (-.13, .13):
        m.box('wood', (.03, .5, .035), at=(x, 0, .06), bevel=0)
        for y in (-.17, .17): m.beam('wood', (x, y, .06), (x * .12, y, .36), .026, bevel=0); m.lathe('woodDark', [(.062, 0), (.062, .025)], 9, at=(x + (.018 if x > 0 else -.043), y, .062), tilt=(0, 90)); m.lathe('metal:iron', [(.02, 0), (.02, .035)], 6, at=(x + (.018 if x > 0 else -.053), y, .062), tilt=(0, 90))
    m.beam('woodDark', (0, -.2, .36), (0, .2, .36), .03, bevel=0); m.gable('hideDark', (.46, .32, .16), at=(0, 0, .24), rot=90, thick=.02); tube(m, 'wood', [(0, -.3, .16), (0, .24, .16)], .045, 7)
    with m.part('head'): tube(m, 'metal:iron', [(0, -.27, .16), (0, -.32, .16), (0, -.38, .16)], [.06, .065, .04], 7); [tusk(m, (q * .04, -.34, .18), (q * .1, -.37, .24), .0, .018, (q * .05, .02, -.02), 'metal:metal', 4) for q in (-1, 1)]


@thing('ash')
def _(m):
    for x, y, r, h in ((0, 0, .22, .08), (.22, -.12, .13, .05), (-.2, .14, .15, .055), (-.17, -.18, .1, .035), (.15, .2, .12, .04)): m.lathe(R.choice(('#6d6660', '#5c5650', '#7b746d')), [(r, 0), (r * .6, h * .7), (0, h)], 8, at=(x, y, 0), jitter=.1)
    for a, b in (((-.12, -.05, .06), (.12, .06, .12)), ((.1, -.1, .05), (.02, .12, .13)), ((-.22, .05, .02), (-.1, .2, .08))): pole(m, a, b, .018, '#26201e', 5)
    for x, y, z in ((.03, -.07, .062), (-.06, -.03, .07), (.2, -.14, .045)): m.ball('glow:fire', .014, at=(x, y, z), sides=5, rows=3)


# --- мелочь на пустых участках, до 200 треугольников ---------------------------------------
def prism(m, c, w, d, h, z, rot=0): m.extrude(c, [(-w / 2, 0), (w / 2, 0), (0, h)], d, at=(0, 0, z), rot=rot)


@thing('deco1a')
def _(m): m.tree(at=(-.08, .05, 0), r=.13, height=.5, kind='pine'); m.tree(at=(.14, -.06, 0), r=.09, height=.34, kind='pine'); rock(m, 'boulder', (.1, .08, .07), at=(-.02, -.14, 0), sides=5)
@thing('deco1b')
def _(m): tent(m, .16, .26, poles=3, sides=6); rock(m, 'boulder', (.07, .06, .05), at=(.18, -.1, 0), sides=5)
@thing('deco1c')
def _(m): tube(m, 'woodDark', [(-.16, 0, .05), (.16, .02, .05)], .045, 6); tube(m, 'woodDark', [(.02, 0, .08), (.05, .02, .16)], [.018, .012], 4); m.ball('leaf', .04, at=(-.08, 0, .1), sides=6, rows=3, squash=.6); [m.cyl('bone', .01, .035, at=(x, -.09, 0), sides=5) for x in (-.05, .02)]; [m.cone('ochre', .025, .025, at=(x, -.09, .035), sides=6) for x in (-.05, .02)]
@thing('deco2a')
def _(m): [m.tree(at=(x, y, 0), r=.13, height=h, kind='cypress') for x, y, h in ((-.12, .03, .5), (.03, .08, .42), (.14, -.05, .34))]
@thing('deco2b')
def _(m): m.box('plaster2', (.26, .2, .15), bevel=0); prism(m, 'tile', .28, .32, .1, .15, 90); face(m, 'dark', [(-.03, 0), (.03, 0), (.03, .1), (-.03, .1)], -.102, (.05, 0, 0)); win(m, (-.07, -.1, .06), (.04, .05), frame='marble'); amphora(m, .09, (.18, -.1, 0), sides=5)
@thing('deco2c')
def _(m): column(m, .3, .035, (0, 0, 0)); m.ball('metal:gold', .045, at=(0, 0, .34), sides=7, rows=4); m.box('marbleDark', (.16, .16, .03), bevel=0)
@thing('deco3a')
def _(m): m.tree(r=.15, height=.42)
@thing('deco3b')
def _(m): m.box('plaster', (.2, .22, .14), bevel=0); [m.box('timber', (.02, .02, .14), at=(x, -.11, 0), bevel=0) for x in (-.1, .1)]; prism(m, 'thatch', .28, .3, .19, .14); win(m, (.045, -.11, .05), (.04, .05), frame='timber'); face(m, 'timber', [(-.07, 0), (-.02, 0), (-.02, .09), (-.07, .09)], -.113)
@thing('deco3c')
def _(m): m.box('wood', (.2, .13, .05), at=(0, 0, .07), bevel=0); m.lathe('thatch', [(.1, .12), (.07, .19), (0, .22)], 7); [hoop(m, 'woodDark', .045, .018, .02, at=(x, y, .063), sides=7) for x in (-.05,) for y in (-.08, .08)]; [pole(m, (.1, y, .09), (.24, y * .7, .03), .009, 'wood') for y in (-.05, .05)]
@thing('deco4a')
def _(m): m.cyl('metal:iron', .035, .04, sides=6); m.cyl('metal:iron', .012, .34, sides=5); m.lathe('glow:glow', [(.02, .34), (.035, .4), (.03, .41)], 6); m.cone('metal:iron', .045, .035, at=(0, 0, .41), sides=6)
@thing('deco4b')
def _(m): hall(m, (.24, .2, .24)); prism(m, 'roof4', .26, .28, .12, .24, 90); wins(m, 2, -.06, .06, -.1, .13, (.04, .06), frame='cream'); face(m, 'woodDark', [(-.03, 0), (.03, 0), (.03, .1), (-.03, .1)], -.117); m.box('brickDark', (.05, .05, .12), at=(.08, .03, .28), bevel=0)
@thing('deco4c')
def _(m): m.box('metal:iron', (.2, .13, .08), at=(0, 0, .05), bevel=0, taper=1.15); [rock(m, '#38302e', (.09, .08, .05), at=(x, 0, .12), sides=5) for x in (-.045, .045)]; [m.lathe('dark', [(.03, 0), (.03, .015)], 7, at=(x, y, .035), tilt=(90, 0)) for x in (-.06, .06) for y in (-.06, .075)]; [m.box('metal:metal', (.34, .012, .012), at=(0, y, 0), bevel=0) for y in (-.05, .05)]
@thing('deco5a')
def _(m): m.box('red', (.12, .26, .06), at=(0, 0, .03), bevel=0); m.box('glassDark', (.1, .13, .05), at=(0, .02, .09), bevel=0, taper=.8); m.box('red', (.07, .09, .008), at=(0, .02, .14), bevel=0); [m.lathe('dark', [(.028, 0), (.028, .02)], 7, at=(x, y, .03), tilt=(0, 90)) for x in (-.07, .05) for y in (-.08, .08)]; [m.box('glow:glow', (.025, .01, .02), at=(x, -.131, .05), bevel=0) for x in (-.04, .04)]
@thing('deco5b')
def _(m): m.box('concrete', (.2, .18, .34), bevel=0); [m.poly('glow:glow' if (i + f) % 3 else 'glassDark', [(x - .025, -.092, z), (x + .025, -.092, z), (x + .025, -.092, z + .045), (x - .025, -.092, z + .045)], [(0, 1, 2, 3)]) for f, z in enumerate((.04, .115, .19, .265)) for i, x in enumerate((-.06, 0, .06))]; m.box('teal', (.22, .2, .02), at=(0, 0, .34), bevel=0); m.cyl('metal:iron', .006, .1, at=(.05, .04, .36), sides=4)
@thing('deco5c')
def _(m): m.cyl('metal:steel', .012, .36, sides=5); m.beam('metal:steel', (0, 0, .36), (.1, -.02, .39), .014, bevel=0); m.box('glow:#fff0c8', (.07, .03, .014), at=(.1, -.02, .375), bevel=0); m.lathe('concrete', [(.07, 0), (.08, .06), (.06, .06)], 7, at=(-.1, 0, 0)); m.ball('leaf', .07, at=(-.1, 0, .1), sides=6, rows=4)


# --- дали: крупные, стоят на горизонте ----------------------------------------------------
@thing('volcano', ground=False)
def _(m):
    n = 14; rows = []; C = ('#6d5a55', '#5e4c49', '#7a655c')
    for r, z in ((2.2, 0), (1.45, .5), (.85, 1.1), (.42, 1.7), (.34, 1.66), (.26, 1.5)): rows.append([(math.cos(2 * math.pi * i / n) * r * R.uniform(.9, 1.1), math.sin(2 * math.pi * i / n) * r * R.uniform(.9, 1.1), z + (R.uniform(-.05, .05) if z else 0)) for i in range(n)])
    for a, b in zip(rows, rows[1:]):
        for i in range(n): j = (i + 1) % n; m.poly(R.choice(C), [a[i], a[j], b[j], b[i]], [(0, 1, 2, 3)], toward=(a[i][0] + a[j][0], a[i][1] + a[j][1], 1.5) if a is not rows[4] and a is not rows[3] else (0, 0, 1))
    m.cyl('glow:fire', .29, .02, at=(0, 0, 1.52), sides=10)
    for a, l in ((-1.75, 1.0), (-1.2, .62), (-2.3, .5)):
        pts = [(math.cos(a) * r, math.sin(a) * r, z) for r, z in ((.36, 1.72), (.5, 1.62), (.92, 1.12), (1.5, .55))]; tube(m, 'glow:fire', [pts[0], pts[1], Vector(pts[1]).lerp(Vector(pts[3]), l * .5), Vector(pts[1]).lerp(Vector(pts[3]), l)], [.07, .08, .07, .0], 5)


@thing('mountain', ground=False)
def _(m):
    for x, y, r, h, c in ((0, 0, 1.4, 1.5, '#7f8f8c'), (-.95, .2, 1.0, 1.0, '#73847f'), (1.0, .1, 1.1, .85, '#88978f')):
        n = 9; k = [R.uniform(.85, 1.15) for _ in range(n)]; ring = lambda q, z: [(x + math.cos(2 * math.pi * i / n) * r * q * k[i], y + math.sin(2 * math.pi * i / n) * r * q * k[i], z + (R.uniform(-.06, .06) if z else 0)) for i in range(n)]
        a, b, d = ring(1, 0), ring(.6, h * .42), ring(.27, h * .74); P = (x, y, h)
        for i in range(n):
            j = (i + 1) % n; o = (math.cos(2 * math.pi * (i + .5) / n), math.sin(2 * math.pi * (i + .5) / n), .6); m.poly('#64804f', [a[i], a[j], b[j], b[i]], [(0, 1, 2, 3)], toward=o, jitter=.08); m.poly(c, [b[i], b[j], d[j], d[i]], [(0, 1, 2, 3)], toward=o, jitter=.08); m.poly('#eef0ec' if h > .9 else c, [d[i], d[j], P], [(0, 1, 2)], toward=o, jitter=.04)


@thing('tree1')
def _(m): m.tree(r=.2, height=.6)
@thing('tree2')
def _(m): m.tree(r=.18, height=.62, kind='pine')


@thing('bridge', ground=False)
def _(m):
    """Пролёт виадука: длина 2 вдоль X, полотно на высоте 0.8, стыкуется сам с собой."""
    arcade(m, '#b5a78e', 2, .72, .2, 2, .72, .9, seg=7, jitter=.04); m.box('#978a74', (2, .26, .06), at=(0, 0, .72), bevel=0)
    for s in (-1, 1): m.box('#b5a78e', (2, .03, .05), at=(0, s * .115, .78), bevel=0)
    for x in (-1, 0, 1): m.box('#978a74', (.18 if x == 0 else .09, .25, .1), at=(x if x == 0 else x * .955, 0, 0), bevel=0)
    for i in range(14): m.box('woodDark', (.035, .15, .012), at=(-.93 + i * .143, 0, .78), bevel=0)
    for s in (-1, 1): m.box('metal:metal', (2, .014, .016), at=(0, s * .045, .792), bevel=0)


@thing('train')
def _(m):
    """Паровоз и два вагона лицом на +X, длина около 1.1, низ колёс на нуле."""
    G = '#3f7d63'
    with m.move((.36, 0, 0)):
        m.box('dark', (.36, .12, .03), at=(0, 0, .05), bevel=0); tube(m, G, [(-.04, 0, .13), (.17, 0, .13)], .055, 8); m.box(G, (.12, .13, .15), at=(-.1, 0, .07), bevel=0); m.box('red', (.15, .15, .02), at=(-.1, 0, .22), bevel=0); m.lathe('dark', [(.02, .17), (.02, .23), (.035, .27)], 7, at=(.13, 0, 0)); m.lathe('metal:brass', [(.025, .17), (.02, .2), (0, .22)], 6, at=(.04, 0, 0)); m.ball('glow:glow', .02, at=(.18, 0, .15), sides=5, rows=3); m.poly('red', [(.18, -.06, .02), (.18, .06, .02), (.25, 0, .02), (.18, -.06, .07), (.18, .06, .07)], [(0, 3, 2), (1, 2, 4), (2, 3, 4), (0, 2, 1), (0, 1, 4, 3)])
    for k in (0, 1):
        with m.move((-.06 - k * .34, 0, 0)): m.box('dark', (.3, .11, .02), at=(0, 0, .05), bevel=0); m.box('bordeaux' if k == 0 else '#6b5a4c', (.28, .13, .1), at=(0, 0, .07), bevel=0); (m.box('cream', (.3, .15, .015), at=(0, 0, .19), bevel=0), m.box('bordeaux', (.28, .13, .03), at=(0, 0, .165), bevel=0), [m.box('glow:glow', (.04, .136, .035), at=(x, 0, .12), bevel=0) for x in (-.09, 0, .09)]) if k == 0 else [rock(m, '#38302e', (.12, .11, .06), at=(x, 0, .16), sides=5) for x in (-.07, .07)]
    for x in (.26, .36, .46, .03, -.15, -.31, -.49):
        for s in (-1, 1): m.lathe('red' if x > .2 else 'dark', [(.034, -.008), (.034, .008)], 7, at=(x, s * .06, .034), tilt=(90, 0))


finish('public/models/hill.glb', width=1.0)
