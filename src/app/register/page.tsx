'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Loader2 } from 'lucide-react';
import { NoteNestLogo } from '@/components/Logo';
import { useAuth, useToast } from '@/components/providers';

export default function RegisterPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not create account.');
        return;
      }
      await refreshUser();
      toast('Account created! Welcome to NoteNest.', 'success');
      router.push('/dashboard');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-app)] p-4">
      <div className="nn-card w-full max-w-md p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex justify-center">
            <NoteNestLogo size={36} />
          </Link>
          <h1 className="text-xl font-bold tracking-tight pt-1">Create your study workspace</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Free account with isolated documents, notes, decks, and AI chat history.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-[var(--pastel-rose)] text-rose-700 dark:text-rose-300 text-xs font-medium">
              {error}
            </div>
          )}
          <div className="space-y-1.5">
            <label htmlFor="reg-name" className="text-xs font-semibold text-[var(--text-secondary)]">
              Full name
            </label>
            <input
              id="reg-name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Priya Sharma"
              className="nn-input w-full h-10 px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="reg-email" className="text-xs font-semibold text-[var(--text-secondary)]">
              Email address
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="priya@university.edu"
              className="nn-input w-full h-10 px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="reg-password" className="text-xs font-semibold text-[var(--text-secondary)]">
              Password (min 6 characters)
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
              className="nn-input w-full h-10 px-3 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="nn-btn-primary w-full h-10 text-sm inline-flex items-center justify-center gap-2"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Create Free Account
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <p className="text-center text-xs text-[var(--text-secondary)]">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-[var(--accent)] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
