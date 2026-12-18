import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { db } from './db';
import { sampleBank } from './sample';
import { defaultSettings, type Attempt, type QuestionBank, type Settings } from './types';

type Bookmark = { id: string; bankId: string };

type Store = {
  ready: boolean;
  error: string | null;
  engine: string;
  banks: QuestionBank[];
  attempts: Attempt[];
  bookmarks: Set<string>;
  settings: Settings;
  saveBank(bank: QuestionBank): Promise<void>;
  deleteBank(id: string): Promise<void>;
  addAttempt(attempt: Attempt): Promise<void>;
  clearHistory(): Promise<void>;
  toggleBookmark(questionId: string, bankId: string): Promise<void>;
  updateSettings(patch: Partial<Settings>): Promise<void>;
  resetAll(): Promise<void>;
};

const StoreContext = createContext<Store | null>(null);
const byNewest = <T extends { createdAt: string }>(a: T, b: T) => b.createdAt.localeCompare(a.createdAt);

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banks, setBanks] = useState<QuestionBank[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [bookmarkList, setBookmarkList] = useState<Bookmark[]>([]);
  const [settings, setSettings] = useState<Settings>(defaultSettings);

  useEffect(() => {
    (async () => {
      try {
        const [storedBanks, storedAttempts, storedBookmarks, storedSettings] = await Promise.all([
          db.all<QuestionBank>('banks'),
          db.all<Attempt>('attempts'),
          db.all<Bookmark>('bookmarks'),
          db.all<Settings & { id: string; seeded?: boolean }>('settings'),
        ]);
        const saved = storedSettings.find((s) => s.id === 'settings');
        let initialBanks = storedBanks;
        if (!saved?.seeded && storedBanks.length === 0) {
          const sample = sampleBank();
          await db.put('banks', sample.id, sample);
          initialBanks = [sample];
        }
        if (!saved?.seeded) await db.put('settings', 'settings', { ...defaultSettings, ...saved, id: 'settings', seeded: true });
        setBanks(initialBanks.sort(byNewest));
        setAttempts(storedAttempts.sort(byNewest));
        setBookmarkList(storedBookmarks);
        setSettings({ ...defaultSettings, ...saved });
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const saveBank = useCallback(async (bank: QuestionBank) => {
    await db.put('banks', bank.id, bank);
    setBanks((current) => [bank, ...current.filter((b) => b.id !== bank.id)].sort(byNewest));
  }, []);

  const deleteBank = useCallback(
    async (id: string) => {
      await db.remove('banks', id);
      const stale = bookmarkList.filter((b) => b.bankId === id);
      for (const b of stale) await db.remove('bookmarks', b.id);
      setBanks((current) => current.filter((b) => b.id !== id));
      setBookmarkList((current) => current.filter((b) => b.bankId !== id));
    },
    [bookmarkList],
  );

  const addAttempt = useCallback(async (attempt: Attempt) => {
    await db.put('attempts', attempt.id, attempt);
    setAttempts((current) => [attempt, ...current]);
  }, []);

  const clearHistory = useCallback(async () => {
    for (const a of attempts) await db.remove('attempts', a.id);
    setAttempts([]);
  }, [attempts]);

  const toggleBookmark = useCallback(
    async (questionId: string, bankId: string) => {
      if (bookmarkList.some((b) => b.id === questionId)) {
        await db.remove('bookmarks', questionId);
        setBookmarkList((current) => current.filter((b) => b.id !== questionId));
      } else {
        const bookmark = { id: questionId, bankId };
        await db.put('bookmarks', questionId, bookmark);
        setBookmarkList((current) => [...current, bookmark]);
      }
    },
    [bookmarkList],
  );

  const updateSettings = useCallback(
    async (patch: Partial<Settings>) => {
      const next = { ...settings, ...patch };
      setSettings(next);
      await db.put('settings', 'settings', { ...next, id: 'settings', seeded: true });
    },
    [settings],
  );

  const resetAll = useCallback(async () => {
    await db.clear();
    await db.put('settings', 'settings', { ...defaultSettings, id: 'settings', seeded: true });
    setBanks([]);
    setAttempts([]);
    setBookmarkList([]);
    setSettings(defaultSettings);
  }, []);

  const bookmarks = useMemo(() => new Set(bookmarkList.map((b) => b.id)), [bookmarkList]);

  const value = useMemo<Store>(
    () => ({ ready, error, engine: db.engine, banks, attempts, bookmarks, settings, saveBank, deleteBank, addAttempt, clearHistory, toggleBookmark, updateSettings, resetAll }),
    [ready, error, banks, attempts, bookmarks, settings, saveBank, deleteBank, addAttempt, clearHistory, toggleBookmark, updateSettings, resetAll],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useAppStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useAppStore must be used inside AppStoreProvider');
  return store;
}

export function useBank(id: string | undefined) {
  const { banks } = useAppStore();
  return banks.find((b) => b.id === id);
}
