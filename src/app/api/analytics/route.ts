import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { dbQuery } from '@/lib/db';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const [totals, activityTrend, quizScores, subjectStats, recentSessions, decks] =
      await Promise.all([
        dbQuery<{
          documents: string;
          notes: string;
          presentations: string;
          flashcard_decks: string;
          quiz_attempts: string;
          avg_score: string | null;
        }>(
          `SELECT
            (SELECT COUNT(*) FROM documents WHERE user_id = $1) AS documents,
            (SELECT COUNT(*) FROM study_notes WHERE user_id = $1) AS notes,
            (SELECT COUNT(*) FROM presentations WHERE user_id = $1) AS presentations,
            (SELECT COUNT(*) FROM flashcard_decks WHERE user_id = $1) AS flashcard_decks,
            (SELECT COUNT(*) FROM quiz_attempts WHERE user_id = $1) AS quiz_attempts,
            (SELECT ROUND(AVG((score::float / NULLIF(total_questions, 0)) * 100)) FROM quiz_attempts WHERE user_id = $1) AS avg_score`,
          [user.id]
        ),
        dbQuery<{ day: string; count: string }>(
          `SELECT TO_CHAR(d::date, 'Mon DD') AS day,
                  COALESCE(COUNT(a.id), 0) AS count
           FROM generate_series(CURRENT_DATE - INTERVAL '13 days', CURRENT_DATE, '1 day') AS d
           LEFT JOIN study_activity a ON a.user_id = $1 AND a.created_at::date = d::date
           GROUP BY d::date
           ORDER BY d::date ASC`,
          [user.id]
        ),
        dbQuery<{ title: string; score: number; total_questions: number; completed_at: string }>(
          `SELECT q.title, qa.score, qa.total_questions, qa.completed_at
           FROM quiz_attempts qa
           JOIN quizzes q ON q.id = qa.quiz_id
           WHERE qa.user_id = $1
           ORDER BY qa.completed_at DESC
           LIMIT 8`,
          [user.id]
        ),
        dbQuery<{ name: string; color: string; documents: number; notes: number }>(
          `SELECT s.name, s.color,
                  COUNT(DISTINCT d.id)::int AS documents,
                  COUNT(DISTINCT n.id)::int AS notes
           FROM subjects s
           LEFT JOIN documents d ON d.subject_id = s.id AND d.user_id = $1
           LEFT JOIN study_notes n ON n.document_id = d.id AND n.user_id = $1
           WHERE s.user_id = $1
           GROUP BY s.id, s.name, s.color
           ORDER BY documents DESC, s.name ASC`,
          [user.id]
        ),
        dbQuery(
          `SELECT id, activity_type, title, created_at
           FROM study_activity
           WHERE user_id = $1
           ORDER BY created_at DESC
           LIMIT 15`,
          [user.id]
        ),
        dbQuery<{ cards: Array<{ confidence?: string; reviewCount?: number }> }>(
          `SELECT cards FROM flashcard_decks WHERE user_id = $1`,
          [user.id]
        ),
      ]);

    let cardsReviewed = 0;
    let easyCount = 0;
    let mediumCount = 0;
    let hardCount = 0;
    let newCount = 0;
    for (const deck of decks) {
      for (const card of deck.cards || []) {
        if ((card.reviewCount || 0) > 0) cardsReviewed += 1;
        if (card.confidence === 'easy') easyCount += 1;
        else if (card.confidence === 'medium') mediumCount += 1;
        else if (card.confidence === 'hard') hardCount += 1;
        else newCount += 1;
      }
    }

    const t = totals[0];
    return NextResponse.json({
      totals: {
        documentsStudied: Number(t?.documents ?? 0),
        notesGenerated: Number(t?.notes ?? 0),
        presentationsCreated: Number(t?.presentations ?? 0),
        flashcardsReviewed: cardsReviewed,
        quizzesCompleted: Number(t?.quiz_attempts ?? 0),
        avgQuizScore: t?.avg_score ? Number(t.avg_score) : 0,
      },
      activityTrend: activityTrend.map((r) => ({ day: r.day, actions: Number(r.count) })),
      quizScores: quizScores.map((q) => ({
        title: q.title.length > 22 ? `${q.title.slice(0, 22)}…` : q.title,
        percentage: Math.round((q.score / Math.max(1, q.total_questions)) * 100),
        score: `${q.score}/${q.total_questions}`,
        completedAt: q.completed_at,
      })),
      flashcardMastery: [
        { name: 'Easy', value: easyCount, color: '#10B981' },
        { name: 'Medium', value: mediumCount, color: '#F59E0B' },
        { name: 'Hard', value: hardCount, color: '#EF4444' },
        { name: 'New', value: newCount, color: '#94A3B8' },
      ],
      subjectStats,
      recentSessions,
    });
  } catch (err) {
    console.error('[Analytics Error]', err);
    return NextResponse.json({ error: 'Failed to load analytics.' }, { status: 500 });
  }
}
