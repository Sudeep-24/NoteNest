'use client';

import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { FileText, NotebookPen, Layers, Trophy, Clock } from 'lucide-react';
import { formatRelativeTime } from '@/lib/utils';

interface AnalyticsData {
  totals: {
    documentsStudied: number;
    notesGenerated: number;
    presentationsCreated: number;
    flashcardsReviewed: number;
    quizzesCompleted: number;
    avgQuizScore: number;
  };
  activityTrend: Array<{ day: string; actions: number }>;
  quizScores: Array<{ title: string; percentage: number; score: string; completedAt: string }>;
  flashcardMastery: Array<{ name: string; value: number; color: string }>;
  subjectStats: Array<{ name: string; color: string; documents: number; notes: number }>;
  recentSessions: Array<{ id: string; activity_type: string; title: string; created_at: string }>;
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/analytics', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="h-96 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />;
  }

  const t = data?.totals ?? {
    documentsStudied: 0,
    notesGenerated: 0,
    presentationsCreated: 0,
    flashcardsReviewed: 0,
    quizzesCompleted: 0,
    avgQuizScore: 0,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Study Analytics</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Live metrics computed strictly from your real NoteNest study sessions in Neon PostgreSQL.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Documents Studied', value: t.documentsStudied, icon: FileText, bg: 'var(--pastel-violet)', color: '#6C47FF' },
          { label: 'Notes Generated', value: t.notesGenerated, icon: NotebookPen, bg: 'var(--pastel-amber)', color: '#D97706' },
          { label: 'Flashcards Reviewed', value: t.flashcardsReviewed, icon: Layers, bg: 'var(--pastel-emerald)', color: '#059669' },
          { label: 'Avg. Quiz Score', value: `${t.avgQuizScore}%`, icon: Trophy, bg: 'var(--pastel-blue)', color: '#2563EB' },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="nn-card p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: k.bg, color: k.color }}>
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xl font-bold leading-none">{k.value}</p>
                <p className="text-xs text-[var(--text-muted)] mt-1">{k.label}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* 14-day Trend */}
      <div className="nn-card p-5 space-y-3">
        <div>
          <h2 className="text-sm font-semibold">14-Day Study Activity</h2>
          <p className="text-xs text-[var(--text-muted)]">Uploads, notes, flashcard reviews, quizzes, and AI questions</p>
        </div>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data?.activityTrend || []}>
              <defs>
                <linearGradient id="nnViolet" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6C47FF" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#6C47FF" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} width={28} />
              <Tooltip
                contentStyle={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border)',
                  borderRadius: '10px',
                  fontSize: '12px',
                }}
              />
              <Area type="monotone" dataKey="actions" stroke="#6C47FF" strokeWidth={2.5} fill="url(#nnViolet)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Quiz Scores & Flashcard Mastery */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 nn-card p-5 space-y-3">
          <h2 className="text-sm font-semibold">Recent Quiz Scores (%)</h2>
          {data?.quizScores && data.quizScores.length > 0 ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.quizScores}>
                  <XAxis dataKey="title" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} width={32} />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border)',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="percentage" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-[var(--text-muted)] py-16 text-center">
              Complete a quiz to track your score progression.
            </p>
          )}
        </div>

        <div className="lg:col-span-5 nn-card p-5 space-y-3">
          <h2 className="text-sm font-semibold">Flashcard Mastery</h2>
          {data?.flashcardMastery && data.flashcardMastery.some((m) => m.value > 0) ? (
            <>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.flashcardMastery.filter((m) => m.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={68}
                      paddingAngle={3}
                    >
                      {data.flashcardMastery
                        .filter((m) => m.value > 0)
                        .map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap justify-center gap-3 text-xs">
                {data.flashcardMastery.map((m) => (
                  <span key={m.name} className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: m.color }} />
                    {m.name}: <strong>{m.value}</strong>
                  </span>
                ))}
              </div>
            </>
          ) : (
            <p className="text-xs text-[var(--text-muted)] py-16 text-center">
              Review flashcards to populate mastery distribution.
            </p>
          )}
        </div>
      </div>

      {/* Recent Sessions */}
      <div className="nn-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Recent Study Sessions</h2>
          <Clock className="w-4 h-4 text-[var(--text-muted)]" />
        </div>
        {data?.recentSessions && data.recentSessions.length > 0 ? (
          <div className="divide-y divide-[var(--border)]">
            {data.recentSessions.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between text-xs gap-3">
                <span className="font-medium truncate">{s.title}</span>
                <span className="text-[var(--text-muted)] shrink-0">{formatRelativeTime(s.created_at)}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[var(--text-muted)] py-6 text-center">No recent study activity recorded.</p>
        )}
      </div>
    </div>
  );
}
