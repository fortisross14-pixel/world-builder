/**
 * Three worlds, each kept twice (the newest copy and the one before it), squeezed and stored in IndexedDB.
 * localStorage is only about 5 MB and is shared by every game on the same site, so nothing big goes there.
 * Storage may be blocked entirely, so nothing here throws.
 */
export const SLOTS = 3;
export interface Meta { name: string; color: string; followers: number; pop: number; date: string; at: number }
interface Rec { meta: Meta; gz: boolean; data: Uint8Array | string }
const DB = 'of-gods-and-men', STORE = 'worlds', OPT = 'ogam-options', OLD = ['ogam-save', 'ogam-save-old'];

let opened: Promise<IDBDatabase | null> | null = null;
function open(): Promise<IDBDatabase | null> {
  return (opened ??= new Promise((done) => {
    try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => done(r.result); r.onerror = r.onblocked = () => done(null); setTimeout(() => done(null), 15000); } catch { done(null); }
  }));
}
async function read(key: string): Promise<Rec | null> {
  // Look in both places: a world may have been kept in the small one on a day the database would not open.
  const db = await open(), spare = (): Rec | null => { try { const x = localStorage.getItem('ogam-' + key); return x ? JSON.parse(x) : null; } catch { return null; } }; if (!db) return spare();
  const newer = (a: Rec | null) => { const b = spare(); return a && b ? (b.meta.at > a.meta.at ? b : a) : (a ?? b); };
  return new Promise((done) => { try { const r = db.transaction(STORE).objectStore(STORE).get(key); r.onsuccess = () => done(newer(r.result ?? null)); r.onerror = () => done(null); } catch { done(null); } });
}
/** All or nothing: the new copy goes in and the old one moves aside in a single transaction. */
async function swap(slot: number, rec: Rec | null): Promise<boolean> {
  const db = await open(), key = `world-${slot}`, bak = key + '-old';
  if (!db) {
    // The small store keeps an older copy too, as long as there is room for both.
    const k = 'ogam-' + key, old = 'ogam-' + bak; try { if (!rec) { localStorage.removeItem(k); localStorage.removeItem(old); return true; } const was = localStorage.getItem(k), text = JSON.stringify(rec); if (was) try { localStorage.setItem(old, was); } catch { localStorage.removeItem(old); }
      try { localStorage.setItem(k, text); } catch { localStorage.removeItem(old); localStorage.setItem(k, text); } return true; } catch { return false; }
  }
  return new Promise((done) => {
    try {
      const tx = db.transaction(STORE, 'readwrite'), st = tx.objectStore(STORE); tx.oncomplete = () => { try { localStorage.removeItem('ogam-' + key); localStorage.removeItem('ogam-' + bak); } catch { /* storage blocked */ } done(true); }; tx.onerror = tx.onabort = () => done(false);
      if (!rec) { st.delete(key); st.delete(bak); return; } const r = st.get(key); r.onsuccess = () => { if (r.result) st.put(r.result, bak); st.put(rec, key); };
    } catch { done(false); }
  });
}
const squeeze = async (text: string): Promise<Uint8Array> => new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
const unsqueeze = async (d: Uint8Array): Promise<string> => new Response(new Blob([d as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'))).text();

let queue: Promise<unknown> = Promise.resolve();
/** Saves run one after another, so a slow one can never overwrite a newer one. */
export function writeSlot(slot: number, json: string, meta: Meta): Promise<boolean> {
  const job = queue.then(async () => { const db = await open(); let rec: Rec = { meta, gz: false, data: json }; if (db && 'CompressionStream' in globalThis) try { rec = { meta, gz: true, data: await squeeze(json) }; } catch { /* keep it plain */ } return swap(slot, rec); }).catch(() => false);
  queue = job; return job;
}
export function clearSlot(slot: number): Promise<boolean> { const job = queue.then(() => swap(slot, null)); queue = job; return job; }
export async function readMeta(): Promise<(Meta | null)[]> { await queue; return Promise.all(Array.from({ length: SLOTS }, async (_, i) => (await read(`world-${i}`))?.meta ?? null)); }
/** Newest copy first. */
export async function readSlot(slot: number): Promise<string[]> {
  await queue; const out: string[] = [];
  for (const k of [`world-${slot}`, `world-${slot}-old`]) { const r = await read(k); if (r) try { out.push(r.gz ? await unsqueeze(r.data as Uint8Array) : (r.data as string)); } catch { /* damaged: the other copy is still there */ } }
  return out;
}
/** Worlds saved by the first version of the game, which had one place to keep them. */
export function readLegacy(): string[] { try { return OLD.map((k) => localStorage.getItem(k)).filter((x): x is string => !!x); } catch { return []; } }
export function dropLegacy() { try { OLD.forEach((k) => localStorage.removeItem(k)); } catch { /* storage blocked */ } }
/** Ask the browser not to clear our worlds when the disk is full. */
export function keep() { try { void navigator.storage?.persist?.().catch(() => false); } catch { /* not offered */ } }

export interface Options { music: number; sfx: number; air: number; shake: number; calm: boolean; quality: number; big: boolean; clear: boolean; fav: string[] }
export const DEFAULTS: Options = { music: 0.55, sfx: 0.8, air: 0.6, shake: 1, calm: false, quality: -1, big: false, clear: false, fav: [] };
export function readOptions(): Options { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(OPT) ?? '{}') }; } catch { return { ...DEFAULTS }; } }
export function writeOptions(o: Options) { try { localStorage.setItem(OPT, JSON.stringify(o)); } catch { /* storage blocked */ } }
