export type Collection = 'banks' | 'attempts' | 'bookmarks' | 'settings' | 'focusSessions';

/** Minimal persistence interface shared by SQLite (native) and IndexedDB (web). */
export type Db = {
  engine: string;
  all<T>(collection: Collection): Promise<T[]>;
  put(collection: Collection, id: string, value: unknown): Promise<void>;
  remove(collection: Collection, id: string): Promise<void>;
  clear(): Promise<void>;
};
