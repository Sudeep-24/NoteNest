import { NextResponse } from 'next/server';
import { DEMO_USER_ID, enableDemoCookie } from '@/lib/auth';
import { dbQuery } from '@/lib/db';

export async function POST() {
  try {
    await enableDemoCookie();
    const rows = await dbQuery(
      `SELECT id, email, name, avatar_url, is_demo FROM users WHERE id = $1 LIMIT 1`,
      [DEMO_USER_ID]
    );
    return NextResponse.json({
      user: rows[0] ?? {
        id: DEMO_USER_ID,
        email: 'demo@notenest.app',
        name: 'Alex Rivera (Demo)',
        is_demo: true,
      },
    });
  } catch (err) {
    console.error('[Demo Auth Error]', err);
    return NextResponse.json({ error: 'Demo mode could not be initialized.' }, { status: 500 });
  }
}
