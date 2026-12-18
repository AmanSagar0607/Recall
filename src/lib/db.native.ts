import * as SQLite from 'expo-sqlite';
import type { Collection, Db } from './db-types';

const COLLECTIONS: Collection[] = ['banks', 'attempts', 'bookmarks', 'settings', 'focusSessions'];
let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function open() {
  dbPromise ??= (async () => {
    const db = await SQLite.openDatabaseAsync('recall.db');
    // CREATE TABLE IF NOT EXISTS doubles as the migration: new tables (focusSessions) appear, existing rows stay.
    await db.execAsync(
      'PRAGMA journal_mode = WAL;' +
        COLLECTIONS.map((c) => `CREATE TABLE IF NOT EXISTS ${c} (id TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL);`).join(''),
    );
    return db;
  })();
  return dbPromise;
}

export const db: Db = {
  engine: 'SQLite',
  async all<T>(collection: Collection) {
    const rows = await (await open()).getAllAsync<{ data: string }>(`SELECT data FROM ${collection}`);
    return rows.map((row) => JSON.parse(row.data) as T);
  },
  async put(collection, id, value) {
    await (await open()).runAsync(`INSERT OR REPLACE INTO ${collection} (id, data) VALUES (?, ?)`, id, JSON.stringify(value));
  },
  async remove(collection, id) {
    await (await open()).runAsync(`DELETE FROM ${collection} WHERE id = ?`, id);
  },
  async clear() {
    await (await open()).execAsync(COLLECTIONS.map((c) => `DELETE FROM ${c};`).join(''));
  },
};
