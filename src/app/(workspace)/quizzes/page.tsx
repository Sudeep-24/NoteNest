'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  ClipboardCheck,
  Sparkles,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Trash2,
  Loader2,
  Trophy,
} from 'lucide-react';
import { useToast } from '@/components/providers';
import { formatDate } from '@/lib/utils';
import type { DocumentItem, QuizAttempt, QuizItem } from '@/lib/types';

export default function QuizzesPage() {
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [quizzes, setQuizzes] = useState<QuizItem[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<QuizItem | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<number[]>([]);
  const [submittedResult, setSubmittedResult] = useState<{
    score: number;
    total_questions: number;
    percentage: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  const [docId, setDocId] = useState(searchParams.get('document') || '');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [questionCount, setQuestionCount] = useState(5);
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [docsRes, qRes] = await Promise.all([
        fetch('/api/documents', { cache: 'no-store' }),
        fetch('/api/quizzes', { cache: 'no-store' }),
      ]);
      const docsData = await docsRes.json();
      const qData = await qRes.json();
      const ready = (docsData.documents || []).filter((d: DocumentItem) => d.status === 'ready');
      setDocuments(ready);
      const list = qData.quizzes || [];
      setQuizzes(list);
      setAttempts(qData.attempts || []);
      if (!docId && ready.length > 0) setDocId(ready[0].id);
      if (list.length > 0 && !activeQuiz) {
        setActiveQuiz(list[0]);
        setSelectedAnswers(new Array(list[0].questions.length).fill(-1));
      }
    } finally {
      setLoading(false);
    }
  }, [activeQuiz, docId]);

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docId) return toast('Select a document first.', 'error');
    setGenerating(true);
    try {
      const res = await fetch('/api/quizzes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentId: docId, difficulty, questionCount }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || 'Could not generate quiz.', 'error');
        return;
      }
      setQuizzes((prev) => [data.quiz, ...prev]);
      setActiveQuiz(data.quiz);
      setSelectedAnswers(new Array(data.quiz.questions.length).fill(-1));
      setSubmittedResult(null);
      toast('Practice quiz ready!', 'success');
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmit = async () => {
    if (!activeQuiz) return;
    if (selectedAnswers.some((a) => a === -1)) {
      return toast('Please answer all questions before submitting.', 'info');
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/quizzes/${activeQuiz.id}/attempt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ selectedAnswers }),
      });
      const data = await res.json();
      if (!res.ok) return toast(data.error || 'Failed to score quiz.', 'error');
      setSubmittedResult(data.attempt);
      setAttempts((prev) => [data.attempt, ...prev]);
      toast(`Quiz scored: ${data.attempt.score}/${data.attempt.total_questions} (${data.attempt.percentage}%)`, 'success');
    } finally {
      setSubmitting(false);
    }
  };

  const deleteQuiz = async (id: string) => {
    await fetch(`/api/quizzes/${id}`, { method: 'DELETE' });
    const next = quizzes.filter((q) => q.id !== id);
    setQuizzes(next);
    if (activeQuiz?.id === id) {
      setActiveQuiz(next[0] || null);
      setSelectedAnswers(next[0] ? new Array(next[0].questions.length).fill(-1) : []);
      setSubmittedResult(null);
    }
    toast('Quiz deleted.', 'info');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Quiz Generator</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Test your understanding with multiple-choice questions, explanations, and saved score history.
        </p>
      </div>

      {/* Create Form */}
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
        <div className="space-y-1 w-32">
          <label className="text-xs font-semibold text-[var(--text-secondary)]">Difficulty</label>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')}
            className="nn-input w-full h-9 px-2.5 text-xs"
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>
        <div className="space-y-1 w-28">
          <label className="text-xs font-semibold text-[var(--text-secondary)]">Questions</label>
          <input
            type="number"
            min={3}
            max={15}
            value={questionCount}
            onChange={(e) => setQuestionCount(Number(e.target.value))}
            className="nn-input w-full h-9 px-2.5 text-xs"
          />
        </div>
        <button
          type="submit"
          disabled={generating || !docId}
          className="nn-btn-primary h-9 px-5 text-xs inline-flex items-center gap-2"
        >
          {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          {generating ? 'Generating Quiz…' : 'Create Quiz'}
        </button>
      </form>

      {loading ? (
        <div className="h-72 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />
      ) : quizzes.length === 0 ? (
        <div className="nn-card p-12 text-center space-y-2">
          <ClipboardCheck className="w-10 h-10 mx-auto text-[var(--text-muted)]" />
          <p className="text-sm font-semibold">No quizzes created yet</p>
          <p className="text-xs text-[var(--text-muted)]">Generate a quiz from any uploaded lecture document.</p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* Quiz List + Recent Attempts */}
          <div className="lg:col-span-4 space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] px-1">
                Saved Quizzes ({quizzes.length})
              </p>
              {quizzes.map((q) => (
                <div
                  key={q.id}
                  onClick={() => {
                    setActiveQuiz(q);
                    setSelectedAnswers(new Array(q.questions.length).fill(-1));
                    setSubmittedResult(null);
                  }}
                  className={`nn-card p-4 cursor-pointer flex items-center justify-between gap-2 ${
                    activeQuiz?.id === q.id ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{q.title}</p>
                    <p className="text-xs text-[var(--text-muted)] capitalize">
                      {q.difficulty} · {q.questions.length} Qs
                      {q.best_score !== null && q.best_score !== undefined ? ` · Best: ${q.best_score}%` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteQuiz(q.id);
                    }}
                    className="p-1.5 text-[var(--text-muted)] hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {attempts.length > 0 && (
              <div className="nn-card p-4 space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Recent Attempts
                </p>
                {attempts.slice(0, 5).map((a) => {
                  const pct = Math.round((a.score / Math.max(1, a.total_questions)) * 100);
                  return (
                    <div key={a.id} className="flex items-center justify-between text-xs gap-2">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{a.quiz_title || 'Quiz'}</p>
                        <p className="text-[10px] text-[var(--text-muted)]">{formatDate(a.completed_at)}</p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full font-semibold text-[11px] shrink-0 ${
                          pct >= 75
                            ? 'bg-[var(--pastel-emerald)] text-emerald-700 dark:text-emerald-300'
                            : 'bg-[var(--pastel-amber)] text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        {a.score}/{a.total_questions} ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Active Quiz Runner */}
          {activeQuiz && (
            <div className="lg:col-span-8 nn-card p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
                <div>
                  <h2 className="text-lg font-bold">{activeQuiz.title}</h2>
                  <p className="text-xs text-[var(--text-muted)] capitalize">
                    {activeQuiz.difficulty} difficulty · {activeQuiz.questions.length} questions
                  </p>
                </div>
                {submittedResult && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAnswers(new Array(activeQuiz.questions.length).fill(-1));
                      setSubmittedResult(null);
                    }}
                    className="h-8 px-3 rounded-lg border border-[var(--border)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--bg-subtle)]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Retry Quiz
                  </button>
                )}
              </div>

              {submittedResult && (
                <div className="p-4 rounded-2xl bg-[var(--accent-soft)] flex items-center gap-3">
                  <Trophy className="w-8 h-8 text-[var(--accent)] shrink-0" />
                  <div>
                    <p className="font-bold text-base">
                      Score: {submittedResult.score} / {submittedResult.total_questions} ({submittedResult.percentage}%)
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Review the explanations below to lock in every concept.
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-5">
                {activeQuiz.questions.map((q, qIdx) => {
                  const chosen = selectedAnswers[qIdx];
                  const isCorrect = submittedResult && chosen === q.correctIndex;
                  return (
                    <div key={q.id} className="space-y-2.5 p-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)]/50">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold">
                          {qIdx + 1}. {q.question}
                        </p>
                        {q.sourcePage && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--pastel-blue)] text-blue-700 dark:text-blue-300 shrink-0">
                            p. {q.sourcePage}
                          </span>
                        )}
                      </div>
                      <div className="grid sm:grid-cols-2 gap-2">
                        {q.options.map((opt, optIdx) => {
                          let cls =
                            'bg-[var(--bg-surface)] border-[var(--border)] hover:border-[var(--accent)]';
                          if (submittedResult) {
                            if (optIdx === q.correctIndex) {
                              cls =
                                'bg-[var(--pastel-emerald)] border-emerald-500 text-emerald-800 dark:text-emerald-200 font-semibold';
                            } else if (optIdx === chosen && optIdx !== q.correctIndex) {
                              cls =
                                'bg-[var(--pastel-rose)] border-rose-500 text-rose-800 dark:text-rose-200';
                            }
                          } else if (chosen === optIdx) {
                            cls = 'bg-[var(--accent-soft)] border-[var(--accent)] font-semibold text-[var(--accent)]';
                          }
                          return (
                            <button
                              key={optIdx}
                              type="button"
                              disabled={Boolean(submittedResult)}
                              onClick={() => {
                                const next = [...selectedAnswers];
                                next[qIdx] = optIdx;
                                setSelectedAnswers(next);
                              }}
                              className={`text-left p-3 rounded-xl border text-xs transition ${cls}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {submittedResult && (
                        <div className="flex items-start gap-2 pt-2 text-xs text-[var(--text-secondary)]">
                          {isCorrect ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                          )}
                          <span>{q.explanation}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {!submittedResult && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={submitting}
                    className="nn-btn-primary h-10 px-6 text-sm inline-flex items-center gap-2"
                  >
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                    Submit Answers
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
