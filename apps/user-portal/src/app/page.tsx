'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Sprout,
  Search,
  MapPin,
  Clock,
  ShieldCheck,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Sparkles,
  Briefcase,
  Building2,
  GraduationCap,
  Zap,
  MessageSquare,
  FileCheck2,
  Compass,
  Award,
} from 'lucide-react';
import { apiFetch, formatINR, formatIST, ADMIN_PORTAL_URL } from '@/lib/api';
import { openInSystemBrowser } from '@/lib/native';
import { useAuth } from '@/components/AuthProvider';
import { StatusBadge, SkeletonList, RetryState } from '@/components/UiPrimitives';
import { ResumeScoreWidget } from '@/components/ResumeScoreWidget';
import { ThemeToggle } from '@/components/ThemeToggle';
import { MiniatureWorkspacePreview } from '@/components/MiniatureWorkspacePreview';
import { AnimatedAvatar3D } from '@/components/AnimatedAvatar3D';
import { AvatarStudioModal } from '@/components/AvatarStudioModal';
import { SiteFooter } from '@/components/SiteFooter';
import { Spatial3DCard } from '@/components/Spatial3DCard';
import { Hero3DParallax } from '@/components/Hero3DParallax';
import { Reveal3D } from '@/components/Reveal3D';
import { RocketHeroScrollGuide } from '@/components/RocketHeroScrollGuide';
import { BuilderLadderDemo3D } from '@/components/BuilderLadderDemo3D';
import { AVATAR_CATALOG, type AvatarMotion } from '@/lib/avatars';

const MARQUEE_PILLS = [
  '⚡ Real-Time Auto-Shortlist Engine',
  '🎨 50 Live 3D Animated Avatars',
  '📄 Logo-Branded INR Offer Letters',
  '🎥 Direct Founder Office Hours',
  '🛡️ Zero-Fee Scam Shield in Chat',
  '📊 8-Section Resume Builder Score',
  '💬 <2s Real-Time Founder Inbox',
  '🏆 Public & Saved Builder Leaderboards',
  '🔔 15-Min Live Interview Reminders',
  '🎓 Verified Campus Cohort Matching',
];

const CREW_HELPERS = [
  {
    name: 'Sprout',
    role: 'Resume & Proof Scorer',
    mascot: AVATAR_CATALOG[49],
    motion: 'wave' as AvatarMotion,
    tint: 'bg-[#DDF792]/55 dark:bg-[#DDF792]/15 border-[#164C39]/20',
    iconBg: 'bg-[#164C39] text-[#DDF792]',
    icon: FileCheck2,
    desc: 'Reads your uploaded resume, LinkedIn, and live portfolio to calculate a transparent 0–100 Builder Readiness Score with concrete tips.',
    backTitle: 'Live 8-Section Parser',
    backPoints: ['Extracts skills, degree & projects from PDF/DOCX', 'Matches your Top-6 3D Avatars automatically', 'Auto-qualifies you for Founder Auto-Shortlist'],
  },
  {
    name: 'Chai',
    role: 'Direct Founder Intros',
    mascot: AVATAR_CATALOG[1],
    motion: 'dance' as AvatarMotion,
    tint: 'bg-[#FDECC8]/65 dark:bg-amber-900/20 border-amber-700/15',
    iconBg: 'bg-[#1C2720] text-[#DDF792]',
    icon: MessageSquare,
    desc: 'Replaces generic cold emails with one proof-backed intro and opens a real-time participant-only thread inside your inbox.',
    backTitle: 'Real-Time Inbox & Video',
    backPoints: ['Instant welcome replies from hiring founders', 'Clickable interview meeting cards in chat', 'Direct Office Hours Q&A without cold emails'],
  },
  {
    name: 'Pulse',
    role: 'Live Shared Timelines',
    mascot: AVATAR_CATALOG[20],
    motion: 'jump' as AvatarMotion,
    tint: 'bg-[#D9F0E5]/70 dark:bg-emerald-900/20 border-[#164C39]/20',
    iconBg: 'bg-[#164C39] text-white',
    icon: Zap,
    desc: 'Every shortlist, interview invite, and formal INR offer streams to your browser in under 2 seconds—zero application black holes.',
    backTitle: 'Zero-Ghosting Automation',
    backPoints: ['15-min live Join Session reminder banners', 'Instant waitlist promotion for Office Hours', 'Real-time Fast Responder (<24h) startup badges'],
  },
  {
    name: 'Shield',
    role: 'Zero-Fee & Domain Audits',
    mascot: AVATAR_CATALOG[41],
    motion: 'celebrate' as AvatarMotion,
    tint: 'bg-[#F5E0DA]/70 dark:bg-rose-900/20 border-[#A6412C]/20',
    iconBg: 'bg-[#A6412C] text-white',
    icon: ShieldCheck,
    desc: 'Verifies startup domains, blocks recruitment fees or deposits automatically, and protects every candidate interaction.',
    backTitle: 'Automated Trust Engine',
    backPoints: ['Live HTTPS, DNS & MX background check on orgs', 'Real-time Scam Shield blocks fee demands in chat', '100% free forever for students & job seekers'],
  },
];

export default function HomePage() {
  const router = useRouter();
  const { actor, openAuthModal } = useAuth();
  const [search, setSearch] = useState('');
  const [city, setCity] = useState('all');
  const [customCity, setCustomCity] = useState('');
  const [stipendPreset, setStipendPreset] = useState('0');
  const [customMinStipend, setCustomMinStipend] = useState('');
  const [customMaxStipend, setCustomMaxStipend] = useState('');
  const [oppType, setOppType] = useState<'all' | 'internship' | 'job'>('all');
  const [previewLinks, setPreviewLinks] = useState({ linkedinUrl: '', portfolioUrl: '' });
  const [avatarDemoName, setAvatarDemoName] = useState('');
  const [avatarDemoGender, setAvatarDemoGender] = useState<'auto' | 'female' | 'male' | 'neutral'>('auto');
  const [avatarDemoMotion, setAvatarDemoMotion] = useState<AvatarMotion>('wave');
  const [avatarDemoId, setAvatarDemoId] = useState<string | undefined>(undefined);
  const [studioOpen, setStudioOpen] = useState(false);

  const handleBuilderAction = (targetPath = '/student/profile') => {
    if (actor) router.push(targetPath);
    else openAuthModal();
  };
  const [roles, setRoles] = useState<any[]>([]);
  const [startups, setStartups] = useState<any[]>([]);
  const [officeHours, setOfficeHours] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('q', search.trim());
      const effectiveCity = city === 'custom' ? customCity.trim() : city !== 'all' ? city : '';
      if (effectiveCity) qs.set('city', effectiveCity);
      if (stipendPreset === 'paid') qs.set('paidOnly', 'true');
      else if (stipendPreset === 'custom') {
        if (Number(customMinStipend) > 0) qs.set('minStipend', customMinStipend);
        if (Number(customMaxStipend) > 0) qs.set('maxStipend', customMaxStipend);
      } else if (Number(stipendPreset) > 0) {
        qs.set('minStipend', stipendPreset);
      }
      if (oppType !== 'all') qs.set('opportunityType', oppType);
      const [rolesRes, startupsRes, ohRes] = await Promise.all([
        apiFetch<{ items: any[] }>(`/v1/internships?${qs.toString()}`),
        apiFetch<{ startups: any[] }>('/v1/startups'),
        apiFetch<{ items: any[] }>('/v1/office-hours'),
      ]);
      setRoles(rolesRes.items || []);
      setStartups(startupsRes.startups || []);
      setOfficeHours(ohRes.items || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const ref = new URLSearchParams(window.location.search).get('ref');
    if (ref && ref.trim().length >= 3) {
      window.localStorage.setItem('ks_pending_ref', ref.trim());
    }
  }, []);

  useEffect(() => {
    if (!actor || typeof window === 'undefined') return;
    const pendingRef = window.localStorage.getItem('ks_pending_ref');
    if (pendingRef) {
      window.localStorage.removeItem('ks_pending_ref');
      apiFetch('/v1/referrals/claim', {
        method: 'POST',
        body: JSON.stringify({ code: pendingRef }),
      }).catch(() => {});
    }
  }, [actor]);

  useEffect(() => {
    if (city === 'custom' && !customCity.trim()) return;
    if (stipendPreset === 'custom' && !customMinStipend && !customMaxStipend) return;
    loadData();
  }, [city, stipendPreset, oppType]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadData();
  };

  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] text-[var(--text-ink)] overflow-x-hidden">
      {/* Floating 3D Spring-Physics Super Builder on Rocket Scroll Guide */}
      <RocketHeroScrollGuide
        stops={[
          {
            id: 'hero-top',
            label: 'Launchpad',
            whereText: 'Welcome aboard KaryaSprout! Click below to enter your free student workspace.',
            ctaText: actor ? 'Open Workspace' : 'Start Free Builder',
            onAction: () => handleBuilderAction('/student/discover'),
          },
          {
            id: 'avatars-studio',
            label: '50 3D Avatars',
            whereText: 'You’re at the 3D Avatar Playground! Click below to browse all 50 dancing characters.',
            ctaText: 'Open 50 3D Avatars',
            onAction: () => setStudioOpen(true),
          },
          {
            id: 'resume-score',
            label: 'Resume Scorer',
            whereText: 'You’re at the Live Resume Scanner! Drop your PDF/DOCX right here to get your score.',
            ctaText: 'Jump to Scanner',
          },
          {
            id: 'how-it-works',
            label: '3D Demo Video',
            whereText: 'Watch builders climb ladders & code live! Click to open Young Talent Posts.',
            ctaText: 'Open Talent Posts',
            onAction: () => handleBuilderAction('/student/posts'),
          },
          {
            id: 'roles',
            label: 'Open Roles',
            whereText: 'You’re at the Live Verified Board! Filter by city & stipend and apply in 1 click.',
            ctaText: 'Browse All Roles',
            onAction: () => handleBuilderAction('/student/discover'),
          },
        ]}
      />

      {/* TryEngage-Inspired Minimal Floating Pill Navbar */}
      <div className="sticky top-[max(0.5rem,env(safe-area-inset-top))] sm:top-3 z-40 px-3 sm:px-6">
        <header className="max-w-5xl mx-auto ks-pill-nav rounded-full px-3 sm:px-5 h-12 sm:h-14 flex items-center justify-between gap-2 sm:gap-3 shadow-sm">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <span className="w-8 h-8 rounded-full bg-[#164C39] text-[#DDF792] flex items-center justify-center">
              <Sprout className="w-4 h-4" />
            </span>
            <span className="font-display font-bold text-lg tracking-tight lowercase">karyasprout</span>
          </Link>

          <nav className="hidden md:flex items-center gap-5 text-xs font-semibold text-[var(--text-muted)]">
            <a href="#how-it-works" className="hover:text-[var(--text-ink)] transition-colors">How it works</a>
            <a href="#resume-score" className="hover:text-[var(--text-ink)] transition-colors">Resume Score</a>
            <Link href="/leaderboard" className="hover:text-[var(--text-ink)] transition-colors font-bold text-[#164C39] dark:text-[#DDF792]">
              Leaderboard
            </Link>
            <Link href="/about-founder" className="hover:text-[var(--text-ink)] transition-colors">
              About Founder
            </Link>
            <a href="#roles" className="hover:text-[var(--text-ink)] transition-colors">Roles</a>
            <a
              href={ADMIN_PORTAL_URL}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => openInSystemBrowser(ADMIN_PORTAL_URL, e)}
              className="inline-flex items-center gap-1 hover:text-[var(--text-ink)]"
            >
              Founders & Colleges <ExternalLink className="w-3 h-3" />
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />
            {actor ? (
              <Link href="/student/discover" className="ks-btn-primary min-h-[38px] px-4 py-1.5 text-xs">
                Workspace
              </Link>
            ) : (
              <button type="button" onClick={openAuthModal} className="ks-btn-primary min-h-[38px] px-4 py-1.5 text-xs">
                Sign in
              </button>
            )}
          </div>
        </header>
      </div>

      {/* Centered TryEngage-Inspired 3D Parallax Diorama Hero */}
      <section className="relative pt-4 pb-8 sm:pt-12 sm:pb-16 px-3 sm:px-8 overflow-x-clip">
        <div className="max-w-6xl mx-auto ks-3d-stage">
          <Hero3DParallax>
            {/* Centered Hero Content */}
            <div id="hero-top" className="relative z-10 px-4 sm:px-10 pt-8 pb-7 sm:pt-16 sm:pb-12 text-center space-y-4 sm:space-y-6">
              {/* Floating 3D Levitating Status Chips (Desktop) */}
              <div className="hidden lg:flex items-center gap-2.5 ks-hero-chip-dark ks-3d-float-slow rounded-2xl px-3.5 py-2.5 absolute left-8 top-14 text-left">
                <AnimatedAvatar3D name="Ananya" gender="female" motion="wave" size="xs" showBubble={false} />
                <div>
                  <div className="text-[11px] font-bold text-[#DDF792] flex items-center gap-1">
                    <Zap className="w-3 h-3" /> Auto-Shortlisted
                  </div>
                  <div className="text-[10px] text-white/80">Score 92/100 · Proof Verified</div>
                </div>
              </div>

              <div className="hidden lg:flex items-center gap-2.5 ks-hero-chip-dark ks-3d-float-alt rounded-2xl px-3.5 py-2.5 absolute right-8 top-16 text-left">
                <AnimatedAvatar3D name="Aarav" gender="male" motion="celebrate" size="xs" showBubble={false} />
                <div>
                  <div className="text-[11px] font-bold text-[#DDF792] flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> Zero-Fee Offer Live
                  </div>
                  <div className="text-[10px] text-white/80">Direct Founder Reply &lt;2h</div>
                </div>
              </div>

              <div className="inline-flex flex-wrap items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-full ks-hero-chip-dark text-[10px] sm:text-[11px] font-bold tracking-wide text-[#DDF792] shadow-xs max-w-full">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="leading-snug">Hand off the portal chaos. Lead with what you built.</span>
              </div>

              {/* Oversized Lowercase Wordmark with Subtle 3D Extrude Depth */}
              <h1 className="font-display ks-wordmark-3d text-[38px] sm:text-7xl lg:text-[90px] font-black tracking-tighter lowercase leading-[0.95] text-white break-words">
                karyasprout
              </h1>

              <p className="text-[13px] sm:text-xl text-white/95 max-w-2xl mx-auto leading-relaxed font-semibold sm:font-bold px-1">
                Show what you can build. Meet the Indian startup founders building next. Apply to audited internships &amp; startup jobs with your resume score, portfolio, and direct founder inbox.
              </p>

              {/* Pill-Shaped CTAs — clean compact mobile sizing */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleBuilderAction('/student/discover')}
                  className="ks-btn-lime w-full max-w-[260px] sm:max-w-none sm:w-auto px-5 sm:px-7 !min-h-[44px] sm:!min-h-[48px] text-xs sm:text-sm shadow-lg"
                >
                  <span>{actor ? 'Open Builder Workspace' : 'Start free as a builder'}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
                <a
                  href={ADMIN_PORTAL_URL}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => openInSystemBrowser(ADMIN_PORTAL_URL, e)}
                  className="inline-flex w-full max-w-[260px] sm:max-w-none sm:w-auto items-center justify-center gap-1.5 px-5 sm:px-6 min-h-[44px] sm:min-h-[48px] rounded-full text-xs sm:text-sm font-bold ks-hero-chip-dark hover:bg-white/15 transition-all"
                >
                  <span>Hire as startup or college</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
              </div>

              {/* Calm Trust Micro-Metrics */}
              <div className="flex flex-wrap items-center justify-center gap-x-4 sm:gap-x-6 gap-y-1.5 text-[11px] sm:text-xs font-bold text-[#DDF792] pt-1">
                <span>✓ ₹0 forever for candidates</span>
                <span>✓ 100% stipend &amp; domain audited</span>
                <span>✓ Live &lt;2s founder timeline</span>
              </div>

              {/* Framed 3D Spatial Interactive Miniature Workspace Preview with Rotating Light Beam */}
              <div className="pt-6 ks-3d-stage">
                <Spatial3DCard maxTilt={3.5} scale={1.008} className="max-w-4xl mx-auto rounded-[26px]">
                  <div className="ks-beam-wrap shadow-[0_28px_80px_rgba(22,76,57,0.18)] dark:shadow-[0_28px_80px_rgba(0,0,0,0.65)]">
                    <MiniatureWorkspacePreview onGetStarted={() => handleBuilderAction('/student/discover')} />
                  </div>
                </Spatial3DCard>
              </div>
            </div>
          </Hero3DParallax>
        </div>
      </section>

      {/* Silky Infinite 3D Capabilities Marquee Ribbon */}
      <div className="ks-marquee-wrap overflow-hidden py-4 border-y border-[var(--border-subtle)] bg-[var(--surface-card)]/60 backdrop-blur-md">
        <div className="ks-marquee-track gap-3">
          {[...MARQUEE_PILLS, ...MARQUEE_PILLS].map((pill, idx) => (
            <span
              key={`${pill}-${idx}`}
              className="inline-flex items-center px-4 py-2 rounded-full ks-glass-premium text-xs font-bold text-[var(--text-ink)] whitespace-nowrap shadow-xs"
            >
              {pill}
            </span>
          ))}
        </div>
      </div>

      {/* Meet Your Calm Hiring Crew (TryEngage-style 3D Animated Mascot Flip Cards) */}
      <section id="features" className="max-w-6xl mx-auto px-3.5 sm:px-8 py-9 sm:py-14 ks-3d-stage">
        <Reveal3D>
          <div className="text-center max-w-2xl mx-auto mb-7 sm:mb-10 space-y-2">
            <div className="text-[11px] sm:text-xs font-bold uppercase tracking-widest text-[#164C39] dark:text-[#DDF792]">
              Designed for calm, high-signal hiring
            </div>
            <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight">
              Four quiet tools that do the heavy lifting—while you keep the final say.
            </h2>
          </div>
        </Reveal3D>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {CREW_HELPERS.map((c, idx) => {
            const Icon = c.icon;
            return (
              <Reveal3D key={c.name} delay={idx * 80} className="h-[245px] sm:h-[290px]">
                <div className="ks-flip-scene h-full">
                  <div className="ks-flip-card">
                    {/* Front Face: 3D Animated Mascot + Role */}
                    <div
                      className={`ks-flip-face h-full rounded-[22px] sm:rounded-[26px] p-4 sm:p-6 border flex flex-col justify-between shadow-sm ${c.tint}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shadow-md ${c.iconBg}`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="-mt-2">
                          <AnimatedAvatar3D
                            preset={c.mascot}
                            motion={c.motion}
                            size="xs"
                            showBubble={false}
                            interactive={false}
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-baseline justify-between">
                          <span className="font-display font-extrabold text-xl lowercase tracking-tight text-[var(--text-ink)]">
                            {c.name}
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#164C39] dark:text-[#DDF792]">
                            Hover 3D ↻
                          </span>
                        </div>
                        <div className="font-display font-bold text-sm text-[var(--text-ink)]">{c.role}</div>
                        <p className="text-xs text-[var(--text-muted)] leading-relaxed line-clamp-3">{c.desc}</p>
                      </div>
                    </div>

                    {/* Back Face: Deep Emerald Specular Details */}
                    <div className="ks-flip-face ks-flip-back rounded-[26px] p-6 bg-[#164C39] text-white border border-[#DDF792]/35 shadow-xl flex flex-col justify-between">
                      <div className="space-y-3">
                        <span className="ks-badge-lime inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold">
                          <Sparkles className="w-3 h-3" /> {c.backTitle}
                        </span>
                        <ul className="space-y-2 text-xs text-white/90">
                          {c.backPoints.map((pt) => (
                            <li key={pt} className="flex items-start gap-2">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#DDF792] shrink-0 mt-0.5" />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleBuilderAction('/student/discover')}
                        className="ks-badge-lime w-full py-2 rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        Try {c.name} Live <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </Reveal3D>
            );
          })}
        </div>
      </section>

      {/* Live Real-Time 50 3D Avatars Playground */}
      <section id="avatars-studio" className="max-w-6xl mx-auto px-3.5 sm:px-8 py-8 sm:py-12 border-t border-[var(--border-subtle)]">
        <div className="ks-card p-4 sm:p-8 bg-gradient-to-br from-[#DDF792]/25 via-[var(--surface-card)] to-[#818CF8]/10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5 space-y-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#164C39] text-[#DDF792] text-[11px] font-bold uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" /> 50 Real-Time 3D Avatars
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                Type your name &amp; gender — watch your 3D avatar wave “Hii!”, jump &amp; dance live.
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                Every student &amp; builder gets a unique animated 3D character matched to their name, gender, and parsed resume skills—celebrating &amp; dancing live on the Public Leaderboard.
              </p>

              <div className="space-y-2.5 pt-1">
                <input
                  value={avatarDemoName}
                  onChange={(e) => {
                    setAvatarDemoId(undefined);
                    setAvatarDemoName(e.target.value);
                  }}
                  placeholder="Type your name (e.g. Ananya, Aarav, Alex)..."
                  className="w-full h-11 px-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-sm"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'auto', label: 'Auto Gender' },
                    { id: 'female', label: 'Female (20)' },
                    { id: 'male', label: 'Male (20)' },
                    { id: 'neutral', label: 'Neutral (10)' },
                  ].map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        setAvatarDemoId(undefined);
                        setAvatarDemoGender(g.id as any);
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                        avatarDemoGender === g.id
                          ? 'bg-[#164C39] text-white dark:bg-[#DDF792] dark:text-[#122019]'
                          : 'ks-pill-surface'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'wave', label: '👋 Say Hii!' },
                      { id: 'jump', label: '🦘 Jump' },
                      { id: 'dance', label: '🕺 Dance' },
                      { id: 'celebrate', label: '🎉 Celebrate' },
                      { id: 'float', label: '🚀 Float' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setAvatarDemoMotion(m.id)}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                        avatarDemoMotion === m.id
                          ? 'ks-badge-lime shadow-xs'
                          : 'ks-pill-surface'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <div className="pt-1 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setStudioOpen(true)}
                    className="ks-btn-primary text-xs px-4 !min-h-[40px]"
                  >
                    All 50 3D Avatars
                  </button>
                  <Link href="/leaderboard" className="ks-btn-secondary text-xs px-4 !min-h-[40px]">
                    Leaderboard →
                  </Link>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col items-center gap-5 ks-3d-stage">
              {/* Primary Live Generated 3D Character on Rotating 3D Holographic Pedestal */}
              <Spatial3DCard
                maxTilt={10}
                scale={1.03}
                className="p-7 pt-9 rounded-3xl ks-glass-premium flex flex-col items-center relative overflow-hidden"
              >
                <div className="relative flex flex-col items-center ks-3d-pop">
                  <AnimatedAvatar3D
                    name={avatarDemoName || 'Builder'}
                    gender={avatarDemoGender}
                    avatarId={avatarDemoId}
                    motion={avatarDemoMotion}
                    size="xl"
                    showBubble
                  />
                  <div
                    aria-hidden="true"
                    className="ks-pedestal-ring -mt-12 w-36 h-36 rounded-full border-2 border-dashed border-[#164C39]/40 dark:border-[#DDF792]/45 shadow-[0_0_28px_rgba(221,247,146,0.35)] pointer-events-none"
                    style={{ marginBottom: '-56px' }}
                  />
                </div>
                <div className="mt-4 text-xs font-bold text-[#164C39] dark:text-[#DDF792] relative z-10">
                  Move cursor for 3D tilt · Click avatar to jump &amp; celebrate!
                </div>
              </Spatial3DCard>

              {/* Interactive Animated Mini-Crew — click any character to preview live above */}
              <div className="flex flex-wrap items-center justify-center gap-3">
                {[AVATAR_CATALOG[1], AVATAR_CATALOG[20], AVATAR_CATALOG[5], AVATAR_CATALOG[23], AVATAR_CATALOG[41], AVATAR_CATALOG[49]].map((av) => {
                  const active = avatarDemoId === av.id;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => {
                        setAvatarDemoId(av.id);
                        setAvatarDemoName(av.label.split(' ')[0]);
                        setAvatarDemoGender(av.gender);
                        setAvatarDemoMotion(av.defaultMotion);
                      }}
                      className={`cursor-pointer rounded-2xl p-2 pt-4 border transition-all hover:-translate-y-1 text-center ${
                        active
                          ? 'bg-[#DDF792]/25 border-[#164C39] dark:border-[#DDF792] ring-2 ring-[#DDF792]/60 shadow-md -translate-y-0.5'
                          : 'bg-[var(--surface-card)] border-[var(--border-subtle)] hover:border-[#164C39]/50 dark:hover:border-[#DDF792]/50'
                      }`}
                    >
                      <AnimatedAvatar3D preset={av} motion={av.defaultMotion} size="xs" showBubble={false} interactive={false} />
                      <div className="text-[10px] font-bold mt-1 max-w-[64px] truncate text-[var(--text-ink)]">
                        {av.label.split(' ')[0]}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Live Resume & Proof Score Section */}
      <section id="resume-score" className="max-w-6xl mx-auto px-3.5 sm:px-8 py-9 sm:py-14 border-t border-[var(--border-subtle)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
          <div className="lg:col-span-5 space-y-3 sm:space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DDF792]/70 text-[#164C39] text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">
              <Award className="w-3.5 h-3.5 shrink-0" /> Try It Live · Zero Sign-Up Required
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-bold leading-tight">
              Drop your resume. See your Startup Readiness Score in seconds.
            </h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Upload a PDF, DOCX, or TXT resume and paste your LinkedIn and portfolio link. Watch the animated scanner check impact metrics, skills, and proof signals transparently out of 100.
            </p>
            <ul className="space-y-2 text-xs text-[var(--text-ink)]">
              <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#164C39] dark:text-[#DDF792]" /> Transparent 5-factor rubric (no black-box AI rejections)</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#164C39] dark:text-[#DDF792]" /> Works for both college internships & full-time startup jobs</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#164C39] dark:text-[#DDF792]" /> Automatically saved to your KaryaSprout profile on sign-up</li>
            </ul>
          </div>

          <div className="lg:col-span-7 min-w-0">
            <ResumeScoreWidget
              linkedinUrl={previewLinks.linkedinUrl}
              portfolioUrl={previewLinks.portfolioUrl}
              onLinksChange={setPreviewLinks}
            />
          </div>
        </div>
      </section>

      {/* Interactive 3D Animated Product Demo + Calm 4-Step Walkthrough */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-3.5 sm:px-8 py-9 sm:py-14 border-t border-[var(--border-subtle)]">
        <div className="text-center max-w-2xl mx-auto mb-6 sm:mb-8">
          <div className="text-[11px] sm:text-xs font-bold uppercase tracking-widest text-[#164C39] dark:text-[#DDF792]">
            3D Interactive UI/UX Demo · How KaryaSprout Works
          </div>
          <h2 className="font-display text-2xl sm:text-4xl font-bold mt-1">
            Watch builders climb ladders, code features &amp; get hired live.
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-2">
            Move your cursor over the 3D stage to tilt the camera, or click any chapter below to preview how each feature works.
          </p>
        </div>

        <div className="mb-10">
          <BuilderLadderDemo3D onNavigate={handleBuilderAction} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 ks-3d-stage">
          {[
            { num: '01', title: 'Build Proof Profile', desc: 'Upload your resume, add LinkedIn & portfolio links, and verify your email in real time.' },
            { num: '02', title: 'Inspect Fit Reasons', desc: 'Browse verified internships & startup jobs with explicit skill overlap and transparent INR stipends.' },
            { num: '03', title: 'Approve & Apply', desc: 'Attach one shipped project, confirm exactly what the startup sees, and submit with double-click safety.' },
            { num: '04', title: 'Chat & Track Live', desc: 'Reply inside your founder inbox and watch Shortlisted → Interview → Offer update live.' },
          ].map((s, idx) => (
            <Reveal3D key={s.num} delay={idx * 70}>
              <Spatial3DCard maxTilt={8} scale={1.02} className="ks-card p-6 space-y-2.5 h-full">
                <div className="text-xs font-mono font-bold text-[#164C39] dark:text-[#DDF792] ks-3d-pop">STEP {s.num}</div>
                <h3 className="font-display text-lg font-bold ks-3d-pop-sm">{s.title}</h3>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">{s.desc}</p>
              </Spatial3DCard>
            </Reveal3D>
          ))}
        </div>
      </section>

      {/* Live Audited Internships & Startup Jobs Board */}
      <section id="roles" className="max-w-6xl mx-auto px-3.5 sm:px-8 py-9 sm:py-14 border-t border-[var(--border-subtle)]">
        <div className="ks-card p-4 sm:p-8 space-y-4 sm:space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 sm:gap-4">
            <div>
              <div className="text-[11px] sm:text-xs font-bold uppercase tracking-widest text-[#164C39] dark:text-[#DDF792]">
                Live Verified Board
              </div>
              <h2 className="font-display text-xl sm:text-3xl font-bold mt-1">
                Open Internships &amp; Startup Jobs
              </h2>
            </div>

            <div className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex p-1 rounded-full bg-[var(--surface-muted)] border border-[var(--border-subtle)]">
              {[
                { id: 'all', label: 'All' },
                { id: 'internship', label: 'Internships' },
                { id: 'job', label: 'Jobs' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setOppType(t.id as any)}
                  className={`px-2.5 sm:px-4 py-1.5 rounded-full text-[11px] sm:text-xs font-bold transition-colors truncate ${
                    oppType === t.id ? 'bg-[#164C39] text-white' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSearch} className="space-y-2.5 sm:space-y-3">
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-2.5">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search React, Node, Design, AI, City..."
                  className="w-full min-w-0 min-h-[42px] sm:min-h-[44px] pl-10 pr-3 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs sm:text-sm"
                />
              </div>
              <div className="grid grid-cols-2 sm:contents gap-2">
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  aria-label="Filter by city"
                  className="min-w-0 min-h-[42px] sm:min-h-[44px] px-3 sm:px-4 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs sm:text-sm"
                >
                  <option value="all">All Cities</option>
                  <option value="Hyderabad">Hyderabad</option>
                  <option value="Bengaluru">Bengaluru</option>
                  <option value="Mumbai">Mumbai</option>
                  <option value="Delhi NCR">Delhi NCR</option>
                  <option value="Pune">Pune</option>
                  <option value="Chennai">Chennai</option>
                  <option value="Gurugram">Gurugram</option>
                  <option value="Noida">Noida</option>
                  <option value="Kolkata">Kolkata</option>
                  <option value="Ahmedabad">Ahmedabad</option>
                  <option value="Jaipur">Jaipur</option>
                  <option value="Kochi">Kochi</option>
                  <option value="custom">✏️ Custom City...</option>
                </select>
                <select
                  value={stipendPreset}
                  onChange={(e) => setStipendPreset(e.target.value)}
                  aria-label="Filter by stipend"
                  className="min-w-0 min-h-[42px] sm:min-h-[44px] px-3 sm:px-4 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs sm:text-sm"
                >
                  <option value="0">Any Stipend</option>
                  <option value="paid">Paid Only</option>
                  <option value="5000">₹5,000+/mo</option>
                  <option value="10000">₹10,000+/mo</option>
                  <option value="15000">₹15,000+/mo</option>
                  <option value="25000">₹25,000+/mo</option>
                  <option value="40000">₹40,000+/mo</option>
                  <option value="60000">₹60,000+/mo</option>
                  <option value="100000">₹1,00,000+/mo</option>
                  <option value="custom">✏️ Custom ₹...</option>
                </select>
              </div>
              <button type="submit" className="ks-btn-lime self-center sm:self-auto px-6 !min-h-[42px] sm:!min-h-[44px] text-xs sm:text-sm">
                Find Roles
              </button>
            </div>

            {(city === 'custom' || stipendPreset === 'custom') && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-[var(--border-subtle)]">
                {city === 'custom' && (
                  <input
                    type="text"
                    value={customCity}
                    onChange={(e) => setCustomCity(e.target.value)}
                    placeholder="Type any custom city (e.g., Surat, Vizag)..."
                    className="min-h-[40px] px-4 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs"
                  />
                )}
                {stipendPreset === 'custom' && (
                  <>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={customMinStipend}
                      onChange={(e) => setCustomMinStipend(e.target.value)}
                      placeholder="Min ₹/mo (e.g. 12000)"
                      className="min-h-[40px] px-4 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={customMaxStipend}
                      onChange={(e) => setCustomMaxStipend(e.target.value)}
                      placeholder="Max ₹/mo (optional)"
                      className="min-h-[40px] px-4 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs"
                    />
                  </>
                )}
              </div>
            )}
          </form>

          {loading ? (
            <SkeletonList count={2} />
          ) : error ? (
            <RetryState message={error} onRetry={loadData} />
          ) : roles.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-[var(--surface-muted)] space-y-3">
              <Compass className="w-8 h-8 text-[#164C39] dark:text-[#DDF792] mx-auto" />
              <div className="font-display text-lg font-bold">Fresh marketplace — awaiting first verified listings</div>
              <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
                Be the first startup to publish a verified internship or job in the Partner Portal, or create your Builder Profile now.
              </p>
              <div className="flex flex-wrap justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleBuilderAction('/student/profile')}
                  className="ks-btn-primary text-xs"
                >
                  {actor ? 'Open My Builder Profile' : 'Create Builder Profile'}
                </button>
                <a
                  href={ADMIN_PORTAL_URL}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => openInSystemBrowser(ADMIN_PORTAL_URL, e)}
                  className="ks-btn-secondary text-xs"
                >
                  Register Startup &amp; Post Role →
                </a>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {roles.slice(0, 6).map((role) => (
                <Link
                  key={role.id}
                  href={`/internships/${role.slug}`}
                  className="block p-5 rounded-2xl border border-[var(--border-subtle)] hover:border-[#164C39] transition-all"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-[#164C39] dark:text-[#DDF792]">{role.startup_name}</span>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#DDF792] text-[#1C2720]">
                          {role.opportunity_type === 'job' ? 'Job' : 'Internship'}
                        </span>
                      </div>
                      <h3 className="font-display font-bold text-lg mt-1 break-words">{role.title}</h3>
                    </div>
                    <div className="font-display font-bold text-sm text-[#164C39] dark:text-[#DDF792] shrink-0">
                      {formatINR(role.stipend_paise)}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3 mt-2.5 text-xs text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1 capitalize"><MapPin className="w-3.5 h-3.5" /> {role.city} · {role.work_mode}</span>
                    <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {role.duration_weeks} wks</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Three Tailored Ecosystems */}
      <section className="max-w-6xl mx-auto px-3.5 sm:px-8 py-9 sm:py-14 border-t border-[var(--border-subtle)]">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
          <div className="ks-card p-5 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5">
            <div className="space-y-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#DDF792] text-[#164C39] flex items-center justify-center">
                <Briefcase className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg sm:text-xl font-bold">Students &amp; Job Seekers</h3>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Upload your resume, link LinkedIn &amp; portfolio, and apply to audited startup internships &amp; jobs with live updates.
              </p>
            </div>
            <button type="button" onClick={openAuthModal} className="ks-btn-primary self-start sm:self-stretch sm:w-full px-5 text-xs">
              Join Free as Builder
            </button>
          </div>

          <div className="rounded-[20px] p-5 sm:p-6 bg-[#1C2720] text-white flex flex-col justify-between gap-4 sm:gap-5">
            <div className="space-y-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#DDF792] text-[#1C2720] flex items-center justify-center">
                <Building2 className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg sm:text-xl font-bold">Startup Founders &amp; Teams</h3>
              <p className="text-xs text-white/75 leading-relaxed">
                Register with your company email, website, and LinkedIn. Review proof-first applicants with private team notes &amp; live chat.
              </p>
            </div>
            <a
              href={ADMIN_PORTAL_URL}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => openInSystemBrowser(ADMIN_PORTAL_URL, e)}
              className="ks-btn-lime self-start sm:self-stretch sm:w-full px-5 text-xs"
            >
              Open Founder Portal
            </a>
          </div>

          <div className="ks-card p-5 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5">
            <div className="space-y-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#164C39] text-[#DDF792] flex items-center justify-center">
                <GraduationCap className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg sm:text-xl font-bold">Colleges &amp; Institutes</h3>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Verify your institute domain, create student cohort invite codes, and monitor consented startup placement outcomes.
              </p>
            </div>
            <a
              href={ADMIN_PORTAL_URL}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => openInSystemBrowser(ADMIN_PORTAL_URL, e)}
              className="ks-btn-secondary self-start sm:self-stretch sm:w-full px-5 text-xs"
            >
              Open College Portal
            </a>
          </div>
        </div>
      </section>

      {/* Verified Startups & Office Hours (Live DB) */}
      {(startups.length > 0 || officeHours.length > 0) && (
        <section className="max-w-6xl mx-auto px-4 sm:px-8 py-12 border-t border-[var(--border-subtle)] space-y-8">
          {startups.length > 0 && (
            <div>
              <h2 className="font-display text-2xl font-bold mb-4">Verified Startups</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {startups.map((st) => (
                  <Link key={st.id} href={`/startups/${st.slug}`} className="ks-card p-5 block hover:border-[#164C39]">
                    <StatusBadge status={st.verification_status} />
                    <h3 className="font-display font-bold text-lg mt-2">{st.name}</h3>
                    <p className="text-xs text-[var(--text-muted)] mt-1">{st.tagline}</p>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {officeHours.length > 0 && (
            <div>
              <h2 className="font-display text-2xl font-bold mb-4">Upcoming Founder Office Hours</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {officeHours.map((oh) => (
                  <div key={oh.id} className="ks-card p-5">
                    <div className="text-xs font-semibold text-[#164C39] dark:text-[#DDF792] flex items-center gap-1.5">
                      <CalendarClock className="w-4 h-4" /> {formatIST(oh.scheduled_at)}
                    </div>
                    <h3 className="font-display font-bold text-lg mt-1.5">{oh.title}</h3>
                    <p className="text-xs text-[var(--text-muted)] mt-1">{oh.topic}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Pricing hidden — currently Free Unlimited Access for all candidates, startups & colleges */}

      <SiteFooter />

      <AvatarStudioModal
        open={studioOpen}
        onClose={() => setStudioOpen(false)}
        initialName={avatarDemoName}
        initialGender={avatarDemoGender}
        selectedMotion={avatarDemoMotion}
      />
    </div>
  );
}
