export type Question = {
  id: string;
  /** Question number as printed in the source document, if any. */
  number: number | null;
  prompt: string;
  options: string[];
  /** null = no verified answer yet. Such questions are excluded from sessions. */
  correctIndex: number | null;
  explanation?: string;
};

export type QuestionBank = {
  id: string;
  title: string;
  sourceName: string;
  createdAt: string;
  updatedAt: string;
  questions: Question[];
};

export type SessionMode = 'practice' | 'test';

/** Snapshot of a question as it was when attempted, so review survives later edits. */
export type AttemptItem = {
  questionId: string;
  number: number | null;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
  selected: number | null;
  marked: boolean;
};

export type Attempt = {
  id: string;
  bankId: string;
  bankTitle: string;
  mode: SessionMode;
  items: AttemptItem[];
  correct: number;
  incorrect: number;
  unanswered: number;
  score: number;
  maxScore: number;
  durationSeconds: number;
  timeLimitSeconds: number | null;
  createdAt: string;
};

export type ThemePreference = 'system' | 'light' | 'dark';

export type Settings = {
  /** First-run profile. `onboarded` stays false until the welcome screen is completed. */
  name: string;
  avatar: number;
  onboarded: boolean;
  theme: ThemePreference;
  defaultTestMinutes: number;
  defaultTestCount: number;
  shuffleTests: boolean;
} & FocusSettings;

/** Study focus timer preferences. Separate from mock-test timing. */
export type FocusSettings = {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  focusRounds: number;
  focusSound: boolean;
  focusVibration: boolean;
  focusAutoStart: boolean;
  focusNotify: boolean;
};

export const defaultFocusSettings: FocusSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  focusRounds: 4,
  focusSound: true,
  focusVibration: true,
  focusAutoStart: false,
  focusNotify: false,
};

/** A completed focus phase. Skipped or reset phases are never stored. */
export type FocusSession = {
  id: string;
  startedAt: string;
  endedAt: string;
  minutes: number;
  bankId: string | null;
  bankTitle: string | null;
  createdAt: string;
};

export const defaultSettings: Settings = {
  name: '',
  avatar: 0,
  onboarded: false,
  theme: 'system',
  defaultTestMinutes: 20,
  defaultTestCount: 20,
  shuffleTests: true,
  ...defaultFocusSettings,
};
