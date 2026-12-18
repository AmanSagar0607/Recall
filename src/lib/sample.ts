import { uid } from './parse/core';
import type { QuestionBank } from './types';

/** Small starter bank created on first launch so the app isn't empty. Users can delete it. */
export function sampleBank(): QuestionBank {
  const now = new Date().toISOString();
  const q = (number: number, prompt: string, options: string[], correctIndex: number, explanation?: string) => ({
    id: uid('q'),
    number,
    prompt,
    options,
    correctIndex,
    explanation,
  });
  return {
    id: uid('bank'),
    title: 'General science (sample)',
    sourceName: 'Built-in sample',
    createdAt: now,
    updatedAt: now,
    questions: [
      q(1, 'Which organelle produces most of a cell’s ATP?', ['Ribosome', 'Mitochondrion', 'Golgi apparatus', 'Nucleus'], 1, 'Mitochondria are the site of aerobic respiration.'),
      q(2, 'What is the chemical formula of water?', ['CO₂', 'H₂O', 'NaCl', 'O₂'], 1),
      q(3, 'Which planet is the largest in our solar system?', ['Earth', 'Saturn', 'Jupiter', 'Neptune'], 2, 'Jupiter is more than twice as massive as all other planets combined.'),
      q(4, 'What is the SI unit of force?', ['Joule', 'Watt', 'Pascal', 'Newton'], 3),
      q(5, 'Which gas do plants absorb for photosynthesis?', ['Oxygen', 'Nitrogen', 'Carbon dioxide', 'Hydrogen'], 2),
      q(6, 'The speed of light in vacuum is closest to…', ['3 × 10⁸ m/s', '3 × 10⁶ m/s', '3 × 10⁵ km/s²', '300 km/h'], 0),
    ],
  };
}
