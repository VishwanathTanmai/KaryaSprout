'use client';

import React, { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Lock, Eye, EyeOff, CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react';
import { verifyPasswordResetCode, confirmPasswordReset } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { AuthPageShell } from '@/components/AuthPageShell';

function ResetPasswordContent() {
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
      .catch((err) => setError(err?.message || 'This reset link is invalid or has expired.'))
      .finally(() => setChecking(false));
  }, [oobCode]);

  const hasMinLen = password.length >= 8;
  const hasNumber = /\d/.test(password);
  const hasLetter = /[a-zA-Z]/.test(password);
  const matches = password.length > 0 && password === confirmPass;

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oobCode) return;
    if (password !== confirmPass) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await confirmPasswordReset(auth, oobCode, password);
      setDone(true);
    } catch (err: any) {
      setError(err?.message || 'Failed to reset password. Request a fresh link.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthPageShell
      badge="Set New Password"
      title={done ? 'Password updated!' : 'Reset your password'}
      subtitle={
        accountEmail
          ? `Choose a strong new password for ${accountEmail}.`
          : 'Confirm your Firebase email reset code to set a new password.'
      }
    >
      {done ? (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#DDF792]/55 border border-[#164C39]/25 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#164C39] shrink-0 mt-0.5" />
            <div className="text-xs text-[#1C2720]/85 leading-relaxed">
              Your Firebase password has been updated. You can now sign in with your new credentials.
            </div>
          </div>
          <Link href="/" className="ks-btn-primary w-full">
            Go to Sign In <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : !oobCode ? (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#F8F6EF] border border-[#1C2720]/10 text-xs text-[#1C2720]/80 leading-relaxed">
            Open this page from the password reset link sent to your email inbox by Firebase, or request a new reset link below.
          </div>
          <Link href="/auth/forgot-password" className="ks-btn-primary w-full">
            Request Password Reset Link
          </Link>
        </div>
      ) : checking ? (
        <div className="py-8 text-center text-sm text-[#1C2720]/65 animate-pulse">
          Verifying your Firebase reset link...
        </div>
      ) : error && !accountEmail ? (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#A6412C]/10 border border-[#A6412C]/25 flex items-start gap-2.5 text-xs text-[#A6412C] break-words">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <Link href="/auth/forgot-password" className="ks-btn-primary w-full">
            Request a Fresh Reset Link
          </Link>
        </div>
      ) : (
        <form onSubmit={handleReset} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-[#A6412C]/10 border border-[#A6412C]/25 text-xs text-[#A6412C] break-words">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#1C2720]/80 mb-1">New password</label>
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
                className="absolute right-2.5 top-2 w-8 h-8 rounded-lg hover:bg-[#1C2720]/5 flex items-center justify-center text-[#1C2720]/60"
                aria-label="Toggle password visibility"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1C2720]/80 mb-1">Confirm new password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#1C2720]/40 absolute left-3.5 top-3.5" />
              <input
                type={showPass ? 'text' : 'password'}
                required
                minLength={8}
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                placeholder="Re-enter your new password"
                className="w-full min-w-0 min-h-[44px] pl-10 pr-4 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
              />
            </div>
          </div>

          {/* Password Checklist */}
          <div className="grid grid-cols-2 gap-1.5 p-3 rounded-xl bg-[#F8F6EF] text-[11px]">
            <span className={hasMinLen ? 'text-[#164C39] font-semibold' : 'text-[#1C2720]/50'}>
              {hasMinLen ? '✓' : '○'} 8+ characters
            </span>
            <span className={hasLetter ? 'text-[#164C39] font-semibold' : 'text-[#1C2720]/50'}>
              {hasLetter ? '✓' : '○'} Contains a letter
            </span>
            <span className={hasNumber ? 'text-[#164C39] font-semibold' : 'text-[#1C2720]/50'}>
              {hasNumber ? '✓' : '○'} Contains a number
            </span>
            <span className={matches ? 'text-[#164C39] font-semibold' : 'text-[#1C2720]/50'}>
              {matches ? '✓' : '○'} Passwords match
            </span>
          </div>

          <button type="submit" disabled={busy || !hasMinLen || !matches} className="ks-btn-primary w-full">
            {busy ? 'Updating password...' : 'Save New Password'}
          </button>
        </form>
      )}
    </AuthPageShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8F6EF]" />}>
      <ResetPasswordContent />
    </Suspense>
  );
}

