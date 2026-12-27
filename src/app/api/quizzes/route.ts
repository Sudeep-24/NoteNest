import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { dbQuery } from '@/lib/db';
import { checkAndIncrementUsage, logActivity, QuotaExceededError } from '@/lib/activity';
import { generateQuiz, AiProviderError } from '@/lib/ai/gemini';
import { generateId } from '@/lib/utils';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const [quizzes, attempts] = await Promise.all([
    dbQuery(
      `SELECT q.*, d.title AS document_title,
              (SELECT COUNT(*)::int FROM quiz_attempts qa WHERE qa.quiz_id = q.id) AS attempt_count,
              (SELECT MAX(ROUND((qa.score::float / NULLIF(qa.total_questions, 0)) * 100))::int FROM quiz_attempts qa WHERE qa.quiz_id = q.id) AS best_score
       FROM quizzes q
       LEFT JOIN documents d ON d.id = q.document_id
       WHERE q.user_id = $1
       ORDER BY q.updated_at DESC`,
      [user.id]
    ),
    dbQuery(
      `SELECT qa.*, q.title AS quiz_title
       FROM quiz_attempts qa
       JOIN quizzes q ON q.id = qa.quiz_id
       WHERE qa.user_id = $1
       ORDER BY qa.completed_at DESC
       LIMIT 10`,
      [user.id]
    ),
  ]);

  return NextResponse.json({ quizzes, attempts });
}

const createSchema = z.object({
  documentId: z.string().min(1),
  questionCount: z.number().int().min(3).max(15).default(5),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid quiz configuration.' }, { status: 400 });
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

    const { title, questions, model } = await generateQuiz({
      documentTitle: doc.title,
      sourceText: doc.extracted_text,
      questionCount: parsed.data.questionCount,
      difficulty: parsed.data.difficulty,
    });

    const id = generateId('quiz');
    await dbQuery(
      `INSERT INTO quizzes (id, user_id, document_id, title, difficulty, question_count, questions)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
      [
        id,
        user.id,
        doc.id,
        title,
        parsed.data.difficulty,
        questions.length,
        JSON.stringify(questions),
      ]
    );

    await logActivity(user.id, 'quiz_completed', `Created quiz "${title}"`, {
      quizId: id,
      model,
    });

    return NextResponse.json({
      quiz: {
        id,
        user_id: user.id,
        document_id: doc.id,
        document_title: doc.title,
        title,
        difficulty: parsed.data.difficulty,
        question_count: questions.length,
        questions,
        best_score: null,
        attempt_count: 0,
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
    console.error('[Quiz Create Error]', err);
    return NextResponse.json({ error: 'Failed to generate quiz.' }, { status: 500 });
  }
}
