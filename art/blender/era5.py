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
finish('public/models/era5.glb')
