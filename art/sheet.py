"""Contact sheet of the models:  python art/sheet.py out.png name name ..."""
import bpy, sys, os, math
from mathutils import Vector
here = os.path.dirname(os.path.abspath(__file__)); out, names = sys.argv[1], sys.argv[2:]
bpy.ops.wm.read_factory_settings(use_empty=True); 
for n in names:
    with bpy.data.libraries.load(os.path.join(os.environ.get('ART_TMP', os.path.join(here, '.cache')), n + '.blend')) as (src, dst): dst.objects = [n]
    bpy.context.collection.objects.link(dst.objects[0])
sc = bpy.context.scene; keep = [bpy.data.objects[n] for n in names]
for o in list(bpy.data.objects):
    if o not in keep: bpy.data.objects.remove(o)
cols = math.ceil(math.sqrt(len(keep) * 1.7)); 
GODC = (.95, .62, .1)
import numpy as np
for i, o in enumerate(keep):
    s = 1.9 / max(o.dimensions); o.scale = (s, s, s); o.location = ((i % cols) * 2.5, -(i // cols) * 3.0, 0)
    m = bpy.data.materials.new(o.name); nt = m.node_tree; bs = next(q for q in nt.nodes if q.type == 'BSDF_PRINCIPLED'); vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = o.data.color_attributes[0].name; nt.links.new(vc.outputs[0], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .6
    # Preview the shader codes: god paint in gold, tint in a soft colour.
    uv = o.data.uv_layers[0].data; col = o.data.color_attributes[0]
    if col.domain == 'CORNER' or len(col.data) == len(uv):
        for k, l in enumerate(uv):
            c = int(l.uv[0] * 8); t = {2: GODC, 3: ((.85, .5, .35), (.95, .75, .45), (.5, .7, .8), (.9, .85, .75))[i % 4], 6: (.75, .45, .3), 7: (.12, .07, .05)}.get(c)
            if t: q = col.data[k].color; col.data[k].color = (q[0] * t[0], q[1] * t[1], q[2] * t[2], 1)
    else:
        code = {}
        for l, u in zip(o.data.loops, uv): code[l.vertex_index] = int(u.uv[0] * 8)
        for k, c in code.items():
            t = {2: GODC, 3: ((.85, .5, .35), (.95, .75, .45), (.5, .7, .8), (.9, .85, .75))[i % 4], 6: (.75, .45, .3), 7: (.12, .07, .05)}.get(c)
            if t: q = col.data[k].color; col.data[k].color = (q[0] * t[0], q[1] * t[1], q[2] * t[2], 1)
    o.data.materials.clear(); o.data.materials.append(m)
rows = math.ceil(len(keep) / cols); cx, cy = (cols - 1) * 1.25, -(rows - 1) * 1.5
bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -.12)); g = bpy.data.materials.new('g'); next(q for q in g.node_tree.nodes if q.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (.35, .5, .45, 1); bpy.context.object.data.materials.append(g)
su = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); su.data.energy = 3.2; su.data.angle = .1; su.rotation_euler = (.75, .3, .5); sc.collection.objects.link(su)
w = bpy.data.worlds.new('w'); sc.world = w; next(q for q in w.node_tree.nodes if q.type == 'BACKGROUND').inputs[0].default_value = (.6, .75, .95, 1); next(q for q in w.node_tree.nodes if q.type == 'BACKGROUND').inputs[1].default_value = .7
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(cols * 2.6, rows * 4.2)
d = Vector((-.45, -1, .85)).normalized(); cam.location = Vector((cx, cy, .5)) + d * 40; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
sc.render.engine = 'CYCLES'; sc.cycles.samples = 40; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x = 1500; sc.render.resolution_y = int(1500 * min(1, rows * 3.0 / (cols * 2.6)) + 60); sc.render.filepath = out; bpy.ops.render.render(write_still=True)
