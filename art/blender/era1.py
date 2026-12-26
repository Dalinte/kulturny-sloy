import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *
begin(1)
BLUE = '#3f7f86'


@building('campfire', rubble=2, height=.3, stay=['stones'], fallen={'meat': dict(at=(.12, -.1), rot=35, sink=.03)}, drop=['logs'],
    extra=lambda m: ([rock(m, 'dark', (.2, .18, .06), at=(-.05, .02, .02)), pole(m, (-.2, -.08, .05), (.14, .12, .09), .032, 'dark', 5), pole(m, (-.16, .13, .05), (.1, -.1, .12), .028, 'dark', 5)]))
def _(m):
    patch(m, 'soil', .42)
    with m.part('stones'):
        for i, a in m.ring(10, .27): rock(m, 'boulder' if i % 3 else 'boulderDark', (.17, .13, random.uniform(.1, .15)), at=(0, 0, .01), sides=5)
    with m.part('logs'):
        for i, _a in m.ring(5, .13, 20): pole(m, (0, 0, .02), (0, .11, .3), .03, 'woodDark', 5)
    flame(m, (0, 0, .06), .72, .16)
    for x in (-.3, .3): pole(m, (x, 0, 0), (x, 0, .34), .02); pole(m, (x, 0, .32), (x - .05, 0, .42), .014); pole(m, (x, 0, .32), (x + .05, 0, .42), .014)
    with m.part('meat'):
        tube(m, 'woodDark', [(-.38, 0, .37), (.38, 0, .37)], .012, 4); tube(m, 'ochre', [(-.17, 0, .37), (-.12, 0, .37), (.1, 0, .37), (.16, 0, .37)], [.03, .075, .085, .035], 7)


def spear(m, a, b):
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); pole(m, a, b, .013); tube(m, 'flint', [b - d * .02, b + d * .03, b + d * .12], [.012, .03, 0], 4)


@building('huntersCamp', height=.26, stay=['tusks'], fallen={'spears': dict(at=(.25, -.24), rot=60, tilt=(78, 0), scale=.8, sink=.05)}, rubble=3)
def _(m):
    patch(m, 'soil', .43)
    tent(m, .31, .62, at=(-.08, .08, 0))
    with m.part('tusks'):
        for s in (-1, 1): tusk(m, (-.08 + s * .22, -.24, 0), (-.08 + s * .02, -.3, .52), 0, .042, (s * .12, -.03, 0))
    with m.part('spears'):
        for i in range(4):
            with m.move((.27, -.25, 0), rot=90 * i + 30): spear(m, (0, -.13, 0), (0, .05, .5))
    rock(m, 'boulder', (.12, .1, .08), at=(-.36, -.24, 0)); skull(m, (.3, .16, 0), .13, 40)


BEAST = [(-.5, .3), (-.42, 0), (-.34, 0), (-.3, .28), (.12, .26), (.16, 0), (.25, 0), (.27, .34), (.42, .26), (.55, .34), (.5, .5), (.62, .72), (.44, .62), (.34, .82), (.12, .76), (-.38, .6), (-.6, .42)]


def beast(m, paint, s, at, flip=1): face(m, paint, [(x * s * flip, z * s) for x, z in BEAST], 0, at)


@building('paintedCave', height=.33, amount=.2, rubble=5, stay=['art'], budget=380)
def _(m):
    hill = [(-.42, 0), (-.43, .22), (-.34, .44), (-.16, .56), (.06, .6), (.27, .5), (.4, .3), (.42, 0)]
    a = [(x + .14, z) for x, z in reversed(arch(.3, .34, 5))]
    with m.move((0, -.2, 0), tilt=(-14, 0)):
        m.extrude('boulder', hill + a, .22, at=(0, .1, 0), jitter=.05)
        with m.part('art'):
            m.extrude('boulder', [(-.4, .0), (-.4, .24), (-.3, .32), (-.05, .32), (-.02, 0)], .1, at=(0, .02, 0), jitter=.02)
            beast(m, 'ochre', .27, (-.215, -.034, .06)); beast(m, 'dark', .1, (-.31, -.034, .235), -1); beast(m, 'ochre', .1, (-.14, -.034, .24))
        beast(m, 'ochre', .24, (-.12, -.014, .345), -1); beast(m, 'dark', .17, (.2, -.014, .38))
        hoop(m, 'boulderDark', .15, .05, .08, at=(.14, 0, .19), sides=7, a0=0, a1=180)
    m.poly('dark', [(-.02, .06, 0), (.3, .06, 0), (.3, .1, .32), (-.02, .1, .32)], [(0, 1, 2, 3)])
    rock(m, 'boulder', (.8, .5, .52), at=(0, .16, 0), sides=8); rock(m, 'boulderDark', (.4, .34, .3), at=(-.22, .22, 0)); rock(m, 'boulderDark', (.2, .16, .13), at=(-.36, -.28, 0)); rock(m, 'boulder', (.14, .12, .1), at=(.38, -.28, 0))
    flame(m, (.14, -.1, .01), .2, .055)
    for x, y in ((-.2, .1), (.1, .14)): m.ball('leafDark', .08, at=(x, y, .56), sides=6, rows=3, squash=.6)


def mask(m, w, h, paint, beak):
    m.box(paint, (w, w * .9, h), bevel=.012)
    for s in (-1, 1): m.box('bone', (w * .3, .03, h * .26), at=(s * w * .25, -w * .46, h * .5), bevel=0); m.box('dark', (w * .13, .03, h * .15), at=(s * w * .25, -w * .48, h * .55), bevel=0)
    m.beam(beak, (0, -w * .4, h * .42), (0, -w * .85, h * .26), w * .24, bevel=0, taper=.4); m.box('ochre' if paint != 'ochre' else 'bone', (w * .62, .03, h * .12), at=(0, -w * .46, h * .08), bevel=0)


@building('totem', height=.12, fallen={'pole': dict(at=(0, -.05), rot=62, tilt=(-90, 0), scale=.72, sink=.05)}, drop=['wings'], rubble=4)
def _(m):
    patch(m, 'soil', .36)
    for i, _a in m.ring(7, .24): rock(m, 'boulder', (.13, .12, .1), sides=5)
    with m.part('pole'):
        m.cyl('woodDark', .11, .16, sides=8); z = .14
        for w, h, p, b in ((.26, .33, 'wood', 'ochre'), (.24, .31, 'ochre', 'bone'), (.23, .3, BLUE, 'gold')):
            with m.move((0, 0, z)): mask(m, w, h, p, b)
            z += h
        m.extrude('ochre', [(-.1, 0), (.1, 0), (.15, .16), (.05, .07), (0, .2), (-.05, .07), (-.15, .16)], .05, at=(0, 0, z))
    with m.part('wings'):
        for s in (-1, 1):
            for i, (l, c) in enumerate(((.33, BLUE), (.28, 'bone'), (.21, 'ochre'))): m.beam(c, (s * .1, .02, .98 - i * .075), (s * (.1 + l), .02, 1.08 - i * .085), .062, bevel=0)


def menhir(m, h, w=.1): rock(m, 'boulder', (w * 1.25, w * .95, h), sides=5, top=.85, rough=.08)


@building('stoneCircle', height=.3, stay=['keep'], drop=['lintel'], rubble=3, extra=lambda m: [rock(m, 'boulder', (.15, .34, .1), at=(-.22, -.24, 0), rot=60), rock(m, 'boulder', (.13, .3, .09), at=(.27, .1, 0), rot=-20)])
def _(m):
    patch(m, 'grass', .43, .015); n = 9
    for i, a in m.ring(n, .33):
        with m.part('keep' if i in (3, 6, 7) else 'st'): menhir(m, .37 if i not in (3, 6, 7) else .33, .11)
    for i in (0, 2, 4, 6):
        a, b = (math.radians(360 * (i + k) / n - 90) for k in (.0, 1.0))
        with m.part('lintel'): m.beam('boulderDark', (math.cos(a) * .36, math.sin(a) * .36, .4), (math.cos(b) * .36, math.sin(b) * .36, .4), .085, bevel=.012)
    with m.part('keep'): rock(m, 'boulderDark', (.3, .22, .12), at=(0, 0, 0), sides=7, top=.95); face(m, 'glow:glow', [(.06 * math.cos(q * 1.0472), .045 * math.sin(q * 1.0472)) for q in range(6)], 0) if False else m.cyl('glow:glow', .055, .012, at=(0, 0, .118), sides=7)


@building('flintWorkshop', height=.24, stay=['heap', 'bench'], drop=['roof'], rubble=2)
def _(m):
    patch(m, 'soil', .43)
    for x in (-.32, .26): pole(m, (x, -.12, 0), (x, -.12, .36), .024); pole(m, (x, .34, 0), (x, .34, .66), .026)
    with m.part('roof'):
        shed(m, 'hide', (.74, .62, .36), at=(-.03, .1, .33)); [shed(m, 'hideDark', (w, .62 * d, .36 * d), at=(x, .1 + y, .344 + (y + .31 - .31 * d) * .58), thick=.02) for x, y, w, d in ((-.2, -.1, .2, .5), (.12, .12, .26, .55))]
        for x in (-.36, .3): pole(m, (x, -.24, .345), (x, .44, .73), .016)
    with m.part('bench'):
        rock(m, 'boulder', (.42, .24, .17), at=(-.1, -.12, 0), sides=7, top=.95); m.box('flint', (.12, .05, .025), at=(-.16, -.14, .17), rot=25, bevel=0); tube(m, 'woodDark', [(-.02, -.18, .19), (.08, -.1, .19)], .012, 4); rock(m, 'boulderDark', (.08, .06, .05), at=(.07, -.1, .175), sides=5)
    with m.part('heap'):
        for i in range(11):
            a = i * 2.4; r = .035 * math.sqrt(i) * 1.15; h = .2 - r * 1.1
            tube(m, 'flint' if i % 3 else '#8a97a3', [(.28 + math.cos(a) * r, -.24 + math.sin(a) * r, 0), (.28 + math.cos(a) * r * 1.4, -.24 + math.sin(a) * r * 1.4, h * .6), (.28 + math.cos(a) * r * 1.5, -.24 + math.sin(a) * r * 1.5, h)], [.05, .04, 0], 4, jitter=.12)
    flame(m, (-.34, -.28, 0), .18, .05); [rock(m, 'boulderDark', (.06, .06, .05), at=(-.34 + math.cos(k) * .07, -.28 + math.sin(k) * .07, 0), sides=5) for k in (0, 1.5, 3, 4.6)]


def pot(m, s, at, paint='clay', band='bone'):
    with m.move(at, scale=s): m.lathe(paint, [(.28, 0), (.5, .4), (.44, .7), (.3, .85), (.38, 1)], 7); m.lathe(band, [(.5, .42), (.515, .5), (.48, .58)], 7)


@building('potteryPit', height=.3, stay=['pots'], fallen={'big': dict(at=(.26, .16), rot=30, tilt=(80, 0), scale=1)}, rubble=5, wedges=4, budget=300)
def _(m):
    patch(m, 'soil', .43)
    m.lathe('clay', [(.31, 0), (.32, .12), (.27, .3), (.17, .42), (.11, .45), (.12, .55), (.085, .55)], 10, at=(-.08, .1, 0)); m.cyl('dark', .08, .01, at=(-.08, .1, .545), sides=8)
    hoop(m, 'boulder', .11, .055, .12, at=(-.08, -.2, .06), sides=7, a0=-20, a1=200); face(m, 'glow:fire', [(x * 1.05, z) for x, z in arch(.23, .19)], -.225, (-.08, 0, 0)); face(m, 'glow:fireHot', arch(.13, .12), -.231, (-.08, 0, 0))
    for i, _a in m.ring(5, 0): pass
    puffs(m, (-.08, .1, .63), 3, .065, .11, (.04, 0))
    with m.part('pots'):
        for i, (s, p) in enumerate(((.15, 'clay'), (.12, 'ochre'), (.16, 'clay'), (.13, 'hide'))): pot(m, s, (-.31 + i * .17 + (.05 if i > 1 else 0), -.36, 0), p)
    with m.part('big'): pot(m, .24, (.31, -.08, 0), 'ochre')
    pot(m, .17, (.34, .16, 0), 'clay'); pole(m, (.24, .33, 0), (.4, .3, .02), .03)


@building('barterGlade', height=.3, stay=['goods'], drop=['top'], rubble=3)
def _(m):
    patch(m, 'grass', .43, .015)
    for x in (-.37, .37):
        for y in (-.08, .34): pole(m, (x, y, 0), (x * .95, y, .56 if y > 0 else .46), .02)
    with m.part('top'):
        cs = ['ochre', 'bone', BLUE, 'gold', 'ochre', 'bone', BLUE]; n = len(cs)
        for i, c in enumerate(cs):
            a, b = -.42 + .84 * i / n, -.42 + .84 * (i + 1) / n; sag = lambda x: -.09 * (1 - (x / .42) ** 2)
            for y0, z0, y1, z1 in ((-.16, .44, .12, .64), (.12, .64, .4, .5)):
                v = [(a, y0, z0 + sag(a)), (b, y0, z0 + sag(b)), (b, y1, z1 + sag(b)), (a, y1, z1 + sag(a))]; m.poly(c, v + [(x, y, z - .02) for x, y, z in v], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    for y, w in ((-.28, .62), (.08, .6)):
        tube(m, 'wood', [(-w / 2, y, .12), (w / 2, y, .12)], .085, 7); tube(m, 'hide', [(-w / 2 - .004, y, .12), (w / 2 + .004, y, .12)], .06, 7)
        for x in (-w * .33, w * .33): rock(m, 'boulderDark', (.1, .16, .06), at=(x, y, 0), sides=5)
    with m.part('goods'):
        pot(m, .12, (-.2, -.28, .19)); skull(m, (.0, -.28, .19), .1, 10); m.ball('gold', .035, at=(.13, -.28, .225), sides=6, rows=3); m.ball(BLUE, .03, at=(.21, -.26, .22), sides=6, rows=3)
    tube(m, 'hideDark', [(-.2, .08, .21), (.05, .08, .22)], .04, 6); flame(m, (.36, -.3, .0), .15, .04)


def shell(m, s, at=(0, 0, 0), rot=0, tilt=0, paint='#f4d2bd', rim='#e2937c', ribs=6):
    """Раковина-гребешок стоит на замке, веер вверх, лицом на -Y."""
    with m.move(at, rot, (tilt, 0), s):
        pts = []
        for i in range(ribs * 2 + 1):
            a = math.radians(170 - 160 * i / (ribs * 2)); r = 1 if i % 2 else .92; y = -.12 if i % 2 else 0; pts.append((math.cos(a) * r * .72, y, .1 + math.sin(a) * r))
        for i in range(ribs * 2):
            p, q = pts[i], pts[i + 1]; c = .8; mid = lambda v, k: (v[0] * k, v[1] - .16 * math.sin(math.pi * k), .1 + (v[2] - .1) * k)
            m.poly(paint, [(0, 0, 0), mid(p, c), mid(q, c)], [(0, 1, 2)], toward=(0, -1, .2)); m.poly(rim, [mid(p, c), mid(q, c), q, p], [(0, 1, 2, 3)], toward=(0, -1, .2))


@building('shellHut', height=.2, stay=['front'], fallen={'conch': dict(at=(.1, -.05), z=.04, rot=50, tilt=(75, 0), scale=1.1)}, drop=['shells'], rubble=3,
    extra=lambda m: [shell(m, .26, (-.24, .0, .02), 40, -50), shell(m, .22, (.27, .2, .02), -30, -40)])
def _(m):
    patch(m, 'sand', .43); m.lathe('bone', [(.3, 0), (.29, .26)], 9, at=(0, .04, 0))
    with m.part('shells'):
        n = 16; prof = ((.37, .2), (.33, .36), (.22, .5), (.09, .58))
        for i in range(n):   # крыша из одной огромной раковины: рёбра расходятся от макушки
            q = [[(math.cos(2 * math.pi * (i + k) / n) * r * (1.06 if k == .5 else .97), .04 + math.sin(2 * math.pi * (i + k) / n) * r * (1.06 if k == .5 else .97), z - (.03 if k == .5 and z < .3 else 0)) for k in (0, .5, 1)] for r, z in prof]
            m.poly('#f7ead7' if i % 2 else '#eeb39c', [v for row in q for v in row], [(3 * j + k, 3 * j + k + 1, 3 * j + k + 4, 3 * j + k + 3) for j in range(3) for k in range(2)], toward=(q[0][1][0], q[0][1][1] - .04, .25), jitter=.02)
        for a in (-68, 68): shell(m, .34, (math.sin(math.radians(a)) * .36, -math.cos(math.radians(a)) * .36 + .04, 0), a, -20, '#f7ead7', '#dd8e78')
    with m.part('conch'):
        for r, z, h, c in ((.12, .55, .1, '#f7ead7'), (.09, .64, .08, '#e79a83'), (.06, .71, .17, '#f7ead7')): m.lathe(c, [(r * .85, z), (r, z + h * .4), (r * .6 if h < .15 else 0, z + h)], 8, at=(0, .04, 0))
    with m.part('front'):
        face(m, 'dark', arch(.2, .23), -.296); face(m, 'glow:glow', arch(.15, .18), -.302)
        for s in (-1, 1): shell(m, .15, (s * .22, -.36, 0), s * -10, -30, '#f3e6d0')
    m.extrude('bone', arch(.25, .27), .1, at=(0, -.24, 0))


@building('barrow', height=.34, stay=['door'], drop=['crown'], amount=.25, rubble=4, extra=lambda m: [tusk(m, (-.1, .1, .22), (.2, .2, .3), .1, .03), skull(m, (-.26, -.32, 0), .12, -20)])
def _(m):
    m.lathe('grass', [(.43, 0), (.4, .1), (.31, .24), (.17, .34), (0, .38)], 11, at=(0, .03, 0), jitter=.06); m.lathe('leafDark', [(.44, 0), (.42, .055)], 11, at=(0, .03, 0), turn=.5)
    with m.part('crown'):
        for i, a in m.ring(9, .15, 0):
            with m.move((0, 0, .33)): tusk(m, (0, .03, -.03), (0, -.09, .22), 0, .034, (0, -.07, 0), n=4)
        m.lathe('bone', [(.17, .32), (.18, .36), (.15, .37)], 9, at=(0, .0, 0)); 
    skull(m, (0, .0, .35), .17)
    with m.part('door'):
        for s in (-1, 1): rock(m, 'boulder', (.13, .24, .31), at=(s * .16, -.33, 0), sides=5, top=.9, rough=.06)
        m.box('boulderDark', (.46, .24, .09), at=(0, -.32, .28), bevel=.015); m.box('boulder', (.2, .06, .28), at=(0, -.3, 0), bevel=0); m.box('dark', (.24, .02, .29), at=(0, -.265, 0), bevel=0)
        hoop(m, 'ochre', .045, .018, .02, at=(0, -.335, .15), sides=8)
    for x in (-.33, .34): flame(m, (x, -.33, .1), .14, .035); m.cyl('boulderDark', .035, .11, at=(x, -.33, 0), sides=6, top=.05)


@building('mammothHouse', height=.26, stay=['gate'], amount=.22, rubble=2, drop=['ribs'], extra=lambda m: [tusk(m, (-.3, .16, 0), (-.04, .22, .3), .1, .04), tusk(m, (.32, .1, 0), (.1, .2, .34), .1, .04)])
def _(m):
    patch(m, 'soil', .43); m.lathe('hide', [(.33, 0), (.32, .18), (.23, .38), (.1, .5), (0, .52)], 10, at=(0, .05, 0))
    with m.part('ribs'):
        for i, a in m.ring(9, 0, 20):
            tusk(m, (0, -.4, 0), (0, .02, .57), .0, .036, (0, -.19, .1))
    for i, a in m.ring(9, .36, 40):
        if i < 8:
            with m.move((0, .0, 0)): skull(m, (0, .03, 0), .15, tilt=(-12, 0))
    with m.part('gate'):
        for s in (-1, 1): tusk(m, (s * .2, -.38, 0), (s * -.05, -.42, .52), .0, .055, (s * .15, -.02, 0))
        skull(m, (0, -.26, .33), .22, tilt=(-14, 0))
    face(m, 'dark', arch(.24, .3), -.335); face(m, 'glow:glow', [(-.09, 0), (.02, 0), (.0, .23), (-.06, .23)], -.342); m.poly('hideDark', [(.0, -.36, 0), (.12, -.35, 0), (.1, -.33, .28), (-.03, -.33, .3)], [(0, 1, 2, 3)])


finish('public/models/era1.glb')
