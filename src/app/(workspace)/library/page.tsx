'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  FileText,
  Upload,
  Search,
  Trash2,
  Edit3,
  Plus,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
  FolderPlus,
  Info,
  MessageSquareText,
} from 'lucide-react';
import { useToast } from '@/components/providers';
import { formatBytes, formatDate, SUBJECT_COLORS } from '@/lib/utils';
import type { DocumentItem, Subject } from '@/lib/types';

export default function LibraryPage() {
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [selectedSubject, setSelectedSubject] = useState(searchParams.get('subject') || 'all');

  // Upload state
  const [showUpload, setShowUpload] = useState(searchParams.get('upload') === '1');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadSubjectId, setUploadSubjectId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  // Subject modal state
  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectColor, setNewSubjectColor] = useState(SUBJECT_COLORS[0]);

  // Rename / Delete state
  const [renamingDoc, setRenamingDoc] = useState<DocumentItem | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deletingDoc, setDeletingDoc] = useState<DocumentItem | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (searchQuery.trim()) qs.set('q', searchQuery.trim());
      if (selectedSubject !== 'all') qs.set('subjectId', selectedSubject);

      const [docsRes, subRes] = await Promise.all([
        fetch(`/api/documents?${qs.toString()}`, { cache: 'no-store' }),
        fetch('/api/subjects', { cache: 'no-store' }),
      ]);
      const docsData = await docsRes.json();
      const subData = await subRes.json();
      setDocuments(docsData.documents || []);
      setSubjects(subData.subjects || []);
    } catch {
      toast('Could not load documents.', 'error');
    } finally {
      setLoading(false);
    }
  }, [searchQuery, selectedSubject, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleFilePick = (file: File | null) => {
    if (!file) return;
    setUploadFile(file);
    if (!uploadTitle) {
      setUploadTitle(file.name.replace(/\.(pdf|txt|md|markdown)$/i, '').replace(/[_-]+/g, ' '));
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return toast('Please choose a file first.', 'error');

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', uploadFile);
      fd.append('title', uploadTitle.trim());
      if (uploadSubjectId) fd.append('subjectId', uploadSubjectId);

      const res = await fetch('/api/documents', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || 'Upload failed.', 'error');
        return;
      }

      if (data.document?.warning) {
        toast(data.document.warning, 'info');
      } else {
        toast(`Uploaded "${data.document.title}" (${data.document.passage_count} passages indexed).`, 'success');
      }
      setUploadFile(null);
      setUploadTitle('');
      setShowUpload(false);
      await loadData();
    } catch {
      toast('Network error while uploading file.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjectName.trim()) return;
    const res = await fetch('/api/subjects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newSubjectName.trim(), color: newSubjectColor }),
    });
    if (res.ok) {
      toast(`Created subject "${newSubjectName.trim()}".`, 'success');
      setNewSubjectName('');
      setShowSubjectModal(false);
      await loadData();
    } else {
      toast('Could not create subject.', 'error');
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingDoc || !renameValue.trim()) return;
    const res = await fetch(`/api/documents/${renamingDoc.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: renameValue.trim() }),
    });
    if (res.ok) {
      toast('Document renamed.', 'success');
      setRenamingDoc(null);
      await loadData();
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingDoc) return;
    const res = await fetch(`/api/documents/${deletingDoc.id}`, { method: 'DELETE' });
    if (res.ok) {
      toast(`Deleted "${deletingDoc.title}".`, 'success');
      setDeletingDoc(null);
      await loadData();
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Document Library</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Upload PDFs, TXT, or Markdown lecture notes for study generation and RAG chat.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSubjectModal(true)}
            className="h-9 px-3.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 hover:bg-[var(--bg-subtle)] transition"
          >
            <FolderPlus className="w-4 h-4" />
            New Subject
          </button>
          <button
            type="button"
            onClick={() => setShowUpload((v) => !v)}
            className="nn-btn-primary h-9 px-4 text-xs sm:text-sm inline-flex items-center gap-1.5"
          >
            <Upload className="w-4 h-4" />
            Upload Document
          </button>
        </div>
      </div>

      {/* Clear Storage Transparency Notice */}
      <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-[var(--pastel-blue)] text-xs text-blue-900 dark:text-blue-200">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          <strong>Storage Transparency (₹0 Free Tier):</strong> NoteNest retains extracted page text, document metadata, and indexed passages permanently in Neon PostgreSQL so your study materials always work. Original binary PDF files are processed in memory and not stored on paid blob storage. Max upload size: <strong>12 MB</strong>.
        </span>
      </div>

      {/* Upload Drawer / Card */}
      {showUpload && (
        <form onSubmit={handleUploadSubmit} className="nn-card p-5 space-y-4 border-[var(--accent)]">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Upload a Study Document</h2>
            <button
              type="button"
              onClick={() => setShowUpload(false)}
              className="p-1 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const f = e.dataTransfer.files?.[0] || null;
              handleFilePick(f);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition ${
              dragActive
                ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                : 'border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.md,.markdown,application/pdf,text/plain,text/markdown"
              className="hidden"
              onChange={(e) => handleFilePick(e.target.files?.[0] || null)}
            />
            <Upload className="w-8 h-8 mx-auto text-[var(--accent)] mb-2" />
            {uploadFile ? (
              <div>
                <p className="text-sm font-semibold">{uploadFile.name}</p>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">{formatBytes(uploadFile.size)}</p>
              </div>
            ) : (
              <div>
                <p className="text-sm font-medium">Drag & drop a PDF, TXT, or Markdown file here</p>
                <p className="text-xs text-[var(--text-muted)] mt-1">or click to browse · max 12 MB</p>
              </div>
            )}
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">Document Title</label>
              <input
                type="text"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="e.g., Operating Systems Lecture 5"
                className="nn-input w-full h-9 px-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">Subject</label>
              <select
                value={uploadSubjectId}
                onChange={(e) => setUploadSubjectId(e.target.value)}
                className="nn-input w-full h-9 px-3 text-sm"
              >
                <option value="">No Subject</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowUpload(false)}
              className="h-9 px-4 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || !uploadFile}
              className="nn-btn-primary h-9 px-5 text-xs font-semibold inline-flex items-center gap-2"
            >
              {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              {uploading ? 'Extracting & Indexing…' : 'Upload & Process'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Subject Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter documents by title…"
            className="nn-input w-full h-9 pl-9 pr-3 text-sm"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedSubject('all')}
            className={`h-8 px-3 rounded-full text-xs font-medium transition shrink-0 ${
              selectedSubject === 'all'
                ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
                : 'bg-[var(--bg-surface)] border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            All Subjects
          </button>
          {subjects.map((sub) => (
            <button
              key={sub.id}
              type="button"
              onClick={() => setSelectedSubject(sub.id)}
              className={`h-8 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition shrink-0 ${
                selectedSubject === sub.id
                  ? 'text-white'
                  : 'bg-[var(--bg-surface)] border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
              }`}
              style={selectedSubject === sub.id ? { backgroundColor: sub.color } : undefined}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: selectedSubject === sub.id ? '#fff' : sub.color }}
              />
              {sub.name}
            </button>
          ))}
        </div>
      </div>

      {/* Document Cards Grid */}
      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-[var(--bg-subtle)]" />
          ))}
        </div>
      ) : documents.length === 0 ? (
        <div className="nn-card p-12 text-center space-y-3">
          <FileText className="w-10 h-10 mx-auto text-[var(--text-muted)]" />
          <h3 className="text-base font-semibold">No documents yet</h3>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            Upload your first PDF, TXT, or Markdown lecture note to unlock notes generation, slide decks, flashcards, quizzes, and grounded AI chat.
          </p>
          <button
            type="button"
            onClick={() => setShowUpload(true)}
            className="nn-btn-primary h-9 px-4 text-sm inline-flex items-center gap-1.5 mt-2"
          >
            <Plus className="w-4 h-4" />
            Upload First Document
          </button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {documents.map((doc) => (
            <div key={doc.id} className="nn-card nn-card-hover p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-xl bg-[var(--pastel-violet)] text-[var(--accent)] flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingDoc(doc);
                        setRenameValue(doc.title);
                      }}
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                      title="Rename document"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingDoc(doc)}
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-500 hover:bg-[var(--pastel-rose)]"
                      title="Delete document"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <Link
                    href={`/library/${doc.id}`}
                    className="font-semibold text-sm hover:text-[var(--accent)] transition line-clamp-2"
                  >
                    {doc.title}
                  </Link>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">{doc.original_name}</p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {doc.subject_name && (
                    <span
                      className="text-[11px] font-medium px-2 py-0.5 rounded-full text-white"
                      style={{ backgroundColor: doc.subject_color || '#6C47FF' }}
                    >
                      {doc.subject_name}
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${
                      doc.status === 'ready'
                        ? 'bg-[var(--pastel-emerald)] text-emerald-700 dark:text-emerald-300'
                        : 'bg-[var(--pastel-rose)] text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {doc.status === 'ready' ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : (
                      <AlertCircle className="w-3 h-3" />
                    )}
                    {doc.status === 'ready' ? 'Ready' : 'Needs Review'}
                  </span>
                </div>

                {doc.failure_reason && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 leading-snug">
                    {doc.failure_reason}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-[var(--border)] space-y-2.5">
                <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  <span>{doc.page_count} pg · {doc.passage_count ?? 0} passages</span>
                  <span>{formatBytes(doc.file_size)} · {formatDate(doc.created_at)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/library/${doc.id}`}
                    className="flex-1 h-8 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--border)] text-xs font-semibold flex items-center justify-center transition"
                  >
                    Open Reader
                  </Link>
                  <Link
                    href={`/chat?document=${doc.id}`}
                    className="h-8 px-3 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold inline-flex items-center gap-1 hover:opacity-90 transition"
                  >
                    <MessageSquareText className="w-3.5 h-3.5" />
                    Chat
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Subject Modal */}
      {showSubjectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleCreateSubject} className="nn-card w-full max-w-sm p-5 space-y-4">
            <h3 className="font-semibold text-base">Create Subject</h3>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">Subject Name</label>
              <input
                type="text"
                required
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                placeholder="e.g., Data Structures"
                className="nn-input w-full h-9 px-3 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">Accent Color</label>
              <div className="flex flex-wrap gap-2">
                {SUBJECT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewSubjectColor(c)}
                    className={`w-7 h-7 rounded-full transition ${
                      newSubjectColor === c ? 'ring-2 ring-offset-2 ring-[var(--text-primary)] scale-110' : ''
                    }`}
                    style={{ backgroundColor: c }}
                    aria-label={`Select color ${c}`}
                  />
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSubjectModal(false)}
                className="h-9 px-3 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                Cancel
              </button>
              <button type="submit" className="nn-btn-primary h-9 px-4 text-xs">
                Save Subject
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rename Modal */}
      {renamingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleRenameSubmit} className="nn-card w-full max-w-sm p-5 space-y-4">
            <h3 className="font-semibold text-base">Rename Document</h3>
            <input
              type="text"
              required
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="nn-input w-full h-9 px-3 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenamingDoc(null)}
                className="h-9 px-3 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                Cancel
              </button>
              <button type="submit" className="nn-btn-primary h-9 px-4 text-xs">
                Save Name
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="nn-card w-full max-w-sm p-5 space-y-4">
            <h3 className="font-semibold text-base">Delete Document?</h3>
            <p className="text-sm text-[var(--text-secondary)]">
              Are you sure you want to permanently remove <strong>{deletingDoc.title}</strong> and its indexed passages, notes, and quizzes?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingDoc(null)}
                className="h-9 px-3 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                className="h-9 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
