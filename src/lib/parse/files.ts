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

async function docxText(bytes: ArrayBuffer) {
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
