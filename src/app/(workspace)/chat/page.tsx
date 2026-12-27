'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Send,
  Plus,
  Trash2,
  Copy,
  Check,
  MessageSquareText,
  FileText,
  Loader2,
  ExternalLink,
  Sparkles,
  BookMarked,
  X,
} from 'lucide-react';
import { useAuth, useToast } from '@/components/providers';
import { formatRelativeTime } from '@/lib/utils';
import type { ChatConversation, ChatMessage, Citation, DocumentItem } from '@/lib/types';

const SUGGESTED_QUESTIONS = [
  'Explain the main concepts in simple words.',
  'What are the most important definitions?',
  'Compare two key ideas from this document.',
  'Give me 3 likely exam questions from page 2.',
  'Summarize this document in 5 bullet points.',
];

export default function ChatPage() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const endRef = useRef<HTMLDivElement>(null);

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(searchParams.get('conversation'));
  const [selectedDocId, setSelectedDocId] = useState<string>(searchParams.get('document') || '');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeCitations, setActiveCitations] = useState<Citation[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [loadingInit, setLoadingInit] = useState(true);
  const [fallbackPrompt, setFallbackPrompt] = useState<string | null>(null);
  const [showSourcesDrawer, setShowSourcesDrawer] = useState(false);

  const loadConversationsAndDocs = useCallback(async () => {
    try {
      const [docsRes, convsRes] = await Promise.all([
        fetch('/api/documents', { cache: 'no-store' }),
        fetch('/api/chat/conversations', { cache: 'no-store' }),
      ]);
      const docsData = await docsRes.json();
      const convsData = await convsRes.json();
      const readyDocs = (docsData.documents || []).filter((d: DocumentItem) => d.status === 'ready');
      setDocuments(readyDocs);
      const convList = convsData.conversations || [];
      setConversations(convList);

      if (!selectedDocId && readyDocs.length > 0) {
        setSelectedDocId(readyDocs[0].id);
      }
      if (!activeConvId && convList.length > 0 && !searchParams.get('document')) {
        setActiveConvId(convList[0].id);
      }
    } catch {
      toast('Could not load chat workspace.', 'error');
    } finally {
      setLoadingInit(false);
    }
  }, [activeConvId, searchParams, selectedDocId, toast]);

  useEffect(() => {
    loadConversationsAndDocs();
  }, [loadConversationsAndDocs]);

  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      setActiveCitations([]);
      return;
    }
    fetch(`/api/chat/conversations/${activeConvId}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setMessages(d.messages || []);
        if (d.conversation?.document_id) {
          setSelectedDocId(d.conversation.document_id);
        }
        const lastAssistant = [...(d.messages || [])]
          .reverse()
          .find((m: ChatMessage) => m.role === 'assistant' && m.citations?.length > 0);
        setActiveCitations(lastAssistant?.citations || []);
      });
  }, [activeConvId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const startNewChat = async () => {
    const res = await fetch('/api/chat/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ documentId: selectedDocId || null, title: 'New Study Chat' }),
    });
    if (res.ok) {
      const data = await res.json();
      setConversations((prev) => [data.conversation, ...prev]);
      setActiveConvId(data.conversation.id);
      setMessages([]);
      setActiveCitations([]);
    }
  };

  const deleteConversation = async (id: string) => {
    await fetch(`/api/chat/conversations/${id}`, { method: 'DELETE' });
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConvId === id) {
      setActiveConvId(null);
      setMessages([]);
      setActiveCitations([]);
    }
    toast('Conversation deleted.', 'info');
  };

  const sendMessage = async (questionText: string, useGeminiFallback = false) => {
    const text = questionText.trim();
    if (!text) return;
    if (!selectedDocId) {
      toast('Please upload and select a ready document first.', 'error');
      return;
    }

    setSending(true);
    setFallbackPrompt(null);
    setInput('');

    try {
      let convId = activeConvId;
      if (!convId) {
        const cRes = await fetch('/api/chat/conversations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ documentId: selectedDocId, title: text.slice(0, 55) }),
        });
        const cData = await cRes.json();
        convId = cData.conversation.id;
        setConversations((prev) => [cData.conversation, ...prev]);
        setActiveConvId(convId);
      }

      const res = await fetch('/api/chat/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: convId,
          documentId: selectedDocId,
          content: text,
          useGeminiFallback,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.canFallbackToGemini) {
          setFallbackPrompt(text);
        }
        toast(data.error || 'Could not generate answer.', 'error');
        return;
      }

      setMessages((prev) => [...prev, data.userMessage, data.assistantMessage]);
      if (data.assistantMessage?.citations?.length > 0) {
        setActiveCitations(data.assistantMessage.citations);
      }
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? {
                ...c,
                title: c.title === 'New Study Chat' ? text.slice(0, 55) : c.title,
                updated_at: new Date().toISOString(),
              }
            : c
        )
      );
    } catch {
      toast('Network error sending message.', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast('Answer copied to clipboard.', 'success');
    setTimeout(() => setCopiedId(null), 1800);
  };

  if (loadingInit) {
    return <div className="h-[75vh] rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />;
  }

  return (
    <div className="grid lg:grid-cols-12 gap-4 h-[calc(100vh-8.5rem)] min-h-[560px]">
      {/* Left: Conversation History */}
      <div className="hidden lg:flex lg:col-span-3 nn-card flex-col overflow-hidden">
        <div className="p-3.5 border-b border-[var(--border)] flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Conversations
          </span>
          <button
            type="button"
            onClick={startNewChat}
            className="h-7 px-2.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold inline-flex items-center gap-1 hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" /> New
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] text-center py-8 px-3">
              Start asking questions about your PDFs to build chat history.
            </p>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                onClick={() => setActiveConvId(conv.id)}
                className={`group flex items-center justify-between gap-2 p-2.5 rounded-xl cursor-pointer transition ${
                  activeConvId === conv.id
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'hover:bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold truncate">{conv.title}</p>
                  <p className="text-[10px] text-[var(--text-muted)] truncate">
                    {formatRelativeTime(conv.updated_at)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteConversation(conv.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-[var(--text-muted)] hover:text-rose-500 transition"
                  aria-label="Delete conversation"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Center: Main Chat Panel */}
      <div className="lg:col-span-6 nn-card flex flex-col overflow-hidden">
        {/* Chat Top Bar with Document Selector */}
        <div className="p-3.5 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <FileText className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <select
              value={selectedDocId}
              onChange={(e) => setSelectedDocId(e.target.value)}
              className="nn-input h-8 px-2.5 text-xs font-medium flex-1 max-w-xs"
              aria-label="Select document to chat with"
            >
              {documents.length === 0 && <option value="">No ready documents</option>}
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>
          <span className="text-[10px] font-semibold px-2 py-1 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
            {user?.is_demo ? 'Demo Grounded Mode' : 'NVIDIA NIM RAG'}
          </span>
        </div>

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-4 py-8">
              <div className="w-12 h-12 rounded-2xl bg-[var(--pastel-violet)] text-[var(--accent)] flex items-center justify-center">
                <MessageSquareText className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-bold">Chat with your lecture PDF</h2>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  NoteNest retrieves the most relevant passages and cites real page numbers in every answer.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={!selectedDocId || sending}
                    onClick={() => sendMessage(q)}
                    className="px-3 py-1.5 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] text-xs font-medium transition disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm ${
                    msg.role === 'user'
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border)]'
                  }`}
                >
                  {msg.role === 'assistant' ? (
                    <div className="nn-prose text-sm">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                  )}
                </div>

                {msg.role === 'assistant' && (
                  <div className="flex flex-wrap items-center gap-2 mt-1.5 px-1">
                    {msg.model_used && (
                      <span className="text-[10px] text-[var(--text-muted)]">{msg.model_used}</span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopy(msg.id, msg.content)}
                      className="text-[10px] font-medium text-[var(--text-muted)] hover:text-[var(--accent)] inline-flex items-center gap-1"
                    >
                      {copiedId === msg.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      Copy
                    </button>
                    {msg.citations && msg.citations.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveCitations(msg.citations);
                          setShowSourcesDrawer(true);
                        }}
                        className="text-[10px] font-semibold text-[var(--accent)] hover:underline"
                      >
                        View {msg.citations.length} source{msg.citations.length === 1 ? '' : 's'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] px-2">
              <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
              Retrieving passages & generating grounded response…
            </div>
          )}

          {fallbackPrompt && (
            <div className="p-3 rounded-xl bg-[var(--pastel-amber)] text-xs flex flex-wrap items-center justify-between gap-2">
              <span>NVIDIA NIM was unavailable. Retry this question using Gemini?</span>
              <button
                type="button"
                onClick={() => sendMessage(fallbackPrompt, true)}
                className="px-3 py-1 rounded-lg bg-[var(--accent)] text-white font-semibold"
              >
                Use Gemini Fallback
              </button>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Input Box */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="p-3 border-t border-[var(--border)] flex items-center gap-2 bg-[var(--bg-surface)]"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending || !selectedDocId}
            placeholder={
              selectedDocId
                ? 'Ask a question about your document…'
                : 'Upload a document in the Library first'
            }
            className="nn-input flex-1 h-10 px-3.5 text-sm"
          />
          <button
            type="submit"
            disabled={sending || !input.trim() || !selectedDocId}
            className="nn-btn-primary h-10 w-10 flex items-center justify-center shrink-0"
            aria-label="Send message"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </form>
      </div>

      {/* Right: Citations Panel (Relatio Comments Panel inspiration!) */}
      <div className="hidden lg:flex lg:col-span-3 nn-card flex-col overflow-hidden">
        <div className="p-3.5 border-b border-[var(--border)] flex items-center gap-2">
          <BookMarked className="w-4 h-4 text-[var(--accent)]" />
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Source Citations
          </span>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {activeCitations.length === 0 ? (
            <div className="text-center py-10 px-3 space-y-2">
              <Sparkles className="w-6 h-6 mx-auto text-[var(--text-muted)]" />
              <p className="text-xs text-[var(--text-muted)]">
                Real passage excerpts and page references appear here whenever the assistant answers.
              </p>
            </div>
          ) : (
            activeCitations.map((c, idx) => (
              <div
                key={`${c.passageId}_${idx}`}
                className="p-3 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                    Page {c.pageNumber}
                  </span>
                  {c.documentId && (
                    <Link
                      href={`/library/${c.documentId}?page=${c.pageNumber}`}
                      className="text-[11px] font-medium text-[var(--accent)] inline-flex items-center gap-1 hover:underline"
                    >
                      Open <ExternalLink className="w-3 h-3" />
                    </Link>
                  )}
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed border-l-2 border-[var(--accent)] pl-2.5">
                  {c.excerpt}
                </p>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Mobile / Narrow-Viewport Sources Drawer */}
      {showSourcesDrawer && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setShowSourcesDrawer(false)}
          />
          <div className="relative w-80 max-w-[90vw] bg-[var(--bg-surface)] h-full flex flex-col shadow-xl border-l border-[var(--border)]">
            <div className="p-3.5 border-b border-[var(--border)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookMarked className="w-4 h-4 text-[var(--accent)]" />
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Source Citations ({activeCitations.length})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowSourcesDrawer(false)}
                className="p-1 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                aria-label="Close citations drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {activeCitations.map((c, idx) => (
                <div
                  key={`drawer_${c.passageId}_${idx}`}
                  className="p-3 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                      Page {c.pageNumber}
                    </span>
                    {c.documentId && (
                      <Link
                        href={`/library/${c.documentId}?page=${c.pageNumber}`}
                        className="text-[11px] font-medium text-[var(--accent)] inline-flex items-center gap-1 hover:underline"
                        onClick={() => setShowSourcesDrawer(false)}
                      >
                        Open <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed border-l-2 border-[var(--accent)] pl-2.5">
                    {c.excerpt}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
