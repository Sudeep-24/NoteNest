'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Presentation,
  Sparkles,
  Download,
  ArrowUp,
  ArrowDown,
  Save,
  Trash2,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useToast } from '@/components/providers';
import type { DocumentItem, PresentationItem, SlideData } from '@/lib/types';

const THEME_OPTIONS: Array<{ value: PresentationItem['theme']; label: string; bg: string; accent: string; text: string }> = [
  { value: 'violet', label: 'Violet', bg: '#F8F7FC', accent: '#6C47FF', text: '#1E1B4B' },
  { value: 'navy', label: 'Navy Dark', bg: '#0F172A', accent: '#38BDF8', text: '#F8FAFC' },
  { value: 'emerald', label: 'Emerald', bg: '#F2FBF7', accent: '#059669', text: '#064E3B' },
  { value: 'minimal', label: 'Minimal', bg: '#FFFFFF', accent: '#111827', text: '#111827' },
  { value: 'amber', label: 'Amber', bg: '#FFFBEB', accent: '#D97706', text: '#78350F' },
];

export default function PresentationsPage() {
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [presentations, setPresentations] = useState<PresentationItem[]>([]);
  const [selected, setSelected] = useState<PresentationItem | null>(null);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [loading, setLoading] = useState(true);

  // Form
  const [docId, setDocId] = useState(searchParams.get('document') || '');
  const [topic, setTopic] = useState('');
  const [slideCount, setSlideCount] = useState(6);
  const [audience, setAudience] = useState('College Students');
  const [style, setStyle] = useState('academic');
  const [theme, setTheme] = useState<PresentationItem['theme']>('violet');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [docsRes, presRes] = await Promise.all([
        fetch('/api/documents', { cache: 'no-store' }),
        fetch('/api/presentations', { cache: 'no-store' }),
      ]);
      const docsData = await docsRes.json();
      const presData = await presRes.json();
      const ready = (docsData.documents || []).filter((d: DocumentItem) => d.status === 'ready');
      setDocuments(ready);
      const list = presData.presentations || [];
      setPresentations(list);
      if (!docId && ready.length > 0) setDocId(ready[0].id);
      if (list.length > 0 && !selected) setSelected(list[0]);
    } finally {
      setLoading(false);
    }
  }, [docId, selected]);

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docId) return toast('Select a document first.', 'error');
    setGenerating(true);
    try {
      const res = await fetch('/api/presentations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId: docId,
          topic: topic.trim() || 'Study Summary Deck',
          slideCount,
          audience,
          style,
          theme,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || 'Could not generate presentation.', 'error');
        return;
      }
      setPresentations((prev) => [data.presentation, ...prev]);
      setSelected(data.presentation);
      setActiveSlideIdx(0);
      setTopic('');
      toast('Presentation outline generated! Preview and download .pptx anytime.', 'success');
    } catch {
      toast('Network error generating deck.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const updateCurrentSlide = (patch: Partial<SlideData>) => {
    if (!selected) return;
    const nextSlides = selected.slides.map((s, idx) =>
      idx === activeSlideIdx ? { ...s, ...patch } : s
    );
    setSelected({ ...selected, slides: nextSlides });
  };

  const moveSlide = (from: number, to: number) => {
    if (!selected || to < 0 || to >= selected.slides.length) return;
    const copy = [...selected.slides];
    const [item] = copy.splice(from, 1);
    copy.splice(to, 0, item);
    setSelected({ ...selected, slides: copy });
    setActiveSlideIdx(to);
  };

  const saveDeck = async () => {
    if (!selected) return;
    setSaving(true);
    const res = await fetch(`/api/presentations/${selected.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: selected.topic,
        theme: selected.theme,
        slides: selected.slides,
      }),
    });
    setSaving(false);
    if (res.ok) {
      setPresentations((prev) => prev.map((p) => (p.id === selected.id ? selected : p)));
      toast('Presentation changes saved!', 'success');
    } else {
      toast('Could not save changes.', 'error');
    }
  };

  const deleteDeck = async (id: string) => {
    await fetch(`/api/presentations/${id}`, { method: 'DELETE' });
    const next = presentations.filter((p) => p.id !== id);
    setPresentations(next);
    if (selected?.id === id) {
      setSelected(next[0] || null);
      setActiveSlideIdx(0);
    }
    toast('Presentation deleted.', 'info');
  };

  const activeTheme =
    THEME_OPTIONS.find((t) => t.value === (selected?.theme || theme)) || THEME_OPTIONS[0];
  const currentSlide = selected?.slides?.[activeSlideIdx];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Presentation Generator</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Build structured slide outlines with Gemini, edit live, and export genuine PowerPoint (.pptx) files via PPTXGenJS.
        </p>
      </div>

      {/* Create Form */}
      <form onSubmit={handleGenerate} className="nn-card p-5 space-y-4">
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Source Document</label>
            <select value={docId} onChange={(e) => setDocId(e.target.value)} className="nn-input w-full h-9 px-2.5 text-xs">
              {documents.length === 0 && <option value="">No documents</option>}
              {documents.map((d) => (
                <option key={d.id} value={d.id}>{d.title}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Topic</label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., ACID Transactions"
              required
              className="nn-input w-full h-9 px-2.5 text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Slides</label>
            <input
              type="number"
              min={3}
              max={12}
              value={slideCount}
              onChange={(e) => setSlideCount(Number(e.target.value))}
              className="nn-input w-full h-9 px-2.5 text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Audience</label>
            <input
              type="text"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              className="nn-input w-full h-9 px-2.5 text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Theme</label>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as PresentationItem['theme'])}
              className="nn-input w-full h-9 px-2.5 text-xs"
            >
              {THEME_OPTIONS.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <span>Style:</span>
            {['academic', 'executive', 'minimal'].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStyle(s)}
                className={`px-2.5 py-1 rounded-full capitalize ${
                  style === s
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                    : 'bg-[var(--bg-subtle)]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <button
            type="submit"
            disabled={generating || !docId}
            className="nn-btn-primary h-9 px-5 text-xs inline-flex items-center gap-2"
          >
            {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            {generating ? 'Designing Deck…' : 'Generate Slide Deck'}
          </button>
        </div>
      </form>

      {/* Deck Workspace */}
      {loading ? (
        <div className="h-80 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />
      ) : presentations.length === 0 ? (
        <div className="nn-card p-12 text-center space-y-2">
          <Presentation className="w-10 h-10 mx-auto text-[var(--text-muted)]" />
          <p className="font-semibold text-sm">No presentations created yet</p>
          <p className="text-xs text-[var(--text-muted)]">
            Choose a document and topic above to generate a downloadable .pptx slide deck.
          </p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* Decks & Slides List */}
          <div className="lg:col-span-3 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] px-1">
              Your Decks ({presentations.length})
            </p>
            {presentations.map((p) => (
              <div
                key={p.id}
                onClick={() => {
                  setSelected(p);
                  setActiveSlideIdx(0);
                }}
                className={`nn-card p-3 cursor-pointer flex items-center justify-between gap-2 ${
                  selected?.id === p.id ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]' : ''
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{p.topic}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">{p.slides.length} slides · {p.theme}</p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteDeck(p.id);
                  }}
                  className="p-1 text-[var(--text-muted)] hover:text-rose-500"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Live 16:9 Preview + Slide Editor */}
          {selected && currentSlide && (
            <div className="lg:col-span-9 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <select
                    value={selected.theme}
                    onChange={(e) =>
                      setSelected({ ...selected, theme: e.target.value as PresentationItem['theme'] })
                    }
                    className="nn-input h-9 px-2.5 text-xs font-medium"
                  >
                    {THEME_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        Theme: {t.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={saveDeck}
                    disabled={saving}
                    className="h-9 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--bg-subtle)]"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    Save Edits
                  </button>
                </div>
                <a
                  href={`/api/presentations/${selected.id}/export`}
                  className="nn-btn-primary h-9 px-4 text-xs inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download .PPTX
                </a>
              </div>

              {/* 16:9 Live Slide Preview */}
              <div
                className="aspect-video w-full rounded-2xl border border-[var(--border-strong)] shadow-md p-6 sm:p-10 flex flex-col justify-between relative overflow-hidden"
                style={{
                  backgroundColor: activeSlideIdx === 0 ? activeTheme.accent : activeTheme.bg,
                  color: activeSlideIdx === 0 ? '#FFFFFF' : activeTheme.text,
                }}
              >
                {activeSlideIdx !== 0 && (
                  <div
                    className="absolute top-0 left-0 right-0 h-1.5"
                    style={{ backgroundColor: activeTheme.accent }}
                  />
                )}

                <div className="flex items-start justify-between gap-4">
                  <h2 className="text-xl sm:text-3xl font-bold leading-tight">{currentSlide.title}</h2>
                  <span
                    className="text-xs font-bold shrink-0 opacity-80"
                    style={{ color: activeSlideIdx === 0 ? '#FFF' : activeTheme.accent }}
                  >
                    {activeSlideIdx + 1} / {selected.slides.length}
                  </span>
                </div>

                <ul className="space-y-2.5 text-sm sm:text-base my-auto py-4">
                  {currentSlide.bullets.map((b, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span
                        className="w-2 h-2 rounded-full mt-2 shrink-0"
                        style={{ backgroundColor: activeSlideIdx === 0 ? '#FFF' : activeTheme.accent }}
                      />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>

                <div className="flex items-center justify-between text-[11px] opacity-75">
                  <span>NoteNest AI Study Deck</span>
                  <span>{currentSlide.sourceRef ? `Source: ${currentSlide.sourceRef}` : selected.audience}</span>
                </div>
              </div>

              {/* Slide Controls */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={activeSlideIdx === 0}
                    onClick={() => setActiveSlideIdx((i) => Math.max(0, i - 1))}
                    className="h-8 px-3 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-xs inline-flex items-center gap-1 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Prev
                  </button>
                  <button
                    type="button"
                    disabled={activeSlideIdx >= selected.slides.length - 1}
                    onClick={() => setActiveSlideIdx((i) => Math.min(selected.slides.length - 1, i + 1))}
                    className="h-8 px-3 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-xs inline-flex items-center gap-1 disabled:opacity-40"
                  >
                    Next <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={activeSlideIdx === 0}
                    onClick={() => moveSlide(activeSlideIdx, activeSlideIdx - 1)}
                    className="h-8 px-2.5 rounded-lg border border-[var(--border)] text-xs inline-flex items-center gap-1 disabled:opacity-40"
                    title="Move slide earlier"
                  >
                    <ArrowUp className="w-3.5 h-3.5" /> Move Up
                  </button>
                  <button
                    type="button"
                    disabled={activeSlideIdx >= selected.slides.length - 1}
                    onClick={() => moveSlide(activeSlideIdx, activeSlideIdx + 1)}
                    className="h-8 px-2.5 rounded-lg border border-[var(--border)] text-xs inline-flex items-center gap-1 disabled:opacity-40"
                    title="Move slide later"
                  >
                    <ArrowDown className="w-3.5 h-3.5" /> Move Down
                  </button>
                </div>
              </div>

              {/* Edit Current Slide Fields */}
              <div className="nn-card p-4 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Edit Slide {activeSlideIdx + 1}
                </p>
                <input
                  type="text"
                  value={currentSlide.title}
                  onChange={(e) => updateCurrentSlide({ title: e.target.value })}
                  className="nn-input w-full h-9 px-3 text-sm font-medium"
                  placeholder="Slide title"
                />
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[var(--text-muted)]">
                    Bullet Points (one per line)
                  </label>
                  <textarea
                    rows={4}
                    value={currentSlide.bullets.join('\n')}
                    onChange={(e) =>
                      updateCurrentSlide({
                        bullets: e.target.value.split('\n').filter((line) => line.trim().length > 0),
                      })
                    }
                    className="nn-input w-full p-2.5 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[var(--text-muted)]">
                    Speaker Notes
                  </label>
                  <textarea
                    rows={2}
                    value={currentSlide.speakerNotes}
                    onChange={(e) => updateCurrentSlide({ speakerNotes: e.target.value })}
                    className="nn-input w-full p-2.5 text-xs"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
