'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  NotebookPen,
  Sparkles,
  Copy,
  Download,
  Printer,
  Trash2,
  Edit3,
  Save,
  Loader2,
  Check,
  X,
} from 'lucide-react';
import { useToast } from '@/components/providers';
import { formatDate } from '@/lib/utils';
import type { DocumentItem, StudyNote } from '@/lib/types';

const NOTE_STYLES = [
  { value: 'quick_revision', label: 'Quick Revision' },
  { value: 'detailed', label: 'Detailed Notes' },
  { value: 'exam_prep', label: 'Exam Preparation' },
  { value: 'key_concepts', label: 'Key Concepts' },
  { value: 'definitions', label: 'Definitions' },
  { value: 'chapter_summary', label: 'Chapter Summary' },
];

export default function NotesPage() {
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [selectedNote, setSelectedNote] = useState<StudyNote | null>(null);
  const [loading, setLoading] = useState(true);

  // Generator form
  const [docId, setDocId] = useState(searchParams.get('document') || '');
  const [style, setStyle] = useState('detailed');
  const [length, setLength] = useState('medium');
  const [difficulty, setDifficulty] = useState('intermediate');
  const [pageRange, setPageRange] = useState('');
  const [generating, setGenerating] = useState(false);

  // Edit / Copy / Delete
  const [editing, setEditing] = useState(false);
  const [editDraft, setEditDraft] = useState('');
  const [copied, setCopied] = useState(false);
  const [deleting, setDeleting] = useState<StudyNote | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [docsRes, notesRes] = await Promise.all([
        fetch('/api/documents', { cache: 'no-store' }),
        fetch('/api/notes', { cache: 'no-store' }),
      ]);
      const docsData = await docsRes.json();
      const notesData = await notesRes.json();
      const readyDocs = (docsData.documents || []).filter((d: DocumentItem) => d.status === 'ready');
      setDocuments(readyDocs);
      const list = notesData.notes || [];
      setNotes(list);
      if (!docId && readyDocs.length > 0) setDocId(readyDocs[0].id);

      const paramId = searchParams.get('noteId');
      if (paramId) {
        const found = list.find((n: StudyNote) => n.id === paramId);
        if (found) setSelectedNote(found);
      } else if (list.length > 0 && !selectedNote) {
        setSelectedNote(list[0]);
      }
    } finally {
      setLoading(false);
    }
  }, [docId, searchParams, selectedNote]);

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docId) return toast('Please upload and select a document first.', 'error');
    setGenerating(true);
    try {
      const res = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentId: docId, style, length, difficulty, pageRange: pageRange.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || 'Could not generate study notes.', 'error');
        return;
      }
      setNotes((prev) => [data.note, ...prev]);
      setSelectedNote(data.note);
      setEditing(false);
      toast('Structured study notes generated and saved!', 'success');
    } catch {
      toast('Network error while generating notes.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!selectedNote) return;
    const res = await fetch(`/api/notes/${selectedNote.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content_markdown: editDraft }),
    });
    if (res.ok) {
      const updated = { ...selectedNote, content_markdown: editDraft };
      setSelectedNote(updated);
      setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      setEditing(false);
      toast('Changes saved.', 'success');
    }
  };

  const handleExportMarkdown = () => {
    if (!selectedNote) return;
    const blob = new Blob([`# ${selectedNote.title}\n\n${selectedNote.content_markdown}`], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedNote.title.replace(/[^a-zA-Z0-9-_ ]/g, '').replace(/\s+/g, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async () => {
    if (!deleting) return;
    await fetch(`/api/notes/${deleting.id}`, { method: 'DELETE' });
    const next = notes.filter((n) => n.id !== deleting.id);
    setNotes(next);
    if (selectedNote?.id === deleting.id) {
      setSelectedNote(next[0] || null);
    }
    setDeleting(null);
    toast('Study note deleted.', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="no-print">
        <h1 className="text-2xl font-bold tracking-tight">Study Notes</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Generate grounded revision notes, summaries, and exam sheets powered by Gemini.
        </p>
      </div>

      {/* Generator Bar */}
      <form onSubmit={handleGenerate} className="nn-card p-5 space-y-4 no-print">
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Document</label>
            <select value={docId} onChange={(e) => setDocId(e.target.value)} className="nn-input w-full h-9 px-2.5 text-xs">
              {documents.length === 0 && <option value="">No documents</option>}
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Note Style</label>
            <select value={style} onChange={(e) => setStyle(e.target.value)} className="nn-input w-full h-9 px-2.5 text-xs">
              {NOTE_STYLES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Length</label>
            <select value={length} onChange={(e) => setLength(e.target.value)} className="nn-input w-full h-9 px-2.5 text-xs">
              <option value="short">Short</option>
              <option value="medium">Medium</option>
              <option value="comprehensive">Comprehensive</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Difficulty</label>
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="nn-input w-full h-9 px-2.5 text-xs">
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Pages (Optional)</label>
            <input
              type="text"
              value={pageRange}
              onChange={(e) => setPageRange(e.target.value)}
              placeholder="e.g., 1-4"
              className="nn-input w-full h-9 px-2.5 text-xs"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={generating || !docId}
            className="nn-btn-primary h-9 px-5 text-xs inline-flex items-center gap-2"
          >
            {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            {generating ? 'Generating with Gemini…' : 'Generate Study Notes'}
          </button>
        </div>
      </form>

      {/* Saved Notes List + Reading Canvas */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 space-y-2 no-print">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] px-1">
            Saved Notes ({notes.length})
          </p>
          {loading ? (
            <div className="h-40 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />
          ) : notes.length === 0 ? (
            <div className="nn-card p-6 text-center text-xs text-[var(--text-muted)]">
              No saved study notes yet. Choose a document above and click Generate.
            </div>
          ) : (
            notes.map((n) => (
              <div
                key={n.id}
                onClick={() => {
                  setSelectedNote(n);
                  setEditing(false);
                }}
                className={`nn-card p-4 cursor-pointer transition space-y-1.5 ${
                  selectedNote?.id === n.id ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]' : 'hover:border-[var(--border-strong)]'
                }`}
              >
                <p className="text-sm font-semibold line-clamp-2">{n.title}</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-[var(--pastel-violet)] text-[var(--accent)]">
                    {n.style.replace('_', ' ')}
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">{formatDate(n.created_at)}</span>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-8">
          {selectedNote ? (
            <div className="nn-card p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--border)]">
                <div className="space-y-1.5">
                  <h2 className="text-xl font-bold tracking-tight">{selectedNote.title}</h2>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span>{selectedNote.document_title}</span>
                    {selectedNote.page_references?.length > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[var(--pastel-blue)] text-blue-700 dark:text-blue-300 text-[11px] font-medium">
                        Pages: {selectedNote.page_references.join(', ')}
                      </span>
                    )}
                  </div>
                  {selectedNote.key_concepts?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {selectedNote.key_concepts.map((kc) => (
                        <span
                          key={kc}
                          className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--pastel-amber)] text-amber-800 dark:text-amber-200"
                        >
                          {kc}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Action bar (inspired by Reference 1 bottom note actions) */}
                <div className="flex flex-wrap items-center gap-1.5 no-print">
                  <button
                    type="button"
                    onClick={() => {
                      if (!editing) setEditDraft(selectedNote.content_markdown);
                      setEditing(!editing);
                    }}
                    className="h-8 px-2.5 rounded-lg border border-[var(--border)] text-xs font-medium inline-flex items-center gap-1 hover:bg-[var(--bg-subtle)]"
                  >
                    {editing ? <X className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                    {editing ? 'Cancel' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(selectedNote.content_markdown);
                      setCopied(true);
                      toast('Notes copied!', 'success');
                      setTimeout(() => setCopied(false), 1800);
                    }}
                    className="h-8 px-2.5 rounded-lg border border-[var(--border)] text-xs font-medium inline-flex items-center gap-1 hover:bg-[var(--bg-subtle)]"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    Copy
                  </button>
                  <button
                    type="button"
                    onClick={handleExportMarkdown}
                    className="h-8 px-2.5 rounded-lg border border-[var(--border)] text-xs font-medium inline-flex items-center gap-1 hover:bg-[var(--bg-subtle)]"
                  >
                    <Download className="w-3.5 h-3.5" /> .md
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="h-8 px-2.5 rounded-lg border border-[var(--border)] text-xs font-medium inline-flex items-center gap-1 hover:bg-[var(--bg-subtle)]"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(selectedNote)}
                    className="h-8 px-2.5 rounded-lg text-rose-600 hover:bg-[var(--pastel-rose)] text-xs font-medium inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {editing ? (
                <div className="space-y-3">
                  <textarea
                    value={editDraft}
                    onChange={(e) => setEditDraft(e.target.value)}
                    rows={16}
                    className="nn-input w-full p-3 text-sm font-mono"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleSaveEdit}
                      className="nn-btn-primary h-9 px-4 text-xs inline-flex items-center gap-1.5"
                    >
                      <Save className="w-3.5 h-3.5" /> Save Changes
                    </button>
                  </div>
                </div>
              ) : (
                <div className="nn-prose">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {selectedNote.content_markdown}
                  </ReactMarkdown>
                </div>
              )}
            </div>
          ) : (
            <div className="nn-card p-12 text-center space-y-2">
              <NotebookPen className="w-10 h-10 mx-auto text-[var(--text-muted)]" />
              <p className="text-sm font-semibold">Select or generate a study note</p>
              <p className="text-xs text-[var(--text-muted)]">
                Your generated Markdown notes are cached in Neon PostgreSQL for instant reopening.
              </p>
            </div>
          )}
        </div>
      </div>

      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="nn-card w-full max-w-sm p-5 space-y-4">
            <h3 className="font-semibold">Delete Study Note?</h3>
            <p className="text-sm text-[var(--text-secondary)]">
              Remove <strong>{deleting.title}</strong> permanently?
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleting(null)} className="h-9 px-3 rounded-xl text-xs font-medium hover:bg-[var(--bg-subtle)]">
                Cancel
              </button>
              <button type="button" onClick={handleDelete} className="h-9 px-4 rounded-xl bg-rose-600 text-white text-xs font-semibold">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
