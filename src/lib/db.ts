// Web implementation (IndexedDB). Native uses db.native.ts (SQLite).
import type { Collection, Db } from './db-types';

const COLLECTIONS: Collection[] = ['banks', 'attempts', 'bookmarks', 'settings', 'focusSessions'];
let dbPromise: Promise<IDBDatabase> | null = null;

function open() {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('recall', 2) // v2 adds focusSessions; the upgrade only creates missing stores, so v1 data is kept;
    request.onupgradeneeded = () => {
      for (const c of COLLECTIONS) if (!request.result.objectStoreNames.contains(c)) request.result.createObjectStore(c);
    };
    // Another tab still has the older version open: it closes on 'versionchange' (below) once it runs this code.
    request.onblocked = () => reject(new Error('Recall is open in another tab with older storage. Close or reload the other tab, then reload this one.'));
    request.onsuccess = () => {
      const database = request.result;
      // A newer version of the app wants to upgrade storage: step aside and reload into the new version.
      database.onversionchange = () => {
        database.close();
        dbPromise = null;
        if (typeof location !== 'undefined') location.reload();
      };
      resolve(database);
    };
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
