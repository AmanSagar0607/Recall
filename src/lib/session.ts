import { uid } from './parse/core';
import { scoreAnswers } from './scoring';
import type { Attempt, AttemptItem, Question, QuestionBank, SessionMode } from './types';

export type PlayableQuestion = Question & { correctIndex: number };
export type PracticeScope = 'all' | 'bookmarked' | 'incorrect' | 'unseen';

/** Questions without a verified answer are never used in practice or tests. */
export function playable(bank: QuestionBank): PlayableQuestion[] {
  return bank.questions.filter((q): q is PlayableQuestion => q.correctIndex !== null && q.options.length >= 2);
}

export function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Question ids answered wrongly in this bank's most recent attempt at each question. */
export function lastWrongIds(bankId: string, attempts: Attempt[]): Set<string> {
  const latest = new Map<string, boolean>();
  for (const attempt of attempts) {
    if (attempt.bankId !== bankId) continue; // attempts are newest-first
    for (const item of attempt.items) {
      if (item.selected === null || latest.has(item.questionId)) continue;
      latest.set(item.questionId, item.selected !== item.correctIndex);
    }
  }
  return new Set([...latest].filter(([, wrong]) => wrong).map(([id]) => id));
}

export function seenIds(bankId: string, attempts: Attempt[]): Set<string> {
  return new Set(attempts.filter((a) => a.bankId === bankId).flatMap((a) => a.items.filter((i) => i.selected !== null).map((i) => i.questionId)));
}

export function selectQuestions(bank: QuestionBank, scope: PracticeScope, bookmarks: Set<string>, attempts: Attempt[]) {
  const all = playable(bank);
  if (scope === 'bookmarked') return all.filter((q) => bookmarks.has(q.id));
  if (scope === 'incorrect') {
    const wrong = lastWrongIds(bank.id, attempts);
    return all.filter((q) => wrong.has(q.id));
  }
  if (scope === 'unseen') {
    const seen = seenIds(bank.id, attempts);
    return all.filter((q) => !seen.has(q.id));
  }
  return all;
}

export function buildAttempt(opts: {
  bank: QuestionBank;
  mode: SessionMode;
  questions: PlayableQuestion[];
  selected: (number | null)[];
  marked: boolean[];
  durationSeconds: number;
  timeLimitSeconds: number | null;
}): Attempt {
  const items: AttemptItem[] = opts.questions.map((q, i) => ({
    questionId: q.id,
    number: q.number,
    prompt: q.prompt,
    options: q.options,
    correctIndex: q.correctIndex,
    explanation: q.explanation,
    selected: opts.selected[i] ?? null,
    marked: opts.marked[i] ?? false,
  }));
  const summary = scoreAnswers(items);
  return {
    id: uid('attempt'),
    bankId: opts.bank.id,
    bankTitle: opts.bank.title,
    mode: opts.mode,
    items,
    correct: summary.correct,
    incorrect: summary.incorrect,
    unanswered: summary.unanswered,
    score: summary.score,
    maxScore: summary.maxScore,
    durationSeconds: Math.round(opts.durationSeconds),
    timeLimitSeconds: opts.timeLimitSeconds,
    createdAt: new Date().toISOString(),
  };
}

export type BankStats = { attempts: number; bestPercent: number | null; avgAccuracy: number | null; lastAt: string | null };

export function bankStats(bankId: string, attempts: Attempt[]): BankStats {
  const own = attempts.filter((a) => a.bankId === bankId);
  if (!own.length) return { attempts: 0, bestPercent: null, avgAccuracy: null, lastAt: null };
  const percents = own.map((a) => (a.maxScore ? (a.score / a.maxScore) * 100 : 0));
  const accuracies = own.filter((a) => a.correct + a.incorrect > 0).map((a) => (a.correct / (a.correct + a.incorrect)) * 100);
  return {
    attempts: own.length,
    bestPercent: Math.round(Math.max(...percents)),
    avgAccuracy: accuracies.length ? Math.round(accuracies.reduce((s, v) => s + v, 0) / accuracies.length) : null,
    lastAt: own[0].createdAt,
  };
}

export function overallAccuracy(attempts: Attempt[]) {
  const correct = attempts.reduce((s, a) => s + a.correct, 0);
  const attempted = attempts.reduce((s, a) => s + a.correct + a.incorrect, 0);
  return attempted ? Math.round((correct / attempted) * 100) : null;
}
