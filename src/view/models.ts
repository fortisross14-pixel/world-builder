import * as T from 'three';
import packed from '../assets/models.bin?inline';

interface Head { name: string; v: number; i: number; off: number; stride: number; lo: [number, number, number]; sc: number; bones?: [string, number, [number, number, number]][] }
export interface Model { geo: T.BufferGeometry; bones?: Head['bones']; height: number }
const srgb = Float32Array.from({ length: 256 }, (_, i) => { const x = i / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });

/** Unpack the Blender models (see art/build.py for the layout). */
export function loadModels(): Record<string, Model> {
  const bin = atob(packed.slice(packed.indexOf(',') + 1)), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const dv = new DataView(u8.buffer), hl = dv.getUint32(0, true), base = 4 + hl;
  const heads = JSON.parse(new TextDecoder().decode(u8.subarray(4, base))) as Head[]; const out: Record<string, Model> = {};
  for (const h of heads) {
    const pos = new Float32Array(h.v * 3), nor = new Float32Array(h.v * 3), col = new Float32Array(h.v * 3), tag = new Float32Array(h.v * 2);
    const si = h.bones ? new Uint16Array(h.v * 4) : null, sw = h.bones ? new Float32Array(h.v * 4) : null; let top = 0;
    for (let k = 0; k < h.v; k++) {
      const o = base + h.off + k * h.stride;
      for (let a = 0; a < 3; a++) { pos[k * 3 + a] = dv.getUint16(o + a * 2, true) * h.sc + h.lo[a]; nor[k * 3 + a] = dv.getInt8(o + 8 + a) / 127; col[k * 3 + a] = srgb[u8[o + 12 + a]]; }
      tag[k * 2] = u8[o + 6]; tag[k * 2 + 1] = u8[o + 7]; top = Math.max(top, pos[k * 3 + 1]);
      if (si && sw) { si[k * 4] = u8[o + 16]; si[k * 4 + 1] = u8[o + 17]; sw[k * 4] = u8[o + 18] / 255; sw[k * 4 + 1] = u8[o + 19] / 255; }
    }
    const io = base + h.off + h.v * h.stride; const idx = h.v < 65536 ? new Uint16Array(h.i) : new Uint32Array(h.i);
    for (let k = 0; k < h.i; k++) idx[k] = h.v < 65536 ? dv.getUint16(io + k * 2, true) : dv.getUint32(io + k * 4, true);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('aTag', new T.BufferAttribute(tag, 2)); g.setIndex(new T.BufferAttribute(idx, 1));
    if (si && sw) { g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); }
    out[h.name] = { geo: g, bones: h.bones, height: top };
  }
  return out;
}
/** A posable copy of a rigged model. */
export function rig(m: Model, mat: T.Material): { mesh: T.SkinnedMesh; bone: Record<string, T.Bone> } {
  const list = m.bones!.map(([name]) => { const b = new T.Bone(); b.name = name; return b; }), bone: Record<string, T.Bone> = {};
  m.bones!.forEach(([name, p, at], i) => { const q = p < 0 ? [0, 0, 0] : m.bones![p][2]; list[i].position.set(at[0] - q[0], at[1] - q[1], at[2] - q[2]); if (p >= 0) list[p].add(list[i]); bone[name] = list[i]; });
  const mesh = new T.SkinnedMesh(m.geo, mat); mesh.add(list[0]); mesh.updateMatrixWorld(true); mesh.bind(new T.Skeleton(list)); mesh.frustumCulled = false; mesh.castShadow = true;
  return { mesh, bone };
}
