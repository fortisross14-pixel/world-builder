"""Buildings of the five peoples. The Ionai of the sea coast use the houses in models.py; everyone else builds their own way."""
import math, random
from kit import *
import models as M
from models import lot, beam, pane, door, jar, olive, column, steps, tiled, apply, beast, EARTH
T = math.tau
MUD, REED, FELT, THATCH, GLAZE, KILN = '#e6c596', '#9aa85a', '#f3ead9', '#cda85c', '#2f6fb5', '#cf9560'

def arch(b, x, y, z, w, h, c='dark', d=.03):
    """A dark round-topped opening facing -y."""
    bm = bmesh.new(); r = w / 2; pr = [(-r, 0), (r, 0)] + [(r * math.cos(i / 10 * math.pi), h - r + r * math.sin(i / 10 * math.pi)) for i in range(11)]
    f, k = [[bm.verts.new((x + p, y + q * d / 2, z + q2)) for p, q2 in pr] for q in (-1, 1)]; n = len(pr); mid = [bm.verts.new((x, y + q * d / 2, z + h * .4)) for q in (-1, 1)]
    for i in range(n): j = (i + 1) % n; bm.faces.new((f[i], f[j], mid[0])); bm.faces.new((k[j], k[i], mid[1])); bm.faces.new((f[j], f[i], k[i], k[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); b.add(bm, c, PLAIN, 0, cut=0, smooth=False)
def merlons(b, x, y, z, w, d, n, c, s=.07, h=.09):
    for i in range(n):
        t = (i + .5) / n - .5
        for q in (-1, 1): b.box(x + t * w, y + q * d / 2, z, s, s, h, c, bevel=.012, cut=0); b.box(x + q * w / 2, y + t * d, z, s, s, h, c, bevel=.012, cut=0)
def palm(b, x, y, s=1, lean=.1):
    p = Vector((x, y, 0))
    for i in range(5): q = p + Vector((lean * .16 * i * s, 0, .13 * s)); beam(b, p, q, .026 * s, 'bark'); p = q
    for i in range(8):
        a = i / 8 * T; o = p
        for dr, dz in ((.14, .05), (.13, -.07)): q = o + Vector((dr * math.cos(a), dr * math.sin(a), dz)) * s; beam(b, o, q, .02 * s, 'palm', LEAF); o = q

# ---------- River: painted mud brick, flat roofs, reeds ----------
def mud(b, x, y, z, w, d, h, c=MUD, code=TINT): b.box(x, y, z, w, d, h, c, code, taper=.93, bevel=.03); b.box(x, y, z + h, w * .99, d * .99, .055, 'white', bevel=.014); b.box(x, y, z + h - .07, w * .955, d * .955, .045, 'red', bevel=.004)
def river_a(b):
    lot(b, 1.45, 1.45, '#d9bd8a'); mud(b, -.1, .16, 0, 1.0, .8, .5); mud(b, -.28, .28, .55, .52, .48, .34); door(b, .05, -.225, .02, .18, .33, 'teal'); pane(b, -.33, -.225, .22, .13, .13); pane(b, -.28, .055, .66, .13, .12); pane(b, .385, .16, .22, .13, .13, 'e')
    for x, y in ((.12, .0), (.36, .0), (.12, .45), (.36, .45)): b.box(x, y, .55, .025, .025, .3, 'wood', bevel=0, cut=0)
    b.box(.24, .22, .85, .36, .56, .02, REED, bevel=.005); [b.box(.24, .0 + i * .11, .868, .37, .02, .012, 'wood', bevel=0, cut=0) for i in range(5)]
    for i in range(5): b.box(.5, -.3 + i * .11, 0, .16, .11, .1 * (i + 1), MUD, bevel=.008, cut=0)
    palm(b, -.55, -.45, 1.25); jar(b, .38, -.52, .07); jar(b, .52, -.46, .055, 'teal')
def river_b(b):
    lot(b, 1.45, 1.45, '#d9bd8a'); mud(b, .28, .2, 0, .72, .95, .66); mud(b, -.34, .38, 0, .56, .58, .44)
    for x in (-.55, -.14): b.cyl(x, -.18, 0, .04, .36, '#5fa06a', n=10, bevel=0); b.cyl(x, -.18, .34, .035, .1, '#d9a93c', r2=.075, n=10, bevel=0)
    b.box(-.34, -.05, .44, .58, .36, .04, 'white', bevel=.01); door(b, .28, -.255, .02, .2, .36, 'red'); pane(b, .28, -.25, .46, .3, .08); door(b, -.34, .1, .02, .16, .28, 'wood'); pane(b, .63, .2, .3, .14, .14, 'e'); pane(b, -.61, .38, .2, .13, .13, 'w'); pane(b, .28, .66, .3, .14, .14, 'n')
    b.box(-.34, -.52, 0, .52, .26, .06, 'white', bevel=.01); b.box(-.34, -.52, .04, .44, .18, .025, 'water', bevel=0); [b.ball(-.5 + i * .15, -.5 + (i % 2) * .05, .075, .03, ('#f0a29b', 'leaf', 'white')[i % 3], LEAF, sub=1, sz=.6) for i in range(4)]; jar(b, .6, -.5, .06)
def river_big(b):
    lot(b, 1.5, 1.5, '#d9bd8a'); mud(b, 0, .1, 0, 1.24, 1.08, .56); mud(b, .1, .2, .61, .92, .78, .48); mud(b, .24, .3, 1.14, .54, .5, .38); door(b, 0, -.435, .02, .22, .38, 'teal')
    for x in (-.4, .4): pane(b, x, -.435, .24, .15, .15)
    for x in (-.18, .12, .4): pane(b, x, -.185, .74, .13, .16)
    pane(b, .24, .055, 1.26, .2, .13); [pane(b, s * .6 + (.0 if s < 0 else 0), y, .24, .14, .14, 'e' if s > 0 else 'w') for s in (-1, 1) for y in (-.15, .3)]
    for x in (-.5, -.28): [b.box(x, y, .61, .024, .024, .34, 'wood', bevel=0, cut=0) for y in (-.32, .1)]
    b.box(-.39, -.11, .95, .34, .56, .02, REED, bevel=.005)
    for i in range(6): b.box(-.47, .62 - i * .1, .61 if 0 else 0, .14, .1, .1 * (6 - i), MUD, bevel=.008, cut=0)
    b.box(.55, -.58, 0, .2, .2, .12, 'white', bevel=.02); b.bush(.55, -.58, .1, 'leaf', .1); jar(b, -.6, -.6, .065); jar(b, -.45, -.62, .05, 'teal')
def river_granary(b):
    lot(b, 1.5, 1.45, '#d9bd8a'); b.box(0, .1, 0, 1.3, 1.02, .1, MUD, bevel=.02)
    for x, y, s in ((-.36, .3, 1), (.36, .3, 1), (0, -.06, 1.08), (-.02, .42, .7)): b.cyl(x, y, .1, .31 * s, .34 * s, 'wall', TINT, n=22, r2=.3 * s); b.ball(x, y, .43 * s, .3 * s, 'wall', TINT, sz=1.35, sub=3); b.cyl(x, y, .1 + .24 * s, .316 * s, .045, 'red', n=22, bevel=0); b.cyl(x, y, .42 * s + .38 * s, .05, .06, 'dark', n=10, bevel=0)
    b.box(0, -.375, .2, .15, .04, .19, 'wood', bevel=.006, cut=0)
    for s in (-.05, .05): beam(b, (.36 + s, -.2, 0), (.36 + s, .08, .62), .011, 'wood')
    for i in range(5): t = (i + 1) / 6; beam(b, (.3, -.2 + .28 * t, .62 * t), (.42, -.2 + .28 * t, .62 * t), .009, 'wood')
    for x, y, z in ((-.45, -.5, 0), (-.3, -.54, 0), (-.38, -.5, .1)): b.ball(x, y, z + .06, .08, 'cream', sz=.8, sub=2)
def river_work(b):
    """Water stair: steps down to a sacred pool, with a painted gate and a lifting beam."""
    lot(b, 1.55, 1.5, '#d9bd8a')
    for i in range(3): s = 1.3 - i * .24; b.box(0, -.12, .03 * 0 + .0, s, 1.0 - i * .2, .12 - i * .035, 'white' if i % 2 == 0 else 'stone', bevel=.01)
    for s in (-1, 1): b.box(s * .62, -.12, 0, .1, 1.06, .2, 'white', bevel=.015); b.box(0, -.12 + s * .5, 0, 1.3, .1, .2, 'white', bevel=.015)
    b.box(0, -.12, .12, 1.16, .92, .035, 'water', bevel=0)
    for s in (-1, 1): mud(b, s * .4, .5, 0, .42, .34, 1.02); b.box(s * .4, .325, .3, .16, .02, .36, 'teal', bevel=.003, cut=0); b.ball(s * .4, .315, .74, .05, 'gold', sub=2, sy=.3); b.cyl(s * .6, .33, 0, .014, 1.3, 'wood', n=6, bevel=0); b.box(s * .6 + .08, .33, 1.1, .16, .012, .17, 'red', bevel=0, cut=0)
    b.box(0, .5, .62, .42, .28, .13, 'white', bevel=.015); b.ball(0, .35, .69, .055, 'gold', sub=2, sy=.35); b.box(.09, .35, .67, .16, .01, .035, 'teal', bevel=0, cut=0); b.box(-.09, .35, .67, .16, .01, .035, 'teal', bevel=0, cut=0)
    beam(b, (-.62, -.62, 0), (-.62, -.62, .62), .022, 'wood'); beam(b, (-.72, -.72, .5), (-.32, -.3, .84), .015, 'wood'); beam(b, (-.32, -.3, .84), (-.32, -.3, .3), .005, 'plank'); jar(b, -.32, -.3, .06, z=.16); b.ball(-.73, -.73, .47, .06, 'clay' if 0 else 'brick', sub=2)
    for x, y in ((.35, -.3), (.1, .02), (.45, .05)): b.ball(x, y, .165, .07, 'leaf', LEAF, sz=.2, sub=2); b.ball(x, y, .2, .03, '#f0a29b', LEAF, sub=1)
def river_mark(b):
    b.box(0, 0, -.05, .5, .5, .13, 'white', bevel=.02); b.box(0, 0, .08, .36, .36, .12, MUD, bevel=.015); b.box(0, 0, .2, .22, .22, 1.5, '#e9b98a', taper=.68, bevel=.012); b.cyl(0, 0, 1.7, .106, .15, 'gold', LIGHT, r2=.002, n=4, bevel=0); b.parts[-1].rotation_euler = (0, 0, math.pi / 4); apply(b.parts[-1])
    for i in range(6): z = .4 + i * .19; w = .2 - i * .009; b.box(0, -w / 2 - .002, z, .06, .012, .08, 'red' if i % 2 else 'teal', bevel=0, cut=0)

# ---------- Steppe: round felt tents, horses ----------
def tent(b, x, y, r, h, top, band='red', dr=True):
    b.cyl(x, y, 0, r, h, 'wall', TINT, n=26, bevel=.02); b.cyl(x, y, h - .01, r * 1.05, top, FELT, r2=r * .2, n=26, bevel=0); b.cyl(x, y, h - .05, r * 1.02, .055, band, n=26, bevel=0); b.cyl(x, y, h * .38, r * 1.012, .022, 'plank', n=26, bevel=0); b.cyl(x, y, h + top - .02, r * .21, .05, 'wood', n=14, bevel=.008); b.cyl(x, y, h + top + .02, r * .15, .02, 'dark', n=12, bevel=0)
    for i in range(8): a = (i + .5) / 8 * T; beam(b, (x + r * 1.06 * math.cos(a), y + r * 1.06 * math.sin(a), h - .01), (x + r * .22 * math.cos(a), y + r * .22 * math.sin(a), h + top), .009, 'wood')
    if dr: b.box(x, y - r * .99, 0, .22, .05, h * .86, 'wood', bevel=.008, cut=0); b.box(x, y - r * 1.05, .02, .16, .03, h * .76, band if band != 'red' else 'teal', bevel=.004, cut=0)
def steppe_a(b):
    lot(b, 1.45, 1.45, '#a9b06a'); tent(b, .02, .12, .52, .4, .34)
    b.cyl(-.5, -.52, 0, .1, .03, 'stone2', n=10); beam(b, (-.6, -.6, 0), (-.5, -.52, .3), .009, 'wood'); beam(b, (-.4, -.6, 0), (-.5, -.52, .3), .009, 'wood'); beam(b, (-.5, -.4, 0), (-.5, -.52, .3), .009, 'wood'); b.ball(-.5, -.52, .13, .055, 'dark', sub=2); b.ball(-.5, -.52, .045, .04, '#ff8a3d', LIGHT, sub=1)
    for i in range(4): b.cyl(.5 + (i % 2) * .1, -.5 + (i // 2) * .1, 0, .045, .22, 'bark', n=7, bevel=0)
def steppe_b(b):
    lot(b, 1.45, 1.45, '#a9b06a'); tent(b, -.2, .2, .44, .37, .3, 'teal'); tent(b, .42, -.12, .26, .26, .2, 'red')
    for x in (-.62, -.1): b.cyl(x, -.58, 0, .013, .36, 'wood', n=6, bevel=0)
    beam(b, (-.62, -.58, .34), (-.1, -.58, .34), .008, 'wood'); [b.box(-.52 + i * .16, -.58, .12, .13, .012, .21, ('red', 'yellow', 'teal')[i], bevel=.003, cut=0) for i in range(3)]; jar(b, .1, -.4, .05); b.ball(.55, .48, .09, .13, '#e8d9b0', LEAF, sz=.7, rough=.3)
def steppe_big(b):
    lot(b, 1.5, 1.5, '#a9b06a'); b.cyl(0, .08, 0, .72, .07, 'plank', n=30, bevel=.012); b.cyl(0, .08, .05, .66, .52, 'wall', TINT, n=30, bevel=.02); b.cyl(0, .08, .55, .7, .4, FELT, r2=.32, n=30, bevel=0); b.cyl(0, .08, .93, .31, .16, 'wall', TINT, n=24, bevel=0); b.cyl(0, .08, 1.07, .36, .26, 'teal', r2=.05, n=24, bevel=0); b.ball(0, .08, 1.38, .06, 'gold', sub=2)
    for z, r, c in ((.5, .675, 'red'), (.27, .667, 'gold')): b.cyl(0, .08, z, r, .055, c, n=30, bevel=0)
    for i in range(12): a = i / 12 * T; beam(b, (.7 * math.cos(a), .08 + .7 * math.sin(a), .56), (.33 * math.cos(a), .08 + .33 * math.sin(a), .95), .01, 'wood')
    b.box(0, -.6, 0, .3, .06, .46, 'wood', bevel=.01, cut=0); b.box(0, -.635, .06, .2, .03, .36, 'red', bevel=.004, cut=0)
    for x in (-.24, .24): b.cyl(x, -.68, 0, .016, .95, 'wood', n=6, bevel=0); b.ball(x, -.68, .86, .05, '#3a2c28', HAIR, sz=1.6, sub=2); b.ball(x, -.68, .98, .03, 'gold', sub=1)
def horse(b, x=0, y=0, c='#9a6a45', s=1, rot=0):
    n = len(b.parts); d = '#4a3226'
    b.ball(0, 0, .235, .085, c, sy=1.75, sub=2); beam(b, (0, -.12, .25), (0, -.215, .37), .042, c); b.ball(0, -.25, .375, .04, c, sy=1.75, sub=2); [beam(b, (0, -.09 - i * .035, .315 + i * .035), (0, -.06 - i * .03, .3 + i * .04), .016, d) for i in range(4)]
    for sx in (-.045, .045): [beam(b, (sx, dy, .2), (sx, dy + .01, 0), .017, c) for dy in (-.1, .11)]; b.cyl(sx * .5, -.215, .405, .012, .035, c, r2=.002, n=5, bevel=0)
    beam(b, (0, .145, .27), (0, .2, .1), .022, d)
    for o in b.parts[n:]: o.data.transform(Matrix.Translation((x, y, 0)) @ Matrix.Rotation(rot, 4, 'Z') @ Matrix.Scale(s, 4))
def steppe_horse(b): horse(b, s=1.15)
def steppe_work(b):
    """Horse ring: a round fence, a watch mast and the best horses of the clan."""
    lot(b, 1.55, 1.5, '#b9a86c'); b.cyl(0, -.02, .02, .7, .035, '#c4a574', n=34, bevel=0)
    for i in range(14):
        a = i / 14 * T - math.pi / 2 + T / 28
        x, y = .7 * math.cos(a), -.02 + .7 * math.sin(a); b.cyl(x, y, 0, .025, .27, 'wood', n=7, bevel=0)
        if i != 13: c = a + T / 14; [beam(b, (x, y, z), (.7 * math.cos(c), -.02 + .7 * math.sin(c), z), .013, 'plank') for z in (.12, .22)]
    horse(b, -.25, .1, '#9a6a45', 1.15, .7); horse(b, .28, -.05, '#e3dccb', 1.15, -1.9); horse(b, .0, -.38, '#5b4334', .85, 2.4)
    b.cyl(0, .38, 0, .03, 1.35, 'wood', n=8, bevel=0); [b.cyl(0, .38, z, .0 + r, .02, 'gold', n=14, bevel=0) for z, r in ((1.12, .1), (.92, .07))]; b.ball(0, .38, 1.02, .07, '#3a2c28', HAIR, sz=1.7, sub=2); b.box(.15, .38, 1.15, .28, .012, .16, 'red', bevel=.003, cut=0); b.ball(0, .38, 1.38, .045, 'gold', sub=2)
def steppe_mark(b):
    b.ball(0, 0, .05, .24, 'stone2', rough=.4, seed=3, sz=.7, sub=2, flat=True); b.ball(.14, .1, .04, .14, 'stone', rough=.4, seed=5, sub=1, flat=True); b.cyl(0, 0, 0, .028, 1.6, 'wood', n=8, bevel=0); b.ball(0, 0, 1.32, .09, '#3a2c28', HAIR, sz=1.8, sub=2); b.ring(0, 0, 1.62, .1, .018, 'gold', rx=math.pi / 2, n=18, m=6)
    for i, c in enumerate(('red', 'yellow', 'teal', 'white')): a = i / 4 * T + .5; p, q = Vector((0, 0, 1.15)), Vector((.55 * math.cos(a), .55 * math.sin(a), .02)); beam(b, p, q, .005, 'plank'); [b.box(*(p.lerp(q, t) - Vector((0, 0, .05))), .07, .008, .08, c, bevel=0, rz=a, cut=0) for t in (.25, .45, .65, .85)]

# ---------- North: timber and thatch ----------
def straw(b, x, y, z, w, d, h, over, thick, axis='x'):
    """A thick straw roof laid in overlapping courses."""
    b.gable(x, y, z, w, d, h, THATCH, over=over, thick=thick * .7, axis=axis); L = math.hypot(h, d / 2) + over; a = math.atan2(h, d / 2); n = 5
    for s in (-1, 1):
        for i in range(n):
            t = L * (i + .62) / n; c = Vector((0, s * (t * math.cos(a) + thick * .55 * math.sin(a)), h - t * math.sin(a) + thick * .55 * math.cos(a)))
            bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
            for v in bm.verts: v.co = Vector((v.co.x * (w + over * 2 + .015), v.co.y * L / n * .98, v.co.z * thick * .8))
            Mx = Matrix.Translation(c) @ Matrix.Rotation(-(a - .13) * s, 4, 'X')
            if axis == 'y': Mx = Matrix.Rotation(math.pi / 2, 4, 'Z') @ Mx
            bm.transform(Matrix.Translation((x, y, z)) @ Mx); b.add(bm, THATCH if i % 2 else '#bd9549', PLAIN, .018)
def thatch(b, x, y, z, r, h, cap=True):
    b.cyl(x, y, z, r, h * .55, THATCH, r2=r * .56, n=22, bevel=.02); b.cyl(x, y, z + h * .54, r * .585, h * .46, THATCH, r2=.03, n=20, bevel=0); b.cyl(x, y, z - .035, r * .985, .05, '#a8843f', n=22, bevel=.012); b.ring(x, y, z + h * .55, r * .575, .017, 'wood', n=22, m=5)
    if cap: b.cyl(x, y, z + h * .93, .035, .12, 'wood', n=8, bevel=0)
def north_a(b):
    lot(b, 1.45, 1.45, '#93a466'); b.cyl(0, .1, 0, .5, .36, 'wall', TINT, n=22, bevel=.02); b.cyl(0, .1, 0, .515, .12, 'stone2', n=22, bevel=.015)
    for i in range(11): a = i / 11 * T - math.pi / 2 + T / 22; b.cyl(.5 * math.cos(a), .1 + .5 * math.sin(a), 0, .028, .37, 'wood', n=6, bevel=0)
    thatch(b, 0, .1, .35, .68, .72); b.box(0, -.42, 0, .24, .09, .34, 'wood', bevel=.012, cut=0); b.box(0, -.47, .01, .17, .02, .28, 'dark', bevel=.003, cut=0)
    for i in range(7): b.cyl(.48 + (i % 4) * .07 if i < 4 else .515 + (i % 4) * .07, -.52, .035 if i < 4 else .1, .036, .3, 'bark', n=7, bevel=0, rx=math.pi / 2); b.parts[-1].data.transform(Matrix.Translation((0, 0, -.15)))
    b.ball(-.52, -.5, .1, .1, '#e6e0d2', sy=1.35, sz=.85, sub=2, rough=.15); b.ball(-.52, -.65, .14, .045, 'dark', sub=1)
def north_b(b):
    lot(b, 1.45, 1.45, '#93a466'); b.box(0, .1, 0, 1.12, .74, .3, 'wall', TINT, bevel=.02); b.box(0, .1, 0, 1.15, .77, .09, 'stone2', bevel=.015); b.prism(0, .1, .3, 1.1, .72, .52, 'plank'); straw(b, 0, .1, .28, 1.12, .74, .54, .13, .09)
    for s in (-1, 1): beam(b, (s * .62, -.36, .22), (s * .62, .18, .98), .022, 'wood'); beam(b, (s * .62, .56, .22), (s * .62, .02, .98), .022, 'wood')
    for x in (-.5, -.2, .2, .5): b.box(x, -.275, 0, .045, .03, .32, 'wood', bevel=0, cut=0)
    b.box(0, -.28, 0, .22, .04, .28, 'dark', bevel=.004, cut=0); b.box(0, .1, .87, 1.2, .1, .05, '#a8843f', bevel=.015); b.ball(.32, .1, .96, .05, 'dark', sub=1); jar(b, -.45, -.52, .06, 'plank'); b.cyl(.45, -.52, 0, .11, .17, 'plank', n=14); b.cyl(.45, -.52, .06, .113, .025, 'dark', n=14, bevel=0)
def north_big(b):
    """Longhouse on two floors, carved beasts on the gables."""
    lot(b, 1.5, 1.5, '#93a466'); b.box(0, .06, 0, 1.0, 1.2, .16, 'stone2', bevel=.02); b.box(0, .06, .16, .94, 1.14, .56, 'wall', TINT, bevel=.015); b.prism(0, .06, .72, 1.14, .94, .74, 'plank', axis='y'); straw(b, 0, .06, .7, 1.14, .94, .76, .13, .1, axis='y')
    for s in (-1, 1): [b.box(.475 * s, -.45 + i * .255, .1, .03, .05, .62, 'wood', bevel=0, cut=0) for i in range(5)]; [pane(b, .47 * s, y, .34, .13, .14, 'e' if s > 0 else 'w') for y in (-.33, .18)]
    for y, q in ((-.66, -1), (.78, 1)):
        for s in (-1, 1): beam(b, (.62 * s, y, .56), (-.12 * s, y, 1.68), .026, 'wood'); b.ball(-.13 * s, y, 1.7, .045, 'red', sx=1.5, sub=1)
    for x in (-.44, -.15, .15, .44): b.box(x, -.52, .1, .05, .03, .64, 'wood', bevel=0, cut=0)
    door(b, 0, -.52, .1, .22, .4, 'red'); pane(b, 0, -.52, .86, .2, .17); b.cyl(0, -.53, 1.2, .07, .02, 'gold', n=12, rx=math.pi / 2, bevel=0); [b.box(0, -.62 - i * .07, 0, .34, .08, .1 - i * .05, 'stone', bevel=.01, cut=0) for i in range(2)]
    [b.cyl(x, -.62, 0, .08, .15, 'plank', n=12) for x in (-.5, .52)]
def north_granary(b):
    lot(b, 1.5, 1.45, '#93a466')
    for x in (-.38, .38):
        for y in (-.2, .5): b.cyl(x, y, 0, .05, .3, 'wood', n=8, bevel=0); b.cyl(x, y, .27, .13, .04, 'stone2', n=12)
    b.box(0, .15, .31, 1.0, .92, .05, 'plank', bevel=.01); [b.box(0, .15, .36 + i * .09, .92 - .0, .84, .085, 'wall' if i % 2 else 'plank', TINT if i % 2 else PLAIN, bevel=.02) for i in range(5)]; b.prism(0, .15, .81, .84, .92, .5, 'plank', axis='y'); straw(b, 0, .15, .79, .84, .92, .52, .14, .09, axis='y')
    b.box(0, -.275, .38, .24, .03, .34, 'dark', bevel=.004, cut=0); [beam(b, (s, -.62, 0), (s, -.3, .34), .013, 'wood') for s in (-.08, .08)]; [beam(b, (-.08, -.62 + .08 * i, .085 * i), (.08, -.62 + .08 * i, .085 * i), .01, 'wood') for i in range(1, 4)]
    for x, y, z in ((.45, -.5, 0), (.58, -.44, 0), (.5, -.46, .1)): b.ball(x, y, z + .06, .08, 'cream', sz=.8, sub=2)
def north_work(b):
    """Hearth hall: a great roof down to the ground, open at the front round a fire."""
    lot(b, 1.55, 1.5, '#93a466'); b.box(0, .1, 0, 1.3, 1.16, .08, 'stone2', bevel=.02); b.prism(0, .16, .06, 1.02, 1.24, 1.12, 'plank', axis='y'); straw(b, 0, .12, .05, 1.14, 1.26, 1.18, .1, .1, axis='y')
    b.box(0, -.36, .08, .56, .04, .52, 'dark', bevel=.01, cut=0); b.box(0, -.375, .08, .4, .03, .42, '#ff9b45', LIGHT, bevel=.01, cut=0)
    for s in (-1, 1): beam(b, (.76 * s, -.52, 0), (-.13 * s, -.52, 1.52), .034, 'wood'); b.ball(-.15 * s, -.54, 1.55, .055, 'red', sx=1.6, sub=2); b.cyl(.34 * s, -.46, .05, .04, .62, 'wood', n=8, bevel=0); b.cyl(.34 * s, -.46, .3, .05, .05, 'gold', n=10, bevel=0); b.cyl(.2 * s, -.39, .74, .08, .02, ('red', 'teal')[s > 0], n=14, rx=math.pi / 2, bevel=0)
    b.box(0, -.46, .64, .8, .07, .07, 'wood', bevel=.01, cut=0); b.cyl(0, -.66, 0, .13, .05, 'stone2', n=12); [b.ball(x, -.66 + y, z, r, c, LIGHT, sz=1.6, sub=2, rough=.3, seed=r) for x, y, z, r, c in ((0, 0, .13, .07, '#ff8a3d'), (.03, .02, .2, .045, '#ffc14d'))]
    b.box(0, .14, 1.22, .13, 1.3, .06, '#a8843f', bevel=.02)
def north_mark(b):
    for i in range(5): a = i / 5 * T + .3; x, y = .38 * math.cos(a), .38 * math.sin(a); h = (.95, .7, .82, .6, .75)[i]; b.box(x, y, -.1, .17, .11, h, 'stone' if i % 2 else 'stone2', taper=.7, bevel=.03, rz=a + math.pi / 2)
    b.box(.38 * math.cos(.3), .38 * math.sin(.3), .3, .03, .2, .03, 'red', bevel=0, rz=.3, cut=0); b.ball(0, 0, .02, .1, 'dark', sz=.4, sub=1); b.ball(0, 0, .08, .05, '#ff9b45', LIGHT, sz=1.5, sub=1)

# ---------- Stars: baked brick, blue glaze, terraces ----------
def brick(b, x, y, z, w, d, h, n=6, c='wall', code=TINT): b.box(x, y, z, w, d, h, c, code, bevel=.02); b.box(x, y, z + h - .08, w + .012, d + .012, .05, GLAZE, bevel=.004); merlons(b, x, y, z + h, w - .06, d - .06, n, KILN)
def stars_a(b):
    lot(b, 1.45, 1.45, '#cbb184'); brick(b, 0, .14, 0, 1.02, .84, .52, 6); arch(b, -.12, -.285, .0, .3, .42, GLAZE); arch(b, -.12, -.3, .0, .21, .35, 'dark'); pane(b, .28, -.285, .24, .12, .15); pane(b, .515, .14, .22, .13, .15, 'e'); pane(b, -.515, .14, .22, .13, .15, 'w')
    b.box(.22, .26, .52, .4, .4, .24, 'white', bevel=.02); b.ball(.22, .26, .74, .19, 'white', sub=3, sz=.85); palm(b, .56, -.5, 1.1, -.1); jar(b, -.5, -.48, .065, GLAZE); jar(b, -.37, -.55, .05)
def stars_b(b):
    lot(b, 1.45, 1.45, '#cbb184'); brick(b, .2, .2, 0, .78, .88, .42, 5); brick(b, -.36, .26, 0, .44, .76, .74, 4); arch(b, .2, -.245, 0, .26, .33, 'dark'); arch(b, -.36, -.125, 0, .2, .32, GLAZE); pane(b, -.36, -.12, .5, .12, .13); pane(b, .59, .2, .18, .13, .13, 'e'); pane(b, .2, .64, .18, .13, .13, 'n')
    for x in (-.02, .42): [b.box(x, y, .42, .022, .022, .3, 'wood', bevel=0, cut=0) for y in (-.1, .44)]
    b.box(.2, .17, .72, .52, .62, .018, GLAZE, bevel=.005); [b.box(.2, .17 + q, .737, .52, .05, .008, 'gold', bevel=0) for q in (-.24, .24)]; b.bush(-.55, -.48, .1); jar(b, .5, -.5, .06)
def stars_big(b):
    lot(b, 1.5, 1.5, '#cbb184'); brick(b, 0, .06, 0, 1.24, 1.12, .5, 8); brick(b, 0, .16, .5, .94, .82, .46, 6); brick(b, 0, .24, .96, .6, .52, .4, 4); arch(b, 0, -.505, 0, .34, .42, GLAZE); arch(b, 0, -.52, 0, .24, .35, 'dark')
    for x in (-.42, .42): pane(b, x, -.5, .2, .13, .16)
    for x in (-.28, 0, .28): arch(b, x, -.255, .62, .15, .24, 'dark')
    arch(b, 0, -.025, 1.05, .2, .22, GLAZE); [pane(b, .62 * s, y, .2, .13, .16, 'e' if s > 0 else 'w') for s in (-1, 1) for y in (-.2, .3)]
    # Gardens hang over the terraces.
    for x, y, z, r in ((-.45, -.36, .52, .09), (.42, -.37, .52, .1), (.18, -.38, .52, .08), (-.33, -.12, .98, .08), (.32, -.12, .98, .08)): b.bush(x, y, r, 'leaf' if x < 0 else 'leaf2', z); b.ball(x, y - .13, z - .09, r * .7, 'leaf2', LEAF, sz=1.7, sub=2, rough=.35)
def stars_granary(b):
    lot(b, 1.5, 1.45, '#cbb184'); brick(b, 0, .12, 0, 1.24, .96, .44, 7)
    for x in (-.4, 0, .4): b.ball(x, .12, .46, .21, 'white', sub=3, sz=1.15); b.ball(x, .12, .72, .03, 'gold', sub=1); arch(b, x, -.365, .02, .24, .32, 'dark' if x else GLAZE)
    for x, y, z in ((.45, -.55, 0), (.59, -.52, 0), (.52, -.53, .1)): b.ball(x, y, z + .06, .08, 'cream', sz=.8, sub=2)
    jar(b, -.5, -.56, .075); jar(b, -.34, -.58, .06, GLAZE)
def stars_work(b):
    """Star tower: three steps to the sky, and a golden ring to read it by."""
    lot(b, 1.55, 1.5, '#cbb184'); z = 0
    for w, h, c in ((1.34, .42, 'wall'), (1.0, .38, GLAZE), (.68, .34, 'white')): b.box(0, .06, z, w, w, h, c, TINT if c == 'wall' else PLAIN, taper=.93, bevel=.02); b.box(0, .06, z + h - .035, w * .95, w * .95, .045, 'white' if c != 'white' else 'gold', bevel=.008); [b.box(-w * .38 + i * w * .19, .06 - w / 2 + .005, z + .03, .045, .03, h - .09, KILN if c == 'wall' else c, bevel=0, cut=0) for i in range(5) if i != 2 or c != 'wall']; z += h
    for i in range(9): b.box(0, -.74 + i * .055, 0, .26, .06, .088 * (i + 1) if i < 9 else .4, 'stone', bevel=.004, cut=0)
    b.ring(0, .06, z + .36, .25, .022, 'gold', LIGHT, rx=math.pi / 2 - .35, n=30, m=8); b.ring(0, .06, z + .36, .19, .015, 'gold', rx=.5, n=26, m=6); b.ball(0, .06, z + .36, .07, GLAZE, sub=2); beam(b, (0, .06, z), (0, .06, z + .13), .03, 'gold')
    for s in (-1, 1): b.cyl(s * .5, -.36, .42, .05, .05, 'gold', r2=.08, n=12); b.ball(s * .5, -.36, .51, .045, '#ffa03d', LIGHT, sz=1.6, sub=2)
def stars_mark(b):
    b.box(0, 0, -.05, .44, .44, .15, KILN, bevel=.02); b.box(0, 0, .1, .26, .26, .95, GLAZE, taper=.86, bevel=.015); b.box(0, 0, 1.03, .3, .3, .06, 'gold', bevel=.012)
    for i in range(3): b.ball(0, -.124 + i * .004, .32 + i * .26, .042, 'gold', sub=1, sy=.3)
    for i in range(8): a = i / 8 * T; L = .15 if i % 2 else .22; beam(b, (0, 0, 1.32), (L * math.cos(a), 0, 1.32 + L * math.sin(a)), .018, 'gold', LIGHT)
    b.ball(0, 0, 1.32, .08, 'gold', LIGHT, sub=2)

# ---------- Sea coast: a theatre and a herm ----------
def coast_work(b):
    lot(b, 1.55, 1.5, 'stone')
    for i in range(5):
        r0 = .26 + i * .095; bm = bmesh.new(); N = 24; rows = []; h = .07 * (i + 1)
        for j in range(N + 1): a = -.25 + j / N * (math.pi + .5); rows.append([bm.verts.new((r * math.cos(a), -.08 + r * math.sin(a), z)) for r, z in ((r0, 0), (r0, h), (r0 + .1, h), (r0 + .1, 0))])
        for j in range(N): [bm.faces.new((rows[j][k], rows[j][(k + 1) % 4], rows[j + 1][(k + 1) % 4], rows[j + 1][k])) for k in range(4)]
        bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); b.add(bm, 'white' if i % 2 else 'stone', PLAIN, .008)
    b.cyl(0, -.08, 0, .25, .03, EARTH, n=28); b.box(0, -.5, 0, 1.1, .24, .14, 'white', bevel=.012); b.box(0, -.6, .14, 1.0, .06, .42, 'wall', TINT, bevel=.01); b.box(0, -.6, .56, 1.12, .14, .06, 'white', bevel=.01)
    for x in (-.45, -.15, .15, .45): column(b, x, -.45, .14, .03, .42)
    b.box(0, -.45, .56, 1.04, .12, .05, 'white', bevel=.01); [b.box(x, -.56, .2, .16, .02, .3, 'red', bevel=.003, cut=0) for x in (-.3, .3)]; [b.ball(x, -.44, .68, .06, c, sub=2, sz=1.2) for x, c in ((-.2, 'cream'), (.2, 'gold'))]
def coast_mark(b):
    steps(b, .46, .46, 2, .06, 'white'); b.cyl(0, 0, .1, .1, .95, 'white', r2=.08, n=18, bevel=.01); [beam(b, (.098 * math.cos(i / 9 * T), .098 * math.sin(i / 9 * T), .12), (.08 * math.cos(i / 9 * T), .08 * math.sin(i / 9 * T), 1.03), .008, 'stone') for i in range(9)]
    b.box(0, 0, 1.04, .26, .26, .06, 'white', bevel=.012); b.ball(0, 0, 1.24, .1, 'brick', sz=1.25, sub=3); b.cyl(0, 0, 1.24, .101, .045, 'dark', n=20, bevel=0); b.cyl(0, 0, 1.34, .05, .09, 'brick', r2=.07, n=14, bevel=.01); [b.ring(s * .1, 0, 1.31, .05, .012, 'dark', rx=math.pi / 2, n=14, m=5) for s in (-1, 1)]

# ---------- Healers: a home of each kind, beds of herbs, and a staff with a snake ----------
def herbs(b, x, y):
    beam(b, (x, y, 0), (x, y, .6), .015, 'wood'); [b.ball(x + .035 * math.cos(i * .9), y + .035 * math.sin(i * .9), .08 + i * .036, .021, 'leaf2', sub=1) for i in range(14)]
    for i in range(3): b.box(x - .95 + i * .02, y - .06 + i * .16, 0, .3, .1, .05, 'soil', bevel=.012); [b.ball(x - 1.06 + j * .075, y - .06 + i * .16, .075, .037, ('#b58bd0', 'leaf', '#f0a29b')[i], LEAF, sub=1) for j in range(4)]
def river_healer(b): lot(b, 1.5, 1.5, '#d9bd8a'); mud(b, 0, .26, 0, 1.1, .7, .56); [(b.cyl(x, -.2, 0, .04, .42, '#5fa06a', n=10, bevel=0), b.cyl(x, -.2, .38, .035, .1, '#d9a93c', r2=.075, n=10, bevel=0)) for x in (-.4, -.14, .14, .4)]; b.box(0, -.17, .48, 1.06, .3, .05, 'white', bevel=.01); door(b, 0, -.085, .02, .2, .34, 'teal'); herbs(b, .55, -.5)
def steppe_healer(b): lot(b, 1.5, 1.5, '#a9b06a'); tent(b, .05, .22, .5, .4, .34, 'teal'); herbs(b, .55, -.5); [b.box(-.62, .1 + i * .15, .3, .02, .1, .12, ('leaf', '#b58bd0', 'leaf2')[i], LEAF, bevel=0, cut=0) for i in range(3)]; beam(b, (-.62, 0, .43), (-.62, .5, .43), .009, 'wood'); [b.cyl(-.62, y, 0, .013, .44, 'wood', n=6, bevel=0) for y in (0, .5)]
def north_healer(b): lot(b, 1.5, 1.5, '#93a466'); b.cyl(0, .22, 0, .46, .36, 'wall', TINT, n=22, bevel=.02); b.cyl(0, .22, 0, .475, .12, 'stone2', n=22, bevel=.015); thatch(b, 0, .22, .34, .62, .62); b.box(0, -.255, 0, .22, .09, .33, 'wood', bevel=.012, cut=0); b.box(0, -.305, .01, .15, .02, .27, 'teal', bevel=.003, cut=0); herbs(b, .55, -.5); [b.ball(.42 * math.cos(a), .22 + .42 * math.sin(a), .3, .045, 'leaf', LEAF, sub=1, sz=1.5) for a in (-2.2, -.95, -.4)]
def stars_healer(b): lot(b, 1.5, 1.5, '#cbb184'); brick(b, 0, .28, 0, 1.12, .7, .5, 7); b.ball(0, .28, .5, .27, GLAZE, sub=3, sz=.95); b.cyl(0, .28, .73, .018, .13, 'gold', n=8, bevel=0); arch(b, 0, -.075, 0, .28, .4, GLAZE); arch(b, 0, -.09, 0, .19, .33, 'dark'); [pane(b, x, -.07, .22, .13, .15) for x in (-.36, .36)]; herbs(b, .55, -.5)

# ---------- Everywhere ----------
def market(b):
    lot(b, 1.5, 1.5, EARTH)
    for x, y, r, c in ((-.38, .3, 0, 'red'), (.38, .3, 0, 'teal'), (-.38, -.4, 0, 'yellow'), (.4, -.4, 0, '#8a6fa8')):
        [b.box(x + sx * .27, y + sy * .2, 0, .025, .025, .46 if sy > 0 else .38, 'wood', bevel=0, cut=0) for sx in (-1, 1) for sy in (-1, 1)]; b.box(x, y, .42, .62, .5, .016, c, bevel=.004, rx=.18); [b.box(x - .2 + i * .2, y, .434, .06, .5, .006, 'white', bevel=0, rx=.18, cut=0) for i in range(3)]
        b.box(x, y - .06, 0, .5, .24, .17, 'plank', bevel=.01); g = {'red': ('#d9632f', 'leaf', '#e6b93c'), 'teal': ('brick', 'gold', GLAZE), 'yellow': ('#cfd9de', '#9db4c0', '#cfd9de'), '#8a6fa8': ('red', 'yellow', 'teal')}[c]
        for i in range(6): b.ball(x - .19 + (i % 3) * .19, y - .1 + (i // 3) * .1, .2, .05, g[i % 3], sub=1, sz=.85)
    jar(b, 0, .0, .08); jar(b, .12, -.05, .06); b.ball(-.08, -.64, .07, .08, 'cream', sub=2, sz=.8)
def workshop(b):
    lot(b, 1.5, 1.5, EARTH); b.box(-.25, .3, 0, .9, .72, .46, 'wall', TINT); b.box(-.25, .3, .46, .98, .8, .05, 'wood', bevel=.01); b.box(-.25, .3, .51, .9, .72, .05, EARTH, bevel=.01); door(b, -.42, -.065, .02, .2, .33, 'wood'); pane(b, -.05, -.06, .2, .2, .15)
    b.ball(.48, .28, .12, .25, 'brick', sub=3, sz=1.35); b.cyl(.48, .28, .4, .08, .2, 'brick', n=12, r2=.065); arch(b, .48, .035, .02, .16, .2, '#ff8a3d')
    for i in range(7): jar(b, -.55 + (i % 4) * .17, -.35 - (i // 4) * .16, (.06, .05, .07, .055)[i % 4], ('brick', 'cream', 'gold', 'teal')[(i * 3) % 4])
    b.cyl(.36, -.42, 0, .13, .1, 'stone2', n=16); b.cyl(.36, -.42, .1, .02, .06, 'wood', n=6, bevel=0); b.cyl(.36, -.42, .15, .11, .02, 'plank', n=16); b.cyl(.36, -.42, .17, .045, .09, 'brick', r2=.06, n=12)
    [b.box(.62, -.1 + s * .16, 0, .03, .03, .42, 'wood', bevel=0, cut=0) for s in (-1, 1)]; b.box(.62, -.1, .1, .015, .28, .3, 'red', bevel=0, cut=0); b.box(.612, -.1, .2, .015, .28, .05, 'yellow', bevel=0, cut=0)
def baths(b):
    lot(b, 1.5, 1.5, 'stone'); b.box(0, .34, 0, 1.24, .62, .44, 'wall', TINT); b.box(0, .34, .44, 1.32, .7, .05, 'white', bevel=.01); [b.ball(x, .34, .48, .24, 'teal' if x else 'white', sub=3, sz=.8) for x in (-.36, .36)]; b.ball(0, .34, .5, .3, 'white', sub=3, sz=.95); door(b, 0, .02, .02, .22, .34, 'teal'); [pane(b, x, .025, .2, .14, .14) for x in (-.4, .4)]
    b.box(0, -.4, 0, 1.1, .56, .11, 'white', bevel=.015); b.box(0, -.4, .075, .96, .42, .045, 'water', bevel=0)
    for x in (-.6, .6): [column(b, x, y, 0, .032, .44) for y in (-.66, -.14)]; b.box(x, -.4, .44, .12, .66, .05, 'white', bevel=.01)
    for i in range(4): b.ball(-.3 + i * .2, .34 + .02 * i, .92 + (i % 2) * .1, .05 + .015 * i, 'white', sub=2, rough=.2)

# ---------- What a god sends down ----------
def gift_stone(b):
    """One big dressed block with a chisel-worn face."""
    b.box(0, 0, 0, .46, .4, .34, 'stone2', bevel=.045); b.box(0, 0, .3, .4, .34, .06, 'white', bevel=.02); [b.box(x, -.196, .06, .02, .02, .2, 'stone', bevel=0, cut=0) for x in (-.13, 0, .13)]
def gift_jar(b):
    """A tall water jar and a basket of fish beside it."""
    b.cyl(-.13, 0, 0, .07, .06, 'brick', n=20); b.ball(-.13, 0, .19, .15, 'brick', sub=3, sz=1.15); b.cyl(-.13, 0, .32, .06, .1, 'brick', r2=.085, n=20); b.cyl(-.13, 0, .405, .07, .02, 'water', n=20, bevel=0); b.cyl(-.13, 0, .17, .152, .045, 'cream', n=24, bevel=0)
    [b.ring(-.13 + s * .115, 0, .31, .05, .014, 'brick', rx=math.pi / 2, n=14, m=6) for s in (-1, 1)]
    b.cyl(.2, 0, 0, .12, .13, 'plank', r2=.16, n=18, bevel=.01); b.ring(.2, 0, .13, .16, .017, 'wood', n=20, m=6)
    for i in range(5): a = i * 1.3; x, y = .2 + .06 * math.cos(a), .06 * math.sin(a); b.ball(x, y, .16 + i * .012, .045, ('#8fb8c9', '#b5ced6')[i % 2], sub=2, sy=2.1, sz=.7); b.ball(x, y - .1, .16 + i * .012, .024, '#7fa3b4', sub=1, sx=1.6, sz=.5)
NAMES = 'gift_stone gift_jar river_a river_b river_big river_granary river_work river_mark steppe_a steppe_b steppe_big steppe_work steppe_mark steppe_horse river_healer steppe_healer north_healer stars_healer north_a north_b north_big north_granary north_work north_mark stars_a stars_b stars_big stars_granary stars_work stars_mark coast_work coast_mark market workshop baths'.split()
PEOPLES = {n: globals()[n] for n in NAMES}
