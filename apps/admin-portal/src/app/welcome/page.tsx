'use client';

import React, { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  Building2,
  Briefcase,
  Clock,
  GraduationCap,
} from 'lucide-react';
import { sendEmailVerification } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { adminFetch } from '@/lib/api';
import { useAdminAuth } from '@/components/AdminAuthProvider';
import { AuthPageShell } from '@/components/AuthPageShell';

function AdminWelcomeContent() {
  const searchParams = useSearchParams();
  const isFreshSignup = searchParams.get('signup') === '1';
  const justVerified = searchParams.get('verified') === '1';
  const { actor, firebaseUser, loginWithToken } = useAdminAuth();

  const [emailVerified, setEmailVerified] = useState(Boolean(firebaseUser?.emailVerified));
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [notice, setNotice] = useState<string | null>(
    isFreshSignup
      ? 'A real Firebase verification link has been sent to your work email. Click it to verify your account in real time.'
      : null
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setEmailVerified(Boolean(firebaseUser?.emailVerified));
    if (!firebaseUser || firebaseUser.emailVerified) return;

    const checkNow = async () => {
      try {
        await auth.currentUser?.reload();
        if (auth.currentUser?.emailVerified) {
          setEmailVerified(true);
          setNotice('Work email verified! Syncing your workspace...');
          const idToken = await auth.currentUser.getIdToken(true);
          const res = await adminFetch<{ token: string }>('/v1/auth/firebase', {
            method: 'POST',
            body: JSON.stringify({ idToken, role: 'founder' }),
          });
          await loginWithToken(res.token);
        }
      } catch {
        // ignore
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
        url: `${window.location.origin}/welcome?verified=1`,
        handleCodeInApp: false,
      });
      setCooldown(60);
      setNotice(`Verification link re-sent to ${auth.currentUser.email}.`);
    } catch (err: any) {
      setError(err?.message || 'Unable to resend verification email.');
    } finally {
      setSending(false);
    }
  };

  const manualCheck = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const ok = Boolean(auth.currentUser.emailVerified);
    setEmailVerified(ok);
    if (ok) {
      const idToken = await auth.currentUser.getIdToken(true);
      const res = await adminFetch<{ token: string }>('/v1/auth/firebase', {
        method: 'POST',
        body: JSON.stringify({ idToken, role: 'founder' }),
      });
      await loginWithToken(res.token);
      setNotice('Email verified! Your partner workspace is ready.');
    } else {
      setNotice('Still awaiting email click — open the Firebase link in your inbox, then check again.');
    }
  };

  if (!actor && !firebaseUser) {
    return (
      <AuthPageShell
        badge="Partner Onboarding"
        title="Welcome to KaryaSprout Operations"
        subtitle="Sign in with Google or Email & Password to manage your startup, campus cohort, or admin console."
      >
        <Link href="/" className="ks-btn-primary w-full">
          Go to Partner Sign-In
        </Link>
      </AuthPageShell>
    );
  }

  const name = actor?.fullName || firebaseUser?.displayName || 'Partner';
  const email = actor?.email || firebaseUser?.email || '';
  const hasCampus = Boolean(actor?.memberships?.some((m) => m.orgType === 'college'));

  return (
    <AuthPageShell
      badge={emailVerified || justVerified ? 'Workspace Ready · Email Verified' : 'Verify Your Work Email'}
      title={`Welcome, ${name.split(' ')[0]}!`}
      subtitle="Your KaryaSprout partner workspace is verified and ready."
      maxWidth="max-w-[560px]"
    >
      <div className="space-y-5">
        {error && (
          <div className="p-3.5 rounded-xl bg-[#A6412C]/10 border border-[#A6412C]/25 text-xs text-[#A6412C] break-words">
            {error}
          </div>
        )}
        {notice && (
          <div className="p-3.5 rounded-xl bg-[#DDF792]/55 border border-[#164C39]/25 text-xs text-[#164C39] font-medium break-words">
            {notice}
          </div>
        )}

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
              <div className="text-sm font-bold">
                {emailVerified || justVerified ? 'Work Email Verified' : 'Check your work email inbox'}
              </div>
              <p className="text-xs text-[#1C2720]/75 mt-0.5 break-all">{email}</p>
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
              <button type="button" onClick={manualCheck} className="ks-btn-secondary text-xs">
                <RefreshCw className="w-3.5 h-3.5" /> I Clicked the Link
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {hasCampus ? (
            <Link
              href="/campus"
              className="p-4 rounded-2xl border border-[#164C39]/25 bg-[#DDF792]/40 hover:bg-[#DDF792]/70 transition-colors flex flex-col gap-1.5"
            >
              <GraduationCap className="w-5 h-5 text-[#164C39]" />
              <div className="font-display font-bold text-sm">Campus Cohorts</div>
              <div className="text-[11px] text-[#1C2720]/70">Manage invite codes</div>
            </Link>
          ) : (
            <>
              <Link
                href="/founder/company"
                className="p-4 rounded-2xl border border-[#1C2720]/10 bg-[#F8F6EF]/60 hover:border-[#164C39]/50 transition-colors flex flex-col gap-1.5"
              >
                <Building2 className="w-5 h-5 text-[#164C39]" />
                <div className="font-display font-bold text-sm">Verify Company</div>
                <div className="text-[11px] text-[#1C2720]/65">Domain & evidence</div>
              </Link>
              <Link
                href="/founder/roles"
                className="p-4 rounded-2xl border border-[#164C39]/25 bg-[#DDF792]/40 hover:bg-[#DDF792]/70 transition-colors flex flex-col gap-1.5"
              >
                <Briefcase className="w-5 h-5 text-[#164C39]" />
                <div className="font-display font-bold text-sm">Post a Role</div>
                <div className="text-[11px] text-[#1C2720]/75">Submit for audit</div>
              </Link>
            </>
          )}

          <Link
            href="/auth/two-factor"
            className="p-4 rounded-2xl border border-[#1C2720]/10 bg-[#F8F6EF]/60 hover:border-[#164C39]/50 transition-colors flex flex-col gap-1.5"
          >
            <ShieldCheck className="w-5 h-5 text-[#164C39]" />
            <div className="font-display font-bold text-sm">Enable 2FA</div>
            <div className="text-[11px] text-[#1C2720]/65">Email link or TOTP</div>
          </Link>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#164C39] font-medium pt-2 border-t border-[#1C2720]/10">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Protected &amp; synced with KaryaSprout</span>
        </div>
      </div>
    </AuthPageShell>
  );
}

export default function AdminWelcomePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8F6EF]" />}>
      <AdminWelcomeContent />
    </Suspense>
  );
}

