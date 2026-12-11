'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Mail, ArrowRight, CheckCircle2 } from 'lucide-react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { authContinueOrigin } from '@/lib/native';
import { AuthPageShell } from '@/components/AuthPageShell';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const sendReset = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!email.trim() || busy || cooldown > 0) return;
    setBusy(true);
    setError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim(), {
        url: `${authContinueOrigin()}/auth/reset-password`,
        handleCodeInApp: false,
      });
      setSentTo(email.trim());
      setCooldown(60);
    } catch (err: any) {
      setError(err?.message || 'Unable to send password reset email.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthPageShell
      badge="Password Recovery"
      title="Forgot your password?"
      subtitle="Enter your registered email address and Firebase will immediately send you a secure password reset link."
    >
      {error && (
        <div className="mb-4 p-3.5 rounded-xl bg-[#A6412C]/10 border border-[#A6412C]/25 text-xs text-[#A6412C] break-words">
          {error}
        </div>
      )}

      {sentTo ? (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#DDF792]/50 border border-[#164C39]/25 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[#164C39]">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              Reset link sent to your email
            </div>
            <p className="text-xs text-[#1C2720]/80 leading-relaxed break-words">
              We sent a password reset link to <strong className="break-all">{sentTo}</strong>. Open your inbox (or spam folder) and click the link to choose a new password.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              disabled={busy || cooldown > 0}
              onClick={() => sendReset()}
              className="ks-btn-secondary flex-1 text-xs"
            >
              {cooldown > 0 ? `Resend available in ${cooldown}s` : 'Resend Reset Link'}
            </button>
            <Link href="/" className="ks-btn-primary flex-1 text-xs">
              Return to Sign In
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={sendReset} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#1C2720]/80 mb-1.5">Email address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#1C2720]/40 absolute left-3.5 top-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@college.ac.in"
                className="w-full min-w-0 min-h-[44px] pl-10 pr-4 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
              />
            </div>
          </div>

          <button type="submit" disabled={busy} className="ks-btn-primary w-full">
            {busy ? 'Sending Firebase reset link...' : 'Send Reset Link to Email'}
            <ArrowRight className="w-4 h-4" />
          </button>

          <p className="text-center text-xs text-[#1C2720]/65">
            Remembered your password?{' '}
            <Link href="/" className="font-semibold text-[#164C39] hover:underline">
              Back to Sign In
            </Link>
          </p>
        </form>
      )}
    </AuthPageShell>
  );
}

