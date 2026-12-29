"""Every static model in the game. Units are game units; a person is 0.34 tall; the front of a building faces -y."""
import math
from kit import *

def lot(b, w, d, c='#c9cdb8'): b.box(0, 0, -.12, w, d, .15, c, bevel=.03)

def tiled(b, x, y, z, w, d, h, color='roof', axis='x', over=.07):
    """Pitched roof with rows of rounded tiles running down it."""
    b.gable(x, y, z, w, d, h, color, over=over, thick=.04, axis=axis); L = math.hypot(h, d / 2) + over; a = math.atan2(h, d / 2); n = max(4, round((w + over * 2) / .115))
    for s in (-1, 1):
        for i in range(n):
            t = -(w / 2 + over) + (i + .5) * (w + over * 2) / n; hi, lo = (0, h + .045), (s * L * math.cos(a), h + .045 - L * math.sin(a))
            P, Q = ((x + t, y + hi[0], z + hi[1]), (x + t, y + lo[0], z + lo[1])) if axis == 'x' else ((x - hi[0], y + t, z + hi[1]), (x - lo[0], y + t, z + lo[1]))
            beam(b, P, Q, .017, color)
    e = w / 2 + over; beam(b, *(((x - e, y, z + h + .055), (x + e, y, z + h + .055)) if axis == 'x' else ((x, y - e, z + h + .055), (x, y + e, z + h + .055))), .032, color)
def pane(b, x, y, z, w, h, side='s'):
    """A small deep window with a timber lintel. It glows at night."""
    t = .02; q = -1 if side in 'sw' else 1
    if side in 'ns': b.box(x, y + q * .004, z, w, t, h, '#5b4a3f', WINDOW, bevel=0, cut=0); b.box(x, y + q * .012, z + h, w + .06, .035, .03, 'wood', bevel=.004, cut=0); b.box(x, y + q * .012, z - .025, w + .04, .035, .025, 'stone', bevel=.004, cut=0)
    else: b.box(x + q * .004, y, z, t, w, h, '#5b4a3f', WINDOW, bevel=0, cut=0); b.box(x + q * .012, y, z + h, .035, w + .06, .03, 'wood', bevel=.004, cut=0); b.box(x + q * .012, y, z - .025, .035, w + .04, .025, 'stone', bevel=.004, cut=0)
def door(b, x, y, z, w=.18, h=.34, c='teal'): b.box(x, y, z, w + .07, .035, h + .045, 'stone', bevel=.008, cut=0); b.box(x, y - .012, z, w, .035, h, c, bevel=.006, cut=0); b.box(x, y - .03, z, .008, .01, h, 'dark', bevel=0, cut=0)
def jar(b, x, y, r=.06, c='brick', z=0): b.ball(x, y, z + r * 1.15, r, c, sz=1.25, sub=2); b.cyl(x, y, z + r * 2.2, r * .42, r * .7, c, r2=r * .6, n=10, bevel=0)
def olive(b, x, y, s=1): b.cyl(x, y, 0, .035 * s, .3 * s, 'bark', n=8, bevel=0); b.ball(x, y, .4 * s, .19 * s, '#8fa868', LEAF, rough=.4, seed=x); b.ball(x + .1 * s, y + .05, .33 * s, .13 * s, '#7b9759', LEAF, rough=.4, seed=y)
EARTH = '#d9c79c'
def house_a(b):
    lot(b, 1.45, 1.45, EARTH); b.box(0, .1, 0, 1.0, .78, .5, 'wall', TINT); b.prism(0, .1, .5, 1.0, .78, .25, 'wall', TINT); tiled(b, 0, .1, .5, 1.0, .78, .25); b.box(0, .1, 0, 1.03, .81, .07, 'stone2', bevel=.01)
    door(b, -.16, -.3, .02); pane(b, .24, -.29, .2, .13, .15); pane(b, .5, .1, .2, .14, .15, 'e'); pane(b, -.5, .1, .2, .14, .15, 'w'); pane(b, 0, .49, .2, .14, .15, 'n')
    for x in (.05, .5): b.box(x, -.58, 0, .03, .03, .42, 'wood', bevel=.004, cut=0)
    b.box(.27, -.58, .41, .56, .03, .03, 'wood', bevel=.004, cut=0); [b.box(.08 + i * .13, -.44, .43, .02, .36, .02, 'wood', bevel=0, cut=0) for i in range(4)]; b.ball(.3, -.46, .47, .16, 'leaf', LEAF, sz=.35, sx=1.5, rough=.4)
    jar(b, -.42, -.42); jar(b, -.54, -.38, .045, 'gold'); b.bush(.58, .55, .1)
def house_b(b):
    lot(b, 1.45, 1.45, EARTH); b.box(-.28, .1, 0, .62, 1.05, .52, 'wall', TINT); b.prism(-.28, .1, .52, 1.05, .62, .22, 'wall', TINT, axis='y'); tiled(b, -.28, .1, .52, 1.05, .62, .22, axis='y'); b.box(.3, .33, 0, .58, .58, .42, 'white'); b.prism(.3, .33, .42, .58, .58, .19, 'white'); tiled(b, .3, .33, .42, .56, .58, .19)
    b.box(-.28, .1, 0, .65, 1.08, .07, 'stone2', bevel=.01); door(b, -.28, -.44, .02, c='red'); door(b, .3, .035, .02, .15, .28, 'wood'); pane(b, -.59, .1, .22, .16, .15, 'w'); pane(b, -.28, .625, .22, .16, .15, 'n'); pane(b, .59, .33, .2, .13, .13, 'e')
    for y in (-.42, -.12): column(b, .56, y, .0, .03, .36)
    b.box(.3, -.27, .36, .62, .5, .03, 'wood', bevel=.008); b.box(.3, -.27, .39, .5, .4, .015, 'red', bevel=.006); olive(b, .3, -.58, .75); jar(b, .0, -.2, .05)
def house_c(b):
    lot(b, 1.45, 1.45, EARTH); b.box(0, .06, 0, 1.0, .88, .46, 'wall', TINT, bevel=.045); b.box(0, .06, .46, 1.02, .9, .07, 'wall', TINT, bevel=.02); b.box(0, .06, .5, .9, .78, .035, EARTH, bevel=0); b.box(-.22, .2, .5, .5, .5, .38, 'white', bevel=.04); b.box(-.22, .2, .88, .53, .53, .05, 'white', bevel=.015)
    door(b, .1, -.375, .02, c='wood'); pane(b, -.27, -.38, .2, .13, .14); pane(b, .38, -.38, .2, .11, .14); pane(b, -.22, -.05, .6, .13, .14); pane(b, .5, .1, .2, .14, .14, 'e'); pane(b, -.5, .1, .2, .14, .14, 'w'); pane(b, .1, .5, .2, .14, .14, 'n')
    for x in (.12, .44): [b.box(x, y, .53, .022, .022, .34, 'wood', bevel=0, cut=0) for y in (-.22, .32)]
    b.box(.28, .05, .86, .42, .64, .018, 'yellow', bevel=.006, rx=.06); [b.box(.28, -.2 + i * .17, .872, .425, .06, .012, 'white', bevel=0, rx=.06, cut=0) for i in range(4)]
    for s in (-.055, .055): beam(b, (.62 + 0, -.3 + s, 0), (.5, -.3 + s, .62), .012, 'wood')
    for i in range(5): t = (i + 1) / 6; beam(b, (.62 - .12 * t, -.36, .62 * t), (.62 - .12 * t, -.24, .62 * t), .009, 'wood')
    jar(b, -.5, -.5); jar(b, -.38, -.55, .05); [b.box(-.35 + i * .14, -.4, .54, .1, .02, .012, 'red', bevel=0, cut=0) for i in range(0)]
def insula_a(b):
    lot(b, 1.5, 1.5, 'stone'); b.box(0, .06, 0, 1.12, 1.0, .5, 'stone'); b.box(0, .06, .5, 1.08, .96, 1.0, 'wall', TINT); b.box(0, .06, .5, 1.16, 1.04, .05, 'wood', bevel=.01); b.box(0, .06, 1.0, 1.14, 1.02, .04, 'wood', bevel=.01)
    b.prism(0, .06, 1.5, 1.08, .96, .28, 'wall', TINT); tiled(b, 0, .06, 1.5, 1.08, .96, .28); 
    for x in (-.35, 0, .35): b.cyl(x, -.443, .0, .13, .02, 'dark', rx=math.pi / 2, n=16, bevel=0); b.parts[-1].location.z += .27; apply(b.parts[-1]); b.box(x, -.443, .02, .26, .02, .27, 'dark', bevel=0, cut=0)
    for f in (0, 1):
        z = .66 + f * .5
        for x in (-.36, 0, .36): pane(b, x, -.42, z, .14, .19); pane(b, x, .54, z, .14, .19, 'n')
        for y in (-.18, .3): pane(b, .54, y, z, .14, .19, 'e'); pane(b, -.54, y, z, .14, .19, 'w')
    b.box(.18, -.55, 1.03, .66, .24, .03, 'wood', bevel=.006); b.box(.18, -.66, 1.12, .66, .018, .018, 'wood', bevel=0, cut=0); [b.box(-.14 + i * .107, -.66, 1.05, .014, .014, .08, 'wood', bevel=0, cut=0) for i in range(7)]; beam(b, (-.05, -.42, .82), (-.05, -.63, 1.03), .014, 'wood'); beam(b, (.4, -.42, .82), (.4, -.63, 1.03), .014, 'wood')
    b.box(-.2, -.57, 1.13, .16, .012, .001, 'red', cut=0); b.box(.05, -.675, .93, .16, .01, .18, 'red', bevel=.003, cut=0); jar(b, -.6, -.58); jar(b, .6, -.56, .05)
def insula_b(b):
    lot(b, 1.5, 1.5, 'stone'); W = dict(bevel=.04); b.box(0, .02, 0, 1.2, 1.1, .5, 'white', **W); b.box(.14, .14, .5, .86, .8, .48, 'wall', TINT, **W); b.box(-.1, .2, .98, .62, .62, .46, 'white', **W); b.ball(-.1, .2, 1.44, .27, 'teal', sub=3, sz=.8); b.cyl(-.1, .2, 1.63, .02, .1, 'gold', n=8, bevel=0)
    for z, x, y, w, d in ((.5, 0, .02, 1.22, 1.12), (.98, .14, .14, .88, .82), (1.44, -.1, .2, .64, .64)): b.box(x, y, z - .02, w, d, .035, EARTH, bevel=.008)
    for x in (-.38, .38): pane(b, x, -.53, .18, .14, .17)
    door(b, 0, -.53, .02, .2, .36, 'teal'); [pane(b, x, -.26, .64, .13, .17) for x in (-.1, .18, .42)]; [pane(b, x, -.11, 1.1, .13, .17) for x in (-.24, .06)]
    for y in (-.2, .25): pane(b, .6, y, .18, .14, .17, 'e'); pane(b, -.6, y, .18, .14, .17, 'w'); pane(b, .57, y + .05, .64, .13, .17, 'e'); pane(b, -.41, y + .1, 1.1, .13, .17, 'w')
    for x in (-.3, .1, .4): pane(b, x, .57, .18, .14, .17, 'n'); pane(b, x, .54, .64, .13, .17, 'n')
    for i in range(6): b.box(-.5, -.42 + i * .1, .5, .16, .1, .08 * (i + 1), 'stone', bevel=.006, cut=0)
    b.bush(.5, -.42, .09, z=.5); jar(b, .32, -.42, .05, z=.5); b.box(.42, .1, 1.3, .3, .5, .015, 'red', bevel=.004); [b.box(x, y, .98, .02, .02, .33, 'wood', bevel=0, cut=0) for x in (.3, .54) for y in (-.12, .32)]
def granary(b):
    lot(b, 1.5, 1.45, EARTH)
    for x in (-.45, -.15, .15, .45):
        for y in (-.3, .1, .5): b.cyl(x, y, 0, .06, .16, 'stone2', n=10, bevel=.01)
    b.box(0, .1, .16, 1.16, .98, .06, 'wood', bevel=.012); b.box(0, .1, .22, 1.06, .88, .52, 'wall', TINT); b.prism(0, .1, .74, .88, 1.06, .34, 'wall', TINT, axis='y'); tiled(b, 0, .1, .74, .88, 1.06, .34, axis='y')
    for s in (-1, 1): [b.box(.55 * s, y, .22, .07, .1, .46, 'stone', bevel=.012) for y in (-.25, .1, .45)]; [b.box(.532 * s, y, .52, .015, .16, .03, 'dark', bevel=0, cut=0) for y in (-.08, .28)]
    door(b, 0, -.345, .22, .26, .36, 'plank'); [b.box(0, -.42 - i * .09, 0, .34, .1, .2 - i * .055, 'stone', bevel=.01) for i in range(3)]; b.box(0, -.4, .84, .04, .22, .04, 'wood', bevel=.006); b.box(0, -.49, .6, .008, .008, .24, 'plank', bevel=0, cut=0); b.ball(0, -.49, .57, .055, 'cream', sub=2)
    for x, y, z in ((.38, -.55, 0), (.52, -.55, 0), (.45, -.55, .1), (.56, -.42, 0)): b.ball(x, y, z + .06, .075, 'cream', sz=.8, sub=2)
def forum(b):
    lot(b, 1.55, 1.5, 'stone'); b.box(0, .05, .02, 1.42, 1.2, .07, 'white', bevel=.012); b.box(0, .05, .09, 1.32, 1.08, .06, 'white', bevel=.012); b.box(0, .4, .15, 1.22, .3, .62, 'wall', TINT); b.box(0, .23, .15, 1.2, .02, .2, 'red', bevel=0)
    for i in range(6): column(b, -.55 + i * .22, -.4, .15, .042, .62)
    for x in (-.3, .3): b.box(x, .24, .4, .22, .02, .22, 'teal', bevel=.004); b.box(x, .235, .42, .16, .02, .16, 'cream', bevel=0, cut=0)
    b.box(0, .06, .77, 1.32, 1.1, .07, 'white'); b.prism(0, .06, .84, 1.3, 1.08, .3, 'white'); tiled(b, 0, .06, .84, 1.28, 1.08, .3, 'roof', over=.05); b.cyl(-.62, -.62, .02, .06, .12, 'stone2', n=12); b.ball(-.62, -.62, .22, .08, 'white', sub=2); jar(b, .62, -.62, .06)
def healer(b):
    lot(b, 1.5, 1.5, '#a9bf7c'); [b.cyl(0, .1, i * .06, .66 - i * .06, .06, 'white', n=36, bevel=.012) for i in range(2)]; b.cyl(0, .1, .12, .36, .58, 'wall', TINT, n=28)
    for i in range(10): a = i / 10 * math.tau - math.pi / 2 + math.pi / 10; column(b, .5 * math.cos(a), .1 + .5 * math.sin(a), .12, .036, .58)
    b.cyl(0, .1, .7, .6, .07, 'white', n=36); b.cyl(0, .1, .77, .6, .3, 'teal', r2=.03, n=36, bevel=0); b.ball(0, .1, 1.1, .055, 'gold', sub=2); b.box(0, -.265, .12, .18, .04, .38, 'wood', bevel=.006)
    beam(b, (.5, -.55, 0), (.5, -.55, .55), .014, 'wood'); [b.ball(.5 + .035 * math.cos(i * .9), -.55 + .035 * math.sin(i * .9), .08 + i * .035, .02, 'leaf2', sub=1) for i in range(13)]
    for i in range(3): b.box(-.56 + i * .02, -.62 + i * .17, 0, .26, .1, .05, 'soil', bevel=.012); [b.ball(-.65 + j * .07, -.62 + i * .17, .07, .035, ('#b58bd0', 'leaf', '#f0a29b')[i], LEAF, sub=1) for j in range(4)]
def academy(b):
    lot(b, 1.55, 1.5, 'stone'); b.box(0, .42, 0, 1.36, .56, .1, 'white'); b.box(0, .48, .1, 1.2, .4, .58, 'wall', TINT); [column(b, x, .2, .1, .042, .58) for x in (-.52, -.26, .26, .52)]; door(b, 0, .275, .1, .2, .38, 'teal')
    b.box(0, .42, .68, 1.3, .54, .06, 'white'); b.prism(0, .42, .74, 1.28, .54, .24, '#4a7fb0'); tiled(b, 0, .42, .74, 1.26, .54, .24, '#5a7f9c', over=.04)
    for i in range(4):
        r0 = .28 + i * .11; bm = bmesh.new(); N = 20; rows = []
        for j in range(N + 1): a = math.pi + j / N * math.pi; rows.append([bm.verts.new((r * math.cos(a), -.05 + r * math.sin(a), z)) for r, z in ((r0, 0), (r0, .05 * (i + 1)), (r0 + .11, .05 * (i + 1)), (r0 + .11, 0))])
        for j in range(N): [bm.faces.new((rows[j][k], rows[j][(k + 1) % 4], rows[j + 1][(k + 1) % 4], rows[j + 1][k])) for k in range(4)]
        bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); b.add(bm, 'white' if i % 2 else 'stone', PLAIN, .008)
    b.cyl(0, -.07, .0, .25, .035, EARTH, n=28)
def beacon(b):
    lot(b, 1.3, 1.3, EARTH); b.box(0, 0, 0, .74, .74, .22, 'stone2', bevel=.04); b.box(0, 0, .22, .58, .58, 1.5, 'wall', TINT, taper=.72, bevel=.03); 
    for z in (.7, 1.2): b.box(0, 0, z, .57 - z * .09, .57 - z * .09, .05, 'stone', bevel=.01)
    door(b, 0, -.29, .22, .17, .32, 'wood'); [pane(b, 0, -.265 + z * .04, z, .08, .15) for z in (.85, 1.35)]; b.box(0, 0, 1.72, .66, .66, .06, 'wood', bevel=.01)
    for x in (-.28, .28): [b.box(x, y, 1.78, .035, .035, .12, 'wood', bevel=0, cut=0) for y in (-.28, 0, .28)]
    for s in (-1, 1): b.box(.28 * s, 0, 1.88, .03, .62, .025, 'wood', bevel=0, cut=0); b.box(0, .28 * s, 1.88, .62, .03, .025, 'wood', bevel=0, cut=0)
    b.cyl(0, 0, 1.78, .06, .2, 'dark', n=12); b.cyl(0, 0, 1.96, .1, .12, 'gold', r2=.21, n=18); [b.ball(x, y, z, r, c, LIGHT, sz=1.7, sub=2, rough=.3, seed=r) for x, y, z, r, c in ((0, 0, 2.2, .12, '#ff9b3d'), (.07, .03, 2.14, .08, '#ffc14d'), (-.06, -.03, 2.13, .075, '#ff7a35'))]
def spring(b):
    lot(b, 2.5, 2.4, '#a9bf7c')
    for x, y, r, s in ((-.55, .6, .6, 1), (.1, .75, .5, 2), (-1.0, .4, .36, 3), (-.35, .85, .5, 4), (.55, .8, .3, 5)): b.ball(x, y, r * .5, r, 'stone2' if s % 2 else 'stone', rough=.5, seed=s, sub=2, flat=True)
    b.cyl(-.3, -.1, 0, .62, .16, 'white', n=36); b.cyl(-.3, -.1, .1, .52, .075, 'white', TINT, n=36, bevel=0); b.box(-.3, .3, .1, .26, .5, .3, 'white', bevel=.02); b.box(-.3, .04, .15, .15, .04, .22, 'white', TINT, bevel=.01); b.box(-.3, .3, .4, .15, .5, .012, 'white', TINT, bevel=0)
    # An aqueduct walks off toward the town.
    for i in range(4): x = .48 + 0; y = .55 - i * .48; b.box(.75, y, 0, .2, .13, .62, 'stone', bevel=.012)
    for i in range(3):
        y0 = .55 - i * .48 - .24; bm = bmesh.new(); K = 10; pr = []
        for j in range(K + 1): a = j / K * math.pi; pr.append((y0 + .175 * math.cos(a), .62 - .14 + .14 * math.sin(a)))
        for xs in (.66, .84): [bm.verts.new((xs, p[0], p[1])) for p in pr] + [bm.verts.new((xs, y0 - .175, .68)), bm.verts.new((xs, y0 + .175, .68))]
        bm.verts.ensure_lookup_table(); m = K + 3; bm.faces.new(bm.verts[:m]); bm.faces.new(bm.verts[m:][::-1]); [bm.faces.new((bm.verts[j], bm.verts[j + m], bm.verts[(j + 1) % m + m], bm.verts[(j + 1) % m])) for j in range(m)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.triangulate(bm, faces=bm.faces); b.add(bm, 'stone', PLAIN, 0, cut=0, smooth=False)
    b.box(.75, -.17, .68, .24, 1.6, .06, 'white', bevel=.01); b.box(.75, -.17, .72, .12, 1.58, .035, 'white', TINT, bevel=0); [b.box(.75 + s * .1, -.17, .74, .04, 1.6, .05, 'white', bevel=.008) for s in (-1, 1)]
    jar(b, .3, -.6, .08); jar(b, .16, -.68, .06, 'gold'); jar(b, -.95, -.6, .07); b.bush(-1.0, -.95, .14); b.bush(-.7, -1.0, .1, 'leaf2'); b.bush(.2, .35, .12)
def forge(b):
    lot(b, 2.6, 2.4, EARTH); b.box(-.35, .3, 0, 1.35, .95, .58, 'stone'); b.prism(-.35, .3, .58, 1.35, .95, .3, 'stone'); tiled(b, -.35, .3, .58, 1.35, .95, .3); door(b, -.7, -.185, .02, .24, .38, 'wood'); pane(b, -.15, -.175, .26, .2, .17); pane(b, -1.025, .3, .26, .2, .17, 'w')
    for x in (-.95, -.32, .25): b.box(x, -.72, 0, .05, .05, .46, 'wood', bevel=.006)
    b.box(-.35, -.47, .47, 1.42, .66, .035, 'plank', bevel=.008, rx=.16)
    b.ball(.78, .3, .1, .46, 'brick', sub=3, sz=1.15); b.cyl(.78, .3, .5, .2, .62, 'brick', r2=.13, n=16); b.cyl(.78, .3, 1.1, .16, .05, 'stone2', n=16); b.ball(.7, -.1, .2, .15, '#ff8a3d', LIGHT, sub=2, sz=1.1); b.box(.7, -.15, 0, .42, .1, .1, 'stone2')
    b.cyl(-.1, -.6, 0, .07, .16, 'bark', n=10); b.box(-.1, -.6, .16, .2, .1, .07, 'dark', bevel=.015); b.box(-.6, -.55, 0, .28, .16, .15, 'wood'); [b.box(-.68 + i * .06, -.55, .15, .02, .2, .02, 'metal', bevel=0, cut=0) for i in range(4)]
    for x, y, z in ((.75, -.75, 0), (1.03, -.75, 0), (.89, -.75, .18), (.8, -1.0, 0)): b.box(x, y, z, .25, .2, .17, 'white', bevel=.02, rz=x)
    for i in range(6): b.cyl(1.05, .75 + (i % 3) * .11 - (i > 2) * -.055, .05 + (i > 2) * .09, .05, .5, 'bark', n=8, ry=math.pi / 2, bevel=0); b.parts[-1].location.z -= .24; apply(b.parts[-1])
def beam(b, p, q, t, color, code=PLAIN, part=0):
    p, q = Vector(p), Vector(q); d = q - p; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * t * 2, v.co.y * t * 2, v.co.z * d.length))
    bm.transform(Matrix.Translation((p + q) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()); b.add(bm, color, code, 0, part=part, smooth=False, cut=0)
def field(b):
    b.box(0, 0, -.1, 3.1, 2.7, .16, 'soil', bevel=.05); import random; r = random.Random(4)
    for i in range(9):
        y = -1.14 + i * .285; b.box(0, y, .04, 2.85, .15, .05, '#8d6748', bevel=.02, cut=.8)
        for j in range(17):
            x = -1.33 + j * .166 + r.uniform(-.03, .03); s = r.uniform(.8, 1.2); b.ball(x, y, .15 * s, .075 * s, 'white', TINT, sz=1.7, sub=1, rough=.5, seed=j + i * 9, part=6)
def cairn(b):
    for x, y, z, r, s in ((0, 0, .09, .2, 1), (.01, .01, .23, .15, 2), (-.01, 0, .345, .11, 3), (0, 0, .43, .07, 4)): b.ball(x, y, z, r, 'stone' if s % 2 else 'stone2', sz=.5, rough=.3, seed=s)
    for i in range(7): a = i / 7 * math.tau; b.ball(.42 * math.cos(a), .42 * math.sin(a), .03, .075, 'stone2', sz=.6, rough=.4, seed=i); b.cyl(.31 * math.cos(a + .4), .31 * math.sin(a + .4), 0, .022, .07, 'cream', n=8, bevel=.004); b.ball(.31 * math.cos(a + .4), .31 * math.sin(a + .4), .095, .018, 'yellow', LIGHT, sz=1.6, sub=1)
    b.ball(0, 0, .56, .055, 'white', GOD, sub=2)
def steps(b, w, d, n, h, color='stone', z=0):
    for i in range(n): b.box(0, 0, z + i * h, w - i * .16, d - i * .16, h, color if i % 2 == 0 else 'white', bevel=.015)
def column(b, x, y, z, r, h, color='white'): b.cyl(x, y, z, r * 1.35, .05, color, n=14, bevel=.01); b.cyl(x, y, z + .04, r, h - .08, color, r2=r * .86, n=14, bevel=0); b.box(x, y, z + h - .05, r * 2.8, r * 2.8, .05, color, bevel=.008, cut=0)
def shrine(b):
    steps(b, 1.6, 1.6, 2, .08); 
    for x in (-.4, .4):
        for y in (-.4, .4): column(b, x, y, .16, .06, .72)
    b.box(0, 0, .88, 1.08, 1.08, .08, 'white'); b.cyl(0, 0, .96, .72, .42, 'white', GOD, r2=.03, n=4, bevel=.0); b.parts[-1].rotation_euler = (0, 0, math.pi / 4); apply(b.parts[-1])
    b.ball(0, 0, 1.44, .07, 'gold', LIGHT); b.cyl(0, 0, .16, .16, .24, 'stone', n=16); b.ball(0, 0, .56, .13, 'white', GOD, sub=3); b.ring(0, 0, .56, .21, .014, 'gold', LIGHT, rx=.5, m=6, n=30)
    for x in (-.62, .62): b.cyl(x, -.62, .08, .04, .1, 'stone2', n=10); b.ball(x, -.62, .22, .035, 'yellow', LIGHT, sz=1.6, sub=2)
def apply(o):
    o.data.transform(o.matrix_basis); o.matrix_basis = Matrix.Identity(4)
def temple(b):
    steps(b, 2.5, 2.4, 3, .09); z = .27
    for x in (-.78, -.39, 0, .39, .78):
        for y in ((-.72, .72) if x in (-.78, .78) else (.72,)): column(b, x, y, z, .075, .95)
    for x in (-.32, .32): column(b, x, -.72, z, .075, .95)
    for s in (-1, 1):
        for y in (-.24, .24): column(b, .78 * s, y, z, .075, .95)
    b.box(0, .12, z, 1.1, .95, .95, 'cream', TINT); b.box(0, -.36, z, .3, .03, .6, 'dark', bevel=.01); b.window(-.36, -.355, z + .3, .13, .4); b.window(.36, -.355, z + .3, .13, .4)
    b.box(0, 0, z + .95, 1.86, 1.72, .1, 'white'); b.box(0, 0, z + 1.05, 1.7, 1.56, .06, 'white', GOD); b.cyl(0, 0, z + 1.1, .62, .22, 'white', n=32)
    for i in range(12): a = i / 12 * math.tau; b.box(.615 * math.cos(a), .615 * math.sin(a), z + 1.13, .03, .09, .14, 'glass', WINDOW, bevel=.004, rz=a, cut=0)
    b.ball(0, 0, z + 1.32, .6, 'white', GOD, sz=.85, sub=4); b.ring(0, 0, z + 1.33, .62, .03, 'gold', m=8); b.cyl(0, 0, z + 1.8, .05, .18, 'gold', n=12); b.ring(0, 0, z + 2.18, .22, .028, 'gold', LIGHT, rx=math.pi / 2, m=8)
    b.ball(0, 0, z + 2.18, .08, 'white', GOD)
    for x in (-1.05, 1.05): b.cyl(x, -1.0, .1, .07, .18, 'stone2', n=12); b.ball(x, -1.0, .34, .06, 'yellow', LIGHT, sz=1.7)
def grand(b):
    steps(b, 3.1, 3.1, 4, .1); z = .4; W, D = 2.05, 2.15
    for i in range(6): x = -W / 2 + i * W / 5; [column(b, x, y, z, .085, 1.35) for y in (-D / 2, D / 2)]
    for i in range(1, 6): y = -D / 2 + i * D / 6; [column(b, x, y, z, .085, 1.35) for x in (-W / 2, W / 2)]
    b.box(0, .1, z, 1.4, 1.55, 1.3, 'cream', TINT); b.box(0, -.69, z, .42, .03, .95, 'dark', bevel=.01); b.box(0, -.7, z, .3, .03, .85, '#ffb84d', LIGHT, bevel=.01)
    b.box(0, 0, z + 1.35, W + .3, D + .3, .14, 'white'); b.box(0, 0, z + 1.49, W + .24, D + .24, .09, 'white', GOD); b.box(0, 0, z + 1.58, W + .36, D + .36, .05, 'gold', bevel=.012)
    b.prism(0, 0, z + 1.62, D + .3, W + .3, .56, 'white', axis='y'); tiled(b, 0, 0, z + 1.62, D + .3, W + .3, .56, 'white', axis='y', over=.05)
    for o in b.parts[-(2 * max(4, round((D + .4) / .115)) + 3):]:
        for l in o.data.uv_layers[0].data: l.uv[0] = (GOD + .5) / 8
    b.ring(0, -D / 2 - .16, z + 1.82, .13, .02, 'gold', LIGHT, rx=math.pi / 2, n=30, m=6); [b.ball(s * x, -D / 2 - .15, z + 1.74, r, 'gold', sub=2, sz=1.3) for s in (-1, 1) for x, r in ((.32, .07), (.55, .05), (.75, .035))]
    b.cyl(0, 0, z + 2.18, .2, .16, 'gold', r2=.12, n=20); b.cyl(0, 0, z + 2.3, .045, .35, 'gold', n=12); b.ring(0, 0, z + 3.05, .46, .045, 'gold', LIGHT, rx=math.pi / 2, m=10, n=48); b.ball(0, 0, z + 3.05, .15, 'white', GOD, sub=3)
    for i in range(12): a = i / 12 * math.tau; L = .72 if i % 2 else .64; beam(b, (.51 * math.cos(a), 0, z + 3.05 + .51 * math.sin(a)), (L * math.cos(a), 0, z + 3.05 + L * math.sin(a)), .013, 'gold', LIGHT)
    for x in (-1.32, 1.32): b.cyl(x, -1.32, .1, .1, .42, 'white', n=14); b.cyl(x, -1.32, .5, .09, .09, 'gold', r2=.16, n=16); b.ball(x, -1.32, .68, .1, '#ffa03d', LIGHT, sz=1.6, sub=2, rough=.3)
def scaffold(b):
    for x in (-.5, .5):
        for y in (-.5, .5): b.box(x, y, 0, .035, .035, 1, 'plank', bevel=.005)
    for z in (.32, .66, .98):
        for s in (-1, 1): b.box(0, .5 * s, z, 1.06, .09, .022, 'wood', bevel=.004); b.box(.5 * s, 0, z, .09, 1.06, .022, 'wood', bevel=.004)
def plaza(b):
    b.cyl(0, 0, -.1, 1.75, .14, 'stone', n=40); b.ring(0, 0, .035, 1.35, .035, 'stone2', n=40, m=6); b.cyl(0, 0, .03, .52, .13, 'white', n=28); b.cyl(0, 0, .1, .44, .075, 'water', n=28); b.cyl(0, 0, .1, .08, .32, 'white', n=14); b.cyl(0, 0, .4, .2, .05, 'white', r2=.24, n=20); b.ball(0, 0, .52, .07, 'water')
    for i in range(6):
        a = i / 6 * math.tau + .3; x, y = 1.15 * math.cos(a), 1.15 * math.sin(a)
        if i % 2: b.box(x, y, .03, .4, .13, .09, 'wood', rz=a + math.pi / 2, bevel=.012)
        else: b.cyl(x, y, .03, .13, .1, 'stone2', n=14); b.cyl(x, y, .1, .025, .22, 'bark', n=8); b.ball(x, y, .42, .19, 'leaf', LEAF, rough=.3, seed=i)
def lamp(b): b.cyl(0, 0, 0, .03, .04, 'stone2', n=8, bevel=0); b.cyl(0, 0, 0, .014, .4, 'wood', n=6, bevel=0); b.cyl(0, 0, .38, .02, .05, 'dark', r2=.045, n=8, bevel=0); b.ball(0, 0, .46, .034, '#ffa63d', LIGHT, sub=1, sz=1.6)
def wheel(b, x, y, r): b.ring(x, y, r, r * .86, r * .13, 'wood', n=18, m=5, rx=0); o = b.parts[-1]; o.data.transform(Matrix.Translation((x, y, r)) @ Matrix.Rotation(math.pi / 2, 4, 'Y') @ Matrix.Translation((-x, -y, -r))); [beam(b, (x, y - r * .8 * math.cos(a), r - r * .8 * math.sin(a)), (x, y + r * .8 * math.cos(a), r + r * .8 * math.sin(a)), .007, 'plank') for a in (0, 1.05, 2.1)]; b.ball(x, y, r, r * .22, 'wood', sub=1)
def beast(b, y, color, s=1, horns=False):
    """Mule or ox, facing -y."""
    b.ball(0, y, .17 * s, .085 * s, color, sy=1.65, sub=2); b.ball(0, y - .17 * s, .24 * s, .045 * s, color, sy=1.5, sub=2); b.ball(0, y - .23 * s, .225 * s, .03 * s, 'cream', sub=1); beam(b, (0, y - .1 * s, .19 * s), (0, y - .16 * s, .24 * s), .03 * s, color)
    for x in (-.045, .045): [b.cyl(x * s, y + dy * s, 0, .017 * s, .13 * s, color, n=7, bevel=0) for dy in (-.09, .09)]; b.ball(x * .8 * s, y - .14 * s, .29 * s, .016 * s, 'cream' if horns else color, sz=1.8, sub=1)
def wolf(b):
    """Lean and grey, head low, facing -y."""
    g, d, l = '#6d7078', '#4c4f57', '#a9a8a4'
    b.ball(0, .03, .165, .062, g, sy=1.9, sub=2, rough=.12, seed=2); b.ball(0, -.07, .172, .07, g, sy=1.15, sub=2, rough=.16, seed=4); b.ball(0, -.02, .128, .045, l, sy=1.9, sub=1)
    beam(b, (0, -.1, .185), (0, -.185, .205), .042, d); b.ball(0, -.2, .205, .043, g, sy=1.15, sub=2); beam(b, (0, -.22, .195), (0, -.285, .183), .021, l); b.ball(0, -.29, .188, .011, 'dark', sub=1)
    for x in (-.024, .024): b.cyl(x, -.185, .232, .015, .045, d, r2=.002, n=6, bevel=0); b.ball(x * .85, -.236, .216, .0075, '#ffcf4a', LIGHT, sub=1)
    for x in (-.036, .036):
        for y, k in ((-.09, .03), (.12, -.03)): beam(b, (x, y, .15), (x, y + k, .075), .02, g); beam(b, (x, y + k, .075), (x, y, .004), .014, d); b.ball(x, y - .012, .01, .017, d, sy=1.4, sz=.6, sub=1)
    beam(b, (0, .13, .17), (0, .225, .11), .024, d); b.ball(0, .235, .1, .026, d, sy=1.5, sub=1)
def mule(b):
    beast(b, -.24, '#8f7b6a'); b.box(0, .12, .13, .22, .34, .03, 'plank', bevel=.006); [b.box(x, .12, .15, .02, .34, .09, 'wood', bevel=.004, cut=0) for x in (-.11, .11)]; b.box(0, .285, .15, .22, .02, .09, 'wood', bevel=.004, cut=0); [wheel(b, x, .12, .095) for x in (-.135, .135)]
    [beam(b, (x, -.02, .14), (x, -.3, .17), .009, 'wood') for x in (-.09, .09)]; b.ball(-.03, .1, .21, .07, 'cream', sub=2, sz=.8); b.ball(.05, .2, .2, .055, 'cream', sub=2, sz=.8); jar(b, .05, .03, .035, z=.16)
def cart(b):
    beast(b, -.36, '#c9b299', 1.25, True); b.box(0, .14, .14, .28, .56, .035, 'plank', bevel=.006); [b.box(x, .14, .17, .022, .56, .11, 'wood', bevel=.004, cut=0) for x in (-.14, .14)]; [b.box(0, y, .17, .28, .022, .11, 'wood', bevel=.004, cut=0) for y in (-.13, .41)]; [wheel(b, x, y, .1) for x in (-.17, .17) for y in (-.02, .3)]
    beam(b, (0, -.12, .16), (0, -.42, .2), .012, 'wood'); [b.ball(x, y, z, .085, 'cream', sub=2, sz=.8) for x, y, z in ((-.06, 0, .24), (.06, .05, .24), (-.05, .16, .24), (.06, .22, .24), (0, .32, .24), (0, .1, .33), (0, .24, .32))]
def caravan(b):
    beast(b, -.4, '#b98f63', 1.2); b.box(0, .12, .14, .3, .6, .035, 'plank', bevel=.006); [wheel(b, x, y, .1) for x in (-.18, .18) for y in (-.05, .3)]; beam(b, (0, -.16, .16), (0, -.46, .2), .012, 'wood')
    bm = bmesh.new(); rows = [[bm.verts.new((.16 * math.cos(j / 10 * math.pi), y, .2 + .24 * math.sin(j / 10 * math.pi))) for j in range(11)] for y in (-.16, -.02, .12, .26, .4)]
    [bm.faces.new((rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1])) for i in range(4) for j in range(10)]; bm.faces.new(rows[0]); bm.faces.new(rows[-1][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); b.add(bm, 'white', TINT, .004, cut=0)
    beam(b, (.12, .42, .2), (.12, .42, .66), .008, 'wood'); b.box(.12, .5, .53, .012, .15, .11, 'white', TINT, bevel=.003, cut=0)
def ship(b):
    bm = bmesh.new(); S = [(-1.0, .03, .46), (-.8, .16, .32), (-.4, .27, .24), (0, .3, .22), (.4, .28, .24), (.8, .17, .34), (1.02, .04, .56)]; rows = [[bm.verts.new((w * f, y, z)) for f, z in ((-1, h), (-.72, h * .35), (0, -.08), (.72, h * .35), (1, h), (.8, h - .05), (-.8, h - .05))] for y, w, h in S]
    [bm.faces.new((rows[i][j], rows[i][(j + 1) % 7], rows[i + 1][(j + 1) % 7], rows[i + 1][j])) for i in range(6) for j in range(7)]; bm.faces.new(rows[0]); bm.faces.new(rows[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); b.add(bm, 'wood', PLAIN, .008, cut=0)
    b.cyl(0, 0, .1, .025, 1.25, 'bark', n=8, bevel=0); b.box(0, -.03, 1.22, .95, .03, .03, 'bark', bevel=.005); bm = bmesh.new(); g = [[bm.verts.new(((i / 6 - .5) * .86 * (1 - .12 * j / 5), -.05 - .2 * math.sin(j / 5 * math.pi) * (1 - (i / 3 - 1) ** 2 * .5), 1.22 - j / 5 * .8)) for i in range(7)] for j in range(6)]
    [bm.faces.new((g[j][i], g[j + 1][i], g[j + 1][i + 1], g[j][i + 1])) for j in range(5) for i in range(6)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces); r = bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.03); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); b.add(bm, 'white', TINT, 0, cut=0)
    for s in (-1, 1): [beam(b, (.24 * s, y, .2), (.62 * s, y + .1, -.08), .01, 'plank') for y in (-.5, -.25, 0, .25, .5)]
    b.ring(0, .98, .7, .09, .022, 'gold', n=16, m=5); b.ball(.0, -.95, .44, .035, 'white', sub=1)
def ruin(b):
    b.box(0, 0, -.08, 1.3, 1.1, .14, 'stone', bevel=.03, rz=.1); column(b, -.4, -.3, .05, .075, .9); b.cyl(.35, -.3, .05, .075, .45, 'white', n=14); b.cyl(-.4, .3, .05, .075, .28, 'white', n=14); b.cyl(.2, .25, .05, .072, .6, 'white', n=14, rx=math.pi / 2); b.parts[-1].location.z -= .24; apply(b.parts[-1]); b.box(.45, .3, .05, .3, .2, .16, 'white', rz=.5); b.bush(-.1, .1, .09); b.bush(.55, -.05, .08, 'leaf2')
def blade(b, x, y, a, h, w, lean, color):
    """One curved blade of grass, thick enough to catch the light."""
    p = Vector((x, y, -.02)); d = Vector((math.cos(a), math.sin(a), 0)); s = Vector((-d.y, d.x, 0))
    for i in range(3):
        k = i / 3; q = p + d * (lean * (.2 + k)) * h + Vector((0, 0, h * (.42 - k * .12))); b0, b1 = w * (1 - k * .75), w * (1 - (k + .333) * .92); bm = bmesh.new()
        v = [bm.verts.new(c) for c in (p - s * b0, p + s * b0, q + s * b1, q - s * b1)]; o = d * (w * .5); u = [bm.verts.new(c.co + o) for c in v]
        bm.faces.new(v[::-1]); bm.faces.new(u); [bm.faces.new((v[j], v[(j + 1) % 4], u[(j + 1) % 4], u[j])) for j in range(4)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces); b.add(bm, color, LEAF, 0, cut=0, smooth=False); p = q
def tuft(b):
    """A handful of new grass."""
    for i in range(9): a = i * 2.4; r = .015 + .012 * i; blade(b, r * math.cos(a), r * math.sin(a), a, .2 + .05 * ((i * 5) % 4), .016, .22 + .05 * (i % 3), ('#7cc255', '#96d467', '#66ad49')[i % 3])
def sprig(b):
    """Three flowers on one root. The petals take the colour the game gives them."""
    for i in range(5): a = i * 1.26 + .4; blade(b, .02 * math.cos(a), .02 * math.sin(a), a, .14, .018, .5, '#6fb64e')
    for a, r, h in ((.3, .05, .27), (2.5, .07, .2), (4.4, .06, .235)):
        x, y = r * math.cos(a), r * math.sin(a); beam(b, (0, 0, 0), (x, y, h), .007, '#5fa445'); b.ball(x, y, h + .012, .021, '#ffd24a', sz=.7, sub=1)
        for k in range(6): t = k / 6 * math.tau; b.ball(x + .036 * math.cos(t), y + .036 * math.sin(t), h, .023, 'white', TINT, sz=.45, sub=1)
def cypress(b): b.cyl(0, 0, -.1, .035, .25, 'bark', n=7, bevel=0); b.ball(0, 0, .72, .17, '#3f7050', LEAF, sz=3.5, sub=3, rough=.16, seed=2)
def tree_a(b):
    b.cyl(0, 0, -.1, .06, .5, 'bark', r2=.035, n=8, bevel=0)
    for x, y, z, r, c, s in ((0, 0, .62, .3, 'leaf', 1), (.17, .06, .5, .21, 'leaf2', 2), (-.16, -.08, .52, .22, 'leaf', 3), (.02, -.14, .78, .2, '#7cbd58', 4)): b.ball(x, y, z, r, c, LEAF, rough=.28, seed=s, sz=.92)
def tree_b(b):
    b.cyl(0, 0, -.1, .05, .35, 'bark', n=8, bevel=0)
    for z, r, h in ((.18, .32, .44), (.42, .26, .4), (.66, .19, .38)): b.cyl(0, 0, z, r, h, 'pine', LEAF, r2=.015, n=11, bevel=.012)
def tree_c(b):
    p = Vector((0, 0, -.1)); 
    for i in range(6): q = p + Vector((.035 * i * .5, 0, .15)); beam(b, p, q, .034 - i * .002, 'bark'); p = q
    for i in range(8):
        a = i / 8 * math.tau; o = p
        for j, (dr, dz) in enumerate(((.15, .06), (.14, -.03), (.12, -.11))):
            q = o + Vector((dr * math.cos(a), dr * math.sin(a), dz)); d = (q - o); bm = bmesh.new(); s = Vector((-math.sin(a), math.cos(a), 0)) * (.055 - j * .012); s2 = Vector((-math.sin(a), math.cos(a), 0)) * (.043 - j * .018)
            v = [bm.verts.new(k) for k in (o - s, o + s, q + s2, q - s2)]; up = Vector((0, 0, .018)); w = [bm.verts.new(k.co + up) for k in v]; bm.faces.new(v[::-1]); bm.faces.new(w); [bm.faces.new((v[k], v[(k+1) % 4], w[(k+1) % 4], w[k])) for k in range(4)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces); b.add(bm, 'palm', LEAF, 0, cut=0, smooth=False); o = q
    for a in (0, 2, 4): b.ball(p.x + .05 * math.cos(a), .05 * math.sin(a), p.z - .03, .035, 'wood', sub=1)
def rock(b): b.ball(0, 0, .12, .26, 'stone2', rough=.55, seed=3, sz=.75, sub=2, flat=True); b.ball(.2, .1, .06, .13, 'stone', rough=.5, seed=6, sz=.8, sub=1, flat=True)
def meteor(b):
    b.ball(0, 0, 0, .8, '#4a3b38', rough=.45, seed=2, sub=3, flat=True); import random; r = random.Random(3)
    for i in range(16): d = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized() * .72; b.ball(*d, r.uniform(.1, .22), '#ff8a3d', LIGHT, sub=1, rough=.4, seed=i)
def cloud(b):
    for x, y, z, r in ((0, 0, 0, .6), (.6, .1, -.08, .45), (-.6, -.05, -.1, .42), (.25, .35, -.05, .42), (-.2, -.35, -.05, .4), (1.0, 0, -.2, .28), (-1.0, .1, -.2, .26)): b.ball(x, y, z, r, 'white', sz=.68, sub=3, rough=.12, seed=x)
def person(b, long=False):
    P = dict(body=0, legL=1, legR=2, armL=3, armR=4, head=5)
    for s, p in ((-1, 'legL'), (1, 'legR')): b.box(.032 * s, 0, .012, .036, .04, .11, 'white', SKIN, bevel=.012, part=P[p], cut=0); b.box(.032 * s, -.01, 0, .046, .078, .022, 'wood', bevel=.008, part=P[p], cut=0)
    if long: b.cyl(0, 0, .03, .098, .2, 'white', TINT, r2=.056, n=12, bevel=.012, part=0, cut=0); b.cyl(0, 0, .158, .068, .016, 'gold', n=12, bevel=.004, cut=0)
    else: b.cyl(0, 0, .075, .09, .155, 'white', TINT, r2=.062, n=12, bevel=.014, part=0, cut=0); b.cyl(0, 0, .135, .081, .018, 'wood', n=12, bevel=.004, cut=0); beam(b, (-.06, -.045, .215), (.055, -.072, .13), .012, 'white')
    for s, p in ((-1, 'armL'), (1, 'armR')): b.box(.077 * s, 0, .175, .042, .05, .05, 'white', TINT, bevel=.016, part=P[p], cut=0); b.box(.079 * s, 0, .12, .03, .032, .075, 'white', SKIN, bevel=.012, part=P[p], cut=0)
    b.ball(0, 0, .285, .068, 'white', SKIN, sub=2, part=5); b.ball(0, .013, .303, .073, 'white', HAIR, sz=.82, sub=2, part=5)
    for s in (-1, 1): b.ball(.026 * s, -.062, .285, .0105, 'dark', sub=1, part=5)
    if long: b.ball(0, .075, .315, .036, 'white', HAIR, sub=1, part=5)
def person_f(b): person(b, True)

def soldier(b):
    person(b); b.ball(0, .004, .306, .079, 'gold', sz=.86, sub=2, part=5); b.box(0, .012, .385, .02, .15, .055, 'white', GOD, bevel=.008, part=5, cut=0); b.cyl(0, 0, .1, .097, .13, 'white', GOD, r2=.078, n=12, bevel=.01, cut=0)
    b.cyl(-.105, -.06, .14, .082, .02, 'white', GOD, n=18, rx=math.pi / 2, bevel=.006, part=3, cut=0); b.ball(-.105, -.078, .15, .022, 'gold', sub=1, part=3)
    beam(b, (.09, -.03, -.0), (.09, -.045, .5), .009, 'wood', part=4); b.cyl(.09, -.046, .5, .02, .07, 'stone', r2=.002, n=6, bevel=0, part=4, cut=0)
def apostle(b):
    """Hooded traveller with a staff, one hand raised."""
    person(b, True); b.cyl(0, .012, .03, .112, .23, 'cream', r2=.074, n=14, bevel=.012, part=0, cut=0); b.box(0, -.088, .06, .05, .02, .19, 'white', GOD, bevel=.006, part=0, cut=0); b.ring(0, 0, .245, .07, .02, 'white', GOD, n=18, m=6)
    b.ball(0, .03, .312, .088, 'cream', sz=.95, sub=2, part=5);
    beam(b, (.1, -.045, 0), (.1, -.05, .5), .011, 'wood', part=4); b.ring(.1, -.05, .525, .034, .009, 'gold', LIGHT, rx=math.pi / 2, n=16, m=6)
def palace(b):
    lot(b, 1.6, 1.55, 'stone'); steps(b, 1.5, 1.4, 2, .07); z = .14; b.box(0, .22, z, 1.24, .78, .62, 'wall', TINT); b.box(0, .22, z + .62, 1.34, .88, .06, 'white'); b.box(0, .34, z + .68, .74, .5, .44, 'cream', TINT)
    b.prism(0, .34, z + 1.12, .8, .56, .2, 'white'); tiled(b, 0, .34, z + 1.12, .78, .54, .2, 'roof', over=.05)
    for x in (-.52, -.26, .26, .52): column(b, x, -.38, z, .05, .62)
    b.box(0, -.3, z + .62, 1.3, .34, .07, 'white'); b.box(0, -.18, z, .24, .03, .46, 'dark', bevel=.01, cut=0); pane(b, -.4, -.18, z + .3, .12, .2); pane(b, .4, -.18, z + .3, .12, .2)
    for x in (-.15, .15): pane(b, x, .085, z + .88, .11, .18)
    for x in (-.6, .6): b.cyl(x, -.1, z + .69, .014, .62, 'wood', n=8, bevel=0, cut=0); b.box(x + .115, -.1, z + 1.03, .22, .012, .24, 'white', GOD, bevel=.003, cut=0); b.ball(x, -.1, z + 1.33, .03, 'gold', sub=1)
def banner(b):
    b.cyl(0, 0, 0, .03, 1.7, 'wood', n=8, bevel=0, cut=0); b.box(0, 0, 1.5, .5, .03, .03, 'wood', bevel=.005, cut=0); b.box(0, -.02, .86, .42, .014, .62, 'white', GOD, bevel=.004, cut=0); b.box(0, -.03, 1.12, .16, .01, .16, 'cream', bevel=.002, cut=0); b.ball(0, 0, 1.72, .05, 'gold', sub=2)
    b.cyl(0, 0, 0, .12, .08, 'stone', n=10, bevel=.01)

def wall(b):
    """One stretch of town wall, 2.5 wide, outside facing -y, with a tower at its left end."""
    b.box(0, 0, -.5, 2.5, .34, 1.32, 'stone', bevel=.03); b.box(0, -.02, .8, 2.5, .42, .07, 'white', bevel=.012); b.box(0, 0, -.5, 2.52, .42, .62, 'stone2', bevel=.03)
    for i in range(7): b.box(-1.05 + i * .35, -.15, .86, .2, .1, .16, 'stone', bevel=.012, cut=0)
    b.cyl(-1.25, 0, -.5, .36, 1.75, 'stone', n=16, r2=.31); b.cyl(-1.25, 0, 1.22, .39, .09, 'white', n=16, bevel=.012); b.cyl(-1.25, 0, 1.3, .3, .1, 'stone2', n=16)
    for i in range(8): a = i / 8 * math.tau; b.box(-1.25 + .33 * math.cos(a), .33 * math.sin(a), 1.3, .13, .09, .15, 'stone', rz=a + math.pi / 2, bevel=.01, cut=0)
    b.cyl(-1.25, 0, 1.3, .013, .75, 'wood', n=6, bevel=0, cut=0); b.box(-1.09, 0, 1.78, .3, .012, .2, 'white', GOD, bevel=.003, cut=0)
def wonder(b):
    """A colossus holding up a flame."""
    steps(b, 3.0, 3.0, 3, .12); z = .36; b.box(0, 0, z, 2.1, 2.1, .7, 'white', bevel=.04); b.box(0, 0, z + .7, 2.25, 2.25, .09, 'gold', bevel=.02); b.box(0, 0, z + .22, 2.13, 2.13, .22, 'white', GOD, bevel=.01); z += .79
    b.cyl(0, 0, z, .72, .12, 'stone', n=30); z += .12
    b.cyl(0, 0, z, .52, 1.75, 'gold', n=22, r2=.33, bevel=.02)
    for i in range(14): a = i / 14 * math.tau; beam(b, (.52 * math.cos(a), .52 * math.sin(a), z), (.34 * math.cos(a), .34 * math.sin(a), z + 1.7), .045, 'gold')
    b.ring(0, 0, z + 1.72, .33, .05, 'white', GOD, n=30, m=8); b.cyl(0, 0, z + 1.7, .32, .85, 'gold', n=22, r2=.43, bevel=.05); b.ball(0, 0, z + 2.55, .44, 'gold', sz=.42, sy=.75, sub=3)
    b.cyl(0, 0, z + 2.6, .13, .3, 'gold', n=14); b.ball(0, -.02, z + 3.08, .27, 'gold', sz=1.18, sub=3); b.ball(0, .06, z + 3.2, .28, 'gold', sub=3, rough=.12, seed=4); b.cyl(0, -.27, z + 2.99, .04, .1, 'gold', n=8, r2=.02)
    for i in range(11): a = i / 11 * math.tau; beam(b, (.26 * math.cos(a), .26 * math.sin(a), z + 3.28), (.46 * math.cos(a), .46 * math.sin(a), z + 3.62), .022, '#ffd86a', LIGHT)
    beam(b, (.38, 0, z + 2.45), (.78, -.08, z + 2.95), .13, 'gold'); beam(b, (.78, -.08, z + 2.95), (.72, -.12, z + 3.75), .105, 'gold'); b.ball(.78, -.08, z + 2.95, .135, 'gold', sub=2); b.ball(.38, 0, z + 2.45, .18, 'gold', sub=2)
    b.cyl(.72, -.12, z + 3.75, .09, .26, 'white', n=16, r2=.3); b.ball(.72, -.12, z + 4.25, .24, '#ffb04a', LIGHT, sz=1.7, sub=3, rough=.35, seed=2)
    beam(b, (-.38, 0, z + 2.45), (-.6, -.05, z + 1.9), .13, 'gold'); beam(b, (-.6, -.05, z + 1.9), (-.42, -.42, z + 1.62), .1, 'gold'); b.ball(-.6, -.05, z + 1.9, .13, 'gold', sub=2); b.ball(-.38, 0, z + 2.45, .18, 'gold', sub=2)
    b.box(-.36, -.5, z + 1.45, .36, .1, .5, 'white', bevel=.02)
    for x in (-1.2, 1.2): b.cyl(x, -1.2, .1, .1, .5, 'white', n=14); b.cyl(x, -1.2, .58, .09, .09, 'gold', r2=.17, n=16); b.ball(x, -1.2, .76, .11, '#ffa03d', LIGHT, sz=1.6, sub=2, rough=.3)

def everflame(b):
    """A tall bronze bowl of fire that marks a miracle without an end."""
    b.cyl(0, 0, 0, .34, .1, 'stone2', n=12); b.cyl(0, 0, .1, .26, .1, 'white', n=12); b.cyl(0, 0, .2, .1, .95, 'white', r2=.075, n=12); b.ring(0, 0, 1.12, .1, .03, 'gold', n=16, m=6)
    b.cyl(0, 0, 1.15, .1, .2, 'gold', r2=.3, n=18); b.ring(0, 0, 1.35, .3, .035, 'gold', n=22, m=6); b.cyl(0, 0, 1.3, .27, .05, 'dark', n=18, bevel=0)
    for a in range(3): t = a / 3 * math.tau; beam(b, (.09 * math.cos(t), .09 * math.sin(t), .98), (.27 * math.cos(t), .27 * math.sin(t), 1.33), .022, 'gold')
    b.ball(0, 0, 1.46, .17, '#ff9d3a', LIGHT, sz=1.05, sub=3); b.cyl(0, 0, 1.52, .16, .44, '#ffb04a', LIGHT, r2=.004, n=16, bevel=0); [b.cyl(.13 * math.cos(q), .13 * math.sin(q), 1.36, .085, .34, '#ffd27a', LIGHT, r2=.004, n=10, bevel=0) for q in (.5, 2.6, 4.7)]

def pots(b):
    """Clay pots set out in rows on a reed mat."""
    b.box(0, 0, 0, 1.5, 1.05, .035, 'cream', bevel=.01, cut=0)
    for i in range(4):
        for j in range(3):
            x, y, k = -.52 + i * .35, -.33 + j * .33, .8 + .1 * ((i * 3 + j * 5) % 4); b.cyl(x, y, .035, .06 * k, .12 * k, 'roof', r2=.125 * k, n=14, bevel=.006, cut=0); b.cyl(x, y, .035 + .12 * k, .125 * k, .1 * k, 'roof', r2=.06 * k, n=14, bevel=.006, cut=0); b.cyl(x, y, .035 + .22 * k, .06 * k, .035, 'white', r2=.085 * k, n=14, bevel=.004, cut=0)
def sheaves(b):
    """Grain spread on a mat, with sheaves leaning together beside it."""
    b.box(0, 0, 0, 1.5, 1.05, .03, 'cream', bevel=.01, cut=0); b.box(.2, 0, .03, .92, .82, .035, '#d9ac45', bevel=.012, cut=0)
    for i, y in enumerate((-.34, 0, .34)):
        b.cyl(-.5, y, .03, .14, .26, '#c8963a', r2=.07, n=14, bevel=.006, cut=0); b.cyl(-.5, y, .29, .07, .19, '#e2b850', r2=.155, n=14, bevel=.006, cut=0)
        b.ring(-.5, y, .28, .085, .018, 'wood', n=14, m=6)

NAMES = 'house_a house_b house_c insula_a insula_b granary forum healer academy beacon spring forge field cairn shrine temple grand scaffold plaza lamp mule wolf cart caravan ship ruin cypress tree_a tree_b tree_c tuft sprig rock meteor cloud person person_f soldier apostle palace banner wall wonder everflame pots sheaves'
MODELS = {n: globals()[n] for n in NAMES.split()}
import rigs
MODELS.update(hand=rigs.hand, guardian=rigs.guardian)
