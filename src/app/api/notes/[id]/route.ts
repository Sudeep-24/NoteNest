import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { dbQuery } from '@/lib/db';

const patchSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  content_markdown: z.string().min(1).optional(),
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
    return NextResponse.json({ error: 'Invalid note update.' }, { status: 400 });
  }

  if (parsed.data.title !== undefined) {
    await dbQuery(
      `UPDATE study_notes SET title = $1, updated_at = NOW() WHERE id = $2 AND user_id = $3`,
      [parsed.data.title, id, user.id]
    );
  }
  if (parsed.data.content_markdown !== undefined) {
    await dbQuery(
      `UPDATE study_notes SET content_markdown = $1, updated_at = NOW() WHERE id = $2 AND user_id = $3`,
      [parsed.data.content_markdown, id, user.id]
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
  await dbQuery(`DELETE FROM study_notes WHERE id = $1 AND user_id = $2`, [id, user.id]);
  return NextResponse.json({ ok: true });
}
