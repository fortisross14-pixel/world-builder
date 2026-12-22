"""Wings that grow around a holy place, and the holy objects kept in one. Everything faces -y."""
import math
from kit import *
from models import steps, column, beam, jar, olive, tiled, pane
T = math.tau

def flame(b, x, y, z, r=.06): b.ball(x, y, z, r, '#ffa03d', LIGHT, sz=1.7, sub=2, rough=.25)
def part_court(b):
    """A gate for pilgrims: two pylons, an arch between them and banners."""
    b.box(0, 0, -.1, 2.0, .8, .15, 'stone', bevel=.02)
    for s in (-1, 1):
        b.box(s * .68, 0, 0, .44, .44, 1.25, 'white', taper=.86, bevel=.025); b.box(s * .68, 0, 1.23, .46, .46, .08, 'gold', bevel=.015); b.box(s * .68, 0, 1.3, .36, .36, .07, 'white', GOD, bevel=.015); b.box(s * .68, -.235, .42, .22, .02, .66, 'white', GOD, bevel=.004, cut=0); flame(b, s * .68, 0, 1.47, .08)
    n = 13
    for i in range(n): a = math.pi * (i + .5) / n; b.box(.42 * math.cos(a), 0, .76 + .42 * math.sin(a), .13, .3, .13, 'stone' if i % 2 else 'white', ry=-a, bevel=.01, cut=0)
    b.box(0, 0, 1.28, .98, .26, .09, 'white', bevel=.012); b.ring(0, -.16, 1.45, .13, .022, 'gold', LIGHT, rx=math.pi / 2, n=26, m=6)
def part_garden(b):
    b.box(0, 0, -.1, 1.35, 1.35, .14, '#8fb765', bevel=.04); b.box(0, 0, .035, .26, 1.3, .02, 'cream', bevel=.004, cut=0); b.box(0, 0, .036, 1.3, .26, .02, 'cream', bevel=.004, cut=0)
    b.cyl(0, 0, .03, .22, .12, 'white', n=20); b.cyl(0, 0, .13, .18, .03, 'glass', n=20); b.cyl(0, 0, .1, .035, .22, 'white', n=10); b.ball(0, 0, .36, .06, 'white', GOD, sub=2)
    for x in (-.42, .42):
        for y in (-.42, .42): olive(b, x, y, .95); b.ball(x * 1.25, y * .72, .1, .08, '#e58aa6', LEAF, sub=1, rough=.4, seed=x + y); b.ball(x * .72, y * 1.25, .1, .07, '#f1d36a', LEAF, sub=1, rough=.4, seed=x - y)
def part_pool(b):
    b.box(0, 0, -.1, 1.35, 1.35, .16, 'white', bevel=.03); b.box(0, 0, .04, 1.15, 1.15, .06, 'stone', bevel=.015); b.box(0, 0, .085, .92, .92, .025, '#5cc6ea', bevel=.004, cut=0)
    for x in (-.56, .56):
        for y in (-.56, .56): column(b, x, y, .05, .05, .62); b.ball(x, y, .73, .06, 'white', GOD, sub=2)
    b.box(0, .56, .6, 1.22, .1, .06, 'white', bevel=.01); b.cyl(0, .1, .05, .1, .3, 'white', n=14); b.cyl(0, .1, .33, .08, .08, 'white', r2=.2, n=18); b.cyl(0, .1, .4, .17, .02, '#9fe3f5', LIGHT, n=18)
    for i in range(3): b.ball(-.28 + i * .27, -.24 + (i % 2) * .16, .12, .05, '#7fb56a', LEAF, sz=.3, sub=1)
def part_tower(b):
    b.box(0, 0, -.1, .95, .95, .18, 'stone', bevel=.03); b.box(0, 0, .06, .68, .68, 1.5, 'cream', TINT, taper=.88, bevel=.03); b.box(0, 0, .06, .72, .72, .12, 'stone2', bevel=.02)
    for z in (.55, 1.05): pane(b, 0, -.325 + z * .02, z, .12, .22); b.box(0, 0, z + .38, .68, .68, .045, 'white', bevel=.01)
    for x in (-.23, .23):
        for y in (-.23, .23): column(b, x, y, 1.55, .045, .52)
    b.box(0, 0, 2.06, .7, .7, .07, 'white', bevel=.012); b.cyl(0, 0, 2.13, .46, .42, 'white', GOD, r2=.03, n=4, bevel=0, ); o = b.parts[-1]; o.rotation_euler = (0, 0, math.pi / 4); from models import apply; apply(o)
    b.cyl(0, 0, 1.68, .15, .2, 'gold', r2=.08, n=16); b.ball(0, 0, 1.68, .035, 'gold', sub=1); b.ball(0, 0, 2.58, .055, 'gold', LIGHT, sub=2)
def part_library(b):
    b.box(0, 0, -.1, 1.45, 1.1, .2, 'stone', bevel=.03); b.box(0, .1, .1, 1.2, .72, .72, 'cream', TINT, bevel=.02)
    for i in range(4): column(b, -.51 + i * .34, -.38, .1, .045, .7)
    b.box(0, -.06, .8, 1.32, .98, .07, 'white', bevel=.012); b.box(0, -.06, .86, 1.22, .88, .05, 'white', GOD, bevel=.01); tiled(b, 0, -.06, .9, 1.24, .9, .24, 'roof')
    b.box(0, -.27, .1, .26, .03, .48, 'dark', bevel=.006); 
    for s in (-1, 1):
        for i in range(3): b.box(s * .36, -.28, .2 + i * .16, .26, .05, .02, 'wood', bevel=0, cut=0); [b.cyl(s * .36 - .09 + j * .06, -.3, .245 + i * .16, .022, .05, 'cream', rx=math.pi / 2, n=8, bevel=0) for j in range(4)]
    b.box(.0, -.49, .84, .3, .03, .17, 'white', bevel=.006); b.ring(0, -.51, .925, .05, .01, 'gold', LIGHT, rx=math.pi / 2, n=16, m=5)
def part_guard(b):
    b.box(0, 0, -.1, 1.2, 1.1, .18, 'stone2', bevel=.03); b.box(0, .06, .06, .98, .8, .62, 'stone', bevel=.025); b.box(0, .06, .66, 1.06, .88, .06, 'white', bevel=.01)
    for i in range(5): b.box(-.42 + i * .21, -.34, .71, .11, .08, .11, 'stone', bevel=.01, cut=0); b.box(-.42 + i * .21, .46, .71, .11, .08, .11, 'stone', bevel=.01, cut=0)
    b.box(0, -.35, .06, .26, .03, .42, 'wood', bevel=.006); 
    for s in (-1, 1): b.cyl(s * .33, -.38, .34, .13, .03, 'white', GOD, rx=math.pi / 2, n=20); b.ball(s * .33, -.41, .34, .035, 'gold', sub=1); b.cyl(s * .52, -.42, .02, .012, .95, 'wood', n=6, bevel=0); b.cyl(s * .52, -.42, .96, .03, .12, 'stone2', r2=.002, n=6, bevel=0)
    b.cyl(.3, .25, .7, .014, .7, 'wood', n=6, bevel=0); b.box(.45, .25, 1.2, .28, .012, .18, 'white', GOD, bevel=.003, cut=0)
def part_dome(b):
    b.box(0, 0, -.1, 1.35, 1.35, .2, 'stone', bevel=.03); b.cyl(0, 0, .1, .52, .72, 'cream', TINT, n=28)
    for i in range(10): a = i / 10 * T; column(b, .58 * math.cos(a), .58 * math.sin(a), .1, .042, .74)
    b.cyl(0, 0, .82, .67, .08, 'white', n=32, bevel=.012); b.cyl(0, 0, .9, .55, .17, 'white', n=28); b.ring(0, 0, .92, .6, .025, 'gold', m=8)
    for i in range(10): a = (i + .5) / 10 * T; b.box(.55 * math.cos(a), .55 * math.sin(a), .93, .03, .07, .11, 'glass', WINDOW, bevel=.003, rz=a, cut=0)
    b.ball(0, 0, 1.06, .54, 'white', GOD, sz=.9, sub=4); b.cyl(0, 0, 1.52, .09, .2, 'white', n=14); b.ball(0, 0, 1.8, .08, 'gold', LIGHT, sub=2, sz=1.4); b.box(0, -.52, .1, .24, .04, .44, 'dark', bevel=.006)
def part_spire(b):
    b.box(0, 0, -.1, 1.2, 1.2, .22, 'stone', bevel=.03); b.box(0, 0, .12, .92, .92, .9, 'white', taper=.9, bevel=.03); b.box(0, 0, 1.0, .92, .92, .08, 'gold', bevel=.014)
    for s in (-1, 1):
        for q in (-1, 1): b.cyl(s * .36, q * .36, 1.06, .07, .45, 'white', r2=.05, n=10); b.cyl(s * .36, q * .36, 1.5, .075, .28, 'gold', r2=.004, n=10, bevel=0)
    b.cyl(0, 0, 1.06, .34, .85, 'white', r2=.29, n=8); b.cyl(0, 0, 1.9, .36, .07, 'gold', n=8); b.cyl(0, 0, 1.96, .3, 1.6, 'gold', r2=.02, n=8, bevel=.008); b.box(0, -.445, .2, .28, .03, .5, '#ffb84d', LIGHT, bevel=.006)
    for i in range(4): a = i / 4 * T; b.box(.3 * math.cos(a), .3 * math.sin(a), 1.25, .04, .11, .45, 'glass', WINDOW, bevel=.004, rz=a, cut=0)
    b.ball(0, 0, 3.6, .11, 'white', GOD, sub=2); b.ring(0, 0, 3.6, .23, .022, 'gold', LIGHT, rx=math.pi / 2, n=30, m=6)

def plinth(b): b.cyl(0, 0, 0, .27, .07, 'stone', n=18); b.cyl(0, 0, .06, .18, .3, 'white', r2=.15, n=16); b.cyl(0, 0, .35, .22, .05, 'gold', n=18); return .4
def relic_rock(b): z = plinth(b); b.ball(0, 0, z + .17, .2, 'stone2', sz=.95, sub=2, rough=.45, seed=3, flat=True); b.ring(0, 0, z + .17, .235, .016, 'gold', LIGHT, rx=.4, n=28, m=6)
def relic_hand(b):
    z = plinth(b); b.box(0, 0, z, .36, .12, .5, 'stone', bevel=.03); b.box(0, -.062, z + .1, .16, .02, .15, '#ffd86a', LIGHT, bevel=.01, cut=0)
    for i in range(4): b.box(-.06 + i * .04, -.062, z + .25, .028, .02, .13 - abs(i - 1.5) * .02, '#ffd86a', LIGHT, bevel=.005, cut=0)
    beam(b, (.08, -.062, z + .16), (.135, -.062, z + .25), .014, '#ffd86a', LIGHT)
def relic_bowl(b): z = plinth(b); b.cyl(0, 0, z, .07, .1, 'gold', n=14); b.cyl(0, 0, z + .09, .08, .14, 'gold', r2=.25, n=22); b.cyl(0, 0, z + .235, .235, .02, '#7fd3f2', LIGHT, n=22); b.ball(0, 0, z + .4, .12, 'cream', sz=.6, sub=2, rough=.35); beam(b, (.03, 0, z + .37), (-.03, 0, z + .29), .012, '#fff3a0', LIGHT); beam(b, (-.03, 0, z + .29), (.03, 0, z + .23), .012, '#fff3a0', LIGHT)
def relic_sheaf(b):
    z = plinth(b)
    for i in range(15): a = i / 15 * T; r = .05 + .03 * (i % 3); beam(b, (r * math.cos(a) * .6, r * math.sin(a) * .6, z), (r * math.cos(a) * 2.1, r * math.sin(a) * 2.1, z + .42), .011, 'gold'); b.ball(r * math.cos(a) * 2.2, r * math.sin(a) * 2.2, z + .47, .035, '#ffd86a', LIGHT, sz=2, sub=1)
    b.ring(0, 0, z + .2, .085, .022, 'red', n=16, m=6)
def relic_corner(b): z = plinth(b); b.box(0, 0, z, .36, .36, .27, 'white', bevel=.03); b.box(0, 0, z + .26, .28, .28, .03, 'gold', bevel=.008); b.ring(0, -.183, z + .14, .075, .014, 'gold', LIGHT, rx=math.pi / 2, n=20, m=5)
def relic_net(b):
    z = plinth(b); b.ball(0, 0, z + .16, .15, '#bfe6f2', sz=.95, sub=2)
    for i in range(6): b.ring(0, 0, z + .16, .175, .008, '#f2f7ff', LIGHT, rx=i * T / 12, n=24, m=4)
    b.ball(.05, -.05, z + .37, .07, '#7fc3dc', sx=1.8, sub=2); b.box(.2, -.05, z + .33, .06, .015, .1, '#7fc3dc', bevel=.003, cut=0)
def relic_cup(b): z = plinth(b); b.cyl(0, 0, z, .11, .03, 'gold', n=18); b.cyl(0, 0, z + .02, .03, .16, 'gold', n=10); b.cyl(0, 0, z + .17, .07, .2, 'gold', r2=.17, n=20); b.cyl(0, 0, z + .345, .145, .02, '#8dffb4', LIGHT, n=20); b.ball(0, 0, z + .47, .04, '#8dffb4', LIGHT, sub=2)
def relic_mask(b):
    z = plinth(b); b.cyl(0, .02, z, .015, .2, 'wood', n=6, bevel=0); b.ball(0, 0, z + .32, .19, 'white', sy=.4, sz=1.25, sub=3)
    for s in (-1, 1): b.ball(s * .07, -.07, z + .36, .035, '#b9a2ff', LIGHT, sz=.55, sub=2)
    beam(b, (-.05, -.075, z + .23), (.05, -.075, z + .23), .012, 'red'); b.ring(0, 0, z + .55, .09, .016, 'gold', LIGHT, rx=math.pi / 2, n=20, m=5)
def relic_spear(b): z = plinth(b); b.cyl(0, 0, z, .018, .72, 'wood', n=8, bevel=0); b.cyl(0, 0, z + .7, .05, .2, '#dfe8ee', r2=.003, n=4, bevel=0); b.cyl(0, 0, z + .66, .03, .05, 'gold', n=10); b.cyl(0, -.05, z + .24, .15, .025, 'white', GOD, rx=math.pi / 2, n=20); b.ball(0, -.08, z + .24, .04, 'gold', LIGHT, sub=2)
def relic_lamp(b): z = plinth(b); b.ball(0, 0, z + .1, .14, 'gold', sz=.6, sub=3); b.cyl(0, 0, z, .07, .05, 'gold', n=14); beam(b, (.1, 0, z + .11), (.25, 0, z + .18), .03, 'gold'); b.ring(-.17, 0, z + .12, .06, .014, 'gold', rx=math.pi / 2, n=16, m=5); b.ball(.26, 0, z + .3, .07, '#ffc04d', LIGHT, sz=1.8, sub=2, rough=.2)
def relic_crown(b):
    z = plinth(b); b.box(0, 0, z, .3, .3, .09, 'red', bevel=.03); b.cyl(0, 0, z + .1, .145, .1, 'gold', n=20, r2=.155)
    for i in range(7): a = i / 7 * T; b.cyl(.14 * math.cos(a), .14 * math.sin(a), z + .19, .03, .12, 'gold', r2=.003, n=6, bevel=0); b.ball(.15 * math.cos(a), .15 * math.sin(a), z + .33, .02, '#ffe08a', LIGHT, sub=1)
def relic_bones(b): z = plinth(b); b.box(0, 0, z, .46, .24, .17, 'gold', bevel=.02); b.prism(0, 0, z + .17, .48, .26, .11, 'gold'); b.box(0, -.122, z + .04, .3, .012, .09, '#fff3c4', LIGHT, bevel=.003, cut=0); b.ball(0, 0, z + .42, .05, '#fff3c4', LIGHT, sub=2); b.ring(0, 0, z + .42, .11, .012, 'gold', LIGHT, rx=math.pi / 2, n=20, m=5)
HOLY = {n: f for n, f in list(globals().items()) if n.startswith(('part_', 'relic_'))}
