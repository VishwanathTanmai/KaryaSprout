'use client';

import React, { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Lock, Eye, EyeOff, CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react';
import { verifyPasswordResetCode, confirmPasswordReset } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { AuthPageShell } from '@/components/AuthPageShell';

function AdminResetPasswordContent() {
  const searchParams = useSearchParams();
  const oobCode = searchParams.get('oobCode') || '';

  const [checking, setChecking] = useState(Boolean(oobCode));
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!oobCode) return;
    verifyPasswordResetCode(auth, oobCode)
      .then((email) => setAccountEmail(email))
      .catch((err) => setError(err?.message || 'This reset link is invalid or expired.'))
      .finally(() => setChecking(false));
  }, [oobCode]);

  const hasMinLen = password.length >= 8;
  const hasNumber = /\d/.test(password);
  const hasLetter = /[a-zA-Z]/.test(password);
  const matches = password.length > 0 && password === confirmPass;

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oobCode || password !== confirmPass) return;
    setBusy(true);
    setError(null);
    try {
      await confirmPasswordReset(auth, oobCode, password);
      setDone(true);
    } catch (err: any) {
      setError(err?.message || 'Unable to reset password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthPageShell
      badge="Set New Password"
      title={done ? 'Password updated!' : 'Reset your password'}
      subtitle={accountEmail ? `Enter a new password for ${accountEmail}.` : 'Open from your Firebase password reset email.'}
    >
      {done ? (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#DDF792]/55 border border-[#164C39]/25 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#164C39] shrink-0 mt-0.5" />
            <div className="text-xs text-[#1C2720]/85">Your password has been updated in Firebase Auth.</div>
          </div>
          <Link href="/" className="ks-btn-primary w-full">
            Sign In Now <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : !oobCode ? (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#F8F6EF] text-xs text-[#1C2720]/80">
            This page is opened from the password reset email sent by Firebase. Request a new link below if you need one.
          </div>
          <Link href="/auth/forgot-password" className="ks-btn-primary w-full">
            Request Password Reset Link
          </Link>
        </div>
      ) : checking ? (
        <div className="py-6 text-center text-sm text-[#1C2720]/65 animate-pulse">Verifying reset code...</div>
      ) : error && !accountEmail ? (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#A6412C]/10 border border-[#A6412C]/25 flex items-start gap-2 text-xs text-[#A6412C] break-words">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <Link href="/auth/forgot-password" className="ks-btn-primary w-full">
            Request Fresh Reset Link
          </Link>
        </div>
      ) : (
        <form onSubmit={handleReset} className="space-y-4">
          {error && <div className="p-3 rounded-xl bg-[#A6412C]/10 text-xs text-[#A6412C] break-words">{error}</div>}
          <div>
            <label className="block text-xs font-semibold mb-1">New password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#1C2720]/40 absolute left-3.5 top-3.5" />
              <input
                type={showPass ? 'text' : 'password'}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full min-w-0 min-h-[44px] pl-10 pr-11 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-2.5 top-2 w-8 h-8 rounded-lg hover:bg-[#1C2720]/5 flex items-center justify-center"
                aria-label="Toggle password visibility"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Confirm new password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#1C2720]/40 absolute left-3.5 top-3.5" />
              <input
                type={showPass ? 'text' : 'password'}
                required
                minLength={8}
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                placeholder="Re-enter password"
                className="w-full min-w-0 min-h-[44px] pl-10 pr-4 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5 p-3 rounded-xl bg-[#F8F6EF] text-[11px]">
            <span className={hasMinLen ? 'text-[#164C39] font-semibold' : 'text-[#1C2720]/50'}>{hasMinLen ? '✓' : '○'} 8+ chars</span>
            <span className={hasLetter ? 'text-[#164C39] font-semibold' : 'text-[#1C2720]/50'}>{hasLetter ? '✓' : '○'} Letter</span>
            <span className={hasNumber ? 'text-[#164C39] font-semibold' : 'text-[#1C2720]/50'}>{hasNumber ? '✓' : '○'} Number</span>
            <span className={matches ? 'text-[#164C39] font-semibold' : 'text-[#1C2720]/50'}>{matches ? '✓' : '○'} Matches</span>
          </div>
          <button type="submit" disabled={busy || !hasMinLen || !matches} className="ks-btn-primary w-full">
            {busy ? 'Saving...' : 'Save New Password'}
          </button>
        </form>
      )}
    </AuthPageShell>
  );
}

export default function AdminResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8F6EF]" />}>
      <AdminResetPasswordContent />
    </Suspense>
  );
}

