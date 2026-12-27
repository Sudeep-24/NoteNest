'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  FileText,
  MessageSquareText,
  NotebookPen,
  Presentation,
  Layers,
  ClipboardCheck,
  BarChart3,
  Settings,
  ChevronsLeft,
  ChevronsRight,
  Search,
  Upload,
  Moon,
  Sun,
  Menu,
  X,
  LogOut,
  Sparkles,
  Plus,
  BookOpen,
  Folder,
} from 'lucide-react';
import { NoteNestLogo } from './Logo';
import { useAuth, useTheme } from './providers';
import { cn } from '@/lib/utils';
import type { Subject } from '@/lib/types';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/library', label: 'Document Library', icon: FileText },
  { href: '/chat', label: 'AI Chat', icon: MessageSquareText },
  { href: '/notes', label: 'Study Notes', icon: NotebookPen },
  { href: '/presentations', label: 'Presentations', icon: Presentation },
  { href: '/flashcards', label: 'Flashcards', icon: Layers },
  { href: '/quizzes', label: 'Quizzes', icon: ClipboardCheck },
  { href: '/analytics', label: 'Study Analytics', icon: BarChart3 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [subjects, setSubjects] = useState<Subject[]>([]);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    fetch('/api/subjects')
      .then((r) => (r.ok ? r.json() : { subjects: [] }))
      .then((d) => setSubjects(d.subjects || []))
      .catch(() => {});
  }, [user, pathname]);

  // Global keyboard shortcut Cmd/Ctrl+F -> focus header search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const el = document.getElementById('nn-global-search');
        el?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-app)]">
        <div className="flex flex-col items-center gap-3">
          <NoteNestLogo size={42} showText={false} />
          <p className="text-sm text-[var(--text-secondary)]">Loading your NoteNest workspace…</p>
        </div>
      </div>
    );
  }

  const initials = (user.name || 'S')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const activeLabel =
    NAV_ITEMS.find((i) => pathname.startsWith(i.href))?.label ||
    (pathname.startsWith('/settings') ? 'Settings' : 'Workspace');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    router.push(q ? `/library?q=${encodeURIComponent(q)}` : '/library');
  };

  return (
    <div className="min-h-screen flex bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Far-left Quick Subject Rail (Desktop only, inspired by Relatio reference) */}
      <aside className="hidden lg:flex flex-col items-center w-14 shrink-0 bg-[var(--bg-rail)] border-r border-[var(--border)] py-3 gap-2.5 sticky top-0 h-screen">
        <Link
          href="/library?upload=1"
          title="Quick Upload Document"
          className="w-9 h-9 rounded-xl bg-[var(--text-primary)] text-[var(--bg-surface)] flex items-center justify-center hover:opacity-90 transition shadow-sm"
        >
          <Plus className="w-4 h-4" />
        </Link>

        <div className="w-7 h-px bg-[var(--border)] my-1" />

        {subjects.slice(0, 6).map((s) => (
          <Link
            key={s.id}
            href={`/library?subject=${encodeURIComponent(s.id)}`}
            title={s.name}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-semibold text-xs shadow-sm hover:scale-105 transition"
            style={{ backgroundColor: s.color || '#6C47FF' }}
          >
            {s.name.slice(0, 1).toUpperCase()}
          </Link>
        ))}

        {subjects.length === 0 && (
          <div
            title="Subjects"
            className="w-9 h-9 rounded-xl flex items-center justify-center bg-[var(--pastel-violet)] text-[var(--accent)]"
          >
            <BookOpen className="w-4 h-4" />
          </div>
        )}
      </aside>

      {/* Main Collapsible Sidebar (Desktop) */}
      <aside
        className={cn(
          'hidden md:flex flex-col shrink-0 bg-[var(--bg-surface)] border-r border-[var(--border)] sticky top-0 h-screen transition-all duration-200',
          collapsed ? 'w-[72px]' : 'w-[244px]'
        )}
      >
        {/* Brand Row */}
        <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--border)] shrink-0">
          <Link href="/dashboard" className="overflow-hidden">
            <NoteNestLogo showText={!collapsed} size={30} />
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronsRight className="w-4 h-4" /> : <ChevronsLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation Links */}
        <div className="flex-1 min-h-0 overflow-y-auto px-2.5 py-2.5 space-y-3">
          <div>
            {!collapsed && (
              <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Main Menu
              </p>
            )}
            <nav className="space-y-0.5" aria-label="Primary Navigation">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  (item.href !== '/dashboard' && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      'relative flex items-center gap-3 px-2.5 py-1.5 rounded-xl text-[13px] font-medium transition-colors',
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                    )}
                  >
                    {active && (
                      <span
                        className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-[var(--accent)]"
                        aria-hidden="true"
                      />
                    )}
                    <Icon className={cn('w-4 h-4 shrink-0', collapsed && 'mx-auto')} />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </nav>
          </div>

          {!collapsed && subjects.length > 0 && (
            <div>
              <div className="px-2.5 mb-2 flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Subjects
                </p>
                <Link
                  href="/library"
                  className="text-[var(--text-muted)] hover:text-[var(--accent)]"
                  title="Manage subjects"
                >
                  <Plus className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="space-y-0.5">
                {subjects.slice(0, 4).map((sub) => (
                  <Link
                    key={sub.id}
                    href={`/library?subject=${encodeURIComponent(sub.id)}`}
                    className="flex items-center justify-between px-2.5 py-1 rounded-lg text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Folder className="w-3.5 h-3.5 shrink-0" style={{ color: sub.color }} />
                      <span className="truncate">{sub.name}</span>
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">{sub.document_count ?? 0}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* System Section */}
          <div>
            {!collapsed && (
              <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                System
              </p>
            )}
            <div className="space-y-0.5">
              <button
                type="button"
                onClick={toggleTheme}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition"
              >
                <span className="flex items-center gap-3">
                  {theme === 'dark' ? (
                    <Sun className={cn('w-4 h-4 shrink-0', collapsed && 'mx-auto')} />
                  ) : (
                    <Moon className={cn('w-4 h-4 shrink-0', collapsed && 'mx-auto')} />
                  )}
                  {!collapsed && <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>}
                </span>
                {!collapsed && (
                  <span
                    className={cn(
                      'w-8 h-4 rounded-full p-0.5 transition-colors inline-flex items-center',
                      theme === 'dark' ? 'bg-[var(--accent)] justify-end' : 'bg-[var(--border-strong)] justify-start'
                    )}
                  >
                    <span className="w-3 h-3 rounded-full bg-white shadow-sm" />
                  </span>
                )}
              </button>
              <Link
                href="/settings"
                title={collapsed ? 'Settings' : undefined}
                className={cn(
                  'flex items-center gap-3 px-2.5 py-1.5 rounded-xl text-[13px] font-medium transition-colors',
                  pathname.startsWith('/settings')
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                )}
              >
                <Settings className={cn('w-4 h-4 shrink-0', collapsed && 'mx-auto')} />
                {!collapsed && <span>Settings</span>}
              </Link>
            </div>
          </div>
        </div>

        {/* User Profile Footer */}
        <div className="p-2 border-t border-[var(--border)] shrink-0">
          <div
            className={cn(
              'flex items-center gap-2.5 p-2 rounded-xl bg-[var(--bg-subtle)]',
              collapsed && 'justify-center'
            )}
          >
            <div className="w-8 h-8 rounded-lg bg-[var(--accent)] text-white flex items-center justify-center text-xs font-bold shrink-0">
              {initials}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold truncate text-[var(--text-primary)]">
                  {user.name}
                </p>
                <p className="text-[11px] truncate text-[var(--text-muted)]">{user.email}</p>
              </div>
            )}
            {!collapsed && (
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  router.push('/login');
                }}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-500 hover:bg-[var(--bg-surface)] transition"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[var(--bg-surface)] h-full flex flex-col shadow-xl">
            <div className="h-16 px-4 flex items-center justify-between border-b border-[var(--border)]">
              <NoteNestLogo size={28} />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-[var(--text-secondary)]"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {[...NAV_ITEMS, { href: '/settings', label: 'Settings', icon: Settings }].map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium',
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                    )}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="p-3 border-t border-[var(--border)] flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">{user.name}</p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  router.push('/login');
                }}
                className="p-2 rounded-lg text-rose-500 hover:bg-[var(--pastel-rose)]"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Area */}
      <div className="flex-1 min-w-0 flex flex-col overflow-x-hidden">
        {/* Demo Banner */}
        {user.is_demo && (
          <div className="bg-[var(--accent)] text-white text-xs sm:text-sm px-4 py-2 flex flex-wrap items-center justify-between gap-2 no-print">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Sparkles className="w-3.5 h-3.5" />
              Public Demo Mode — Explore pre-generated study materials freely. Responses in demo mode are clearly labeled samples.
            </span>
            <Link
              href="/register"
              className="px-2.5 py-1 rounded-lg bg-white text-[#6C47FF] font-semibold text-xs hover:bg-violet-50 transition"
            >
              Create Free Account
            </Link>
          </div>
        )}

        {/* Top Header */}
        <header className="h-16 px-4 sm:px-6 bg-[var(--bg-surface)] border-b border-[var(--border)] flex items-center justify-between gap-3 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-2 -ml-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-sm text-[var(--text-muted)]">
              <span>NoteNest</span>
              <span>/</span>
              <span className="font-semibold text-[var(--text-primary)]">{activeLabel}</span>
            </div>
            <span className="sm:hidden font-semibold text-sm truncate">{activeLabel}</span>
          </div>

          <form onSubmit={handleSearchSubmit} className="hidden md:flex items-center flex-1 min-w-0 max-w-md relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 pointer-events-none" />
            <input
              id="nn-global-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes…"
              className="w-full min-w-0 h-9 pl-9 pr-12 rounded-xl bg-[var(--bg-subtle)] border border-transparent focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] text-sm outline-none transition"
            />
            <kbd className="absolute right-2.5 text-[10px] font-semibold text-[var(--text-muted)] bg-[var(--bg-surface)] border border-[var(--border)] px-1.5 py-0.5 rounded-md">
              ⌘K
            </kbd>
          </form>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] transition"
              aria-label="Toggle theme"
              title="Toggle light/dark theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              href="/library?upload=1"
              className="nn-btn-primary h-9 px-3.5 text-xs sm:text-sm inline-flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Upload Document</span>
              <span className="sm:hidden">Upload</span>
            </Link>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
