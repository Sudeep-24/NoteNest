import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { dbQuery } from '@/lib/db';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await context.params;

  const convs = await dbQuery(
    `SELECT c.*, d.title AS document_title
     FROM chat_conversations c
     LEFT JOIN documents d ON d.id = c.document_id
     WHERE c.id = $1 AND c.user_id = $2
     LIMIT 1`,
    [id, user.id]
  );

  if (convs.length === 0) {
    return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
  }

  const messages = await dbQuery(
    `SELECT id, conversation_id, role, content, citations, model_used, created_at
     FROM chat_messages
     WHERE conversation_id = $1
     ORDER BY created_at ASC`,
    [id]
  );

  return NextResponse.json({ conversation: convs[0], messages });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await context.params;
  await dbQuery(`DELETE FROM chat_conversations WHERE id = $1 AND user_id = $2`, [id, user.id]);
  return NextResponse.json({ ok: true });
}
