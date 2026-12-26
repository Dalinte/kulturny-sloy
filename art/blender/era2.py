import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *
begin(2)



@building('temple', height=.2, stay=['base'], fallen={'pediment': dict(at=(.1, -.12), z=.13, rot=14, tilt=(-58, 0), scale=.62, sink=.02)}, drop=['roof'], budget=230, floor=.13, rubble=5,
    extra=lambda m: [column(m, h, .036, (x, y, .13)) for x, y, h in ((-.3, -.27, .26), (-.17, -.27, .2), (.3, .2, .25), (-.3, .22, .16), (.06, .24, .12))] and m.lathe('marbleDark', [(.034, 0), (.03, .26)], 8, at=(-.2, -.02, .165), rot=25, tilt=(90, 0)))
def _(m):
    with m.part('base'):
        for i in range(3): m.box('marble' if i % 2 else 'marbleDark', (.86 - i * .07, .8 - i * .07, .045), at=(0, 0, i * .045), bevel=0)
    z = .135; h = .4; xs = [-.3, -.18, -.06, .06, .18, .3]
    with m.part('cella'): m.box('plaster2', (.4, .4, h), at=(0, .06, z), bevel=0); face(m, 'glow:glow', [(-.07, 0), (.07, 0), (.07, .28), (-.07, .28)], -.143, (0, 0, z))
    for x in xs: column(m, h, .034, (x, -.27, z))
    for y in (-.1, .08, .27):
        for x in (-.3, .3): column(m, h, .034, (x, y, z), sides=6)
    m.box('marble', (.74, .7, .06), at=(0, 0, z + h), bevel=.006)
    with m.part('roof'): tiled(m, (.78, .82, .2), at=(0, 0, z + h + .06), rot=90, wall=None, ribs=5)
    with m.part('pediment'):
        m.extrude('marble', [(-.36, 0), (.36, 0), (0, .19)], .05, at=(0, -.33, z + h + .06)); disc(m, 'metal:gold', .055, .03, at=(0, -.35, z + h + .125), sides=9)
    m.ball('metal:gold', .04, at=(0, -.36, z + h + .32), sides=7, rows=4)


@building('aqueduct', height=.3, drop=['upper', 'water'], rubble=6, floor=.02, budget=360, extra=lambda m: arcade(m, 'marbleDark', .4, .2, .1, 2, at=(-.18, -.22, .0), rot=12))
def _(m):
    m.box('stoneDark', (.96, .3, .03), at=(0, .12, 0), bevel=0)
    arcade(m, 'marbleDark', .96, .4, .2, 3, .72, .82, at=(0, .12, .03), jitter=.05); m.box('marble', (.98, .24, .035), at=(0, .12, .42), bevel=0)
    with m.part('upper'):
        arcade(m, 'marble', .96, .24, .15, 5, .68, .8, at=(0, .12, .455), jitter=.05, seg=4)
        for y in (.045, .195): m.box('marble', (.98, .035, .085), at=(0, y, .69), bevel=0)
        m.box('marbleDark', (.98, .15, .03), at=(0, .12, .69), bevel=0)
    with m.part('water'):
        m.box('water', (.98, .115, .035), at=(0, .12, .715), bevel=0); tube(m, 'water', [(0, .04, .745), (0, -.03, .74), (0, -.1, .6), (0, -.14, .3), (0, -.15, .06)], [.045, .045, .04, .045, .06], 6, smooth=True); m.cyl('water', .15, .05, at=(0, -.2, .02), sides=10)
        for q in range(4): m.ball('white', .03, at=(-.07 + q * .045, -.17 - (q % 2) * .05, .08), sides=5, rows=3)
    m.lathe('marble', [(.21, 0), (.21, .1), (.165, .1), (.155, .0)], 10, open=True, at=(0, -.2, 0))
    m.tree(at=(-.36, -.2, 0), r=.1, height=.34, kind='cypress'); m.tree(at=(.36, -.22, 0), r=.09, height=.28, kind='cypress')


@building('arena', height=.17, drop=['flags'], rubble=9, budget=330, wedges=6)
def _(m):
    with m.move(scale=(1, .92, 1)):
        m.lathe('marbleDark', [(.45, 0), (.45, .3), (.4, .3), (.4, .25), (.355, .25), (.355, .19), (.31, .19), (.31, .13), (.265, .13), (.265, .07), (.225, .07), (.225, .0)], 16, turn=.5, jitter=.05, open=True); m.cyl('sand', .24, .025, sides=16)
        m.lathe('marble', [(.4, .3), (.46, .3), (.46, .33), (.4, .33), (.4, .3)], 16, turn=.5, open=True)
        for i, a in m.ring(16, .4455, 0):
            if a > 260 or a < 100: face(m, 'glow:glow' if i % 2 else 'dark', arch(.09, .2, 4), 0, (0, 0, .03))
        for i, a in m.ring(4, .245, 0): m.box('dark', (.07, .02, .06), at=(0, .0, .02), bevel=0)
    with m.part('flags'):
        for i, a in m.ring(8, .425, 22.5):
            m.cyl('woodDark', .009, .2, at=(0, 0, .32), sides=4)
            with m.move((0, 0, .43), rot=-a): m.poly(('red', 'gold')[i % 2], [(0, 0, 0), (.1, 0, .04), (0, 0, .085), (0, .012, 0), (.1, .012, .04), (0, .012, .085)], [(0, 1, 2), (5, 4, 3), (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)])
    for x, y, r in ((-.06, .02, 'bordeaux'), (.07, -.04, 'azure')): m.cyl(r, .022, .07, at=(x, y, .025), sides=6, top=.014); m.ball('metal:gold', .02, at=(x, y, .11), sides=6, rows=3); m.cyl('metal:brass', .028, .008, at=(x + .02, y - .02, .05), sides=7)


@building('tabletLibrary', height=.39, rubble=2, budget=200, floor=.02, stay=['niches'], wedges=4, seed=2, drop=['top'], extra=lambda m: [m.box('clay', (.09, .03, .12), at=(x, y, .02), rot=r, tilt=(t, 0), bevel=0) for x, y, r, t in ((-.3, -.36, 20, 70), (-.16, -.37, -30, 60), (.3, -.36, 60, 75), (.2, -.36, 10, 30), (.02, -.37, 80, 80))])
def _(m):
    C = '#dca06a'
    for i, (w, z, h) in enumerate(((.86, 0, .24), (.62, .24, .21), (.38, .45, .19))):
        with m.part('top' if i == 2 else ''):
            m.box(C, (w, w * .92, h), at=(0, .02 * i, z), taper=.94, bevel=.01); m.box('azure' if i else '#c98a55', (w * .97, w * .9, .028), at=(0, .02 * i, z + h - .02), bevel=0)
    def niche(x, y, z, w, h, rot=0):
        with m.move(rot=rot):
            face(m, 'dark', [(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)], y, (x, 0, z))
            for r in range(2):
                for k in range(3): m.box(('clay', 'bone', 'terra')[(k + r) % 3], (w * .22, .03, h * .36), at=(x + (k - 1) * w * .29, y, z + .008 + r * h * .48), bevel=0)
    with m.part('niches'):
      for x in (-.29, .29): niche(x, -.392, .035, .19, .165)
    for x in (-.2, .2): niche(x, -.268, .27, .14, .15)
    niche(-.0, -.42, .04, .24, .15, 90); 
    m.steps(C, .2, 8, .056, .032, at=(0, -.17, 0)); 
    for s in (-1, 1): m.beam(C, (s * .115, -.42, .02), (s * .115, -.16, .47), .035, bevel=0)
    with m.part('top'):
        face(m, 'azure', arch(.15, .16), -.162, (0, 0, .45)); face(m, 'glow:glow', arch(.1, .13), -.168, (0, 0, .45))
        for x in (-.15, .15): m.box(C, (.06, .06, .07), at=(x, -.08, .64), bevel=0); m.box(C, (.06, .06, .07), at=(x, .16, .64), bevel=0)
        flame(m, (0, .04, .64), .2, .055)


@building('oracle', height=.27, stay=['base', 'legs'], fallen={'bowl': dict(at=(.2, -.2), z=.08, rot=30, tilt=(60, 0))}, drop=['ring'], rubble=4, floor=.09, mound=.3, extra=lambda m: hoop(m, 'marble', .27, .07, .06, at=(-.06, .1, .12), sides=7, a0=20, a1=150, rot=0, tilt=(55, 0)))
def _(m):
    with m.part('base'):
        for i, r in enumerate((.43, .385)): m.cyl('marble' if i else 'marbleDark', r, .045, at=(0, 0, i * .045), sides=14)
        m.cyl('azure', .2, .012, at=(0, 0, .09), sides=12)
    for i, a in m.ring(8, .32, 22.5): column(m, .46, .031, (0, 0, .09), sides=6)
    with m.part('ring'):
        m.lathe('marble', [(.27, .55), (.375, .55), (.375, .61), (.39, .61), (.39, .64), (.27, .64), (.27, .55)], 16, open=True)
        for i, a in m.ring(8, .345, 22.5): m.ball('metal:gold', .033, at=(0, 0, .665), sides=5, rows=3)
    with m.part('legs'):
        for i, a in m.ring(3, 0, 0): tube(m, 'metal:gold', [(0, -.16, .09), (0, -.1, .22), (0, -.13, .38)], .018, 5)
    with m.part('bowl'): m.lathe('metal:gold', [(.05, .33), (.13, .38), (.165, .44), (.18, .44), (.15, .4), (.05, .36)], 10); m.cyl('glow:fire', .145, .012, at=(0, 0, .42), sides=10)
    flame(m, (0, 0, .42), .26, .075); puffs(m, (.02, 0, .74), 3, .05, .1, (.04, 0), paint='#c9b6dc')


@building('mine', height=.3, stay=['frame', 'pit'], fallen={'winch': dict(at=(.2, -.22), rot=20, tilt=(75, 0), z=.03)}, amount=.22, rubble=6, budget=330)
def _(m):
    R, D = '#8a8580', '#6d6964'
    rock(m, R, (.86, .5, .6), at=(0, .18, 0), sides=8, top=.6); rock(m, D, (.4, .44, .42), at=(-.24, .06, 0), sides=6); rock(m, D, (.34, .4, .36), at=(.27, .12, 0), sides=6); rock(m, R, (.3, .24, .3), at=(.06, .22, .42), sides=6)
    m.box('dark', (.3, .24, .32), at=(-.08, -.1, 0), bevel=0)
    with m.part('frame'):
        for x in (-.25, .09): m.box('wood', (.055, .07, .34), at=(x, -.24, 0), bevel=0)
        m.box('wood', (.46, .08, .065), at=(-.08, -.24, .33), bevel=.008); face(m, 'dark', [(-.15, 0), (.15, 0), (.15, .33), (-.15, .33)], -.225, (-.08, 0, 0))
    lampat = (-.08, -.3, .27); m.box('metal:iron', (.012, .012, .05), at=(-.08, -.27, .29), bevel=0); m.ball('glow:glow', .03, at=(-.08, -.28, .265), sides=6, rows=3)
    with m.part('pit'): m.lathe('stoneDark', [(.13, 0), (.13, .07), (.095, .07), (.09, .0)], 8, open=True, at=(.24, -.26, 0)); m.cyl('dark', .1, .03, at=(.24, -.26, 0), sides=8)
    with m.part('winch'):
        for x in (.1, .38): pole(m, (x, -.34, 0), (x, -.26, .36), .018, 'wood'); pole(m, (x, -.18, 0), (x, -.26, .36), .018, 'wood')
        tube(m, 'woodDark', [(.06, -.26, .34), (.43, -.26, .34)], .02, 5); tube(m, 'hide', [(.18, -.26, .34), (.3, -.26, .34)], .045, 7); pole(m, (.43, -.26, .34), (.43, -.33, .27), .013); pole(m, (.24, -.3, .2), (.24, -.3, .33), .008, 'hide'); m.cyl('thatch', .05, .08, at=(.24, -.3, .12), sides=7, top=.065); m.ball('metal:copper', .045, at=(.24, -.3, .21), sides=6, rows=3)
    for x, y, h in ((-.36, -.27, .16), (-.31, -.34, .1), (-.41, -.2, .11)): tube(m, 'metal:copper', [(x, y, 0), (x + .01, y - .01, h * .7), (x + .03, y - .02, h)], [.04, .035, 0], 5)


@building('foundry', height=.3, stay=['front'], drop=['vents'], rubble=5, budget=300)
def _(m):
    m.box('stoneDark', (.88, .74, .04), at=(0, .02, 0), bevel=0); C = '#c98255'
    with m.part('front'):
        m.box(C, (.82, .3, .27), at=(0, -.13, .04), taper=(.97, .9), bevel=.012)
        for x in (-.26, 0, .26):
            hoop(m, 'marbleDark', .085, .035, .05, at=(x, -.285, .13), sides=8, a0=-35, a1=215); face(m, 'glow:fire', arch(.17, .19), -.29, (x, 0, .045)); face(m, 'glow:fireHot', arch(.095, .11), -.296, (x, 0, .045)); m.box('marbleDark', (.2, .08, .03), at=(x, -.32, .02), bevel=0)
    m.box(C, (.74, .34, .4), at=(0, .16, .04), taper=(.9, .8), bevel=.012); m.box('terra', (.74, .33, .035), at=(0, .16, .42), bevel=.006)
    with m.part('vents'):
        for x in (-.22, 0, .22): m.lathe(C, [(.085, .44), (.055, .56), (.07, .58)], 8, at=(x, .16, 0)); m.cyl('glow:fire', .052, .012, at=(x, .16, .575), sides=8)
        puffs(m, (0, .16, .66), 2, .06, .1, (.05, 0), paint='#a89d92'); puffs(m, (.23, .16, .65), 2, .045, .08, (.04, 0), paint='#a89d92')
    for i in range(3): m.box('metal:gold' if i == 2 else 'metal:copper', (.12, .05, .035), at=(-.33 + (i % 2) * .06, -.4 + .0 * i, .0 + .035 * (i // 2)), rot=8 * i, bevel=.006)
    m.lathe('metal:iron', [(.05, 0), (.07, .08), (.075, .08)], 8, at=(.33, -.38, 0)); m.cyl('glow:fireHot', .06, .01, at=(.33, -.38, .075), sides=8)


@building('market', height=.24, stay=['scales'], drop=['awn'], budget=330, floor=.03, rubble=4)
def _(m):
    m.box('marbleDark', (.88, .84, .03), bevel=0); z = .03
    for x in (-.3, -.1, .1, .3): column(m, .34, .026, (x, .16, z), sides=6)
    for s in (-1, 1):
        for y in (-.08, -.33): column(m, .34, .026, (s * .23, y, z), sides=6)
        m.box('plaster2', (.05, .72, .34), at=(s * .4, .03, z), bevel=0)
    m.box('plaster2', (.82, .05, .34), at=(0, .37, z), bevel=0)
    with m.part('awn'):
        tiled(m, (.88, .34, .13), at=(0, .26, z + .34), wall='marble', ribs=6)
        for s in (-1, 1):
            with m.move((s * .32, -.13, z + .34), rot=90): shed(m, ('ochre', 'teal')[s > 0], (.5, .27, .07), stripes='cloth') if s < 0 else shed(m, 'teal', (.5, .27, .07), rot=180, stripes='cloth')
    for i, (x, c) in enumerate(((-.3, 'gold'), (.3, 'leaf'))):
        m.box('wood', (.17, .42, .1), at=(x, -.18, z), bevel=0)
        for k in range(3): m.ball((c, 'red', 'terra')[k], .042, at=(x, -.33 + k * .14, z + .125), sides=6, rows=3)
    with m.part('scales'):
        m.box('marble', (.13, .13, .05), at=(0, -.16, z), bevel=0); m.lathe('metal:gold', [(.02, z), (.016, .5), (.03, .52), (0, .56)], 7, at=(0, -.16, 0))
        tube(m, 'metal:gold', [(-.17, -.17, .44), (0, -.17, .49), (.17, -.17, .5)], .014, 5)
        for x, h in ((-.17, .44), (.17, .5)):
            for q in (-.055, .055): m.beam('metal:gold', (x, -.17, h), (x + q, -.17, h - .16), .007, bevel=0)
            m.lathe('metal:gold', [(.03, h - .2), (.085, h - .165), (.08, h - .155)], 9, at=(x, -.17, 0))


@building('amphoraStore', height=.3, stay=['jars'], drop=['roof', 'gone'], rubble=4, budget=200, fallen={'one': dict(at=(.3, -.33), rot=40, tilt=(84, 0), sink=.02)})
def _(m):
    m.box('marbleDark', (.88, .84, .03), bevel=0)
    for x in (-.38, 0, .38): m.box('wood', (.045, .045, .56), at=(x, .36, .03), bevel=0); m.box('wood', (.045, .045, .42), at=(x, -.04, .03), bevel=0)
    m.box('plaster2', (.8, .03, .34), at=(0, .37, .03), bevel=0)
    with m.part('roof'):
        shed(m, 'tile', (.88, .56, .2), at=(0, .16, .43), thick=.04)
        for i in range(8): x = -.4 + .8 * i / 7; m.beam('tileDark', (x, -.115, .478), (x, .435, .678), .02, bevel=0)
    if 1:
        for r, (y, n, s) in enumerate(((-.33, 5, .165), (-.17, 5, .19), (.0, 5, .21))):
            for i in range(n): 
                if (r, i) not in ((0, 4), (0, 1)):
                    with m.part('jars' if r == 0 or (r == 2 and i in (0, 3, 4)) else 'gone'): amphora(m, s, (-.33 + i * .165 + (r % 2) * .03 - .01, y, .03), ('clay', 'terra', '#d98a5c')[(i + r) % 3], sides=6)
    with m.part('one'): amphora(m, .165, (.33, -.33, .03), 'terra')
    amphora(m, .165, (-.165, -.33, .03), 'azure', sides=6)


@building('pyramid', height=.34, drop=['cap'], budget=330, rubble=5, wedges=6, seed=3, extra=lambda m: [m.poly('metal:gold', [(-.1, -.1, 0), (.1, -.1, 0), (.1, .1, 0), (-.1, .1, 0), (0, 0, .17)], [(3, 2, 1, 0), (0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], at=(.27, -.33, .03), rot=25, tilt=(-50, 0)), m.box('dark', (.14, .1, .15), at=(0, -.42, 0), bevel=0), m.box('marble', (.22, .08, .04), at=(0, -.42, .15), bevel=0)])
def _(m):
    n = 5
    for i in range(n):
        w = .78 - i * .14
        with m.part('cap' if i > 2 else ''): m.box('sand' if i % 2 == 0 else '#d9b87c', (w, w, .125), at=(0, 0, i * .125), taper=.95, bevel=.01)
    with m.part('cap'): m.poly('metal:gold', [(-.12, -.12, 0), (.12, -.12, 0), (.12, .12, 0), (-.12, .12, 0), (0, 0, .2)], [(3, 2, 1, 0), (0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], at=(0, 0, .625)); m.ball('glow:glow', .02, at=(0, 0, .83), sides=5, rows=3)
    with m.part('cap'):
        m.poly('marble', [(-.08, -.475, 0), (.08, -.475, 0), (.08, -.125, .625), (-.08, -.125, .625), (-.08, -.1, 0), (.08, -.1, 0)], [(0, 1, 2, 3), (0, 3, 4), (1, 5, 2), (0, 1, 5, 4), (2, 3, 4, 5)])
        for k in range(9): t = (k + .5) / 9; m.box('marbleDark', (.165, .03, .022), at=(0, -.475 + .35 * t - .004, .625 * t), bevel=0)
    for s in (-1, 1): m.box('marble', (.07, .07, .2), at=(s * .16, -.41, 0), taper=.6, bevel=0); m.cyl('glow:fire', .025, .03, at=(s * .16, -.41, .2), sides=5, top=.0)


def jackal(m, at, s=1):
    with m.move(at, scale=s):
        m.box('#26272e', (.11, .1, .12), bevel=0, taper=(.95, .8)); m.box('metal:gold', (.14, .13, .035), at=(0, 0, 0), bevel=0)
        m.box('#26272e', (.11, .12, .1), at=(0, -.01, .1), bevel=0); m.beam('#26272e', (0, -.05, .14), (0, -.19, .115), .058, taper=.7)
        for x in (-.036, .036): m.poly('#26272e', [(x - .02, .01, .19), (x + .02, .01, .19), (x + .02, .045, .19), (x - .02, .045, .19), (x * 1.35, .03, .34)], [(3, 2, 1, 0), (0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)]); m.poly('metal:gold', [(x - .011, .006, .2), (x + .011, .006, .2), (x * 1.3, .018, .3)], [(0, 1, 2)]); m.box('glow:glow', (.022, .02, .014), at=(x, -.062, .155), bevel=0)


@building('embalmer', height=.26, stay=['sarc', 'dog'], fallen={'dog2': dict(at=(.24, -.2), rot=50, tilt=(70, 0), sink=.03)}, rubble=2, budget=230, floor=.02)
def _(m):
    m.box('stoneDark', (.88, .84, .025), bevel=0); C = 'plaster2'
    m.box(C, (.62, .42, .44), at=(0, .18, .025), taper=.93, bevel=.01); m.box('terra', (.6, .4, .03), at=(0, .18, .45), bevel=0); m.box(C, (.66, .46, .05), at=(0, .18, .48), taper=1.06, bevel=0); m.box('azure', (.5, .32, .02), at=(0, .18, .525), bevel=0)
    face(m, 'azure', [(-.12, 0), (.12, 0), (.1, .3), (-.1, .3)], -.036, (0, 0, .025)); face(m, 'dark', [(-.08, 0), (.08, 0), (.07, .25), (-.07, .25)], -.041, (0, 0, .025)); disc(m, 'metal:gold', .05, .02, at=(0, -.015, .385), sides=8)
    m.poly('metal:gold', [(-.17, -.028, .37), (-.05, -.028, .37), (-.05, -.028, .4), (-.17, -.028, .42)], [(0, 1, 2, 3)]); m.poly('metal:gold', [(.17, -.028, .37), (.05, -.028, .37), (.05, -.028, .4), (.17, -.028, .42)], [(0, 1, 2, 3)])
    for s, p in ((-1, 'dog'), (1, 'dog2')):
        with m.part(p): m.box(C, (.18, .18, .2), at=(s * .31, -.2, .025), taper=.86, bevel=.008); jackal(m, (s * .31, -.2, .225), 1.15)
    with m.part('sarc'):
        m.box('marbleDark', (.2, .34, .05), at=(0, -.25, .025), bevel=0); O = [(-.045, -.15), (.045, -.15), (.075, .04), (.055, .09), (.045, .15), (-.045, .15), (-.055, .09), (-.075, .04)]
        m.extrude('metal:gold', O, .07, at=(0, -.25, .075), flat=True, bevel=.01); m.ball('azure', .042, at=(0, -.14, .15), sides=7, rows=3, squash=.6)
        for y in (-.36, -.31, -.26): m.box('azure', (.1, .018, .012), at=(0, y, .145), bevel=0)


finish('public/models/era2.glb')
