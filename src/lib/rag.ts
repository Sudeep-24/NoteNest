import { dbQuery } from './db';
import type { Citation, DocumentPassage } from './types';

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'of', 'to', 'in', 'for', 'on', 'with', 'at', 'by', 'from', 'about',
  'as', 'into', 'like', 'through', 'after', 'over', 'between', 'out',
  'what', 'which', 'who', 'whom', 'this', 'that', 'these', 'those',
  'and', 'or', 'but', 'if', 'then', 'else', 'when', 'how', 'why', 'can',
  'give', 'me', 'explain', 'tell', 'please', 'does', 'do', 'did',
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

export function scorePassagesByKeyword(
  query: string,
  passages: (DocumentPassage & { embedding?: number[] | null })[],
  queryEmbedding?: number[] | null,
  topK = 5
): (DocumentPassage & { score: number })[] {
  // Check if user asks for a specific page number like "page 3" or "p. 2"
  const pageMatch = query.match(/\b(?:page|pg|p\.?)\s*(\d+)\b/i);
  const requestedPage = pageMatch ? Number(pageMatch[1]) : null;
  const queryTokens = tokenize(query);

  const scored = passages.map((p) => {
    const contentLower = p.content.toLowerCase();
    let score = 0;

    if (requestedPage && p.page_number === requestedPage) {
      score += 8;
    }

    if (queryTokens.length > 0) {
      for (const token of queryTokens) {
        const regex = new RegExp(`\\b${token}\\b`, 'gi');
        const matches = contentLower.match(regex);
        if (matches) {
          score += 1 + Math.min(matches.length, 4) * 0.4;
        } else if (contentLower.includes(token)) {
          score += 0.45;
        }
      }
      // Bonus for exact phrase substring
      const phrase = queryTokens.slice(0, 3).join(' ');
      if (phrase.length > 5 && contentLower.includes(phrase)) {
        score += 2.5;
      }
    }

    // Hybrid vector similarity bonus if embeddings exist on both sides
    if (queryEmbedding && Array.isArray(p.embedding) && p.embedding.length > 0) {
      const sim = cosineSimilarity(queryEmbedding, p.embedding);
      score += Math.max(0, sim) * 6;
    }

    // Slight boost for earlier passages when query is very broad (e.g. "summarize")
    if (/summar|overview|main idea/i.test(query) && p.passage_index < 3) {
      score += 1.2;
    }

    return { ...p, score: Number(score.toFixed(3)) };
  });

  scored.sort((a, b) => b.score - a.score || a.page_number - b.page_number);

  // If no strong keyword matches exist, return first passages as fallback context
  const positive = scored.filter((s) => s.score > 0);
  const selected = positive.length > 0 ? positive.slice(0, topK) : scored.slice(0, Math.min(topK, 3));
  return selected;
}

export async function retrieveRelevantCitations(
  documentId: string,
  documentTitle: string,
  query: string,
  topK = 5
): Promise<Citation[]> {
  const rows = await dbQuery<{
    id: string;
    document_id: string;
    page_number: number;
    passage_index: number;
    content: string;
    embedding: number[] | null;
  }>(
    `SELECT id, document_id, page_number, passage_index, content, embedding
     FROM document_passages
     WHERE document_id = $1
     ORDER BY page_number ASC, passage_index ASC
     LIMIT 250`,
    [documentId]
  );

  if (rows.length === 0) return [];

  const ranked = scorePassagesByKeyword(query, rows, null, topK);
  return ranked.map((r) => ({
    passageId: r.id,
    pageNumber: r.page_number,
    excerpt: r.content,
    documentId: r.document_id,
    documentTitle,
    score: r.score,
  }));
}
