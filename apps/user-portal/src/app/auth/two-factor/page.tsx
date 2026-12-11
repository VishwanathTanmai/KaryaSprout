'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  Mail,
  Smartphone,
  KeyRound,
  CheckCircle2,
  Copy,
  RefreshCw,
} from 'lucide-react';
import { sendEmailVerification, sendSignInLinkToEmail } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { apiFetch } from '@/lib/api';
import { authContinueOrigin } from '@/lib/native';
import { useAuth } from '@/components/AuthProvider';
import { AuthPageShell } from '@/components/AuthPageShell';
import { OtpInput } from '@/components/OtpInput';

export default function TwoFactorAuthPage() {
  const { actor, firebaseUser, openAuthModal, loginWithToken } = useAuth();
  const [tab, setTab] = useState<'firebase_link' | 'totp' | 'email_otp'>('firebase_link');
  const [status, setStatus] = useState<any>(null);
  const [totpSetup, setTotpSetup] = useState<{ secret: string; otpauthUri: string; qrDataUrl: string } | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    if (!actor) return;
    try {
      const s = await apiFetch('/v1/auth/2fa/status');
      setStatus(s);
    } catch {
      // handled
    }
  }, [actor]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // Listen in real time when another tab completes the Firebase Email Link
  useEffect(() => {
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === 'ks_2fa_email_verified_at') {
        loadStatus();
        setNotice('Two-factor verification completed!');
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [loadStatus]);

  const sendFirebaseEmail2FA = async () => {
    if (!actor || busy || cooldown > 0) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      // Try Firebase one-time Email Sign-In Link first; if passwordless link isn't toggled yet, send Email Verification link
      try {
        await sendSignInLinkToEmail(auth, actor.email, {
          url: `${authContinueOrigin()}/auth/action?mode=emailLink`,
          handleCodeInApp: true,
        });
        window.localStorage.setItem('ks_email_for_signin', actor.email);
        setNotice(`Real-time Firebase 2FA link sent to ${actor.email}. Click it in your inbox to verify this session.`);
      } catch (linkErr: any) {
        if (linkErr?.code === 'auth/operation-not-allowed' && auth.currentUser) {
          await sendEmailVerification(auth.currentUser, {
            url: `${authContinueOrigin()}/welcome?verified=1`,
            handleCodeInApp: false,
          });
          setNotice(
            `Firebase email verification link sent to ${actor.email}. Click the link in your inbox, then tap "Confirm Verification" below.`
          );
        } else {
          throw linkErr;
        }
      }
      setCooldown(60);
    } catch (err: any) {
      setError(err?.message || 'Unable to send Firebase email link.');
    } finally {
      setBusy(false);
    }
  };

  const confirmFirebaseEmailStatus = async () => {
    if (!auth.currentUser) return;
    setBusy(true);
    setError(null);
    try {
      await auth.currentUser.reload();
      const idToken = await auth.currentUser.getIdToken(true);
      const res = await apiFetch<{ token: string }>('/v1/auth/2fa/email-link/confirm', {
        method: 'POST',
        body: JSON.stringify({ idToken }),
      });
      await loginWithToken(res.token);
      await loadStatus();
      setNotice('Two-Factor Email Verification confirmed and saved!');
    } catch (err: any) {
      setError(err?.message || 'Click the link in your email inbox first.');
    } finally {
      setBusy(false);
    }
  };

  const startTotpSetup = async () => {
    setBusy(true);
    setError(null);
    try {
      const data = await apiFetch<{ secret: string; otpauthUri: string; qrDataUrl: string }>(
        '/v1/auth/2fa/totp/setup',
        { method: 'POST', body: JSON.stringify({}) }
      );
      setTotpSetup(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const verifyTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode.length !== 6) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ token: string }>('/v1/auth/2fa/totp/verify', {
        method: 'POST',
        body: JSON.stringify({ code: otpCode }),
      });
      await loginWithToken(res.token);
      setOtpCode('');
      await loadStatus();
      setNotice('Authenticator 2FA verified and enabled!');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const requestEmailOtp = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch('/v1/auth/2fa/email-otp/request', { method: 'POST', body: JSON.stringify({}) });
      setEmailOtpSent(true);
      setCooldown(60);
      setNotice(`6-digit OTP sent to ${actor?.email}. Expires in 10 minutes.`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const verifyEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode.length !== 6) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ token: string }>('/v1/auth/2fa/email-otp/verify', {
        method: 'POST',
        body: JSON.stringify({ code: otpCode }),
      });
      await loginWithToken(res.token);
      setOtpCode('');
      await loadStatus();
      setNotice('Email 6-digit OTP verified and 2FA enabled!');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!actor) {
    return (
      <AuthPageShell
        badge="Two-Factor Security"
        title="Two-Factor Authentication"
        subtitle="Sign in first to configure Firebase Email Link 2FA, Authenticator TOTP, or Email OTP."
      >
        <button type="button" onClick={openAuthModal} className="ks-btn-primary w-full">
          Sign In / Google
        </button>
      </AuthPageShell>
    );
  }

  return (
    <AuthPageShell
      badge="Two-Factor Security"
      title="Two-Factor Authentication"
      subtitle={`Protect ${actor.email} with a second verification step.`}
      backHref="/student/profile"
      backLabel="Back to Profile"
      maxWidth="max-w-[540px]"
    >
      <div className="space-y-5">
        {/* Live 2FA Status Banner */}
        {status && (
          <div className="p-3.5 rounded-2xl bg-[#F8F6EF] border border-[#1C2720]/10 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className={`w-4 h-4 shrink-0 ${status.twoFactorEnabled ? 'text-[#164C39]' : 'text-[#1C2720]/45'}`} />
              <span className="font-semibold truncate">
                {status.twoFactorEnabled
                  ? `2FA Active (${status.twoFactorMethod.replace('_', ' ')})`
                  : '2FA Not Enabled Yet'}
              </span>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full font-bold text-[11px] shrink-0 ${
                status.sessionMfaVerified
                  ? 'bg-[#DDF792] text-[#164C39]'
                  : 'bg-white border border-[#1C2720]/15 text-[#1C2720]/70'
              }`}
            >
              {status.sessionMfaVerified ? 'Session Verified' : 'Verify Session'}
            </span>
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-xl bg-[#A6412C]/10 border border-[#A6412C]/25 text-xs text-[#A6412C] break-words">
            {error}
          </div>
        )}
        {notice && (
          <div className="p-3.5 rounded-xl bg-[#DDF792]/55 border border-[#164C39]/25 text-xs text-[#164C39] font-medium flex items-start gap-2 break-words">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {/* Zero-Overflow 3-Method Selector */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#F8F6EF]">
          {[
            { id: 'firebase_link', label: 'Firebase Link', icon: Mail },
            { id: 'totp', label: 'Authenticator', icon: Smartphone },
            { id: 'email_otp', label: 'Email OTP', icon: KeyRound },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id as any);
                  setOtpCode('');
                  setError(null);
                  setNotice(null);
                }}
                className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-[11px] sm:text-xs font-bold transition-colors min-w-0 ${
                  tab === item.id ? 'bg-white text-[#164C39] shadow-xs' : 'text-[#1C2720]/65'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab 1: Real-time Firebase Email Link */}
        {tab === 'firebase_link' && (
          <div className="space-y-4">
            <p className="text-xs text-[#1C2720]/75 leading-relaxed">
              Firebase immediately sends a secure one-time verification link to <strong className="break-all">{actor.email}</strong>. Open your email and click the link to verify in real time.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                disabled={busy || cooldown > 0}
                onClick={sendFirebaseEmail2FA}
                className="ks-btn-primary flex-1 text-xs"
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : busy ? 'Sending...' : 'Send Firebase Verification Email'}
              </button>
              {firebaseUser && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={confirmFirebaseEmailStatus}
                  className="ks-btn-secondary text-xs"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Confirm Verification
                </button>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: RFC 6238 Authenticator App TOTP */}
        {tab === 'totp' && (
          <div className="space-y-4">
            {!totpSetup && !status?.totpEnrolled ? (
              <button type="button" disabled={busy} onClick={startTotpSetup} className="ks-btn-secondary w-full">
                Generate Authenticator QR Code
              </button>
            ) : null}

            {totpSetup && (
              <div className="p-4 rounded-2xl bg-[#F8F6EF] border border-[#1C2720]/10 flex flex-col items-center gap-3 text-center">
                <img
                  src={totpSetup.qrDataUrl}
                  alt="TOTP Authenticator QR Code"
                  className="w-44 h-44 rounded-xl bg-white p-2 border border-[#1C2720]/10"
                />
                <div className="w-full space-y-1">
                  <div className="text-[11px] font-bold uppercase text-[#1C2720]/55">Manual Setup Key</div>
                  <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-[#1C2720]/10">
                    <code className="text-xs font-mono font-bold text-[#164C39] break-all flex-1 text-left">
                      {totpSetup.secret}
                    </code>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(totpSetup.secret)}
                      className="p-1.5 rounded-lg hover:bg-[#F8F6EF] shrink-0"
                      aria-label="Copy secret key"
                    >
                      <Copy className="w-4 h-4 text-[#164C39]" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={verifyTotp} className="space-y-4">
              <div className="text-xs text-center text-[#1C2720]/70">
                Enter the 6-digit code from Google Authenticator, Authy, or 1Password
              </div>
              <OtpInput value={otpCode} onChange={setOtpCode} disabled={busy} />
              <div className="flex flex-wrap gap-2">
                {status?.totpEnrolled && !totpSetup && (
                  <button type="button" onClick={startTotpSetup} className="ks-btn-secondary text-xs">
                    Show QR
                  </button>
                )}
                <button type="submit" disabled={busy || otpCode.length !== 6} className="ks-btn-primary flex-1">
                  {busy ? 'Verifying...' : 'Verify 6-Digit Code'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Tab 3: Direct 6-Digit Email OTP (SMTP) */}
        {tab === 'email_otp' && (
          <div className="space-y-4">
            <p className="text-xs text-[#1C2720]/75 leading-relaxed">
              Receive a formatted 6-digit numeric OTP directly to <strong className="break-all">{actor.email}</strong>.
              {status && !status.smtpConfigured && (
                <span className="block mt-1 text-[#A6412C]">
                  Note: Configure <code>SMTP_HOST</code>, <code>SMTP_USER</code>, and <code>SMTP_PASS</code> in root <code>.env</code> for numeric Email OTPs, or use the Firebase Link / Authenticator tabs immediately.
                </span>
              )}
            </p>
            <button
              type="button"
              disabled={busy || cooldown > 0}
              onClick={requestEmailOtp}
              className="ks-btn-secondary w-full"
            >
              {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Send 6-Digit Code to Email'}
            </button>

            {emailOtpSent && (
              <form onSubmit={verifyEmailOtp} className="space-y-4 pt-2">
                <OtpInput value={otpCode} onChange={setOtpCode} disabled={busy} />
                <button type="submit" disabled={busy || otpCode.length !== 6} className="ks-btn-primary w-full">
                  Verify Email OTP
                </button>
              </form>
            )}
          </div>
        )}

        <div className="pt-3 border-t border-[#1C2720]/10 flex justify-between items-center text-xs">
          <Link href="/welcome" className="text-[#164C39] font-semibold hover:underline">
            ← Welcome Checklist
          </Link>
          <Link href="/student/discover" className="text-[#1C2720]/70 hover:text-[#164C39]">
            Go to Workspace →
          </Link>
        </div>
      </div>
    </AuthPageShell>
  );
}

