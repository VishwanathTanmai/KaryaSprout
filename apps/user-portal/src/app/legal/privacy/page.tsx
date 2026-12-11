'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck, Sprout, Cookie } from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import { SiteFooter } from '@/components/SiteFooter';

export default function PrivacyPage() {
  const openCookieSettings = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('ks:open-cookie-settings'));
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] text-[var(--text-ink)] flex flex-col">
      <header className="sticky top-0 z-30 bg-[var(--bg-ivory)]/90 backdrop-blur-md border-b border-[var(--border-subtle)] px-4 sm:px-8 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="ks-btn-secondary min-h-[36px] px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </Link>
            <div className="flex items-center gap-2 font-display font-bold text-base lowercase">
              <Sprout className="w-4 h-4 text-[#164C39] dark:text-[#DDF792]" /> karyasprout
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-8 py-8 space-y-6">
        <div className="ks-card p-6 sm:p-8 space-y-6">
          <div className="space-y-2 border-b border-[var(--border-subtle)] pb-5">
            <span className="ks-badge-lime inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5" /> Data Privacy &amp; Cookies
            </span>
            <h1 className="font-display text-3xl font-bold text-[var(--text-ink)]">Privacy Policy</h1>
            <p className="text-xs text-[var(--text-muted)]">
              Effective Date: December 2026 · Aligned with India&apos;s Digital Personal Data Protection (DPDP) Act
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-[var(--text-ink)]">1. Information We Collect</h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              We collect only what is needed to run verified startup hiring: account identity via Firebase
              Authentication (email, name, Google sign-in profile), organization verification metadata (website, company
              logo, LinkedIn URL), candidate resumes, application answers, interview invites, offer letters, and
              in-app messages stored in Supabase PostgreSQL and Cloud Firestore.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-[var(--text-ink)]">2. Resume &amp; Leaderboard Privacy</h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Uploaded resumes are parsed to compute your Builder Readiness Score and are shared only with startups you
              explicitly apply to. Public leaderboard entries exclude private email addresses and phone numbers, and you
              may unpublish your entry at any time.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-[var(--text-ink)]">3. Site Cookies &amp; Local Storage</h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              KaryaSprout uses essential cookies and browser storage for authentication tokens, 2FA verification state,
              light/dark theme preferences, and cookie consent choices. We never sell personal data or run third-party
              ad tracking pixels.
            </p>
            <button
              type="button"
              onClick={openCookieSettings}
              className="ks-btn-secondary min-h-[38px] px-4 py-1.5 text-xs mt-1"
            >
              <Cookie className="w-3.5 h-3.5" /> Manage Cookie Preferences
            </button>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-[var(--text-ink)]">4. Your Rights &amp; Data Control</h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              You can update your profile, avatar, company logo, resume visibility, or revoke Office Hours RSVPs
              directly from your workspace at any time.
            </p>
          </section>

          <div className="p-4 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] flex items-center justify-between flex-wrap gap-3 text-xs">
            <span className="font-medium text-[var(--text-ink)]">Looking for our platform rules?</span>
            <Link href="/legal/terms" className="font-bold text-[#164C39] dark:text-[#DDF792] hover:underline">
              Read Terms &amp; Conditions →
            </Link>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

