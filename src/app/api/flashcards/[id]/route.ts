import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { dbQuery } from '@/lib/db';
import { logActivity } from '@/lib/activity';

const patchSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  cards: z
    .array(
      z.object({
        id: z.string(),
        front: z.string(),
        back: z.string(),
        sourcePage: z.number().optional(),
        confidence: z.enum(['new', 'hard', 'medium', 'easy']).optional(),
        nextReview: z.string().optional(),
        reviewCount: z.number().optional(),
      })
    )
    .optional(),
  reviewed: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await context.params;
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid deck update.' }, { status: 400 });
  }

  if (parsed.data.title !== undefined) {
    await dbQuery(
      `UPDATE flashcard_decks SET title = $1, updated_at = NOW() WHERE id = $2 AND user_id = $3`,
      [parsed.data.title, id, user.id]
    );
  }
  if (parsed.data.cards !== undefined) {
    await dbQuery(
      `UPDATE flashcard_decks SET cards = $1::jsonb, card_count = $2, updated_at = NOW() WHERE id = $3 AND user_id = $4`,
      [JSON.stringify(parsed.data.cards), parsed.data.cards.length, id, user.id]
    );
  }
  if (parsed.data.reviewed) {
    await logActivity(user.id, 'flashcard_reviewed', 'Completed flashcard review card', { deckId: id });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await context.params;
  await dbQuery(`DELETE FROM flashcard_decks WHERE id = $1 AND user_id = $2`, [id, user.id]);
  return NextResponse.json({ ok: true });
}
