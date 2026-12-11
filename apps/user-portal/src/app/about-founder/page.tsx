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
  Briefcase,
  ExternalLink,
  CheckCircle2,
  Award,
} from 'lucide-react';
import { apiFetch, ADMIN_PORTAL_URL } from '@/lib/api';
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
    desc: 'Students and job seekers never pay to apply, rank, or message founders. Every company domain is background-checked automatically.',
  },
  {
    icon: Rocket,
    title: 'Proof of Work Over Paperwork',
    desc: 'Your shipped repos, live portfolios, and 8-section Builder Readiness Score speak louder than keyword-stuffed PDFs.',
  },
  {
    icon: MessageSquare,
    title: 'No Application Black Holes',
    desc: 'Real-time shared timelines, direct founder inbox threads, instant interview invites, and branded INR offer letters.',
  },
  {
    icon: CalendarClock,
    title: 'Direct Founder Office Hours',
    desc: 'Skip cold emails — join small-group founder AMAs directly and ask your questions before you even apply.',
  },
];

export default function AboutFounderPage() {
  const [startups, setStartups] = useState<VerifiedFounderStartup[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ startups: VerifiedFounderStartup[] }>('/v1/startups')
      .then((res) => setStartups(res.startups || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] text-[var(--text-ink)] flex flex-col">
      {/* Top Pill Header */}
      <header className="sticky top-0 z-30 bg-[var(--bg-ivory)]/90 backdrop-blur-md border-b border-[var(--border-subtle)] px-4 sm:px-8 py-3.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="ks-btn-secondary min-h-[36px] px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </Link>
            <Link href="/" className="flex items-center gap-2 font-display font-bold text-base lowercase">
              <Sprout className="w-4 h-4 text-[#164C39] dark:text-[#DDF792]" /> karyasprout
            </Link>
          </div>
          <div className="flex items-center gap-2.5">
            <Link href="/student/discover" className="ks-btn-primary min-h-[36px] px-4 py-1.5 text-xs">
              Explore Roles
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-8 py-8 space-y-8">
        {/* Hero: About the Founder & Why KaryaSprout Exists */}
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
                Founder&apos;s Note &amp; Vision
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--text-ink)] leading-tight">
                Built so talented Indian builders meet real startup founders — without spam, ghosting, or fees.
              </h1>
              <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                Students across India spend months applying to hundreds of internship portals only to get automated
                rejections or pay-to-apply scams, while fast-moving startup founders struggle to find hands-on builders
                who actually ship.
              </p>
              <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                <strong className="text-[var(--text-ink)]">KaryaSprout</strong> was founded to flip that experience:
                every candidate leads with real proof of work and a transparent 0–100 Builder Readiness Score, every
                company undergoes automated domain &amp; anti-scam verification, and founders connect directly through
                live Office Hours, real-time inbox threads, and formal INR offer letters.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link href="/student/office-hours" className="ks-btn-primary text-xs min-h-[42px] px-5">
                  <CalendarClock className="w-4 h-4" /> Join Founder Office Hours
                </Link>
                <a
                  href={ADMIN_PORTAL_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="ks-btn-secondary text-xs min-h-[42px] px-5"
                >
                  Hiring as a Founder? Open Partner Portal <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Core Founder Principles */}
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[var(--text-ink)]">The Founder&apos;s Pledge</h2>
            <p className="text-sm text-[var(--text-muted)]">
              Four non-negotiable standards built into every microservice and screen of KaryaSprout.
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

        {/* Live Verified Startup Founders Hiring on KaryaSprout */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold text-[var(--text-ink)] flex items-center gap-2">
                <Award className="w-5 h-5 text-[#164C39] dark:text-[#DDF792]" />
                Verified Founders Hiring Live
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Real, domain-verified startup founders actively hiring builders on KaryaSprout.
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
                Founders who register and complete automated verification in the Partner Portal appear here live.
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
                    <Link
                      href={`/startups/${st.slug}`}
                      className="inline-flex items-center gap-1 font-bold text-[#164C39] dark:text-[#DDF792] hover:underline"
                    >
                      <Briefcase className="w-3.5 h-3.5" /> View Startup &amp; Roles →
                    </Link>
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

