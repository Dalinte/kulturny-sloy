import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *
begin(3)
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
    wins(m, 2, -.1, .1, -.172, .5, (.045, .08), rot=90, frame='castleDark', arched=True) if False else None


@building('windmill', height=.24, fallen={'sails': dict(at=(.0, -.12), z=.1, rot=12, tilt=(-62, 0), scale=.78, sink=.02)}, drop=['cap', 'deck'], budget=300)
def _(m):
    m.lathe('castle', [(.31, 0), (.29, .16)], 8, turn=.5, bevel=.01); m.lathe('wood', [(.265, .16), (.17, .72)], 8, turn=.5)
    for i, a in m.ring(8, 0, 22.5): m.beam('timber', (0, -.27, .16), (0, -.172, .73), .024, bevel=0)
    with m.part('deck'):
        m.lathe('timber', [(.36, .2), (.36, .225)], 8, turn=.5)
        for i, a in m.ring(8, .34, 22.5): m.box('timber', (.018, .018, .08), at=(0, 0, .22), bevel=0)
    with m.part('cap'): m.lathe('bordeaux', [(.23, .7), (.2, .76), (.12, .9), (0, .98)], 8, turn=.5)
    m.door(at=(0, -.285, 0), size=(.12, .15)); win(m, (0, -.232, .32), (.07, .1), frame='timber', arched=True); win(m, (0, -.2, .52), (.055, .08), frame='timber', arched=True)
    with m.part('sails'): m.sails(at=(0, -.2, .78), r=.5, width=.16, turn=22, wood='timber')
    for x, y in ((.3, -.26), (.37, -.18)): m.lathe('cloth', [(.05, 0), (.06, .05), (.025, .1), (.035, .12)], 6, at=(x, y, 0))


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


@building('monastery', height=.2, fallen={'belfry': dict(at=(.05, -.02), rot=60, tilt=(84, 0), scale=.85)}, drop=['roofs'], budget=330, rubble=5, wedges=4)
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
    timber(m, (.36, .42, .34), at=(0, .1, .06), roof=None, pitch=.01) if False else None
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
        B = '#4a3a30'; tube(m, B, [(-.25, .22, 0), (-.23, .22, .2), (-.28, .2, .42), (-.24, .2, .6)], [.06, .045, .035, .02], 6)
        for a, b, c in (((-.27, .2, .4), (-.4, .14, .56), (-.42, .12, .72)), ((-.25, .21, .32), (-.08, .16, .5), (.02, .14, .56)), ((-.12, .17, .46), (-.08, .18, .6), (-.03, .2, .7)), ((-.24, .2, .55), (-.3, .24, .72), (-.26, .24, .84)), ((-.24, .2, .58), (-.14, .2, .74), (-.12, .2, .84))): tube(m, B, [a, b, c], [.024, .016, 0], 4)
    with m.part('fence'):
        for a, b in (((-.41, -.4, 0), (-.1, -.4, 0)), ((.1, -.4, 0), (.41, -.4, 0)), ((-.41, -.4, 0), (-.41, .38, 0)), ((.41, -.4, 0), (.41, .38, 0))): m.fence('metal:iron', a, b, .15, .11)
        for x in (-.1, .1): m.box('castle', (.06, .06, .24), at=(x, -.4, 0), bevel=0); m.lathe('castleDark', [(.045, .24), (0, .3)], 4, at=(x, -.4, 0), turn=.5)
        hoop(m, 'metal:iron', .1, .018, .02, at=(0, -.4, .22), sides=8, a0=0, a1=180)
    m.ball('glow:glow', .03, at=(.0, -.4, .38), sides=6, rows=4); m.box('glow:glow', (.03, .03, .04), at=(.12, -.24, .02), bevel=0)


def mini(m, x, z, y, s=.1):
    m.ball('bone', s * .5, at=(x, y, z + s * .5), sides=6, rows=3, jitter=.05); [m.poly('dark', [(x + q - s * .13, y - s * .5, z + s * .4), (x + q + s * .13, y - s * .5, z + s * .4), (x + q + s * .1, y - s * .46, z + s * .68), (x + q - s * .1, y - s * .46, z + s * .68)], [(0, 1, 2, 3)]) for q in (-s * .2, s * .2)]; m.box('bone', (s * .5, s * .3, s * .25), at=(x, y - s * .22, z), bevel=0)


@building('ossuary', height=.42, stay=['wall'], fallen={'steeple': dict(at=(.22, .1), rot=-60, tilt=(80, 0), scale=.9, z=.05)}, drop=['roof', 'high'], budget=180, rubble=3)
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


finish('public/models/era3.glb')
