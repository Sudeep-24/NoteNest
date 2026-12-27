import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import crypto from 'crypto';
import { dbQuery } from './db';
import type { UserProfile } from './types';
import { generateId } from './utils';

export const SESSION_COOKIE_NAME = 'notenest_session';
export const DEMO_USER_ID = 'usr_demo_notenest';
export const DEMO_USER_EMAIL = 'demo@notenest.app';

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function createSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export async function createSession(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const id = generateId('ses');
  const token = createSessionToken();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 14); // 14 days

  await dbQuery(
    `INSERT INTO sessions (id, user_id, token, expires_at) VALUES ($1, $2, $3, $4)`,
    [id, userId, token, expiresAt.toISOString()]
  );

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });

  return { token, expiresAt };
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    try {
      await dbQuery(`DELETE FROM sessions WHERE token = $1`, [token]);
    } catch {
      // ignore if DB unavailable
    }
  }
  cookieStore.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export async function getCurrentUser(): Promise<UserProfile | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    if (token === 'demo-mode') {
      const demoRows = await dbQuery<UserProfile>(
        `SELECT id, email, name, avatar_url, is_demo, created_at FROM users WHERE id = $1 LIMIT 1`,
        [DEMO_USER_ID]
      );
      return demoRows[0] ?? null;
    }

    const rows = await dbQuery<UserProfile>(
      `SELECT u.id, u.email, u.name, u.avatar_url, u.is_demo, u.created_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = $1 AND s.expires_at > NOW()
       LIMIT 1`,
      [token]
    );
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<UserProfile> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError('Authentication required. Please sign in or explore the demo workspace.');
  }
  return user;
}

export async function enableDemoCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, 'demo-mode', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function getActiveOrDemoUser(): Promise<UserProfile | null> {
  const current = await getCurrentUser();
  if (current) return current;
  return null;
}

export class AuthError extends Error {
  status = 401;
  constructor(message = 'Unauthorized') {
    super(message);
    this.name = 'AuthError';
  }
}
