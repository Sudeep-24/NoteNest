import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { dbQuery } from '@/lib/db';
import { buildPptxBuffer } from '@/lib/pptx';
import type { PresentationItem } from '@/lib/types';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await context.params;

  const rows = await dbQuery<PresentationItem>(
    `SELECT * FROM presentations WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [id, user.id]
  );

  const pres = rows[0];
  if (!pres) {
    return NextResponse.json({ error: 'Presentation not found.' }, { status: 404 });
  }

  try {
    const buffer = await buildPptxBuffer(pres);
    const safeFileName = pres.topic
      .replace(/[^a-zA-Z0-9-_ ]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 60) || 'NoteNest_Presentation';

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'Content-Disposition': `attachment; filename="${safeFileName}.pptx"`,
        'Content-Length': String(buffer.length),
      },
    });
  } catch (err) {
    console.error('[PPTX Export Error]', err);
    return NextResponse.json({ error: 'Failed to export PowerPoint file.' }, { status: 500 });
  }
}
