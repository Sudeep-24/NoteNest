import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { dbQuery } from '@/lib/db';
import { generateId } from '@/lib/utils';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const conversations = await dbQuery(
    `SELECT c.*, d.title AS document_title,
            (SELECT content FROM chat_messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message
     FROM chat_conversations c
     LEFT JOIN documents d ON d.id = c.document_id
     WHERE c.user_id = $1
     ORDER BY c.updated_at DESC`,
    [user.id]
  );

  return NextResponse.json({ conversations });
}

const createSchema = z.object({
  documentId: z.string().min(1).nullable().optional(),
  title: z.string().trim().min(1).max(120).optional(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid conversation data.' }, { status: 400 });
  }

  const id = generateId('conv');
  const title = parsed.data.title || 'New Study Chat';

  await dbQuery(
    `INSERT INTO chat_conversations (id, user_id, document_id, title)
     VALUES ($1, $2, $3, $4)`,
    [id, user.id, parsed.data.documentId ?? null, title]
  );

  return NextResponse.json({
    conversation: {
      id,
      user_id: user.id,
      document_id: parsed.data.documentId ?? null,
      title,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  });
}
