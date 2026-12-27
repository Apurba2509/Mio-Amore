/** Browser database: IndexedDB with the same shape as the phone one. */
import type { Db, Row } from './store';

const done = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });

export class PhoneDb implements Db {
  private db?: IDBDatabase;

  async open(name: string) {
    this.db?.close();
    const req = indexedDB.open(`mio-${name}`, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('docs', { keyPath: 'id' });
    this.db = await done(req);
  }

  private os(mode: IDBTransactionMode) {
    return this.db!.transaction('docs', mode).objectStore('docs');
  }

  async load() {
    return done(this.os('readonly').getAll()) as Promise<Row[]>;
  }

  async save(rows: Row[]) {
    const os = this.os('readwrite');
    await Promise.all(rows.map((r) => done(os.put(r))));
  }

  async remove(ids: string[]) {
    const os = this.os('readwrite');
    await Promise.all(ids.map((id) => done(os.delete(id))));
  }

  async wipe() {
    await done(this.os('readwrite').clear());
  }

  async forget(name: string) {
    await done(indexedDB.deleteDatabase(`mio-${name}`));
  }
}
