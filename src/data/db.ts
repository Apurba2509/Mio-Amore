/** Phone database: one SQLite file per account. */
import * as SQLite from 'expo-sqlite';

import type { Db, Row } from './store';

const fileOf = (name: string) => `${name.replace(/[^\w-]/g, '_')}.db`;

export class PhoneDb implements Db {
  private db?: SQLite.SQLiteDatabase;

  async open(name: string) {
    await this.db?.closeAsync();
    this.db = await SQLite.openDatabaseAsync(fileOf(name));
    await this.db.execAsync('PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS docs (id TEXT PRIMARY KEY NOT NULL, j TEXT NOT NULL, dirty INTEGER NOT NULL DEFAULT 0);');
  }

  async load() {
    return (await this.db?.getAllAsync<Row>('SELECT id, j, dirty FROM docs')) ?? [];
  }

  async save(rows: Row[]) {
    const db = this.db;
    if (!db) return;
    await db.withTransactionAsync(async () => {
      const st = await db.prepareAsync('INSERT INTO docs (id, j, dirty) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET j = excluded.j, dirty = excluded.dirty');
      try {
        for (const r of rows) await st.executeAsync([r.id, r.j, r.dirty]);
      } finally {
        await st.finalizeAsync();
      }
    });
  }

  async wipe() {
    await this.db?.execAsync('DELETE FROM docs');
  }

  async forget(name: string) {
    await SQLite.deleteDatabaseAsync(fileOf(name));
  }
}
