'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Sparkles, Loader2 } from 'lucide-react';
import { NoteNestLogo } from '@/components/Logo';
import { useAuth, useToast } from '@/components/providers';

export default function LoginPage() {
  const router = useRouter();
  const { refreshUser, enterDemoMode } = useAuth();
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Sign in failed.');
        return;
      }
      await refreshUser();
      toast('Signed in to NoteNest!', 'success');
      router.push('/dashboard');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async () => {
    setSubmitting(true);
    const ok = await enterDemoMode();
    if (ok) router.push('/dashboard');
    setSubmitting(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-app)] p-4">
      <div className="nn-card w-full max-w-md p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex justify-center">
            <NoteNestLogo size={36} />
          </Link>
          <h1 className="text-xl font-bold tracking-tight pt-1">Welcome back</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Sign in to access your documents, notes, and AI study sessions.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDemo}
          disabled={submitting}
          className="w-full h-10 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] font-semibold text-sm inline-flex items-center justify-center gap-2 hover:opacity-90 transition"
        >
          <Sparkles className="w-4 h-4" />
          Explore Public Demo (No Account Needed)
        </button>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-[var(--border)]" />
          <span className="px-3 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            or sign in with email
          </span>
          <div className="flex-grow border-t border-[var(--border)]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-[var(--pastel-rose)] text-rose-700 dark:text-rose-300 text-xs font-medium">
              {error}
            </div>
          )}
          <div className="space-y-1.5">
            <label htmlFor="login-email" className="text-xs font-semibold text-[var(--text-secondary)]">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@university.edu"
              className="nn-input w-full h-10 px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="login-password" className="text-xs font-semibold text-[var(--text-secondary)]">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="nn-input w-full h-10 px-3 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="nn-btn-primary w-full h-10 text-sm inline-flex items-center justify-center gap-2"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Sign In
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <p className="text-center text-xs text-[var(--text-secondary)]">
          New to NoteNest?{' '}
          <Link href="/register" className="font-semibold text-[var(--accent)] hover:underline">
            Create a free account
          </Link>
        </p>
      </div>
    </div>
  );
}
