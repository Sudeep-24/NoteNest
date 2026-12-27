'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  FileText,
  NotebookPen,
  Layers,
  ClipboardCheck,
  Presentation,
  MessageSquareText,
  Upload,
  ArrowRight,
  Clock,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useAuth } from '@/components/providers';
import { formatRelativeTime, getGreeting, truncate } from '@/lib/utils';

interface DashboardData {
  stats: {
    totalDocuments: number;
    notesGenerated: number;
    flashcardsCreated: number;
    quizzesCompleted: number;
    presentationsCreated: number;
  };
  recentDocuments: Array<{
    id: string;
    title: string;
    page_count: number;
    subject_name?: string | null;
    subject_color?: string | null;
    status: string;
    created_at: string;
  }>;
  recentNotes: Array<{
    id: string;
    title: string;
    style: string;
    difficulty: string;
    document_title?: string;
    created_at: string;
  }>;
  recentChats: Array<{
    id: string;
    title: string;
    document_title?: string;
    last_message?: string;
    updated_at: string;
  }>;
  recentActivity: Array<{
    id: string;
    activity_type: string;
    title: string;
    created_at: string;
  }>;
  subjectBreakdown: Array<{ id: string; name: string; color: string; value: number }>;
  activityChart: Array<{ day: string; activities: number }>;
}

const NOTE_TINTS = [
  'bg-[var(--pastel-violet)]',
  'bg-[var(--pastel-amber)]',
  'bg-[var(--pastel-blue)]',
  'bg-[var(--pastel-emerald)]',
];

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/dashboard', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  const firstName = user?.name?.split(' ')[0] || 'Student';
  const todayStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-36 rounded-2xl bg-[var(--bg-subtle)]" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-[var(--bg-subtle)]" />
          ))}
        </div>
        <div className="grid lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 h-72 rounded-2xl bg-[var(--bg-subtle)]" />
          <div className="h-72 rounded-2xl bg-[var(--bg-subtle)]" />
        </div>
      </div>
    );
  }

  const stats = data?.stats ?? {
    totalDocuments: 0,
    notesGenerated: 0,
    flashcardsCreated: 0,
    quizzesCompleted: 0,
    presentationsCreated: 0,
  };

  return (
    <div className="space-y-6">
      {/* Greeting + Hero Banner (Reference 1 violet card adapted for NoteNest) */}
      <div className="grid lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8 min-w-0 rounded-2xl bg-[#6C47FF] text-white p-6 flex flex-col justify-between relative overflow-hidden">
          <div className="relative z-10 space-y-2 max-w-xl">
            <p className="text-xs font-medium text-violet-100">{todayStr}</p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {getGreeting()}, {firstName}
            </h1>
            <p className="text-sm text-violet-100 leading-relaxed">
              Upload a lecture PDF to generate structured study notes, PowerPoint decks, flashcards, quizzes, and grounded AI answers with page citations.
            </p>
          </div>
          <div className="relative z-10 flex flex-wrap items-center gap-2.5 mt-5">
            <Link
              href="/library?upload=1"
              className="h-9 px-4 rounded-xl bg-white text-[#6C47FF] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-violet-50 transition"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload PDF
            </Link>
            <Link
              href="/chat"
              className="h-9 px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition"
            >
              <MessageSquareText className="w-3.5 h-3.5" />
              Start AI Chat
            </Link>
          </div>
          <div
            className="absolute -right-12 -bottom-12 w-52 h-52 rounded-full bg-white/10 pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="absolute right-12 top-6 w-16 h-16 rounded-2xl bg-amber-300/20 rotate-12 pointer-events-none"
            aria-hidden="true"
          />
        </div>

        {/* Quick Actions Card */}
        <div className="lg:col-span-4 min-w-0 nn-card p-4 flex flex-col justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
            Quick Actions
          </p>
          <div className="grid grid-cols-2 gap-2">
            {[
              { href: '/notes', label: 'Generate Notes', icon: NotebookPen, bg: 'var(--pastel-violet)', color: '#6C47FF' },
              { href: '/presentations', label: 'Create Deck', icon: Presentation, bg: 'var(--pastel-rose)', color: '#E11D48' },
              { href: '/flashcards', label: 'Flashcards', icon: Layers, bg: 'var(--pastel-amber)', color: '#D97706' },
              { href: '/quizzes', label: 'Create Quiz', icon: ClipboardCheck, bg: 'var(--pastel-emerald)', color: '#059669' },
            ].map((act) => {
              const Icon = act.icon;
              return (
                <Link
                  key={act.href}
                  href={act.href}
                  className="p-2.5 rounded-xl border border-[var(--border)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] transition flex flex-col gap-1.5"
                >
                  <span
                    className="w-7 h-7 rounded-lg flex items-center justify-center"
                    style={{ background: act.bg, color: act.color }}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-xs font-semibold text-[var(--text-primary)]">{act.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4 Pastel-Accented KPI Tiles (Reference 1 stat tile inspiration) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Documents',
            value: stats.totalDocuments,
            icon: FileText,
            bg: 'var(--pastel-violet)',
            color: '#6C47FF',
            href: '/library',
          },
          {
            label: 'Notes Generated',
            value: stats.notesGenerated,
            icon: NotebookPen,
            bg: 'var(--pastel-amber)',
            color: '#D97706',
            href: '/notes',
          },
          {
            label: 'Flashcards Created',
            value: stats.flashcardsCreated,
            icon: Layers,
            bg: 'var(--pastel-rose)',
            color: '#E11D48',
            href: '/flashcards',
          },
          {
            label: 'Quizzes Completed',
            value: stats.quizzesCompleted,
            icon: ClipboardCheck,
            bg: 'var(--pastel-blue)',
            color: '#2563EB',
            href: '/quizzes',
          },
        ].map((tile) => {
          const Icon = tile.icon;
          return (
            <Link
              key={tile.label}
              href={tile.href}
              className="nn-card nn-card-hover p-4 flex items-center gap-3.5"
            >
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: tile.bg, color: tile.color }}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-2xl font-bold tracking-tight leading-none">{tile.value}</p>
                <p className="text-xs text-[var(--text-secondary)] mt-1 truncate">{tile.label}</p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 min-w-0 nn-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Study Activity (Last 7 Days)</h2>
              <p className="text-xs text-[var(--text-muted)]">Real uploads, notes, quizzes, and chat actions</p>
            </div>
            <Link href="/analytics" className="text-xs font-semibold text-[var(--accent)] inline-flex items-center gap-1 hover:underline">
              Full Analytics <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {data?.activityChart && data.activityChart.length > 0 ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.activityChart}>
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} width={28} />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border)',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="activities" fill="#6C47FF" radius={[6, 6, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-56 flex flex-col items-center justify-center text-center text-sm text-[var(--text-muted)]">
              <Sparkles className="w-6 h-6 mb-2 text-[var(--accent)]" />
              Start uploading PDFs or generating notes to see your study trend.
            </div>
          )}
        </div>

        <div className="lg:col-span-4 min-w-0 nn-card p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold">Subject Breakdown</h2>
            <p className="text-xs text-[var(--text-muted)]">Documents organized by subject</p>
          </div>
          {data?.subjectBreakdown && data.subjectBreakdown.some((s) => s.value > 0) ? (
            <div className="flex flex-col items-center">
              <div className="h-40 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.subjectBreakdown.filter((s) => s.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={66}
                      paddingAngle={3}
                    >
                      {data.subjectBreakdown
                        .filter((s) => s.value > 0)
                        .map((entry) => (
                          <Cell key={entry.id} fill={entry.color || '#6C47FF'} />
                        ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--border)',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full space-y-1.5 mt-2">
                {data.subjectBreakdown.slice(0, 4).map((s) => (
                  <div key={s.id} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 truncate">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: s.color }} />
                      <span className="truncate text-[var(--text-secondary)]">{s.name}</span>
                    </span>
                    <span className="font-semibold">{s.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-48 flex flex-col items-center justify-center text-center text-xs text-[var(--text-muted)]">
              <BookOpen className="w-6 h-6 mb-2 text-[var(--accent)]" />
              Add subjects in your Document Library to organize courses.
            </div>
          )}
        </div>
      </div>

      {/* Bottom Workspace Grid: Recent Docs, Recent Notes, Continue Chatting, Activity */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* Recent Documents */}
        <div className="lg:col-span-6 min-w-0 nn-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Recent Documents</h2>
            <Link href="/library" className="text-xs font-semibold text-[var(--accent)] hover:underline">
              See all
            </Link>
          </div>
          {data?.recentDocuments && data.recentDocuments.length > 0 ? (
            <div className="space-y-2">
              {data.recentDocuments.map((doc) => (
                <Link
                  key={doc.id}
                  href={`/library/${doc.id}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--border)] hover:bg-[var(--bg-subtle)] transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-[var(--pastel-violet)] text-[var(--accent)] flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{doc.title}</p>
                      <p className="text-xs text-[var(--text-muted)] truncate">
                        {doc.page_count} page{doc.page_count === 1 ? '' : 's'} · {formatRelativeTime(doc.created_at)}
                      </p>
                    </div>
                  </div>
                  {doc.subject_name && (
                    <span
                      className="text-[11px] font-medium px-2 py-0.5 rounded-full shrink-0 text-white"
                      style={{ backgroundColor: doc.subject_color || '#6C47FF' }}
                    >
                      {doc.subject_name}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-muted)] py-6 text-center">
              No documents uploaded yet. Upload your first lecture PDF to begin!
            </p>
          )}
        </div>

        {/* Recently Generated Notes (Reference 1 pastel tinted cards) */}
        <div className="lg:col-span-6 min-w-0 nn-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Recently Generated Notes</h2>
            <Link href="/notes" className="text-xs font-semibold text-[var(--accent)] hover:underline">
              Open Notes
            </Link>
          </div>
          {data?.recentNotes && data.recentNotes.length > 0 ? (
            <div className="space-y-2">
              {data.recentNotes.map((note, idx) => (
                <Link
                  key={note.id}
                  href={`/notes?noteId=${note.id}`}
                  className={`block p-3 rounded-xl border border-transparent hover:border-[var(--border-strong)] transition ${NOTE_TINTS[idx % NOTE_TINTS.length]}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-[var(--text-primary)] truncate">{note.title}</p>
                    <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-md bg-[var(--bg-surface)] text-[var(--text-secondary)] shrink-0">
                      {note.style.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 truncate">
                    {note.document_title || 'Linked Document'} · {formatRelativeTime(note.created_at)}
                  </p>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-muted)] py-6 text-center">
              No notes generated yet. Open Study Notes to summarize any uploaded PDF.
            </p>
          )}
        </div>

        {/* Continue Chatting */}
        <div className="lg:col-span-6 min-w-0 nn-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Continue Chatting</h2>
            <Link href="/chat" className="text-xs font-semibold text-[var(--accent)] hover:underline">
              New Chat
            </Link>
          </div>
          {data?.recentChats && data.recentChats.length > 0 ? (
            <div className="space-y-2">
              {data.recentChats.map((chat) => (
                <Link
                  key={chat.id}
                  href={`/chat?conversation=${chat.id}`}
                  className="block p-3 rounded-xl border border-[var(--border)] hover:bg-[var(--bg-subtle)] transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium truncate">{chat.title}</span>
                    <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                      {formatRelativeTime(chat.updated_at)}
                    </span>
                  </div>
                  {chat.last_message && (
                    <p className="text-xs text-[var(--text-secondary)] mt-1 truncate">
                      {truncate(chat.last_message.replace(/[*#`>]/g, ''), 90)}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-muted)] py-6 text-center">
              Ask questions about any uploaded PDF in AI Chat to start a conversation.
            </p>
          )}
        </div>

        {/* Recent Study Activity */}
        <div className="lg:col-span-6 min-w-0 nn-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Recent Study Activity</h2>
            <Clock className="w-4 h-4 text-[var(--text-muted)]" />
          </div>
          {data?.recentActivity && data.recentActivity.length > 0 ? (
            <div className="space-y-2.5">
              {data.recentActivity.slice(0, 5).map((act) => (
                <div key={act.id} className="flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-[var(--accent)] shrink-0" />
                    <span className="truncate text-[var(--text-primary)]">{act.title}</span>
                  </div>
                  <span className="text-[var(--text-muted)] shrink-0">
                    {formatRelativeTime(act.created_at)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-muted)] py-6 text-center">
              Your study timeline will populate as you interact with NoteNest.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
