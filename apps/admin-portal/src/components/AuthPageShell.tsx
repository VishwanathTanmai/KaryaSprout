'use client';

import React from 'react';
import Link from 'next/link';
import { Sprout, ArrowLeft } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';

export function AuthPageShell({
  badge,
  title,
  subtitle,
  backHref = '/',
  backLabel = 'Back to Partner Portal',
  maxWidth = 'max-w-[460px]',
  children,
}: {
  badge?: string;
  title: string;
  subtitle?: string;
  backHref?: string;
  backLabel?: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#F8F6EF] text-[#1C2720] flex flex-col overflow-x-hidden">
      <header className="w-full bg-[#1C2720] text-white border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#DDF792] text-[#1C2720] flex items-center justify-center shrink-0">
              <Sprout className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="font-display font-bold text-lg leading-none truncate">karyasprout</div>
              <div className="text-[10px] text-[#DDF792]/80 truncate">Admin & Partner Console</div>
            </div>
          </Link>
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#DDF792] hover:underline shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{backLabel}</span>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-10">
        <div className={`w-full ${maxWidth} ks-card p-6 sm:p-8 overflow-hidden`}>
          {badge && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DDF792]/70 text-[#164C39] text-[11px] font-bold uppercase tracking-wider mb-3 max-w-full">
              <span className="truncate">{badge}</span>
            </div>
          )}
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C2720] leading-tight break-words">
            {title}
          </h1>
          {subtitle && (
            <p className="text-sm text-[#1C2720]/70 mt-1.5 leading-relaxed break-words">{subtitle}</p>
          )}
          <div className="mt-6 min-w-0">{children}</div>
        </div>
      </main>

      <footer className="py-5 text-center text-xs text-[#1C2720]/55 px-4">
        Secured by KaryaSprout Account Protection
      </footer>
    </div>
  );
}

