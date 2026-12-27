'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import type { AiUsageSummary, UserProfile } from '@/lib/types';

/* ---------------- THEME ---------------- */
type Theme = 'light' | 'dark';
interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (t: Theme) => void;
}
const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  toggleTheme: () => {},
  setTheme: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

/* ---------------- TOAST ---------------- */
interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}
interface ToastContextValue {
  toast: (message: string, type?: ToastItem['type']) => void;
}
const ToastContext = createContext<ToastContextValue>({ toast: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

/* ---------------- AUTH ---------------- */
interface AuthContextValue {
  user: UserProfile | null;
  usage: AiUsageSummary | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  enterDemoMode: () => Promise<boolean>;
  logout: () => Promise<void>;
}
const AuthContext = createContext<AuthContextValue>({
  user: null,
  usage: null,
  loading: true,
  refreshUser: async () => {},
  enterDemoMode: async () => false,
  logout: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('light');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [usage, setUsage] = useState<AiUsageSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const saved = typeof window !== 'undefined' ? (localStorage.getItem('notenest-theme') as Theme | null) : null;
    const preferred: Theme =
      saved === 'dark' || saved === 'light'
        ? saved
        : window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light';
    setThemeState(preferred);
    document.documentElement.classList.toggle('dark', preferred === 'dark');
  }, []);

  const setTheme = useCallback((t: Theme) => {
    setThemeState(t);
    document.documentElement.classList.toggle('dark', t === 'dark');
    try {
      localStorage.setItem('notenest-theme', t);
    } catch {
      // ignore
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  const toast = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      const data = await res.json();
      setUser(data.user ?? null);
      setUsage(data.usage ?? null);
    } catch {
      setUser(null);
      setUsage(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const enterDemoMode = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/demo', { method: 'POST' });
      if (!res.ok) return false;
      await refreshUser();
      toast('Welcome to NoteNest Demo Mode! All sample study materials are ready.', 'success');
      return true;
    } catch {
      toast('Failed to start demo mode.', 'error');
      return false;
    }
  }, [refreshUser, toast]);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setUsage(null);
    toast('Signed out successfully.', 'info');
  }, [toast]);

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      <ToastContext.Provider value={{ toast }}>
        <AuthContext.Provider value={{ user, usage, loading, refreshUser, enterDemoMode, logout }}>
          {children}
          {/* Toast Container */}
          <div
            className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
            role="status"
            aria-live="polite"
          >
            {toasts.map((t) => (
              <div
                key={t.id}
                className="pointer-events-auto nn-card flex items-start gap-2.5 px-3.5 py-3 shadow-lg border border-[var(--border-strong)]"
              >
                {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />}
                {t.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />}
                {t.type === 'info' && <Info className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />}
                <p className="text-sm text-[var(--text-primary)] flex-1 leading-snug">{t.message}</p>
                <button
                  type="button"
                  onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </AuthContext.Provider>
      </ToastContext.Provider>
    </ThemeContext.Provider>
  );
}
