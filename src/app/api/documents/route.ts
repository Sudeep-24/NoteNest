import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { dbQuery } from '@/lib/db';
import { logActivity } from '@/lib/activity';
import { generateId } from '@/lib/utils';
import {
  chunkPagesIntoPassages,
  extractPagesFromPdfBuffer,
  extractTextPagesFromPlain,
  parseGeminiOcrOutput,
  validateUploadFile,
} from '@/lib/pdf';
import { extractScannedPdfWithGemini } from '@/lib/ai/gemini';

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').trim().toLowerCase();
  const subjectId = searchParams.get('subjectId') || '';

  const conditions = ['d.user_id = $1'];
  const params: unknown[] = [user.id];

  if (subjectId && subjectId !== 'all') {
    params.push(subjectId);
    conditions.push(`d.subject_id = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    conditions.push(`(LOWER(d.title) LIKE $${params.length} OR LOWER(d.original_name) LIKE $${params.length})`);
  }

  const documents = await dbQuery(
    `SELECT d.id, d.user_id, d.subject_id, d.title, d.original_name, d.file_size,
            d.mime_type, d.page_count, d.status, d.failure_reason, d.storage_type,
            d.created_at, d.updated_at,
            s.name AS subject_name, s.color AS subject_color,
            (SELECT COUNT(*)::int FROM document_passages p WHERE p.document_id = d.id) AS passage_count,
            (SELECT COUNT(*)::int FROM study_notes n WHERE n.document_id = d.id) AS notes_count
     FROM documents d
     LEFT JOIN subjects s ON s.id = d.subject_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY d.created_at DESC`,
    params
  );

  return NextResponse.json({ documents });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    const customTitle = String(formData.get('title') || '').trim();
    const subjectId = String(formData.get('subjectId') || '').trim() || null;

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Please select a PDF, TXT, or Markdown file.' }, { status: 400 });
    }

    const validation = validateUploadFile({
      name: file.name,
      size: file.size,
      type: file.type,
    });
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const lowerName = file.name.toLowerCase();
    const isPdf = lowerName.endsWith('.pdf') || file.type === 'application/pdf';

    let extracted = isPdf
      ? await extractPagesFromPdfBuffer(buffer)
      : extractTextPagesFromPlain(buffer.toString('utf8'));

    let warning = extracted.warning;

    // If PDF appears scanned, attempt Gemini inline PDF reading if API key available
    if (isPdf && extracted.needsOcr && !user.is_demo && process.env.GEMINI_API_KEY) {
      try {
        const ocrRaw = await extractScannedPdfWithGemini(buffer, file.name);
        const ocrPages = parseGeminiOcrOutput(ocrRaw);
        if (ocrPages.length > 0) {
          extracted = {
            pages: ocrPages,
            fullText: ocrPages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n'),
            pageCount: Math.max(extracted.pageCount, ocrPages.length),
            needsOcr: false,
          };
          warning = undefined;
        }
      } catch (ocrErr) {
        warning =
          ocrErr instanceof Error
            ? `Scanned PDF detected — OCR fallback could not complete: ${ocrErr.message}`
            : 'Scanned PDF detected — no selectable text found.';
      }
    }

    const docId = generateId('doc');
    const title = customTitle || file.name.replace(/\.(pdf|txt|md|markdown)$/i, '').replace(/[_-]+/g, ' ').trim();
    const hasReadableContent = extracted.pages.length > 0 && extracted.fullText.trim().length > 20;
    const status = hasReadableContent ? 'ready' : 'failed';
    const failureReason = hasReadableContent
      ? null
      : warning || 'No readable text could be extracted from this file. Scanned image-only PDFs require OCR.';

    await dbQuery(
      `INSERT INTO documents
        (id, user_id, subject_id, title, original_name, file_size, mime_type, page_count, extracted_text, status, failure_reason, storage_type)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'text_only')`,
      [
        docId,
        user.id,
        subjectId,
        title,
        file.name,
        file.size,
        file.type || (isPdf ? 'application/pdf' : 'text/plain'),
        Math.max(1, extracted.pageCount),
        extracted.fullText.slice(0, 250000), // cap extracted text size for Neon free tier efficiency
        status,
        failureReason,
      ]
    );

    const passages = hasReadableContent ? chunkPagesIntoPassages(extracted.pages) : [];
    for (const p of passages) {
      await dbQuery(
        `INSERT INTO document_passages (id, document_id, page_number, passage_index, content)
         VALUES ($1, $2, $3, $4, $5)`,
        [p.id, docId, p.pageNumber, p.passageIndex, p.content]
      );
    }

    await logActivity(user.id, 'document_upload', `Uploaded "${title}"`, {
      documentId: docId,
      pages: extracted.pageCount,
      passages: passages.length,
    });

    return NextResponse.json({
      document: {
        id: docId,
        user_id: user.id,
        subject_id: subjectId,
        title,
        original_name: file.name,
        file_size: file.size,
        mime_type: file.type || (isPdf ? 'application/pdf' : 'text/plain'),
        page_count: Math.max(1, extracted.pageCount),
        status,
        failure_reason: failureReason,
        storage_type: 'text_only',
        passage_count: passages.length,
        warning,
      },
    });
  } catch (err: unknown) {
    console.error('[Document Upload Error]', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to process uploaded document.' },
      { status: 400 }
    );
  }
}
