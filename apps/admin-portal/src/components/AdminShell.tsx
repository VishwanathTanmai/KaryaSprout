'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ShieldCheck,
  Building2,
  Briefcase,
  Users,
  CreditCard,
  GraduationCap,
  LogOut,
  ExternalLink,
  Sprout,
  RefreshCw,
  Trophy,
  User as UserIcon,
  CalendarClock,
  Sparkles,
  Zap,
  BellRing,
  Video,
  BarChart3,
  Flame,
  Search,
  Command,
  ArrowRight,
  X,
} from 'lucide-react';
import { USER_PORTAL_URL, adminFetch, formatIST } from '@/lib/api';
import { useAdminAuth } from './AdminAuthProvider';
import { ThemeToggle } from './ThemeToggle';
import { AnimatedAvatar3D } from './AnimatedAvatar3D';
import { SiteFooter } from './SiteFooter';
import { Portal3DAmbientStage } from './Portal3DAmbientStage';

const STATUS_BADGE: Record<string, string> = {
  applied: 'bg-[#F8F6EF] text-[#1C2720] border-[#1C2720]/20',
  shortlisted: 'bg-[#DDF792] text-[#1C2720] border-[#164C39]/30',
  interview: 'bg-[#164C39]/10 text-[#164C39] border-[#164C39]/30',
  offer: 'bg-[#164C39] text-white border-[#164C39]',
  accepted: 'bg-[#164C39] text-[#DDF792] border-[#164C39]',
  declined: 'bg-[#A6412C]/10 text-[#A6412C] border-[#A6412C]/30',
  withdrawn: 'bg-neutral-100 text-neutral-600 border-neutral-300',
  closed: 'bg-neutral-100 text-neutral-600 border-neutral-300',
  published: 'bg-[#DDF792]/80 text-[#164C39] border-[#164C39]/25',
  verified: 'bg-[#DDF792]/80 text-[#164C39] border-[#164C39]/25',
  pending: 'bg-amber-100 text-amber-900 border-amber-300',
  pending_review: 'bg-amber-100 text-amber-900 border-amber-300',
  open: 'bg-[#A6412C]/10 text-[#A6412C] border-[#A6412C]/30',
  suspended: 'bg-[#A6412C] text-white border-[#A6412C]',
  changes_requested: 'bg-amber-100 text-amber-900 border-amber-300',
  approved: 'bg-[#DDF792]/80 text-[#164C39] border-[#164C39]/25',
  resolved: 'bg-[#164C39]/10 text-[#164C39] border-[#164C39]/25',
};

export function Badge({ status }: { status: string }) {
  const cls = STATUS_BADGE[status] || 'bg-neutral-100 text-[#1C2720] border-neutral-200';
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${cls}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export function AdminShell({
  title,
  subtitle,
  onRefresh,
  syncedAt,
  children,
}: {
  title: string;
  subtitle?: string;
  onRefresh?: () => void;
  syncedAt?: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { actor, loading, realtimeConnected, lastEvent, logout } = useAdminAuth();
  const [reminders, setReminders] = React.useState<
    Array<{ id: string; kind: string; title: string; scheduledAt: string; meetingLink: string }>
  >([]);
  const [cmdOpen, setCmdOpen] = React.useState(false);
  const [cmdQuery, setCmdQuery] = React.useState('');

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
      adminFetch<{ reminders: any[] }>('/v1/notifications/upcoming')
        .then((res) => setReminders(res.reminders || []))
        .catch(() => {});
    };
    fetchReminders();
    const timer = setInterval(fetchReminders, 45000);
    return () => clearInterval(timer);
  }, [actor, lastEvent?.id]);

  const hasFounderOrg = Boolean(actor?.memberships.some((m) => m.orgType === 'startup'));
  const hasCampusOrg = Boolean(actor?.memberships.some((m) => m.orgType === 'college'));

  const navGroups: Array<{ label: string; items: Array<{ href: string; label: string; icon: any }> }> = [];

  if (hasFounderOrg || !hasCampusOrg) {
    navGroups.push({
      label: 'Founder & Recruiter',
      items: [
        { href: '/founder/pipeline', label: 'Applicant Pipeline', icon: Users },
        { href: '/posts', label: 'Posts & Talent Feed', icon: Flame },
        { href: '/founder/roles', label: 'Internship Roles', icon: Briefcase },
        { href: '/founder/slots', label: 'Slots & Funnel', icon: BarChart3 },
        { href: '/founder/office-hours', label: 'Office Hours', icon: CalendarClock },
        { href: '/founder/automations', label: 'Automations', icon: Zap },
        { href: '/founder/company', label: 'Company & Team', icon: Building2 },
      ],
    });
  }

  if (hasCampusOrg) {
    navGroups.push({
      label: 'College / Campus Partner',
      items: [
        { href: '/campus', label: 'Campus Cohorts', icon: GraduationCap },
        ...(!hasFounderOrg
          ? [{ href: '/founder/office-hours', label: 'Office Hours', icon: CalendarClock }]
          : []),
      ],
    });
  }

  navGroups.push({
    label: 'Account, Talent & Security',
    items: [
      { href: '/profile', label: 'My Profile', icon: UserIcon },
      { href: '/about-founder', label: 'About Founder', icon: Sparkles },
      { href: '/leaderboard', label: 'Builder Leaderboard', icon: Trophy },
      { href: '/auth/two-factor', label: 'Two-Factor Auth', icon: ShieldCheck },
    ],
  });

  return (
    <div className="min-h-screen bg-[#F8F6EF] flex flex-col md:flex-row">
      {/* Persistent Operations Sidebar */}
      <aside className="md:w-64 md:fixed md:inset-y-0 md:left-0 z-30 overflow-y-auto bg-[#1C2720] text-white p-5 flex flex-col justify-between">
        <div>
          <Link href="/" className="group flex items-center gap-2.5 mb-7">
            <span className="ks-logo-3d w-9 h-9 rounded-xl bg-[#DDF792] text-[#1C2720] flex items-center justify-center">
              <Sprout className="w-5 h-5" />
            </span>
            <div>
              <div className="font-display font-bold text-lg leading-none">karyasprout</div>
              <div className="text-[11px] text-[#DDF792]/80 mt-0.5">Admin & Partner Console</div>
            </div>
          </Link>

          <div className="space-y-5">
            {navGroups.map((grp) => (
              <div key={grp.label}>
                <div className="text-[10px] font-bold uppercase tracking-widest text-white/45 px-3 mb-2">
                  {grp.label}
                </div>
                <nav className="space-y-1">
                  {grp.items.map((item) => {
                    const Icon = item.icon;
                    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`ks-nav-item flex items-center gap-3 px-3 min-h-[44px] rounded-2xl text-sm font-medium ${
                          active
                            ? 'bg-[#DDF792] text-[#1C2720] font-semibold shadow-sm'
                            : 'text-white/80 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </nav>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3 pt-4 border-t border-white/10 mt-6">
          <a
            href={USER_PORTAL_URL}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/10 text-xs font-medium text-[#DDF792] hover:bg-white/15"
          >
            <span>Public & Student Portal</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          {actor ? (
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">{actor.fullName}</div>
                <div className="text-[11px] text-white/60 flex items-center gap-1.5 capitalize">
                  <span className={`w-1.5 h-1.5 rounded-full ${realtimeConnected ? 'bg-[#DDF792]' : 'bg-amber-400'}`} />
                  {actor.primaryRole.replace('_', ' ')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  logout();
                  router.push('/');
                }}
                className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-white/75"
                title="Switch role / sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link href="/" className="ks-btn-lime w-full">
              Sign in / Switch Role
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 md:ml-64 flex flex-col min-h-screen relative overflow-x-clip">
        <Portal3DAmbientStage />
        <header className="sticky top-0 z-20 ks-pill-nav border-x-0 border-t-0 px-4 sm:px-8 py-3.5 shadow-xs">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-bold text-[#1C2720] truncate">{title}</h1>
              {subtitle && <p className="text-sm text-[#1C2720]/70 truncate">{subtitle}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#1C2720]/65 shrink-0">
              <span className="hidden lg:inline-flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${realtimeConnected ? 'bg-[#164C39]' : 'bg-amber-500'}`} />
                {realtimeConnected ? 'Live' : 'Synced'}
              </span>
              {syncedAt && <span className="hidden xl:inline">· {new Date(syncedAt).toLocaleTimeString('en-IN')}</span>}
              {onRefresh && (
                <button type="button" onClick={onRefresh} className="ks-btn-secondary min-h-[36px] px-3 py-1 text-xs">
                  <RefreshCw className="w-3.5 h-3.5" /> Refresh
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setCmdQuery('');
                  setCmdOpen(true);
                }}
                className="ks-pill-surface hidden sm:inline-flex items-center gap-2 px-3 min-h-[36px] rounded-full text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-ink)]"
                title="Quick Jump (Ctrl+K)"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Jump...</span>
                <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[var(--surface-muted)] text-[10px] font-bold">
                  <Command className="w-2.5 h-2.5" />K
                </kbd>
              </button>
              {actor && (
                <Link
                  href="/profile"
                  title="Open Founder Profile"
                  className={`inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border transition-colors ${
                    pathname === '/profile'
                      ? 'ks-badge-lime border-[#164C39]/30'
                      : 'bg-[var(--surface-card)] border-[var(--border-subtle)] hover:border-[#164C39]/50 text-[var(--text-ink)]'
                  }`}
                >
                  <AnimatedAvatar3D
                    name={actor.fullName}
                    gender={actor.gender as any}
                    avatarId={actor.avatarId || undefined}
                    motion={(actor.avatarMotion as any) || 'wave'}
                    size="xs"
                    showBubble={false}
                  />
                  <div className="text-left leading-tight max-w-[140px]">
                    <div className="text-xs font-bold truncate">{actor.fullName}</div>
                    <div className="text-[10px] opacity-75 truncate">
                      {actor.memberships[0]?.organizationName || 'Founder Profile'}
                    </div>
                  </div>
                </Link>
              )}
              <ThemeToggle />
            </div>
          </div>
        </header>

        <div key={pathname} className="ks-page-enter relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6">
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
                        <Video className="w-3.5 h-3.5" /> Join Now
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {!loading && !actor ? (
            <div className="ks-card p-10 text-center space-y-4">
              <h2 className="font-display text-2xl font-bold">Sign in to the Unified Operations Portal</h2>
              <p className="text-sm text-[#1C2720]/70">
                Access Startup Founder/Recruiter or College Partner tools.
              </p>
              <Link href="/" className="ks-btn-primary">
                Go to Portal Sign-In
              </Link>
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
                placeholder="Jump to Pipeline, Posts, Roles, Slots, Leaderboard..."
                className="flex-1 bg-transparent border-none text-sm focus:ring-0 !shadow-none"
              />
              <button type="button" onClick={() => setCmdOpen(false)} className="w-7 h-7 rounded-full hover:bg-[var(--surface-muted)] flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1 max-h-72 overflow-y-auto">
              {navGroups
                .flatMap((g) => g.items)
                .filter(
                  (item) =>
                    !cmdQuery.trim() || item.label.toLowerCase().includes(cmdQuery.trim().toLowerCase())
                )
                .map((item) => {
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
    </div>
  );
}

