import { neon } from '@neondatabase/serverless';

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.warn('[NoteNest DB] DATABASE_URL is not configured. Database operations will fail until set.');
}

export const sql = DATABASE_URL ? neon(DATABASE_URL) : null;

export function getSql() {
  if (!sql) {
    throw new Error('DATABASE_URL environment variable is not configured.');
  }
  return sql;
}

export async function dbQuery<T = Record<string, unknown>>(
  queryText: string,
  params: unknown[] = []
): Promise<T[]> {
  const client = getSql();
  const rows = await client.query(queryText, params);
  return rows as T[];
}

export async function isDbReachable(): Promise<boolean> {
  if (!sql) return false;
  try {
    await sql.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}
