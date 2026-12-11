'use client';

import React, { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  Compass,
  UserCheck,
  Clock,
  Sparkles,
} from 'lucide-react';
import { sendEmailVerification } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { apiFetch } from '@/lib/api';
import { authContinueOrigin } from '@/lib/native';
import { useAuth } from '@/components/AuthProvider';
import { AuthPageShell } from '@/components/AuthPageShell';

function WelcomeContent() {
  const searchParams = useSearchParams();
  const isFreshSignup = searchParams.get('signup') === '1';
  const justVerified = searchParams.get('verified') === '1';
  const { actor, firebaseUser, openAuthModal, loginWithToken } = useAuth();

  const [emailVerified, setEmailVerified] = useState(Boolean(firebaseUser?.emailVerified));
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [notice, setNotice] = useState<string | null>(
    isFreshSignup
      ? 'We just sent a real Firebase verification link to your inbox. Click it to verify your email in real time.'
      : null
  );
  const [error, setError] = useState<string | null>(null);

  // Real-time verification polling while user opens their email inbox
  useEffect(() => {
    setEmailVerified(Boolean(firebaseUser?.emailVerified));
    if (!firebaseUser || firebaseUser.emailVerified) return;

    const checkNow = async () => {
      try {
        await auth.currentUser?.reload();
        if (auth.currentUser?.emailVerified) {
          setEmailVerified(true);
          setNotice('Email verified! Syncing your KaryaSprout account...');
          const idToken = await auth.currentUser.getIdToken(true);
          const res = await apiFetch<{ token: string }>('/v1/auth/firebase', {
            method: 'POST',
            body: JSON.stringify({ idToken, role: 'student' }),
          });
          await loginWithToken(res.token);
        }
      } catch {
        // ignore transient poll errors
      }
    };

    const timer = setInterval(checkNow, 4000);
    window.addEventListener('focus', checkNow);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', checkNow);
    };
  }, [firebaseUser, loginWithToken]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const resendVerification = async () => {
    if (!auth.currentUser || sending || cooldown > 0) return;
    setSending(true);
    setError(null);
    try {
      await sendEmailVerification(auth.currentUser, {
        url: `${authContinueOrigin()}/welcome?verified=1`,
        handleCodeInApp: false,
      });
      setCooldown(60);
      setNotice(`Verification link re-sent to ${auth.currentUser.email}. Check your inbox or spam folder.`);
    } catch (err: any) {
      setError(err?.message || 'Unable to resend verification email right now.');
    } finally {
      setSending(false);
    }
  };

  const manualRefreshStatus = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const verified = Boolean(auth.currentUser.emailVerified);
    setEmailVerified(verified);
    if (verified) {
      const idToken = await auth.currentUser.getIdToken(true);
      const res = await apiFetch<{ token: string }>('/v1/auth/firebase', {
        method: 'POST',
        body: JSON.stringify({ idToken, role: 'student' }),
      });
      await loginWithToken(res.token);
      setNotice('Verified! Your KaryaSprout account is ready.');
    } else {
      setNotice('Not verified yet — click the link in your email inbox, then check again.');
    }
  };

  if (!actor && !firebaseUser) {
    return (
      <AuthPageShell
        badge="Welcome to KaryaSprout"
        title="Show what you can build."
        subtitle="Sign in with Google or create your account with Email & Password to get started."
      >
        <div className="space-y-3">
          <button type="button" onClick={openAuthModal} className="ks-btn-primary w-full">
            Sign In / Create Account
          </button>
          <Link href="/auth/forgot-password" className="ks-btn-secondary w-full">
            Forgot Password?
          </Link>
        </div>
      </AuthPageShell>
    );
  }

  const displayName = actor?.fullName || firebaseUser?.displayName || 'Builder';
  const email = actor?.email || firebaseUser?.email || '';

  return (
    <AuthPageShell
      badge={emailVerified || justVerified ? 'Account Ready · Email Verified' : 'Action Required · Verify Email'}
      title={`Welcome to KaryaSprout, ${displayName.split(' ')[0]}!`}
      subtitle="Your KaryaSprout builder account is verified and ready."
      maxWidth="max-w-[560px]"
    >
      <div className="space-y-5">
        {error && (
          <div className="p-3.5 rounded-xl bg-[#A6412C]/10 border border-[#A6412C]/25 text-xs text-[#A6412C] break-words">
            {error}
          </div>
        )}
        {notice && (
          <div className="p-3.5 rounded-xl bg-[#DDF792]/55 border border-[#164C39]/20 text-xs text-[#164C39] font-medium break-words">
            {notice}
          </div>
        )}

        {/* Email Verification Live Card */}
        <div
          className={`p-4 rounded-2xl border ${
            emailVerified || justVerified
              ? 'bg-[#164C39]/5 border-[#164C39]/25'
              : 'bg-amber-50/80 border-amber-300/70'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                emailVerified || justVerified
                  ? 'bg-[#164C39] text-[#DDF792]'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {emailVerified || justVerified ? <MailCheck className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-[#1C2720]">
                {emailVerified || justVerified ? 'Email Address Verified' : 'Check your email inbox'}
              </div>
              <p className="text-xs text-[#1C2720]/75 mt-0.5 break-all">{email}</p>
              {!emailVerified && !justVerified && (
                <p className="text-xs text-[#1C2720]/70 mt-1.5 leading-relaxed">
                  Open the Firebase verification email we sent and click the link. This page checks automatically in real time.
                </p>
              )}
            </div>
          </div>

          {!emailVerified && !justVerified && (
            <div className="flex flex-wrap gap-2 mt-4">
              <button
                type="button"
                disabled={sending || cooldown > 0}
                onClick={resendVerification}
                className="ks-btn-primary text-xs flex-1 min-w-[150px]"
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : sending ? 'Sending...' : 'Resend Firebase Link'}
              </button>
              <button
                type="button"
                onClick={manualRefreshStatus}
                className="ks-btn-secondary text-xs"
              >
                <RefreshCw className="w-3.5 h-3.5" /> I Clicked the Link
              </button>
            </div>
          )}
        </div>

        {/* Next Steps Grid */}
        <div className="space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-[#1C2720]/55 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#164C39]" /> Recommended Next Steps
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Link
              href="/student/profile"
              className="p-4 rounded-2xl border border-[#1C2720]/10 bg-[#F8F6EF]/60 hover:border-[#164C39]/50 transition-colors flex flex-col gap-1.5"
            >
              <UserCheck className="w-5 h-5 text-[#164C39]" />
              <div className="font-display font-bold text-sm">Add Proof Cards</div>
              <div className="text-[11px] text-[#1C2720]/65">Link shipped repos or demos</div>
            </Link>

            <Link
              href="/auth/two-factor"
              className="p-4 rounded-2xl border border-[#1C2720]/10 bg-[#F8F6EF]/60 hover:border-[#164C39]/50 transition-colors flex flex-col gap-1.5"
            >
              <ShieldCheck className="w-5 h-5 text-[#164C39]" />
              <div className="font-display font-bold text-sm">Enable 2FA</div>
              <div className="text-[11px] text-[#1C2720]/65">Email link or 6-digit OTP</div>
            </Link>

            <Link
              href="/student/discover"
              className="p-4 rounded-2xl border border-[#164C39]/25 bg-[#DDF792]/40 hover:bg-[#DDF792]/70 transition-colors flex flex-col gap-1.5"
            >
              <Compass className="w-5 h-5 text-[#164C39]" />
              <div className="font-display font-bold text-sm">Discover Roles</div>
              <div className="text-[11px] text-[#1C2720]/75">Browse verified startups</div>
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#164C39] font-medium pt-2 border-t border-[#1C2720]/10">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Protected &amp; synced with KaryaSprout</span>
        </div>
      </div>
    </AuthPageShell>
  );
}

export default function WelcomePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8F6EF]" />}>
      <WelcomeContent />
    </Suspense>
  );
}

