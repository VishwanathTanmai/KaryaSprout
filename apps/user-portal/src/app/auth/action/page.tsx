'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, AlertTriangle, Mail } from 'lucide-react';
import { applyActionCode, isSignInWithEmailLink, signInWithEmailLink } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { syncFirebaseUserDoc } from '@/lib/firestore-sync';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { AuthPageShell } from '@/components/AuthPageShell';

function ActionHandlerContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { loginWithToken } = useAuth();

  const [status, setStatus] = useState<'working' | 'need_email' | 'done' | 'error'>('working');
  const [message, setMessage] = useState('Processing your Firebase email link...');
  const [emailInput, setEmailInput] = useState('');

  const completeEmailLink = async (email: string) => {
    setStatus('working');
    setMessage('Completing Firebase email sign-in & syncing to Supabase...');
    try {
      const cred = await signInWithEmailLink(auth, email.trim(), window.location.href);
      window.localStorage.removeItem('ks_email_for_signin');
      await syncFirebaseUserDoc(cred.user, 'student').catch(() => {});
      const idToken = await cred.user.getIdToken(true);
      const ex = await apiFetch<{ token: string }>('/v1/auth/firebase', {
        method: 'POST',
        body: JSON.stringify({ idToken, role: 'student' }),
      });
      await loginWithToken(ex.token);
      // Confirm 2FA email-link state in Supabase too & notify any open 2FA tab
      await apiFetch('/v1/auth/2fa/email-link/confirm', {
        method: 'POST',
        body: JSON.stringify({ idToken }),
      }).catch(() => {});
      window.localStorage.setItem('ks_2fa_email_verified_at', String(Date.now()));
      setStatus('done');
      setMessage('Verified and signed in! Redirecting you to Welcome...');
      setTimeout(() => router.push('/welcome?verified=1'), 1200);
    } catch (err: any) {
      setStatus('error');
      setMessage(err?.message || 'This email link is invalid or expired.');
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
          setMessage('Your email has been verified! Redirecting...');
          setTimeout(() => router.push('/welcome?verified=1'), 1200);
        })
        .catch((err) => {
          setStatus('error');
          setMessage(err?.message || 'Verification link expired or already used.');
        });
      return;
    }

    if (isSignInWithEmailLink(auth, window.location.href)) {
      const saved = window.localStorage.getItem('ks_email_for_signin');
      if (saved) {
        completeEmailLink(saved);
      } else {
        setStatus('need_email');
        setMessage('Confirm the email address that received this Firebase sign-in link:');
      }
      return;
    }

    setStatus('error');
    setMessage('No valid Firebase email action parameters were found in this link.');
  }, []);

  return (
    <AuthPageShell badge="Email Verification" title="Email Verification">
      {status === 'working' && (
        <div className="py-6 text-center text-sm text-[#1C2720]/70 animate-pulse">{message}</div>
      )}

      {status === 'done' && (
        <div className="p-4 rounded-2xl bg-[#DDF792]/55 border border-[#164C39]/25 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-[#164C39] shrink-0 mt-0.5" />
          <div className="text-sm font-medium text-[#164C39]">{message}</div>
        </div>
      )}

      {status === 'need_email' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            completeEmailLink(emailInput);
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
              placeholder="you@college.ac.in"
              className="w-full min-w-0 min-h-[44px] pl-10 pr-4 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
            />
          </div>
          <button type="submit" className="ks-btn-primary w-full">
            Confirm & Complete Sign-In
          </button>
        </form>
      )}

      {status === 'error' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#A6412C]/10 border border-[#A6412C]/25 flex items-start gap-2.5 text-xs text-[#A6412C] break-words">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{message}</span>
          </div>
          <Link href="/" className="ks-btn-primary w-full">
            Back to Home
          </Link>
        </div>
      )}
    </AuthPageShell>
  );
}

export default function FirebaseActionPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8F6EF]" />}>
      <ActionHandlerContent />
    </Suspense>
  );
}

