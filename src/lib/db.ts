// Web implementation (IndexedDB). Native uses db.native.ts (SQLite).
import type { Collection, Db } from './db-types';

const COLLECTIONS: Collection[] = ['banks', 'attempts', 'bookmarks', 'settings'];
let dbPromise: Promise<IDBDatabase> | null = null;

function open() {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('recall', 1);
    request.onupgradeneeded = () => {
      for (const c of COLLECTIONS) if (!request.result.objectStoreNames.contains(c)) request.result.createObjectStore(c);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

async function run<T>(collection: Collection, mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>) {
  const database = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = database.transaction(collection, mode);
    const request = fn(tx.objectStore(collection));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error);
  });
}

export const db: Db = {
  engine: 'IndexedDB',
  async all<T>(collection: Collection) {
    return (await run(collection, 'readonly', (s) => s.getAll())) as T[];
  },
  async put(collection, id, value) {
    await run(collection, 'readwrite', (s) => s.put(value, id));
  },
  async remove(collection, id) {
    await run(collection, 'readwrite', (s) => s.delete(id));
  },
  async clear() {
    for (const c of COLLECTIONS) await run(c, 'readwrite', (s) => s.clear());
  },
};
