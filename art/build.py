"""Rebuild the game's models:  python art/build.py [name ...]   (needs: pip install bpy numpy)
Models are cached as .blend files in art/.cache (open any of them in Blender) and packed into src/assets/models.bin."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import rigs
from kit import Build
from models import MODELS
from peoples import PEOPLES
MODELS.update(PEOPLES)
from holy import HOLY
MODELS.update(HOLY)
here = os.path.dirname(os.path.abspath(__file__)); tmp = os.environ.get('ART_TMP', os.path.join(here, '.cache')); os.makedirs(tmp, exist_ok=True)
args = [a for a in sys.argv[1:] if not a.startswith('-')]
for name, fn in MODELS.items():
    out = os.path.join(tmp, name + '.blend')
    if args and name not in args and os.path.exists(out): continue
    b = Build(name); fn(b); ob = b.finish(ground=name not in ('cloud', 'meteor', 'person', 'person_f', 'soldier', 'apostle', 'hand'), strength=.5 if name in ('cloud', 'person', 'person_f', 'soldier', 'apostle', 'hand', 'guardian') else .74, dist=.5 if 'person' in name or name in ('soldier', 'apostle') or name in ('mule', 'wolf', 'caravan', 'cart', 'field') else 1.1)
    if name in rigs.BONES: json.dump([[b[0], b[1], list(b[2])] for b in rigs.BONES[name]], open(os.path.join(tmp, name + '.bones.json'), 'w'))
    bpy.ops.wm.save_as_mainfile(filepath=out); print('MODEL', name, len(ob.data.vertices), 'verts', flush=True)

# Pack everything small: 16 bytes a vertex (20 when rigged), then 16-bit triangles.
import struct
import numpy as np
head, blob = [], b''
for name in MODELS:
    bpy.ops.wm.open_mainfile(filepath=os.path.join(tmp, name + '.blend')); ob = bpy.data.objects[name]; me = ob.data; me.calc_loop_triangles(); n = len(me.loops)
    get = lambda col, attr, k, t=np.float32: (lambda a: (col.foreach_get(attr, a), a.reshape(-1, k) if k > 1 else a)[1])(np.empty(len(col) * k, t))
    vi = get(me.loops, 'vertex_index', 1, np.int32); co = get(me.vertices, 'co', 3)[vi]; no = get(me.corner_normals, 'vector', 3); uv = get(me.uv_layers[0].data, 'uv', 2); rgb = get(me.color_attributes['Color'].data, 'color_srgb', 4)
    co = np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1); no = np.stack([no[:, 0], no[:, 2], -no[:, 1]], 1)
    # Same corner, same normal: share one shade, so the baked light has no speckle and vertices can be merged.
    _, grp = np.unique(np.column_stack([vi, np.round(no * 6), np.floor(uv * 8)]).astype(np.int32), axis=0, return_inverse=True); grp = grp.ravel(); cnt = np.bincount(grp)
    rgb = np.stack([np.bincount(grp, rgb[:, k]) / cnt for k in range(3)], 1)[grp]; no = np.stack([np.bincount(grp, no[:, k]) / cnt for k in range(3)], 1)[grp]; no /= np.maximum(np.linalg.norm(no, axis=1, keepdims=True), 1e-6)
    lo = co.min(0); sc = float((co.max(0) - lo).max()) / 65535; side = os.path.join(tmp, name + '.bones.json'); rig = json.load(open(side)) if os.path.exists(side) else None
    rec = np.zeros(n, dtype=[('p', '<u2', 3), ('code', 'u1'), ('part', 'u1'), ('n', 'i1', 4), ('c', 'u1', 4)] + ([('b', 'u1', 2), ('w', 'u1', 2)] if rig else []))
    rec['p'] = np.round((co - lo) / sc); rec['code'] = np.floor(uv[:, 0] * 8); rec['part'] = np.floor((1 - uv[:, 1]) * 8); rec['n'][:, :3] = np.round(no * 127); rec['c'][:, :3] = np.round(np.clip(rgb[:, :3], 0, 1) * 255)
    if rig:
        idx = [r[0] for r in rig]; gi = {g.index: idx.index(g.name) for g in ob.vertex_groups if g.name in idx}; bb = np.zeros((len(me.vertices), 4), np.uint8)
        for v in me.vertices:
            g = sorted(((q.weight, gi[q.group]) for q in v.groups if q.group in gi), reverse=True)[:2] or [(1, 0)]; t = sum(q[0] for q in g) or 1; g += [(0, 0)] * (2 - len(g)); w0 = round(g[0][0] / t * 255); bb[v.index] = (g[0][1], g[1][1], w0, 255 - w0)
        rec['b'] = bb[vi, :2]; rec['w'] = bb[vi, 2:]
    u, inv = np.unique(rec.view((np.void, rec.itemsize)), return_inverse=True); tri = get(me.loop_triangles, 'loops', 3, np.int32); ix = inv.ravel()[tri].astype('<u2' if len(u) < 65536 else '<u4').ravel()
    payload = u.tobytes() + ix.tobytes(); payload += b'\0' * (-len(payload) % 4)
    head.append(dict(name=name, v=len(u), i=len(ix), off=len(blob), stride=rec.itemsize, lo=[round(float(x), 5) for x in lo], sc=sc, **({'bones': [[b[0], b[1], [round(b[2][0], 4), round(b[2][2], 4), round(-b[2][1], 4)]] for b in rig]} if rig else {}))); blob += payload
h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
dest = os.path.join(here, '..', 'src', 'assets'); os.makedirs(dest, exist_ok=True); open(os.path.join(dest, 'models.bin'), 'wb').write(struct.pack('<I', len(h)) + h + blob)
print('PACKED', sum(q['v'] for q in head), 'vertices,', (len(h) + len(blob)) // 1024, 'KB')
