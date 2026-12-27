import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { dbQuery } from '@/lib/db';
import { logActivity } from '@/lib/activity';
import { generateId } from '@/lib/utils';
import type { QuizQuestion } from '@/lib/types';

const schema = z.object({
  selectedAnswers: z.array(z.number().int().min(-1).max(3)),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await context.params;

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid answers submitted.' }, { status: 400 });
  }

  const rows = await dbQuery<{ id: string; title: string; questions: QuizQuestion[] }>(
    `SELECT id, title, questions FROM quizzes WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [id, user.id]
  );
  const quiz = rows[0];
  if (!quiz) {
    return NextResponse.json({ error: 'Quiz not found.' }, { status: 404 });
  }

  const questions = quiz.questions || [];
  let score = 0;
  questions.forEach((q, idx) => {
    if (parsed.data.selectedAnswers[idx] === q.correctIndex) {
      score += 1;
    }
  });

  const attemptId = generateId('att');
  await dbQuery(
    `INSERT INTO quiz_attempts (id, quiz_id, user_id, score, total_questions, selected_answers)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
    [
      attemptId,
      quiz.id,
      user.id,
      score,
      questions.length,
      JSON.stringify(parsed.data.selectedAnswers),
    ]
  );

  const pct = Math.round((score / Math.max(1, questions.length)) * 100);
  await logActivity(user.id, 'quiz_completed', `Scored ${pct}% on "${quiz.title}"`, {
    quizId: quiz.id,
    score,
    total: questions.length,
  });

  return NextResponse.json({
    attempt: {
      id: attemptId,
      quiz_id: quiz.id,
      quiz_title: quiz.title,
      score,
      total_questions: questions.length,
      percentage: pct,
      selected_answers: parsed.data.selectedAnswers,
      completed_at: new Date().toISOString(),
    },
  });
}
