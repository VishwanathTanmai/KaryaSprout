'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Sprout,
  ShieldCheck,
  Sparkles,
  Rocket,
  MessageSquare,
  CalendarClock,
  Globe,
  Linkedin,
  MapPin,
  ExternalLink,
  CheckCircle2,
  Award,
  User as UserIcon,
} from 'lucide-react';
import { adminFetch, USER_PORTAL_URL } from '@/lib/api';
import { ThemeToggle } from '@/components/ThemeToggle';
import { AnimatedAvatar3D } from '@/components/AnimatedAvatar3D';
import { SiteFooter } from '@/components/SiteFooter';
import { Spatial3DCard } from '@/components/Spatial3DCard';

interface VerifiedFounderStartup {
  id: string;
  slug: string;
  name: string;
  tagline?: string;
  description?: string;
  website_url?: string;
  logo_data_url?: string;
  city?: string;
  team_size?: string;
  stage?: string;
  open_roles: number;
  founder_name?: string;
  founder_headline?: string;
  founder_bio?: string;
  founder_linkedin?: string;
  founder_avatar_id?: string;
  founder_gender?: 'female' | 'male' | 'neutral';
}

const PRINCIPLES = [
  {
    icon: ShieldCheck,
    title: 'Zero-Fee Hiring Pledge',
    desc: 'Students and job seekers never pay to apply, rank, or message founders. Every company domain is verified automatically.',
  },
  {
    icon: Rocket,
    title: 'Proof of Work Over Paperwork',
    desc: 'Inspect real portfolios, GitHub links, and 8-section Builder Readiness Scores instead of sorting generic PDFs.',
  },
  {
    icon: MessageSquare,
    title: 'Real-Time Candidate Communication',
    desc: 'Schedule interviews with instant meeting cards, chat in real time, and issue logo-branded or custom PDF offer letters.',
  },
  {
    icon: CalendarClock,
    title: 'Direct Founder Office Hours',
    desc: 'Host live Q&A sessions from the Partner Console and meet high-intent student builders before opening full interviews.',
  },
];

export default function AdminAboutFounderPage() {
  const [startups, setStartups] = useState<VerifiedFounderStartup[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminFetch<{ startups: VerifiedFounderStartup[] }>('/v1/startups')
      .then((res) => setStartups(res.startups || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] text-[var(--text-ink)] flex flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-[var(--bg-ivory)]/90 backdrop-blur-md border-b border-[var(--border-subtle)] px-4 sm:px-8 py-3.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/founder/pipeline"
              className="ks-btn-secondary min-h-[36px] px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Workspace
            </Link>
            <Link href="/" className="flex items-center gap-2 font-display font-bold text-base lowercase">
              <Sprout className="w-4 h-4 text-[#164C39] dark:text-[#DDF792]" /> karyasprout
            </Link>
          </div>
          <div className="flex items-center gap-2.5">
            <Link href="/profile" className="ks-btn-primary min-h-[36px] px-4 py-1.5 text-xs">
              <UserIcon className="w-3.5 h-3.5" /> Edit My Founder Profile
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-8 py-8 space-y-8">
        {/* Hero: About the Founder of KaryaSprout */}
        <section className="ks-card p-6 sm:p-10 relative overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-4 flex flex-col items-center text-center gap-3">
              <div className="p-4 rounded-3xl bg-[var(--surface-muted)] border border-[var(--border-subtle)]">
                <AnimatedAvatar3D
                  name="Vishwanath Tanmai"
                  gender="male"
                  motion="wave"
                  size="lg"
                  showBubble
                />
              </div>
              <div>
                <span className="ks-badge-lime px-3 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Founder · KaryaSprout
                </span>
                <h2 className="font-display text-xl font-bold text-[var(--text-ink)] mt-2">
                  M. Vishwanath Tanmai
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Building India&apos;s calmest proof-of-work startup hiring network · Hyderabad
                </p>
              </div>
            </div>

            <div className="md:col-span-8 space-y-4">
              <div className="text-[11px] font-bold uppercase tracking-widest text-[#164C39] dark:text-[#DDF792]">
                Founder&apos;s Note &amp; Mission
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--text-ink)] leading-tight">
                Empowering Indian startup founders &amp; colleges to hire hands-on builders faster.
              </h1>
              <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                Early-stage founders shouldn&apos;t waste weeks digging through noisy resume piles or chasing broken
                email threads. <strong className="text-[var(--text-ink)]">KaryaSprout</strong> gives verified startups
                and campus placement cells one unified workspace for instant role publishing, proof-backed pipelines,
                live Founder Office Hours, real-time candidate chat, and branded offer letters.
              </p>
              <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                Every feature is built around transparency and speed: automated company background verification removes
                manual bottlenecks, while strict zero-fee safeguards keep candidate trust high.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link href="/founder/office-hours" className="ks-btn-primary text-xs min-h-[42px] px-5">
                  <CalendarClock className="w-4 h-4" /> Host Office Hours
                </Link>
                <a
                  href={`${USER_PORTAL_URL}/about-founder`}
                  target="_blank"
                  rel="noreferrer"
                  className="ks-btn-secondary text-xs min-h-[42px] px-5"
                >
                  View Candidate Portal Page <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Core Founder Principles */}
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[var(--text-ink)]">Our Partner Principles</h2>
            <p className="text-sm text-[var(--text-muted)]">
              Why verified founders and colleges choose KaryaSprout over generic job boards.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 ks-3d-stage">
            {PRINCIPLES.map((item) => {
              const Icon = item.icon;
              return (
                <Spatial3DCard key={item.title} maxTilt={7} scale={1.02} className="ks-card p-5 flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl ks-badge-lime flex items-center justify-center shrink-0 ks-3d-pop shadow-sm">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 ks-3d-pop-sm">
                    <h3 className="font-display font-bold text-base text-[var(--text-ink)]">{item.title}</h3>
                    <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">{item.desc}</p>
                  </div>
                </Spatial3DCard>
              );
            })}
          </div>
        </section>

        {/* Verified Founders Community */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold text-[var(--text-ink)] flex items-center gap-2">
                <Award className="w-5 h-5 text-[#164C39] dark:text-[#DDF792]" />
                Verified Partner Founders on KaryaSprout
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Live directory of domain-verified startup founders currently active on the platform.
              </p>
            </div>
            <span className="ks-badge-lime px-3 py-1 rounded-full text-xs font-bold self-start sm:self-auto">
              {startups.length} Verified Startup{startups.length === 1 ? '' : 's'}
            </span>
          </div>

          {loading ? (
            <div className="ks-card p-8 text-center text-sm text-[var(--text-muted)]">
              Loading verified founders...
            </div>
          ) : startups.length === 0 ? (
            <div className="ks-card p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-[var(--text-ink)]">No verified startup founders listed yet.</p>
              <p className="text-xs text-[var(--text-muted)]">
                Complete your Company &amp; Team profile to appear here automatically.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {startups.map((st) => (
                <div key={st.id} className="ks-card p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {st.logo_data_url ? (
                          <img
                            src={st.logo_data_url}
                            alt={st.name}
                            className="w-12 h-12 rounded-xl object-contain bg-white border border-[var(--border-subtle)] p-1 shrink-0"
                          />
                        ) : (
                          <AnimatedAvatar3D
                            name={st.founder_name || st.name}
                            gender={st.founder_gender || 'neutral'}
                            avatarId={st.founder_avatar_id || undefined}
                            motion="wave"
                            size="sm"
                            showBubble={false}
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h3 className="font-display font-bold text-lg text-[var(--text-ink)] truncate">
                              {st.founder_name || st.name}
                            </h3>
                            <CheckCircle2 className="w-4 h-4 text-[#164C39] dark:text-[#DDF792] shrink-0" />
                          </div>
                          <p className="text-xs font-semibold text-[#164C39] dark:text-[#DDF792] truncate">
                            {st.founder_headline || `Founder at ${st.name}`}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 mt-0.5">
                            <span>{st.name}</span>
                            {st.city && (
                              <>
                                <span>·</span>
                                <span className="inline-flex items-center gap-0.5">
                                  <MapPin className="w-3 h-3" /> {st.city}
                                </span>
                              </>
                            )}
                          </p>
                        </div>
                      </div>
                      <span className="ks-badge-lime px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0">
                        {st.open_roles} Open Role{st.open_roles === 1 ? '' : 's'}
                      </span>
                    </div>

                    {(st.founder_bio || st.description || st.tagline) && (
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed line-clamp-3">
                        {st.founder_bio || st.description || st.tagline}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-3">
                      {st.website_url && (
                        <a
                          href={st.website_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[var(--text-ink)] hover:underline"
                        >
                          <Globe className="w-3.5 h-3.5 text-[#164C39] dark:text-[#DDF792]" /> Website
                        </a>
                      )}
                      {st.founder_linkedin && (
                        <a
                          href={st.founder_linkedin}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[var(--text-ink)] hover:underline"
                        >
                          <Linkedin className="w-3.5 h-3.5 text-[#164C39] dark:text-[#DDF792]" /> LinkedIn
                        </a>
                      )}
                    </div>
                    <a
                      href={`${USER_PORTAL_URL}/startups/${st.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-[#164C39] dark:text-[#DDF792] hover:underline"
                    >
                      Public Startup Page <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

