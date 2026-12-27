import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { dbQuery } from '@/lib/db';

const patchSchema = z.object({
  topic: z.string().trim().min(1).max(160).optional(),
  theme: z.enum(['violet', 'navy', 'emerald', 'minimal', 'amber']).optional(),
  slides: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        bullets: z.array(z.string()),
        speakerNotes: z.string().default(''),
        sourceRef: z.string().optional(),
        layout: z.enum(['title', 'bullets', 'two-column', 'summary']).optional(),
      })
    )
    .optional(),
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
    return NextResponse.json({ error: 'Invalid presentation update.' }, { status: 400 });
  }

  if (parsed.data.topic !== undefined) {
    await dbQuery(
      `UPDATE presentations SET topic = $1, updated_at = NOW() WHERE id = $2 AND user_id = $3`,
      [parsed.data.topic, id, user.id]
    );
  }
  if (parsed.data.theme !== undefined) {
    await dbQuery(
      `UPDATE presentations SET theme = $1, updated_at = NOW() WHERE id = $2 AND user_id = $3`,
      [parsed.data.theme, id, user.id]
    );
  }
  if (parsed.data.slides !== undefined) {
    await dbQuery(
      `UPDATE presentations SET slides = $1::jsonb, slide_count = $2, updated_at = NOW() WHERE id = $3 AND user_id = $4`,
      [JSON.stringify(parsed.data.slides), parsed.data.slides.length, id, user.id]
    );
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
  await dbQuery(`DELETE FROM presentations WHERE id = $1 AND user_id = $2`, [id, user.id]);
  return NextResponse.json({ ok: true });
}
