import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *
begin(4)


@building('factory', height=.2, fallen={'tallstack': dict(at=(-.04, -.02), z=.17, rot=72, tilt=(82, 0), scale=.8, sink=.02)}, stay=['wheel'], drop=['roof'], budget=300)
def _(m):
    hall(m, (.8, .48, .3), at=(0, -.02, 0))
    with m.part('roof'):
        for i in range(3):
            x = -.4 + .8 * i / 3; w = .8 / 3
            m.extrude('roof4', [(x, 0), (x + w, 0), (x, .17)], .5, at=(0, -.02, .3))
            with m.move((x - .004, -.02, .3)): m.poly('glow:glow', [(0, -.21, .02), (0, .21, .02), (0, .21, .15), (0, -.21, .15)], [(0, 1, 2, 3)])
            face(m, 'glow:glow', [(x + .03, .02), (x + w * .55, .02), (x + .03, .105)], -.2745, (0, 0, .3))
    stack(m, .062, .78, (-.27, .33, 0), smoke=2)
    with m.part('tallstack'): stack(m, .07, .95, (0, .33, 0))
    puffs(m, (0, .33, 1.02), 2, .075, .12, (.05, 0)); stack(m, .062, .7, (.27, .33, 0), smoke=2)
    with m.part('wheel'):
        hoop(m, 'metal:brass', .15, .035, .05, at=(.2, -.3, .19), sides=14)
        for i in range(3): m.beam('metal:brass', (.2 - .16 * math.cos(math.pi * i / 3), -.3, .19 - .16 * math.sin(math.pi * i / 3)), (.2 + .16 * math.cos(math.pi * i / 3), -.3, .19 + .16 * math.sin(math.pi * i / 3)), .022, bevel=0)
        disc(m, 'metal:iron', .04, .08, at=(.2, -.27, .19), sides=8)
    wins(m, 2, -.32, -.2, -.26, .1, (.075, .13), arched=True, frame='cream'); face(m, 'dark', arch(.12, .19), -.263, (-.05, 0, 0)); face(m, 'glow:fire', arch(.09, .16), -.268, (-.05, 0, 0))
    wins(m, 3, -.14, .14, -.4, .1, (.08, .13), rot=90, frame='cream', arched=True)
    m.crate((-.33, -.35, 0), .09); m.crate((-.23, -.37, 0), .07, rot=20)

BR = 'metal:brass'


def loco(m, at, s=1, rot=0):
    """Паровоз лицом на -Y."""
    with m.move(at, rot, scale=s):
        m.box('dark', (.2, .46, .05), at=(0, 0, .05), bevel=0); tube(m, '#3f7d63', [(0, -.22, .19), (0, .08, .19)], .085, 8); m.box('#3f7d63', (.2, .17, .22), at=(0, .14, .1), bevel=0); m.box('red', (.23, .2, .025), at=(0, .14, .32), bevel=0)
        m.lathe('dark', [(.028, .26), (.028, .34), (.05, .4), (.045, .41)], 7, at=(0, -.16, 0)); m.lathe(BR, [(.035, .26), (.03, .31), (0, .33)], 7, at=(0, -.03, 0)); disc(m, BR, .06, .02, at=(0, -.22, .19), sides=8); m.ball('glow:glow', .03, at=(0, -.25, .27), sides=6, rows=3)
        m.poly('red', [(-.11, -.24, .02), (.11, -.24, .02), (0, -.33, .02), (-.11, -.24, .1), (.11, -.24, .1)], [(0, 2, 3), (2, 1, 4), (2, 4, 3), (0, 1, 2), (0, 1, 4, 3)])
        for x in (-.105, .105):
            for y in (-.13, .0, .14): m.lathe('red', [(.05, 0), (.05, .02)], 7, at=(x + (.01 if x > 0 else -.01), y, .055), tilt=(0, 90))


def rails(m, x, y0, y1, z=.0):
    for i in range(int((y1 - y0) / .1)): m.box('woodDark', (.24, .035, .014), at=(x, y0 + .05 + i * .1, z), bevel=0)
    for q in (-.07, .07): m.box('metal:metal', (.018, y1 - y0, .025), at=(x + q, (y0 + y1) / 2, z + .012), bevel=0)


@building('railStation', height=.24, stay=['engine'], drop=['glass', 'clock', 'way'], budget=100, rubble=2, wedges=3, extra=lambda m: [m.box('metal:iron', (.018, .8, .02), at=(x, 0, .03), bevel=0) for x in (-.07, .07)] and [hoop(m, 'green4', .33, .03, .05, at=(0, y, .02), sides=10, a0=a, a1=b) for y, a, b in ((.3, 0, 60), (.05, 125, 180))])
def _(m):
    m.box('stoneDark', (.88, .86, .025), bevel=0); N = 8; R = .3
    for x in (-.37, .37): m.box('brick', (.12, .62, .26), at=(x, .11, .02), bevel=0); m.box('cream', (.14, .64, .03), at=(x, .11, .27), bevel=0)
    for s in (-1, 1): m.box('brick', (.14, .12, .5), at=(s * .37, -.19, .02), bevel=0); m.hip('green4', (.18, .16, .14), at=(s * .37, -.19, .52), ridge=0)
    with m.part('glass'):
        for i in range(N):
            a, b = (math.pi * (i + k) / N for k in (0, 1)); v = [(math.cos(q) * R * 1.03, y, .28 + math.sin(q) * R * 1.05) for q in (a, b) for y in (-.16, .42)]
            m.poly('glow:#ffd890' if i in (2, 5) else 'glass:glass4', v, [(0, 1, 3, 2)], toward=(math.cos((a + b) / 2), 0, math.sin((a + b) / 2)))
        for y in (-.18, .02, .22, .42): hoop(m, 'green4', R * 1.02, .035, .035, at=(0, y, .28), sides=N, a0=0, a1=180)
        m.box('green4', (.05, .62, .05), at=(0, .12, .28 + R * 1.05), bevel=0)
        for i in range(6): a, b = (math.pi * (i + k) / 6 for k in (.06, .94)); m.poly('glow:glow', [(0, -.185, .34), (math.cos(a) * R, -.185, .28 + math.sin(a) * R), (math.cos(b) * R, -.185, .28 + math.sin(b) * R)], [(0, 1, 2)])
    with m.part('clock'): disc(m, BR, .115, .05, at=(0, -.2, .56), sides=14); disc(m, 'glow:#fff3d0', .09, .01, at=(0, -.252, .56), sides=14); m.box('dark', (.014, .01, .07), at=(0, -.265, .56), bevel=0); m.box('dark', (.05, .01, .014), at=(.022, -.265, .555), bevel=0)
    with m.part('way'): rails(m, 0, -.44, .4, .02)
    with m.part('engine'): loco(m, (0, -.18, .03), .8)


@building('brewery', height=.24, stay=['kettle', 'casks'], drop=['roof', 'neck'], budget=200, rubble=3, wedges=4)
def _(m):
    m.box('stoneDark', (.88, .84, .025), bevel=0); hall(m, (.4, .52, .34), at=(.22, .12, .02))
    with m.part('roof'): m.gable('roof4', (.6, .45, .2), at=(.21, .12, .37), rot=90, wall='brick')
    wins(m, 2, .13, .31, -.14, .1, (.08, .15), arched=True, frame='cream'); m.cyl('brick', .29, .2, at=(-.17, .1, .02), sides=12); m.lathe('cream', [(.3, .2), (.3, .235)], 12, at=(-.17, .1, 0))
    for a in (-35, 10): 
        with m.move((-.17, .1, 0), rot=a): win(m, (0, -.285, .07), (.08, .11), arched=True, frame='cream', pane='glow:fire')
    C = 'metal:copper'
    with m.part('kettle'): m.lathe(C, [(.27, .23), (.29, .32), (.27, .42), (.19, .53), (.08, .59)], 12, at=(-.17, .1, 0)); m.lathe(BR, [(.292, .3), (.3, .32), (.292, .34)], 12, at=(-.17, .1, 0), open=True)
    with m.part('neck'): m.lathe(C, [(.085, .58), (.07, .72), (.09, .76), (.05, .82)], 10, at=(-.17, .1, 0)); pipe(m, [(-.17, .1, .8), (-.15, .08, .9), (0, .02, .92), (.08, -.04, .84), (.08, -.06, .52)], .032, C)
    m.lathe(C, [(.09, .02), (.1, .06), (.1, .2), (.05, .27), (.02, .32)], 9, at=(.34, -.29, 0)); pipe(m, [(.34, -.29, .3), (.34, -.2, .38), (.34, -.13, .34)], .018, BR, flange=False)
    with m.part('casks'):
        for x, z in ((-.31, 0), (-.18, 0), (-.245, .11)): m.lathe('wood', [(.052, -.08), (.066, 0), (.052, .08)], 8, at=(x, -.33, .085 + z), tilt=(90, 0)); m.lathe('metal:iron', [(.062, -.05), (.064, -.035)], 8, at=(x, -.33, .085 + z), tilt=(90, 0), open=True); disc(m, 'cream', .045, .004, at=(x, -.41, .085 + z), sides=8)
    m.barrel(at=(-.03, -.34, .02), r=.06, height=.14); puffs(m, (.2, .3, .7), 2, .05, .09)


@building('university', height=.22, fallen={'dome': dict(at=(.12, -.05), rot=20, tilt=(28, 14), sink=.08, z=.05)}, drop=['roofs'], budget=250, rubble=6, wedges=4)
def _(m):
    m.box('grass', (.88, .86, .025), bevel=0); B = '#a2543f'
    hall(m, (.8, .26, .38), at=(0, .24, .02), paint=B)
    for s in (-1, 1):
        hall(m, (.22, .42, .32), at=(s * .29, -.08, .02), paint=B)
        with m.part('roofs'): m.gable('roof4', (.46, .27, .13), at=(s * .29, -.09, .34), rot=90, wall=B)
        wins(m, 1, s * .29, s * .29, -.29, .1, (.09, .15), arched=True, frame='cream'); 
    with m.part('roofs'):
        for s in (-1, 1): m.hip('roof4', (.3, .3, .1), at=(s * .27, .24, .4), ridge=.3)
    m.box(B, (.3, .3, .5), at=(0, .2, .02), bevel=0); m.box('cream', (.33, .33, .03), at=(0, .2, .5), bevel=0)
    with m.part('dome'):
        m.cyl('cream', .175, .1, at=(0, .2, .53), sides=12); m.dome('#4f9a8c', .185, at=(0, .2, .63), sides=12, rows=4); m.box('dark', (.06, .18, .17), at=(0, .1, .64), bevel=0, taper=(1, .6)); tube(m, BR, [(0, .14, .72), (0, -.06, .88)], [.045, .036], 8); tube(m, BR, [(0, -.05, .87), (0, -.08, .895)], .05, 8)
        for i, a in m.ring(6, .0, 30): m.beam(BR, (0, -.178, .56), (0, -.178, .62), .02, bevel=0)
    face(m, 'cream', arch(.2, .27), .046, (0, 0, .02)); face(m, 'glow:glow', arch(.14, .22), .04, (0, 0, .02)); wins(m, 2, -.09, .09, .045, .34, (.055, .1), arched=True, frame='cream'); m.steps('cream', .2, 2, .025, .04, at=(0, .05, .02))
    m.box('cream', (.09, .09, .1), at=(0, -.22, .02), bevel=0); m.lathe(BR, [(.035, .12), (.02, .2), (.035, .23), (0, .28)], 7, at=(0, -.22, 0)); m.tree(at=(-.09, -.35, .02), r=.06, height=.2); m.tree(at=(.1, -.33, .02), r=.06, height=.2)


@building('seanceSalon', height=.28, fallen={'eye': dict(at=(.12, -.2), rot=-15, tilt=(-50, 0), sink=.02, scale=.95)}, drop=['roof'], budget=260, rubble=5, extra=lambda m: [m.cyl('#5a3f6e', .13, .02, at=(-.2, -.26, .13), sides=10), m.cyl('woodDark', .03, .13, at=(-.2, -.26, 0), sides=6), m.ball('glow:lilac', .045, at=(-.2, -.26, .19), sides=8, rows=5)])
def _(m):
    V, R, T = '#6d5a80', '#3c3350', '#d8c7a4'; patch(m, 'castleDark', .44)
    m.box(V, (.44, .46, .4), at=(-.03, .1, 0), bevel=0); m.box(T, (.47, .49, .025), at=(-.03, .1, .39), bevel=0); m.box(V, (.24, .3, .3), at=(.27, .16, 0), bevel=0)
    with m.part('roof'):
        m.gable(R, (.58, .56, .5), at=(-.03, .1, .41), rot=90, wall=V); m.gable(R, (.36, .3, .24), at=(.29, .16, .3), rot=0, wall=V)
        for s in (-1, 1): m.beam(T, (-.03 + s * .27, -.195, .41), (-.03, -.195, .93), .028, bevel=0)
        m.lathe(BR, [(.018, .92), (.03, .97), (0, 1.08)], 6, at=(-.03, -.17, 0)); m.lathe(BR, [(.018, .92), (.03, .97), (0, 1.08)], 6, at=(-.03, .36, 0))
    m.lathe(V, [(.1, 0), (.1, .62)], 8, at=(.23, -.12, 0), turn=.5)
    with m.part('roof'): m.lathe(R, [(.145, .6), (.1, .7), (0, 1.12)], 8, at=(.23, -.12, 0), turn=.5)
    win(m, (.23, -.215, .4), (.07, .13), arched=True, frame=T, pane='glow:lilac'); win(m, (.23, -.215, .12), (.07, .13), arched=True, frame=T)
    with m.part('eye'):
        hoop(m, T, .125, .035, .05, at=(-.03, -.19, .5), sides=14); disc(m, 'glow:lilac', .128, .03, at=(-.03, -.165, .5), sides=14); disc(m, 'glow:#e6c8ff', .05, .01, at=(-.03, -.198, .5), sides=8)
        for i in range(4): a = math.pi * i / 4; m.beam(T, (-.03 - math.cos(a) * .125, -.2, .5 - math.sin(a) * .125), (-.03 + math.cos(a) * .125, -.2, .5 + math.sin(a) * .125), .012, bevel=0)
    face(m, T, arch(.17, .25), -.136, (-.03, 0, 0)); face(m, 'glow:lilac', arch(.11, .2), -.142, (-.03, 0, 0)); m.steps('castle', .2, 2, .025, .05, at=(-.03, -.13, 0)); wins(m, 2, -.17, .11, -.13, .14, (.06, .13), frame=T)
    for x in (-.34, .36): m.cyl('metal:iron', .012, .2, at=(x, -.34, 0), sides=5); m.ball('glow:lilac', .035, at=(x, -.34, .23), sides=6, rows=4)


def bell(m, at, r, paint='#c98a3e'):
    with m.move(at, scale=r):
        m.lathe('metal:' + paint, [(1.05, 0), (1.0, .12), (.74, .55), (.62, 1.05), (.5, 1.28), (0, 1.38)], 14); m.lathe('metal:gold', [(1.0, .13), (1.02, .17), (.93, .25)], 14, open=True); m.lathe('metal:gold', [(.68, .86), (.7, .92), (.64, .98)], 14, open=True); m.ball('metal:iron', .2, at=(0, 0, -.02), sides=7, rows=4); hoop(m, 'metal:gold', .12, .08, .14, at=(0, 0, 1.45), sides=8)


@building('bellFoundry', height=.24, fallen={'bell': dict(at=(.03, -.08), rot=25, tilt=(38, 0), sink=.06, z=.02, scale=.82)}, drop=['roof'], budget=230, rubble=5, extra=lambda m: m.poly('dark', [(-.02, -.262, .05), (.03, -.262, .05), (.05, -.2, .2), (.02, -.19, .24), (.03, -.2, .18)], [(0, 1, 2, 3, 4)], toward=(0, -1, .4)))
def _(m):
    m.box('stoneDark', (.86, .84, .03), bevel=0)
    for x in (-.34, .34):
        for y in (-.28, .32): m.box('brick', (.13, .13, .72 if y > 0 else .5), at=(x, y, .03), bevel=0); m.box('cream', (.155, .155, .03), at=(x, y, .72 if y > 0 else .5), bevel=0)
    m.box('brick', (.6, .06, .3), at=(0, .34, .03), bevel=0)
    m.beam('metal:iron', (-.36, .06, .69), (.36, .06, .69), .07, bevel=0)
    with m.part('bell'): bell(m, (0, .0, .2), .3)
    with m.part('roof'):
        m.gable('roof4', (.84, .22, .12), at=(0, .32, .75), wall='brick')
        for x in (-.34, .34): m.beam('metal:iron', (x, -.28, .52), (x, .3, .74), .045, bevel=0); m.lathe(BR, [(.02, .53), (.035, .58), (0, .66)], 6, at=(x, -.28, 0))
    m.box('dark', (.44, .3, .04), at=(0, .0, .03), bevel=0); m.cyl('glow:fire', .17, .015, at=(0, .0, .065), sides=10); m.box('metal:iron', (.12, .1, .09), at=(-.28, -.4 + .02, .0), bevel=0); m.box('glow:fireHot', (.09, .07, .01), at=(-.28, -.38, .09), bevel=0)
    m.lathe('metal:#c98a3e', [(.07, .03), (.05, .09), (.03, .13), (0, .14)], 8, at=(.22, -.36, 0)); m.lathe('metal:#c98a3e', [(.05, .03), (.035, .07), (.02, .1), (0, .105)], 8, at=(.1, -.38, 0))


@building('blastFurnace', height=.26, stay=['hearth'], fallen={'top': dict(at=(.14, .02), z=.06, rot=-50, tilt=(78, 0), scale=.85)}, drop=['hoist'], budget=260, rubble=4, extra=lambda m: [rock(m, '#4a4340', (.22, .18, .12), at=(.28, -.26, 0)), rock(m, '#5d524c', (.16, .14, .09), at=(.12, -.34, 0)), rock(m, '#4a4340', (.14, .12, .07), at=(.36, -.08, 0))])
def _(m):
    I, B = 'metal:#6b5a55', 'metal:iron'; c = (-.12, .06, 0); m.box('stoneDark', (.86, .84, .03), bevel=0)
    m.cyl('brickDark', .29, .16, at=(c[0], c[1], .03), sides=10)
    with m.part('hearth'):
        face(m, 'stone', arch(.24, .2), -.235, (c[0], 0, .03)); face(m, 'glow:fire', arch(.18, .16), -.24, (c[0], 0, .03)); face(m, 'glow:fireHot', arch(.1, .1), -.245, (c[0], 0, .03))
        m.box('dark', (.1, .2, .03), at=(c[0], -.33, .03), bevel=0); m.box('glow:fireHot', (.055, .2, .012), at=(c[0], -.33, .055), bevel=0); m.lathe('metal:iron', [(.05, 0), (.07, .05)], 7, at=(c[0], -.42 + .02, 0)); 
    m.lathe(I, [(.21, .18), (.27, .32), (.26, .45), (.17, .72)], 12, at=c)
    with m.part('top'): m.lathe(I, [(.165, .72), (.125, .95), (.17, 1.0), (.17, 1.06), (.13, 1.06)], 12, at=c); m.cyl('glow:fire', .13, .012, at=(c[0], c[1], 1.055), sides=10); m.lathe('metal:red', [(.137, .9), (.142, .92), (.134, .95)], 12, at=c, open=True)
    for r, z in ((.276, .33), (.262, .46), (.2, .66)): m.lathe(B, [(r, z - .015), (r + .012, z), (r - .004, z + .02)], 12, at=c, open=True)
    with m.move((c[0], c[1], 0)): rivets(m, .275, .39, 12, .02, 'metal:metal')
    flame(m, (c[0], c[1], 1.06), .2, .07); puffs(m, (c[0] + .04, c[1] + .02, 1.26), 2, .08, .11, (.05, 0), paint='#8d8580')
    with m.part('hoist'):
        a, b = Vector((.4, -.2, .03)), Vector((.02, .05, .98))
        for q in (-.045, .045): m.beam(B, a + Vector((q * .6, q, 0)), b + Vector((q * .6, q, 0)), .024, bevel=0)
        for i in range(7): p = a.lerp(b, (i + .5) / 7); m.beam(B, p + Vector((-.03, -.05, 0)), p + Vector((.03, .05, 0)), .015, bevel=0)
        p = a.lerp(b, .45); m.box('metal:brass', (.12, .12, .1), at=p, bevel=0, rot=-30); m.box('dark', (.1, .1, .02), at=p + Vector((0, 0, .095)), bevel=0, rot=-30)
        m.beam(B, (.24, -.09, .02), (.24, -.09, .4), .025, bevel=0)
    pipe(m, [(.12, .16, .42), (.27, .24, .42), (.32, .28, .36), (.32, .28, .03)], .04, 'metal:metal'); m.cyl('brick', .1, .3, at=(.32, .28, .03), sides=8); m.dome('metal:iron', .1, at=(.32, .28, .33), sides=8, rows=2)


@building('exchange', height=.22, fallen={'dome': dict(at=(-.05, .06), rot=20, tilt=(24, -14), sink=.1, z=.06)}, stay=['coins', 'base'], budget=230, rubble=6, floor=.05, wedges=3, drop=['ped', 'few'], limit=700)
def _(m):
    S = '#e9e0cd'
    with m.part('base'): m.box('stone', (.88, .86, .03), bevel=0); m.box(S, (.8, .74, .03), at=(0, .03, .03), bevel=0)
    z = .06; m.box(S, (.7, .52, .36), at=(0, .12, z), bevel=0); m.box('cream', (.76, .58, .04), at=(0, .12, z + .36), bevel=0)
    for x in (-.27, -.09, .09, .27): column(m, .36, .036, (x, -.24, z), paint=S, sides=8)
    with m.part('ped'): m.box('cream', (.72, .16, .045), at=(0, -.23, z + .36), bevel=0); m.box(S, (.4, .12, .07), at=(0, -.22, z + .4), bevel=0)
    wins(m, 3, -.18, .18, -.142, .1, (.09, .2), arched=True, frame='cream')
    with m.part('dome'): m.cyl(S, .235, .1, at=(0, .12, z + .4), sides=12); m.dome('metal:gold', .24, at=(0, .12, z + .5), sides=12, rows=4, squash=.95); m.lathe('metal:gold', [(.05, .76), (.05, .84), (.065, .85), (0, .93)], 8, at=(0, .12, .03))
    for i, a in ((0, -30), (1, 0), (2, 30)):
        with m.move((0, .12, 0), rot=a): win(m, (0, -.23, z + .42), (.06, .055), frame='cream')
    with m.part('coins'):
        for x, y, n, r in ((.32, -.37, 6, .07), (.19, -.39, 3, .06), (-.33, -.37, 3, .065)):
            with m.part('coins' if n > 3 else 'few'):
              for i in range(n): m.cyl('gold' if i % 2 else 'metal:gold', r, .026, at=(x + (i % 3 - 1) * .006, y + (i % 2) * .008, .03 + i * .027), sides=8)


@building('arcade', height=.24, stay=['shops'], drop=['vault'], budget=230, rubble=5, wedges=4, extra=lambda m: [hoop(m, 'green4', .2, .03, .04, at=(x, .02, .2), sides=7, a0=a, a1=b, rot=90) for x, a, b in ((-.3, 0, 75), (.1, 110, 180), (.36, 0, 60))])
def _(m):
    m.box('stoneDark', (.9, .8, .025), bevel=0); W = .86; N = 6; R = .25
    for y in (-.22, .28): m.box('cream', (W, .1, .32), at=(0, y, .02), bevel=0); m.box('green4', (W + .03, .13, .035), at=(0, y, .33), bevel=0)
    m.box('dark', (W * .96, .42, .03), at=(0, .03, .03), bevel=0)
    with m.part('shops'):
        for i in range(4):
            x = -.33 + i * .22; m.poly('glow:glow', [(x - .08, -.275, .07), (x + .08, -.275, .07), (x + .08, -.275, .26), (x - .08, -.275, .26)], [(0, 1, 2, 3)]); m.box('green4', (.02, .02, .3), at=(x - .1, -.28, .02), bevel=0)
            m.box(('red', 'azure', 'gold', 'lilac')[i], (.05, .02, .09), at=(x - .02, -.285, .07), bevel=0); m.ball(('gold', 'red', 'teal', 'cream')[i], .024, at=(x + .045, -.285, .1), sides=5, rows=3)
        m.box('green4', (W, .03, .05), at=(0, -.28, .02), bevel=0)
    with m.part('vault'):
        for i in range(4): shed(m, ('bordeaux', 'teal', 'bordeaux', 'teal')[i], (.19, .1, .06), at=(-.33 + i * .22, -.33, .26), stripes=None)
        for i in range(N):
            a, b = (math.pi * (i + k) / N for k in (0, 1))
            for j in range(6):
                x0, x1 = -.42 + j * .14, -.42 + (j + 1) * .14
                m.poly('glow:#ffe0a0' if (i + j * 2) % 5 == 1 else 'glass:glass4', [(x, .03 - math.cos(q) * R, .36 + math.sin(q) * R) for x, q in ((x0, a), (x1, a), (x1, b), (x0, b))], [(0, 1, 2, 3)], toward=(0, -math.cos((a + b) / 2), math.sin((a + b) / 2)))
        for j in range(7): hoop(m, 'green4', R, .022, .024, at=(-.42 + j * .14, .03, .36), sides=N, a0=0, a1=180, rot=90)
        m.box('green4', (.88, .04, .04), at=(0, .03, .36 + R), bevel=0)
        for s in (-1, 1): m.poly('glow:glow', [(s * .425, .03 - math.cos(math.pi * i / N) * R * .97, .36 + math.sin(math.pi * i / N) * R * .97) for i in range(N + 1)], [tuple(range(N + 1))], toward=(s, 0, 0))
        for x in (-.42, .42): m.lathe(BR, [(.02, .62), (.03, .68), (0, .76)], 6, at=(x, .03, 0))
    for x in (-.4, .4): m.cyl('metal:iron', .012, .2, at=(x, -.38, .02), sides=5); m.ball('glow:glow', .03, at=(x, -.38, .24), sides=6, rows=3)


@building('funeralHome', height=.26, stay=['hearse'], limit=710, fallen={'wreath': dict(at=(-.1, -.2), rot=20, tilt=(-55, 0), sink=.02)}, drop=['roof', 'gone'], budget=120, rubble=2, wedges=3)
def _(m):
    D, T, R = '#3f3a44', '#cfc3a8', '#2b2831'; patch(m, 'castleDark', .45); m.box('stoneDark', (.68, .5, .05), at=(-.03, .14, 0), bevel=0)
    m.box(D, (.62, .44, .38), at=(-.03, .14, .04), bevel=0); m.box(T, (.66, .48, .03), at=(-.03, .14, .41), bevel=0)
    with m.part('roof'): m.box(R, (.64, .46, .2), at=(-.03, .14, .44), taper=(.76, .7), bevel=0); m.box('#4a4453', (.5, .33, .025), at=(-.03, .14, .635), bevel=0); [win(m, (x, -.07, .47), (.07, .1), arched=True, frame=T) for x in (-.21, .15)]; m.chimney(at=(.13, .24, .62), size=(.08, .08, .16), paint=D); m.box(D, (.17, .1, .2), at=(-.03, -.05, .42), bevel=0); m.gable(R, (.14, .22, .1), at=(-.03, -.05, .62), rot=90, wall=D)
    wins(m, 2, -.25, .19, -.082, .13, (.08, .17), frame=T); face(m, T, [(-.09, 0), (.09, 0), (.09, .25), (-.09, .25)], -.085, (-.03, 0, .04)); face(m, 'woodDark', [(-.06, 0), (.06, 0), (.06, .21), (-.06, .21)], -.09, (-.03, 0, .04))
    with m.part('wreath'):
        hoop(m, 'leafDark', .075, .05, .05, at=(-.03, -.12, .47), sides=10)
        for i in range(5): a = 6.28 * i / 5; m.ball(('white', 'bordeaux')[i % 2], .025, at=(-.03 + math.cos(a) * .1, -.15, .47 + math.sin(a) * .1), sides=5, rows=3)
        m.banner('bordeaux', at=(-.03, -.15, .27), size=(.06, .12))
    with m.part('hearse'), m.move((.14, -.31, 0), rot=8):
        m.box(R, (.4, .16, .05), at=(0, 0, .09), bevel=0); m.box(R, (.42, .19, .025), at=(0, 0, .27), bevel=0); [m.box(T, (.016, .016, .14), at=(x, y, .135), bevel=0) for x in (-.18, .18) for y in (-.07, .07)]
        m.extrude('wood', [(-.15, -.03), (-.08, -.05), (.15, -.028), (.15, .028), (-.08, .05), (-.15, .03)], .06, at=(0, 0, .14), flat=True); m.box('metal:gold', (.12, .015, .012), at=(0, 0, .2), bevel=0); [m.lathe('gold', [(0, .26), (.022, .3), (0, .36)], 5, at=(x, y, .02)) for x in (-.19, .19) for y in (-.08, )]
        for x in (-.14, .14):
            for y in (-.095, .095):
              with m.part('hearse' if y < 0 else 'gone'): hoop(m, T, .052, .018, .016, at=(x, y, .07), sides=7); m.beam(T, (x - .05, y, .07), (x + .05, y, .07), .012, bevel=0); m.beam(T, (x, y, .02), (x, y, .12), .012, bevel=0)


def skeleton(m, at, s=1):
    B = 'bone'
    with m.move(at, scale=s):
        m.ball(B, .1, at=(0, 0, .86), sides=7, rows=4); m.box(B, (.1, .08, .06), at=(0, -.02, .74), bevel=0); [m.box('dark', (.04, .02, .045), at=(x, -.095, .85), bevel=0) for x in (-.04, .04)]
        tube(m, B, [(0, .02, .3), (0, .03, .74)], .022, 5); [hoop(m, B, .075 + .01 * i, .02, .06, at=(0, 0, .68 - i * .075), sides=6, a0=-160, a1=-20) for i in range(0)]
        for i in range(3): m.box(B, (.22 - i * .025, .11, .028), at=(0, 0, .62 - i * .07), bevel=0)
        m.box(B, (.19, .08, .05), at=(0, 0, .32), bevel=0)
        for s_ in (-1, 1): tube(m, B, [(s_ * .12, 0, .65), (s_ * .19, -.02, .48), (s_ * .17, -.1, .34)], .018, 4); tube(m, B, [(s_ * .06, 0, .33), (s_ * .07, -.03, .17), (s_ * .07, 0, .0)], .022, 4)


@building('anatomyTheatre', height=.2, stay=['bones'], drop=['lantern'], budget=230, rubble=6, floor=.02, wedges=4, extra=lambda m: [skull(m, (.26, -.3, .02), .13, 25), tube(m, 'bone', [(-.3, -.3, .05), (-.12, -.36, .05)], .02, 5)])
def _(m):
    m.lathe('stone', [(.44, 0), (.44, .03)], 8, turn=.5); m.lathe('brick', [(.38, .03), (.38, .32)], 8, turn=.5, open=True); m.lathe('cream', [(.41, .3), (.41, .34), (.33, .34), (.33, .1)], 8, turn=.5, open=True)
    m.lathe('wood', [(.33, .24), (.26, .24), (.26, .17), (.2, .17), (.2, .1), (0, .1)], 8, turn=.5, open=True)
    for i, a in m.ring(8, .352, 0):
        if a < 100 or a > 260:
            if i: win(m, (0, 0, .09), (.09, .17), arched=True, frame='cream')
            else: face(m, 'cream', arch(.16, .23), -.012, (0, 0, .03)); face(m, 'glow:glow', arch(.11, .19), -.018, (0, 0, .03))
    with m.part('bones'): m.cyl('cream', .1, .05, at=(0, 0, .1), sides=8); skeleton(m, (0, -.01, .15), .64)
    with m.part('lantern'):
        for i, a in m.ring(8, 0, 22.5): tube(m, 'green4', [(0, -.37, .33), (0, -.3, .58), (0, -.16, .76), (0, -.05, .82)], .014, 4)
        m.lathe('green4', [(.3, .57), (.31, .6)], 8, turn=.5, open=True); m.lathe(BR, [(.07, .8), (.05, .86), (.06, .88), (0, 1.0)], 8)
        for i, a in m.ring(8, 0, 0):
            if 110 < a < 250:
                q = math.tan(math.pi / 8); m.poly('glass:glass4', [(-.342 * q, -.342, .33), (.342 * q, -.342, .33), (.277 * q, -.277, .58), (-.277 * q, -.277, .58)], [(0, 1, 2, 3)], toward=(0, 1, .2)); m.poly('glass:glass4', [(-.342 * q, -.345, .33), (.342 * q, -.345, .33), (.277 * q, -.28, .58), (-.277 * q, -.28, .58)], [(0, 1, 2, 3)])


# --- вторая волна -------------------------------------------------------------------------
@building('tenement', height=.34, stay=['wash'], drop=['roof'], budget=300, wedges=4, rubble=5, limit=700, extra=lambda m: m.steps('metal:iron', .16, 6, .045, .045, at=(.27, -.05, .02)))
def _(m):
    m.box('stoneDark', (.88, .84, .025), bevel=0)
    for x, w, h in ((-.24, .36, .98), (.27, .3, .74)):
        m.box('brick', (w, .46, h), at=(x, .14, .02), bevel=0); n = round(h / .24)
        with m.part('roof'): m.box('cream', (w + .05, .52, .035), at=(x, .14, h), bevel=0); m.box('brickDark', (w - .03, .4, .03), at=(x, .14, h + .03), bevel=0)
        for f in range(n): wins(m, 3 if w > .32 else 2, x - w * .3, x + w * .3, -.09, .09 + f * .235, (.06, .11), frame='cream', pane='glow:glow' if (f + (x > 0)) % 3 else 'dark')
    for f in range(3):   # железные лестницы на фасаде
        z = .27 + f * .235; m.box('metal:iron', (.34, .09, .014), at=(-.24, -.14, z), bevel=0); m.box('metal:iron', (.34, .012, .012), at=(-.24, -.18, z + .06), bevel=0); s = -1 if f % 2 else 1; m.beam('metal:iron', (-.24 - s * .14, -.155, z - .22), (-.24 + s * .12, -.155, z), .022, bevel=0)
    with m.part('wash'):
        for z, y in ((.36, -.28), (.6, -.24)):
            tube(m, 'cloth', [(-.4, y, z + .02), (0, y, z), (.41, y, z + .02)], .006, 3)
            for i, (x, w, h, c) in enumerate(((-.27, .11, .13, 'white'), (-.12, .09, .1, 'azure'), (.02, .12, .15, 'white'), (.17, .08, .11, 'red'), (.3, .1, .13, '#f2d9a0'))): m.box(c, (w, .008, h), at=(x + (.03 if z > .5 else 0), y, z - h + .005), bevel=0, taper=(1, 1))
        for x in (-.41, .41): m.box('woodDark', (.025, .025, .66), at=(x, -.27, .02), bevel=0)
    with m.part('roof'): m.lathe('wood', [(.085, .8), (.09, .95)], 9, at=(.29, .2, 0)); m.cone('roof4', .105, .07, at=(.29, .2, .95), sides=9); [m.box('metal:iron', (.015, .015, .06), at=(.29 + a * .05, .2 + b * .05, .76), bevel=0) for a in (-1, 1) for b in (-1, 1)]; [m.box('brickDark', (.07, .07, .13), at=(x, .26, 1.03), bevel=0) for x in (-.33, -.17)]
    m.steps('stone', .1, 2, .025, .035, at=(.27, -.09, .02))


@building('brickworks', height=.2, stay=['rows'], drop=['top'], budget=280, wedges=5, rubble=4, limit=700)
def _(m):
    m.box('#9a6b52', (.88, .86, .02), bevel=0); c = (-.05, .08, 0)
    m.lathe('brick', [(.36, .02), (.34, .25)], 14, at=c); m.lathe('brickDark', [(.37, .24), (.37, .27)], 14, at=c)
    with m.part('top'): m.lathe('roof4', [(.4, .27), (.27, .37), (.2, .37), (.13, .3)], 14, at=c, open=True); m.cyl('brickDark', .15, .02, at=(c[0], c[1], .29), sides=10); stack(m, .075, .82, (c[0], c[1], .12), sides=8); puffs(m, (c[0], c[1], 1.0), 3, .075, .11, (.05, 0))
    for a in (-100, -66, -33, 0, 33, 66, 100):
        with m.move(c, rot=a): face(m, 'cream', arch(.13, .19), -.356, (0, 0, .02)); face(m, 'glow:fire' if a % 66 == 0 else 'dark', arch(.09, .15), -.361, (0, 0, .02))
    with m.part('rows'):
        for x, y, n, h in ((-.33, -.35, 3, 3), (-.12, -.36, 3, 2), (.14, -.35, 3, 4), (.35, -.3, 2, 3)):
            for j in range(h): m.box(('#c4583c', '#b04a32')[j % 2], (.17, .1, .045), at=(x + (j % 2) * .012, y, .02 + j * .048), bevel=0); m.box('cream', (.172, .008, .008), at=(x + (j % 2) * .012, y - .048, .06 + j * .048), bevel=0) if j < h - 1 else None
        with m.move((.37, -.02, .02)): m.box('wood', (.12, .18, .05), at=(0, 0, .05), bevel=0); m.box('#c4583c', (.09, .15, .05), at=(0, 0, .1), bevel=0); [m.lathe('dark', [(.045, 0), (.045, .015)], 8, at=(q, -.02, .045), tilt=(0, 90)) for q in (-.08, .065)]


@building('elevator', height=.36, drop=['top'], fallen={'silo': dict(at=(.08, -.1), rot=66, tilt=(90, 0), scale=.62, sink=.03)}, budget=260, wedges=4, rubble=4, extra=lambda m: [m.lathe('#e8c13c', [(.17, 0), (.08, .06), (0, .08)], 9, at=(-.2, -.28, .01)), m.lathe('#e8c13c', [(.1, 0), (0, .05)], 8, at=(.3, -.32, .01))])
def _(m):
    m.box('stoneDark', (.88, .84, .025), bevel=0); S = 'metal:#c6d0d4'
    for i, (x, y) in enumerate(((-.31, .14), (-.1, .14), (.11, .14), (.32, .14))):
        with m.part('silo' if i == 1 else ''): m.cyl(S, .102, .72, at=(x, y, .02), sides=10); m.lathe(S, [(.108, .74), (.04, .82), (0, .82)], 10, at=(x, y, 0)); [m.lathe('metal:metal', [(.103, z), (.108, z + .012), (.103, z + .024)], 10, at=(x, y, 0), open=True) for z in (.25, .5)]
    with m.part('top'):
        m.box('#a9543c', (.88, .14, .13), at=(0, .14, .83), bevel=0); m.gable('roof4', (.92, .2, .08), at=(0, .14, .96), wall='#a9543c'); wins(m, 6, -.36, .3, .07, .865, (.055, .06), frame='cream'); m.box('#a9543c', (.17, .2, .36), at=(.33, .16, .83), bevel=0); m.gable('roof4', (.26, .22, .1), at=(.33, .16, 1.19), wall='#a9543c'); win(m, (.33, .06, 1.03), (.07, .09), frame='cream')
        pipe(m, [(-.1, .05, .84), (-.1, -.12, .62), (-.1, -.24, .36)], .028, 'metal:metal')
    m.box('#a9543c', (.4, .2, .2), at=(-.14, -.14, .02), bevel=0); shed(m, 'roof4', (.46, .26, .06), at=(-.14, -.14, .22)); wins(m, 2, -.26, -.16, -.24, .08, (.06, .09), frame='cream'); face(m, 'dark', [(-.045, 0), (.045, 0), (.045, .14), (-.045, .14)], -.245, (-.02, 0, .02))
    with m.move((.24, -.26, .02), rot=90): m.box('wood', (.16, .28, .07), at=(0, 0, .05), bevel=0); m.lathe('#e8c13c', [(.08, .12), (.0, .18)], 6, at=(0, .05, 0)); m.lathe('#e8c13c', [(.08, .12), (.0, .17)], 6, at=(0, -.06, 0)); [m.lathe('dark', [(.045, 0), (.045, .015)], 8, at=(q, y, .045), tilt=(0, 90)) for q in (-.1, .085) for y in (-.09, .09)]
    [m.lathe('cloth', [(.035, 0), (.045, .035), (.02, .07), (.028, .085)], 6, at=(x, y, .02)) for x, y in ((-.34, -.33), (-.25, -.36), (-.36, -.24))]


@building('cannery', height=.2, fallen={'can': dict(at=(.1, -.02), rot=58, tilt=(90, 0), z=.03, scale=.72, sink=.02)}, drop=['roof'], budget=140, wedges=3, rubble=0, extra=lambda m: [m.cyl('metal:metal', .04, .07, at=(x, y, .02), sides=8) or m.cyl(c, .041, .04, at=(x, y, .035), sides=8) for x, y, c in ((-.3, -.34, 'red'), (-.2, -.36, 'teal'), (-.25, -.35, 'red'))])
def _(m):
    hall(m, (.82, .56, .3), at=(0, .1, 0), paint='#c9b28c', trim='red', base='brickDark')
    with m.part('roof'): m.box('roof4', (.76, .5, .03), at=(0, .1, .31), bevel=0)
    wins(m, 3, .03, .33, -.18, .1, (.09, .13), arched=True, frame='red'); face(m, 'brickDark', arch(.17, .23), -.184, (-.25, 0, 0)); face(m, 'glow:glow', arch(.12, .19), -.19, (-.25, 0, 0))
    with m.part('can'):
        c = (.06, .1, 0); m.cyl('metal:#d5dcdf', .23, .5, at=(c[0], c[1], .36), sides=16); m.lathe('red', [(.232, .42), (.236, .43), (.236, .79), (.232, .8)], 16, at=c, open=True); [m.lathe('metal:#eef2f3', [(.23, z), (.245, z + .012), (.23, z + .03)], 16, at=c, open=True) for z in (.355, .84)]
        m.lathe('cream', [(.237, .52), (.24, .53), (.24, .69), (.237, .7)], 16, at=c, open=True); m.cyl('metal:metal', .205, .01, at=(c[0], c[1], .85), sides=16)
        F = [(-.11, 0), (-.02, .055), (.06, .02), (.12, .06), (.12, -.06), (.06, -.02), (-.02, -.055)]; m.poly('teal', [(c[0] + x, c[1] - .247 + abs(x) * .28, .61 + z) for x, z in F], [tuple(range(7))]); m.ball('white', .012, at=(c[0] - .065, c[1] - .24, .62), sides=5, rows=3)
    with m.part('roof'):
        with m.move((.06, .3, .86), tilt=(28, 0)): m.lathe('metal:#eef2f3', [(.2, 0), (.215, .012), (.2, .02)], 14, at=(0, .0, 0), tilt=(90, 0))
        stack(m, .05, .55, (-.32, .27, .2), smoke=2)
    for i, (x, y, z) in enumerate(((.16, -.3, 0), (.26, -.3, 0), (.36, -.3, 0), (.21, -.3, .085), (.31, -.3, .085), (.26, -.3, .17))): m.cyl('metal:#d5dcdf', .045, .082, at=(x, y, z), sides=9); m.cyl(('red', 'teal')[i % 2], .0465, .046, at=(x, y, z + .018), sides=9)
    m.crate((-.02, -.32, 0), .1); m.crate((-.36, -.33, 0), .09, rot=14)


def cannon(m, at, rot, s=1, c='metal:iron'):
    with m.move(at, rot, scale=s): m.box('wood', (.1, .18, .05), at=(0, .02, .04), bevel=0); tube(m, c, [(0, .1, .1), (0, -.02, .115), (0, -.2, .145)], [.05, .042, .034], 6); m.ball('dark', .024, at=(0, -.2, .145), sides=6, rows=3); [m.lathe('woodDark', [(.045, -.01), (.045, .01)], 6, at=(q * .065, .0, .045), tilt=(0, 90)) for q in (-1, 1)]


@building('fort', height=.17, stay=['guns'], drop=['house', 'far'], budget=130, wedges=4, rubble=0, limit=700, extra=lambda m: [m.barrel(at=(x, y, .02), r=.04, height=.09, hoop='dark') for x, y in ((.02, .02), (-.08, -.02))])
def _(m):
    m.box('grass', (.9, .88, .012), bevel=0); st = lambda r, q: [(math.cos(math.radians(-90 + 36 * i)) * (r if i % 2 == 0 else r * q), .02 + math.sin(math.radians(-90 + 36 * i)) * (r if i % 2 == 0 else r * q)) for i in range(10)]
    A, B, C_, D = st(.45, .68), st(.435, .67), st(.375, .6), st(.36, .58); n = 10
    for P, Q, z0, z1, c in ((A, B, .01, .2, 'brick'), (B, B, .2, .235, 'cream')): m.poly(c, [(x, y, z0) for x, y in P] + [(x, y, z1) for x, y in Q], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
    m.poly('grass', [(x, y, .235) for x, y in B] + [(x, y, .235) for x, y in C_], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], toward=(0, 0, 1)); m.poly('brickDark', [(x, y, .235) for x, y in C_] + [(x, y, .09) for x, y in D], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]); m.poly('sand', [(x, y, .09) for x, y in D], [tuple(range(n))], toward=(0, 0, 1))
    with m.part('guns'):
        for i in range(5):
          a = -90 + 72 * i
          with m.part('guns' if i in (0, 1) else 'far'): cannon(m, (math.cos(math.radians(a)) * .33, .02 + math.sin(math.radians(a)) * .33, .235), a + 90, .72)
    with m.part('house'): hall(m, (.24, .2, .2), at=(0, .05, .09)); m.hip('roof4', (.3, .26, .13), at=(0, .05, .29), ridge=.3); wins(m, 2, -.055, .055, -.05, .16, (.05, .08), frame='cream'); m.cyl('woodDark', .01, .36, at=(.1, .12, .3), sides=5); m.poly('red', [(.1, .12, .52), (.28, .1, .53), (.24, .12, .59), (.28, .1, .65), (.1, .12, .66), (.1, .13, .52), (.28, .11, .53), (.24, .13, .59), (.28, .11, .65), (.1, .13, .66)], [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5), (0, 1, 6, 5), (1, 2, 7, 6), (2, 3, 8, 7), (3, 4, 9, 8), (4, 0, 5, 9)])
    for x in (-.17, .17): [m.ball('dark', .024, at=(x + q * .042, -.06, .11), sides=5, rows=3) for q in (0, 1)]


@building('gunFoundry', height=.24, stay=['gun'], drop=['roof'], budget=200, wedges=4, rubble=4)
def _(m):
    m.box('stoneDark', (.88, .84, .025), bevel=0)
    for x in (-.38, 0, .38): m.box('brick', (.07, .07, .5), at=(x, .36, .02), bevel=0); m.box('metal:iron', (.05, .05, .44), at=(x, .0, .02), bevel=0)
    m.box('brick', (.8, .05, .34), at=(0, .38, .02), bevel=0); wins(m, 3, -.2, .2, .35, .14, (.1, .14), arched=True, frame='cream', pane='glow:fire')
    with m.part('roof'):
        m.gable('roof4', (.88, .46, .16), at=(0, .19, .5), wall='brick'); m.box('glow:glow', (.6, .05, .05), at=(0, .19, .68), bevel=0); m.box('roof4', (.66, .1, .02), at=(0, .19, .73), bevel=0); stack(m, .055, .45, (-.3, .28, .5), smoke=2)
    with m.part('gun'):
        B = 'metal:#c18b3e'
        for x in (-.2, .2): [m.beam('wood', (x, -.2 + q * .13, .02), (x, -.2 - q * .05, .22), .045, bevel=0) for q in (-1, 1)]; m.box('woodDark', (.05, .2, .04), at=(x, -.2, .1), bevel=0)
        with m.move((0, -.2, .29), rot=0, tilt=(0, -5)):
            with m.move((-.4, 0, 0), tilt=(0, 90)): m.lathe(B, [(.0, -.05), (.04, -.03), (.03, 0), (.13, .01), (.135, .1), (.12, .11), (.115, .34), (.13, .35), (.13, .39), (.105, .4), (.09, .74), (.115, .76), (.12, .8), (.075, .8), (.07, .72)], 12)
            [tube(m, B, [(-.02, y, .0), (-.02, y * 1.6, .0)], .035, 6) for y in (-.11, .11)]; m.cyl('dark', .07, .004, at=(.395, 0, 0), sides=10, tilt=(0, 90))
    m.box('dark', (.24, .14, .02), at=(-.24, .14, .02), bevel=0); m.box('glow:fire', (.2, .1, .012), at=(-.24, .14, .035), bevel=0); m.lathe('metal:iron', [(.05, .1), (.08, .2), (.085, .2)], 8, at=(.2, .14, 0)); m.cyl('glow:fireHot', .07, .01, at=(.2, .14, .195), sides=8); [m.beam('metal:iron', (.2, .14, .5), (.2 + q * .08, .14, .2), .01, bevel=0) for q in (-1, 1)]
    [m.ball('metal:iron', .035, at=(x, y, z), sides=6, rows=4) for x, y, z in ((.3, -.37, .055), (.37, -.37, .055), (.335, -.32, .055), (.335, -.35, .11))]


@building('worldFair', height=.22, stay=['front'], fallen={'fan': dict(at=(.04, .1), rot=-16, tilt=(-52, 0), z=.12, sink=.03)}, drop=['glass'], budget=140, wedges=4, rubble=3, limit=700, extra=lambda m: [tube(m, 'cream', [(math.cos(a) * .22, y, .02 + math.sin(a) * .34) for a in (0, .5, 1.0, 1.35)], .016, 4) for y in (.1, .32)])
def _(m):
    W = '#f3efe0'; m.box('stone', (.9, .82, .03), bevel=0); G = 'glass:#9fd3e6'
    for w, d, z, h in ((.84, .36, .03, .2), (.7, .26, .23, .15)):
        with m.part('glass' if z > .1 else ''): m.box(G, (w * .98, d * .97, h), at=(0, .16, z), bevel=0); [m.box(W, (w + .02, d + .02, .022), at=(0, .16, z + q), bevel=0) for q in (0, h - .015)]; [m.box(W, (.016, d + .01, h), at=(-w / 2 + w * i / 8, .16, z), bevel=0) for i in range(9) if abs(i - 4) > 1]
        for i in range(8):
            if abs(i - 3.5) > 2: x = -w / 2 + w * (i + .5) / 8; q = w / 8 * .36; face(m, 'glow:glow', [(-q, .03), (q, .03), (q, h - .04), (-q, h - .04)], .16 - d / 2 - .002, (x, 0, z)) if (i + (z > .1)) % 2 else None
    with m.part('glass'):
        R, N, z = .225, 8, .42
        for x in (-R, R): m.box(G, (.012, .56, z - .03), at=(x, .12, .03), bevel=0)
        for i in range(N): a, b = (math.pi * (i + k) / N for k in (0, 1)); m.poly('glass:#c4e8ee' if i % 2 else G, [(math.cos(q) * R, y, z + math.sin(q) * R) for q in (a, b) for y in (-.16, .4)], [(0, 1, 3, 2)], toward=(math.cos((a + b) / 2), 0, math.sin((a + b) / 2)))
        for y in (-.02, .12, .26, .4): hoop(m, W, R, .02, .02, at=(0, y, z), sides=N, a0=0, a1=180)
        m.box(W, (.03, .58, .03), at=(0, .12, z + R + .01), bevel=0)
    with m.part('front'):
        [m.box(W, (.05, .06, .42), at=(q * (R + .005), -.17, .03), bevel=0) for q in (-1, 1)]; m.box(W, (.5, .05, .03), at=(0, -.17, .24), bevel=0)
    with m.part('fan'):
        hoop(m, W, R - .015, .045, .05, at=(0, -.17, z), sides=10, a0=0, a1=180)
        for i in range(8): a, b = (math.pi * (i + k) / 8 for k in (.07, .93)); m.poly('glow:glow' if i % 2 else 'glow:#ffe3a8', [(math.cos(a) * .07, -.165, z + math.sin(a) * .07), (math.cos(a) * .2, -.165, z + math.sin(a) * .2), (math.cos(b) * .2, -.165, z + math.sin(b) * .2), (math.cos(b) * .07, -.165, z + math.sin(b) * .07)], [(0, 1, 2, 3)])
        disc(m, BR, .06, .02, at=(0, -.16, z), sides=10); face(m, 'glow:glow', [(-.19, .25), (.19, .25), (.19, .36), (-.19, .36)], -.165, (0, 0, .03))
    with m.part('glass'):
        for x, y, h in ((0, -.17, .67), (-.4, .0, .24), (.4, .0, .24), (-.33, .05, .39), (.33, .05, .39)): m.cyl(BR, .007, .16, at=(x, y, h), sides=4); m.poly(('red', 'azure')[x > 0], [(x, y - .002, h + .09), (x + .1, y - .002, h + .115), (x, y - .002, h + .15), (x, y + .01, h + .09), (x + .1, y + .01, h + .115), (x, y + .01, h + .15)], [(0, 1, 2), (5, 4, 3), (2, 0, 3, 5), (0, 1, 4, 3), (1, 2, 5, 4)])
    face(m, 'glow:glow', arch(.2, .2), -.17, (0, 0, .03)); m.steps(W, .34, 2, .02, .045, at=(0, -.2, .02)); [m.tree(at=(x, -.3, .03), r=.06, height=.2) for x in (-.33, .33)]


LAND = (((-60, 10), (-30, 45), (-5, 55), (0, 25), (-20, 5), (-35, -25)), ((20, 60), (60, 65), (75, 35), (45, 10), (25, 25)), ((15, 5), (45, 0), (40, -35), (25, -45)), ((100, 40), (150, 55), (160, 20), (120, 5)), ((200, 30), (240, 50), (230, -10), (205, -20)), ((-110, 40), (-80, 50), (-75, 15), (-100, 0)))


@building('geoSociety', height=.24, fallen={'globe': dict(at=(.12, -.12), rot=35, tilt=(18, 24), scale=.82, sink=.05, z=.0)}, drop=['roof'], budget=210, wedges=4, rubble=4, extra=lambda m: [m.box('bone', (.18, .12, .012), at=(-.27, -.33, .02), rot=20, bevel=0), tube(m, 'red', [(-.34, -.36, .036), (-.28, -.32, .036), (-.2, -.33, .036)], .006, 3), tube(m, 'bone', [(-.38, -.2, .04), (-.26, -.24, .04)], .026, 6)])
def _(m):
    patch(m, 'castleDark', .45, .015, sides=13); P, T = '#d9c08a', '#f3e9d2'; m.box('stoneDark', (.74, .5, .05), at=(0, .14, 0), bevel=0); m.box(P, (.68, .44, .34), at=(0, .14, .04), bevel=0); m.box(T, (.74, .5, .03), at=(0, .14, .37), bevel=0)
    for x in (-.34, .34): m.box(T, (.05, .05, .34), at=(x, -.075, .04), bevel=0)
    with m.part('roof'): m.box('green4', (.7, .46, .15), at=(0, .14, .4), taper=(.74, .62), bevel=0); m.box(T, (.55, .32, .025), at=(0, .14, .55), bevel=0); [win(m, (x, -.05, .43), (.065, .08), arched=True, frame=T) for x in (-.2, .2)]
    wins(m, 2, -.25, .25, -.08, .13, (.085, .16), arched=True, frame=T); face(m, T, arch(.19, .28), -.084, (0, 0, .04)); face(m, 'woodDark', arch(.13, .22), -.09, (0, 0, .04)); face(m, 'glow:glow', arch(.07, .1), -.095, (0, 0, .14)); m.steps('stone', .2, 2, .02, .045, at=(0, -.09, .0))
    m.lathe(BR, [(.12, .56), (.05, .6), (.05, .64)], 10, at=(0, .14, 0))
    with m.part('globe'):
        c, r = Vector((0, .14, .87)), .235; m.ball('#4f97bf', r, at=c, sides=14, rows=8, smooth=True, jitter=.0)
        for L in LAND:
            q = [c + Vector((math.sin(math.radians(a)) * math.cos(math.radians(b)), -math.cos(math.radians(a)) * math.cos(math.radians(b)), math.sin(math.radians(b)))) * r * 1.03 for a, b in L]; mid = sum(q, Vector()) / len(q); mid = c + (mid - c).normalized() * r * 1.05
            m.poly('#8fb04e', [tuple(v) for v in q] + [tuple(mid)], [(i, (i + 1) % len(q), len(q)) for i in range(len(q))], toward=tuple(mid - c))
        with m.move(c, rot=20): hoop(m, BR, r * 1.12, .03, .035, sides=18)
        for s in (-1, 1): m.ball(BR, .03, at=c + Vector((0, 0, s * r * 1.17)), sides=6, rows=3)
    for x in (-.37, .37): m.cyl('metal:iron', .012, .2, at=(x, -.3, .01), sides=5); m.ball('glow:glow', .032, at=(x, -.3, .23), sides=6, rows=3)


finish('public/models/era4.glb')
