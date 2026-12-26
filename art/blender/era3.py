import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *
begin(3)

# КРЫЛЬЯ МЕЛЬНИЦЫ. Узел windmill_sails стоит отдельно, центр вращения у него в начале координат, лицом на перед.
# В Three.js: sails.position.set(0, 0.78, 0.2) внутри мельницы, крутить sails.rotation.z. Размах 1.0.
HUB = (0, -.2, .78)   # то же место в осях Blender
SHINGLE = '#96603f'


def cross(m, at, s=.08, paint='metal:gold'): x, y, z = at; m.box(paint, (s * .22, s * .22, s * 1.5), at=at, bevel=0); m.box(paint, (s, s * .22, s * .22), at=(x, y, z + s * .8), bevel=0)


@building('castle', height=.3, drop=['ban'], stay=['gate'], budget=300, wedges=4, rubble=5, floor=.02, extra=lambda m: m.banner('banner', at=(.12, -.3, .05), size=(.16, .24), rot=20))
def _(m):
    m.box('castleDark', (.84, .8, .03), bevel=0)
    for y in (-.3, .32): m.box('castle', (.6, .08, .27), at=(0, y, .02), bevel=0)
    for x in (-.32, .32): m.box('castle', (.08, .6, .27), at=(x, .01, .02), bevel=0); [m.box('castle', (.05, .05, .045), at=(x + s * .03, y, .29), bevel=0) for y in (-.14, 0, .14) for s in (1,)]
    for x in (-.2, -.1, .1, .2): m.box('castle', (.055, .045, .045), at=(x, -.33, .29), bevel=0)
    for x in (-.32, .32):
        for y in (-.3, .32): turret(m, .092, .45, at=(x, y, .02), sides=8)
    m.box('castle', (.34, .34, .74), at=(0, .08, .02), bevel=.008); m.box('castleDark', (.4, .4, .05), at=(0, .08, .72), bevel=0); merlons(m, .4, .4, .77, 4, .06, .065, at=(0, .08, 0))
    with m.part('gate'): m.box('castle', (.25, .1, .33), at=(0, -.33, .02), bevel=0); face(m, 'dark', arch(.16, .24), -.384, (0, 0, .02)); face(m, 'glow:fire', arch(.12, .2), -.389, (0, 0, .02)); [m.box('metal:iron', (.012, .012, .23), at=(x, -.393, .02), bevel=0) for x in (-.035, 0, .035)]
    with m.part('ban'):
        m.banner('banner', at=(0, -.105, .34), size=(.2, .36)); disc(m, 'metal:gold', .05, .01, at=(0, -.112, .54), sides=8)
        m.cyl('woodDark', .012, .32, at=(0, .08, .8), sides=5); m.poly('banner', [(0, .08, .95), (.22, .07, 1.0), (.17, .08, 1.035), (.22, .09, 1.07), (0, .08, 1.11), (0, .092, .95), (.22, .082, 1.0), (.17, .092, 1.035), (.22, .102, 1.07), (0, .092, 1.11)], [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5), (0, 1, 6, 5), (1, 2, 7, 6), (2, 3, 8, 7), (3, 4, 9, 8), (4, 0, 5, 9)])
    for x in (-.1, .1): win(m, (x, -.092, .62), (.045, .08), arched=True, frame='castleDark')


def mill(m, sails=True):
    m.lathe('castle', [(.31, 0), (.29, .16)], 8, turn=.5, bevel=.01); m.lathe('wood', [(.265, .16), (.17, .72)], 8, turn=.5)
    for i, a in m.ring(8, 0, 22.5): m.beam('timber', (0, -.27, .16), (0, -.172, .73), .024, bevel=0)
    with m.part('deck'):
        m.lathe('timber', [(.36, .2), (.36, .225)], 8, turn=.5)
        for i, a in m.ring(8, .34, 22.5): m.box('timber', (.018, .018, .08), at=(0, 0, .22), bevel=0)
    with m.part('cap'): m.lathe('bordeaux', [(.23, .7), (.2, .76), (.12, .9), (0, .98)], 8, turn=.5)
    m.door(at=(0, -.285, 0), size=(.12, .15)); win(m, (0, -.232, .32), (.07, .1), frame='timber', arched=True); win(m, (0, -.2, .52), (.055, .08), frame='timber', arched=True)
    if sails:
        with m.part('sails'), m.move(HUB): wings(m)
    for x, y in ((.3, -.26), (.37, -.18)): m.lathe('cloth', [(.05, 0), (.06, .05), (.025, .1), (.035, .12)], 6, at=(x, y, 0))


def wings(m): m.sails(r=.5, width=.16, turn=22, wood='timber')


# Руина помнит мельницу с крыльями, а в игру идут два узла: windmill и windmill_sails.
building('windmill', height=.24, fallen={'sails': dict(at=(.0, -.12), z=.1, rot=12, tilt=(-62, 0), scale=.78, sink=.02)}, drop=['cap', 'deck'], budget=300)(mill)
full = next(o for o in K.MODELS if o.name == 'windmill')
if os.environ.get('CARD'): full.name = 'windmill_card'; K.export('public/models/zz_card.glb', ['windmill_card'])
K.drop(full)
thing('windmill')(lambda m: mill(m, False))
thing('windmill_sails', ground=False)(wings)


GREEN = '#7bdc4a'


def flask(m, at, s, liquid):
    with m.move(at, scale=s): m.lathe('glow:' + liquid, [(.3, 0), (.5, .3), (.4, .62)], 7); m.lathe('#d8ece6', [(.4, .62), (.14, .85), (.14, 1.15), (.2, 1.2)], 7)


@building('alchemist', height=.26, fallen={'ball': dict(at=(.2, -.2), rot=20, tilt=(40, 0), sink=.05)}, rubble=5, budget=300, extra=lambda m: [flask(m, (-.26, -.3, .02), .17, GREEN), flask(m, (-.1, -.38, .02), .12, 'lilac')])
def _(m):
    patch(m, 'castleDark', .42); x = 0; z = 0
    for r, r2, h, dx, c in ((.27, .23, .26, .035, 'castle'), (.22, .2, .25, -.05, '#b0694a'), (.23, .2, .24, .02, '#b0694a')):
        m.lathe(c, [(r, z), (r2, z + h)], 8, at=(x, .04, 0), turn=.5); m.lathe('timber', [(r2 * 1.12, z + h - .02), (r2 * 1.12, z + h + .02)], 8, at=(x, .04, 0), turn=.5); x += dx; z += h
    m.lathe('slate', [(.29, .76), (.22, .85), (.06, 1.02), (.0, 1.16)], 8, at=(.02, .04, 0), turn=.5)
    with m.part('ball'): m.ball('metal:copper', .15, at=(.25, -.12, .62), sides=10, rows=6); m.lathe('metal:brass', [(.155, .6), (.162, .62), (.155, .64)], 10, at=(.27, -.12, 0)); m.cyl('metal:brass', .035, .1, at=(.27, -.12, .75), sides=7)
    m.beam('timber', (.1, -.05, .45), (.27, -.12, .49), .05, bevel=0); m.beam('timber', (.2, -.1, .3), (.27, -.12, .49), .035, bevel=0); pipe(m, [(.27, -.12, .84), (.27, -.12, .93), (.2, -.06, .96), (.12, 0, .9)], .022, 'metal:copper', flange=False)
    puffs(m, (.3, -.12, .97), 4, .05, .1, (.03, -.01), paint=GREEN)
    win(m, (.035, -.2, .32), (.1, .13), frame='timber', pane='glow:' + GREEN, arched=True); win(m, (-.015, -.215, .56), (.1, .13), frame='timber', pane='glow:' + GREEN, arched=True); m.door(at=(-.02, -.21, 0), size=(.12, .19))
    flask(m, (-.27, -.28, .02), .19, GREEN); flask(m, (-.13, -.37, .02), .13, 'lilac')


@building('cathedral', height=.27, fallen={'spire': dict(at=(.2, -.18), rot=48, tilt=(82, 0), scale=.75, z=.02)}, stay=['rose'], drop=['roof', 'spire2'], budget=260, rubble=6)
def _(m):
    W = '#cfc7b3'; m.box('castleDark', (.8, .88, .03), bevel=0)
    m.box(W, (.34, .62, .44), at=(0, .1, .03), bevel=0); m.box(W, (.62, .54, .2), at=(0, .13, .03), bevel=0)
    with m.part('roof'):
        m.gable('slate', (.68, .42, .3), at=(0, .1, .47), rot=90, wall=W)
        for s in (-1, 1): shed(m, 'slateDark', (.56, .16, .1), at=(s * .245, .13, .22), rot=-90 * s if s > 0 else 90)
    for y in (0, .18, .34):
        for s in (-1, 1): m.box(W, (.05, .04, .3), at=(s * .32, y, .03), bevel=0); m.lathe(W, [(.03, .33), (0, .42)], 4, at=(s * .32, y, 0), turn=.5)
    for s in (-1, 1):
        x = s * .235
        m.box(W, (.19, .19, .62), at=(x, -.27, .03), bevel=.006); m.box('castleDark', (.21, .21, .025), at=(x, -.27, .4), bevel=0); win(m, (x, -.366, .45), (.06, .15), arched=True, frame='castleDark'); win(m, (x, -.366, .14), (.06, .17), arched=True, frame='castleDark')
        with m.part('spire' if s > 0 else 'spire2'):
            m.box('castleDark', (.215, .215, .03), at=(x, -.27, .65), bevel=0); m.lathe('slate', [(.13, .68), (.1, .78), (0, 1.33)], 8, at=(x, -.27, 0), turn=.5)
            for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)): m.lathe(W, [(.024, .68), (0, .82)], 4, at=(x + a * .085, -.27 + b * .085, 0), turn=.5)
        cross(m, (x, -.27, 1.3), .07)
    with m.part('rose'):
        m.box(W, (.3, .08, .5), at=(0, -.27, .03), bevel=0); hoop(m, 'castleDark', .1, .028, .03, at=(0, -.32, .4), sides=12); disc(m, 'glow:glow', .102, .02, at=(0, -.3, .4), sides=12)
        for i in range(6): a = math.pi * i / 6; m.poly(('banner', 'azure', 'lilac')[i % 3], [(math.cos(a) * .035, -.325, .4 + math.sin(a) * .035), (math.cos(a + .22) * .09, -.325, .4 + math.sin(a + .22) * .09), (math.cos(a - .22) * .09, -.325, .4 + math.sin(a - .22) * .09)], [(0, 1, 2)]); m.poly(('banner', 'azure', 'lilac')[i % 3], [(-math.cos(a) * .035, -.325, .4 - math.sin(a) * .035), (-math.cos(a + .22) * .09, -.325, .4 - math.sin(a + .22) * .09), (-math.cos(a - .22) * .09, -.325, .4 - math.sin(a - .22) * .09)], [(0, 1, 2)])
        face(m, 'castleDark', arch(.2, .23), -.312, (0, 0, .03)); face(m, 'glow:glow', arch(.14, .18), -.318, (0, 0, .03))
    m.steps('castle', .26, 2, .015, .04, at=(0, -.35, 0))


@building('monastery', height=.15, fallen={'belfry': dict(at=(.0, -.04), z=.1, rot=58, tilt=(84, 0), scale=.95)}, drop=['roofs'], budget=330, rubble=5, wedges=4)
def _(m):
    m.box('grass', (.86, .86, .025), bevel=0)
    for y, w in ((-.32, .82), (.32, .82)): m.box('plaster', (w, .2, .19), at=(0, y, .02), bevel=0)
    for x in (-.32, .32): m.box('plaster', (.2, .46, .19), at=(x, 0, .02), bevel=0)
    with m.part('roofs'):
        for y in (-.32, .32): m.gable(SHINGLE, (.86, .23, .12), at=(0, y, .21), wall='plaster')
        for x in (-.32, .32): m.gable(SHINGLE, (.46, .23, .12), at=(x, 0, .21), rot=90)
    for x in (-.31, -.2, .2, .31): win(m, (x, -.422, .07), (.05, .09), arched=True, frame='timber')
    face(m, 'timber', arch(.16, .2), -.423, (0, 0, .02)); face(m, 'glow:glow', arch(.11, .15), -.428, (0, 0, .02))
    with m.part('belfry'):
        m.box('plaster', (.15, .15, .6), at=(-.24, .3, .02), bevel=.006)
        for q in (-1, 1): m.box('timber', (.17, .02, .02), at=(-.24, .3 + q * .078, .42), bevel=0)
        face(m, 'dark', arch(.085, .13), .222, (-.24, 0, .46)); m.ball('metal:gold', .032, at=(-.24, .215, .5), sides=6, rows=3); m.lathe(SHINGLE, [(.14, .62), (.1, .7), (0, .98)], 4, at=(-.24, .3, 0), turn=.5); cross(m, (-.24, .3, .95), .06)
    m.tree(at=(.09, .06, .02), r=.1, height=.3); m.lathe('castle', [(.07, .02), (.07, .09), (.05, .09), (.05, .06)], 8, at=(-.09, -.05, 0)); m.cyl('water', .05, .01, at=(-.09, -.05, .07), sides=8)
    for i in range(3): m.box('leafDark', (.05, .1, .04), at=(-.12 + i * .0, .1, .02), bevel=0) if i == 0 else None


@building('forge', height=.27, stay=['anvil', 'hearth'], drop=['roof'], budget=230, rubble=5, fallen={'top': dict(at=(-.12, .02), z=.05, rot=70, tilt=(80, 0), scale=.9)})
def _(m):
    patch(m, 'castleDark', .44); m.box('castle', (.74, .06, .36), at=(0, .32, 0), bevel=0)
    for x, y in ((-.36, -.12), (.36, -.12), (-.36, .3), (.36, .3)): m.box('timber', (.055, .055, .38), at=(x, y, 0), bevel=0)
    with m.part('hearth'):
        m.box('castle', (.34, .26, .2), at=(-.14, .18, 0), bevel=.012); m.box('glow:fire', (.24, .02, .11), at=(-.14, .045, .05), bevel=0); m.box('glow:fireHot', (.22, .16, .02), at=(-.14, .16, .19), bevel=0); m.box('castle', (.34, .1, .2), at=(-.14, .27, .19), bevel=0)
    with m.part('top'): m.box('castle', (.26, .24, .5), at=(-.14, .2, .38), taper=.72, bevel=.01); m.box('castleDark', (.24, .23, .05), at=(-.14, .2, .86), bevel=.006); m.cyl('glow:fire', .065, .01, at=(-.14, .2, .905), sides=6)
    puffs(m, (-.13, .2, .98), 3, .07, .11, (.045, 0), paint='#8d8580')
    with m.part('roof'):
        shed(m, SHINGLE, (.86, .56, .2), at=(0, .1, .37), thick=.035)
        for i in range(5): m.beam('timber', (-.4 + .2 * i, -.17, .41), (-.4 + .2 * i, .37, .6), .02, bevel=0)
    with m.part('anvil'):
        m.cyl('woodDark', .09, .1, at=(.16, -.27, 0), sides=8); m.box('metal:iron', (.1, .08, .05), at=(.16, -.27, .1), bevel=0, taper=.7); m.box('metal:metal', (.2, .1, .055), at=(.17, -.27, .15), bevel=.008); m.beam('metal:metal', (.08, -.27, .18), (-.02, -.27, .19), .06, taper=.2); m.box('glow:fire', (.1, .025, .015), at=(.18, -.27, .206), bevel=0)
    m.barrel(at=(-.3, -.25, 0), r=.065, height=.13); m.cyl('water', .05, .008, at=(-.3, -.25, .128), sides=8); m.beam('wood', (.31, -.2, 0), (.35, -.1, .28), .02, bevel=0); m.box('metal:iron', (.09, .045, .05), at=(.353, -.1, .26), bevel=0)


def shield(m, at, s, a, b, rot=0):
    with m.move(at, rot, scale=s):
        O = [(-.42, .95), (.42, .95), (.42, .45), (0, 0), (-.42, .45)]; m.extrude('metal:metal', [(x * 1.18, (z - .5) * 1.14 + .5) for x, z in O], .1); face(m, a, O, -.056); face(m, b, [(-.12, .95), (.12, .95), (.12, .1), (-.12, .1)] if b != 'gold' else [(-.42, .75), (.42, .75), (.42, .5), (-.42, .5)], -.062)


def halberd(m, x, y, h=.8, z=0, s=1):
    m.cyl('wood', .013, h, at=(x, y, z), sides=5); m.poly('metal:metal', [(x + .01, y, z + h - .16), (x + .1 * s, y, z + h - .19), (x + .13 * s, y, z + h - .09), (x + .1 * s, y, z + h + .01), (x + .01, y, z + h - .03), (x + .01, y + .02, z + h - .1)], [(0, 1, 2, 3, 4), (5, 1, 0), (5, 2, 1), (5, 3, 2), (5, 4, 3), (5, 0, 4)]); m.lathe('metal:metal', [(.02, z + h - .02), (0, z + h + .12)], 4, at=(x, y, 0))


@building('armory', height=.27, stay=['gate'], drop=['roof', 'hal'], budget=300, rubble=3, extra=lambda m: [shield(m, (.27, -.36, .02), .2, 'banner', 'cloth', 20), m.poly('metal:metal', [(-.4, -.38, .02), (-.05, -.42, .02), (0, -.44, .04), (-.05, -.38, .02), (-.2, -.39, .05)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)]), m.beam('wood', (-.36, -.3, .04), (.1, -.24, .1), .02)])
def _(m):
    m.box('castleDark', (.86, .8, .03), bevel=0); m.box('castle', (.74, .44, .42), at=(0, .12, .03), bevel=.008)
    with m.part('roof'): m.box('castleDark', (.8, .5, .04), at=(0, .12, .45), bevel=0); merlons(m, .8, .5, .49, 6, .06, .06, at=(0, .12, 0))
    with m.part('gate'):
        m.box('castle', (.34, .12, .36), at=(0, -.13, .03), bevel=0); face(m, 'metal:iron', arch(.25, .3), -.194, (0, 0, .03)); face(m, 'metal:metal', [(-.012, 0), (.012, 0), (.012, .29), (-.012, .29)], -.2, (0, 0, .03))
        for z in (.08, .16, .24): m.box('metal:metal', (.24, .02, .02), at=(0, -.196, .03 + z - .03), bevel=0)
        for s in (-1, 1): m.ball('metal:gold', .02, at=(s * .04, -.21, .15), sides=5, rows=3)
    for x, z, a, b in ((-.27, .13, 'banner', 'cloth'), (.27, .13, 'azure', 'gold')): shield(m, (x, -.12, z), .24, a, b)
    for x, a, b in ((-.27, 'gold', 'azure'), (0, 'banner', 'gold'), (.27, 'cloth', 'banner')): shield(m, (x, -.155 if x else -.2, .4), .21, a, b)
    with m.part('hal'):
        for i, x in enumerate((-.36, -.18, .1, .28)): halberd(m, x, .16 + .06 * (i % 2), .52, .47, 1)
    for x in (-.39, .39): m.cyl('metal:iron', .02, .12, at=(x, -.32, .03), sides=6); flame(m, (x, -.32, .14), .15, .04)


def booth(m, at, r, h, a, b, sides=8, rot=0):
    with m.move(at, rot):
        for i in range(sides):
            q = [2 * math.pi * (i + k) / sides for k in (0, 1)]; o = (math.cos(q[0]) + math.cos(q[1]), math.sin(q[0]) + math.sin(q[1]), .3); P = lambda k, rr, z: (math.cos(q[k]) * rr, math.sin(q[k]) * rr, z)
            m.poly(a if i % 2 else b, [P(0, r * .86, 0), P(1, r * .86, 0), P(1, r * .9, h * .42), P(0, r * .9, h * .42)], [(0, 1, 2, 3)], toward=o); m.poly(b if i % 2 else a, [P(0, r * 1.1, h * .38), P(1, r * 1.1, h * .38), (0, 0, h)], [(0, 1, 2)], toward=o); m.poly('dark', [P(0, r * 1.1, h * .38), P(1, r * 1.1, h * .38), (0, 0, h * .42)], [(0, 1, 2)], toward=(0, 0, -1))
        m.cyl('woodDark', .008, h * .28, at=(0, 0, h * .97), sides=4); m.poly('gold', [(0, -.002, h * 1.12), (.08, -.002, h * 1.18), (0, -.002, h * 1.24)], [(0, 1, 2)])
        m.poly('glow:glow', [(-r * .25, -r * .88, 0), (r * .25, -r * .88, 0), (0, -r * .86, h * .34)], [(0, 1, 2)])


@building('fair', height=.17, fallen={'pole': dict(at=(0, .0), rot=65, tilt=(88, 0), scale=.7, sink=.01)}, drop=['ribbons', 'tents'], budget=260, rubble=2, extra=lambda m: [booth(m, (x, y, .02), r, .17, a, 'cloth', 7, t) for x, y, r, a, t in ((-.25, -.2, .17, 'banner', 10), (.27, -.18, .14, 'azure', -15), (.24, .24, .16, 'bordeaux', 0), (-.24, .24, .15, 'leaf', 0))] and [m.ball('metal:gold', .018, at=(x, y, .05), sides=6, rows=3) for x, y in ((.1, -.2), (.14, -.24), (.05, -.27), (-.02, -.2), (.2, -.17))] and m.lathe('banner', [(.05, .03), (.06, .08), (.03, .11), (.04, .13)], 6, at=(.0, -.24, 0)))
def _(m):
    patch(m, 'grass', .45, .015, sides=13)
    for x, y, r, h, a, b, t in ((-.25, -.2, .165, .37, 'banner', 'cloth', 10), (.26, -.2, .15, .34, 'azure', 'cloth', -15), (.26, .23, .165, .4, 'gold', 'bordeaux', 0), (-.25, .24, .165, .4, 'leaf', 'cloth', 0)):
        with m.part('tents'): booth(m, (x, y, .01), r, h, a, b, 8, t)
    with m.part('pole'): m.cyl('wood', .022, .95, sides=6, top=.016); m.lathe('leaf', [(.05, .84), (.075, .87), (.05, .9)], 8); m.ball('metal:gold', .045, at=(0, 0, .98), sides=7, rows=4)
    with m.part('ribbons'):
        for i, c in enumerate(('banner', 'gold', 'azure', 'cloth', 'lilac', 'leaf', 'banner', 'gold')):
            a = 2 * math.pi * (i + .5) / 8; tube(m, c, arc((0, 0, .87), (math.cos(a) * .4, math.sin(a) * .4, .4), -.09, 4), [.014] * 4, 3)


@building('moneyChanger', height=.24, fallen={'coin': dict(at=(.12, -.22), rot=-25, tilt=(-52, 0), scale=.95, sink=.04)}, budget=300, rubble=5, extra=lambda m: [m.cyl('metal:gold', .032, .014, at=(x, y, .03), sides=7) for x, y in ((-.2, -.3), (-.26, -.25), (-.15, -.36), (-.3, -.33))])
def _(m):
    patch(m, 'castleDark', .4); m.box('castle', (.42, .46, .06), at=(0, .1, 0), bevel=0)
    for w, d, z, h in ((.36, .4, .06, .26), (.42, .46, .32, .26)):
        m.box('plaster', (w, d, h), at=(0, .1, z), bevel=0); f = .1 - d / 2
        for x in (-w / 2, 0 if z > .1 else w / 2, w / 2): m.box('timber', (.03, .03, h), at=(x, f, z), bevel=0)
        for q in (0, h - .02): m.box('timber', (w + .03, d + .03, .03), at=(0, .1, z + q), bevel=0)
    m.gable('bordeaux', (.54, .54, .34), at=(0, .1, .59), rot=90, wall='plaster')
    for q in (-1, 1): m.beam('timber', (q * .22, -.14, .6), (0, -.14, .91), .028, bevel=0)
    m.beam('timber', (0, -.14, .6), (0, -.14, .9), .026, bevel=0); m.door(at=(-.09, -.1, .06), size=(.1, .19)); win(m, (.08, -.105, .12), (.1, .11), frame='timber', bar=True)
    for x in (-.11,): win(m, (x, -.133, .4), (.09, .12), frame='timber', bar=True)
    wins(m, 2, -.24, 0, -.21, .4, (.08, .12), rot=90, frame='timber')
    with m.part('coin'):
        with m.move((.18, -.3, .52)): disc(m, 'gold', .2, .05, sides=16); hoop(m, 'metal:brass', .155, .025, .02, at=(0, -.05, 0), sides=16); m.box('metal:brass', (.1, .02, .1), at=(0, -.05, -.05), bevel=0, rot=0); m.box('dark', (.045, .024, .045), at=(0, -.052, -.023), bevel=0)
    m.beam('timber', (.18, -.1, .74), (.18, -.36, .74), .035, bevel=0); [m.beam('metal:iron', (.18, y, .73), (.18, y, .69), .012, bevel=0) for y in (-.3, -.33)]
    m.chimney(at=(-.14, .22, .62), size=(.09, .09, .3), paint='castle')


@building('graveyard', height=.2, stay=['tomb'], fallen={'tree': dict(at=(-.06, .14), rot=70, tilt=(76, 0), scale=.85, sink=.04)}, drop=['fence'], rubble=3, budget=330, extra=lambda m: skull(m, (.14, -.3, .03), .1, 20))
def _(m):
    patch(m, '#6f7f4a', .44, .02, sides=12); T = '#9aa09a'
    def stone(x, y, h, r, t, k):
        with m.move((x, y, .01), rot=r, tilt=(t, t * .8)):
            m.extrude(T if k % 2 else 'castle', arch(.13, h, 4), .05)
            if k % 3 == 0: m.box('castleDark', (.02, .02, h * .5), at=(0, -.026, h * .3), bevel=0); m.box('castleDark', (.07, .02, .02), at=(0, -.026, h * .6), bevel=0)
            m.box('#5d4b38', (.12, .17, .035), at=(0, -.12, 0), bevel=0, taper=.8)
    for i, (x, y, h, r, t) in enumerate(((-.27, -.13, .24, 8, -8), (-.05, -.18, .28, -5, 9), (.18, -.14, .22, 10, -10), (.03, .1, .24, -8, -6), (.27, .12, .27, 5, 8))):
        with m.part('tomb' if i in (0, 1, 4) else ''): stone(x, y, h, r, t, i)
    with m.part('tree'):
        B = '#7d6552'; tube(m, B, [(-.25, .22, 0), (-.23, .22, .2), (-.28, .2, .42), (-.24, .2, .6)], [.06, .045, .035, .02], 6)
        for a, b, c in (((-.27, .2, .4), (-.4, .14, .56), (-.42, .12, .72)), ((-.25, .21, .32), (-.08, .16, .5), (.02, .14, .56)), ((-.12, .17, .46), (-.08, .18, .6), (-.03, .2, .7)), ((-.24, .2, .55), (-.3, .24, .72), (-.26, .24, .84)), ((-.24, .2, .58), (-.14, .2, .74), (-.12, .2, .84))): tube(m, B, [a, b, c], [.024, .016, 0], 4)
    with m.part('fence'):
        for a, b in (((-.41, -.4, 0), (-.1, -.4, 0)), ((.1, -.4, 0), (.41, -.4, 0)), ((-.41, -.4, 0), (-.41, .38, 0)), ((.41, -.4, 0), (.41, .38, 0))): m.fence('metal:iron', a, b, .15, .11)
        for x in (-.1, .1): m.box('castle', (.06, .06, .24), at=(x, -.4, 0), bevel=0); m.lathe('castleDark', [(.045, .24), (0, .3)], 4, at=(x, -.4, 0), turn=.5)
        hoop(m, 'metal:iron', .1, .018, .02, at=(0, -.4, .22), sides=8, a0=0, a1=180)
    m.ball('glow:glow', .03, at=(.0, -.4, .38), sides=6, rows=4); m.box('glow:glow', (.03, .03, .04), at=(.12, -.24, .02), bevel=0)


@building('ossuary', height=.42, stay=['wall'], fallen={'steeple': dict(at=(.22, .1), rot=-60, tilt=(80, 0), scale=.9, z=.05)}, drop=['roof', 'high'], budget=120, rubble=1, wedges=3)
def _(m):
    m.box('castleDark', (.82, .86, .03), bevel=0); W = '#a8a294'; m.box(W, (.54, .56, .36), at=(0, .1, .03), bevel=0)
    with m.part('roof'): m.gable('slateDark', (.66, .66, .3), at=(0, .1, .39), rot=90, wall=W)
    with m.part('wall'):
        for x in (-.33, .33): m.box(W, (.08, .12, .42), at=(x, -.22, .03), bevel=0); m.lathe('slateDark', [(.07, .45), (0, .56)], 4, at=(x, -.22, 0), turn=.5)
        face(m, 'dark', arch(.17, .24), -.187, (0, 0, .03)); face(m, 'glow:glow', arch(.12, .19), -.192, (0, 0, .03))
    s = .098
    for r in range(4):
        for i in range(6 if r < 4 else 4):
            x = -.245 + i * .098
            if r < 2 and i in (2, 3): continue
            with m.part('wall' if r in (0, 1) or (r == 2 and i in (0, 1, 4)) else 'high'): mini(m, x, .035 + r * .092, -.2, s)
    with m.part('high'): skull(m, (0, -.24, .43), .2)
    with m.part('steeple'): m.box(W, (.13, .13, .16), at=(0, .3, .6), bevel=0); m.lathe('slateDark', [(.12, .76), (0, 1.0)], 4, at=(0, .3, 0), turn=.5); cross(m, (0, .3, .97), .08, 'bone'); face(m, 'glow:glow', arch(.06, .1), .232, (0, 0, .63))
    for x in (-.33, .33): m.lathe('bone', [(.03, .03), (.025, .1)], 6, at=(x, -.36, 0)); flame(m, (x, -.36, .1), .1, .028)


# --- вторая волна -------------------------------------------------------------------------
@building('gatehouse', height=.33, stay=['gate'], drop=['roofs'], budget=230, wedges=4, rubble=4, extra=lambda m: [m.box('castleDark', (.1, .06, .05), at=(x, -.13, z), bevel=0) for x, z in ((-.1, .02), (.02, .02), (-.04, .075), (.09, .075), (-.09, .13), (.03, .13))])
def _(m):
    m.box('#8f8674', (.2, .88, .02), bevel=0); [m.box('castleDark', (.18, .02, .006), at=(0, -.38 + i * .15, .02), bevel=0) for i in range(6)]
    for x in (-.255, .255):
        m.lathe('castleDark', [(.2, 0), (.18, .1)], 12, at=(x, 0, 0)); m.lathe('castle', [(.175, .1), (.165, .56), (.2, .63), (.2, .7)], 12, at=(x, 0, 0))
        with m.part('roofs'): m.lathe('slate', [(.225, .69), (.18, .77), (0, 1.12)], 12, at=(x, 0, 0)); m.cyl('woodDark', .008, .14, at=(x, 0, 1.1), sides=4); m.poly('banner', [(x, 0, 1.15), (x + .12, 0, 1.185), (x, 0, 1.22), (x, .01, 1.15), (x + .12, .01, 1.185), (x, .01, 1.22)], [(0, 1, 2), (5, 4, 3), (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)])
        win(m, (x, -.17, .42), (.045, .12), arched=True, frame='castleDark'); win(m, (x, -.18, .2), (.045, .1), arched=True, frame='castleDark')
    with m.part('gate'): m.extrude('castle', [(-.14, .3), (-.13, 0), (-.105, 0)] + arch(.21, .34, 6)[1:-1] + [(.105, 0), (.13, 0), (.14, .3)] + [(.14, .4), (-.14, .4)], .24)
    with m.part('roofs'): m.box('castle', (.26, .26, .16), at=(0, 0, .4), bevel=0); m.box('castleDark', (.28, .3, .03), at=(0, 0, .54), bevel=0); [m.box('castle', (.055, .05, .06), at=(q, -.125, .57), bevel=0) for q in (-.09, 0, .09)]; m.banner('banner', at=(0, -.142, .4), size=(.12, .15))
    for x in (-.075, -.025, .025, .075): m.box('metal:iron', (.014, .014, .2), at=(x, -.1, .17), bevel=0); m.lathe('metal:iron', [(0, .13), (.012, .17)], 4, at=(x, -.1, 0))
    for z in (.2, .27): m.box('metal:iron', (.18, .012, .014), at=(0, -.1, z), bevel=0)
    for x in (-.14, .14): m.box('woodDark', (.02, .02, .1), at=(x, -.2, .24), bevel=0); flame(m, (x, -.2, .33), .1, .028)


@building('masonsLodge', height=.26, stay=['block', 'work'], fallen={'crane': dict(at=(.05, -.02), rot=62, tilt=(78, 0), scale=.8, z=.06)}, drop=['roof'], budget=220, wedges=4, rubble=5)
def _(m):
    patch(m, 'castleDark', .45, .015, sides=13); m.box('castle', (.46, .42, .32), at=(-.17, .16, 0), bevel=0)
    for i in range(7): m.box(('castleDark', '#cbc6b5')[i % 2], (.09, .43, .04), at=(-.36 + (i % 4) * .125, .158, .05 + (i * 3 % 5) * .055), bevel=0)
    with m.part('roof'): m.gable('#6f7d62', (.56, .54, .26), at=(-.17, .16, .32), wall='castle'); m.chimney(at=(-.33, .25, .42), size=(.09, .09, .24), paint='castle')
    face(m, 'castleDark', arch(.17, .25), -.056, (-.24, 0, 0)); face(m, 'glow:glow', arch(.12, .2), -.062, (-.24, 0, 0)); win(m, (-.05, -.05, .1), (.08, .12), arched=True, frame='castleDark')
    with m.move((-.17, -.07, .27)): m.beam('metal:gold', (-.06, 0, 0), (0, 0, .09), .016, bevel=0); m.beam('metal:gold', (.06, 0, 0), (0, 0, .09), .016, bevel=0)
    with m.part('crane'):
        m.box('wood', (.06, .06, .86), at=(.2, .1, 0), bevel=0); m.beam('wood', (.12, .16, .72), (.38, -.2, .96), .045, bevel=0); m.beam('woodDark', (.2, .1, .48), (.3, -.08, .84), .03, bevel=0)
        for q in (-1, 1): m.beam('woodDark', (.2 + q * .15, .1, 0), (.2, .1, .22), .03, bevel=0)
        with m.move((.2, .02, .3), rot=0): hoop(m, 'wood', .09, .025, .03, sides=9); [m.beam('wood', (-.1 * math.cos(a), 0, -.1 * math.sin(a)), (.1 * math.cos(a), 0, .1 * math.sin(a)), .014, bevel=0) for a in (.3, 1.35, 2.4)]
    m.beam('thatch', (.36, -.17, .94), (.36, -.17, .55), .012, bevel=0); m.beam('thatch', (.2, .0, .39), (.36, -.17, .94), .01, bevel=0)
    with m.part('block'): m.box('#d6d0be', (.18, .17, .16), at=(.33, -.17, .36), bevel=.015); m.box('thatch', (.19, .02, .17), at=(.33, -.17, .356), bevel=0)
    with m.part('work'):
        m.box('#d6d0be', (.17, .13, .11), at=(-.05, -.33, 0), bevel=.01); m.box('#c8c2b0', (.15, .13, .1), at=(.13, -.34, 0), rot=8, bevel=.01); m.box('#d6d0be', (.14, .12, .09), at=(.03, -.33, .11), rot=-6, bevel=.01); m.cyl('#d6d0be', .05, .2, at=(-.33, -.26, 0), sides=8); m.box('#d6d0be', (.13, .13, .04), at=(-.33, -.26, .2), bevel=0)


def skep(m, at, r, h=1.15):
    """Соломенный улей из витков."""
    x, y, z = at; n = 4; p = []
    for i in range(n): q = math.cos(1.45 * i / n); p += [(r * q * .96, h * r * i / n), (r * math.cos(1.45 * (i + .5) / n) * 1.05, h * r * (i + .5) / n)]
    m.lathe('thatch', p + [(0, h * r)], 8, at=at, jitter=.08); face(m, 'dark', arch(r * .42, r * .36, 4), -r * 1.03, at); m.ball('woodDark', r * .1, at=(x, y, z + h * r), sides=5, rows=3)


@building('apiary', height=.2, stay=['one', 'two'], fallen={'three': dict(at=(.22, -.12), rot=40, tilt=(95, 0), sink=.03)}, rubble=0, budget=20, mound=.38)
def _(m):
    patch(m, 'grass', .45, .015, sides=14)
    for (x, y, r), p in zip(((-.02, .17, .2), (-.27, -.08, .15), (.25, -.05, .15), (.31, .27, .115), (-.31, .27, .115)), ('one', 'two', 'three', '', '')):
        with m.part(p): m.box('wood', (r * 1.9, r * 1.8, .03), at=(x, y, .07), bevel=0); m.box('woodDark', (r * 1.3, r * 1.2, .07), at=(x, y, 0), bevel=0); skep(m, (x, y, .1), r)
    F = ('lilac', 'banner', '#f2d24b', 'white', '#e88ab8')
    for i in range(13): a = i * 2.4; r = .1 + .055 * math.sqrt(i) * 1.3; x, y = math.cos(a) * r * 1.1, -.27 + math.sin(a) * r * .42; m.lathe(F[i % 5], [(0, .01), (.03, .06), (0, .085)], 5, at=(x, y, 0))
    for x, y, z in ((-.1, -.1, .36), (.12, -.14, .3), (.02, -.05, .47), (-.33, -.22, .34), (.33, -.2, .36)): m.ball('glow:#ffd23c', .017, at=(x, y, z), sides=5, rows=3); m.box('white', (.045, .012, .004), at=(x, y, z + .012), bevel=0)


@building('manor', height=.24, stay=['front'], drop=['roof'], budget=230, wedges=4, rubble=5, floor=.02)
def _(m):
    m.box('grass', (.88, .86, .02), bevel=0); W = '#f4efe2'; R = 'bordeaux'
    band(m, 'sand', .2, .09, .012, at=(0, -.12, .018), a0=180, a1=360, sides=9); m.lathe('castle', [(.09, 0), (.09, .05), (.07, .05), (.07, .03)], 9, at=(0, -.27, .02)); m.cyl('water', .07, .01, at=(0, -.27, .055), sides=9); m.lathe('castle', [(.02, .03), (.015, .12), (.04, .14)], 6, at=(0, -.27, .02))
    m.box(W, (.44, .28, .36), at=(0, .2, .02), bevel=0)
    for s in (-1, 1): m.box(W, (.2, .34, .24), at=(s * .31, .17, .02), bevel=0); wins(m, 2, s * .31 - .045, s * .31 + .045, -.0, .1, (.05, .1), frame='bordeaux')
    with m.part('roof'):
        m.hip(R, (.54, .38, .17), at=(0, .2, .38), ridge=.5); [m.hip(R, (.26, .4, .12), at=(s * .32, .17, .26), ridge=.02) for s in (-1, 1)]; [m.chimney(at=(x, .25, .42), size=(.06, .07, .18), paint=W, cap=R) for x in (-.15, .15)]
        m.gable(R, (.2, .34, .11), at=(0, .02, .4), rot=90, wall=W)
    with m.part('front'): m.box('castle', (.34, .12, .03), at=(0, .02, .02), bevel=0); [m.cyl(W, .017, .33, at=(x, -.02, .05), sides=6) for x in (-.13, -.045, .045, .13)]; m.box(W, (.32, .12, .03), at=(0, .02, .38), bevel=0); m.box(W, (.32, .1, .02), at=(0, .02, .21), bevel=0)
    face(m, 'glow:glow', [(-.035, 0), (.035, 0), (.035, .13), (-.035, .13)], .056, (0, 0, .05)); wins(m, 3, -.09, .09, .058, .26, (.045, .08), frame='bordeaux'); wins(m, 2, -.18, .18, .058, .1, (.045, .1), frame='bordeaux')
    for x, y in ((-.38, -.12), (.38, -.12), (-.38, -.36), (.38, -.36)): m.tree(at=(x, y, .02), r=.055, height=.2)
    for x in (-.17, .17): m.ball('leafDark', .035, at=(x, -.08, .04), sides=6, rows=3)


@building('watchtower', height=.36, stay=['foot'], fallen={'nest': dict(at=(.18, -.16), rot=30, tilt=(48, 12), scale=.85, sink=.03)}, drop=['up'], budget=230, rubble=5)
def _(m):
    D = '#8b877b'; patch(m, 'grass', .42, .015)
    with m.part('foot'): [rock(m, 'castleDark', (w, w * .8, h), at=(x, y, 0), sides=6) for x, y, w, h in ((-.24, .1, .24, .16), (.23, .14, .26, .2), (.2, -.18, .18, .1), (-.2, -.2, .16, .09))]
    m.box(D, (.34, .34, .3), at=(0, .02, 0), taper=.82, bevel=.01); m.box('castle', (.05, .02, .05), at=(-.1, -.14, .1), bevel=0)
    with m.part('up'): m.box(D, (.27, .27, .52), at=(0, .02, .3), taper=.88, bevel=.01); [m.box('castle', (.07, .02, .035), at=(x, -.108, z), bevel=0) for x, z in ((-.06, .36), (.07, .44), (-.05, .7), (.05, .62))]; win(m, (0, -.113, .5), (.04, .12), arched=True, frame='castleDark')
    m.door(at=(0, -.15, 0), size=(.1, .17))
    with m.part('nest'):
        for a in (-1, 1): m.beam('timber', (a * .1, -.08, .72), (a * .17, -.17, .85), .025, bevel=0)
        m.box('wood', (.42, .42, .04), at=(0, .02, .84), bevel=0)
        for q in (-1, 1): m.box('timber', (.42, .025, .1), at=(0, .02 + q * .195, .88), bevel=0); m.box('timber', (.025, .4, .1), at=(q * .195, .02, .88), bevel=0)
        m.lathe('metal:iron', [(.05, .88), (.05, .96), (.13, 1.04), (.14, 1.08), (.11, 1.08)], 8, at=(0, .02, 0))
    flame(m, (0, .02, 1.05), .36, .11)
    m.banner('banner', at=(.0, -.195, .66), size=(.1, .2)); [m.beam('wood', (x, -.33, 0), (x + .02, -.14, .36), .018, bevel=0) for x in (.1, .17)] ; [m.box('wood', (.08, .014, .014), at=(.14 + .003 * i, -.33 + .037 * i, .07 * i), bevel=0) for i in range(1, 5)]


def knight(m, at, rot, c, s=.62):
    with m.move(at, rot):
        horse(m, (0, 0, 0), s, 0, '#6f4a34' if c == 'banner' else '#d8cdb8', c, legs=((.14, .12), (-.1, .03)))
        z = .37; m.box('metal:metal', (.1, .08, .15), at=(0, .02, z), bevel=0, taper=1.2); m.ball('metal:metal', .045, at=(0, .02, z + .2), sides=6, rows=4); m.lathe(c, [(.03, z + .23), (.012, z + .32), (0, z + .33)], 5, at=(0, .04, 0)); [m.box('metal:metal', (.035, .1, .1), at=(q * .085, -.02, z - .06), bevel=0) for q in (-1, 1)]
        tube(m, 'cloth', [(-.075, .16, z + .06), (-.075, -.34, z + .08)], [.016, .008], 5); m.lathe(c, [(.035, 0), (.012, .05)], 6, at=(-.075, -.02, z + .07), tilt=(90, 0))
        m.box('gold', (.02, .09, .11), at=(.085, -.03, z + .03), bevel=0)


@building('jousting', height=.2, stay=['rail'], drop=['knights', 'tents'], budget=100, rubble=2, extra=lambda m: [booth(m, (x, .27, .015), .13, .13, c, 'cloth', 7) for x, c in ((-.26, 'banner'), (.27, 'azure'))] + [tube(m, 'cloth', [(-.3, -.3, .04), (.12, -.22, .04)], [.016, .008], 5), m.ball('metal:metal', .06, at=(.26, -.28, .05), sides=7, rows=5), m.box('dark', (.08, .02, .015), at=(.26, -.335, .055), bevel=0), m.box('banner', (.12, .15, .02), at=(-.05, -.34, .02), rot=20, bevel=0)])
def _(m):
    patch(m, '#b3955c', .46, .015, sides=14)
    with m.part('rail'):
        for x in (-.36, -.12, .12, .36): m.box('wood', (.03, .03, .17), at=(x, -.08, 0), bevel=0)
        for i in range(6): m.box(('banner', 'cloth')[i % 2], (.125, .025, .06), at=(-.3125 + i * .125, -.08, .11), bevel=0)
    with m.part('knights'): knight(m, (-.2, -.25, .015), 84, 'banner'); knight(m, (.2, .09, .015), -96, 'azure')
    with m.part('tents'): booth(m, (-.27, .3, .015), .13, .36, 'banner', 'cloth', 7); booth(m, (.0, .35, .015), .1, .3, 'gold', 'cloth', 7); booth(m, (.27, .33, .015), .12, .36, 'azure', 'cloth', 7)


def openbook(m, at, w, tilt, cover='bordeaux'):
    """Раскрытая книга: ширина разворота w, страницы дугой."""
    with m.move(at, tilt=(tilt, 0), scale=w):
        m.box(cover, (1.06, .04, .74), at=(0, .06, -.02), bevel=0); m.box('gold', (.05, .05, .74), at=(0, .07, -.02), bevel=0)
        for s in (-1, 1):
            p = [(0, .035), (s * .1, -.045), (s * .28, -.05), (s * .5, .02), (s * .5, .05), (0, .05)]; m.poly('#fbf3dd', [(x, y, z) for z in (.02, .68) for x, y in p], [tuple(range(6)), tuple(range(11, 5, -1))] + [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)], jitter=.01)
            for r in range(5): l = .32 if r % 2 else .26; m.poly('#8a5a3a', [(s * .1, -.052, .56 - r * .1), (s * (.1 + l * .56), -.057, .56 - r * .1), (s * (.1 + l * .56), -.057, .59 - r * .1), (s * .1, -.052, .59 - r * .1)], [(0, 1, 2, 3)]) if not (s < 0 and r < 2) else None
        m.box('banner', (.16, .012, .16), at=(-.2, -.054, .47), bevel=0); m.box('gold', (.08, .016, .08), at=(-.2, -.056, .51), bevel=0); m.poly('banner', [(.02, -.05, .7), (.07, -.05, .7), (.09, -.12, -.1), (.04, -.12, -.1)], [(0, 1, 2, 3)])


@building('scriptorium', height=.24, stay=['book'], drop=['roof'], budget=200, wedges=4, rubble=4, extra=lambda m: [tube(m, 'bone', [(-.38, -.3, .04), (-.26, -.36, .04)], .025, 6), tube(m, 'bone', [(.3, -.36, .04), (.4, -.3, .04)], .025, 6)])
def _(m):
    patch(m, 'castleDark', .44, .015); m.box('castle', (.4, .34, .12), at=(0, .22, 0), bevel=0)
    m.box('plaster', (.36, .3, .5), at=(0, .22, .12), bevel=0)
    for x in (-.18, 0, .18): m.box('timber', (.028, .028, .5), at=(x, .07, .12), bevel=0)
    for z in (.12, .36, .6): m.box('timber', (.39, .33, .026), at=(0, .22, z), bevel=0)
    with m.part('roof'): m.gable('slate', (.42, .46, .4), at=(0, .22, .62), rot=90, wall='plaster'); [m.beam('timber', (q * .2, .0, .63), (0, .0, .99), .028, bevel=0) for q in (-1, 1)]; m.chimney(at=(.12, .32, .72), size=(.07, .07, .26), paint='castle'); m.lathe('gold', [(.012, 1.03), (.02, 1.08), (0, 1.16)], 5, at=(0, -.0, 0))
    wins(m, 2, -.09, .09, .055, .42, (.08, .13), frame='timber', arched=True); win(m, (0, .055, .68), (.08, .11), frame='timber', arched=True)
    with m.part('book'): openbook(m, (0, -.34, .08), .8, -38); [m.beam('timber', (x, -.36, 0), (x, -.3, .12), .035, bevel=0) for x in (-.26, .26)]; [m.beam('timber', (x, .02, 0), (x, -.02, .4), .035, bevel=0) for x in (-.26, .26)]
    for x, h in ((-.39, .1), (.39, .14)): m.cyl('cloth', .024, h, at=(x, -.3, .0), sides=6); m.ball('glow:fireHot', .02, at=(x, -.3, h + .02), sides=5, rows=3, squash=1.6)


def croc(m, at, s=1, rot=0):
    G, D = '#5f8f3f', '#3f6a2e'
    with m.move(at, rot, scale=s):
        tube(m, G, [(.62, .1, .1), (.4, -.02, .09), (.2, 0, .1), (-.1, 0, .11), (-.28, 0, .1)], [0, .05, .1, .11, .08], 6); m.box(G, (.32, .13, .055), at=(-.44, 0, .08), bevel=0, taper=(1, .8)); m.box(D, (.3, .12, .035), at=(-.42, 0, .02), bevel=0, tilt=(0, 10)); m.box('red', (.24, .08, .012), at=(-.42, 0, .06), bevel=0)
        for y in (-.045, .045): m.ball('gold', .026, at=(-.31, y, .16), sides=5, rows=3)
        for i in range(5): m.lathe(D, [(.03, 0), (0, .06)], 4, at=(-.16 + i * .13, 0, .19 - max(0, i - 2) * .025))
        for i in range(4): m.lathe('white', [(0, -.035), (.014, 0)], 3, at=(-.57 + i * .06, -.066, .08))
        for x in (-.14, .18): [tube(m, D, [(x, y * .07, .06), (x - .04, y * .17, .02)], [.035, .02], 4) for y in (-1, 1)]


def jar(m, at, s, c, thing_=None):
    with m.move(at, scale=s): m.lathe('glow:' + c, [(.36, 0), (.42, .1), (.42, .7), (.3, .82)], 7); m.lathe('woodDark', [(.33, .82), (.33, .95), (0, 1.0)], 7); m.ball(thing_ or 'dark', .15, at=(0, -.34, .4), sides=5, rows=3)


@building('cabinet', height=.24, stay=['jars'], fallen={'croc': dict(at=(.0, .02), rot=18, tilt=(0, 0), z=.1, scale=1.02, sink=0)}, drop=['roof', 'gone'], budget=110, wedges=3, rubble=0, extra=lambda m: m.poly('glass:#bfe6dc', [(.3, -.34, .02), (.4, -.3, .02), (.36, -.38, .08)], [(0, 1, 2)], toward=(0, -1, 1)))
def _(m):
    patch(m, 'castleDark', .44, .015); m.box('#3f6f6a', (.76, .42, .34), at=(0, .16, 0), bevel=0)
    for x in (-.38, -.13, .13, .38): m.box('gold', (.03, .03, .34), at=(x, -.05, 0), bevel=0)
    m.box('gold', (.8, .46, .03), at=(0, .16, .34), bevel=0)
    with m.part('roof'): m.box('bordeaux', (.76, .4, .2), at=(0, .18, .37), taper=(.8, .55), bevel=0); m.box('gold', (.6, .22, .02), at=(0, .18, .57), bevel=0); m.lathe('metal:gold', [(.05, .58), (.03, .64), (.05, .68), (0, .76)], 7, at=(0, .18, 0)); [win(m, (x, .02, .4), (.07, .1), arched=True, frame='gold') for x in (-.22, .22)]
    for x in (-.255, .255): face(m, 'glow:glow', [(-.095, 0), (.095, 0), (.095, .2), (-.095, .2)], -.055, (x, 0, .09))
    face(m, 'woodDark', [(-.07, 0), (.07, 0), (.07, .25), (-.07, .25)], -.056); face(m, 'glow:glow', [(-.04, .1), (.04, .1), (.04, .21), (-.04, .21)], -.06)
    with m.part('croc'): croc(m, (.0, -.13, .36), .68)
    for x in (-.3, .3): m.beam('metal:iron', (x, -.03, .36), (x * .6, -.13, .39), .012, bevel=0)
    with m.part('jars'):
        m.box('wood', (.32, .12, .1), at=(-.25, -.28, 0), bevel=0); m.box('wood', (.32, .12, .1), at=(.25, -.28, 0), bevel=0)
        for i, (x, s, c, t) in enumerate(((-.36, .15, GREEN, 'bone'), (-.25, .19, '#6fd8e8', 'banner'), (-.14, .14, '#f0b43c', 'dark'), (.15, .18, 'lilac', 'bone'), (.27, .14, GREEN, 'dark'), (.37, .17, '#f0b43c', 'banner'))): 
            with m.part('jars' if i in (0, 1, 3) else 'gone'): jar(m, (x, -.28, .1), s, c, t)


finish('public/models/era3.glb')
