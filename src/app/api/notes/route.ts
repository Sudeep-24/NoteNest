import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { dbQuery } from '@/lib/db';
import { checkAndIncrementUsage, logActivity, QuotaExceededError } from '@/lib/activity';
import { generateStudyNotes, AiProviderError } from '@/lib/ai/gemini';
import { generateId } from '@/lib/utils';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const notes = await dbQuery(
    `SELECT n.*, d.title AS document_title
     FROM study_notes n
     LEFT JOIN documents d ON d.id = n.document_id
     WHERE n.user_id = $1
     ORDER BY n.updated_at DESC`,
    [user.id]
  );

  return NextResponse.json({ notes });
}

const createSchema = z.object({
  documentId: z.string().min(1),
  style: z
    .enum([
      'quick_revision',
      'detailed',
      'exam_prep',
      'key_concepts',
      'definitions',
      'chapter_summary',
    ])
    .default('detailed'),
  length: z.enum(['short', 'medium', 'comprehensive']).default('medium'),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('intermediate'),
  pageRange: z.string().max(40).optional(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid note configuration.' }, { status: 400 });
  }

  const docs = await dbQuery<{ id: string; title: string; extracted_text: string | null }>(
    `SELECT id, title, extracted_text FROM documents WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [parsed.data.documentId, user.id]
  );
  const doc = docs[0];
  if (!doc || !doc.extracted_text) {
    return NextResponse.json(
      { error: 'Document not found or has no extracted text.' },
      { status: 404 }
    );
  }

  try {
    await checkAndIncrementUsage(user.id, 'gemini', user.is_demo);

    const generated = await generateStudyNotes({
      documentTitle: doc.title,
      sourceText: doc.extracted_text,
      style: parsed.data.style,
      length: parsed.data.length,
      difficulty: parsed.data.difficulty,
      pageRange: parsed.data.pageRange,
    });

    const id = generateId('note');
    await dbQuery(
      `INSERT INTO study_notes
        (id, user_id, document_id, title, style, length, difficulty, content_markdown, key_concepts, page_references)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb)`,
      [
        id,
        user.id,
        doc.id,
        generated.title,
        parsed.data.style,
        parsed.data.length,
        parsed.data.difficulty,
        generated.content_markdown,
        JSON.stringify(generated.key_concepts),
        JSON.stringify(generated.page_references),
      ]
    );

    await logActivity(user.id, 'note_generated', `Generated "${generated.title}"`, {
      noteId: id,
      documentId: doc.id,
      model: generated.model,
    });

    return NextResponse.json({
      note: {
        id,
        user_id: user.id,
        document_id: doc.id,
        document_title: doc.title,
        title: generated.title,
        style: parsed.data.style,
        length: parsed.data.length,
        difficulty: parsed.data.difficulty,
        content_markdown: generated.content_markdown,
        key_concepts: generated.key_concepts,
        page_references: generated.page_references,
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
    console.error('[Notes Generate Error]', err);
    return NextResponse.json({ error: 'Failed to generate study notes.' }, { status: 500 });
  }
}
