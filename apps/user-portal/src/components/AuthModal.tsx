'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  X,
  Mail,
  Lock,
  ShieldCheck,
  ArrowRight,
  User as UserIcon,
  Eye,
  EyeOff,
  KeyRound,
  Linkedin,
  Globe,
  Upload,
  FileText,
  GraduationCap,
} from 'lucide-react';
import {
  signInWithPopup,
  signInWithCredential,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  sendSignInLinkToEmail,
} from 'firebase/auth';
import { auth, googleProvider } from '@/lib/firebase';
import { syncFirebaseUserDoc } from '@/lib/firestore-sync';
import { apiFetch } from '@/lib/api';
import { authContinueOrigin, isNativeApp, nativeGoogleIdToken } from '@/lib/native';
import { useAuth } from './AuthProvider';
import { readResumeFile, type ResumeFileMeta } from './ResumeScoreWidget';
import { AnimatedAvatar3D } from './AnimatedAvatar3D';
import { AvatarStudioModal } from './AvatarStudioModal';
import { matchAvatarsFromResume, type AvatarMotion, type AvatarPreset3D } from '@/lib/avatars';

export function AuthModal() {
  const router = useRouter();
  const { authModalOpen, closeAuthModal, loginWithToken } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup' | 'emaillink'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<'auto' | 'female' | 'male' | 'neutral'>('auto');
  const [avatarId, setAvatarId] = useState('');
  const [avatarMotion, setAvatarMotion] = useState<AvatarMotion>('wave');
  const [studioOpen, setStudioOpen] = useState(false);
  const [candidateType, setCandidateType] = useState<'internship' | 'job' | 'both'>('both');
  const [collegeName, setCollegeName] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [resumeMeta, setResumeMeta] = useState<ResumeFileMeta | null>(null);
  const [resumeScanning, setResumeScanning] = useState(false);
  const [resumeScoreBadge, setResumeScoreBadge] = useState<{ score: number; persona: string } | null>(null);
  const [resumeSuggestedAvatars, setResumeSuggestedAvatars] = useState<AvatarPreset3D[]>([]);
  const [resumeSkills, setResumeSkills] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (!authModalOpen) return null;

  const completeFirebaseSession = async (
    fbUser: import('firebase/auth').User,
    displayNameOverride?: string,
    redirectTo?: string,
    includeOnboarding = false
  ) => {
    try {
      await syncFirebaseUserDoc(fbUser, 'student', displayNameOverride);
    } catch (fsErr) {
      console.warn('[Firestore user sync warning]', fsErr);
    }
    const idToken = await fbUser.getIdToken();
    const res = await apiFetch<{ token: string }>('/v1/auth/firebase', {
      method: 'POST',
      body: JSON.stringify({
        idToken,
        role: 'student',
        fullName: displayNameOverride || fbUser.displayName || undefined,
        ...(includeOnboarding
          ? {
              gender,
              avatarId: avatarId || undefined,
              avatarMotion,
              candidateType,
              collegeName: collegeName.trim() || undefined,
              linkedinUrl: linkedinUrl.trim() || undefined,
              portfolioUrl: portfolioUrl.trim() || undefined,
              resumeFilename: resumeMeta?.filename || undefined,
              resumeSizeBytes: resumeMeta?.sizeBytes || 0,
              resumeMimeType: resumeMeta?.mimeType || undefined,
              resumeExtractedText: resumeMeta?.extractedText || undefined,
            }
          : {}),
      }),
    });
    await loginWithToken(res.token);
    if (redirectTo) router.push(redirectTo);
  };

  const handleResumePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const meta = await readResumeFile(file);
    setResumeMeta(meta);
    setResumeScanning(true);
    try {
      const res = await apiFetch<{
        analysis: { totalScore: number; detectedKeywords: string[]; structured?: { detectedName?: string; detectedLinkedin?: string; detectedPortfolio?: string } };
        detectedName?: string;
        recommendedAvatar?: { preset: AvatarPreset3D; motion: AvatarMotion };
        resumeMatchedAvatars?: AvatarPreset3D[];
        resumePersona?: string;
      }>('/v1/student/resume/analyze', {
        method: 'POST',
        body: JSON.stringify({
          resumeFilename: meta.filename,
          resumeSizeBytes: meta.sizeBytes,
          mimeType: meta.mimeType,
          extractedText: meta.extractedText,
          fileBase64: meta.fileBase64,
          name: fullName.trim() || undefined,
          gender,
          linkedinUrl: linkedinUrl.trim() || undefined,
          portfolioUrl: portfolioUrl.trim() || undefined,
        }),
      });
      if (res.detectedName && !fullName.trim()) setFullName(res.detectedName);
      if (res.analysis.structured?.detectedLinkedin && !linkedinUrl.trim()) {
        setLinkedinUrl(res.analysis.structured.detectedLinkedin);
      }
      if (res.analysis.structured?.detectedPortfolio && !portfolioUrl.trim()) {
        setPortfolioUrl(res.analysis.structured.detectedPortfolio);
      }
      setResumeSkills(res.analysis.detectedKeywords || []);
      if (res.recommendedAvatar?.preset?.id) {
        setAvatarId(res.recommendedAvatar.preset.id);
        setAvatarMotion(res.recommendedAvatar.motion);
      }
      if (Array.isArray(res.resumeMatchedAvatars)) {
        setResumeSuggestedAvatars(res.resumeMatchedAvatars.slice(0, 4));
      }
      setResumeScoreBadge({
        score: res.analysis.totalScore,
        persona: res.resumePersona || 'Startup Builder',
      });
    } catch {
      // keep local resume meta even if live scan fails
    } finally {
      setResumeScanning(false);
    }
  };

  const handleEmailPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (fullName.trim()) {
          await updateProfile(cred.user, { displayName: fullName.trim() });
        }
        await sendEmailVerification(cred.user, {
          url: `${authContinueOrigin()}/welcome?verified=1`,
          handleCodeInApp: false,
        });
        await completeFirebaseSession(cred.user, fullName.trim() || undefined, '/welcome?signup=1', true);
      } else {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        await completeFirebaseSession(
          cred.user,
          undefined,
          cred.user.emailVerified ? '/student/discover' : '/welcome',
          false
        );
      }
    } catch (err: any) {
      setError(err?.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendEmailLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const targetEmail = email.trim();
      await sendSignInLinkToEmail(auth, targetEmail, {
        url: `${authContinueOrigin()}/auth/action?mode=emailLink`,
        handleCodeInApp: true,
      });
      window.localStorage.setItem('ks_email_for_signin', targetEmail);
      setInfo(`Sign-in link sent to ${targetEmail}. Open your inbox to sign in instantly.`);
    } catch (err: any) {
      if (err?.code === 'auth/operation-not-allowed') {
        setError(
          'Enable "Email link (passwordless sign-in)" under Firebase Console → Authentication → Sign-in method → Email/Password, or use Email & Password / Google Sign-In.'
        );
      } else {
        setError(err?.message || 'Unable to send sign-in link to your email.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const cred = isNativeApp()
        ? await signInWithCredential(auth, GoogleAuthProvider.credential(await nativeGoogleIdToken()))
        : await signInWithPopup(auth, googleProvider);
      await completeFirebaseSession(cred.user, undefined, '/welcome', mode === 'signup');
    } catch (err: any) {
      setError(err?.message || 'Google Sign-In failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#1C2720]/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="ks-card w-full max-w-[480px] p-4 sm:p-6 relative max-h-[90dvh] overflow-y-auto overflow-x-hidden"
      >
        <button
          type="button"
          onClick={closeAuthModal}
          className="absolute right-4 top-4 w-10 h-10 rounded-full hover:bg-[#F8F6EF] flex items-center justify-center"
          aria-label="Close sign in dialog"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-1.5 text-[#164C39] text-[11px] font-bold uppercase tracking-wider mb-1 pr-10">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span className="truncate">Students &amp; Job Seekers</span>
        </div>
        <h2 id="auth-modal-title" className="font-display text-2xl font-bold text-[#1C2720] pr-8">
          {mode === 'signin'
            ? 'Sign in to KaryaSprout'
            : mode === 'signup'
            ? 'Create Builder Profile'
            : 'Email Link Sign-In'}
        </h2>
        <p className="text-xs sm:text-sm text-[#1C2720]/70 mt-1 leading-relaxed">
          {mode === 'signup'
            ? 'Attach your resume, LinkedIn, and portfolio for an instant Builder Score and verified account.'
            : 'Apply to verified startup internships and full-time early-career jobs.'}
        </p>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-[#A6412C]/10 border border-[#A6412C]/25 text-xs text-[#A6412C] break-words">
            {error}
          </div>
        )}
        {info && (
          <div className="mt-4 p-3 rounded-xl bg-[#DDF792]/60 border border-[#164C39]/25 text-xs text-[#164C39] font-medium break-words">
            {info}
          </div>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={handleGoogleSignIn}
          className="mt-4 w-full min-h-[44px] px-4 rounded-full bg-white border border-[#1C2720]/20 hover:bg-[#F8F6EF] text-sm font-semibold text-[#1C2720] flex items-center justify-center gap-2.5 transition-colors"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z" />
            <path fill="#FBBC05" d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.29V6.61H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1z" />
            <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.96 6.72-4.96z" />
          </svg>
          <span>Continue with Google</span>
        </button>

        <div className="my-4 flex items-center gap-3 text-[11px] text-[#1C2720]/45 uppercase font-bold">
          <div className="h-px bg-[#1C2720]/10 flex-1" />
          <span>or with email</span>
          <div className="h-px bg-[#1C2720]/10 flex-1" />
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#F8F6EF] mb-4">
          {[
            { id: 'signin', label: 'Sign In' },
            { id: 'signup', label: 'Sign Up' },
            { id: 'emaillink', label: 'Email Link' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setMode(t.id as any);
                setError(null);
                setInfo(null);
              }}
              className={`py-2 px-2 rounded-full text-xs font-bold transition-colors truncate ${
                mode === t.id ? 'bg-white text-[#164C39] shadow-xs' : 'text-[#1C2720]/65'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {mode === 'emaillink' ? (
          <form onSubmit={handleSendEmailLink} className="space-y-3">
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
            <button type="submit" disabled={busy} className="ks-btn-primary w-full">
              {busy ? 'Sending Firebase link...' : 'Send Sign-In Link to Email'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        ) : (
          <form onSubmit={handleEmailPassword} className="space-y-3">
            {mode === 'signup' && (
              <>
                {/* Live Real-Time 3D Avatar Preview driven by Resume + Name + Gender */}
                <div className="p-3 rounded-2xl bg-gradient-to-r from-[#164C39]/10 via-[#DDF792]/30 to-[#818CF8]/10 border border-[#1C2720]/10 space-y-2.5">
                  <div className="flex items-center gap-3.5">
                    <AnimatedAvatar3D
                      name={fullName || 'Builder'}
                      gender={gender}
                      skills={resumeSkills}
                      score={resumeScoreBadge?.score}
                      avatarId={avatarId || undefined}
                      motion={resumeScanning ? 'jump' : avatarMotion}
                      greeting={resumeScanning ? 'Reading resume!' : undefined}
                      size="sm"
                      showBubble
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#164C39]">
                        {resumeScoreBadge
                          ? `Matched From Resume · ${resumeScoreBadge.score}/100 · ${resumeScoreBadge.persona}`
                          : 'Live 3D Avatar · Real-Time Match'}
                      </div>
                      <div className="text-xs font-bold text-[#1C2720] truncate">
                        {
                          matchAvatarsFromResume({
                            name: fullName || 'Builder',
                            gender,
                            skills: resumeSkills,
                            score: resumeScoreBadge?.score,
                            preferredAvatarId: avatarId || undefined,
                          }).primary.preset.label
                        }
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {[
                          { id: 'auto', label: 'Auto' },
                          { id: 'female', label: 'Female' },
                          { id: 'male', label: 'Male' },
                          { id: 'neutral', label: 'Neutral' },
                        ].map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => {
                              setGender(g.id as any);
                              setAvatarId('');
                            }}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-colors ${
                              gender === g.id
                                ? 'bg-[#164C39] text-white dark:bg-[#DDF792] dark:text-[#122019]'
                                : 'ks-pill-surface'
                            }`}
                          >
                            {g.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setStudioOpen(true)}
                          className="ks-badge-lime px-2.5 py-0.5 rounded-full text-[10px] font-extrabold hover:opacity-90"
                        >
                          50 Styles →
                        </button>
                      </div>
                    </div>
                  </div>

                  {resumeSuggestedAvatars.length > 0 && (
                    <div className="pt-2 border-t border-[#1C2720]/10">
                      <div className="text-[10px] font-bold text-[#164C39] mb-1.5">
                        3D Avatars Matched to Your Uploaded Resume:
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {resumeSuggestedAvatars.map((av) => (
                          <button
                            key={av.id}
                            type="button"
                            onClick={() => {
                              setAvatarId(av.id);
                              setGender(av.gender);
                            }}
                            className={`p-1.5 rounded-xl border flex flex-col items-center ${
                              avatarId === av.id
                                ? 'bg-white border-[#164C39] ring-1 ring-[#164C39]'
                                : 'bg-white/70 border-[#1C2720]/10'
                            }`}
                          >
                            <AnimatedAvatar3D preset={av} motion={av.defaultMotion} size="xs" showBubble={false} interactive={false} />
                            <span className="text-[9px] font-bold truncate w-full text-center">{av.label.split(' ')[0]}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1C2720]/80 mb-1">Looking for</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'internship', label: 'Internships' },
                      { id: 'job', label: 'Startup Jobs' },
                      { id: 'both', label: 'Both' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCandidateType(opt.id as any)}
                        className={`min-h-[38px] px-2 rounded-xl text-xs font-bold border transition-colors ${
                          candidateType === opt.id
                            ? 'bg-[#164C39] text-white border-[#164C39]'
                            : 'bg-white text-[#1C2720] border-[#1C2720]/15'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="relative min-w-0">
                    <UserIcon className="w-4 h-4 text-[#1C2720]/40 absolute left-3.5 top-3.5" />
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Full name *"
                      className="w-full min-w-0 min-h-[44px] pl-10 pr-3 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
                    />
                  </div>
                  <div className="relative min-w-0">
                    <GraduationCap className="w-4 h-4 text-[#1C2720]/40 absolute left-3.5 top-3.5" />
                    <input
                      type="text"
                      value={collegeName}
                      onChange={(e) => setCollegeName(e.target.value)}
                      placeholder="College or current role"
                      className="w-full min-w-0 min-h-[44px] pl-10 pr-3 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="relative">
              <Mail className="w-4 h-4 text-[#1C2720]/40 absolute left-3.5 top-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address *"
                className="w-full min-w-0 min-h-[44px] pl-10 pr-4 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
              />
            </div>

            <div>
              {mode === 'signin' && (
                <div className="flex justify-end mb-1">
                  <Link
                    href="/auth/forgot-password"
                    onClick={closeAuthModal}
                    className="text-xs font-semibold text-[#164C39] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
              )}
              <div className="relative">
                <Lock className="w-4 h-4 text-[#1C2720]/40 absolute left-3.5 top-3.5" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (min. 6 chars) *"
                  className="w-full min-w-0 min-h-[44px] pl-10 pr-11 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-2 w-8 h-8 rounded-lg hover:bg-[#1C2720]/5 flex items-center justify-center text-[#1C2720]/60"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'signup' && (
              <>
                <div className="relative">
                  <Linkedin className="w-4 h-4 text-[#164C39]/60 absolute left-3.5 top-3.5" />
                  <input
                    type="url"
                    required
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    placeholder="LinkedIn profile link (https://linkedin.com/in/...) *"
                    className="w-full min-w-0 min-h-[44px] pl-10 pr-4 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
                  />
                </div>

                <div className="relative">
                  <Globe className="w-4 h-4 text-[#164C39]/60 absolute left-3.5 top-3.5" />
                  <input
                    type="url"
                    required
                    value={portfolioUrl}
                    onChange={(e) => setPortfolioUrl(e.target.value)}
                    placeholder="Portfolio / GitHub / Behance link (https://...) *"
                    className="w-full min-w-0 min-h-[44px] pl-10 pr-4 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
                  />
                </div>

                {/* Resume Upload during Manual Signup */}
                <label className="flex items-center gap-3 p-3 rounded-xl border border-dashed border-[#164C39]/35 bg-[#F8F6EF]/70 hover:bg-[#DDF792]/30 cursor-pointer transition-colors">
                  <input type="file" accept=".pdf,.doc,.docx,.txt" onChange={handleResumePick} className="sr-only" />
                  <div className="w-9 h-9 rounded-lg bg-[#164C39] text-[#DDF792] flex items-center justify-center shrink-0">
                    {resumeMeta ? <FileText className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#1C2720] truncate">
                      {resumeMeta ? resumeMeta.filename : 'Attach Resume (PDF, DOCX, or TXT)'}
                    </div>
                    <div className="text-[11px] text-[#1C2720]/65">
                      {resumeScanning
                        ? 'Parsing resume & generating your 3D avatar...'
                        : resumeScoreBadge
                        ? `Score ${resumeScoreBadge.score}/100 · ${resumeScoreBadge.persona} 3D Avatar generated!`
                        : 'Auto-generates your 3D Avatar & instant Resume Score'}
                    </div>
                  </div>
                </label>
              </>
            )}

            <button type="submit" disabled={busy} className="ks-btn-primary w-full">
              {busy
                ? 'Creating account...'
                : mode === 'signin'
                ? 'Sign In with Email'
                : 'Sign Up & Send Verification Link'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        <div className="mt-4 pt-3 border-t border-[#1C2720]/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#1C2720]/65">
          <Link href="/auth/forgot-password" onClick={closeAuthModal} className="hover:text-[#164C39] hover:underline">
            Reset password
          </Link>
          <Link
            href="/auth/two-factor"
            onClick={closeAuthModal}
            className="inline-flex items-center gap-1 hover:text-[#164C39] hover:underline font-medium"
          >
            <KeyRound className="w-3.5 h-3.5" /> Two-factor auth
          </Link>
        </div>
      </div>

      <AvatarStudioModal
        open={studioOpen}
        onClose={() => setStudioOpen(false)}
        initialName={fullName}
        initialGender={gender}
        selectedAvatarId={avatarId}
        selectedMotion={avatarMotion}
        onSelect={(sel) => {
          setAvatarId(sel.avatarId);
          setGender(sel.gender as any);
          setAvatarMotion(sel.motion);
        }}
      />
    </div>
  );
}
