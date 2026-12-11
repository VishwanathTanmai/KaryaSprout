'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, FileText, Sprout, ShieldCheck } from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import { SiteFooter } from '@/components/SiteFooter';

export default function TermsPage() {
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
              <FileText className="w-3.5 h-3.5" /> Legal &amp; Marketplace Rules
            </span>
            <h1 className="font-display text-3xl font-bold text-[var(--text-ink)]">Terms &amp; Conditions</h1>
            <p className="text-xs text-[var(--text-muted)]">
              Effective Date: December 2026 · Applies to KaryaSprout Candidate &amp; Founder/Partner Portals
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-[var(--text-ink)]">1. Zero-Fee Hiring Guarantee</h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              KaryaSprout is strictly free for students and job seekers. Startups, recruiters, and partner organizations
              are prohibited from requesting registration fees, training fees, security deposits, or unpaid test work
              disguised as internships. Violations result in immediate listing removal and organization suspension.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-[var(--text-ink)]">2. Organization &amp; Identity Verification</h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Founders, recruiters, and campus coordinators must provide accurate organization details, an active website
              domain, and a verifiable professional profile. KaryaSprout runs automated website, DNS, and anti-scam
              checks before enabling live publishing.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-[var(--text-ink)]">3. Applications, Interviews &amp; Offer Letters</h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Candidates own their resumes, portfolios, and proof-of-work submissions. Founders and recruiters agree to
              issue transparent compensation terms (in INR) and authentic offer letters—whether generated with a company
              logo or uploaded directly—and to communicate professionally inside real-time application threads and
              Founder Office Hours.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-[var(--text-ink)]">4. Acceptable Conduct &amp; Public Leaderboard</h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Publishing your Builder Readiness Score to the public leaderboard is optional and revocable at any time.
              Harassment, spam, fabricated credentials, or scraping user data without consent is strictly prohibited.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-[var(--text-ink)]">5. Account Security &amp; Termination</h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              You are responsible for maintaining the security of your Firebase Auth credentials and optional two-factor
              authentication. KaryaSprout may suspend accounts that violate marketplace safety policies or applicable
              Indian law.
            </p>
          </section>

          <div className="p-4 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] flex items-center justify-between flex-wrap gap-3 text-xs">
            <span className="inline-flex items-center gap-2 font-medium text-[var(--text-ink)]">
              <ShieldCheck className="w-4 h-4 text-[#164C39] dark:text-[#DDF792]" />
              Also review how we handle your data and cookies:
            </span>
            <Link href="/legal/privacy" className="font-bold text-[#164C39] dark:text-[#DDF792] hover:underline">
              Read Privacy Policy →
            </Link>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

