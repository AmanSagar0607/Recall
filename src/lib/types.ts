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
  theme: ThemePreference;
  defaultTestMinutes: number;
  defaultTestCount: number;
  shuffleTests: boolean;
};

export const defaultSettings: Settings = {
  theme: 'system',
  defaultTestMinutes: 20,
  defaultTestCount: 20,
  shuffleTests: true,
};
