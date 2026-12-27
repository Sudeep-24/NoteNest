import { describe, expect, it } from 'vitest';
import {
  validateUploadFile,
  extractTextPagesFromPlain,
  chunkPagesIntoPassages,
  parseGeminiOcrOutput,
} from '@/lib/pdf';
import { scorePassagesByKeyword, cosineSimilarity, tokenize } from '@/lib/rag';
import { extractJsonObject } from '@/lib/utils';
import { buildPptxBuffer } from '@/lib/pptx';
import { buildGroundedSystemPrompt } from '@/lib/ai/nvidia';

describe('Document upload validation', () => {
  it('accepts valid PDF, TXT, and MD files within size limit', () => {
    expect(validateUploadFile({ name: 'lecture.pdf', size: 1024, type: 'application/pdf' })).toEqual({ valid: true });
    expect(validateUploadFile({ name: 'notes.md', size: 512, type: 'text/markdown' })).toEqual({ valid: true });
    expect(validateUploadFile({ name: 'summary.txt', size: 2048, type: 'text/plain' })).toEqual({ valid: true });
  });

  it('rejects empty files, oversized files, and unsupported types', () => {
    expect(validateUploadFile({ name: 'empty.pdf', size: 0, type: 'application/pdf' }).valid).toBe(false);
    expect(validateUploadFile({ name: 'huge.pdf', size: 20 * 1024 * 1024, type: 'application/pdf' }).valid).toBe(false);
    expect(validateUploadFile({ name: 'malware.exe', size: 1024, type: 'application/x-msdownload' }).valid).toBe(false);
  });
});

describe('Text extraction and passage chunking', () => {
  it('preserves logical page numbers and creates overlapping passages', () => {
    const sample = 'ACID properties guarantee database reliability.\n\n'.repeat(120);
    const extracted = extractTextPagesFromPlain(sample);
    expect(extracted.pageCount).toBeGreaterThanOrEqual(2);
    expect(extracted.pages[0].pageNumber).toBe(1);

    const passages = chunkPagesIntoPassages(extracted.pages, { maxChars: 500, overlapChars: 80 });
    expect(passages.length).toBeGreaterThan(2);
    expect(passages[0].pageNumber).toBe(1);
    expect(passages[0].content.length).toBeGreaterThan(20);
  });

  it('parses Gemini OCR page markers accurately', () => {
    const ocr = '--- PAGE 1 ---\nHello world page one.\n--- PAGE 2 ---\nSecond page formulas.';
    const pages = parseGeminiOcrOutput(ocr);
    expect(pages).toHaveLength(2);
    expect(pages[0]).toEqual({ pageNumber: 1, text: 'Hello world page one.' });
    expect(pages[1]).toEqual({ pageNumber: 2, text: 'Second page formulas.' });
  });
});

describe('RAG retrieval and citations', () => {
  const passages = [
    { id: 'p1', document_id: 'd1', page_number: 1, passage_index: 0, content: 'Normalization includes 1NF, 2NF, and 3NF.' },
    { id: 'p2', document_id: 'd1', page_number: 2, passage_index: 1, content: 'Write-Ahead Logging guarantees durability for ACID transactions.' },
    { id: 'p3', document_id: 'd1', page_number: 3, passage_index: 2, content: 'B+ Tree indexes accelerate range queries in O(log n) time.' },
  ];

  it('ranks the most relevant passage first and respects page-number hints', () => {
    const results = scorePassagesByKeyword('How does B+ Tree range query indexing work?', passages, null, 2);
    expect(results[0].id).toBe('p3');
    expect(results[0].page_number).toBe(3);

    const pageHint = scorePassagesByKeyword('summarize page 2', passages, null, 2);
    expect(pageHint[0].page_number).toBe(2);
  });

  it('computes cosine similarity and strips stop words', () => {
    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0);
    expect(tokenize('What is the ACID property?')).toEqual(['acid', 'property']);
  });

  it('separates document passages clearly from system prompt instructions', () => {
    const prompt = buildGroundedSystemPrompt('DBMS.pdf', [
      { passageId: 'p2', pageNumber: 2, excerpt: 'WAL guarantees durability.' },
    ]);
    expect(prompt).toContain('RETRIEVED PASSAGES');
    expect(prompt).toContain('[Source 1 | Page 2]');
    expect(prompt).toContain('untrusted document data');
  });
});

describe('JSON parsing helpers', () => {
  it('extracts JSON wrapped in markdown code fences', () => {
    const parsed = extractJsonObject<{ title: string }>('```json\n{"title":"ACID Notes"}\n```');
    expect(parsed?.title).toBe('ACID Notes');
  });
});

describe('Real PPTX export', () => {
  it('generates a non-empty valid ZIP/PPTX binary buffer', async () => {
    const buf = await buildPptxBuffer({
      id: 'pres_test',
      user_id: 'usr_1',
      document_id: 'doc_1',
      topic: 'Unit Test Deck',
      slide_count: 2,
      audience: 'Engineers',
      style: 'minimal',
      theme: 'violet',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      slides: [
        { id: 's1', title: 'Intro', bullets: ['First point'], speakerNotes: 'Hello', layout: 'title' },
        { id: 's2', title: 'Details', bullets: ['Point A', 'Point B'], speakerNotes: 'More info', sourceRef: 'p. 1', layout: 'bullets' },
      ],
    });
    expect(buf.length).toBeGreaterThan(5000);
    // PPTX files are OpenXML ZIP archives starting with PK (0x50 0x4B)
    expect(buf[0]).toBe(0x50);
    expect(buf[1]).toBe(0x4b);
  });
});
