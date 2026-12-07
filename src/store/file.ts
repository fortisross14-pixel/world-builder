// Export / import a world as one JSON file. Big number arrays are packed as base64.
import { FORMAT_VERSION, type World } from '../core/model';

type Packed = { $t: 'f32' | 'u8' | 'i32'; b64: string };

function toB64(bytes: Uint8Array): string {
  let s = '';
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode(...bytes.subarray(i, i + CH));
  return btoa(s);
}

function fromB64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

const pack = (a: Float32Array | Uint8Array | Int32Array): Packed => ({
  $t: a instanceof Float32Array ? 'f32' : a instanceof Uint8Array ? 'u8' : 'i32',
  b64: toB64(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)),
});

function unpack(p: Packed): Float32Array | Uint8Array | Int32Array {
  const bytes = fromB64(p.b64);
  if (p.$t === 'u8') return bytes;
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  return p.$t === 'f32' ? new Float32Array(buf) : new Int32Array(buf);
}

export function worldToJson(world: World): string {
  return JSON.stringify({
    ...world,
    map: { ...world.map, elevation: pack(world.map.elevation), biome: pack(world.map.biome), province: pack(world.map.province) },
  });
}

export function worldFromJson(text: string): World {
  const raw = JSON.parse(text);
  if (raw?.format !== 'world-builder') throw new Error('This is not a World Builder file.');
  if (raw.version > FORMAT_VERSION) throw new Error('This file was made with a newer version of World Builder.');
  raw.map.elevation = unpack(raw.map.elevation);
  raw.map.biome = unpack(raw.map.biome);
  raw.map.province = unpack(raw.map.province);
  return raw as World;
}

export function downloadWorld(world: World) {
  const blob = new Blob([worldToJson(world)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${world.meta.name.replace(/[^\w\- ]+/g, '').trim() || 'world'}.world.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
