// Local storage of worlds in the browser's IndexedDB. Works offline.
import type { World } from '../core/model';

export interface WorldCard {
  id: string;
  name: string;
  updated: number;
  years: [number, number];
  provinces: number;
  countries: number;
  thumb?: string;
}

const DB_NAME = 'world-builder';
let dbPromise: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore('worlds');
        req.result.createObjectStore('cards');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function run<T>(stores: string[], mode: IDBTransactionMode, fn: (tx: IDBTransaction) => IDBRequest<T> | void): Promise<T> {
  return db().then(
    (d) =>
      new Promise<T>((resolve, reject) => {
        const tx = d.transaction(stores, mode);
        const req = fn(tx);
        tx.oncomplete = () => resolve(req ? req.result : (undefined as T));
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      }),
  );
}

export function cardOf(world: World, thumb?: string): WorldCard {
  return {
    id: world.meta.id,
    name: world.meta.name,
    updated: world.meta.updated,
    years: world.meta.years,
    provinces: world.provinces.length,
    countries: world.countries.length,
    thumb,
  };
}

export async function listWorlds(): Promise<WorldCard[]> {
  const cards = await run<WorldCard[]>(['cards'], 'readonly', (tx) => tx.objectStore('cards').getAll());
  return cards.sort((a, b) => b.updated - a.updated);
}

export function loadWorld(id: string): Promise<World | undefined> {
  return run<World | undefined>(['worlds'], 'readonly', (tx) => tx.objectStore('worlds').get(id));
}

export async function saveWorld(world: World, thumb?: string): Promise<void> {
  world.meta.updated = Date.now();
  let card = cardOf(world, thumb);
  if (!thumb) {
    const old = await run<WorldCard | undefined>(['cards'], 'readonly', (tx) => tx.objectStore('cards').get(world.meta.id));
    card = { ...card, thumb: old?.thumb };
  }
  await run<void>(['worlds', 'cards'], 'readwrite', (tx) => {
    tx.objectStore('worlds').put(world, world.meta.id);
    tx.objectStore('cards').put(card, world.meta.id);
  });
}

export function deleteWorld(id: string): Promise<void> {
  return run<void>(['worlds', 'cards'], 'readwrite', (tx) => {
    tx.objectStore('worlds').delete(id);
    tx.objectStore('cards').delete(id);
  });
}
