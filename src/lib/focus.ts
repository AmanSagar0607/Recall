// Focus timer engine: pure functions, no React. Time is derived from a stored end timestamp,
// never from counting ticks, so it stays right after tab throttling, sleep or a restart.
import type { FocusSettings } from './types';

export type FocusPhase = 'focus' | 'short' | 'long';
export type FocusStatus = 'idle' | 'running' | 'paused';

export type FocusState = {
  phase: FocusPhase;
  /** Focus round this phase belongs to (a break keeps the round it follows). 1-based. */
  round: number;
  status: FocusStatus;
  /** Length of the current phase, fixed when the phase is created: settings changes apply from the next phase. */
  durationMs: number;
  /** When running: the moment the phase ends. */
  endsAt: number | null;
  /** When idle or paused: time left. */
  remainingMs: number;
  /** First start of this phase, for the session record. */
  startedAt: number | null;
  bankId: string | null;
};

export type CompletedPhase = { phase: FocusPhase; round: number; startedAt: number; endedAt: number; durationMs: number; bankId: string | null };

export const PHASE_LABEL: Record<FocusPhase, string> = { focus: 'Focus', short: 'Short break', long: 'Long break' };

export const FOCUS_LIMITS = {
  focusMinutes: { min: 1, max: 180 },
  shortBreakMinutes: { min: 1, max: 60 },
  longBreakMinutes: { min: 1, max: 120 },
  focusRounds: { min: 1, max: 12 },
} as const;

type NumericKey = keyof typeof FOCUS_LIMITS;

/** A whole number within limits, or null when the value is empty, NaN, fractional or out of range. */
export function validateFocusValue(key: NumericKey, value: unknown): number | null {
  const n = typeof value === 'string' ? (value.trim() === '' ? NaN : Number(value)) : typeof value === 'number' ? value : NaN;
  const { min, max } = FOCUS_LIMITS[key];
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}

/** Repairs stored settings: invalid numbers fall back to the defaults given. */
export function sanitizeFocusSettings(value: FocusSettings, defaults: FocusSettings): FocusSettings {
  const next = { ...value };
  for (const key of Object.keys(FOCUS_LIMITS) as NumericKey[]) next[key] = validateFocusValue(key, value[key]) ?? defaults[key];
  return next;
}

const MINUTE = 60_000;

export function phaseMs(phase: FocusPhase, s: FocusSettings) {
  return (phase === 'focus' ? s.focusMinutes : phase === 'short' ? s.shortBreakMinutes : s.longBreakMinutes) * MINUTE;
}

export function initialState(s: FocusSettings, bankId: string | null = null): FocusState {
  const durationMs = phaseMs('focus', s);
  return { phase: 'focus', round: 1, status: 'idle', durationMs, endsAt: null, remainingMs: durationMs, startedAt: null, bankId };
}

export function remaining(state: FocusState, now: number) {
  return state.status === 'running' && state.endsAt !== null ? Math.max(0, state.endsAt - now) : state.remainingMs;
}

/** True when nothing has happened in this phase yet, so a settings change can safely replace it. */
export function isPristine(state: FocusState) {
  return state.status === 'idle' && state.startedAt === null && state.remainingMs === state.durationMs;
}

export function start(state: FocusState, now: number): FocusState {
  if (state.status === 'running') return state;
  return { ...state, status: 'running', endsAt: now + state.remainingMs, startedAt: state.startedAt ?? now };
}

export function pause(state: FocusState, now: number): FocusState {
  if (state.status !== 'running') return state;
  return { ...state, status: 'paused', remainingMs: remaining(state, now), endsAt: null };
}

/** Back to the first focus round with the latest settings. Nothing is recorded. */
export function reset(state: FocusState, s: FocusSettings): FocusState {
  return initialState(s, state.bankId);
}

function nextPhase(state: FocusState, s: FocusSettings): Pick<FocusState, 'phase' | 'round'> {
  if (state.phase === 'focus') return { phase: state.round >= s.focusRounds ? 'long' : 'short', round: state.round };
  return { phase: 'focus', round: state.phase === 'long' ? 1 : Math.min(state.round + 1, s.focusRounds) };
}

/** The following phase, idle or (with auto-start) running from `startAt`. */
function advance(state: FocusState, s: FocusSettings, startAt: number): FocusState {
  const { phase, round } = nextPhase(state, s);
  const durationMs = phaseMs(phase, s);
  const base: FocusState = { ...state, phase, round, durationMs, remainingMs: durationMs, endsAt: null, startedAt: null, status: 'idle' };
  return s.focusAutoStart ? start(base, startAt) : base;
}

/** Skip to the next phase. A skipped focus phase is not a completed session. */
export function skip(state: FocusState, s: FocusSettings, now: number): FocusState {
  const next = advance(state, s, now);
  // A running timer keeps running into the next phase.
  return state.status === 'running' ? start(next, now) : next;
}

/**
 * Settles every phase whose end time has passed (after sleep, a closed tab or a restart).
 * With auto-start, phases chain from each previous end time; otherwise the timer stops at the next phase.
 */
export function catchUp(state: FocusState, s: FocusSettings, now: number): { state: FocusState; completed: CompletedPhase[] } {
  const completed: CompletedPhase[] = [];
  let current = state;
  // Cap: at most one full cycle is settled, then the timer waits for the user.
  for (let i = 0; i < s.focusRounds * 2 + 1 && current.status === 'running' && current.endsAt !== null && current.endsAt <= now; i++) {
    const endedAt = current.endsAt;
    completed.push({ phase: current.phase, round: current.round, startedAt: current.startedAt ?? endedAt - current.durationMs, endedAt, durationMs: current.durationMs, bankId: current.bankId });
    current = advance(current, s, endedAt);
  }
  if (current.status === 'running' && current.endsAt !== null && current.endsAt <= now) current = { ...current, status: 'idle', endsAt: null, remainingMs: current.durationMs, startedAt: null };
  return { state: current, completed };
}

export function formatClock(ms: number) {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  return `${h ? `${h}:` : ''}${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

/** Minutes of focus started today and in the last 7 days (rolling, including today). */
export function focusTotals(sessions: { startedAt: string; minutes: number }[], now = new Date()) {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const weekStart = startOfToday - 6 * 24 * 3600_000;
  let today = 0;
  let week = 0;
  for (const s of sessions) {
    const t = new Date(s.startedAt).getTime();
    if (t >= startOfToday) today += s.minutes;
    if (t >= weekStart) week += s.minutes;
  }
  return { today, week };
}

export function formatMinutes(min: number) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h}h ${m}m` : `${m}m`;
}
