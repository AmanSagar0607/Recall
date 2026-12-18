export const MARKS = { correct: 1, incorrect: -0.5, unanswered: 0 } as const;

export type ScoreSummary = {
  correct: number;
  incorrect: number;
  unanswered: number;
  score: number;
  maxScore: number;
  /** Correct as a percentage of attempted questions. */
  accuracy: number;
};

/** Single source of truth for marks in both practice and test mode. */
export function scoreAnswers(items: { selected: number | null; correctIndex: number }[]): ScoreSummary {
  let correct = 0;
  let incorrect = 0;
  let unanswered = 0;
  for (const item of items) {
    if (item.selected === null) unanswered += 1;
    else if (item.selected === item.correctIndex) correct += 1;
    else incorrect += 1;
  }
  const score = correct * MARKS.correct + incorrect * MARKS.incorrect;
  const attempted = correct + incorrect;
  return {
    correct,
    incorrect,
    unanswered,
    score,
    maxScore: items.length * MARKS.correct,
    accuracy: attempted ? Math.round((correct / attempted) * 1000) / 10 : 0,
  };
}

export function formatMarks(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function formatDuration(totalSeconds: number) {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}
