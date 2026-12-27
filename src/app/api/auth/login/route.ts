import { NextResponse } from 'next/server';
import { z } from 'zod';
import { dbQuery } from '@/lib/db';
import { createSession, verifyPassword } from '@/lib/auth';

const schema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Enter a valid email and password.' }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase();
    const rows = await dbQuery<{
      id: string;
      email: string;
      name: string;
      password_hash: string | null;
      is_demo: boolean;
    }>(
      `SELECT id, email, name, password_hash, is_demo FROM users WHERE email = $1 LIMIT 1`,
      [email]
    );

    const user = rows[0];
    if (!user || !user.password_hash) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const ok = await verifyPassword(parsed.data.password, user.password_hash);
    if (!ok) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    await createSession(user.id);

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        is_demo: user.is_demo,
      },
    });
  } catch (err) {
    console.error('[Login Error]', err);
    return NextResponse.json({ error: 'Unable to sign in right now.' }, { status: 500 });
  }
}
