'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { ShieldCheck, Mail, Smartphone, KeyRound, CheckCircle2, Copy, RefreshCw } from 'lucide-react';
import { sendEmailVerification, sendSignInLinkToEmail } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { adminFetch } from '@/lib/api';
import { useAdminAuth } from '@/components/AdminAuthProvider';
import { AuthPageShell } from '@/components/AuthPageShell';
import { OtpInput } from '@/components/OtpInput';

export default function AdminTwoFactorPage() {
  const { actor, firebaseUser, loginWithToken } = useAdminAuth();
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
      const s = await adminFetch('/v1/auth/2fa/status');
      setStatus(s);
    } catch {
      // ignore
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

  useEffect(() => {
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === 'ks_admin_2fa_verified_at') {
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
      try {
        await sendSignInLinkToEmail(auth, actor.email, {
          url: `${window.location.origin}/auth/action?mode=emailLink`,
          handleCodeInApp: true,
        });
        window.localStorage.setItem('ks_admin_email_for_signin', actor.email);
        setNotice(`Real-time Firebase 2FA link sent to ${actor.email}. Click it in your inbox to verify.`);
      } catch (linkErr: any) {
        if (linkErr?.code === 'auth/operation-not-allowed' && auth.currentUser) {
          await sendEmailVerification(auth.currentUser, {
            url: `${window.location.origin}/welcome?verified=1`,
            handleCodeInApp: false,
          });
          setNotice(`Firebase verification email sent to ${actor.email}. Click the link, then tap "Confirm Verification".`);
        } else {
          throw linkErr;
        }
      }
      setCooldown(60);
    } catch (err: any) {
      setError(err?.message || 'Unable to send Firebase email.');
    } finally {
      setBusy(false);
    }
  };

  const confirmFirebaseLink = async () => {
    if (!auth.currentUser) return;
    setBusy(true);
    setError(null);
    try {
      await auth.currentUser.reload();
      const idToken = await auth.currentUser.getIdToken(true);
      const res = await adminFetch<{ token: string }>('/v1/auth/2fa/email-link/confirm', {
        method: 'POST',
        body: JSON.stringify({ idToken }),
      });
      await loginWithToken(res.token);
      await loadStatus();
      setNotice('Two-Factor Email Verification confirmed!');
    } catch (err: any) {
      setError(err?.message || 'Please click the link in your inbox first.');
    } finally {
      setBusy(false);
    }
  };

  const startTotp = async () => {
    setBusy(true);
    setError(null);
    try {
      const data = await adminFetch<{ secret: string; otpauthUri: string; qrDataUrl: string }>(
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
      const res = await adminFetch<{ token: string }>('/v1/auth/2fa/totp/verify', {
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
      await adminFetch('/v1/auth/2fa/email-otp/request', { method: 'POST', body: JSON.stringify({}) });
      setEmailOtpSent(true);
      setCooldown(60);
      setNotice(`6-digit OTP sent to ${actor?.email}.`);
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
      const res = await adminFetch<{ token: string }>('/v1/auth/2fa/email-otp/verify', {
        method: 'POST',
        body: JSON.stringify({ code: otpCode }),
      });
      await loginWithToken(res.token);
      setOtpCode('');
      await loadStatus();
      setNotice('Email 6-digit OTP verified!');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!actor) {
    return (
      <AuthPageShell badge="Two-Factor Security" title="Two-Factor Authentication" subtitle="Sign in first to configure 2FA.">
        <Link href="/" className="ks-btn-primary w-full">
          Go to Partner Sign-In
        </Link>
      </AuthPageShell>
    );
  }

  return (
    <AuthPageShell
      badge="Two-Factor Security"
      title="Two-Factor Authentication"
      subtitle={`Secure ${actor.email} with a second factor.`}
      maxWidth="max-w-[540px]"
    >
      <div className="space-y-5">
        {status && (
          <div className="p-3.5 rounded-2xl bg-[#F8F6EF] border border-[#1C2720]/10 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#164C39]" />
              {status.twoFactorEnabled ? `2FA Active (${status.twoFactorMethod.replace('_', ' ')})` : '2FA Not Enabled'}
            </span>
            <span className={`px-2.5 py-0.5 rounded-full font-bold text-[11px] ${status.sessionMfaVerified ? 'bg-[#DDF792] text-[#164C39]' : 'bg-white border'}`}>
              {status.sessionMfaVerified ? 'Session Verified' : 'Unverified Session'}
            </span>
          </div>
        )}

        {error && <div className="p-3.5 rounded-xl bg-[#A6412C]/10 border border-[#A6412C]/25 text-xs text-[#A6412C] break-words">{error}</div>}
        {notice && (
          <div className="p-3.5 rounded-xl bg-[#DDF792]/55 border border-[#164C39]/25 text-xs text-[#164C39] font-medium flex items-start gap-2 break-words">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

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

        {tab === 'firebase_link' && (
          <div className="space-y-4">
            <p className="text-xs text-[#1C2720]/75 leading-relaxed">
              Send a live Firebase verification link to <strong className="break-all">{actor.email}</strong>.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button type="button" disabled={busy || cooldown > 0} onClick={sendFirebaseEmail2FA} className="ks-btn-primary flex-1 text-xs">
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Send Firebase Email Link'}
              </button>
              {firebaseUser && (
                <button type="button" disabled={busy} onClick={confirmFirebaseLink} className="ks-btn-secondary text-xs">
                  <RefreshCw className="w-3.5 h-3.5" /> Confirm Verification
                </button>
              )}
            </div>
          </div>
        )}

        {tab === 'totp' && (
          <div className="space-y-4">
            {!totpSetup && !status?.totpEnrolled && (
              <button type="button" disabled={busy} onClick={startTotp} className="ks-btn-secondary w-full">
                Generate Authenticator QR Code
              </button>
            )}
            {totpSetup && (
              <div className="p-4 rounded-2xl bg-[#F8F6EF] flex flex-col items-center gap-3">
                <img src={totpSetup.qrDataUrl} alt="Authenticator QR Code" className="w-44 h-44 rounded-xl bg-white p-2 border" />
                <div className="w-full flex items-center gap-2 bg-white px-3 py-2 rounded-xl border">
                  <code className="text-xs font-mono font-bold text-[#164C39] break-all flex-1">{totpSetup.secret}</code>
                  <button type="button" onClick={() => navigator.clipboard?.writeText(totpSetup.secret)} className="p-1.5 rounded-lg hover:bg-[#F8F6EF]" aria-label="Copy secret">
                    <Copy className="w-4 h-4 text-[#164C39]" />
                  </button>
                </div>
              </div>
            )}
            <form onSubmit={verifyTotp} className="space-y-4">
              <OtpInput value={otpCode} onChange={setOtpCode} disabled={busy} />
              <div className="flex flex-wrap gap-2">
                {status?.totpEnrolled && !totpSetup && (
                  <button type="button" onClick={startTotp} className="ks-btn-secondary text-xs">
                    Show QR
                  </button>
                )}
                <button type="submit" disabled={busy || otpCode.length !== 6} className="ks-btn-primary flex-1">
                  Verify 6-Digit Code
                </button>
              </div>
            </form>
          </div>
        )}

        {tab === 'email_otp' && (
          <div className="space-y-4">
            <p className="text-xs text-[#1C2720]/75 leading-relaxed">
              Send a 6-digit numeric OTP to <strong className="break-all">{actor.email}</strong>.
              {status && !status.smtpConfigured && (
                <span className="block mt-1 text-[#A6412C]">
                  Configure <code>SMTP_HOST</code>, <code>SMTP_USER</code>, and <code>SMTP_PASS</code> in <code>.env</code> for numeric Email OTPs, or use Firebase Link / Authenticator immediately.
                </span>
              )}
            </p>
            <button type="button" disabled={busy || cooldown > 0} onClick={requestEmailOtp} className="ks-btn-secondary w-full">
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Send 6-Digit Code to Email'}
            </button>
            {emailOtpSent && (
              <form onSubmit={verifyEmailOtp} className="space-y-4">
                <OtpInput value={otpCode} onChange={setOtpCode} disabled={busy} />
                <button type="submit" disabled={busy || otpCode.length !== 6} className="ks-btn-primary w-full">
                  Verify Email OTP
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </AuthPageShell>
  );
}

