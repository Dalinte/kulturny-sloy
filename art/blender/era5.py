import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *
begin(5)


def cooling(m, r, h, at):
    p = [(r, 0), (r * .74, h * .42), (r * .62, h * .72), (r * .7, h)]
    with m.move(at):
        m.lathe('white', p, 12, smooth=False); m.lathe('red', [(r * .66, h * .86), (r * .715, h * .87), (r * .74, h * .97), (r * .7, h * .975)], 12); m.cyl('concreteDark', r * .6, .01, at=(0, 0, h - .004), sides=12)


@building('atomPlant', height=.26, budget=360, stay=['reactor'], drop=['band'])
def _(m):
    slab(m, .88, .86)
    with m.move((0, 0, .03)):
        cooling(m, .235, .72, (-.2, .17, 0)); cooling(m, .2, .58, (.23, .2, 0)); puffs(m, (-.18, .17, .78), 3, .12, .12, (.05, 0), paint='white'); puffs(m, (.24, .2, .63), 2, .1, .11, (.05, 0), paint='white')
        with m.part('reactor'): m.cyl('concrete', .2, .2, at=(.14, -.2, 0), sides=12); m.dome('metal:steel', .195, at=(.14, -.2, .2), sides=12, rows=3, squash=.8)
        with m.part('band'):
            m.lathe('glow:teal', [(.203, .1), (.206, .1), (.206, .15), (.203, .15)], 12, at=(.14, -.2, 0))
        m.box('concrete', (.3, .22, .17), at=(-.24, -.27, 0), bevel=.008); m.box('teal', (.32, .24, .025), at=(-.24, -.27, .17), bevel=0); wins(m, 3, -.33, -.15, -.38, .06, (.06, .07), frame='white')
        pipe(m, [(-.1, -.24, .1), (.0, -.24, .1)], .03, 'metal:steel'); pipe(m, [(.02, .17, .08), (.12, .17, .08)], .025, 'metal:steel')
        m.cyl('red', .014, .3, at=(-.36, -.2, .17), sides=5); lamp(m, (-.36, -.2, .48))

C, CD = 'concrete', 'concreteDark'


def car(m, at, c, rot=0, s=1):
    with m.move(at, rot, scale=s): m.box(c, (.09, .19, .045), at=(0, 0, .02), bevel=0); m.box('glassDark', (.08, .1, .04), at=(0, .01, .065), bevel=0, taper=.8); m.box('dark', (.1, .03, .03), at=(0, -.06, 0), bevel=0); m.box('dark', (.1, .03, .03), at=(0, .06, 0), bevel=0)


def palm(m, at, h, r=.1, n=6):
    x, y, z = at; tube(m, '#8a6238', [(x, y, z), (x + .02, y, z + h * .5), (x, y, z + h)], [.02, .015, .012], 5)
    for i in range(n):
        a = 6.28 * i / n + .3; c, s = math.cos(a), math.sin(a); w = .035
        m.poly(('leaf', 'leafDark')[i % 2], [(x, y, z + h), (x + c * r * .55 - s * w, y + s * r * .55 + c * w, z + h + .035), (x + c * r * .55 + s * w, y + s * r * .55 - c * w, z + h + .035), (x + c * r * 1.15, y + s * r * 1.15, z + h - .05), (x + c * r * .5, y + s * r * .5, z + h + .0)], [(0, 2, 1), (1, 2, 3), (0, 1, 4), (1, 3, 4), (3, 2, 4), (2, 0, 4)])


def bones(m, at, s, rot=0):
    """Скелет ящера в прыжке, голова на -Y."""
    B = 'bone'
    with m.move(at, rot, scale=s):
        tube(m, B, [(0, .95, .3), (0, .55, .42), (0, .15, .55), (0, -.25, .66), (0, -.5, .9)], [0, .04, .055, .05, .045], 5)
        m.box(B, (.17, .36, .1), at=(0, -.66, .92), bevel=0, tilt=(8, 0)); m.box(B, (.14, .3, .045), at=(0, -.64, .82), bevel=0, tilt=(22, 0)); [m.box('dark', (.02, .06, .05), at=(q, -.58, .96), bevel=0) for q in (-.085, .085)]
        for i in range(4): hoop(m, B, .13 - .012 * i, .03, .03, at=(0, -.18 + i * .12, .5 - i * .035), sides=6, a0=0, a1=360)
        for q in (-1, 1): tube(m, B, [(q * .05, .2, .5), (q * .13, .02, .32), (q * .12, .18, .14), (q * .13, .05, 0)], [.045, .035, .025, .03], 4); tube(m, B, [(q * .08, -.25, .55), (q * .12, -.38, .45)], .02, 4)


@building('museum', height=.24, stay=['rex'], drop=['top'], budget=260, rubble=5, wedges=4, floor=.02)
def _(m):
    slab(m, .88, .86, .025); at = (.06, .1, 0); m.lathe('glow:glow', [(.215, .02), (.325, .56)], 14, at=at)
    m.box('white', (.26, .4, .16), at=(-.28, .14, .02), bevel=.01); m.box('glow:glow', (.2, .01, .08), at=(-.28, -.063, .05), bevel=0); m.box('white', (.24, .12, .025), at=(-.28, -.1, .15), bevel=0)
    for i in range(4):
        r = .235 + i * .036; z = .05 + i * .145
        with m.part('top' if i > 1 else ''): m.lathe('white', [(r - .03, z), (r + .012, z + .012), (r + .03, z + .088), (r - .03, z + .088)], 16, at=at)
    with m.part('top'):
        m.cyl(CD, .345, .012, at=(at[0], at[1], .565), sides=16); tube(m, 'white', [(at[0] + math.cos(a) * r, at[1] + math.sin(a) * r, .58 + q * .09) for a, r, q in ((i * .55, .345 - .0105 * i, i / 23) for i in range(24))], [.034 - .0008 * i for i in range(24)], 4); m.dome('glass:glass5', .09, at=(at[0], at[1], .59), sides=10, rows=3)
    face(m, 'dark', arch(.13, .17), -.16, (at[0] - .12, 0, .02)); m.box('red', (.05, .012, .22), at=(-.38, -.07, .16), bevel=0)
    with m.part('rex'): m.box('#5b6266', (.6, .17, .035), at=(.1, -.33, .02), bevel=0); bones(m, (.14, -.33, .055), .34, 90)


def lattice(m, paint, x, y, w, h, n, z=0):
    for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)): m.beam(paint, (x + a * w / 2, y + b * w / 2, z), (x + a * w / 2, y + b * w / 2, z + h), .02, bevel=0)
    for i in range(n):
        q = z + h * i / n; k = -1 if i % 2 else 1
        m.beam(paint, (x - k * w / 2, y - w / 2, q), (x + k * w / 2, y - w / 2, q + h / n), .014, bevel=0); m.beam(paint, (x - w / 2, y - k * w / 2, q), (x - w / 2, y + k * w / 2, q + h / n), .014, bevel=0); m.box(paint, (w, w, .014), at=(x, y, q + h / n - .01), bevel=0)


@building('spaceport', height=.24, stay=['pad'], fallen={'nose': dict(at=(-.12, -.12), rot=55, tilt=(82, 0), scale=.95, z=.06)}, drop=['arms'], budget=260, rubble=4, floor=.04)
def _(m):
    with m.part('pad'): m.box(CD, (.88, .86, .04), bevel=.006); m.cyl(C, .26, .05, at=(-.1, -.03, .03), sides=12); m.cyl('dark', .15, .012, at=(-.1, -.03, .078), sides=10); [m.box('yellow', (.05, .02, .012), at=(-.4 + i * .1, -.41, .036), bevel=0) for i in range(9)]
    c = (-.1, -.03, 0)
    m.lathe('white', [(.09, .16), (.115, .3), (.115, .72)], 12, at=c); m.lathe('metal:steel', [(.1, .1), (.06, .18)], 10, at=c)
    with m.part('nose'): m.lathe('white', [(.115, .72), (.105, .95), (.08, 1.08)], 12, at=c); m.lathe('red', [(.083, 1.07), (.05, 1.22), (0, 1.36)], 12, at=c); disc(m, 'glow:ice', .04, .02, at=(c[0], c[1] - .1, .86), sides=8); m.lathe('red', [(.117, .72), (.119, .73), (.119, .77), (.115, .78)], 12, at=c, open=True)
    for i, a in ((0, 0), (1, 120), (2, 240)):
        with m.move(c, rot=a + 20): m.poly('red', [(-.012, -.1, .46), (.012, -.1, .46), (.012, -.1, .16), (-.012, -.1, .16), (-.012, -.24, .1), (.012, -.24, .1), (-.012, -.24, .2), (.012, -.24, .2)], [(0, 1, 2, 3), (3, 2, 5, 4), (4, 5, 7, 6), (6, 7, 1, 0), (0, 3, 4, 6), (1, 7, 5, 2)])
    lattice(m, '#e2703a', .22, .12, .14, 1.0, 5, .04)
    with m.part('arms'):
        for z in (.52, .86): m.beam('metal:steel', (.2, .1, z), (.0, .01, z), .035, bevel=0)
        m.cyl('metal:iron', .01, .16, at=(.22, .12, 1.04), sides=4); lamp(m, (.22, .12, 1.21), .024); lamp(m, (.16, .05, 1.07), .018)
    m.ball('metal:steel', .085, at=(.3, -.27, .15), sides=9, rows=6); [m.cyl(CD, .012, .1, at=(.3 + x, -.27 + y, .03), sides=4) for x, y in ((-.05, -.05), (.05, -.05), (0, .06))]; m.box(C, (.16, .14, .12), at=(-.33, .3, .03), bevel=0); wins(m, 2, -.37, -.29, .23, .07, (.045, .05), frame='white')
    pipe(m, [(.22, -.25, .08), (.02, -.12, .08)], .018, 'metal:steel', flange=False)


def biome(m, c, r, z=.0, ribs=8):
    x, y = c; rows = ((1, 0), (.93, .42), (.68, .78), (.0, 1.02))
    with m.move((x, y, z)):
        m.lathe('white', [(r * 1.06, 0), (r * 1.06, .035), (r * .97, .035), (r * .97, .0)], ribs * 2, open=True); m.cyl('leafDark', r * .96, .02, sides=ribs * 2)
        with m.part('glass'):
            for i in range(ribs):
                a = 2 * math.pi * (i + .5) / ribs - math.pi / 2; b = a + 2 * math.pi / ribs; tube(m, 'white', [(math.cos(a) * r * q, math.sin(a) * r * q, h * r) for q, h in rows], .011, 3); mid = (a + b) / 2; back = math.sin(mid) > -.2
                for j in range(3):
                    if j == 0 or back:
                        v = [(math.cos(t) * r * q, math.sin(t) * r * q, h * r) for q, h, t in ((rows[j][0], rows[j][1], a), (rows[j][0], rows[j][1], b), (rows[j + 1][0], rows[j + 1][1], b), (rows[j + 1][0], rows[j + 1][1], a))]
                        if j == 2: v = v[:3]
                        k = -1 if back and math.sin(mid) > .3 else 1
                        for w in ((1, -1) if back else (1,)): m.poly('glass:#bfeee6' if j else 'glass:glass5', v, [tuple(range(len(v)))], toward=(math.cos(mid) * w, math.sin(mid) * w, .3 * w))
            m.ball('white', .022, at=(0, 0, r * 1.03), sides=6, rows=3)


@building('greenhouse', height=.3, drop=['glass'], stay=['wild'], budget=200, rubble=4, extra=lambda m: [tube(m, 'white', [(-.4, .1, 0), (-.37, .1, .16), (-.27, .1, .3), (-.14, .1, .33)], .013, 4), tube(m, 'white', [(-.2, .36, 0), (-.19, .33, .16), (-.16, .24, .3)], .013, 4), m.ball('leaf', .1, at=(.24, -.12, .1), sides=7, rows=4), m.ball('leafDark', .08, at=(.1, -.3, .06), sides=6, rows=4), m.ball('leaf', .07, at=(-.32, -.24, .05), sides=6, rows=4)])
def _(m):
    slab(m, .88, .86, .02, paint='grass'); biome(m, (-.13, .12), .3, .02); biome(m, (.23, -.16), .2, .02, 7)
    with m.part('wild'): palm(m, (-.15, .06, .03), .19, .15); palm(m, (-.0, .16, .03), .13, .1, 5)
    palm(m, (-.27, .14, .03), .13, .1, 5); palm(m, (.23, -.18, .03), .11, .11)
    for x, y, c in ((-.2, -.06, 'red'), (-.08, -.04, 'yellow'), (.17, -.24, 'red'), (.3, -.22, 'yellow'), (-.3, .02, 'lilac')): m.ball(c, .025, at=(x, y, .055), sides=5, rows=3)
    m.box('white', (.12, .1, .13), at=(-.13, -.2, .02), bevel=0); face(m, 'glow:glow', arch(.075, .1), -.252, (-.13, 0, .02)); m.box(CD, (.12, .18, .012), at=(-.13, -.33, .018), bevel=0); m.tree(at=(.36, .3, .02), r=.07, height=.24); m.ball('leaf', .05, at=(-.36, -.32, .05), sides=6, rows=4); m.ball('leafDark', .05, at=(.04, -.36, .05), sides=6, rows=4)


@building('tvTower', height=.23, stay=['base'], fallen={'needle': dict(at=(.0, -.08), rot=62, tilt=(82, 0), scale=1, z=.13)}, drop=['tip'], budget=240, rubble=4, floor=.03)
def _(m):
    slab(m, .74, .7, .03); 
    with m.part('base'): m.cyl(C, .26, .09, at=(0, .04, .03), sides=14); m.lathe('glow:glow', [(.264, .06), (.264, .095)], 14, at=(0, .04, 0), open=True); m.cyl('teal', .28, .02, at=(0, .04, .12), sides=14)
    for i, a in m.ring(4, 0, 45): tube(m, C, [(0, -.22 + .0, .1), (0, -.1, .28), (0, -.035, .56)], [.04, .03, .02], 4)
    m.lathe(C, [(.06, .12), (.036, .82)], 8, at=(0, 0, 0))
    with m.part('needle'):
        m.lathe('white', [(.034, .8), (.026, 1.0)], 8); m.ball('metal:steel', .145, at=(0, 0, .86), sides=12, rows=7); m.lathe('glow:glow', [(.143, .835), (.149, .85), (.149, .88), (.143, .895)], 12, open=True); m.lathe('teal', [(.12, .945), (.11, .965), (.06, .985)], 12, open=True)
        for i in range(4): m.lathe(('red', 'white')[i % 2], [(.024 - i * .004, 1.0 + i * .1), (.02 - i * .004, 1.1 + i * .1)], 6)
    with m.part('tip'): m.lathe('red', [(.008, 1.4), (.006, 1.5)], 5); lamp(m, (0, 0, 1.51), .026); [lamp(m, (math.cos(a) * .155, math.sin(a) * .155, .865), .02) for a in (-2.4, -1.57, -.74)]; lamp(m, (0, -.03, 1.2), .018)
    m.lathe('white', [(.0, 0), (.06, .02), (.075, .05), (.065, .05), (0, .03)], 9, at=(.27, -.26, .1), tilt=(35, 0), open=True); m.cyl(CD, .015, .09, at=(.27, -.25, .03), sides=5); m.lathe('white', [(.0, 0), (.05, .02), (.06, .04), (.05, .04), (0, .03)], 9, at=(-.27, -.27, .09), tilt=(35, 20), open=True); m.cyl(CD, .015, .08, at=(-.27, -.26, .03), sides=5)


@building('memorial', height=.26, stay=['fire'], budget=240, rubble=5, floor=.045, wedges=4, extra=lambda m: [m.box('stone', (.2, .13, .02), at=(x, y, .06), rot=r, tilt=(t, 0), bevel=0) for x, y, r, t in ((-.22, -.26, 15, 10), (.24, -.24, -25, 20), (.05, -.36, 60, 5))])
def _(m):
    m.box(CD, (.86, .84, .025), bevel=0); m.box(C, (.74, .7, .02), at=(0, .02, .025), bevel=0); W = '#e3e1da'
    for s in (-1, 1):
        n = 5; v = []
        for i in range(n + 1):   # крыло: полоса, которая поднимается к середине и отгибается наружу
            t = i / n; x = s * (.4 - .3 * t); y = -.12 + .34 * math.sin(t * 1.5); h = .16 + .82 * t ** 1.7
            v += [(x, y, .04), (x, y + .07, .04), (x + s * .05 * t, y + .07, h), (x + s * .05 * t, y, h)]
        f = [(4 * i + p, 4 * i + (p + 1) % 4, 4 * (i + 1) + (p + 1) % 4, 4 * (i + 1) + p) for i in range(n) for p in range(4)] + [(0, 1, 2, 3), tuple(4 * n + p for p in range(4))]
        m.poly(W, v, f, jitter=.02)
        for r in range(3):
            i = 1 + r; t = (i + .5) / n; m.poly('#8e9291', [(v[4 * i][0], v[4 * i][1] - .004, .1), (v[4 * (i + 1)][0], v[4 * (i + 1)][1] - .004, .1), (v[4 * (i + 1)][0], v[4 * (i + 1)][1] - .004, .16 + .06 * r), (v[4 * i][0], v[4 * i][1] - .004, .16 + .06 * r)], [(0, 1, 2, 3)])
    with m.part('fire'):
        P = [(math.cos(math.radians(90 + 36 * i)) * (.17 if i % 2 == 0 else .075), math.sin(math.radians(90 + 36 * i)) * (.17 if i % 2 == 0 else .075)) for i in range(10)]
        m.cyl('#5b6266', .2, .03, at=(0, -.16, .04), sides=12); m.extrude('metal:gold', P, .025, at=(0, -.16, .07), flat=True); m.cyl('dark', .05, .02, at=(0, -.16, .09), sides=8)
    flame(m, (0, -.16, .1), .4, .085)
    for x in (-.36, .36): m.box('leafDark', (.09, .3, .05), at=(x, -.24, .04), bevel=0); [m.ball('red', .022, at=(x, -.34 + i * .1, .1), sides=5, rows=3) for i in range(3)]


@building('robotPlant', height=.22, fallen={'arm': dict(at=(.05, -.05), rot=-20, tilt=(80, 0), scale=.85, z=.05)}, budget=170, rubble=2, wedges=3, extra=lambda m: [m.gear('metal:steel', .09, 8, .03, at=(-.28, -.33, .02)), m.box('white', (.09, .08, .08), at=(.3, -.34, .01), rot=25, bevel=0), m.box('glow:teal', (.05, .01, .02), at=(.283, -.378, .045), rot=25, bevel=0)])
def _(m):
    slab(m, .88, .86, .025); m.box('white', (.8, .5, .3), at=(0, .13, .02), bevel=.01); m.box('teal', (.815, .515, .05), at=(0, .13, .22), bevel=0); m.box(CD, (.76, .46, .03), at=(0, .13, .32), bevel=0)
    m.poly('dark', [(-.13, -.128, .03), (.13, -.128, .03), (.13, -.128, .2), (-.13, -.128, .2)], [(0, 1, 2, 3)]); [m.poly('yellow' if i % 2 else 'dark', [(-.16 + i * .04, -.13, .2), (-.12 + i * .04, -.13, .2), (-.12 + i * .04, -.13, .225), (-.16 + i * .04, -.13, .225)], [(0, 1, 2, 3)]) for i in range(8)]
    wins(m, 2, -.31, -.21, -.12, .08, (.075, .09), frame=CD); wins(m, 2, .21, .31, -.12, .08, (.075, .09), frame=CD)
    m.box('metal:iron', (.2, .3, .05), at=(0, -.27, .02), bevel=0); m.box('dark', (.17, .3, .01), at=(0, -.272, .068), bevel=0)
    for y in (-.2, -.34): m.box('white', (.08, .06, .08), at=(0, y, .075), bevel=0); m.box('glow:teal', (.05, .01, .02), at=(0, y - .032, .12), bevel=0); m.box('metal:steel', (.05, .05, .045), at=(0, y, .155), bevel=0); m.box('glow:ice', (.03, .01, .015), at=(0, y - .026, .175), bevel=0)
    with m.part('arm'):
        Y = 'yellow'; m.cyl('metal:iron', .13, .05, at=(-.14, .16, .34), sides=10); m.lathe(Y, [(.1, .39), (.075, .5)], 10, at=(-.14, .16, 0))
        m.beam(Y, (-.14, .16, .5), (-.22, .12, .92), .1, bevel=.01); tube(m, 'metal:iron', [(-.22, .05, .92), (-.22, .2, .92)], .07, 8); m.beam(Y, (-.22, .12, .92), (.16, .02, 1.05), .08, bevel=.01); tube(m, 'metal:iron', [(.16, -.04, 1.05), (.16, .08, 1.05)], .055, 8)
        m.beam(Y, (.16, .02, 1.05), (.22, -.02, .82), .055, bevel=0); m.box('metal:iron', (.13, .06, .04), at=(.22, -.02, .79), bevel=0); [m.box('metal:iron', (.03, .05, .1), at=(.22 + q * .055, -.02, .7), bevel=0) for q in (-1, 1)]
    m.box('white', (.08, .08, .07), at=(.22, -.02, .68), bevel=0)
    m.cyl('metal:steel', .045, .14, at=(.3, .28, .34), sides=8); lamp(m, (-.33, .3, .37), .025)


@building('skyscraper', height=.19, seed=2, fallen={'crown': dict(at=(.1, -.12), rot=40, tilt=(80, 0), scale=.8, z=.03)}, stay=['vault'], drop=['mid'], budget=230, rubble=6, wedges=4, extra=lambda m: [disc(m, 'metal:steel', .11, .05, at=(-.2, -.2, .15), sides=10, rot=-20), hoop(m, 'metal:gold', .05, .02, .03, at=(-.21, -.25, .15), sides=8, rot=-20), m.cyl('gold', .035, .03, at=(-.02, -.34, .02), sides=7), m.cyl('gold', .035, .03, at=(-.09, -.37, .02), sides=7)])
def _(m):
    slab(m, .8, .8, .025); G, D = 'metal:#e3b65c', '#6e5330'
    def tier(w, z, h, n):
        m.box(D, (w * .95, w * .95, h), at=(0, .03, z), bevel=0)
        for i in range(n + 1):
            x = -w / 2 + w * i / n
            for y in (.03 - w / 2,): m.box(G, (w / n * .34, .03, h), at=(x, y, z), bevel=0)
            for s in (-1, 1): m.box(G, (.03, w / n * .34, h), at=(s * w / 2, .03 + x, z), bevel=0)
        m.box(G, (w * 1.05, w * 1.05, .025), at=(0, .03, z + h - .012), bevel=0); fl = max(2, round(h / .075))
        for f in range(fl):
            for i in range(n):
                if random.random() < .75:
                    x = -w / 2 + w * (i + .5) / n; q = w / n * .28; a = z + h * (f + .18) / fl; b = z + h * (f + .8) / fl
                    m.poly('glow:glow', [(x - q, .03 - w * .478, a), (x + q, .03 - w * .478, a), (x + q, .03 - w * .478, b), (x - q, .03 - w * .478, b)], [(0, 1, 2, 3)], jitter=.08)
    tier(.56, .02, .26, 4)
    with m.part('mid'): tier(.42, .28, .4, 3); tier(.3, .68, .3, 2)
    with m.part('crown'): m.box(G, (.22, .22, .12), at=(0, .03, .98), bevel=0); m.box(G, (.15, .15, .09), at=(0, .03, 1.1), bevel=0); face(m, 'glow:glow', arch(.1, .1), -.083, (0, 0, .99)); m.lathe(G, [(.075, 1.19), (.03, 1.28), (.012, 1.34), (0, 1.52)], 6, at=(0, .03, 0)); lamp(m, (0, .03, 1.5), .02)
    m.box('red', (.2, .1, .015), at=(0, -.3, .13), bevel=0); face(m, 'glow:glow', [(-.06, 0), (.06, 0), (.06, .1), (-.06, .1)], -.275, (0, 0, .03)); m.tree(at=(-.32, -.32, .02), r=.05, height=.16); m.tree(at=(.32, -.32, .02), r=.05, height=.16)


@building('mall', height=.2, fallen={'ball': dict(at=(.12, .02), sink=.09, rot=40, tilt=(30, 0), scale=.95)}, stay=['cars'], budget=140, rubble=3, wedges=4, extra=lambda m: [m.box('white', (.012, .13, .006), at=(-.38 + i * .1, -.34, .026), bevel=0) for i in range(8)])
def _(m):
    slab(m, .9, .88, .022, paint='#7c868a'); m.box('white', (.84, .52, .26), at=(0, .15, .02), bevel=.01); m.box('red', (.855, .535, .05), at=(0, .15, .2), bevel=0); m.box(CD, (.78, .46, .02), at=(0, .15, .272), bevel=0)
    m.box('glass:glass5', (.3, .08, .24), at=(0, -.12, .02), bevel=0); [m.poly('glow:glow', [(x - .035, -.163, .04), (x + .035, -.163, .04), (x + .035, -.163, .17), (x - .035, -.163, .17)], [(0, 1, 2, 3)]) for x in (-.09, 0, .09)]; m.box('white', (.34, .14, .025), at=(0, -.14, .25), bevel=0)
    for x in (-.31, .31): m.poly('glow:glow', [(x - .08, -.113, .05), (x + .08, -.113, .05), (x + .08, -.113, .16), (x - .08, -.113, .16)], [(0, 1, 2, 3)]); m.box('teal', (.05, .01, .07), at=(x - .02, -.118, .05), bevel=0)
    m.cyl(CD, .1, .06, at=(0, .12, .28), sides=10)
    with m.part('ball'): m.ball('red', .25, at=(0, .12, .55), sides=14, rows=8, smooth=True, jitter=.0); m.lathe('white', [(.249, .515), (.254, .53), (.254, .57), (.249, .585)], 14, at=(0, .12, 0), open=True)
    with m.part('cars'):
        for x, c, y in ((-.33, 'yellow', -.32), (-.19, 'teal', -.33), (.33, 'red', -.32)): car(m, (x, y, .02), c)
    car(m, (.19, -.33, .02), 'white'); [m.box('white', (.012, .15, .006), at=(-.4 + i * .14, -.33, .02), bevel=0) for i in range(7)]; [m.box('metal:steel', (.1, .08, .05), at=(x, .3, .28), bevel=0) for x in (-.28, .28)]


@building('cryoVault', height=.27, stay=['low'], drop=['pipes', 'high'], budget=140, rubble=4, wedges=3, extra=lambda m: [m.lathe('metal:#aebfc8', [(.14, 0), (.17, .04), (.17, .4)], 9, at=(.02, .16, .2), rot=70, tilt=(90, 0)), m.cyl('dark', .15, .008, at=(.4, .02, .2), rot=70, tilt=(90, 0), sides=9)] and [tube(m, 'glass:ice', [(x, y, 0), (x + .02, y - .03, h)], [.035, 0], 4) for x, y, h in ((.0, -.36, .14), (.1, -.38, .1), (-.38, -.34, .12))])
def _(m):
    slab(m, .88, .86, .03)
    def tank(x, z, r, y0=-.26, y1=.36):
        with m.move((x, y1, z), tilt=(90, 0)):
            L = y1 - y0; m.lathe('metal:#c3dbe6', [(r * .6, -.05), (r, .02), (r, L - .02), (r * .8, L + .03)], 12); [m.lathe('metal:steel', [(r * 1.0, q * L), (r * 1.07, q * L + .015), (r * 1.0, q * L + .03)], 12, open=True) for q in (.12, .5, .86)]
        disc(m, 'glow:ice', r * .55, .012, at=(x, y0 - .028, z), sides=10); hoop(m, 'metal:steel', r * .55, r * .14, .03, at=(x, y0 - .03, z), sides=10); m.box('glassDark', (r * .3, .01, r * .75), at=(x, y0 - .043, z - r * .4), bevel=0); m.ball('glassDark', r * .16, at=(x, y0 - .04, z + r * .3), sides=5, rows=3)
        v = [(math.cos(t) * r * 1.035, y, math.sin(t) * r * 1.035) for t in (.75, 1.2, 1.57, 1.95, 2.4) for y in (y0 + .06, y1 - .05)]; m.poly('white', [(x + a, b + random.uniform(-.03, .03), z + c) for a, b, c in v], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(4)], toward=(0, 0, 1))
    for x in (-.21, .21):
        with m.part('low' if x < 0 else 'mid'): tank(x, .23, .185); [m.box(CD, (.3, .05, .1), at=(x, y, .03), bevel=0) for y in (-.12, .22)]
    with m.part('high'): tank(0, .55, .175, -.2, .34)
    with m.part('pipes'):
        pipe(m, [(-.39, .1, .03), (-.41, .1, .5), (-.2, .1, .62)], .02, 'metal:steel', flange=False); pipe(m, [(.39, .0, .03), (.41, .0, .5), (.2, .0, .62)], .02, 'metal:steel', flange=False); m.cyl('metal:steel', .03, .12, at=(0, .1, .72), sides=8); lamp(m, (0, .1, .86), .022, 'glow:ice')
    for x in (-.32, -.12, .14, .3): tube(m, 'white', [(x, -.25, .08), (x, -.26, .0)], [.02, 0], 4)
    m.box('white', (.14, .1, .14), at=(0, -.37, .03), bevel=0); m.poly('glow:ice', [(-.05, -.422, .09), (.05, -.422, .09), (.05, -.422, .15), (-.05, -.422, .15)], [(0, 1, 2, 3)]); patch(m, 'white', .13, .012, at=(.27, -.31, .03), sides=8)


@building('bunker', height=.24, stay=['gate'], budget=200, rubble=4, wedges=3)
def _(m):
    m.lathe('grass', [(.45, 0), (.42, .05), (.4, .06)], 12); m.lathe('#8f9a86', [(.4, .04), (.38, .14), (.28, .27), (.13, .34), (0, .355)], 12, at=(0, .04, 0), jitter=.05)
    for a, r, z, c in ((60, .27, .27, 'leafDark'), (150, .3, .24, 'grass'), (230, .22, .29, 'leafDark'), (330, .3, .24, 'grass')): m.ball(c, .1, at=(math.cos(math.radians(a)) * r, .04 + math.sin(math.radians(a)) * r, z - .02), sides=7, rows=3, squash=.45)
    with m.part('gate'):
        m.extrude(C, [(-.27, 0), (.27, 0), (.24, .3), (.15, .38), (-.15, .38), (-.24, .3)], .22, at=(0, -.29, 0), bevel=.01)
        disc(m, 'dark', .155, .012, at=(0, -.395, .18), sides=14); hoop(m, 'yellow', .135, .03, .03, at=(0, -.405, .18), sides=14); disc(m, 'metal:steel', .135, .03, at=(0, -.39, .18), sides=14)
        hoop(m, 'metal:iron', .065, .018, .02, at=(0, -.44, .18), sides=9); [m.beam('metal:iron', (-math.cos(a) * .07, -.435, .18 - math.sin(a) * .07), (math.cos(a) * .07, -.435, .18 + math.sin(a) * .07), .014, bevel=0) for a in (0, 1.05, 2.1)]
        for q in (-1, 1): m.ball('glow:red' if q < 0 else 'glow:glow', .022, at=(q * .2, -.41, .3), sides=6, rows=3)
        for i in range(5): m.box('yellow' if i % 2 else 'dark', (.06, .012, .035), at=(-.12 + i * .06, -.402, .345), bevel=0) if i < 5 else None
    m.lathe(C, [(.04, .28), (.04, .42), (.065, .43), (.05, .47), (0, .48)], 7, at=(-.19, .16, 0)); m.lathe(C, [(.04, .28), (.04, .4), (.065, .41), (.05, .45), (0, .46)], 7, at=(.2, .2, 0)); tube(m, 'metal:iron', [(.03, .08, .3), (.03, .08, .52), (.03, .0, .54)], .02, 6); m.cyl('metal:iron', .008, .3, at=(-.05, .2, .33), sides=4); lamp(m, (-.05, .2, .64), .018)


# --- вторая волна -------------------------------------------------------------------------
@building('megaBlock', height=.36, drop=['roof'], budget=330, wedges=4, rubble=6, extra=lambda m: [m.box('concrete', (.26, .2, .025), at=(.16, -.28, .05), rot=20, tilt=(18, 8), bevel=0), m.box('concrete', (.2, .16, .025), at=(-.1, -.33, .03), rot=-25, tilt=(-14, 0), bevel=0)])
def _(m):
    slab(m, .88, .86, .025)
    for i, (x, y, w, d, h, c) in enumerate(((-.26, .2, .3, .28, 1.12, 'concrete'), (.06, .16, .28, .28, .84, '#c4cbc9'), (.31, .1, .22, .28, .56, 'concrete'))):
        m.box(c, (w, d, h), at=(x, y, .02), bevel=0); n = round(h / .094); k = 4 if w > .25 else 3; f = y - d / 2
        m.box(('teal', 'red', 'yellow')[i], (.03, d + .015, h), at=(x - w / 2 + .012, y, .02), bevel=0)
        for r in range(n):
            z = .05 + r * .094; m.poly('concreteDark', [(x - w / 2 + .03, f - .003, z - .012), (x + w / 2, f - .003, z - .012), (x + w / 2, f - .003, z), (x - w / 2 + .03, f - .003, z)], [(0, 1, 2, 3)])
            for q in range(k): a = x - w / 2 + .05 + (w - .06) * q / k; m.poly('glow:glow' if random.random() < .52 else 'glassDark', [(a, f - .004, z + .012), (a + (w - .06) / k * .68, f - .004, z + .012), (a + (w - .06) / k * .68, f - .004, z + .062), (a, f - .004, z + .062)], [(0, 1, 2, 3)], jitter=.08)
            for q in range(2): b = y - d * .3 + q * d * .4; m.poly('glow:glow' if random.random() < .4 else 'glassDark', [(x + w / 2 + .003, b, z + .012), (x + w / 2 + .003, b + d * .2, z + .012), (x + w / 2 + .003, b + d * .2, z + .062), (x + w / 2 + .003, b, z + .062)], [(0, 1, 2, 3)], toward=(1, 0, 0)) if (i == 2 or z > (.84, .56)[i]) else None
        with m.part('roof'): m.box(CD, (w * .4, d * .4, .06), at=(x, y + .03, h + .02), bevel=0); m.cyl('metal:iron', .006, .13, at=(x + w * .25, y, h + .02), sides=4)
    lamp(m, (-.185, .2, 1.28), .018); [m.tree(at=(x, y, .02), r=.06, height=.19) for x, y in ((-.35, -.18), (-.02, -.26), (.36, -.22))]; m.box('grass', (.5, .16, .012), at=(-.1, -.28, .022), bevel=0); car(m, (.24, -.33, .025), 'yellow', 70, .85); car(m, (-.2, -.38, .025), 'red', 90, .85)


@building('dam', height=.34, drop=['jet', 'lake'], budget=300, wedges=5, rubble=6, extra=lambda m: [m.box('concrete', (.16, .12, .1), at=(-.05, -.2, .02), rot=30, tilt=(20, 0), bevel=0), m.box('concrete', (.12, .1, .08), at=(.12, -.28, .01), rot=-20, tilt=(0, 20), bevel=0)])
def _(m):
    m.box('#7d8a6a', (.9, .88, .02), bevel=0); n = 10; H = .66; c = (0, -.42)   # стена выгнута к водохранилищу
    A = [math.radians(138 - 96 * i / n) for i in range(n + 1)]; v = []
    for a in A:
        for r, z in ((.62, .02), (.72, H), (.8, H), (.8, .02)): v.append((c[0] + math.cos(a) * r * .8, c[1] + math.sin(a) * r, z))
    m.poly('concrete', v, [(4 * i + p, 4 * i + (p + 1) % 4, 4 * (i + 1) + (p + 1) % 4, 4 * (i + 1) + p) for i in range(n) for p in range(4)] + [(0, 1, 2, 3), tuple(4 * n + p for p in range(4))], jitter=.03)
    for i in range(n + 1): x, y = c[0] + math.cos(A[i]) * .715 * .8, c[1] + math.sin(A[i]) * .715; m.box(CD, (.03, .03, .035), at=(x, y, H), bevel=0); m.beam(CD, (c[0] + math.cos(A[i]) * .612 * .8, c[1] + math.sin(A[i]) * .612, .02), (c[0] + math.cos(A[i]) * .712 * .8, c[1] + math.sin(A[i]) * .712, H), .02, bevel=0) if i % 2 == 0 else None
    with m.part('lake'): m.poly('water', [(c[0] + math.cos(a) * .79 * .8, c[1] + math.sin(a) * .79, H - .07) for a in A] + [(.44, .44, H - .07), (-.44, .44, H - .07)], [tuple(range(n + 3))], toward=(0, 0, 1)); m.poly('#4f7f93', [(-.44, .44, .02), (.44, .44, .02), (.44, .44, H - .07), (-.44, .44, H - .07)], [(0, 1, 2, 3)], toward=(0, 1, 0))
    for s in (-1, 1): rock(m, '#8a8278', (.24, .5, .74), at=(s * .37, .2, 0), sides=7, top=.8); rock(m, '#7a736a', (.18, .3, .34), at=(s * .38, -.12, 0), sides=6); m.tree(at=(s * .36, -.12, .3), r=.06, height=.2, kind='pine')
    with m.part('jet'):
        for x in (-.13, 0, .13): tube(m, 'white', [(x, .22, .46), (x * 1.05, .12, .42), (x * 1.1, .02, .26), (x * 1.15, -.06, .04)], [.034, .042, .05, .07], 6, smooth=True)
        for i in range(8): m.ball('white', random.uniform(.035, .055), at=(-.2 + i * .057, -.09 - (i % 2) * .05, .04), sides=6, rows=3)
    m.poly('water', [(-.28, .1, .026), (.28, .1, .026), (.2, -.2, .026), (.26, -.44, .026), (-.2, -.44, .026), (-.26, -.2, .026)], [tuple(range(6))], toward=(0, 0, 1)); [m.box('dark', (.06, .03, .05), at=(x, .235, .43), bevel=0) for x in (-.13, 0, .13)]
    m.box('white', (.15, .12, .1), at=(.3, -.32, .02), bevel=0); m.box('teal', (.17, .14, .02), at=(.3, -.32, .12), bevel=0); wins(m, 2, .265, .335, -.381, .05, (.04, .045), frame='white')


def tractor(m, at, s=1, rot=0, c='#4f9e3c'):
    with m.move(at, rot, scale=s):
        m.box(c, (.15, .26, .11), at=(0, -.1, .1), bevel=.01); m.box('dark', (.11, .01, .07), at=(0, -.235, .12), bevel=0); m.box(c, (.17, .16, .07), at=(0, .1, .1), bevel=0); m.box('glassDark', (.15, .14, .13), at=(0, .09, .17), bevel=0, taper=.9); m.box(c, (.18, .18, .025), at=(0, .09, .3), bevel=0); m.cyl('metal:iron', .012, .13, at=(.05, -.12, .2), sides=5); [m.ball('glow:glow', .016, at=(x, -.235, .18), sides=5, rows=3) for x in (-.05, .05)]
        for x in (-1, 1):
            m.lathe('dark', [(.105, -.03), (.105, .03)], 10, at=(x * .125, .11, .105), tilt=(0, 90)); m.lathe('yellow', [(.055, -.035), (.055, .035)], 8, at=(x * .125, .11, .105), tilt=(0, 90)); m.lathe('dark', [(.06, -.02), (.06, .02)], 9, at=(x * .1, -.16, .06), tilt=(0, 90)); m.lathe('yellow', [(.03, -.025), (.03, .025)], 7, at=(x * .1, -.16, .06), tilt=(0, 90))


@building('agroComplex', height=.2, stay=['tractor'], drop=['glass'], budget=70, rubble=0, wedges=3, extra=lambda m: [hoop(m, 'white', .15, .014, .016, at=(x, y, .02), sides=7, a0=a, a1=b) for x, y, a, b in ((-.27, .3, 0, 120), (.05, .2, 0, 80))] + [m.ball('leaf', .06, at=(x, y, .05), sides=5, rows=3) for x, y in ((-.24, .12), (.08, .32))])
def _(m):
    m.box('#8a6a45', (.88, .86, .02), bevel=0); N = 6
    for i, x in enumerate((-.28, .05)):
        R_ = .155; m.box('white', (R_ * 2 + .02, .66, .05), at=(x, .1, .015), bevel=0); m.box('leafDark', (R_ * 1.7, .62, .06), at=(x, .1, .02), bevel=0)
        with m.part('glass'):
            for k in range(N):
                a, b = (math.pi * (k + q) / N for q in (0, 1)); top = 1 < k < 4
                for j in range(4):
                    if top and j % 2 == 0: continue
                    y0 = -.23 + j * .165; m.poly('glass:#bfeee6' if (j + k) % 3 else 'glow:#ffe9b0', [(x + math.cos(q) * R_, y, .06 + math.sin(q) * R_ * 1.25) for q, y in ((a, y0), (b, y0), (b, y0 + .165), (a, y0 + .165))], [(0, 1, 2, 3)], toward=(math.cos((a + b) / 2), 0, math.sin((a + b) / 2)))
            for y in (-.23, .1, .43): tube(m, 'white', [(x + math.cos(math.pi * k / N) * R_, y, .06 + math.sin(math.pi * k / N) * R_ * 1.25) for k in range(N + 1)], .01, 3)
            m.poly('glow:glow', [(x + math.cos(math.pi * k / N) * R_ * .96, -.226, .06 + math.sin(math.pi * k / N) * R_ * 1.2) for k in range(N + 1)], [tuple(range(N + 1))]); m.box('white', (.09, .012, .15), at=(x, -.232, .03), bevel=0)
        for j in range(6): m.ball(('leaf', 'red')[j % 3 == 2], .045, at=(x + (-1) ** j * .05, -.12 + j * .09, .1), sides=5, rows=3)
    m.cyl('metal:steel', .1, .4, at=(.33, .28, .02), sides=10); m.lathe('teal', [(.108, .42), (.0, .52)], 10, at=(.33, .28, 0)); m.lathe('teal', [(.1, .2), (.105, .215), (.1, .23)], 10, at=(.33, .28, 0), open=True)
    with m.part('tractor'): tractor(m, (.25, -.2, .02), 1.0, -28)
    for i in range(3):
      with m.part('glass'): m.box('#6b4f33', (.5, .03, .02), at=(-.17, -.3 - i * .055, .018), bevel=0); [m.ball('leaf', .02, at=(-.38 + k * .085, -.3 - i * .055, .045), sides=4, rows=3) for k in range(6)]


@building('seedVault', height=.3, stay=['door'], budget=230, rubble=4, wedges=4, extra=lambda m: [tube(m, 'leafDark', [(x, y, .02), (x + .01, y, .1), (x + d, y, h)], [.012, .01, .006], 4) or m.ball('leaf', .04, at=(x + d, y, h), sides=6, rows=3, squash=.6) for x, y, d, h in ((-.12, -.36, .03, .2), (.14, -.38, -.02, .16), (.26, -.28, .04, .24))])
def _(m):
    S = '#eef3f5'; m.lathe(S, [(.45, 0), (.43, .03)], 12)
    rock(m, '#7f858a', (.84, .56, .46), at=(0, .16, 0), sides=8, top=.65); rock(m, '#8d9398', (.4, .36, .34), at=(-.27, .02, 0), sides=6); rock(m, '#757b80', (.36, .34, .3), at=(.29, .04, 0), sides=6)
    for x, y, z, r in ((-.02, .2, .42, .24), (-.28, .04, .3, .14), (.3, .06, .27, .13)): m.ball(S, r, at=(x, y, z), sides=8, rows=3, squash=.34)
    with m.part('door'):
        W = .13; P = [(-.4, 0), (.14, 0), (.14, .56), (-.4, .68)]   # клин: профиль (y, z), острый нос вперёд
        v = [(s * W, y, z) for s in (-1, 1) for y, z in P]; m.poly('concrete', v, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], bevel=.012)
        for s in (-1, 1): m.box(CD, (.012, .5, .02), at=(s * (W + .004), -.13, .3), bevel=0)
        m.poly('glow:ice', [(-.1, -.405, .36), (.1, -.405, .36), (.1, -.405, .63), (-.1, -.405, .63)], [(0, 1, 2, 3)], jitter=.0)
        for i in range(3): m.beam('glow:white', (-.1 + i * .05, -.41, .37), (-.0 + i * .05, -.41, .62), .012, bevel=0)
        m.poly('glow:teal', [(-.09, -.38, .686), (.09, -.38, .686), (.09, -.15, .634), (-.09, -.15, .634)], [(0, 1, 2, 3)], toward=(0, 0, 1)); m.box('metal:steel', (.18, .02, .28), at=(0, -.405, .02), bevel=0); m.box('glow:#c9fff2', (.13, .012, .22), at=(0, -.418, .03), bevel=0); m.box('metal:iron', (.012, .014, .22), at=(0, -.424, .03), bevel=0)
        m.poly('leaf', [(0, -.428, .15), (.035, -.428, .19), (.03, -.428, .23), (0, -.428, .21), (-.03, -.428, .23), (-.035, -.428, .19)], [tuple(range(6))])
    for x in (-.2, .2): m.cyl('metal:iron', .008, .14, at=(x, -.36, .02), sides=4); m.ball('glow:ice', .024, at=(x, -.36, .17), sides=5, rows=3)


@building('missileBase', height=.24, stay=['one'], drop=['two'], budget=230, rubble=3, wedges=4, extra=lambda m: [m.lathe('white', [(.06, 0), (.06, .2)], 9, at=(.12, -.26, .07), rot=30, tilt=(90, 0)), m.lathe('red', [(.055, 0), (0, .12)], 8, at=(-.18, -.32, .0))])
def _(m):
    m.box('#7f8a78', (.88, .86, .03), bevel=0); G = '#5f7050'
    for i in range(9): m.box('yellow' if i % 2 else 'dark', (.09, .03, .006), at=(-.38 + i * .095, -.41, .03), bevel=0)
    m.box(G, (.66, .6, .07), at=(.0, .05, .07), bevel=0)
    for x in (-.24, 0, .24):
        for y in (-.27, .37): m.lathe('dark', [(.07, -.03), (.07, .03)], 9, at=(x, y, .08), tilt=(90, 0)); m.lathe(G, [(.035, -.036), (.035, .036)], 7, at=(x, y, .08), tilt=(90, 0))
    m.cyl('metal:iron', .16, .05, at=(-.05, .05, .14), sides=10); [m.beam(G, (.14, y, .14), (.1, y, .5), .05, bevel=0) for y in (-.13, .23)]
    for i, y in enumerate((-.16, .05, .26)):
        with m.part('one' if i == 0 else 'two'), m.move((-.3, y, .2), tilt=(0, 50)):
            m.box(G, (.03, .13, .66), at=(.09, 0, 0), bevel=0)
            m.lathe('white', [(.055, -.02), (.075, .02), (.075, .62), (.06, .74), (.03, .85), (0, .92)], 10); m.lathe('red', [(.0765, .56), (.079, .57), (.079, .61), (.0765, .62)], 10, open=True); m.lathe('red', [(.043, .815), (.0315, .85), (0, .925)], 8); m.cyl('dark', .045, .03, at=(0, 0, -.04), sides=8)
            for a in (0, 90, 180, 270):
                with m.move(rot=a + 45): m.poly('red', [(.07, -.008, .0), (.15, -.008, -.03), (.15, -.008, .06), (.07, -.008, .17), (.07, .008, .0), (.15, .008, -.03), (.15, .008, .06), (.07, .008, .17)], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6)])
    m.box(C, (.16, .14, .12), at=(-.34, -.33, .03), bevel=0); m.box('glow:glow', (.1, .01, .04), at=(-.34, -.402, .08), bevel=0); m.cyl('metal:iron', .008, .24, at=(-.39, -.3, .15), sides=4); lamp(m, (-.39, -.3, .4), .022); lamp(m, (.38, -.36, .06), .02); lamp(m, (.38, .38, .06), .02)


def tank(m, at, s=1, rot=0):
    G, D = '#6f7f4a', '#55633a'
    with m.move(at, rot, scale=s):
        for x in (-.12, .12): m.extrude('dark', [(-.24, .06), (-.18, 0), (.18, 0), (.24, .06), (.2, .11), (-.2, .11)], .085, at=(x, 0, 0), rot=90); [m.lathe('metal:iron', [(.035, -.048), (.035, .048)], 7, at=(x, y, .05), tilt=(0, 90)) for y in (-.13, 0, .13)]
        m.box(G, (.2, .44, .08), at=(0, 0, .09), bevel=0, taper=(1.3, .9)); m.lathe(D, [(.13, .17), (.12, .25), (.07, .27)], 9, at=(0, .03, 0)); tube(m, G, [(0, -.07, .215), (0, -.42, .235)], [.026, .02], 7); tube(m, D, [(0, -.38, .234), (0, -.43, .236)], .03, 7); m.poly('cream', [(math.cos(i * .7854) * .04, -.02 + math.sin(i * .7854) * .04, .275) for i in range(8)], [tuple(range(8))], toward=(0, 0, 1))


@building('paradeSquare', height=.24, stay=['tank'], drop=['flags'], budget=200, rubble=4, wedges=4, extra=lambda m: m.poly('azure', [(-.38, -.02, .03), (-.12, .04, .06), (-.08, -.12, .03), (-.22, -.1, .08), (-.36, -.2, .03)], [(0, 1, 3), (1, 2, 3), (2, 4, 3), (4, 0, 3)], toward=(0, -.2, 1)))
def _(m):
    m.box('#b9b2ab', (.9, .88, .02), bevel=0); [m.box('#a49c95', (.9, .008, .003), at=(0, -.36 + i * .12, .02), bevel=0) for i in range(4)]
    for i, (w, d, h) in enumerate(((.8, .3, .13), (.62, .22, .13), (.4, .14, .1))): m.box(('stone', '#7fa3b8', 'stone')[i], (w, d, h), at=(0, .24 + i * .03, .02 + (0, .13, .26)[i]), bevel=0); m.box('#35566f', (w + .02, d + .02, .018), at=(0, .24 + i * .03, .02 + (.13, .26, .36)[i] - .012), bevel=0)
    m.box('#35566f', (.12, .05, .07), at=(0, .22, .38), bevel=0); m.steps('stone', .12, 4, .03, .035, at=(0, .095, .02))
    with m.part('flags'):
        for x, h in ((-.33, .86), (0, 1.1), (.33, .86)):
            m.box('#35566f', (.03, .03, h), at=(x, .385, .02), bevel=0); m.box('azure', (.2, .02, h * .62), at=(x, .37, h * .36), bevel=0); m.box('gold', (.22, .03, .02), at=(x, .372, h * .98), bevel=0); m.ball('metal:gold', .026, at=(x, .385, h + .04), sides=6, rows=3); r = .075 if x == 0 else .055
            m.poly('gold', [(x + math.cos(i * .6283) * r, .357, h * .76 + math.sin(i * .6283) * r) for i in range(10)], [tuple(range(10))]); m.poly('azure', [(x + math.cos(i * .6283) * r * .55, .354, h * .76 + math.sin(i * .6283) * r * .55) for i in range(10)], [tuple(range(10))])
    with m.part('tank'): tank(m, (.03, -.13, .02), .95, -42)
    for x in (-.4, .4): m.cyl('metal:iron', .012, .3, at=(x, -.36, .02), sides=5); [m.ball('glow:#fff0c8', .028, at=(x + q, -.36, .33), sides=6, rows=3) for q in (-.04, .04)]; m.box('metal:iron', (.09, .012, .012), at=(x, -.36, .3), bevel=0)
    [m.ball('yellow', .03, at=(x, .08, .05), sides=5, rows=3) for x in (-.3, -.22, .22, .3)]; [m.box('leafDark', (.2, .06, .03), at=(x, .08, .02), bevel=0) for x in (-.26, .26)]


@building('computeCenter', height=.3, fallen={'dish': dict(at=(.2, -.22), rot=-20, tilt=(12, 18), scale=1.0, sink=.02)}, budget=260, rubble=4, wedges=4, extra=lambda m: [tube(m, c, [(x, -.1, .16), (x + .03, -.2, .1), (x + d, -.34, .03), (x + d * 1.6, -.4, .03)], .009, 4) for x, d, c in ((-.2, -.05, 'red'), (-.1, .04, 'teal'), (-.02, -.06, 'yellow'), (-.28, -.04, '#2f6fa8'))])
def _(m):
    slab(m, .88, .86, .025); B = '#20262c'; m.box(CD, (.66, .6, .04), at=(-.09, .11, .02), bevel=0); m.box(B, (.58, .54, .56), at=(-.09, .11, .06), bevel=.012, jitter=.01)
    f, T = .11 - .27, 'glow:#3fe0d0'
    for r in range(6):
        for q in range(7):
            if random.random() < .72: x = -.09 - .24 + q * .08; z = .12 + r * .078; w = random.choice((.02, .045, .06)); m.poly(T if random.random() < .85 else 'glow:#ffc766', [(x - w / 2, f - .003, z), (x + w / 2, f - .003, z), (x + w / 2, f - .003, z + .02), (x - w / 2, f - .003, z + .02)], [(0, 1, 2, 3)])
            if random.random() < .5: y = -.1 + q * .068; z = .12 + r * .078; m.poly(T, [(.203, y, z), (.203, y + .04, z), (.203, y + .04, z + .02), (.203, y, z + .02)], [(0, 1, 2, 3)], toward=(1, 0, 0))
    for a, b in (((-.38, -.16), (.2, -.16)), ((.2, -.16), (.2, .38)), ((.2, .38), (-.38, .38)), ((-.38, .38), (-.38, -.16))): m.beam(T, (*a, .628), (*b, .628), .014, bevel=0)
    for x in (-.24, .02): m.box('metal:iron', (.14, .16, .05), at=(x, .26, .62), bevel=0); m.cyl('dark', .05, .01, at=(x, .26, .67), sides=8)
    with m.part('dish'):
        m.lathe('metal:iron', [(.05, 0), (.03, .12)], 7, at=(-.06, .05, .62))
        with m.move((-.06, .05, .82), rot=18, tilt=(48, 0)): m.lathe('white', [(0, -.09), (.1, -.065), (.18, -.01), (.23, .05), (.215, .055), (.165, 0), (.09, -.05), (0, -.07)], 12); m.cyl('metal:iron', .008, .15, at=(0, 0, -.07), sides=4); m.ball('glow:red', .026, at=(0, 0, .09), sides=6, rows=3); [m.beam('metal:iron', (math.cos(a) * .18, math.sin(a) * .18, .01), (0, 0, .08), .008, bevel=0) for a in (0, 2.1, 4.2)]
    m.box('white', (.18, .16, .14), at=(.33, -.28, .02), bevel=0); m.box('teal', (.2, .18, .02), at=(.33, -.28, .16), bevel=0); face(m, 'glow:glow', [(-.04, 0), (.04, 0), (.04, .09), (-.04, .09)], -.362, (.33, 0, .03)); tube(m, 'metal:steel', [(.33, -.2, .1), (.33, .0, .1), (.2, .05, .1)], .022, 6); m.tree(at=(-.34, -.33, .02), r=.05, height=.16)


@building('collider', height=.24, stay=['core', 'arc'], drop=['gone'], budget=20, rubble=0, wedges=4, floor=.02, mound=0)
def _(m):
    m.box('grass', (.9, .88, .02), bevel=0); n = 20; R_ = .355; c = (0, .06); band(m, CD, .27, .17, .03, at=(*c, .01), sides=20)
    def ring(r, z, i0, i1, paint, k=n): return tube(m, paint, [(c[0] + math.cos(2 * math.pi * i / k) * R_, c[1] + math.sin(2 * math.pi * i / k) * R_, z) for i in range(i0, i1 + 1)], r, 6)
    for i in range(5):
      with m.part('arc' if i in (0, 2) else 'gone'): ring(.062, .11, i * 4, i * 4 + 4, ('#3f78b0', 'metal:steel')[i % 2] if i < 4 else '#3f78b0')
    for x, y, a in around(10, R_, 0, 324, c):
        with m.move((x, y, .11), rot=a + 90): m.lathe('metal:gold', [(.075, -.016), (.075, .016)], 6, tilt=(90, 0)) if y > -.18 else None
    with m.part('core'):
        with m.move((0, -.26, .2)):
            m.lathe('white', [(.17, -.19), (.18, -.17), (.18, .17), (.17, .19)], 12, tilt=(0, 90)); [m.lathe('red', [(.182, q - .015), (.187, q), (.182, q + .015)], 12, tilt=(0, 90), open=True) for q in (-.1, .1)]
            for s in (-1, 1): [m.lathe(p, [(r, 0), (r, .008 + k * .006)], 12 if k < 2 else 8, at=(s * .19 if s > 0 else s * .19 - .008 - k * .006, 0, 0), tilt=(0, 90)) for k, (r, p) in enumerate(((.15, 'metal:gold'), (.115, 'red'), (.08, 'metal:gold'), (.045, 'glow:ice')))]
            face(m, 'glow:ice', [(-.12, -.03), (.12, -.03), (.12, .03), (-.12, .03)], -.186)
        for x in (-.12, .12): m.box('metal:iron', (.05, .3, .08), at=(x, -.26, .01), bevel=0)
    m.cyl('white', .13, .14, at=(*c, .02), sides=12); m.dome('teal', .135, at=(*c, .16), sides=12, rows=3, squash=.7); m.cyl('metal:iron', .007, .16, at=(*c, .25), sides=4); lamp(m, (*c, .42), .02); [m.beam('metal:steel', (c[0] + math.cos(a) * .12, c[1] + math.sin(a) * .12, .09), (c[0] + math.cos(a) * .3, c[1] + math.sin(a) * .3, .1), .03, bevel=0) for a in (.5, 2.64)]
    [m.tree(at=(x, y, .02), r=.05, height=.16) for x, y in ((-.39, -.36), (.39, -.36))]


finish('public/models/era5.glb')
