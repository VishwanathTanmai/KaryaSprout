'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, AlertTriangle, Mail } from 'lucide-react';
import { applyActionCode, isSignInWithEmailLink, signInWithEmailLink } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { syncAdminPortalUserDoc } from '@/lib/firestore-sync';
import { adminFetch } from '@/lib/api';
import { useAdminAuth } from '@/components/AdminAuthProvider';
import { AuthPageShell } from '@/components/AuthPageShell';

function AdminActionContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { loginWithToken } = useAdminAuth();
  const [status, setStatus] = useState<'working' | 'need_email' | 'done' | 'error'>('working');
  const [message, setMessage] = useState('Processing your Firebase email link...');
  const [emailInput, setEmailInput] = useState('');

  const completeLink = async (email: string) => {
    setStatus('working');
    setMessage('Verifying Firebase email link & syncing to Supabase...');
    try {
      const cred = await signInWithEmailLink(auth, email.trim(), window.location.href);
      window.localStorage.removeItem('ks_admin_email_for_signin');
      await syncAdminPortalUserDoc(cred.user, 'founder').catch(() => {});
      const idToken = await cred.user.getIdToken(true);
      const ex = await adminFetch<{ token: string }>('/v1/auth/firebase', {
        method: 'POST',
        body: JSON.stringify({ idToken, role: 'founder' }),
      });
      await loginWithToken(ex.token);
      await adminFetch('/v1/auth/2fa/email-link/confirm', {
        method: 'POST',
        body: JSON.stringify({ idToken }),
      }).catch(() => {});
      window.localStorage.setItem('ks_admin_2fa_verified_at', String(Date.now()));
      setStatus('done');
      setMessage('Email verified! Redirecting to Welcome...');
      setTimeout(() => router.push('/welcome?verified=1'), 1200);
    } catch (err: any) {
      setStatus('error');
      setMessage(err?.message || 'Link invalid or expired.');
    }
  };

  useEffect(() => {
    const mode = searchParams.get('mode');
    const oobCode = searchParams.get('oobCode');
    if (mode === 'resetPassword' && oobCode) {
      router.replace(`/auth/reset-password?oobCode=${encodeURIComponent(oobCode)}`);
      return;
    }
    if (mode === 'verifyEmail' && oobCode) {
      applyActionCode(auth, oobCode)
        .then(async () => {
          await auth.currentUser?.reload();
          setStatus('done');
          setMessage('Email verified! Redirecting...');
          setTimeout(() => router.push('/welcome?verified=1'), 1200);
        })
        .catch((err) => {
          setStatus('error');
          setMessage(err?.message || 'Verification link expired.');
        });
      return;
    }
    if (isSignInWithEmailLink(auth, window.location.href)) {
      const saved = window.localStorage.getItem('ks_admin_email_for_signin');
      if (saved) completeLink(saved);
      else {
        setStatus('need_email');
        setMessage('Confirm your work email address to finish sign-in:');
      }
      return;
    }
    setStatus('error');
    setMessage('Invalid Firebase action link.');
  }, []);

  return (
    <AuthPageShell badge="Email Verification" title="Email Verification">
      {status === 'working' && <div className="py-6 text-center text-sm text-[#1C2720]/70 animate-pulse">{message}</div>}
      {status === 'done' && (
        <div className="p-4 rounded-2xl bg-[#DDF792]/55 border border-[#164C39]/25 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-[#164C39] shrink-0" />
          <span className="text-sm font-medium text-[#164C39]">{message}</span>
        </div>
      )}
      {status === 'need_email' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            completeLink(emailInput);
          }}
          className="space-y-3"
        >
          <p className="text-xs text-[#1C2720]/75">{message}</p>
          <div className="relative">
            <Mail className="w-4 h-4 text-[#1C2720]/40 absolute left-3.5 top-3.5" />
            <input
              type="email"
              required
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="you@organization.in"
              className="w-full min-w-0 min-h-[44px] pl-10 pr-4 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
            />
          </div>
          <button type="submit" className="ks-btn-primary w-full">
            Confirm & Sign In
          </button>
        </form>
      )}
      {status === 'error' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#A6412C]/10 border border-[#A6412C]/25 flex items-start gap-2 text-xs text-[#A6412C] break-words">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{message}</span>
          </div>
          <Link href="/" className="ks-btn-primary w-full">
            Back to Sign In
          </Link>
        </div>
      )}
    </AuthPageShell>
  );
}

export default function AdminActionPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8F6EF]" />}>
      <AdminActionContent />
    </Suspense>
  );
}

