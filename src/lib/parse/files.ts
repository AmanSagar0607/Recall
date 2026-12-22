import Papa from 'papaparse';
import { Platform } from 'react-native';
import { parseRows, parseText, type ParseResult } from './core';

export const SUPPORTED_EXTENSIONS = ['pdf', 'docx', 'odt', 'xlsx', 'csv', 'txt'] as const;
export type FileFormat = (typeof SUPPORTED_EXTENSIONS)[number];

export const PICKER_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.oasis.opendocument.text',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
  'text/comma-separated-values',
  'text/plain',
];

const MIME_TO_FORMAT: Record<string, FileFormat> = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.oasis.opendocument.text': 'odt',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'text/csv': 'csv',
  'text/comma-separated-values': 'csv',
  'text/plain': 'txt',
};

export class ImportError extends Error {}

export const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export function detectFormat(name: string, mimeType?: string | null): FileFormat {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  if ((SUPPORTED_EXTENSIONS as readonly string[]).includes(ext)) return ext as FileFormat;
  if (mimeType && MIME_TO_FORMAT[mimeType]) return MIME_TO_FORMAT[mimeType];
  if (ext === 'doc') throw new ImportError('Old Word .doc files are not supported. Open it in Word and save as .docx, then import again.');
  if (ext === 'xls') throw new ImportError('Old Excel .xls files are not supported. Save it as .xlsx or .csv, then import again.');
  throw new ImportError(`".${ext || name}" files are not supported. Use PDF, DOCX, ODT, XLSX, CSV or TXT.`);
}

function decodeText(bytes: ArrayBuffer) {
  return new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '');
}

function ensureQuestions(result: ParseResult, what: string): ParseResult {
  if (!result.questions.length) {
    throw new ImportError(
      `No questions were found in this ${what}. Recall looks for numbered questions ("1." or "Q1") followed by options ("A)", "(a)", "A."). Answers can be inline ("Answer: B") or in a separate answer key ("1. B  2. C").`,
    );
  }
  return result;
}

// ---------- per-format extraction ----------

const decodeXml = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

/** A run counts as "marked" when it is bold, coloured (not black/auto), highlighted or shaded. */
function runIsMarked(rPr: string) {
  if (!rPr) return false;
  const bold = rPr.match(/<w:b(?:\s[^>]*)?\/?>/);
  if (bold && !/w:val="(?:0|false|off)"/i.test(bold[0])) return true;
  const hl = rPr.match(/<w:highlight\s+w:val="([^"]+)"/);
  if (hl && hl[1] !== 'none') return true;
  const shd = rPr.match(/<w:shd\s[^>]*w:fill="([0-9a-f]{6})"/i);
  if (shd && !/^(?:ffffff|auto)$/i.test(shd[1])) return true;
  const color = rPr.match(/<w:color\s[^>]*w:val="([0-9a-f]{6})"/i);
  if (color) {
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(color[1].slice(i, i + 2), 16));
    const near = (v: number) => v < 0x50;
    const white = r > 0xe0 && g > 0xe0 && b > 0xe0;
    if (!(near(r) && near(g) && near(b)) && !white) return true;
  }
  return false;
}

const OPTION_START_RE = /^\s*(?:\(([A-Ha-h]|[1-8])\)|([A-Ha-h])\s*[.):\]])/;
const OPTION_INLINE_RE = /(?:^|\s)(?:\([A-Ha-h]\)|[A-Ha-h][.)])\s/g;

/**
 * Reads word/document.xml directly so formatting survives: in an option list, the option written in bold/colour/
 * highlight is the correct one. The marked option gets a trailing "✓", which the text parser reads as the answer.
 * Returns null if the XML can't be read (caller falls back to plain text extraction).
 */
async function docxTextWithMarks(bytes: ArrayBuffer): Promise<string | null> {
  try {
    const JSZip = (await import('jszip')).default;
    const xml = await (await JSZip.loadAsync(bytes)).file('word/document.xml')?.async('text');
    if (!xml) return null;
    const lines: string[] = [];
    let group: { text: string; marked: boolean }[] = []; // consecutive single-option paragraphs
    const flush = () => {
      const marked = group.filter((g) => g.marked);
      // Exactly one marked option among several = the answer. All or several marked = just styling; ignore.
      for (const g of group) lines.push(marked.length === 1 && g.marked && group.length > 1 ? `${g.text} ✓` : g.text);
      group = [];
    };
    for (const para of xml.match(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g) ?? []) {
      type Piece = { text: string; marked: boolean };
      const pieces: Piece[] = [];
      for (const run of para.match(/<w:r(?:\s[^>]*)?>[\s\S]*?<\/w:r>/g) ?? []) {
        const rPr = run.match(/<w:rPr>[\s\S]*?<\/w:rPr>/)?.[0] ?? '';
        let text = '';
        for (const m of run.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\s*\/>|<w:br\s*\/>|<w:cr\s*\/>/g)) {
          text += m[1] !== undefined ? decodeXml(m[1]) : m[0].startsWith('<w:tab') ? ' ' : '\n';
        }
        if (text) pieces.push({ text, marked: runIsMarked(rPr) });
      }
      const full = pieces.map((p) => p.text).join('');
      const optionLike = OPTION_START_RE.test(full);
      const inlineCount = [...full.matchAll(OPTION_INLINE_RE)].length;
      if (optionLike && inlineCount < 2) {
        // Marker ("A)") formatting is ignored: only the option text decides.
        const markerLen = full.match(OPTION_START_RE)![0].length;
        let pos = 0;
        let marked = false;
        for (const p of pieces) {
          const bodyPart = p.text.slice(Math.max(0, markerLen - pos));
          if (p.marked && bodyPart.trim()) marked = true;
          pos += p.text.length;
        }
        group.push({ text: full.replace(/\n/g, ' '), marked });
        continue;
      }
      flush();
      if (inlineCount >= 2) {
        // Several options on one line: mark the emphasised one(s) directly after their text.
        let out: string;
        let pos = 0;
        const markers = [...full.matchAll(OPTION_INLINE_RE)].map((m) => m.index! + (/^\s/.test(m[0]) ? 1 : 0));
        const markedSegments = new Set<number>();
        for (const p of pieces) {
          const body = p.text.replace(/^\s*(?:\([A-Ha-h]\)|[A-Ha-h][.)])?\s*/, '');
          if (p.marked && body.trim()) {
            const bodyPos = pos + (p.text.length - body.length);
            markedSegments.add(markers.filter((m) => m <= bodyPos).length - 1);
          }
          pos += p.text.length;
        }
        if (markedSegments.size === 1) {
          const end = markers[[...markedSegments][0] + 1] ?? full.length;
          out = `${full.slice(0, end).trimEnd()} ✓${end < full.length ? ` ${full.slice(end)}` : ''}`;
        } else out = full;
        lines.push(out.replace(/\n/g, ' '));
        continue;
      }
      lines.push(...full.split('\n'));
    }
    flush();
    return lines.join('\n');
  } catch {
    return null;
  }
}

async function docxText(bytes: ArrayBuffer) {
  const marked = await docxTextWithMarks(bytes);
  if (marked && marked.replace(/\s/g, '').length > 0) return marked;
  const mammoth = await import('mammoth/mammoth.browser');
  try {
    return (await mammoth.extractRawText({ arrayBuffer: bytes })).value;
  } catch {
    throw new ImportError('This DOCX could not be read. It may be damaged or not a real Word document.');
  }
}

async function odtText(bytes: ArrayBuffer) {
  const JSZip = (await import('jszip')).default;
  let xml: string | undefined;
  try {
    xml = await (await JSZip.loadAsync(bytes)).file('content.xml')?.async('text');
  } catch {
    throw new ImportError('This ODT could not be opened. It may be damaged.');
  }
  if (!xml) throw new ImportError('This ODT has no readable text content.');
  return xml
    .replace(/<text:s(?:\s+text:c="(\d+)")?\s*\/>/g, (_, n) => ' '.repeat(Number(n ?? 1)))
    .replace(/<text:tab\s*\/>/g, ' ')
    .replace(/<text:line-break\s*\/>/g, '\n')
    .replace(/<\/text:(?:p|h)>/g, '\n')
    .replace(/<table:table-cell[^>]*>/g, ' ')
    .replace(/<\/table:table-row>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

async function xlsxSheets(bytes: ArrayBuffer) {
  const XLSX = await import('xlsx');
  let workbook;
  try {
    workbook = XLSX.read(new Uint8Array(bytes), { type: 'array' });
  } catch {
    throw new ImportError('This spreadsheet could not be read. It may be damaged or password protected.');
  }
  return workbook.SheetNames.map((name) => ({
    name,
    rows: XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[name], { header: 1, defval: '', raw: false, blankrows: false }),
  }));
}

type PdfTextItem = { str: string; hasEOL?: boolean; transform: number[] };
type PdfJs = {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument(src: { data: Uint8Array }): {
    promise: Promise<{ numPages: number; getPage(n: number): Promise<{ getTextContent(): Promise<{ items: (PdfTextItem | object)[] }> }> }>;
  };
};

// pdf.js is served as a static file (public/pdfjs, copied by scripts/copy-pdfjs.js) and loaded at runtime,
// keeping it out of the Metro bundle. Nothing leaves the device.
// Built lazily and only on web: Hermes (Android) cannot compile `import()` at runtime, and creating this
// at module load threw a SyntaxError that crashed the app as soon as the Import screen opened.
const runtimeImport = (url: string) => (new Function('url', 'return import(url)') as (url: string) => Promise<PdfJs>)(url);

async function pdfText(bytes: ArrayBuffer) {
  if (Platform.OS !== 'web') {
    throw new ImportError('PDF import is not available in this Android build yet. Save the PDF as DOCX or TXT and import that, or use the web preview for now.');
  }
  const pdfjs = await runtimeImport(`${window.location.origin}/pdfjs/pdf.min.mjs`);
  pdfjs.GlobalWorkerOptions.workerSrc = `${window.location.origin}/pdfjs/pdf.worker.min.mjs`;
  let doc;
  try {
    doc = await pdfjs.getDocument({ data: new Uint8Array(bytes) }).promise;
  } catch (error) {
    const message = String((error as Error)?.message ?? error);
    if (/password/i.test(message)) throw new ImportError('This PDF is password protected. Remove the password and import again.');
    throw new ImportError('This PDF could not be opened. It may be damaged.');
  }
  const pages: string[] = [];
  for (let n = 1; n <= doc.numPages; n += 1) {
    const content = await (await doc.getPage(n)).getTextContent();
    let text = '';
    let lastY: number | null = null;
    for (const raw of content.items) {
      if (!('str' in raw)) continue;
      const item = raw as PdfTextItem;
      const y = item.transform[5];
      if (lastY !== null && Math.abs(y - lastY) > 2 && !text.endsWith('\n')) text += '\n';
      text += item.str;
      if (item.hasEOL) text += '\n';
      lastY = y;
    }
    pages.push(text);
  }
  const chars = pages.join('').replace(/\s/g, '').length;
  if (chars < 20 * doc.numPages) {
    throw new ImportError(
      'This PDF has little or no selectable text. It is probably a scan (pages are images). Recall does not do OCR. Use a PDF with real text, or convert it with an OCR tool first.',
    );
  }
  return pages.join('\n');
}

// ---------- entry points ----------

export async function parseFile(name: string, mimeType: string | null | undefined, bytes: ArrayBuffer): Promise<ParseResult> {
  const format = detectFormat(name, mimeType);
  if (!bytes.byteLength) throw new ImportError('This file is empty.');
  if (bytes.byteLength > MAX_FILE_BYTES) throw new ImportError('This file is larger than 10 MB. Split it into smaller files and import them one at a time.');
  switch (format) {
    case 'txt':
      return ensureQuestions(parseText(decodeText(bytes)), 'text file');
    case 'csv': {
      const parsed = Papa.parse<string[]>(decodeText(bytes), { skipEmptyLines: 'greedy' });
      if (!parsed.data.length) throw new ImportError('This CSV has no rows.');
      return ensureQuestions(parseRows([{ name: 'CSV', rows: parsed.data }]), 'CSV');
    }
    case 'xlsx':
      return ensureQuestions(parseRows(await xlsxSheets(bytes)), 'spreadsheet');
    case 'docx':
      return ensureQuestions(parseText(await docxText(bytes)), 'document');
    case 'odt':
      return ensureQuestions(parseText(await odtText(bytes)), 'document');
    case 'pdf':
      return ensureQuestions(parseText(await pdfText(bytes)), 'PDF');
  }
}

export function parsePastedText(text: string) {
  return ensureQuestions(parseText(text), 'text');
}

/** Read a picked document's bytes (web: browser File; Android: content URI via expo-file-system). */
export async function readPickedFile(asset: { uri: string; file?: globalThis.File }): Promise<ArrayBuffer> {
  if (Platform.OS === 'web') return asset.file ? asset.file.arrayBuffer() : (await fetch(asset.uri)).arrayBuffer();
  const { File: FsFile } = await import('expo-file-system');
  return new FsFile(asset.uri).arrayBuffer();
}
