import { NextResponse } from 'next/server';
import { z } from 'zod';
import { dbQuery } from '@/lib/db';
import { createSession, hashPassword } from '@/lib/auth';
import { generateId } from '@/lib/utils';

const schema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please enter a valid email address').max(180),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid registration data.' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await dbQuery(`SELECT id FROM users WHERE email = $1 LIMIT 1`, [email]);
    if (existing.length > 0) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Please sign in.' },
        { status: 409 }
      );
    }

    const userId = generateId('usr');
    const passwordHash = await hashPassword(parsed.data.password);

    await dbQuery(
      `INSERT INTO users (id, email, name, password_hash, is_demo)
       VALUES ($1, $2, $3, $4, FALSE)`,
      [userId, email, parsed.data.name, passwordHash]
    );

    // Add a starter subject for immediate organization
    await dbQuery(
      `INSERT INTO subjects (id, user_id, name, color, icon) VALUES ($1, $2, $3, $4, $5)`,
      [generateId('sub'), userId, 'General Studies', '#6C47FF', 'book']
    );

    await createSession(userId);

    return NextResponse.json({
      user: {
        id: userId,
        email,
        name: parsed.data.name,
        is_demo: false,
      },
    });
  } catch (err) {
    console.error('[Register Error]', err);
    return NextResponse.json({ error: 'Unable to create account right now.' }, { status: 500 });
  }
}
