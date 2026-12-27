import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { dbQuery } from '@/lib/db';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await context.params;

  const rows = await dbQuery(
    `SELECT d.*, s.name AS subject_name, s.color AS subject_color
     FROM documents d
     LEFT JOIN subjects s ON s.id = d.subject_id
     WHERE d.id = $1 AND d.user_id = $2
     LIMIT 1`,
    [id, user.id]
  );

  if (rows.length === 0) {
    return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
  }

  const [passages, notes] = await Promise.all([
    dbQuery(
      `SELECT id, document_id, page_number, passage_index, content
       FROM document_passages
       WHERE document_id = $1
       ORDER BY page_number ASC, passage_index ASC`,
      [id]
    ),
    dbQuery(
      `SELECT id, title, style, difficulty, created_at
       FROM study_notes
       WHERE document_id = $1 AND user_id = $2
       ORDER BY created_at DESC`,
      [id, user.id]
    ),
  ]);

  return NextResponse.json({
    document: rows[0],
    passages,
    notes,
  });
}

const patchSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  subjectId: z.string().nullable().optional(),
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
    return NextResponse.json({ error: 'Invalid update data.' }, { status: 400 });
  }

  const existing = await dbQuery(
    `SELECT id FROM documents WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [id, user.id]
  );
  if (existing.length === 0) {
    return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
  }

  if (parsed.data.title !== undefined) {
    await dbQuery(
      `UPDATE documents SET title = $1, updated_at = NOW() WHERE id = $2 AND user_id = $3`,
      [parsed.data.title, id, user.id]
    );
  }
  if (parsed.data.subjectId !== undefined) {
    await dbQuery(
      `UPDATE documents SET subject_id = $1, updated_at = NOW() WHERE id = $2 AND user_id = $3`,
      [parsed.data.subjectId, id, user.id]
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

  await dbQuery(`DELETE FROM documents WHERE id = $1 AND user_id = $2`, [id, user.id]);
  return NextResponse.json({ ok: true });
}
