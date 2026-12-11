'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Cookie, ShieldCheck, SlidersHorizontal, Check } from 'lucide-react';

const STORAGE_KEY = 'ks_cookie_consent_v1';

interface CookiePrefs {
  essential: true;
  preferences: boolean;
  analytics: boolean;
  status: 'accepted_all' | 'essential_only' | 'custom';
  savedAt: string;
}

function readConsent(): CookiePrefs | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as CookiePrefs;
    if (document.cookie.includes('ks_cookie_consent=')) {
      return {
        essential: true,
        preferences: true,
        analytics: false,
        status: 'essential_only',
        savedAt: new Date().toISOString(),
      };
    }
  } catch {
    // ignore
  }
  return null;
}

function writeConsent(prefs: CookiePrefs) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    document.cookie = `ks_cookie_consent=${prefs.status}; Max-Age=31536000; Path=/; SameSite=Lax`;
  } catch {
    // ignore
  }
}

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [preferences, setPreferences] = useState(true);
  const [analytics, setAnalytics] = useState(true);

  useEffect(() => {
    const existing = readConsent();
    if (!existing) {
      setVisible(true);
    } else {
      setPreferences(existing.preferences);
      setAnalytics(existing.analytics);
    }

    const onOpenSettings = () => {
      const current = readConsent();
      if (current) {
        setPreferences(current.preferences);
        setAnalytics(current.analytics);
      }
      setShowCustomize(true);
      setVisible(true);
    };

    window.addEventListener('ks:open-cookie-settings', onOpenSettings);
    return () => window.removeEventListener('ks:open-cookie-settings', onOpenSettings);
  }, []);

  if (!visible) return null;

  const save = (status: CookiePrefs['status'], nextPrefs: boolean, nextAnalytics: boolean) => {
    writeConsent({
      essential: true,
      preferences: nextPrefs,
      analytics: nextAnalytics,
      status,
      savedAt: new Date().toISOString(),
    });
    setVisible(false);
    setShowCustomize(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Site Cookie Preferences"
      className="fixed bottom-4 inset-x-4 z-50 flex justify-center pointer-events-none"
    >
      <div className="pointer-events-auto w-full max-w-3xl rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl ks-badge-lime flex items-center justify-center shrink-0">
              <Cookie className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-bold text-[var(--text-ink)]">
                  We use cookies to power KaryaSprout
                </h2>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--surface-muted)] text-[var(--text-muted)]">
                  <ShieldCheck className="w-3 h-3 text-[#164C39] dark:text-[#DDF792]" /> Zero Ad Trackers
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                Essential cookies keep your KaryaSprout session secure, remember your light/dark theme, and
                enable real-time inbox and office hours updates. Read our{' '}
                <Link href="/legal/privacy" className="font-semibold underline text-[var(--text-ink)]">
                  Privacy Policy
                </Link>{' '}
                and{' '}
                <Link href="/legal/terms" className="font-semibold underline text-[var(--text-ink)]">
                  Terms &amp; Conditions
                </Link>
                .
              </p>
            </div>
          </div>
        </div>

        {showCustomize && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-[var(--border-subtle)] text-xs">
            <div className="p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)]">
              <div className="flex items-center justify-between font-bold text-[var(--text-ink)]">
                <span>Essential Auth</span>
                <span className="text-[10px] uppercase text-[#164C39] dark:text-[#DDF792]">Always On</span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] mt-1">
                Required for login security, 2FA, and live application sync.
              </p>
            </div>

            <label className="p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] cursor-pointer">
              <div className="flex items-center justify-between font-bold text-[var(--text-ink)]">
                <span>Preferences</span>
                <input
                  type="checkbox"
                  checked={preferences}
                  onChange={(e) => setPreferences(e.target.checked)}
                  className="accent-[#164C39] w-4 h-4"
                />
              </div>
              <p className="text-[11px] text-[var(--text-muted)] mt-1">
                Saves dark/light theme, 3D avatar style, and search filters.
              </p>
            </label>

            <label className="p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] cursor-pointer">
              <div className="flex items-center justify-between font-bold text-[var(--text-ink)]">
                <span>Product Insights</span>
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={(e) => setAnalytics(e.target.checked)}
                  className="accent-[#164C39] w-4 h-4"
                />
              </div>
              <p className="text-[11px] text-[var(--text-muted)] mt-1">
                Helps improve resume scoring accuracy and internship matching.
              </p>
            </label>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={() => setShowCustomize((v) => !v)}
            className="ks-btn-secondary min-h-[38px] px-3.5 py-1.5 text-xs"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {showCustomize ? 'Hide Options' : 'Customize'}
          </button>

          <button
            type="button"
            onClick={() => save('essential_only', false, false)}
            className="ks-btn-secondary min-h-[38px] px-3.5 py-1.5 text-xs"
          >
            Essential Only
          </button>

          {showCustomize ? (
            <button
              type="button"
              onClick={() => save('custom', preferences, analytics)}
              className="ks-badge-lime min-h-[38px] px-4 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" /> Save Preferences
            </button>
          ) : (
            <button
              type="button"
              onClick={() => save('accepted_all', true, true)}
              className="ks-badge-lime min-h-[38px] px-4 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" /> Accept All Cookies
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

