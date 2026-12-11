'use client';

import React from 'react';
import Link from 'next/link';
import { Sprout, Cookie, ShieldCheck, Droplets } from 'lucide-react';
import { ADMIN_PORTAL_URL } from '@/lib/api';
import { openInSystemBrowser } from '@/lib/native';

export function SiteFooter() {
  const openCookieSettings = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('ks:open-cookie-settings'));
    }
  };

  const replaySplash = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('ks:replay-splash'));
    }
  };

  return (
    <footer className="border-t border-[var(--border-subtle)] mt-10 py-7 px-4 sm:px-8">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--text-muted)]">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
          <span className="inline-flex items-center gap-1.5 font-display font-bold text-sm lowercase text-[var(--text-ink)]">
            <Sprout className="w-4 h-4 text-[#164C39] dark:text-[#DDF792]" /> karyasprout
          </span>
          <span>·</span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#164C39] dark:text-[#DDF792]" />
            Always Free for Students
          </span>
          <span>· © {new Date().getFullYear()} KaryaSprout</span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-5 font-medium">
          <Link href="/about-founder" className="hover:text-[var(--text-ink)] hover:underline">
            About Founder
          </Link>
          <Link href="/legal/terms" className="hover:text-[var(--text-ink)] hover:underline">
            Terms &amp; Conditions
          </Link>
          <Link href="/legal/privacy" className="hover:text-[var(--text-ink)] hover:underline">
            Privacy Policy
          </Link>
          <button
            type="button"
            onClick={openCookieSettings}
            className="inline-flex items-center gap-1 hover:text-[var(--text-ink)] hover:underline cursor-pointer"
          >
            <Cookie className="w-3.5 h-3.5" /> Cookie Settings
          </button>
          <button
            type="button"
            onClick={replaySplash}
            className="inline-flex items-center gap-1 hover:text-[var(--text-ink)] hover:underline cursor-pointer"
          >
            <Droplets className="w-3.5 h-3.5" /> Replay Intro
          </button>
          <a
            href={ADMIN_PORTAL_URL}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => openInSystemBrowser(ADMIN_PORTAL_URL, e)}
            className="hover:text-[var(--text-ink)] hover:underline"
          >
            Founder &amp; Partner Portal
          </a>
        </div>
      </div>
    </footer>
  );
}

