import type { Question } from './types';

export const MAX_OPTIONS = 8;

/** Returns a reason the question cannot be saved, or null when it is structurally valid. */
export function validateQuestion(q: Pick<Question, 'prompt' | 'options' | 'correctIndex'>): string | null {
  if (!q.prompt.trim()) return 'Question text is empty';
  const options = q.options.map((o) => o.trim());
  if (options.filter(Boolean).length < 2) return 'Needs at least 2 options';
  if (options.some((o) => !o)) return 'An option is empty';
  if (options.length > MAX_OPTIONS) return `At most ${MAX_OPTIONS} options`;
  if (q.correctIndex !== null && (q.correctIndex < 0 || q.correctIndex >= options.length)) return 'Answer points to a missing option';
  return null;
}

export function cleanQuestion<T extends Question>(q: T): Question {
  return {
    id: q.id,
    number: q.number,
    prompt: q.prompt.trim(),
    options: q.options.map((o) => o.trim()),
    correctIndex: q.correctIndex,
    explanation: q.explanation?.trim() || undefined,
  };
}
