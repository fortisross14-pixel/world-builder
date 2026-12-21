"""Small modelling kit on top of Blender: bevelled toy-like parts, painted per face, with baked contact shadow."""
import bpy, bmesh, math
from mathutils import Vector, Matrix, noise

# What a face means to the game's shader. Stored in the UV map's u.
PLAIN, WINDOW, GOD, TINT, LIGHT, LEAF, SKIN, HAIR = range(8)

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

PAL = dict(wall='#f4ecdf', white='#fbf8f2', brick='#c9694a', roof='#b5513c', slate='#4a5568', dark='#2f3644', glass='#7fb4d1',
           wood='#a9744a', plank='#c99a63', stone='#cfc8ba', stone2='#a9a395', leaf='#5fa64b', leaf2='#3f8a4c', pine='#2f6f56', palm='#6bb04c',
           bark='#7a5338', soil='#7d5a3f', metal='#b9c2cc', steel='#7b8794', gold='#f0b63a', teal='#2f9c95', cream='#ffe9c4', red='#e0533f',
           yellow='#f2c14e', concrete='#d8d5cd', rubber='#23262e', skin='#e7b48f', water='#58b9d8')

class Build:
    def __init__(self, name):
        self.name = name; self.parts = []
        bpy.ops.wm.read_factory_settings(use_empty=True)

    def add(self, bm, color, code=PLAIN, bevel=0.02, seg=2, part=0, smooth=True, cut=0.42):
        me = bpy.data.meshes.new('p'); bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(ob)
        bpy.context.view_layer.objects.active = ob; ob.select_set(True)
        if bevel:
            m = ob.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(35); m.use_clamp_overlap = True
            bpy.ops.object.modifier_apply(modifier='b')
        b2 = bmesh.new(); b2.from_mesh(me)
        for _ in range(4):
            es = [e for e in b2.edges if e.calc_length() > cut]
            if not cut or not es: break
            bmesh.ops.subdivide_edges(b2, edges=es, cuts=1, use_grid_fill=True)
        bmesh.ops.triangulate(b2, faces=[f for f in b2.faces if len(f.verts) > 4])
        b2.to_mesh(me); b2.free()
        for p in me.polygons: p.use_smooth = smooth
        rgb = lin(PAL.get(color, color)); col = me.color_attributes.new('Base', 'FLOAT_COLOR', 'CORNER')
        for i in range(len(col.data)): col.data[i].color = (*rgb, 1)
        uv = me.uv_layers.new(name='UVMap')
        for l in uv.data: l.uv = ((code + 0.5) / 8, 1 - (part + 0.5) / 8)
        if bevel and smooth:
            m = ob.modifiers.new('w', 'WEIGHTED_NORMAL'); m.weight = 100; m.keep_sharp = True; bpy.ops.object.modifier_apply(modifier='w')
        ob.select_set(False); self.parts.append(ob); return ob

    def box(self, x, y, z, w, d, h, color, code=PLAIN, bevel=0.025, rz=0, rx=0, ry=0, taper=1.0, **k):
        """Centre x,y; z is the base."""
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            t = taper if v.co.z > 0 else 1; v.co = Vector((v.co.x * w * t, v.co.y * d * t, v.co.z * h))
        bm.transform(Matrix.Translation((x, y, z + h / 2)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X'))
        return self.add(bm, color, code, min(bevel, w * .3, d * .3, h * .3), **k)

    def cyl(self, x, y, z, r, h, color, code=PLAIN, r2=None, n=20, bevel=0.015, rx=0, ry=0, **k):
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h)
        bm.transform(Matrix.Translation((x, y, z + h / 2)) @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X'))
        return self.add(bm, color, code, min(bevel, r * .4, h * .3), **k)

    def ball(self, x, y, z, r, color, code=PLAIN, sx=1, sy=1, sz=1, sub=2, rough=0, seed=0, flat=False, **k):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
        for v in bm.verts:
            if rough: v.co *= 1 + rough * noise.noise(v.co / r * 1.3 + Vector((seed * 3.1, 0, 0)))
            v.co = Vector((v.co.x * sx + x, v.co.y * sy + y, v.co.z * sz + z))
        return self.add(bm, color, code, 0, smooth=not flat, cut=0, **k)

    def gable(self, x, y, z, w, d, h, color, over=0.08, thick=0.05, code=PLAIN, axis='x'):
        """Pitched roof with its ridge along x."""
        a = math.atan2(h, d / 2); L = math.hypot(h, d / 2) + over
        for s in (-1, 1):
            bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
            for v in bm.verts: v.co = Vector((v.co.x * (w + over * 2), v.co.y * L, v.co.z * thick))
            M = Matrix.Translation((0, 0, h)) @ Matrix.Rotation(-a * s, 4, 'X') @ Matrix.Translation((0, s * L / 2, thick / 2))
            if axis == 'y': M = Matrix.Rotation(math.pi / 2, 4, 'Z') @ M
            bm.transform(Matrix.Translation((x, y, z)) @ M); self.add(bm, color, code, 0.015)
    def prism(self, x, y, z, w, d, h, color, code=PLAIN, axis='x'):
        bm = bmesh.new(); q = [(-w/2,-d/2,0),(-w/2,d/2,0),(-w/2,0,h),(w/2,-d/2,0),(w/2,d/2,0),(w/2,0,h)]
        v = [bm.verts.new(p) for p in q]
        for f in ((0,2,1),(3,4,5),(0,1,4,3),(0,3,5,2),(1,2,5,4)): bm.faces.new([v[i] for i in f])
        M = Matrix.Translation((x, y, z)); 
        if axis == 'y': M = M @ Matrix.Rotation(math.pi / 2, 4, 'Z')
        bm.transform(M); return self.add(bm, color, code, 0.01)

    def ring(self, x, y, z, R, r, color, code=PLAIN, n=40, m=10, rx=0, **k):
        bm = bmesh.new(); rows = []
        for i in range(n):
            a = i / n * math.tau; rows.append([bm.verts.new(((R + r * math.cos(b / m * math.tau)) * math.cos(a), (R + r * math.cos(b / m * math.tau)) * math.sin(a), r * math.sin(b / m * math.tau))) for b in range(m)])
        for i in range(n):
            for j in range(m): bm.faces.new((rows[i][j], rows[(i+1) % n][j], rows[(i+1) % n][(j+1) % m], rows[i][(j+1) % m]))
        bm.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(rx, 4, 'X')); return self.add(bm, color, code, 0, cut=0, **k)

    def window(self, x, y, z, w, h, side='s', frame='white', code=WINDOW):
        """A framed pane proud of the wall. side: n s e w; front of a building is south (-y)."""
        t = 0.02
        if side in 'ns':
            s = -1 if side == 's' else 1; self.box(x, y + s * t * .3, z - .02, w + .05, t, h + .045, frame, bevel=.006, cut=0); self.box(x, y + s * t, z, w, t, h, 'glass', code, bevel=.004, cut=0)
        else:
            s = 1 if side == 'e' else -1; self.box(x + s * t * .3, y, z - .02, t, w + .05, h + .045, frame, bevel=.006, cut=0); self.box(x + s * t, y, z, t, w, h, 'glass', code, bevel=.004, cut=0)

    def bush(self, x, y, r, color='leaf', z=0): self.ball(x, y, z + r * .6, r, color, LEAF, sz=.85, sub=2, rough=.35, seed=x * 7 + y)

    def finish(self, ground=True, strength=0.72, dist=1.1):
        """Join, bake contact shadow into the paint, and leave one mesh called self.name."""
        bpy.ops.object.select_all(action='DESELECT')
        for o in self.parts: o.select_set(True)
        bpy.context.view_layer.objects.active = self.parts[0]
        if len(self.parts) > 1: bpy.ops.object.join()
        ob = bpy.context.view_layer.objects.active; ob.name = ob.data.name = self.name; me = ob.data
        sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.device = 'CPU'
        w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = dist
        fl = None
        if ground: bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, -0.001)); fl = bpy.context.object
        ao = me.color_attributes.new('AO', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = ao
        bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
        bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        if fl: bpy.data.objects.remove(fl)
        n = len(me.loops); import numpy as np
        a = np.empty(n * 4, np.float32); b = np.empty(n * 4, np.float32); me.color_attributes['AO'].data.foreach_get('color', a); me.color_attributes['Base'].data.foreach_get('color', b)
        k = np.clip(a.reshape(-1, 4)[:, 0], 0, 1) ** .9; c = b.reshape(-1, 4)
        # Shadow leans cool, so shaded paint stays colourful rather than grey.
        sh = np.stack([k * strength + 1 - strength, k * strength * .96 + 1 - strength * .96, k * strength * .84 + 1 - strength * .84], 1)
        out = np.ones((n, 4), np.float32); out[:, :3] = c[:, :3] * sh
        for nme in ('AO', 'Base'): me.color_attributes.remove(me.color_attributes[nme])
        col = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER'); 
        srgb = np.where(out <= .0031308, out * 12.92, 1.055 * np.power(np.maximum(out, 1e-6), 1 / 2.4) - .055); srgb[:, 3] = 1
        col.data.foreach_set('color_srgb', srgb.astype(np.float32).ravel()); me.color_attributes.active_color = col
        mat = bpy.data.materials.new('paint'); 
        nt = mat.node_tree; vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'; bs = next(q for q in nt.nodes if q.type == 'BSDF_PRINCIPLED'); nt.links.new(vc.outputs['Color'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .65
        me.materials.clear(); me.materials.append(mat)
        for p in me.polygons: p.material_index = 0
        return ob
