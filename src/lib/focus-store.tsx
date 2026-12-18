import { usePathname } from 'expo-router';
import { useToast } from 'panelui-native/components/toast';
import React, { createContext, useCallback, useContext, useEffect, useEffectEvent, useMemo, useState } from 'react';
import { AppState, Platform, Vibration } from 'react-native';

import { db } from './db';
import * as F from './focus';
import { useAppStore } from './store';
import { defaultFocusSettings, type FocusSession, type FocusSettings } from './types';

type FocusContext = {
  loaded: boolean;
  state: F.FocusState;
  now: number;
  settings: FocusSettings;
  sessions: FocusSession[];
  start(): void;
  pause(): void;
  reset(): void;
  skip(): void;
  setBank(bankId: string | null): void;
  clearSessions(): Promise<void>;
};

const Ctx = createContext<FocusContext | null>(null);
const STATE_ID = 'focusTimer';

function pickFocusSettings(s: FocusSettings): FocusSettings {
  return F.sanitizeFocusSettings(
    {
      focusMinutes: s.focusMinutes,
      shortBreakMinutes: s.shortBreakMinutes,
      longBreakMinutes: s.longBreakMinutes,
      focusRounds: s.focusRounds,
      focusSound: s.focusSound,
      focusVibration: s.focusVibration,
      focusAutoStart: s.focusAutoStart,
      focusNotify: s.focusNotify,
    },
    defaultFocusSettings,
  );
}

export function FocusProvider({ children }: { children: React.ReactNode }) {
  const app = useAppStore();
  const settings = useMemo(() => pickFocusSettings(app.settings), [app.settings]);
  const { toast } = useToast();
  const pathname = usePathname();
  const [loaded, setLoaded] = useState(false);
  const [stored, setStored] = useState<F.FocusState>(() => F.initialState(settings));
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [now, setNow] = useState(() => Date.now());

  // An untouched phase follows settings edits straight away; a started one keeps its length.
  const state = useMemo<F.FocusState>(() => {
    if (!F.isPristine(stored)) return stored;
    const durationMs = F.phaseMs(stored.phase, settings);
    return { ...stored, durationMs, remainingMs: durationMs, round: Math.min(stored.round, settings.focusRounds) };
  }, [stored, settings]);

  const commit = useCallback((next: F.FocusState) => {
    setStored(next);
    setNow(Date.now());
    db.put('settings', STATE_ID, { ...next, id: STATE_ID }).catch(() => {});
  }, []);

  const alert = useEffectEvent((done: F.CompletedPhase, next: F.FocusState) => {
    // Never interrupt a mock test: the phase is still settled and recorded, just silently.
    if (pathname.startsWith('/test')) return;
    const title = done.phase === 'focus' ? 'Focus session complete' : `${F.PHASE_LABEL[done.phase]} over`;
    const body = `Next: ${F.PHASE_LABEL[next.phase]}${next.status === 'running' ? ' (started)' : ''}`;
    toast.show({ variant: done.phase === 'focus' ? 'success' : 'info', label: title, description: body });
    if (settings.focusSound) beep();
    if (settings.focusVibration) Vibration.vibrate([0, 250, 120, 250]);
    if (settings.focusNotify && Platform.OS === 'web' && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(`Recall · ${title}`, { body, tag: 'recall-focus' });
      } catch {
        // Some browsers only allow notifications from a service worker; the toast already showed.
      }
    }
  });

  const settle = useEffectEvent((at: number, base: F.FocusState = state, quiet = false) => {
    setNow(at);
    if (base.status !== 'running' || base.endsAt === null || base.endsAt > at) return;
    const { state: next, completed } = F.catchUp(base, settings, at);
    commit(next);
    const done = completed.filter((c) => c.phase === 'focus');
    if (done.length) {
      const records: FocusSession[] = done.map((c) => ({
        id: `focus_${c.endedAt.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        startedAt: new Date(c.startedAt).toISOString(),
        endedAt: new Date(c.endedAt).toISOString(),
        minutes: Math.round(c.durationMs / 60_000),
        bankId: c.bankId,
        bankTitle: app.banks.find((b) => b.id === c.bankId)?.title ?? null,
        createdAt: new Date(c.endedAt).toISOString(),
      }));
      Promise.all(records.map((r) => db.put('focusSessions', r.id, r))).catch(() => {});
      setSessions((current) => [...records.reverse(), ...current]);
    }
    const last = completed.at(-1);
    if (last && !quiet) alert(last, next);
  });

  // Restore the saved timer and sessions; an expired phase is settled without alerts.
  useEffect(() => {
    (async () => {
      try {
        const [records, savedSessions] = await Promise.all([db.all<F.FocusState & { id: string }>('settings'), db.all<FocusSession>('focusSessions')]);
        setSessions(savedSessions.sort((a, b) => b.startedAt.localeCompare(a.startedAt)));
        const saved = records.find((r) => r.id === STATE_ID);
        if (saved?.phase) {
          const { id: _id, ...restored } = saved;
          setStored(restored);
          settle(Date.now(), restored, true);
        }
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  // Re-read the clock every half second while running, and at once when the app or tab comes back.
  useEffect(() => {
    if (state.status !== 'running') return;
    const id = setInterval(() => settle(Date.now()), 500);
    return () => clearInterval(id);
  }, [state.status]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && settle(Date.now()));
    const onVisible = () => document.visibilityState === 'visible' && settle(Date.now());
    if (Platform.OS === 'web') document.addEventListener('visibilitychange', onVisible);
    return () => {
      sub.remove();
      if (Platform.OS === 'web') document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const start = useCallback(() => commit(F.start(state, Date.now())), [state, commit]);
  const pause = useCallback(() => commit(F.pause(state, Date.now())), [state, commit]);
  const reset = useCallback(() => commit(F.reset(state, settings)), [state, settings, commit]);
  const skip = useCallback(() => commit(F.skip(state, settings, Date.now())), [state, settings, commit]);
  const setBank = useCallback((bankId: string | null) => commit({ ...state, bankId }), [state, commit]);
  const clearSessions = useCallback(async () => {
    await Promise.all(sessions.map((s) => db.remove('focusSessions', s.id)));
    setSessions([]);
  }, [sessions]);

  const value = useMemo<FocusContext>(
    () => ({ loaded, state, now, settings, sessions, start, pause, reset, skip, setBank, clearSessions }),
    [loaded, state, now, settings, sessions, start, pause, reset, skip, setBank, clearSessions],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFocus() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useFocus must be used inside FocusProvider');
  return ctx;
}

/** Ask for web notification permission. Only ever called from the user turning the option on. */
export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS !== 'web' || typeof Notification === 'undefined') return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  return (await Notification.requestPermission()) === 'granted';
}

let audio: AudioContext | null = null;
/** Two short tones made with WebAudio. Web only: no audio dependency is bundled for Android. */
function beep() {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !('AudioContext' in window)) return;
  try {
    audio ??= new AudioContext();
    const t = audio.currentTime;
    for (const [offset, freq] of [
      [0, 880],
      [0.22, 660],
    ] as const) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.2, t + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.18);
      osc.connect(gain).connect(audio.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.2);
    }
  } catch {
    // Audio blocked (no user gesture yet): the toast still shows.
  }
}
