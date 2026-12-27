import { GoogleGenAI } from '@google/genai';
import { extractJsonObject, generateId } from '../utils';
import type { Flashcard, QuizQuestion, SlideData } from '../types';

export const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite';
const FALLBACK_GEMINI_MODELS = [
  DEFAULT_GEMINI_MODEL,
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite',
];

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

export class AiProviderError extends Error {
  status: number;
  provider: 'gemini' | 'nvidia';
  isQuota: boolean;
  constructor(provider: 'gemini' | 'nvidia', message: string, status = 502, isQuota = false) {
    super(message);
    this.name = 'AiProviderError';
    this.provider = provider;
    this.status = status;
    this.isQuota = isQuota;
  }
}

export async function callGeminiText(
  prompt: string,
  options: { systemInstruction?: string; model?: string; json?: boolean; temperature?: number } = {}
): Promise<{ text: string; model: string }> {
  const client = getGeminiClient();
  if (!client) {
    throw new AiProviderError('gemini', 'GEMINI_API_KEY is not configured.', 503);
  }

  const modelsToTry = options.model
    ? [options.model, ...FALLBACK_GEMINI_MODELS.filter((m) => m !== options.model)]
    : FALLBACK_GEMINI_MODELS;

  let lastError: Error | null = null;

  for (const model of modelsToTry) {
    try {
      const response = await client.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction: options.systemInstruction,
          temperature: options.temperature ?? 0.3,
          ...(options.json ? { responseMimeType: 'application/json' } : {}),
        },
      });
      const text = response.text ?? '';
      if (!text.trim()) {
        throw new Error('Empty response returned by Gemini.');
      }
      return { text, model };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      const isQuota = /429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(msg);
      lastError = new AiProviderError(
        'gemini',
        isQuota
          ? 'Gemini free-tier quota is temporarily exhausted. Please try again shortly or browse your saved materials.'
          : `Gemini request failed (${model}): ${msg.slice(0, 180)}`,
        isQuota ? 429 : 502,
        isQuota
      );
      if (isQuota) break;
    }
  }

  throw lastError ?? new AiProviderError('gemini', 'Failed to get response from Gemini.');
}

export async function extractScannedPdfWithGemini(
  pdfBuffer: Buffer,
  filename: string
): Promise<string> {
  const client = getGeminiClient();
  if (!client) {
    throw new AiProviderError('gemini', 'GEMINI_API_KEY is not configured for OCR.', 503);
  }

  // Only attempt inline base64 for PDFs up to 8 MB to stay within free/serverless limits
  if (pdfBuffer.length > 8 * 1024 * 1024) {
    throw new AiProviderError(
      'gemini',
      'Scanned PDF is too large for inline OCR (max 8 MB on free tier). Please upload a smaller or searchable PDF.',
      413
    );
  }

  try {
    const response = await client.models.generateContent({
      model: DEFAULT_GEMINI_MODEL,
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType: 'application/pdf',
                data: pdfBuffer.toString('base64'),
              },
            },
            {
              text: `Extract all readable text from this PDF ("${filename}") page by page. Prefix each page with "--- PAGE N ---". Do not invent or summarize content; preserve actual wording faithfully.`,
            },
          ],
        },
      ],
    });
    return response.text ?? '';
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    const isQuota = /429|RESOURCE_EXHAUSTED|quota/i.test(msg);
    throw new AiProviderError(
      'gemini',
      isQuota
        ? 'Gemini quota reached while reading scanned PDF.'
        : `Could not read scanned PDF with Gemini: ${msg.slice(0, 160)}`,
      isQuota ? 429 : 502,
      isQuota
    );
  }
}

export async function generateEmbedding(text: string): Promise<number[] | null> {
  const client = getGeminiClient();
  if (!client) return null;
  const models = ['gemini-embedding-001', 'text-embedding-004'];
  for (const model of models) {
    try {
      const res = await client.models.embedContent({
        model,
        contents: text.slice(0, 2000),
      });
      const values = res.embeddings?.[0]?.values;
      if (Array.isArray(values) && values.length > 0) {
        return values.slice(0, 256); // compact stored dimension for fast JSONB fallback
      }
    } catch {
      // Fall back gracefully to keyword/FTS search when embedding model is unavailable on free quota
    }
  }
  return null;
}

export interface GeneratedNotesResult {
  title: string;
  content_markdown: string;
  key_concepts: string[];
  page_references: number[];
  model: string;
}

export async function generateStudyNotes(params: {
  documentTitle: string;
  sourceText: string;
  style: string;
  length: string;
  difficulty: string;
  pageRange?: string;
}): Promise<GeneratedNotesResult> {
  const styleDesc: Record<string, string> = {
    quick_revision: 'concise bullet-point quick revision sheet with high-yield takeaways',
    detailed: 'comprehensive, well-structured study notes with headings, bullets, explanations, and examples from the source',
    exam_prep: 'exam preparation guide with likely questions, model answers, formulas/rules, and common traps',
    key_concepts: 'structured breakdown of core concepts and how they connect',
    definitions: 'glossary-style structured definitions with plain-language clarifications',
    chapter_summary: 'executive chapter summary organized chronologically by section/page',
  };

  const prompt = `You are NoteNest's academic study assistant.
Create grounded study notes strictly from the provided source text.
CRITICAL RULES:
- Use ONLY facts present in the source text below. Do NOT invent unsupported information.
- Cite page numbers inline like (p. 2) whenever the source specifies [Page N].
- Output ONLY valid JSON matching this schema:
{
  "title": "Clear concise note title",
  "content_markdown": "Rich Markdown content with ## headings, bullet points, bold terms, tables if helpful, and (p. X) citations",
  "key_concepts": ["Concept 1", "Concept 2", "Concept 3"],
  "page_references": [1, 2]
}

Document: "${params.documentTitle}"
${params.pageRange ? `Target Page Range: ${params.pageRange}` : ''}
Requested Style: ${styleDesc[params.style] || params.style}
Length: ${params.length}
Difficulty Level: ${params.difficulty}

--- SOURCE DOCUMENT TEXT ---
${params.sourceText.slice(0, 26000)}
--- END SOURCE ---`;

  const { text, model } = await callGeminiText(prompt, {
    json: true,
    temperature: 0.25,
    systemInstruction:
      'You are an accurate academic note-taking assistant. Never hallucinate facts beyond the source document. Always return valid JSON.',
  });

  const parsed = extractJsonObject<{
    title?: string;
    content_markdown?: string;
    key_concepts?: string[];
    page_references?: number[];
  }>(text);

  if (!parsed || !parsed.content_markdown) {
    return {
      title: `${params.documentTitle} — Study Notes`,
      content_markdown: text,
      key_concepts: [],
      page_references: [1],
      model,
    };
  }

  return {
    title: parsed.title || `${params.documentTitle} — Study Notes`,
    content_markdown: parsed.content_markdown,
    key_concepts: Array.isArray(parsed.key_concepts) ? parsed.key_concepts.slice(0, 12) : [],
    page_references: Array.isArray(parsed.page_references)
      ? parsed.page_references.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0)
      : [1],
    model,
  };
}

export async function generatePresentationSlides(params: {
  documentTitle: string;
  topic: string;
  sourceText: string;
  slideCount: number;
  audience: string;
  style: string;
}): Promise<{ slides: SlideData[]; model: string }> {
  const count = Math.max(3, Math.min(14, params.slideCount));
  const prompt = `Create a structured ${count}-slide PowerPoint deck outline based ONLY on the source document below.
Topic: "${params.topic}"
Document: "${params.documentTitle}"
Audience: ${params.audience}
Presentation Style: ${params.style}

Return ONLY valid JSON:
{
  "slides": [
    {
      "title": "Slide title",
      "bullets": ["Concise point 1 (max 18 words)", "Concise point 2", "Concise point 3"],
      "speakerNotes": "Helpful presenter narration citing facts from the source.",
      "sourceRef": "p. 1",
      "layout": "title"
    }
  ]
}
Use layout "title" for slide 1, "summary" for the final slide, and "bullets" or "two-column" for middle slides. Include 3-5 crisp bullets per content slide.

--- SOURCE TEXT ---
${params.sourceText.slice(0, 24000)}
--- END SOURCE ---`;

  const { text, model } = await callGeminiText(prompt, {
    json: true,
    temperature: 0.3,
  });

  const parsed = extractJsonObject<{ slides?: Partial<SlideData>[] }>(text);
  const rawSlides = Array.isArray(parsed?.slides) ? parsed.slides : [];

  if (rawSlides.length === 0) {
    throw new AiProviderError('gemini', 'Could not parse generated slide outline. Please retry.');
  }

  const slides: SlideData[] = rawSlides.slice(0, count).map((s, idx) => ({
    id: generateId('sld'),
    title: String(s.title || `Slide ${idx + 1}`),
    bullets: Array.isArray(s.bullets) ? s.bullets.map(String).filter(Boolean).slice(0, 6) : [],
    speakerNotes: String(s.speakerNotes || ''),
    sourceRef: s.sourceRef ? String(s.sourceRef) : undefined,
    layout:
      idx === 0
        ? 'title'
        : idx === rawSlides.length - 1
          ? 'summary'
          : s.layout === 'two-column'
            ? 'two-column'
            : 'bullets',
  }));

  return { slides, model };
}

export async function generateFlashcards(params: {
  documentTitle: string;
  sourceText: string;
  cardCount: number;
}): Promise<{ title: string; cards: Flashcard[]; model: string }> {
  const count = Math.max(3, Math.min(25, params.cardCount));
  const prompt = `Create ${count} high-yield question-and-answer study flashcards strictly from the source document below.
Document: "${params.documentTitle}"
Return ONLY valid JSON:
{
  "title": "Deck title",
  "cards": [
    {
      "front": "Clear concise question or term",
      "back": "Accurate concise answer grounded in the source",
      "sourcePage": 1
    }
  ]
}

--- SOURCE TEXT ---
${params.sourceText.slice(0, 22000)}
--- END SOURCE ---`;

  const { text, model } = await callGeminiText(prompt, {
    json: true,
    temperature: 0.3,
  });

  const parsed = extractJsonObject<{ title?: string; cards?: Partial<Flashcard>[] }>(text);
  const rawCards = Array.isArray(parsed?.cards) ? parsed.cards : [];
  if (rawCards.length === 0) {
    throw new AiProviderError('gemini', 'Could not parse generated flashcards. Please retry.');
  }

  const cards: Flashcard[] = rawCards.slice(0, count).map((c) => ({
    id: generateId('crd'),
    front: String(c.front || 'Question'),
    back: String(c.back || 'Answer'),
    sourcePage: Number(c.sourcePage) > 0 ? Number(c.sourcePage) : 1,
    confidence: 'new',
    reviewCount: 0,
  }));

  return {
    title: parsed?.title || `${params.documentTitle} Flashcards`,
    cards,
    model,
  };
}

export async function generateQuiz(params: {
  documentTitle: string;
  sourceText: string;
  questionCount: number;
  difficulty: 'easy' | 'medium' | 'hard';
}): Promise<{ title: string; questions: QuizQuestion[]; model: string }> {
  const count = Math.max(3, Math.min(20, params.questionCount));
  const prompt = `Create a ${count}-question multiple-choice quiz (${params.difficulty} difficulty) strictly grounded in the source document below.
Document: "${params.documentTitle}"
Return ONLY valid JSON:
{
  "title": "Quiz title",
  "questions": [
    {
      "question": "Clear question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Why this option is correct based on the source.",
      "sourcePage": 1
    }
  ]
}
Every question MUST have exactly 4 distinct options and a valid correctIndex between 0 and 3.

--- SOURCE TEXT ---
${params.sourceText.slice(0, 22000)}
--- END SOURCE ---`;

  const { text, model } = await callGeminiText(prompt, {
    json: true,
    temperature: 0.3,
  });

  const parsed = extractJsonObject<{ title?: string; questions?: Partial<QuizQuestion>[] }>(text);
  const rawQuestions = Array.isArray(parsed?.questions) ? parsed.questions : [];
  const validQuestions: QuizQuestion[] = rawQuestions
    .filter(
      (q) =>
        q.question &&
        Array.isArray(q.options) &&
        q.options.length === 4 &&
        typeof q.correctIndex === 'number' &&
        q.correctIndex >= 0 &&
        q.correctIndex < 4
    )
    .slice(0, count)
    .map((q) => ({
      id: generateId('q'),
      question: String(q.question),
      options: (q.options as string[]).map(String),
      correctIndex: q.correctIndex as number,
      explanation: String(q.explanation || 'Grounded in the uploaded study document.'),
      sourcePage: Number(q.sourcePage) > 0 ? Number(q.sourcePage) : 1,
    }));

  if (validQuestions.length === 0) {
    throw new AiProviderError('gemini', 'Could not produce valid quiz questions. Please retry.');
  }

  return {
    title: parsed?.title || `${params.documentTitle} Quiz (${params.difficulty})`,
    questions: validQuestions,
    model,
  };
}
