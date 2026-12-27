'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Layers,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Trash2,
  Loader2,
} from 'lucide-react';
import { useToast } from '@/components/providers';
import type { DocumentItem, FlashcardDeck } from '@/lib/types';

export default function FlashcardsPage() {
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [activeDeck, setActiveDeck] = useState<FlashcardDeck | null>(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [loading, setLoading] = useState(true);

  const [docId, setDocId] = useState(searchParams.get('document') || '');
  const [cardCount, setCardCount] = useState(8);
  const [generating, setGenerating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [docsRes, decksRes] = await Promise.all([
        fetch('/api/documents', { cache: 'no-store' }),
        fetch('/api/flashcards', { cache: 'no-store' }),
      ]);
      const docsData = await docsRes.json();
      const decksData = await decksRes.json();
      const ready = (docsData.documents || []).filter((d: DocumentItem) => d.status === 'ready');
      setDocuments(ready);
      const list = decksData.decks || [];
      setDecks(list);
      if (!docId && ready.length > 0) setDocId(ready[0].id);
      if (list.length > 0 && !activeDeck) setActiveDeck(list[0]);
    } finally {
      setLoading(false);
    }
  }, [activeDeck, docId]);

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docId) return toast('Select a document first.', 'error');
    setGenerating(true);
    try {
      const res = await fetch('/api/flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentId: docId, cardCount }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || 'Could not generate flashcards.', 'error');
        return;
      }
      setDecks((prev) => [data.deck, ...prev]);
      setActiveDeck(data.deck);
      setCardIndex(0);
      setFlipped(false);
      toast(`Created "${data.deck.title}" with ${data.deck.card_count} cards!`, 'success');
    } finally {
      setGenerating(false);
    }
  };

  const rateCard = async (rating: 'hard' | 'medium' | 'easy') => {
    if (!activeDeck) return;
    const days = rating === 'easy' ? 5 : rating === 'medium' ? 2 : 1;
    const nextReview = new Date(Date.now() + days * 86400000).toISOString();
    const updatedCards = activeDeck.cards.map((c, idx) =>
      idx === cardIndex
        ? { ...c, confidence: rating, reviewCount: (c.reviewCount || 0) + 1, nextReview }
        : c
    );
    const updatedDeck = { ...activeDeck, cards: updatedCards };
    setActiveDeck(updatedDeck);
    setDecks((prev) => prev.map((d) => (d.id === updatedDeck.id ? updatedDeck : d)));

    await fetch(`/api/flashcards/${activeDeck.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cards: updatedCards, reviewed: true }),
    });

    toast(`Marked as ${rating} — next review in ${days}d.`, 'info');
    setFlipped(false);
    if (cardIndex < activeDeck.cards.length - 1) {
      setCardIndex((i) => i + 1);
    }
  };

  const deleteDeck = async (id: string) => {
    await fetch(`/api/flashcards/${id}`, { method: 'DELETE' });
    const next = decks.filter((d) => d.id !== id);
    setDecks(next);
    if (activeDeck?.id === id) {
      setActiveDeck(next[0] || null);
      setCardIndex(0);
      setFlipped(false);
    }
    toast('Deck deleted.', 'info');
  };

  const card = activeDeck?.cards?.[cardIndex];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Flashcards</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Generate active-recall Q&A decks with Gemini and track your spaced revision progress.
        </p>
      </div>

      {/* Generate Form */}
      <form onSubmit={handleGenerate} className="nn-card p-5 flex flex-wrap items-end gap-3">
        <div className="space-y-1 flex-1 min-w-[200px]">
          <label className="text-xs font-semibold text-[var(--text-secondary)]">Document</label>
          <select value={docId} onChange={(e) => setDocId(e.target.value)} className="nn-input w-full h-9 px-2.5 text-xs">
            {documents.length === 0 && <option value="">No documents</option>}
            {documents.map((d) => (
              <option key={d.id} value={d.id}>{d.title}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1 w-28">
          <label className="text-xs font-semibold text-[var(--text-secondary)]">Card Count</label>
          <input
            type="number"
            min={3}
            max={20}
            value={cardCount}
            onChange={(e) => setCardCount(Number(e.target.value))}
            className="nn-input w-full h-9 px-2.5 text-xs"
          />
        </div>
        <button
          type="submit"
          disabled={generating || !docId}
          className="nn-btn-primary h-9 px-5 text-xs inline-flex items-center gap-2"
        >
          {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          {generating ? 'Generating Deck…' : 'Generate Flashcards'}
        </button>
      </form>

      {loading ? (
        <div className="h-72 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />
      ) : decks.length === 0 ? (
        <div className="nn-card p-12 text-center space-y-2">
          <Layers className="w-10 h-10 mx-auto text-[var(--text-muted)]" />
          <p className="text-sm font-semibold">No flashcard decks yet</p>
          <p className="text-xs text-[var(--text-muted)]">Generate your first deck from any uploaded PDF.</p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* Deck Selector */}
          <div className="lg:col-span-4 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] px-1">
              Saved Decks ({decks.length})
            </p>
            {decks.map((d) => {
              const reviewed = d.cards.filter((c) => (c.reviewCount || 0) > 0).length;
              return (
                <div
                  key={d.id}
                  onClick={() => {
                    setActiveDeck(d);
                    setCardIndex(0);
                    setFlipped(false);
                  }}
                  className={`nn-card p-4 cursor-pointer flex items-center justify-between gap-2 ${
                    activeDeck?.id === d.id ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{d.title}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {d.cards.length} cards · {reviewed} reviewed
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteDeck(d.id);
                    }}
                    className="p-1.5 text-[var(--text-muted)] hover:text-rose-500"
                    aria-label="Delete deck"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* 3D Flip Study Stage */}
          {activeDeck && card && (
            <div className="lg:col-span-8 space-y-4">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span className="font-semibold">
                  Card {cardIndex + 1} of {activeDeck.cards.length}
                </span>
                <span className="flex items-center gap-2">
                  {card.sourcePage && (
                    <span className="px-2 py-0.5 rounded-full bg-[var(--pastel-blue)] text-blue-700 dark:text-blue-300 font-medium">
                      Page {card.sourcePage}
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] capitalize">
                    {card.confidence || 'new'}
                  </span>
                </span>
              </div>

              <div
                onClick={() => setFlipped((f) => !f)}
                className="perspective-1000 h-72 cursor-pointer select-none"
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    setFlipped((f) => !f);
                  }
                }}
                aria-label="Flip flashcard"
              >
                <div
                  className={`relative w-full h-full transition-transform duration-500 preserve-3d ${
                    flipped ? 'rotate-y-180' : ''
                  }`}
                >
                  {/* Front */}
                  <div className="absolute inset-0 backface-hidden nn-card p-8 flex flex-col items-center justify-center text-center gap-3 border-[var(--border-strong)]">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                      Question
                    </span>
                    <p className="text-lg sm:text-xl font-semibold leading-snug max-w-lg">
                      {card.front}
                    </p>
                    <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1 mt-2">
                      <RotateCw className="w-3 h-3" /> Click or press Space to reveal answer
                    </span>
                  </div>
                  {/* Back */}
                  <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-2xl p-8 flex flex-col items-center justify-center text-center gap-3 bg-[#6C47FF] text-white shadow-lg">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-violet-200">
                      Answer
                    </span>
                    <p className="text-base sm:text-lg leading-relaxed max-w-lg">{card.back}</p>
                  </div>
                </div>
              </div>

              {/* Navigation & Difficulty Ratings */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={cardIndex === 0}
                    onClick={() => {
                      setCardIndex((i) => Math.max(0, i - 1));
                      setFlipped(false);
                    }}
                    className="h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] text-xs inline-flex items-center gap-1 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" /> Prev
                  </button>
                  <button
                    type="button"
                    disabled={cardIndex >= activeDeck.cards.length - 1}
                    onClick={() => {
                      setCardIndex((i) => Math.min(activeDeck.cards.length - 1, i + 1));
                      setFlipped(false);
                    }}
                    className="h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] text-xs inline-flex items-center gap-1 disabled:opacity-40"
                  >
                    Next <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => rateCard('hard')}
                    className="h-9 px-3.5 rounded-xl bg-[var(--pastel-rose)] text-rose-700 dark:text-rose-300 text-xs font-semibold hover:opacity-90"
                  >
                    Hard
                  </button>
                  <button
                    type="button"
                    onClick={() => rateCard('medium')}
                    className="h-9 px-3.5 rounded-xl bg-[var(--pastel-amber)] text-amber-800 dark:text-amber-300 text-xs font-semibold hover:opacity-90"
                  >
                    Medium
                  </button>
                  <button
                    type="button"
                    onClick={() => rateCard('easy')}
                    className="h-9 px-3.5 rounded-xl bg-[var(--pastel-emerald)] text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:opacity-90"
                  >
                    Easy
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
