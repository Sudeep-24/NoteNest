import { dbQuery } from './db';
import { generateId } from './utils';
import type { AiUsageSummary, StudyActivity } from './types';

export const GEMINI_DAILY_LIMIT = Number(process.env.GEMINI_DAILY_LIMIT ?? 40);
export const NVIDIA_DAILY_LIMIT = Number(process.env.NVIDIA_DAILY_LIMIT ?? 60);

export class QuotaExceededError extends Error {
  status = 429;
  provider: 'gemini' | 'nvidia';
  constructor(provider: 'gemini' | 'nvidia', message?: string) {
    super(
      message ??
        `Daily ${provider === 'gemini' ? 'Gemini' : 'NVIDIA NIM'} allowance reached for today. Your saved study materials remain available, and the counter resets tomorrow.`
    );
    this.name = 'QuotaExceededError';
    this.provider = provider;
  }
}

export async function logActivity(
  userId: string,
  activityType: StudyActivity['activity_type'],
  title: string,
  details: Record<string, unknown> = {}
): Promise<void> {
  try {
    await dbQuery(
      `INSERT INTO study_activity (id, user_id, activity_type, title, details)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [generateId('act'), userId, activityType, title, JSON.stringify(details)]
    );
  } catch (err) {
    console.warn('[NoteNest Activity] Failed to log activity:', err);
  }
}

export async function getUserAiUsage(userId: string): Promise<AiUsageSummary> {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const rows = await dbQuery<{
      gemini_requests: number;
      nvidia_requests: number;
    }>(
      `SELECT gemini_requests, nvidia_requests
       FROM ai_usage
       WHERE user_id = $1 AND usage_date = $2::date
       LIMIT 1`,
      [userId, today]
    );
    const row = rows[0];
    return {
      date: today,
      gemini_requests: row?.gemini_requests ?? 0,
      gemini_limit: GEMINI_DAILY_LIMIT,
      nvidia_requests: row?.nvidia_requests ?? 0,
      nvidia_limit: NVIDIA_DAILY_LIMIT,
      gemini_model: process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite',
      nvidia_model: process.env.NVIDIA_MODEL || 'nvidia/nemotron-3.5-lightning-30b-a3b',
    };
  } catch {
    return {
      date: today,
      gemini_requests: 0,
      gemini_limit: GEMINI_DAILY_LIMIT,
      nvidia_requests: 0,
      nvidia_limit: NVIDIA_DAILY_LIMIT,
      gemini_model: process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite',
      nvidia_model: process.env.NVIDIA_MODEL || 'nvidia/nemotron-3.5-lightning-30b-a3b',
    };
  }
}

export async function checkAndIncrementUsage(
  userId: string,
  provider: 'gemini' | 'nvidia',
  isDemo = false
): Promise<void> {
  if (isDemo) return; // Demo actions use cached / sample responses and don't drain quota
  const usage = await getUserAiUsage(userId);
  if (provider === 'gemini' && usage.gemini_requests >= GEMINI_DAILY_LIMIT) {
    throw new QuotaExceededError('gemini');
  }
  if (provider === 'nvidia' && usage.nvidia_requests >= NVIDIA_DAILY_LIMIT) {
    throw new QuotaExceededError('nvidia');
  }

  const today = usage.date;
  const col = provider === 'gemini' ? 'gemini_requests' : 'nvidia_requests';
  try {
    await dbQuery(
      `INSERT INTO ai_usage (id, user_id, usage_date, gemini_requests, nvidia_requests)
       VALUES ($1, $2, $3::date, $4, $5)
       ON CONFLICT (user_id, usage_date)
       DO UPDATE SET ${col} = ai_usage.${col} + 1, updated_at = NOW()`,
      [
        generateId('use'),
        userId,
        today,
        provider === 'gemini' ? 1 : 0,
        provider === 'nvidia' ? 1 : 0,
      ]
    );
  } catch (err) {
    console.warn('[NoteNest Usage] Could not increment usage:', err);
  }
}
