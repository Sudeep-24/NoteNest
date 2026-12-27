import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { getUserAiUsage } from '@/lib/activity';
import { dbQuery } from '@/lib/db';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null, usage: null });
  }
  const usage = await getUserAiUsage(user.id);
  return NextResponse.json({ user, usage });
}

const patchSchema = z.object({
  name: z.string().trim().min(2).max(80),
});

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (user.is_demo) {
    return NextResponse.json(
      { error: 'Profile editing is disabled in public Demo Mode. Create a free account to customize your profile.' },
      { status: 403 }
    );
  }
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Name must be between 2 and 80 characters.' }, { status: 400 });
  }
  await dbQuery(`UPDATE users SET name = $1, updated_at = NOW() WHERE id = $2`, [
    parsed.data.name,
    user.id,
  ]);
  return NextResponse.json({ user: { ...user, name: parsed.data.name } });
}
