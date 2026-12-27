import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { dbQuery } from '@/lib/db';
import { checkAndIncrementUsage, logActivity, QuotaExceededError } from '@/lib/activity';
import { retrieveRelevantCitations } from '@/lib/rag';
import { buildGroundedSystemPrompt, callNvidiaChat } from '@/lib/ai/nvidia';
import { AiProviderError, callGeminiText } from '@/lib/ai/gemini';
import { generateId } from '@/lib/utils';

const schema = z.object({
  conversationId: z.string().min(1),
  documentId: z.string().min(1),
  content: z.string().trim().min(1).max(2000),
  useGeminiFallback: z.boolean().optional(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: 'Please enter a valid question.' }, { status: 400 });
  }

  const { conversationId, documentId, content } = parsed.data;

  // Verify conversation and document belong to user
  const [convs, docs] = await Promise.all([
    dbQuery<{ id: string; title: string }>(
      `SELECT id, title FROM chat_conversations WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [conversationId, user.id]
    ),
    dbQuery<{ id: string; title: string }>(
      `SELECT id, title FROM documents WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [documentId, user.id]
    ),
  ]);

  if (convs.length === 0) {
    return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
  }
  const doc = docs[0];
  if (!doc) {
    return NextResponse.json({ error: 'Selected document not found.' }, { status: 404 });
  }

  // Save user message immediately
  const userMsgId = generateId('msg');
  await dbQuery(
    `INSERT INTO chat_messages (id, conversation_id, role, content, citations)
     VALUES ($1, $2, 'user', $3, '[]'::jsonb)`,
    [userMsgId, conversationId, content]
  );

  // Update conversation title if it was default
  if (convs[0].title === 'New Study Chat') {
    await dbQuery(
      `UPDATE chat_conversations SET title = $1, document_id = $2, updated_at = NOW() WHERE id = $3`,
      [content.slice(0, 60), documentId, conversationId]
    );
  } else {
    await dbQuery(
      `UPDATE chat_conversations SET document_id = $1, updated_at = NOW() WHERE id = $2`,
      [documentId, conversationId]
    );
  }

  // Retrieve top grounded passages with real page citations
  const citations = await retrieveRelevantCitations(documentId, doc.title, content, 5);

  // Fetch recent conversation turns for context
  const historyRows = await dbQuery<{ role: 'user' | 'assistant'; content: string }>(
    `SELECT role, content FROM chat_messages
     WHERE conversation_id = $1 AND id != $2
     ORDER BY created_at DESC
     LIMIT 6`,
    [conversationId, userMsgId]
  );
  const recentHistory = historyRows.reverse();

  let assistantContent = '';
  let modelUsed = '';

  if (user.is_demo) {
    // In public demo mode, produce clearly labeled grounded passage summary without consuming API keys
    const topExcerpts = citations
      .slice(0, 2)
      .map((c) => `> "${c.excerpt.slice(0, 260)}${c.excerpt.length > 260 ? '…' : ''}" **[p. ${c.pageNumber}]**`)
      .join('\n\n');
    assistantContent = `*(Demo Mode — Retrieved directly from "${doc.title}" without draining live API quota)*\n\nBased on the most relevant passages for **"${content}"**:\n\n${topExcerpts || 'No matching passages found in this sample document.'}\n\nSign up for a free account to ask live follow-up questions powered by **NVIDIA NIM**.`;
    modelUsed = 'Demo RAG Preview (Grounded Excerpts)';
  } else {
    try {
      await checkAndIncrementUsage(user.id, 'nvidia', false);
      const systemPrompt = buildGroundedSystemPrompt(doc.title, citations);
      const result = await callNvidiaChat([
        { role: 'system', content: systemPrompt },
        ...recentHistory,
        { role: 'user', content },
      ]);
      assistantContent = result.content;
      modelUsed = `NVIDIA NIM · ${result.model}`;
    } catch (err) {
      if (err instanceof QuotaExceededError) {
        return NextResponse.json({ error: err.message }, { status: 429 });
      }
      // Optional transparent Gemini fallback only when explicitly requested
      if (parsed.data.useGeminiFallback && process.env.GEMINI_API_KEY) {
        try {
          await checkAndIncrementUsage(user.id, 'gemini', false);
          const systemPrompt = buildGroundedSystemPrompt(doc.title, citations);
          const gemRes = await callGeminiText(content, {
            systemInstruction: systemPrompt,
          });
          assistantContent = gemRes.text;
          modelUsed = `Gemini Fallback · ${gemRes.model}`;
        } catch (gErr) {
          const msg = gErr instanceof Error ? gErr.message : 'Both AI providers failed.';
          return NextResponse.json({ error: msg }, { status: 502 });
        }
      } else if (err instanceof AiProviderError) {
        return NextResponse.json(
          { error: err.message, canFallbackToGemini: Boolean(process.env.GEMINI_API_KEY) },
          { status: err.status }
        );
      } else {
        return NextResponse.json({ error: 'Unable to reach AI chat provider.' }, { status: 502 });
      }
    }
  }

  const assistantMsgId = generateId('msg');
  await dbQuery(
    `INSERT INTO chat_messages (id, conversation_id, role, content, citations, model_used)
     VALUES ($1, $2, 'assistant', $3, $4::jsonb, $5)`,
    [assistantMsgId, conversationId, assistantContent, JSON.stringify(citations), modelUsed]
  );

  await logActivity(user.id, 'chat_message', `Asked "${content.slice(0, 50)}"`, {
    conversationId,
    documentId,
  });

  return NextResponse.json({
    userMessage: {
      id: userMsgId,
      conversation_id: conversationId,
      role: 'user',
      content,
      citations: [],
      created_at: new Date().toISOString(),
    },
    assistantMessage: {
      id: assistantMsgId,
      conversation_id: conversationId,
      role: 'assistant',
      content: assistantContent,
      citations,
      model_used: modelUsed,
      created_at: new Date().toISOString(),
    },
  });
}
