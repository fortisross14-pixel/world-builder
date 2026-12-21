"""The two characters with bones: the god's hand, and the Guardian. Bodies are fused from round forms, then smoothed."""
import math
from kit import *

BONES = {}  # name -> [(bone, parent index, joint position)]

def fuse(b, forms, voxel, smooth, paint, weight, cut_tris=None):
    """forms: (p, q, r0, r1) tapered capsules. paint(co)->colour name, weight(co)->{bone: w}."""
    bm = bmesh.new()
    for p, q, r0, r1 in forms:
        p, q = Vector(p), Vector(q); n = max(1, int((q - p).length / (min(r0, r1) * .3)))
        for i in range(n + 1):
            t = i / n; m = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r0 + (r1 - r0) * t); bmesh.ops.translate(bm, verts=m['verts'], vec=p.lerp(q, t))
    ob = b.add(bm, 'white', PLAIN, 0, cut=0); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    m = ob.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m.use_smooth_shade = True; bpy.ops.object.modifier_apply(modifier='r')
    m = ob.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = smooth; bpy.ops.object.modifier_apply(modifier='s')
    if cut_tris: m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, cut_tris / (len(ob.data.polygons) * 2)); bpy.ops.object.modifier_apply(modifier='d')
    me = ob.data
    for n in ('Base',):
        if n in me.color_attributes: me.color_attributes.remove(me.color_attributes[n])
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    col = me.color_attributes.new('Base', 'FLOAT_COLOR', 'CORNER'); uv = me.uv_layers.new(name='UVMap')
    for p in me.polygons: p.use_smooth = True
    for i, l in enumerate(me.loops): c = paint(me.vertices[l.vertex_index].co); col.data[i].color = (*lin(PAL.get(c, c)), 1); uv.data[i].uv = (.5 / 8, 1 - .5 / 8)
    gs = {}
    for v in me.vertices:
        for k, w in weight(v.co).items(): gs.setdefault(k, ob.vertex_groups.new(name=k) if k not in gs else gs[k]).add([v.index], w, 'REPLACE')
    ob.select_set(False); return ob
def bind(ob, bone): ob.vertex_groups.new(name=bone).add(list(range(len(ob.data.vertices))), 1, 'REPLACE')
def seg(co, p, q):
    p, q = Vector(p), Vector(q); d = q - p; t = max(0, min(1, (co - p).dot(d) / max(1e-9, d.length_squared))); return (co - (p + d * t)).length
def blend(co, segs, power=5):
    ds = sorted((seg(co, p, q) - r, k) for k, p, q, r in segs)[:2]; w = [(1 / max(.012, d + .06) ** power, k) for d, k in ds]; t = sum(x for x, _ in w); return {k: x / t for x, k in w}

def hand(b):
    F = [(-.37, .30, .60, .118), (-.125, .40, .70, .124), (.125, .37, .65, .12), (.35, .24, .50, .105)]
    joints = [('wrist', -1, (0, -.55, 0))]; segs = [('wrist', (0, -.9, 0), (0, -.45, 0), .2), ('wrist', (-.2, -.3, 0), (-.25, .2, 0), .2), ('wrist', (0, -.3, 0), (0, .25, 0), .2), ('wrist', (.2, -.3, 0), (.24, .12, 0), .2)]
    forms = [((-.02, -.95, 0), (0, -.5, 0), .19, .2), ((-.2, -.32, 0), (-.29, .22, .02), .21, .165), ((0, -.4, .01), (-.08, .28, .04), .23, .17), ((.12, -.32, 0), (.16, .24, .03), .21, .165), ((.24, -.25, -.02), (.32, .12, 0), .18, .15), ((-.12, .22, .03), (.12, .22, .03), .16, .16), ((-.24, -.36, -.06), (-.38, -.08, -.08), .17, .16)]
    nails = []
    for i, (x, y, L, r) in enumerate(F):
        spread = (x + .02) * .24; p = Vector((x, y, .03)); par = 0
        for j, (f, dz) in enumerate(((.46, -.02), (.31, -.05), (.23, -.06))):
            d = Vector((math.sin(spread), math.cos(spread), dz)).normalized() * L * f; q = p + d; joints.append((f'f{i}{j}', par, tuple(p))); par = len(joints) - 1
            r0, r1 = r * (1 - j * .06), r * (1 - (j + 1) * .06); forms.append((tuple(p), tuple(q), r0, r1)); segs.append((f'f{i}{j}', tuple(p), tuple(q), r0)); p = q
        nails.append((p + Vector((0, r * .25, r * .62)), r))
    p, par = Vector((-.36, -.16, -.06)), 0
    for j, d in enumerate(((-.22, .22, -.03), (-.13, .21, -.02), (-.05, .17, -.01))):
        q = p + Vector(d); joints.append((f't{j}', par, tuple(p))); par = len(joints) - 1; r0, r1 = (.155, .135, .12)[j], (.135, .12, .105)[j]; forms.append((tuple(p), tuple(q), r0, r1)); segs.append((f't{j}', tuple(p), tuple(q), r0)); p = q
    nails.append((p + Vector((-.02, .02, .075)), .12)); BONES['hand'] = joints
    def paint(co):
        for n, r in nails:
            d = co - n
            if (d.x / (r * .62)) ** 2 + (d.y / (r * .85)) ** 2 + (d.z / (r * .6)) ** 2 < 1: return '#ffd9c6'
        return '#fff1e4'
    fuse(b, forms, .03, 7, paint, lambda co: blend(co, segs), 9000)
    for o in (b.ring(0, -.82, 0, .235, .07, 'white', GOD, n=36, m=12, rx=math.pi / 2), b.ring(0, -.72, 0, .222, .022, 'gold', LIGHT, n=36, m=8, rx=math.pi / 2), b.cyl(0, -.98, -.13, .3, .26, 'white', GOD, r2=.235, n=36, rx=-math.pi / 2, bevel=.02)): bind(o, 'wrist')

def guardian(b):
    J = [('root', -1, (0, 0, .7)), ('spine', 0, (0, .02, 1.0)), ('head', 1, (0, -.02, 1.62))]
    for s, n in ((-1, 'L'), (1, 'R')): J += [('arm' + n, 1, (.5 * s, .02, 1.42)), ('fore' + n, len(J), (.82 * s, 0, 1.05)), ('leg' + n, 0, (.32 * s, .02, .62)), ('foot' + n, len(J) + 2, (.36 * s, .02, .34))]
    J.append(('tail', 0, (0, .5, .62))); BONES['guardian'] = J
    forms = [((0, -.02, .72), (0, 0, 1.0), .6, .58), ((0, 0, 1.0), (0, 0, 1.4), .56, .43), ((0, -.05, 1.9), (0, -.08, 1.98), .47, .46), ((0, -.4, 1.82), (0, -.47, 1.82), .23, .2), ((-.2, -.3, 1.8), (.2, -.3, 1.8), .2, .2), ((0, .5, .62), (0, .78, .78), .2, .13)]
    segs = [('root', (0, 0, .55), (0, 0, .8), .58), ('spine', (0, 0, 1.0), (0, 0, 1.45), .5), ('head', (0, -.05, 1.85), (0, -.1, 2.1), .46), ('tail', (0, .5, .62), (0, .8, .78), .18)]
    for s, n in ((-1, 'L'), (1, 'R')):
        A, E, H = (.46 * s, .02, 1.4), (.82 * s, -.02, 1.05), (.95 * s, -.16, .68); K, T = (.34 * s, .02, .6), (.37 * s, 0, .3)
        forms += [(A, E, .2, .19), (E, H, .19, .24), (K, T, .28, .24), (T, (.38 * s, -.18, .17), .22, .2), ((.36 * s, .02, 2.28), (.44 * s, .03, 2.4), .16, .13)]
        forms += [((H[0] + dx * s, H[1] - .12, H[2] - .16), (H[0] + dx * s, H[1] - .15, H[2] - .2), .085, .075) for dx in (-.13, 0, .13)]
        segs += [('arm' + n, A, E, .2), ('fore' + n, E, (H[0], H[1] - .1, H[2] - .15), .2), ('leg' + n, K, T, .26), ('foot' + n, T, (.38 * s, -.22, .15), .2)]
    def paint(co):
        if (co.x / .42) ** 2 + ((co.z - .92) / .52) ** 2 < 1 and co.y < -.2: return '#f6ead2'
        if (co.x / .3) ** 2 + ((co.z - 1.8) / .2) ** 2 < 1 and co.y < -.42: return '#f6ead2'
        if co.z < .1 or (abs(co.x) > .72 and co.z < .56): return '#5a5f8f'
        for s in (-1, 1):
            if ((co.x - .42 * s) / .09) ** 2 + ((co.z - 2.36) / .12) ** 2 < 1 and co.y < 0: return '#f2b8ae'
        return '#8590c8'
    fuse(b, forms, .045, 6, paint, lambda co: blend(co, segs, 4), 14000); hd = []
    for s in (-1, 1):
        hd += [b.ball(.19 * s, -.47, 2.06, .062, 'rubber', sub=2), b.ball(.205 * s, -.522, 2.085, .02, 'white', LIGHT, sub=1), b.ball(.3 * s, -.42, 1.88, .07, '#f0a29b', sy=.4, sub=2)]
        # Antlers: a tree growing.
        import models
        P = [Vector((.2 * s, .04, 2.34)), Vector((.32 * s, .1, 2.62)), Vector((.5 * s, .1, 2.84)), Vector((.56 * s, .06, 3.1))]
        for i in range(3): models.beam(b, P[i], P[i + 1], .045 - i * .01, 'bark'); hd.append(b.parts[-1]); hd.append(b.ball(*P[i + 1], .045 - i * .009, 'bark', sub=1))
        for p, q in ((P[1], Vector((.18 * s, .05, 2.88))), (P[2], Vector((.74 * s, .08, 2.98)))): models.beam(b, p, q, .026, 'bark'); hd.append(b.parts[-1]); hd.append(b.ball(*q, .085, 'leaf', LEAF, rough=.4, seed=q.x, sub=2))
        hd += [b.ball(*P[3], .11, 'leaf', LEAF, rough=.4, seed=s, sub=2), b.ball(.62 * s, .02, 3.16, .045, '#ffc9d6', sub=1), b.ball(.15 * s, 0, 2.94, .04, '#ffc9d6', sub=1)]
    hd.append(b.ball(0, -.665, 1.9, .075, 'rubber', sx=1.25, sz=.8, sub=2))
    for o in hd: bind(o, 'head')
    for i, (x, y, z, r) in enumerate(((0, .4, 1.5, .24), (-.3, .28, 1.55, .19), (.3, .28, 1.55, .19), (-.14, .5, 1.25, .2), (.18, .52, 1.2, .18), (0, .56, .98, .16))): bind(b.ball(x, y, z, r, ('leaf', 'leaf2')[i % 2], LEAF, rough=.4, seed=i, sub=2, sy=.7), 'spine')
    bind(b.ring(0, -.02, 1.55, .4, .05, 'white', GOD, n=36, m=10), 'spine'); bind(b.ball(0, -.44, 1.5, .09, 'gold', LIGHT, sub=2), 'spine')
