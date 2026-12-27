import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { dbQuery } from '@/lib/db';
import { generateId, SUBJECT_COLORS } from '@/lib/utils';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const subjects = await dbQuery(
    `SELECT s.id, s.user_id, s.name, s.color, s.icon, s.created_at,
            COUNT(d.id)::int AS document_count
     FROM subjects s
     LEFT JOIN documents d ON d.subject_id = s.id AND d.user_id = $1
     WHERE s.user_id = $1
     GROUP BY s.id
     ORDER BY s.name ASC`,
    [user.id]
  );

  return NextResponse.json({ subjects });
}

const createSchema = z.object({
  name: z.string().trim().min(1).max(60),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  icon: z.string().max(32).optional(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Please provide a valid subject name.' }, { status: 400 });
  }

  const id = generateId('sub');
  const color = parsed.data.color || SUBJECT_COLORS[Math.floor(Math.random() * SUBJECT_COLORS.length)];
  const icon = parsed.data.icon || 'book';

  await dbQuery(
    `INSERT INTO subjects (id, user_id, name, color, icon) VALUES ($1, $2, $3, $4, $5)`,
    [id, user.id, parsed.data.name, color, icon]
  );

  return NextResponse.json({
    subject: { id, user_id: user.id, name: parsed.data.name, color, icon, document_count: 0 },
  });
}
