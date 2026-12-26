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
finish('public/models/era4.glb')
