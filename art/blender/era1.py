import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *
begin(1)


def spit(m):
    for x in (-.3, .3):
        pole(m, (x, 0, 0), (x, 0, .34), .02); pole(m, (x, 0, .32), (x - .05, 0, .42), .014); pole(m, (x, 0, .32), (x + .05, 0, .42), .014)


@building('campfire', rubble=2, height=.3, stay=['stones'], fallen={'meat': dict(at=(.12, -.1), rot=35, sink=.03)}, drop=['logs'],
    extra=lambda m: ([rock(m, 'dark', (.2, .18, .06), at=(-.05, .02, .02)), pole(m, (-.2, -.08, .05), (.14, .12, .09), .032, 'dark', 5), pole(m, (-.16, .13, .05), (.1, -.1, .12), .028, 'dark', 5)]))
def _(m):
    patch(m, 'soil', .42)
    with m.part('stones'):
        for i, a in m.ring(10, .27): rock(m, 'boulder' if i % 3 else 'boulderDark', (.17, .13, random.uniform(.1, .15)), at=(0, 0, .01), sides=5)
    with m.part('logs'):
        for i, _a in m.ring(5, .13, 20): pole(m, (0, 0, .02), (0, .11, .3), .03, 'woodDark', 5)
    flame(m, (0, 0, .06), .72, .16); spit(m)
    with m.part('meat'):
        tube(m, 'woodDark', [(-.38, 0, .37), (.38, 0, .37)], .012, 4); tube(m, 'ochre', [(-.17, -.0, .37), (-.12, 0, .37), (.1, 0, .37), (.16, 0, .37)], [.03, .075, .085, .035], 7)
finish('public/models/era1.glb')
