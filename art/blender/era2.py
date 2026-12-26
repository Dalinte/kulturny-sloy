import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *
begin(2)



@building('temple', height=.2, stay=['base'], fallen={'pediment': dict(at=(.1, -.12), z=.13, rot=14, tilt=(-58, 0), scale=.62, sink=.02)}, drop=['roof', 'cella'], budget=250, floor=.13, rubble=9,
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


finish('public/models/era2.glb')
