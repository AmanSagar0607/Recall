/**
 * Format-independent MCQ parsing: text/rows -> raw questions + answer-key entries -> verified questions.
 * Rule: never guess. Anything uncertain gets correctIndex = null plus an issue for the user to resolve.
 */

export type IssueKind = 'missing' | 'conflict' | 'invalid' | 'ambiguous' | 'few-options';
export type Issue = { kind: IssueKind; message: string };
export type AnswerSource = 'inline' | 'key' | 'both' | 'manual' | null;

export type ParsedQuestion = {
  id: string;
  number: number | null;
  prompt: string;
  options: string[];
  correctIndex: number | null;
  explanation?: string;
  answerSource: AnswerSource;
  issues: Issue[];
};

export type ParseResult = {
  questions: ParsedQuestion[];
  keyDetected: boolean;
  keyEntries: number;
  unmatchedKeyNumbers: number[];
  warnings: string[];
  suggestedTitle?: string;
};

export type RawQuestion = {
  scheme?: 'num' | 'alpha';
  number: number | null;
  prompt: string;
  options: string[];
  inlineToken?: string;
  starredIndex?: number;
  explanation?: string;
};

export type KeyEntry = { number: number; token: string; explanation?: string };

export const LETTERS = 'ABCDEFGH';
export const letter = (i: number) => LETTERS[i] ?? String(i + 1);

let counter = 0;
export function uid(prefix = 'id') {
  counter = (counter + 1) % 1e6;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

// ---------- answer tokens ----------

type Resolution = { index: number } | { error: 'invalid' | 'ambiguous'; message: string };

const clean = (s: string) => s.trim().replace(/\s+/g, ' ').replace(/[.。]$/, '').toLowerCase();

/** Interpret an answer like "B", "(b)", "2", "Paris" against the option list. */
export function resolveAnswer(token: string, options: string[]): Resolution {
  const raw = token.trim();
  if (!raw) return { error: 'invalid', message: 'Empty answer' };
  const textMatches = options.map((o, i) => (clean(o) === clean(raw) ? i : -1)).filter((i) => i >= 0);

  const letterMatch = raw.match(/^\(?([A-Ha-h])\)?(?=$|[\s.):,\-–])/);
  if (letterMatch && !(textMatches.length && raw.length > 3)) {
    const index = LETTERS.indexOf(letterMatch[1].toUpperCase());
    if (textMatches.length && !textMatches.includes(index)) {
      return { error: 'ambiguous', message: `Answer "${raw}" could mean option ${letter(index)} or option ${letter(textMatches[0])}` };
    }
    if (index >= options.length) return { error: 'invalid', message: `Answer ${letter(index)} is outside the ${options.length} options` };
    return { index };
  }

  const digitMatch = raw.match(/^\(?([1-8])\)?$/);
  if (digitMatch) {
    const index = Number(digitMatch[1]) - 1;
    const candidates = new Set<number>(textMatches);
    if (index < options.length) candidates.add(index);
    if (candidates.size === 1) return { index: [...candidates][0] };
    if (candidates.size > 1) return { error: 'ambiguous', message: `Answer "${raw}" could mean option ${index + 1} or an option whose text is "${raw}"` };
    return { error: 'invalid', message: `Answer "${raw}" is outside the ${options.length} options` };
  }

  if (textMatches.length === 1) return { index: textMatches[0] };
  if (textMatches.length > 1) return { error: 'ambiguous', message: `Answer "${raw}" matches more than one option` };
  return { error: 'invalid', message: `Answer "${raw}" does not match any option` };
}

// ---------- combining inline answers and answer keys ----------

export function finalize(raws: RawQuestion[], key: KeyEntry[], extraWarnings: string[] = []): ParseResult {
  const warnings = [...extraWarnings];
  const keyByNumber = new Map<number, KeyEntry[]>();
  for (const entry of key) keyByNumber.set(entry.number, [...(keyByNumber.get(entry.number) ?? []), entry]);
  const questionCount = new Map<number, number>();
  for (const r of raws) if (r.number !== null) questionCount.set(r.number, (questionCount.get(r.number) ?? 0) + 1);
  const seen = new Map<number, number>();
  let restarted = false;

  const questions = raws.map<ParsedQuestion>((raw) => {
    const issues: Issue[] = [];
    const options = raw.options.map((o) => o.trim()).filter(Boolean);
    if (options.length < 2) issues.push({ kind: 'few-options', message: `Only ${options.length} option(s) detected` });

    // Inline answer ("Answer: B" or a starred option).
    let inline: number | null = null;
    if (raw.inlineToken !== undefined) {
      const res = resolveAnswer(raw.inlineToken, options);
      if ('index' in res) inline = res.index;
      else issues.push({ kind: res.error, message: `Inline: ${res.message}` });
    }
    if (raw.starredIndex !== undefined) {
      if (inline !== null && inline !== raw.starredIndex) {
        issues.push({ kind: 'conflict', message: `Marked option ${letter(raw.starredIndex)} conflicts with inline answer ${letter(inline)}` });
        inline = null;
      } else inline = raw.starredIndex;
    }

    // Separate answer key, matched by question number (k-th occurrence ↔ k-th key entry when numbering restarts).
    let keyed: number | null = null;
    let keyExplanation: string | undefined;
    if (raw.number !== null && keyByNumber.has(raw.number)) {
      const entries = keyByNumber.get(raw.number)!;
      const occurrence = seen.get(raw.number) ?? 0;
      seen.set(raw.number, occurrence + 1);
      const qCount = questionCount.get(raw.number)!;
      let entry: KeyEntry | undefined;
      if (entries.length === qCount) entry = entries[occurrence];
      else if (qCount === 1 && entries.every((e) => clean(e.token) === clean(entries[0].token))) entry = entries[0];
      if (qCount > 1 && entry) restarted = true;
      if (entry) {
        const res = resolveAnswer(entry.token, options);
        if ('index' in res) keyed = res.index;
        else issues.push({ kind: res.error, message: `Answer key: ${res.message}` });
        keyExplanation = entry.explanation;
      } else {
        issues.push({ kind: 'ambiguous', message: `Question number ${raw.number} appears ${qCount}× in questions and ${entries.length}× in the answer key — match it manually` });
      }
    }

    let correctIndex: number | null = null;
    let answerSource: AnswerSource = null;
    if (inline !== null && keyed !== null) {
      if (inline === keyed) {
        correctIndex = inline;
        answerSource = 'both';
      } else {
        issues.push({ kind: 'conflict', message: `Inline answer ${letter(inline)} conflicts with answer key ${letter(keyed)}` });
      }
    } else if (inline !== null) {
      correctIndex = inline;
      answerSource = 'inline';
    } else if (keyed !== null) {
      correctIndex = keyed;
      answerSource = 'key';
    } else if (!issues.some((i) => i.kind !== 'few-options')) {
      issues.push({ kind: 'missing', message: 'No answer found — choose the correct option' });
    }

    return {
      id: uid('q'),
      number: raw.number,
      prompt: raw.prompt.trim(),
      options,
      correctIndex,
      explanation: (raw.explanation || keyExplanation)?.trim() || undefined,
      answerSource,
      issues,
    };
  });

  const questionNumbers = new Set(raws.map((r) => r.number));
  const unmatchedKeyNumbers = [...keyByNumber.keys()].filter((n) => !questionNumbers.has(n)).sort((a, b) => a - b);
  if (restarted) warnings.push('Question numbering restarts in this document. Answer-key entries were matched section by section, in order — please verify.');
  if (unmatchedKeyNumbers.length) warnings.push(`${unmatchedKeyNumbers.length} answer-key entr${unmatchedKeyNumbers.length === 1 ? 'y has' : 'ies have'} no matching question.`);

  return { questions, keyDetected: key.length > 0, keyEntries: key.length, unmatchedKeyNumbers, warnings };
}

// ---------- plain text ----------

const QUESTION_RE = /^(?:Q(?:uestion)?\s*(?:No\.?)?\s*\.?\s*(\d{1,4})\s*[.):\-–]?|(\d{1,4})\s*[.):](?!\d))\s*(.*)$/i;
const OPTION_RE = /^(?:\(([A-Ha-h]|[1-8])\)|([A-Ha-h])\s*[.):\]])\s*(.*)$/;
const ANSWER_RE = /^(?:correct\s+)?(?:answer|ans)\.?(?:\s+is)?\s*(?:[:\-–=]\s*|\s+(?=\(?[A-Ha-h1-8]\)?(?:$|[\s.)])))(.*)$|^correct(?:\s+option)?\s*[:\-–=]\s*(.*)$/i;
const EXPLANATION_RE = /^(?:explanation|explain|solution|reason|rationale)\s*[:.\-–]\s*(.*)$/i;
const KEY_HEADING_RE = /^(?:answer\s*keys?|answers?|key|solutions?|correct\s+answers?|answer\s+sheet)\s*[:\-–]?\s*(.*)$/i;
const PAIR_RE = /(?:^|[\s,;|])(?:Q\.?\s*)?(\d{1,4})\s*[.):\-–=]?\s*(\(?[A-Ha-h]\)?|\([1-8]\))(?=$|[\s,;|.])/g;
const KEY_EXPLAIN_RE = /^(?:Q\.?\s*)?(\d{1,4})\s*[.):\-–]?\s*\(?([A-Ha-h])\)?\s*[.):\-–]\s+(.+)$/;
const SECTION_RE = /^(?:section|part|unit|chapter|set|paper)\s+[\w\d]{1,4}\b.{0,60}$/i;
const NOISE_RE =/^(?:page\s*\d+(?:\s*(?:of|\/)\s*\d+)?|\d+|-+\s*\d+\s*-+)$/i;
const STAR_RE = /^\*\s*|\s*(?:\*|\(correct\)|✓|✔)$/i;

function pairsIn(line: string): KeyEntry[] {
  const entries: KeyEntry[] = [];
  for (const m of line.matchAll(PAIR_RE)) entries.push({ number: Number(m[1]), token: m[2].replace(/[()]/g, '') });
  return entries;
}

function isPureKeyLine(line: string) {
  return pairsIn(line).length > 0 && !line.replace(PAIR_RE, ' ').replace(/[\s,;|.]/g, '');
}

/** Split a line containing several sequential option markers ("A) x B) y") or a trailing "Answer: B". */
function explode(line: string): string[] {
  const answerAt = line.search(/\s(?=(?:correct\s+)?(?:answer|ans)\.?\s*[:\-–=]|explanation\s*[:.\-–])/i);
  if (answerAt > 0) return [...explode(line.slice(0, answerAt)), line.slice(answerAt + 1).trim()];

  const markers = [...line.matchAll(/(?:^|\s)(?:\(([A-Ha-h1-8])\)|([A-Ha-h])[.)])\s+/g)].map((m) => ({
    at: m.index! + (/^\s/.test(m[0]) ? 1 : 0),
    key: (m[1] ?? m[2])!,
  }));
  if (markers.length < 2) return [line];
  const startsWithMarker = markers[0].at === 0;
  const run: typeof markers = [];
  let expected = startsWithMarker ? optionOrder(markers[0].key) : 0;
  for (const m of markers) {
    if (optionOrder(m.key) !== expected) continue;
    if (run.length && scheme(m.key) !== scheme(run[0].key)) continue;
    if (!run.length && scheme(m.key) === 'num' && m.at !== 0) continue; // "(1) .. (2) .." mid-line is usually a statement list
    run.push(m);
    expected += 1;
  }
  if (run.length < 2) return [line];
  const parts: string[] = [];
  if (run[0].at > 0) parts.push(line.slice(0, run[0].at).trim());
  run.forEach((m, i) => parts.push(line.slice(m.at, run[i + 1]?.at ?? line.length).trim()));
  return parts.filter(Boolean);
}

function optionOrder(k: string) {
  return /\d/.test(k) ? Number(k) - 1 : LETTERS.indexOf(k.toUpperCase());
}
function scheme(k: string) {
  return /\d/.test(k) ? 'num' : /[A-H]/.test(k) ? 'upper' : 'lower';
}

function normalize(text: string) {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[\u00a0\t\u2002\u2003\u2009]/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/^[ \t]*[•▪●◦]\s*/gm, '')
    .split('\n')
    .map((l) => l.replace(/ {2,}/g, ' ').trim());
}

export function parseText(text: string): ParseResult {
  const lines = normalize(text);
  const key: KeyEntry[] = [];
  const keyLines = new Set<number>();

  // 1. Answer-key regions: a heading followed by pairs, or standalone lines made only of "1. B 2. C" pairs.
  for (let i = 0; i < lines.length; i += 1) {
    const heading = lines[i].match(KEY_HEADING_RE);
    if (heading && (heading[1] === '' || isPureKeyLine(heading[1]))) {
      const region: number[] = [i];
      const entries: KeyEntry[] = heading[1] ? pairsIn(heading[1]) : [];
      let j = i + 1;
      for (; j < lines.length; j += 1) {
        const l = lines[j];
        if (!l || NOISE_RE.test(l) || /^(?:q\.?\s*no\.?|question|answers?|ans|key|\s|[|:-])+$/i.test(l)) {
          region.push(j);
          continue;
        }
        const withExplanation = l.match(KEY_EXPLAIN_RE);
        if (isPureKeyLine(l)) entries.push(...pairsIn(l));
        else if (withExplanation) entries.push({ number: Number(withExplanation[1]), token: withExplanation[2], explanation: withExplanation[3] });
        else break;
        region.push(j);
      }
      if (entries.length) {
        key.push(...entries);
        region.forEach((r) => keyLines.add(r));
        i = j - 1;
      }
    } else if (isPureKeyLine(lines[i]) && pairsIn(lines[i]).length >= 2) {
      key.push(...pairsIn(lines[i]));
      keyLines.add(i);
    }
  }

  // 2. Questions.
  type Current = RawQuestion & { phase: 'prompt' | 'options' | 'answer' | 'explanation'; sub: number; awaitingAnswer: boolean };
  const raws: RawQuestion[] = [];
  const preamble: string[] = [];
  let current: Current | null = null;
  const push = () => {
    if (current) raws.push({ number: current.number, prompt: current.prompt, options: current.options, inlineToken: current.inlineToken, starredIndex: current.starredIndex, explanation: current.explanation });
  };
  const addOption = (c: Current, key: string, text: string, starred: boolean) => {
    const idx = optionOrder(key);
    // Numbered statements "(1) .. (2) .." followed by real options "(a) .." -> fold the statements into the prompt.
    if (idx === 0 && c.options.length && c.phase === 'options' && scheme(key) !== c.scheme) {
      c.prompt += c.options.map((o, i) => `\n(${c.scheme === 'num' ? i + 1 : letter(i)}) ${o}`).join('');
      c.options = [];
      c.starredIndex = undefined;
    }
    if (idx !== c.options.length) return false;
    let value = text;
    if (starred || STAR_RE.test(value)) {
      c.starredIndex = idx;
      value = value.replace(STAR_RE, '');
    }
    if (!c.options.length) c.scheme = scheme(key) === 'num' ? 'num' : 'alpha';
    c.options.push(value);
    c.phase = 'options';
    return true;
  };

  const body = lines.flatMap((line, i) => (keyLines.has(i) || !line || NOISE_RE.test(line) ? [] : explode(line)));
  for (const line of body) {
    const q = line.match(QUESTION_RE);
    if (q) {
      const number = Number(q[1] ?? q[2]);
      // Numbered statements inside a prompt ("1. Statement one") are not new questions.
      const insidePrompt = current !== null && current.phase === 'prompt' && current.options.length === 0;
      const isSubItem = insidePrompt && (current!.sub > 0 ? number === current!.sub + 1 : number === 1);
      if (isSubItem) {
        current!.sub = number;
        current!.prompt += `\n${line}`;
      } else {
        push();
        current = { number, prompt: q[3] ?? '', options: [], phase: 'prompt', sub: 0, awaitingAnswer: false };
      }
      continue;
    }
    // Section headings ("Section B", "Part 2: Physics") end the current question.
    if (SECTION_RE.test(line) && current && current.phase !== 'prompt') {
      push();
      current = null;
    }
    if (!current) {
      preamble.push(line);
      continue;
    }
    const c: Current = current;

    if (c.awaitingAnswer) {
      c.awaitingAnswer = false;
      c.inlineToken = line;
      continue;
    }

    const ans = line.match(ANSWER_RE);
    if (ans && c.options.length) {
      const value = (ans[1] ?? ans[2] ?? '').trim();
      if (value) c.inlineToken = value;
      else c.awaitingAnswer = true;
      c.phase = 'answer';
      continue;
    }

    const exp = line.match(EXPLANATION_RE);
    if (exp && c.options.length) {
      c.explanation = exp[1];
      c.phase = 'explanation';
      continue;
    }

    if (c.phase === 'prompt' || c.phase === 'options') {
      const starred = line.match(/^\*\s*(.*)$/);
      const opt = (starred ? starred[1] : line).match(OPTION_RE);
      if (opt && addOption(c, (opt[1] ?? opt[2])!, opt[3], !!starred)) continue;
    }

    // Continuation lines.
    if (c.phase === 'prompt') c.prompt += (c.prompt ? '\n' : '') + line;
    else if (c.phase === 'options') c.options[c.options.length - 1] += ` ${line}`;
    else c.explanation = (c.explanation ? `${c.explanation} ` : '') + line;
  }
  push();

  const result = finalize(raws, key);
  const title = preamble.find((l) => l.length > 2 && l.length < 90 && !KEY_HEADING_RE.test(l));
  return { ...result, suggestedTitle: title };
}

// ---------- spreadsheets / CSV ----------

type Columns = { question: number; number: number; answer: number; explanation: number; options: { col: number; order: number }[] };

function headerKey(cell: unknown) {
  return String(cell ?? '').toLowerCase().replace(/[^a-z0-9#]+/g, ' ').trim();
}

function detectColumns(header: unknown[]): Columns {
  const keys = header.map(headerKey);
  const find = (re: RegExp) => keys.findIndex((k) => re.test(k));
  const options: Columns['options'] = [];
  keys.forEach((k, col) => {
    const m = k.match(/^(?:option|opt|choice)\s*([a-h1-8])$/) ?? k.match(/^([a-h])$/);
    if (m) options.push({ col, order: /\d/.test(m[1]) ? Number(m[1]) - 1 : LETTERS.indexOf(m[1].toUpperCase()) });
  });
  options.sort((a, b) => a.order - b.order);
  return {
    question: find(/^(?:q|question|questions|question text|prompt|stem)$/),
    number: find(/^(?:#|no|num|number|s ?no|sl ?no|q ?no|qno|question ?(?:no|number)|sr ?no)$/),
    answer: find(/^(?:answer|answers|ans|correct|correct ?answer|correct ?option|key|answer ?key|right ?answer)$/),
    explanation: find(/^(?:explanation|solution|reason|rationale|explain|notes?)$/),
    options,
  };
}

export function parseRows(sheets: { name: string; rows: unknown[][] }[]): ParseResult {
  const raws: RawQuestion[] = [];
  const key: KeyEntry[] = [];
  const warnings: string[] = [];
  const cell = (row: unknown[], col: number) => (col >= 0 ? String(row[col] ?? '').trim() : '');

  for (const sheet of sheets) {
    const headerIndex = sheet.rows.findIndex((row) => {
      const c = detectColumns(row);
      return c.question >= 0 || (c.number >= 0 && c.answer >= 0);
    });
    if (headerIndex < 0) continue;
    const cols = detectColumns(sheet.rows[headerIndex]);
    for (const row of sheet.rows.slice(headerIndex + 1)) {
      if (!row.some((c) => String(c ?? '').trim())) continue;
      const numberText = cell(row, cols.number).replace(/^q\.?\s*/i, '');
      const number = /^\d+$/.test(numberText) ? Number(numberText) : null;
      if (cols.question < 0) {
        if (number !== null && cell(row, cols.answer)) key.push({ number, token: cell(row, cols.answer), explanation: cell(row, cols.explanation) || undefined });
        continue;
      }
      const prompt = cell(row, cols.question).replace(/^\d{1,4}\s*[.)]\s*/, '');
      if (!prompt) continue;
      const answer = cell(row, cols.answer);
      raws.push({
        number,
        prompt,
        options: cols.options.map((o) => cell(row, o.col)).filter(Boolean),
        inlineToken: answer || undefined,
        explanation: cell(row, cols.explanation) || undefined,
      });
    }
    if (cols.question >= 0 && cols.options.length < 2) warnings.push(`Sheet "${sheet.name}": no option columns found (expected e.g. "Option A", "Option B" or "A", "B").`);
  }

  if (!raws.length) {
    // No recognised header: treat the cells as free text.
    const text = sheets.flatMap((s) => s.rows.map((r) => r.map((c) => String(c ?? '').trim()).filter(Boolean).join(' '))).join('\n');
    const fromText = parseText(text);
    if (fromText.questions.length) return { ...fromText, warnings: ['No question/option column headers found; the cells were read as plain text.', ...fromText.warnings] };
    throw new Error('No questions found. Use columns such as: Number, Question, Option A, Option B, Option C, Option D, Answer, Explanation.');
  }
  return finalize(raws, key, warnings);
}
