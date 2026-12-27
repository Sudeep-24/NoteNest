import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { dbQuery } from '@/lib/db';
import { checkAndIncrementUsage, logActivity, QuotaExceededError } from '@/lib/activity';
import { generatePresentationSlides, AiProviderError } from '@/lib/ai/gemini';
import { generateId } from '@/lib/utils';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const presentations = await dbQuery(
    `SELECT p.*, d.title AS document_title
     FROM presentations p
     LEFT JOIN documents d ON d.id = p.document_id
     WHERE p.user_id = $1
     ORDER BY p.updated_at DESC`,
    [user.id]
  );

  return NextResponse.json({ presentations });
}

const createSchema = z.object({
  documentId: z.string().min(1),
  topic: z.string().trim().min(2).max(160),
  slideCount: z.number().int().min(3).max(12).default(6),
  audience: z.string().trim().min(2).max(80).default('College Students'),
  style: z.string().trim().min(2).max(40).default('academic'),
  theme: z.enum(['violet', 'navy', 'emerald', 'minimal', 'amber']).default('violet'),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Please complete all presentation fields.' }, { status: 400 });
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

    const { slides, model } = await generatePresentationSlides({
      documentTitle: doc.title,
      topic: parsed.data.topic,
      sourceText: doc.extracted_text,
      slideCount: parsed.data.slideCount,
      audience: parsed.data.audience,
      style: parsed.data.style,
    });

    const id = generateId('pres');
    await dbQuery(
      `INSERT INTO presentations
        (id, user_id, document_id, topic, slide_count, audience, style, theme, slides)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)`,
      [
        id,
        user.id,
        doc.id,
        parsed.data.topic,
        slides.length,
        parsed.data.audience,
        parsed.data.style,
        parsed.data.theme,
        JSON.stringify(slides),
      ]
    );

    await logActivity(user.id, 'presentation_created', `Created deck "${parsed.data.topic}"`, {
      presentationId: id,
      slides: slides.length,
      model,
    });

    return NextResponse.json({
      presentation: {
        id,
        user_id: user.id,
        document_id: doc.id,
        document_title: doc.title,
        topic: parsed.data.topic,
        slide_count: slides.length,
        audience: parsed.data.audience,
        style: parsed.data.style,
        theme: parsed.data.theme,
        slides,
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
    console.error('[Presentation Create Error]', err);
    return NextResponse.json({ error: 'Failed to generate presentation.' }, { status: 500 });
  }
}
