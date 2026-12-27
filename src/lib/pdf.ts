import { extractText, getDocumentProxy } from 'unpdf';
import { generateId } from './utils';

export const MAX_FILE_SIZE_BYTES = 12 * 1024 * 1024; // 12 MB
export const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'text/plain',
  'text/markdown',
  'text/x-markdown',
];
export const ALLOWED_EXTENSIONS = ['.pdf', '.txt', '.md', '.markdown'];

export interface ExtractedPage {
  pageNumber: number;
  text: string;
}

export interface DocumentExtractionResult {
  pages: ExtractedPage[];
  fullText: string;
  pageCount: number;
  needsOcr: boolean;
  warning?: string;
}

export function validateUploadFile(file: {
  name: string;
  size: number;
  type: string;
}): { valid: true } | { valid: false; error: string } {
  if (!file || file.size === 0) {
    return { valid: false, error: 'The selected file is empty.' };
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File exceeds the 12 MB limit for serverless free-tier processing (${(file.size / 1024 / 1024).toFixed(1)} MB).`,
    };
  }
  const lower = file.name.toLowerCase();
  const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
  const hasAllowedMime = ALLOWED_MIME_TYPES.includes(file.type);
  if (!hasAllowedExt && !hasAllowedMime) {
    return {
      valid: false,
      error: 'Only PDF (.pdf), plain text (.txt), and Markdown (.md) files are supported.',
    };
  }
  return { valid: true };
}

export function extractTextPagesFromPlain(rawText: string): DocumentExtractionResult {
  const cleaned = rawText.replace(/\r\n/g, '\n').trim();
  if (!cleaned) {
    return {
      pages: [],
      fullText: '',
      pageCount: 0,
      needsOcr: false,
      warning: 'No readable text was found in this file.',
    };
  }
  // Group ~2400 chars into logical "pages" for consistent page-based citations
  const PAGE_SIZE = 2400;
  const pages: ExtractedPage[] = [];
  let cursor = 0;
  let pageNum = 1;
  while (cursor < cleaned.length) {
    let end = Math.min(cursor + PAGE_SIZE, cleaned.length);
    if (end < cleaned.length) {
      const breakIdx = cleaned.lastIndexOf('\n\n', end);
      if (breakIdx > cursor + 400) end = breakIdx;
    }
    const slice = cleaned.slice(cursor, end).trim();
    if (slice) {
      pages.push({ pageNumber: pageNum++, text: slice });
    }
    cursor = end;
  }
  const fullText = pages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n');
  return { pages, fullText, pageCount: pages.length, needsOcr: false };
}

export async function extractPagesFromPdfBuffer(
  buffer: Buffer
): Promise<DocumentExtractionResult> {
  // Check PDF magic header %PDF-
  const header = buffer.subarray(0, 8).toString('latin1');
  if (!header.includes('%PDF-')) {
    throw new Error('This file does not appear to be a valid PDF document.');
  }

  try {
    const uint8 = new Uint8Array(buffer);
    const pdf = await getDocumentProxy(uint8);
    const { totalPages, text } = await extractText(pdf, { mergePages: false });

    const pageTexts = Array.isArray(text) ? text : [String(text ?? '')];
    const pages: ExtractedPage[] = pageTexts
      .map((t, idx) => ({
        pageNumber: idx + 1,
        text: String(t ?? '').replace(/\s+/g, ' ').trim(),
      }))
      .filter((p) => p.text.length > 0);

    const totalChars = pages.reduce((acc, p) => acc + p.text.length, 0);
    const needsOcr = totalChars < Math.max(40, totalPages * 15);

    const fullText = pages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n');
    return {
      pages,
      fullText,
      pageCount: Math.max(1, totalPages || pages.length),
      needsOcr,
      warning: needsOcr
        ? 'Very little selectable text was detected. This PDF may be scanned or image-based.'
        : undefined,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/password|encrypted/i.test(msg)) {
      throw new Error('This PDF is password-protected. Please unlock it before uploading.');
    }
    throw new Error(`Failed to extract text from PDF: ${msg.slice(0, 140)}`);
  }
}

export interface PassageInput {
  id: string;
  pageNumber: number;
  passageIndex: number;
  content: string;
}

export function chunkPagesIntoPassages(
  pages: ExtractedPage[],
  options: { maxChars?: number; overlapChars?: number } = {}
): PassageInput[] {
  const maxChars = options.maxChars ?? 900;
  const overlapChars = options.overlapChars ?? 120;
  const passages: PassageInput[] = [];
  let passageIndex = 0;

  for (const page of pages) {
    const text = page.text.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    if (text.length <= maxChars) {
      passages.push({
        id: generateId('psg'),
        pageNumber: page.pageNumber,
        passageIndex: passageIndex++,
        content: text,
      });
      continue;
    }

    let start = 0;
    while (start < text.length) {
      let end = Math.min(start + maxChars, text.length);
      if (end < text.length) {
        const sentenceBreak = Math.max(
          text.lastIndexOf('. ', end),
          text.lastIndexOf('? ', end),
          text.lastIndexOf('! ', end)
        );
        if (sentenceBreak > start + maxChars * 0.45) {
          end = sentenceBreak + 1;
        }
      }
      const chunk = text.slice(start, end).trim();
      if (chunk.length > 20) {
        passages.push({
          id: generateId('psg'),
          pageNumber: page.pageNumber,
          passageIndex: passageIndex++,
          content: chunk,
        });
      }
      if (end >= text.length) break;
      start = Math.max(end - overlapChars, start + 100);
    }
  }

  return passages;
}

export function parseGeminiOcrOutput(raw: string): ExtractedPage[] {
  const parts = raw.split(/---\s*PAGE\s+(\d+)\s*---/i);
  const pages: ExtractedPage[] = [];
  if (parts.length <= 1) {
    return extractTextPagesFromPlain(raw).pages;
  }
  for (let i = 1; i < parts.length; i += 2) {
    const pageNum = Number(parts[i]) || Math.ceil(i / 2);
    const body = (parts[i + 1] ?? '').trim();
    if (body) {
      pages.push({ pageNumber: pageNum, text: body });
    }
  }
  return pages;
}
