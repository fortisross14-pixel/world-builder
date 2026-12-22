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

def part_inn(b):
    """Beds for pilgrims round a small court, with awnings and a well."""
    b.box(0, 0, -.1, 1.4, 1.35, .14, 'cream', bevel=.03)
    b.box(0, .4, .03, 1.24, .46, .46, 'cream', TINT, bevel=.02); tiled(b, 0, .4, .49, 1.24, .46, .17, 'roof')
    for s in (-1, 1):
        b.box(s * .47, -.12, .03, .32, .6, .4, 'cream', TINT, bevel=.02); tiled(b, s * .47, -.12, .43, .32, .6, .12, 'roof', axis='y')
        for y in (-.26, .02): b.box(s * .305, y, .06, .02, .13, .26, 'wood', bevel=.004)
    for i in range(3): b.box(-.3 + i * .3, .165, .06, .14, .02, .28, 'wood', bevel=.004); pane(b, -.15 + i * .3, .17, .2, .08, .12) if i < 2 else None
    b.cyl(0, -.12, .03, .11, .13, 'stone', n=16); b.cyl(0, -.12, .15, .085, .02, 'glass', n=16)
    b.box(0, -.52, .36, .5, .26, .02, 'white', GOD, bevel=.004, cut=0)
    for x in (-.23, .23): b.cyl(x, -.63, .03, .014, .34, 'wood', n=6, bevel=0)
    b.box(0, -.52, .03, .4, .12, .1, 'wood', bevel=.01); jar(b, .16, -.36, .045, 'brick', .03); jar(b, -.16, -.36, .04, 'gold', .03)
def part_altar(b):
    """A stepped altar with an eternal fire and four horns."""
    for i in range(4): b.box(0, 0, -.1 + i * .11, 1.4 - i * .2, 1.4 - i * .2, .13, 'stone' if i % 2 == 0 else 'white', bevel=.02)
    for i in range(4): b.box(0, -.64 + i * .1, -.1 + i * .11, .42, .16, .145, 'cream', bevel=.01)
    b.box(0, .02, .34, .6, .52, .32, 'white', bevel=.02); b.box(0, .02, .64, .7, .62, .06, 'gold', bevel=.012); b.box(0, -.245, .4, .3, .015, .18, 'white', GOD, bevel=.004, cut=0)
    for x in (-.29, .29):
        for y in (-.23, .27): b.cyl(x, y, .7, .045, .16, 'gold', r2=.004, n=8, bevel=0)
    b.cyl(0, .02, .69, .2, .06, 'stone2', r2=.24, n=18); flame(b, 0, .02, .88, .15); flame(b, .09, .06, .82, .09); flame(b, -.09, -.02, .82, .08)
    for s in (-1, 1): b.cyl(s * .56, -.56, .02, .05, .3, 'white', n=10); b.cyl(s * .56, -.56, .31, .05, .05, 'gold', r2=.09, n=12); flame(b, s * .56, -.56, .42, .05)
def part_giants(b):
    """Two seated colossi who watch the square."""
    b.box(0, 0, -.1, 1.35, 1.0, .18, 'stone', bevel=.03)
    for s in (-1, 1):
        x = s * .33; b.box(x, .12, .06, .52, .6, .4, 'stone2', bevel=.025); b.box(x, .36, .4, .5, .12, .66, 'stone2', bevel=.02)
        for q in (-1, 1): b.box(x + q * .1, -.12, .1, .15, .2, .4, 'stone', bevel=.03); b.box(x + q * .1, .08, .44, .15, .46, .14, 'stone', bevel=.03); b.box(x + q * .1, -.24, .08, .14, .16, .07, 'stone', bevel=.02); b.box(x + q * .235, .1, .58, .1, .42, .1, 'stone', bevel=.03); b.box(x + q * .235, .24, .6, .11, .14, .4, 'stone', bevel=.04)
        b.box(x, .22, .54, .36, .24, .48, 'stone', taper=1.08, bevel=.04); b.box(x, .2, .98, .44, .26, .1, 'white', GOD, bevel=.03); b.ball(x, .17, 1.2, .145, 'stone', sz=1.15, sub=3); b.box(x, .2, 1.14, .34, .2, .2, 'white', GOD, taper=.8, bevel=.03); b.box(x, .16, 1.34, .24, .22, .07, 'gold', bevel=.015); b.cyl(x, .16, 1.4, .1, .2, 'gold', r2=.05, n=12)
        for q in (-1, 1): b.ball(x + q * .05, .035, 1.21, .02, '#ffcf66', LIGHT, sub=1)
def part_treasury(b):
    """A squat strong house with bronze doors and a golden roof."""
    b.box(0, 0, -.1, 1.3, 1.15, .2, 'stone', bevel=.03); b.box(0, .06, .1, 1.02, .82, .66, 'stone2', taper=.94, bevel=.03); b.box(0, .06, .3, 1.03, .83, .05, 'gold', bevel=.008); b.box(0, .06, .74, 1.12, .92, .08, 'white', bevel=.012)
    b.prism(0, .06, .82, .92, 1.12, .3, 'white', axis='y'); tiled(b, 0, .06, .82, .92, 1.12, .3, 'gold', axis='y', over=.03)
    for s in (-1, 1): column(b, s * .4, -.42, .1, .06, .64)
    b.box(0, -.36, .1, .36, .04, .5, 'gold', bevel=.01); b.box(0, -.385, .1, .02, .012, .5, 'dark', bevel=0, cut=0); [b.ball(q * .06, -.395, .36, .022, 'dark', sub=1) for q in (-1, 1)]
    for x, y, r in ((.34, -.5, .07), (.44, -.44, .05), (-.36, -.5, .06)): b.ball(x, y, .13, r, '#ffd86a', LIGHT if x > .4 else 0, sz=.7, sub=2)
    b.ring(0, -.41, .94, .085, .016, 'gold', LIGHT, rx=math.pi / 2, n=20, m=5)
def part_tomb(b):
    """A round mound with a carved door and lamps for the dead."""
    b.cyl(0, 0, -.1, .72, .18, 'stone', n=32, bevel=.02); b.cyl(0, 0, .08, .64, .34, 'white', n=32, bevel=.012); b.ball(0, 0, .4, .62, '#8fae63', LEAF, sz=.72, sub=3, rough=.08)
    b.box(0, -.6, .02, .5, .3, .56, 'white', bevel=.02); b.box(0, -.76, .04, .24, .02, .4, 'dark', bevel=.006); b.gable(0, -.6, .58, .56, .34, .14, 'white', over=.03, thick=.03, axis='y'); b.box(0, -.765, .1, .16, .015, .3, '#ffcf7a', LIGHT, bevel=.004, cut=0)
    for i in range(9): a = -math.pi / 2 + (i - 4) * .5 + (0 if i != 4 else 9); x, y = .67 * math.cos(a), .67 * math.sin(a); b.box(x, y, .12, .1, .04, .2, 'cream', bevel=.01, rz=a + math.pi / 2, cut=0)
    for x, y in ((-.3, .3), (.32, .26), (0, .46)): b.cyl(x, y, .6, .035, .34, '#5f7f4a', LEAF, r2=.005, n=8, bevel=0)
    for s in (-1, 1): b.cyl(s * .34, -.72, .04, .035, .16, 'stone2', n=10); flame(b, s * .34, -.72, .25, .04)
    b.ball(0, 0, .9, .07, 'white', GOD, sub=2)
def part_star(b):
    """An open tower for watching the sky, with a great ring on its roof."""
    b.box(0, 0, -.1, 1.15, 1.15, .22, 'stone', bevel=.03); b.cyl(0, 0, .12, .46, 1.5, '#3d5f8f', r2=.38, n=24, bevel=.015); b.cyl(0, 0, .12, .5, .1, 'white', n=24)
    for i in range(12): a = i * 2.4; z = .4 + (i * .09); b.ball(.43 * math.cos(a), .43 * math.sin(a), z, .018, '#ffe9a0', LIGHT, sub=1)
    for i in range(22): a = i / 22 * T * 1.2 - 2; b.box(.52 * math.cos(a), .52 * math.sin(a), .1 + i * .068, .2, .1, .05, 'cream', bevel=.006, rz=a, cut=0)
    b.cyl(0, 0, 1.6, .56, .08, 'white', n=28, bevel=.012); b.ring(0, 0, 1.78, .52, .018, 'gold', m=6, n=32); [b.cyl(.52 * math.cos(i / 8 * T), .52 * math.sin(i / 8 * T), 1.67, .016, .12, 'gold', n=6, bevel=0) for i in range(8)]
    b.cyl(0, 0, 1.68, .1, .22, 'white', GOD, n=14); b.ring(0, 0, 2.25, .36, .024, 'gold', LIGHT, rx=math.pi / 2, n=36, m=6); b.ring(0, 0, 2.25, .3, .018, 'gold', rx=1.0, n=32, m=6); b.ring(0, 0, 2.25, .24, .016, 'gold', rx=.35, n=28, m=6); b.ball(0, 0, 2.25, .1, 'white', GOD, sub=3); b.box(0, -.485, .22, .24, .03, .4, 'dark', bevel=.006)

def idol(b):
    """A tall figure with a lamp for a face. It looks at you wherever you stand."""
    b.box(0, 0, 0, 1.05, 1.05, .12, 'stone', bevel=.03); b.box(0, 0, .12, .78, .78, .3, 'stone2', taper=.94, bevel=.025); b.box(0, 0, .4, .8, .8, .05, 'gold', bevel=.01)
    b.box(0, .02, .45, .46, .34, 1.15, '#6d6a72', taper=1.1, bevel=.05); [b.box(s * .3, 0, .95, .13, .22, .62, '#6d6a72', bevel=.045) for s in (-1, 1)]; b.box(0, -.02, 1.52, .72, .34, .13, 'white', GOD, bevel=.04)
    for s in (-1, 1): beam(b, (s * .3, -.08, 1.0), (s * .06, -.26, 1.12), .05, '#6d6a72')
    b.cyl(0, -.27, .5, .022, 1.75, 'gold', n=8, bevel=0); b.ball(0, -.27, 2.3, .07, 'white', GOD, sub=2)
    b.ball(0, 0, 1.86, .22, '#6d6a72', sz=1.2, sub=3); b.ball(0, -.17, 1.88, .085, '#ffb347', LIGHT, sz=.55, sub=2); b.cyl(0, 0, 2.02, .24, .07, 'gold', n=20)
    for i in range(7): a = -math.pi / 2 + (i - 3) * .42; b.cyl(.2 * math.cos(a + math.pi / 2), .02, 2.08 + .02 * math.cos(i - 3), .028, .3 - abs(i - 3) * .045, 'gold', r2=.004, n=6, bevel=0)
    for s in (-1, 1): b.cyl(s * .42, -.42, .12, .045, .2, 'stone', n=10); flame(b, s * .42, -.42, .4, .055)

def temple_round(b):
    """One great dome on a ring of columns."""
    for i in range(3): b.cyl(0, 0, i * .09, 1.28 - i * .1, .1, 'stone' if i % 2 == 0 else 'white', n=44, bevel=.015)
    z = .27; b.cyl(0, 0, z, .74, 1.05, 'cream', TINT, n=36)
    for i in range(16): a = (i + .5) / 16 * T; column(b, .98 * math.cos(a), .98 * math.sin(a), z, .062, .95)
    b.cyl(0, 0, z + .95, 1.12, .1, 'white', n=44, bevel=.012); b.cyl(0, 0, z + 1.05, 1.06, .05, 'white', GOD, n=44); b.cyl(0, 0, z + 1.1, .84, .24, 'white', n=36)
    for i in range(14): a = (i + .5) / 14 * T; b.box(.84 * math.cos(a), .84 * math.sin(a), z + 1.14, .03, .1, .15, 'glass', WINDOW, bevel=.004, rz=a, cut=0)
    b.ball(0, 0, z + 1.33, .82, 'white', GOD, sz=.8, sub=4); b.ring(0, 0, z + 1.34, .84, .035, 'gold', m=8, n=40); b.cyl(0, 0, z + 1.96, .12, .1, 'gold', n=16); b.ball(0, 0, z + 2.14, .1, '#ffe3a0', LIGHT, sub=2, sz=1.3)
    b.box(0, -.78, z, .34, .08, .66, 'white', bevel=.015); b.box(0, -.825, z, .22, .02, .54, '#ffb84d', LIGHT, bevel=.006); b.box(0, -1.24, 0, .6, .3, .12, 'cream', bevel=.01)
    for s in (-1, 1): b.cyl(s * .95, -1.02, .0, .06, .34, 'stone2', n=12); flame(b, s * .95, -1.02, .44, .06)
def temple_steps(b):
    """A small mountain of terraces with a house for the god on top."""
    w = 2.45
    for i in range(4):
        h = .36 if i < 3 else .3; z = i * .36; b.box(0, 0, z, w - i * .5, w - i * .5, h, 'brick' if i % 2 else 'cream', TINT if i % 2 == 0 else 0, taper=.95, bevel=.025); b.box(0, 0, z + h - .05, w - i * .5 - .04, w - i * .5 - .04, .065, 'white', bevel=.01)
        n = 7 - i
        for s in (-1, 1):
            for k in range(n): t = (k - (n - 1) / 2) * (w - i * .5) / n * .95; b.ball(s * (w / 2 - i * .25 - .1), t, z + h + .02, .05, '#7fa65a', LEAF, sub=1, rough=.4, seed=k + i); (b.ball(t, w / 2 - i * .25 - .1, z + h + .02, .05, '#8fb765', LEAF, sub=1, rough=.4, seed=k) if s > 0 else None)
    for i in range(16): b.box(0, -1.4 + i * .072, 0, .46, .09, .09 + i * .085, 'white' if i % 2 else 'cream', bevel=.006, cut=0)
    for s in (-1, 1): beam(b, (s * .27, -1.42, .1), (s * .27, -.32, 1.42), .045, 'white', GOD)
    z = 1.38; b.box(0, .1, z, .62, .56, .52, 'white', bevel=.02); b.box(0, .1, z + .5, .76, .7, .07, 'white', GOD, bevel=.012); b.box(0, -.185, z, .22, .02, .36, '#ffb84d', LIGHT, bevel=.005)
    for x in (-.28, .28): column(b, x, -.26, z, .035, .5)
    for s in (-1, 1): b.cyl(s * .28, .1, z + .56, .03, .26, 'gold', r2=.004, n=6, bevel=0)
    b.ring(0, .1, z + .82, .15, .02, 'gold', LIGHT, rx=math.pi / 2, n=24, m=6); b.ball(0, .1, z + .82, .06, 'white', GOD, sub=2)
    for s in (-1, 1): b.cyl(s * .5, -1.3, 0, .07, .3, 'stone2', n=12); flame(b, s * .5, -1.3, .42, .08)
def grand_round(b):
    """The round temple grown up: two rings of columns, four half domes and one that fills the sky."""
    for i in range(4): b.cyl(0, 0, i * .1, 1.62 - i * .1, .11, 'stone' if i % 2 == 0 else 'white', n=52, bevel=.015)
    z = .4; b.cyl(0, 0, z, 1.02, 1.3, 'cream', TINT, n=44)
    for i in range(22): a = (i + .5) / 22 * T; column(b, 1.25 * math.cos(a), 1.25 * math.sin(a), z, .068, 1.12)
    b.cyl(0, 0, z + 1.12, 1.4, .11, 'white', n=52, bevel=.012); b.cyl(0, 0, z + 1.23, 1.34, .06, 'white', GOD, n=52); b.cyl(0, 0, z + 1.29, 1.36, .04, 'gold', n=52)
    for i in range(4): a = (i + .5) / 4 * T; x, y = .92 * math.cos(a), .92 * math.sin(a); b.cyl(x, y, z + 1.3, .33, .2, 'white', n=20); b.ball(x, y, z + 1.5, .32, 'white', GOD, sz=.85, sub=3); b.ball(x, y, z + 1.82, .045, 'gold', LIGHT, sub=1)
    b.cyl(0, 0, z + 1.3, .92, .5, 'white', n=40)
    for i in range(16): a = (i + .5) / 16 * T; b.box(.92 * math.cos(a), .92 * math.sin(a), z + 1.4, .03, .12, .28, 'glass', WINDOW, bevel=.004, rz=a, cut=0); column(b, .97 * math.cos(a + .2), .97 * math.sin(a + .2), z + 1.32, .03, .46)
    b.cyl(0, 0, z + 1.78, .99, .06, 'gold', n=44, bevel=.01); b.ball(0, 0, z + 1.83, .92, 'white', GOD, sz=.86, sub=4)
    b.cyl(0, 0, z + 2.58, .2, .34, 'white', n=18); b.ball(0, 0, z + 2.92, .19, 'gold', sz=.9, sub=3); b.ball(0, 0, z + 3.2, .1, '#ffe3a0', LIGHT, sub=2, sz=1.8)
    b.box(0, -1.08, z, .56, .14, 1.0, 'white', bevel=.02); b.box(0, -1.16, z, .34, .02, .82, '#ffb84d', LIGHT, bevel=.008); b.box(0, -1.56, 0, .8, .4, .14, 'cream', bevel=.012)
    for s in (-1, 1): b.cyl(s * 1.2, -1.3, 0, .09, .5, 'white', n=14); b.cyl(s * 1.2, -1.3, .48, .08, .08, 'gold', r2=.14, n=16); flame(b, s * 1.2, -1.3, .66, .1)
def grand_steps(b):
    """A mountain made by hand: six terraces with gardens, three stairs and a golden house at the top."""
    w = 3.1; H = .38
    for i in range(6):
        z = i * H; q = w - i * .46; b.box(0, 0, z, q, q, H, 'cream' if i % 2 == 0 else 'brick', TINT if i % 2 == 0 else 0, taper=.955, bevel=.025); b.box(0, 0, z + H - .05, q - .05, q - .05, .055, 'white' if i != 5 else 'gold', GOD if i in (1, 3) else 0, bevel=.01); n = 9 - i
        for k in range(n):
            t = (k - (n - 1) / 2) * q / n * .95; g = '#7fa65a' if k % 2 else '#98b867'
            for s in (-1, 1): b.ball(s * (q / 2 - .11), t, z + H + .03, .06, g, LEAF, sub=1, rough=.4, seed=k + i)
            b.ball(t, q / 2 - .11, z + H + .03, .06, g, LEAF, sub=1, rough=.4, seed=k)
            if abs(t) > .4: b.box(t, -q / 2 + .02, z + .08, .07, .03, .17, 'white', bevel=.004, cut=0)
    for i in range(26): b.box(0, -1.85 + i * .064, 0, .6, .08, .09 + i * .083, 'white' if i % 2 else 'cream', bevel=.005, cut=0)
    for s in (-1, 1):
        beam(b, (s * .35, -1.88, .1), (s * .35, -.26, 2.2), .05, 'white', GOD)
        for i in range(8): b.box(s * (1.42 - i * .12), -1.56, 0, .13, .26, .06 + i * .05, 'white' if i % 2 else 'cream', bevel=.005, cut=0)
    z = 6 * H; b.box(0, .06, z, .72, .66, .7, 'white', bevel=.02); b.box(0, .06, z + .68, .9, .84, .08, 'white', GOD, bevel=.012); b.box(0, .06, z + .76, .66, .6, .16, 'gold', taper=.8, bevel=.015); b.box(0, -.275, z, .26, .02, .48, '#ffb84d', LIGHT, bevel=.005)
    for x in (-.37, .37):
        for y in (-.3, .42): column(b, x, y, z, .042, .68); b.cyl(x, y, z + .76, .035, .3, 'gold', r2=.004, n=6, bevel=0)
    b.ring(0, .06, z + 1.3, .3, .032, 'gold', LIGHT, rx=math.pi / 2, n=36, m=8); b.ball(0, .06, z + 1.3, .11, 'white', GOD, sub=3)
    for s in (-1, 1): b.cyl(s * .75, -1.72, 0, .1, .42, 'white', n=14); b.cyl(s * .75, -1.72, .4, .09, .08, 'gold', r2=.16, n=16); flame(b, s * .75, -1.72, .6, .11)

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
HOLY = {n: f for n, f in list(globals().items()) if n.startswith(('part_', 'relic_', 'temple_', 'grand_')) or n == 'idol'}
