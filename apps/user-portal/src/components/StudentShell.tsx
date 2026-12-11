'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Compass,
  Briefcase,
  MessageSquare,
  CalendarClock,
  User,
  LogOut,
  ExternalLink,
  Sprout,
  ShieldCheck,
  Trophy,
  Sparkles,
  BellRing,
  Video,
  Flame,
  Search,
  Command,
  ArrowRight,
  X,
  Menu,
} from 'lucide-react';
import { ADMIN_PORTAL_URL, apiFetch, formatIST } from '@/lib/api';
import { openInSystemBrowser } from '@/lib/native';
import { useAuth } from './AuthProvider';
import { ThemeToggle } from './ThemeToggle';
import { AnimatedAvatar3D } from './AnimatedAvatar3D';
import { SiteFooter } from './SiteFooter';
import { Portal3DAmbientStage } from './Portal3DAmbientStage';

const NAV = [
  { href: '/student/discover', label: 'Discover', icon: Compass },
  { href: '/student/posts', label: 'Posts', icon: Flame },
  { href: '/student/applications', label: 'Applications', icon: Briefcase },
  { href: '/student/inbox', label: 'Inbox', icon: MessageSquare },
  { href: '/student/office-hours', label: 'Office Hours', icon: CalendarClock },
  { href: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { href: '/about-founder', label: 'About Founder', icon: Sparkles },
  { href: '/student/profile', label: 'Profile', icon: User },
  { href: '/auth/two-factor', label: 'Security & 2FA', icon: ShieldCheck },
];

export function StudentShell({
  title,
  subtitle,
  rightHeader,
  children,
}: {
  title: string;
  subtitle?: string;
  rightHeader?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { actor, studentProfile, loading, openAuthModal, logout, realtimeConnected, lastEvent } = useAuth();
  const [reminders, setReminders] = React.useState<
    Array<{ id: string; kind: string; title: string; scheduledAt: string; meetingLink: string }>
  >([]);
  const [liveToast, setLiveToast] = React.useState<string | null>(null);
  const [cmdOpen, setCmdOpen] = React.useState(false);
  const [cmdQuery, setCmdQuery] = React.useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  React.useEffect(() => {
    if (!actor) return;
    const fetchReminders = () => {
      apiFetch<{ reminders: any[] }>('/v1/notifications/upcoming')
        .then((res) => setReminders(res.reminders || []))
        .catch(() => {});
    };
    fetchReminders();
    const timer = setInterval(fetchReminders, 45000);
    return () => clearInterval(timer);
  }, [actor, lastEvent?.id]);

  React.useEffect(() => {
    if (!lastEvent) return;
    if (lastEvent.eventType === 'application.auto_shortlisted') {
      setLiveToast(`⚡ Auto-Shortlisted for ${(lastEvent.payload?.title as string) || 'your application'}!`);
    } else if (lastEvent.eventType === 'office_hour.waitlist_promoted') {
      setLiveToast(`🎉 Waitlist Seat Confirmed for "${(lastEvent.payload?.title as string) || 'Office Hours'}" — meeting link unlocked!`);
    } else if (lastEvent.eventType === 'reminder.upcoming') {
      setLiveToast(`🔔 ${(lastEvent.payload?.title as string) || 'Upcoming session starting soon!'}`);
    } else {
      return;
    }
    const t = setTimeout(() => setLiveToast(null), 9000);
    return () => clearTimeout(t);
  }, [lastEvent]);

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-ivory)] text-[var(--text-ink)] flex flex-col md:flex-row pb-[84px] md:pb-0">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 md:left-0 z-30 overflow-y-auto bg-white border-r border-[#1C2720]/10 p-5 justify-between">
        <div>
          <Link href="/" className="group flex items-center gap-2.5 mb-8">
            <span className="ks-logo-3d w-9 h-9 rounded-xl bg-[#164C39] text-[#DDF792] flex items-center justify-center">
              <Sprout className="w-5 h-5" />
            </span>
            <div>
              <div className="font-display font-bold text-lg leading-none text-[#1C2720]">karyasprout</div>
              <div className="text-[11px] text-[#1C2720]/55 mt-0.5">Student Workspace</div>
            </div>
          </Link>

          <nav className="space-y-1.5" aria-label="Student navigation">
            {NAV.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`ks-nav-item flex items-center gap-3 px-3.5 min-h-[44px] rounded-2xl text-sm font-medium ${
                    active
                      ? 'bg-[#164C39] text-white shadow-sm font-semibold'
                      : 'text-[#1C2720]/80 hover:bg-[#F8F6EF] hover:text-[#1C2720]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Student-Friendly Builder Score Mini-Card */}
          {actor && (
            <Link
              href="/student/profile"
              className="mt-5 p-3 rounded-2xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] hover:border-[#164C39]/40 flex items-center gap-2.5 transition-all group"
            >
              <AnimatedAvatar3D
                name={actor.fullName}
                gender={actor.gender}
                avatarId={actor.avatarId || undefined}
                motion={actor.avatarMotion || 'wave'}
                size="xs"
                showBubble={false}
                interactive={false}
              />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold text-[#164C39] dark:text-[#DDF792] truncate">
                  {studentProfile?.resume_score > 0
                    ? `Builder Score · ${studentProfile.resume_score}/100`
                    : 'Boost Your Profile'}
                </div>
                <div className="text-[10px] text-[var(--text-muted)] truncate">
                  {studentProfile?.resume_score > 0 ? 'Edit resume & 3D avatar' : 'Scan resume in 10s →'}
                </div>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:translate-x-0.5 transition-transform shrink-0" />
            </Link>
          )}
        </div>

        <div className="space-y-3 pt-4 border-t border-[#1C2720]/10">
          <a
            href={ADMIN_PORTAL_URL}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => openInSystemBrowser(ADMIN_PORTAL_URL, e)}
            className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#F8F6EF] text-xs font-medium text-[#164C39] hover:bg-[#DDF792]/50 transition-colors"
          >
            <span>Founder / Admin Portal</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          {actor ? (
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2 min-w-0">
                <AnimatedAvatar3D
                  name={actor.fullName}
                  gender={actor.gender}
                  avatarId={actor.avatarId || undefined}
                  motion={actor.avatarMotion || 'wave'}
                  size="xs"
                  showBubble={false}
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#1C2720] truncate">{actor.fullName}</div>
                  <div className="text-[11px] text-[#1C2720]/60 flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${realtimeConnected ? 'bg-[#164C39]' : 'bg-amber-500'}`} />
                    {realtimeConnected ? 'Live sync on' : 'Connecting...'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="w-9 h-9 rounded-full hover:bg-[#F8F6EF] flex items-center justify-center text-[#1C2720]/70"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button type="button" onClick={openAuthModal} className="ks-btn-primary w-full">
              Sign in
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 md:ml-64 flex flex-col min-h-[100dvh] relative overflow-x-clip">
        <Portal3DAmbientStage />
        <header className="sticky top-0 z-20 ks-pill-nav border-x-0 border-t-0 px-3.5 sm:px-8 py-3 sm:py-4 pt-[max(0.75rem,env(safe-area-inset-top))] shadow-xs">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex items-center justify-between gap-2.5 min-w-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open navigation menu"
                  className="md:hidden w-9 h-9 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-ink)] shrink-0 active:scale-95 transition-transform"
                >
                  <Menu className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <h1 className="font-display text-lg sm:text-2xl font-bold text-[var(--text-ink)] truncate leading-tight">
                    {title}
                  </h1>
                  {subtitle && (
                    <p className="text-xs sm:text-sm text-[var(--text-muted)] line-clamp-1 mt-0.5">
                      {subtitle}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex sm:hidden items-center gap-1.5 shrink-0">
                <ThemeToggle />
              </div>
            </div>
            {(rightHeader || true) && (
              <div className={`flex items-center gap-2 flex-wrap ${rightHeader ? '' : 'hidden sm:flex'}`}>
                <button
                  type="button"
                  onClick={() => {
                    setCmdQuery('');
                    setCmdOpen(true);
                  }}
                  className="ks-pill-surface hidden sm:inline-flex items-center gap-2 px-3.5 min-h-[38px] rounded-full text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-ink)]"
                  title="Quick Jump (Ctrl+K)"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Quick jump...</span>
                  <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[var(--surface-muted)] text-[10px] font-bold">
                    <Command className="w-2.5 h-2.5" />K
                  </kbd>
                </button>
                {rightHeader}
                <div className="hidden sm:block">
                  <ThemeToggle />
                </div>
              </div>
            )}
          </div>
        </header>

        <div key={pathname} className="ks-page-enter relative z-10 flex-1 max-w-6xl w-full mx-auto px-3.5 sm:px-8 py-4 sm:py-6">
          {liveToast && (
            <div className="mb-4 px-4 py-3 rounded-xl ks-badge-lime flex items-center justify-between gap-3 text-xs font-bold shadow-sm">
              <span>{liveToast}</span>
              <button type="button" onClick={() => setLiveToast(null)} className="underline text-[11px]">
                Dismiss
              </button>
            </div>
          )}
          {reminders.length > 0 && (
            <div className="mb-5 space-y-2">
              {reminders.map((rem) => {
                const urlMatch = rem.meetingLink?.match(/https?:\/\/[^\s]+/i);
                return (
                  <div
                    key={rem.id}
                    className="px-4 py-3 rounded-xl ks-badge-lime flex flex-wrap items-center justify-between gap-3 text-xs font-bold"
                  >
                    <span className="inline-flex items-center gap-2">
                      <BellRing className="w-4 h-4 shrink-0" />
                      <span>
                        Starting soon: {rem.title} ({formatIST(rem.scheduledAt)})
                      </span>
                    </span>
                    {urlMatch && (
                      <a
                        href={urlMatch[0]}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#164C39] text-[#DDF792] text-xs font-bold"
                      >
                        <Video className="w-3.5 h-3.5" /> Join Session
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {!loading && !actor && pathname !== '/student/discover' && pathname !== '/student/office-hours' && pathname !== '/student/posts' ? (
            <div className="ks-card p-10 text-center space-y-4">
              <h2 className="font-display text-2xl font-bold">Sign in to access your student workspace</h2>
              <p className="text-sm text-[#1C2720]/70 max-w-md mx-auto">
                Sign in with Google or Email & Password to manage your proof portfolio, track live application timelines, and message founders.
              </p>
              <button type="button" onClick={openAuthModal} className="ks-btn-primary">
                Sign in / Google
              </button>
            </div>
          ) : (
            children
          )}
        </div>

        <SiteFooter />
      </main>

      {/* TryEngage-Style Quick Jump Command Palette (Ctrl+K / ⌘K) */}
      {cmdOpen && (
        <div
          onClick={() => setCmdOpen(false)}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-start justify-center pt-20 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="ks-card ks-modal-pop w-full max-w-md p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-center gap-2.5 px-2 pb-2 border-b border-[var(--border-subtle)]">
              <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Jump to Discover, Posts, Applications, Inbox, Profile..."
                className="flex-1 bg-transparent border-none text-sm focus:ring-0 !shadow-none"
              />
              <button type="button" onClick={() => setCmdOpen(false)} className="w-7 h-7 rounded-full hover:bg-[var(--surface-muted)] flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1 max-h-72 overflow-y-auto">
              {NAV.filter((item) =>
                !cmdQuery.trim() || item.label.toLowerCase().includes(cmdQuery.trim().toLowerCase())
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => {
                      setCmdOpen(false);
                      router.push(item.href);
                    }}
                    className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl hover:bg-[var(--surface-muted)] text-left transition-colors"
                  >
                    <span className="flex items-center gap-2.5 text-sm font-semibold">
                      <Icon className="w-4 h-4 text-[#164C39] dark:text-[#DDF792]" />
                      {item.label}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="md:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[280px] max-w-[84vw] h-[100dvh] bg-[var(--surface-card)] border-r border-[var(--border-subtle)] p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] flex flex-col justify-between overflow-y-auto shadow-2xl"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-5">
                <Link href="/" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-[#164C39] text-[#DDF792] flex items-center justify-center">
                    <Sprout className="w-4 h-4" />
                  </span>
                  <span className="font-display font-bold text-base lowercase text-[var(--text-ink)]">karyasprout</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="w-8 h-8 rounded-full bg-[var(--surface-muted)] flex items-center justify-center text-[var(--text-ink)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <nav className="space-y-1">
                {NAV.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-3.5 min-h-[44px] rounded-2xl text-sm font-medium ${
                        active
                          ? 'bg-[#164C39] text-white font-semibold'
                          : 'text-[var(--text-ink)]/85 hover:bg-[var(--surface-muted)]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 mt-4 border-t border-[var(--border-subtle)] space-y-2.5">
              <a
                href={ADMIN_PORTAL_URL}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => {
                  setMobileMenuOpen(false);
                  openInSystemBrowser(ADMIN_PORTAL_URL, e);
                }}
                className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[var(--surface-muted)] text-xs font-semibold text-[#164C39] dark:text-[#DDF792]"
              >
                <span>Founder / Admin Portal</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              {actor ? (
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <AnimatedAvatar3D
                      name={actor.fullName}
                      gender={actor.gender}
                      avatarId={actor.avatarId || undefined}
                      motion={actor.avatarMotion || 'wave'}
                      size="xs"
                      showBubble={false}
                      interactive={false}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--text-ink)] truncate">{actor.fullName}</div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {realtimeConnected ? 'Live sync on' : 'Connecting...'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      logout();
                    }}
                    className="w-9 h-9 rounded-full bg-[var(--surface-muted)] flex items-center justify-center text-[var(--text-ink)]"
                    aria-label="Sign out"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openAuthModal();
                  }}
                  className="ks-btn-primary w-full text-xs"
                >
                  Sign in
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation (Discover, Posts, Applications, Inbox, Profile) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--surface-card)]/95 backdrop-blur-xl border-t border-[var(--border-subtle)] grid grid-cols-5 px-1.5 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.08)]"
      >
        {NAV.filter((n) => !['/student/office-hours', '/auth/two-factor', '/leaderboard', '/about-founder'].includes(n.href)).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center min-h-[50px] rounded-xl text-[10px] font-bold gap-0.5 transition-colors ${
                active
                  ? 'text-[#164C39] dark:text-[#DDF792] bg-[#DDF792]/35 dark:bg-[#164C39]/55'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" />
              <span className="truncate max-w-full px-0.5">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

