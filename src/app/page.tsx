'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  FileText,
  NotebookPen,
  Presentation,
  MessageSquareText,
  Layers,
  ClipboardCheck,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Moon,
  Sun,
} from 'lucide-react';
import { NoteNestLogo } from '@/components/Logo';
import { useAuth, useTheme } from '@/components/providers';

export default function LandingPage() {
  const router = useRouter();
  const { user, enterDemoMode } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [startingDemo, setStartingDemo] = useState(false);

  const handleDemo = async () => {
    setStartingDemo(true);
    const ok = await enterDemoMode();
    if (ok) router.push('/dashboard');
    setStartingDemo(false);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-[var(--bg-surface)]/85 backdrop-blur-md border-b border-[var(--border)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <NoteNestLogo size={32} />
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {user ? (
              <Link href="/dashboard" className="nn-btn-primary h-9 px-4 text-sm inline-flex items-center gap-1.5">
                Open Workspace <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-3 py-2"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="nn-btn-primary h-9 px-4 text-sm inline-flex items-center"
                >
                  Get Started Free
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-14 pb-16 sm:pt-20 sm:pb-24">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              Dual-AI Study Workspace · Gemini + NVIDIA NIM · ₹0 Free Stack
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight leading-[1.12]">
              Turn dense lecture PDFs into{' '}
              <span className="text-[var(--accent)]">clear notes, decks & grounded answers</span>
            </h1>
            <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-xl leading-relaxed">
              NoteNest helps students organize PDFs, generate structured study notes, export real PowerPoint (.pptx) presentations, review flashcards, take quizzes, and chat with real page citations.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleDemo}
                disabled={startingDemo}
                className="nn-btn-primary h-11 px-6 text-sm inline-flex items-center gap-2 shadow-sm"
              >
                {startingDemo ? 'Opening Demo…' : 'Explore Public Demo'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                href="/register"
                className="h-11 px-6 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-semibold inline-flex items-center hover:bg-[var(--bg-subtle)] transition"
              >
                Create Free Account
              </Link>
            </div>
            <div className="flex flex-wrap items-center gap-5 pt-2 text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                No credit card required
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)]" />
                Real page-level citations
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                Export genuine .pptx decks
              </span>
            </div>
          </div>

          {/* Preview Workspace Card (blending Reference 1 pastel accents + Reference 2 clean layout) */}
          <div className="lg:col-span-5">
            <div className="nn-card p-5 space-y-4 shadow-xl border-[var(--border-strong)]">
              <div className="rounded-2xl bg-[#6C47FF] text-white p-5">
                <p className="text-xs font-medium text-violet-100">Active Study Deck</p>
                <h3 className="text-lg font-bold mt-1">DBMS Transactions & Indexing</h3>
                <p className="text-xs text-violet-100 mt-1">4 pages extracted · 4 passages indexed</p>
                <div className="mt-4 flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-white/20 text-[11px] font-medium">
                    ACID Notes
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-white/20 text-[11px] font-medium">
                    5 Slides
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-white/20 text-[11px] font-medium">
                    Quiz 75%
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl p-3 bg-[var(--pastel-amber)]">
                  <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">Flashcards</p>
                  <p className="text-xl font-bold mt-0.5">5 cards</p>
                </div>
                <div className="rounded-xl p-3 bg-[var(--pastel-blue)]">
                  <p className="text-xs font-semibold text-blue-800 dark:text-blue-300">RAG Citation</p>
                  <p className="text-sm font-semibold mt-1">Page 3 · B+ Tree</p>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border)] p-3 bg-[var(--bg-subtle)] space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Grounded AI Chat Snippet
                </p>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  “B+ Tree indexes deliver <strong className="text-[var(--text-primary)]">O(log n)</strong> equality and range scans using doubly-linked leaf pages.”
                </p>
                <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)]">
                  Source: DBMS_Lecture_04.pdf · p. 3
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-20">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              icon: FileText,
              title: 'PDF & Lecture Extraction',
              desc: 'Page-by-page parsing for PDF, TXT, and Markdown with automatic chunking, scanned PDF detection, and Neon persistence.',
              bg: 'var(--pastel-violet)',
              color: '#6C47FF',
            },
            {
              icon: NotebookPen,
              title: 'Structured Study Notes',
              desc: 'Generate quick revision sheets, exam prep guides, definitions, or chapter summaries with Gemini and export as Markdown or PDF print.',
              bg: 'var(--pastel-amber)',
              color: '#D97706',
            },
            {
              icon: Presentation,
              title: 'Real PowerPoint (.pptx) Export',
              desc: 'Turn lecture notes into themed slide outlines, edit or reorder slides, preview them live, and download real .pptx decks via PPTXGenJS.',
              bg: 'var(--pastel-rose)',
              color: '#E11D48',
            },
            {
              icon: MessageSquareText,
              title: 'RAG Chat with Citations',
              desc: 'Ask questions grounded in your uploaded passages via NVIDIA NIM. Every claim links back to its actual document page.',
              bg: 'var(--pastel-blue)',
              color: '#2563EB',
            },
            {
              icon: Layers,
              title: 'Interactive Flashcards',
              desc: 'Flip cards with smooth 3D transitions, edit content, rate difficulty (easy/medium/hard), and track mastery over time.',
              bg: 'var(--pastel-emerald)',
              color: '#059669',
            },
            {
              icon: ClipboardCheck,
              title: 'Adaptive Quizzes & Analytics',
              desc: 'Practice multiple-choice questions with instant explanations, review mistakes, and monitor real study trends.',
              bg: 'var(--pastel-violet)',
              color: '#7C3AED',
            },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="nn-card nn-card-hover p-5 space-y-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{ background: f.bg, color: f.color }}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-[15px]">{f.title}</h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-[var(--border)] bg-[var(--bg-surface)] py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
          <span>© {new Date().getFullYear()} NoteNest · Built on Next.js, Neon PostgreSQL, Gemini & NVIDIA NIM</span>
          <span>Free-tier friendly architecture</span>
        </div>
      </footer>
    </div>
  );
}
