'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Save, Moon, Sun, ShieldCheck, LogOut, Sparkles, Database } from 'lucide-react';
import { useAuth, useTheme, useToast } from '@/components/providers';

export default function SettingsPage() {
  const router = useRouter();
  const { user, usage, refreshUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await fetch('/api/auth/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      toast(data.error || 'Could not update profile.', 'error');
      return;
    }
    await refreshUser();
    toast('Display name updated!', 'success');
  };

  const gemPct = usage ? Math.min(100, Math.round((usage.gemini_requests / Math.max(1, usage.gemini_limit)) * 100)) : 0;
  const nvPct = usage ? Math.min(100, Math.round((usage.nvidia_requests / Math.max(1, usage.nvidia_limit)) * 100)) : 0;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Manage your profile, appearance, daily AI allowances, and workspace preferences.
        </p>
      </div>

      {/* Profile */}
      <form onSubmit={handleSaveProfile} className="nn-card p-5 space-y-4">
        <h2 className="text-sm font-semibold">Profile Information</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Display Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={user?.is_demo}
              className="nn-input w-full h-10 px-3 text-sm disabled:opacity-60"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">Email Address</label>
            <input
              type="email"
              value={user?.email || ''}
              disabled
              className="nn-input w-full h-10 px-3 text-sm opacity-60"
            />
          </div>
        </div>
        {!user?.is_demo && (
          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="nn-btn-primary h-9 px-4 text-xs inline-flex items-center gap-1.5">
              <Save className="w-3.5 h-3.5" /> Save Profile
            </button>
          </div>
        )}
      </form>

      {/* Theme */}
      <div className="nn-card p-5 space-y-3">
        <h2 className="text-sm font-semibold">Appearance</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`p-4 rounded-xl border text-left flex items-center gap-3 transition ${
              theme === 'light'
                ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                : 'border-[var(--border)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            <Sun className="w-5 h-5 text-amber-500" />
            <div>
              <p className="text-sm font-semibold">Clean Light Mode</p>
              <p className="text-xs text-[var(--text-muted)]">Warm cream canvas with crisp cards</p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`p-4 rounded-xl border text-left flex items-center gap-3 transition ${
              theme === 'dark'
                ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                : 'border-[var(--border)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            <Moon className="w-5 h-5 text-[var(--accent)]" />
            <div>
              <p className="text-sm font-semibold">Deep Navy Dark Mode</p>
              <p className="text-xs text-[var(--text-muted)]">Low-glare charcoal workspace</p>
            </div>
          </button>
        </div>
      </div>

      {/* Daily AI Quota Usage */}
      <div className="nn-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[var(--accent)]" />
          <h2 className="text-sm font-semibold">Daily AI Usage Allowance ({usage?.date || 'Today'})</h2>
        </div>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium">Gemini API ({usage?.gemini_model || 'gemini-2.5-flash-lite'})</span>
              <span className="text-[var(--text-muted)]">
                {usage?.gemini_requests ?? 0} / {usage?.gemini_limit ?? 40} requests
              </span>
            </div>
            <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
              <div className="h-full bg-[#6C47FF] transition-all" style={{ width: `${gemPct}%` }} />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium">NVIDIA NIM ({usage?.nvidia_model || 'nemotron-3.5-lightning'})</span>
              <span className="text-[var(--text-muted)]">
                {usage?.nvidia_requests ?? 0} / {usage?.nvidia_limit ?? 60} requests
              </span>
            </div>
            <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
              <div className="h-full bg-emerald-500 transition-all" style={{ width: `${nvPct}%` }} />
            </div>
          </div>
        </div>
        <p className="text-[11px] text-[var(--text-muted)]">
          Counters reset daily per user to keep usage safely inside free-tier quotas. Saved notes, decks, flashcards, and quizzes never consume extra API calls when reopened.
        </p>
      </div>

      {/* Auth & Storage Info */}
      <div className="nn-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-[var(--accent)]" />
          <h2 className="text-sm font-semibold">Storage & Authentication Architecture</h2>
        </div>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          Documents are stored as extracted page text and indexed passages in Neon PostgreSQL (pgvector extension enabled). Sessions are secured with HTTP-only cookies and bcrypt password hashing. Optional managed Neon Auth / Better Auth setup instructions are included in the repository README.
        </p>
        <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
          <ShieldCheck className="w-4 h-4" />
          Each user’s documents, notes, chats, and quizzes are strictly isolated by user ID.
        </div>
      </div>

      {/* Sign out */}
      <div className="nn-card p-5 flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold">Session</p>
          <p className="text-xs text-[var(--text-muted)]">Sign out of this browser session</p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await logout();
            router.push('/login');
          }}
          className="h-9 px-4 rounded-xl bg-[var(--pastel-rose)] text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>
    </div>
  );
}
