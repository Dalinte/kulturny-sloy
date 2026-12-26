import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *
begin(3)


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
finish('public/models/era3.glb')
