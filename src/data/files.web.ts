import type { Files } from './blobs';

const urls = new Map<string, string>();
let opening: Promise<IDBDatabase> | undefined;
const db = () =>
  (opening ??= new Promise((ok, no) => {
    const r = indexedDB.open('mio-files', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('f');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  }));
const run = async <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) => {
  const s = (await db()).transaction('f', mode).objectStore('f');
  return new Promise<T>((ok, no) => {
    const r = f(s);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
};
const TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', m4a: 'audio/mp4', webm: 'audio/webm', mp4: 'video/mp4', wav: 'audio/wav' };

export const files: Files = {
  has: async (id) => urls.has(id) || (await run('readonly', (s) => s.count(id))) > 0,
  size: async (id) => (await run<Uint8Array | undefined>('readonly', (s) => s.get(id)))?.length ?? 0,
  write: async (id, b) => void (await run('readwrite', (s) => s.put(b, id))),
  read: (id) => run<Uint8Array>('readonly', (s) => s.get(id)),
  remove: async (id) => {
    const u = urls.get(id);
    if (u) URL.revokeObjectURL(u);
    urls.delete(id);
    await run('readwrite', (s) => s.delete(id));
  },
  clear: async () => {
    urls.forEach((u) => URL.revokeObjectURL(u));
    urls.clear();
    await run('readwrite', (s) => s.clear());
  },
  uri: async (id) => {
    let u = urls.get(id);
    if (!u) {
      const b = await run<Uint8Array<ArrayBuffer>>('readonly', (s) => s.get(id));
      u = URL.createObjectURL(new Blob([b], { type: TYPES[id.split('_').pop() ?? ''] ?? 'application/octet-stream' }));
      urls.set(id, u);
    }
    return u;
  },
};

export const bytesOf = async (uri: string) => new Uint8Array(await (await fetch(uri)).arrayBuffer());
