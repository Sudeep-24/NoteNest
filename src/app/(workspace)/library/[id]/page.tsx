'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  MessageSquareText,
  NotebookPen,
  Presentation,
  Layers,
  ClipboardCheck,
  FileText,
} from 'lucide-react';
import { formatBytes, formatDate } from '@/lib/utils';
import type { DocumentItem, DocumentPassage } from '@/lib/types';

export default function DocumentReaderPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const highlightPage = Number(searchParams.get('page') || 0);

  const [doc, setDoc] = useState<DocumentItem | null>(null);
  const [passages, setPassages] = useState<DocumentPassage[]>([]);
  const [notes, setNotes] = useState<Array<{ id: string; title: string; style: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/documents/${params.id}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setDoc(d.document);
          setPassages(d.passages || []);
          setNotes(d.notes || []);
        }
      })
      .finally(() => setLoading(false));
  }, [params.id]);

  useEffect(() => {
    if (!loading && highlightPage > 0) {
      const el = document.getElementById(`reader-page-${highlightPage}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [loading, highlightPage]);

  if (loading) {
    return <div className="h-96 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />;
  }

  if (!doc) {
    return (
      <div className="nn-card p-10 text-center space-y-3">
        <p className="font-semibold">Document not found</p>
        <Link href="/library" className="text-sm text-[var(--accent)] hover:underline">
          Back to Document Library
        </Link>
      </div>
    );
  }

  // Group passages by page_number
  const pageGroups = new Map<number, DocumentPassage[]>();
  for (const p of passages) {
    const arr = pageGroups.get(p.page_number) || [];
    arr.push(p);
    pageGroups.set(p.page_number, arr);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/library"
            className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Library
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">{doc.title}</h1>
          <p className="text-xs text-[var(--text-muted)]">
            {doc.original_name} · {doc.page_count} pages · {formatBytes(doc.file_size)} · Added {formatDate(doc.created_at)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/chat?document=${doc.id}`}
            className="nn-btn-primary h-9 px-3.5 text-xs inline-flex items-center gap-1.5"
          >
            <MessageSquareText className="w-3.5 h-3.5" /> Chat
          </Link>
          <Link
            href={`/notes?document=${doc.id}`}
            className="h-9 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--bg-subtle)]"
          >
            <NotebookPen className="w-3.5 h-3.5" /> Notes
          </Link>
          <Link
            href={`/presentations?document=${doc.id}`}
            className="h-9 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--bg-subtle)]"
          >
            <Presentation className="w-3.5 h-3.5" /> Deck
          </Link>
          <Link
            href={`/flashcards?document=${doc.id}`}
            className="h-9 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--bg-subtle)]"
          >
            <Layers className="w-3.5 h-3.5" /> Flashcards
          </Link>
          <Link
            href={`/quizzes?document=${doc.id}`}
            className="h-9 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--bg-subtle)]"
          >
            <ClipboardCheck className="w-3.5 h-3.5" /> Quiz
          </Link>
        </div>
      </div>

      {/* Relatio 2-pane Reader Layout */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-4">
          {pageGroups.size === 0 ? (
            <div className="nn-card p-8 text-center text-sm text-[var(--text-secondary)]">
              <FileText className="w-8 h-8 mx-auto mb-2 text-[var(--text-muted)]" />
              {doc.failure_reason || 'No readable text passages were extracted from this document.'}
            </div>
          ) : (
            Array.from(pageGroups.entries()).map(([pageNum, items]) => (
              <div
                key={pageNum}
                id={`reader-page-${pageNum}`}
                className={`nn-card p-6 space-y-3 transition ${
                  highlightPage === pageNum ? 'ring-2 ring-[var(--accent)] bg-[var(--accent-soft)]/30' : ''
                }`}
              >
                <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                    Page {pageNum}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {items.length} indexed passage{items.length === 1 ? '' : 's'}
                  </span>
                </div>
                {items.map((p) => (
                  <p key={p.id} className="text-sm leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap">
                    {p.content}
                  </p>
                ))}
              </div>
            ))
          )}
        </div>

        {/* Right Contextual Sidebar */}
        <div className="lg:col-span-4 space-y-4 sticky top-20">
          <div className="nn-card p-5 space-y-3">
            <h2 className="text-sm font-semibold">Saved Study Notes</h2>
            {notes.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                No study notes created for this document yet.
              </p>
            ) : (
              <div className="space-y-2">
                {notes.map((n) => (
                  <Link
                    key={n.id}
                    href={`/notes?noteId=${n.id}`}
                    className="block p-2.5 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--border)] transition"
                  >
                    <p className="text-xs font-semibold truncate">{n.title}</p>
                    <p className="text-[11px] text-[var(--text-muted)] capitalize">{n.style.replace('_', ' ')}</p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="nn-card p-5 space-y-2">
            <h2 className="text-sm font-semibold">Page Navigation</h2>
            <div className="flex flex-wrap gap-1.5">
              {Array.from(pageGroups.keys()).map((num) => (
                <a
                  key={num}
                  href={`#reader-page-${num}`}
                  className="px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] text-xs font-medium transition"
                >
                  p. {num}
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
