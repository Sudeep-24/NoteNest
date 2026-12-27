import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { dbQuery } from '@/lib/db';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const [
      countsRow,
      recentDocs,
      recentNotes,
      recentChats,
      recentActivity,
      subjectBreakdown,
      activityByDay,
    ] = await Promise.all([
      dbQuery<{
        documents: string;
        notes: string;
        flashcards: string;
        quizzes_completed: string;
        presentations: string;
      }>(
        `SELECT
          (SELECT COUNT(*) FROM documents WHERE user_id = $1) AS documents,
          (SELECT COUNT(*) FROM study_notes WHERE user_id = $1) AS notes,
          (SELECT COALESCE(SUM(card_count), 0) FROM flashcard_decks WHERE user_id = $1) AS flashcards,
          (SELECT COUNT(*) FROM quiz_attempts WHERE user_id = $1) AS quizzes_completed,
          (SELECT COUNT(*) FROM presentations WHERE user_id = $1) AS presentations`,
        [user.id]
      ),
      dbQuery(
        `SELECT d.id, d.title, d.original_name, d.file_size, d.mime_type, d.page_count, d.status, d.created_at,
                s.name AS subject_name, s.color AS subject_color
         FROM documents d
         LEFT JOIN subjects s ON s.id = d.subject_id
         WHERE d.user_id = $1
         ORDER BY d.created_at DESC
         LIMIT 5`,
        [user.id]
      ),
      dbQuery(
        `SELECT n.id, n.title, n.style, n.difficulty, n.key_concepts, n.created_at, d.title AS document_title
         FROM study_notes n
         LEFT JOIN documents d ON d.id = n.document_id
         WHERE n.user_id = $1
         ORDER BY n.created_at DESC
         LIMIT 4`,
        [user.id]
      ),
      dbQuery(
        `SELECT c.id, c.title, c.document_id, c.updated_at, d.title AS document_title,
                (SELECT content FROM chat_messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message
         FROM chat_conversations c
         LEFT JOIN documents d ON d.id = c.document_id
         WHERE c.user_id = $1
         ORDER BY c.updated_at DESC
         LIMIT 4`,
        [user.id]
      ),
      dbQuery(
        `SELECT id, activity_type, title, created_at
         FROM study_activity
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 8`,
        [user.id]
      ),
      dbQuery(
        `SELECT s.id, s.name, s.color, COUNT(d.id)::int AS value
         FROM subjects s
         LEFT JOIN documents d ON d.subject_id = s.id AND d.user_id = $1
         WHERE s.user_id = $1
         GROUP BY s.id, s.name, s.color
         ORDER BY value DESC, s.name ASC`,
        [user.id]
      ),
      dbQuery<{ day: string; count: string }>(
        `SELECT TO_CHAR(created_at::date, 'Mon DD') AS day, COUNT(*) AS count, created_at::date AS sort_date
         FROM study_activity
         WHERE user_id = $1 AND created_at >= NOW() - INTERVAL '7 days'
         GROUP BY created_at::date
         ORDER BY sort_date ASC`,
        [user.id]
      ),
    ]);

    const c = countsRow[0];
    return NextResponse.json({
      stats: {
        totalDocuments: Number(c?.documents ?? 0),
        notesGenerated: Number(c?.notes ?? 0),
        flashcardsCreated: Number(c?.flashcards ?? 0),
        quizzesCompleted: Number(c?.quizzes_completed ?? 0),
        presentationsCreated: Number(c?.presentations ?? 0),
      },
      recentDocuments: recentDocs,
      recentNotes,
      recentChats,
      recentActivity,
      subjectBreakdown,
      activityChart: activityByDay.map((r) => ({
        day: r.day,
        activities: Number(r.count),
      })),
    });
  } catch (err) {
    console.error('[Dashboard Error]', err);
    return NextResponse.json({ error: 'Failed to load dashboard data.' }, { status: 500 });
  }
}
