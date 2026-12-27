import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { dbQuery } from '@/lib/db';
import { checkAndIncrementUsage, logActivity, QuotaExceededError } from '@/lib/activity';
import { generateFlashcards, AiProviderError } from '@/lib/ai/gemini';
import { generateId } from '@/lib/utils';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const decks = await dbQuery(
    `SELECT f.*, d.title AS document_title
     FROM flashcard_decks f
     LEFT JOIN documents d ON d.id = f.document_id
     WHERE f.user_id = $1
     ORDER BY f.updated_at DESC`,
    [user.id]
  );

  return NextResponse.json({ decks });
}

const createSchema = z.object({
  documentId: z.string().min(1),
  cardCount: z.number().int().min(3).max(20).default(8),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid flashcard request.' }, { status: 400 });
  }

  const docs = await dbQuery<{ id: string; title: string; extracted_text: string | null }>(
    `SELECT id, title, extracted_text FROM documents WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [parsed.data.documentId, user.id]
  );
  const doc = docs[0];
  if (!doc || !doc.extracted_text) {
    return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
  }

  try {
    await checkAndIncrementUsage(user.id, 'gemini', user.is_demo);

    const { title, cards, model } = await generateFlashcards({
      documentTitle: doc.title,
      sourceText: doc.extracted_text,
      cardCount: parsed.data.cardCount,
    });

    const id = generateId('deck');
    await dbQuery(
      `INSERT INTO flashcard_decks (id, user_id, document_id, title, description, card_count, cards)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
      [
        id,
        user.id,
        doc.id,
        title,
        `Generated from ${doc.title}`,
        cards.length,
        JSON.stringify(cards),
      ]
    );

    await logActivity(user.id, 'flashcard_created', `Created deck "${title}" (${cards.length} cards)`, {
      deckId: id,
      model,
    });

    return NextResponse.json({
      deck: {
        id,
        user_id: user.id,
        document_id: doc.id,
        document_title: doc.title,
        title,
        description: `Generated from ${doc.title}`,
        card_count: cards.length,
        cards,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    });
  } catch (err) {
    if (err instanceof QuotaExceededError) {
      return NextResponse.json({ error: err.message }, { status: 429 });
    }
    if (err instanceof AiProviderError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[Flashcards Create Error]', err);
    return NextResponse.json({ error: 'Failed to generate flashcards.' }, { status: 500 });
  }
}
