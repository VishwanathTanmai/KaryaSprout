'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Save, CheckCircle2, Shield, Linkedin, Globe } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { syncStudentProfileToFirestore } from '@/lib/firestore-sync';
import { useAuth } from '@/components/AuthProvider';
import { StudentShell } from '@/components/StudentShell';
import { SkeletonList } from '@/components/UiPrimitives';
import { ResumeScoreWidget, type ResumeAnalysis, type ResumeFileMeta } from '@/components/ResumeScoreWidget';
import { AnimatedAvatar3D } from '@/components/AnimatedAvatar3D';
import { AvatarStudioModal } from '@/components/AvatarStudioModal';
import { VoicePitchRecorder } from '@/components/VoicePitchRecorder';
import { resolveAvatarForUser, type AvatarMotion } from '@/lib/avatars';

export default function StudentProfilePage() {
  const { actor, firebaseUser, refreshMe } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<string>('auto');
  const [avatarId, setAvatarId] = useState<string>('');
  const [avatarMotion, setAvatarMotion] = useState<AvatarMotion>('wave');
  const [studioOpen, setStudioOpen] = useState(false);
  const [headline, setHeadline] = useState('');
  const [city, setCity] = useState('Hyderabad');
  const [candidateType, setCandidateType] = useState<'internship' | 'job' | 'both'>('both');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [collegeName, setCollegeName] = useState('');
  const [degree, setDegree] = useState('');
  const [graduationYear, setGraduationYear] = useState(2027);
  const [availability, setAvailability] = useState('');
  const [bio, setBio] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [resumeFilename, setResumeFilename] = useState('');
  const [resumeFileMeta, setResumeFileMeta] = useState<ResumeFileMeta | null>(null);
  const [resumeAnalysis, setResumeAnalysis] = useState<ResumeAnalysis | null>(null);
  const [resumePrivacy, setResumePrivacy] = useState<'applied_only' | 'verified_founders' | 'private'>('applied_only');
  const [campusDataSharing, setCampusDataSharing] = useState(false);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [proofCards, setProofCards] = useState<Array<{ title: string; url: string; summary: string; tags: string[] }>>([]);
  const [autoBadges, setAutoBadges] = useState<string[]>([]);
  const [profileNudges, setProfileNudges] = useState<string[]>([]);
  const [voiceUrl, setVoiceUrl] = useState('');
  const [voiceDuration, setVoiceDuration] = useState(0);
  const [referralData, setReferralData] = useState<any>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  const saveVoiceIntro = async (dataUrl: string, sec: number) => {
    setVoiceUrl(dataUrl);
    setVoiceDuration(sec);
    await apiFetch('/v1/student/voice-intro', {
      method: 'PUT',
      body: JSON.stringify({ voiceIntroDataUrl: dataUrl, durationSec: sec }),
    }).catch(() => {});
  };

  useEffect(() => {
    if (!actor) return;
    apiFetch('/v1/referrals/me').then(setReferralData).catch(() => {});
    apiFetch<{ profile: any; autoBadges?: string[]; profileNudges?: string[] }>('/v1/student/profile')
      .then((res) => {
        setAutoBadges(Array.isArray(res.autoBadges) ? res.autoBadges : []);
        setProfileNudges(Array.isArray(res.profileNudges) ? res.profileNudges : []);
        const p = res.profile;
        if (p?.voice_intro_data_url) setVoiceUrl(p.voice_intro_data_url);
        if (p?.voice_intro_duration_sec) setVoiceDuration(p.voice_intro_duration_sec);
        if (!p) return;
        setFullName(p.full_name || '');
        setGender(p.gender && p.gender !== 'unspecified' ? p.gender : 'auto');
        setAvatarId(p.avatar_id || '');
        setAvatarMotion((p.avatar_motion as AvatarMotion) || 'wave');
        setHeadline(p.headline || '');
        setCity(p.city || 'Hyderabad');
        setCandidateType(p.candidate_type || 'both');
        setLinkedinUrl(p.linkedin_url || '');
        setPortfolioUrl(p.portfolio_url || '');
        setCollegeName(p.college_name || '');
        setDegree(p.degree || 'B.Tech');
        setGraduationYear(p.graduation_year || 2027);
        setAvailability(p.availability || '');
        setBio(p.bio || '');
        setSkillsText((p.skills || []).join(', '));
        setResumeFilename(p.resume_filename || '');
        if (p.resume_breakdown && typeof p.resume_breakdown.totalScore === 'number') {
          setResumeAnalysis({
            totalScore: p.resume_breakdown.totalScore,
            tier: p.resume_breakdown.tier || 'Getting Started',
            breakdown: Array.isArray(p.resume_breakdown.breakdown) ? p.resume_breakdown.breakdown : [],
            structured: p.resume_breakdown.structured || undefined,
            suggestions: Array.isArray(p.resume_breakdown.suggestions) ? p.resume_breakdown.suggestions : [],
            detectedKeywords: Array.isArray(p.resume_breakdown.detectedKeywords)
              ? p.resume_breakdown.detectedKeywords
              : Array.isArray(p.skills)
              ? p.skills
              : [],
          });
        }
        setResumePrivacy(p.resume_privacy || 'applied_only');
        setCampusDataSharing(Boolean(p.campus_data_sharing));
        setEmailNotifications(p.email_notifications !== false);
        setProofCards(Array.isArray(p.proof_cards) ? p.proof_cards : []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [actor]);

  const parsedSkills = skillsText
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await apiFetch<{ score?: ResumeAnalysis }>('/v1/student/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName,
          gender,
          avatarId: avatarId || undefined,
          avatarMotion,
          headline,
          city,
          candidateType,
          linkedinUrl,
          portfolioUrl,
          collegeName,
          degree,
          graduationYear: Number(graduationYear),
          availability,
          bio,
          skills: parsedSkills,
          proofCards: proofCards.filter((c) => c.title && c.url),
          resumeFilename: resumeFileMeta?.filename || resumeFilename || null,
          resumeSizeBytes: resumeFileMeta?.sizeBytes || 0,
          resumeMimeType: resumeFileMeta?.mimeType || '',
          resumeExtractedText: resumeFileMeta?.extractedText || '',
          resumePrivacy,
          campusDataSharing,
          emailNotifications,
        }),
      });
      if (res.score) setResumeAnalysis(res.score);
      await refreshMe();
      if (firebaseUser) {
        await syncStudentProfileToFirestore(firebaseUser.uid, {
          collegeName,
          degree,
          graduationYear: Number(graduationYear),
          skills: parsedSkills,
          availability,
          bio,
          proofCards: proofCards.filter((c) => c.title && c.url),
          resumeFilename: resumeFileMeta?.filename || resumeFilename || null,
          resumePrivacy,
          campusDataSharing,
        }).catch(() => {});
      }
      setSavedMsg('Profile, Resume Score, LinkedIn & Portfolio saved successfully.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <StudentShell
      title="Builder Profile & Resume Score"
      subtitle="Upload your resume, link LinkedIn & Portfolio, and build your startup-ready proof profile."
    >
      {loading ? (
        <SkeletonList count={3} />
      ) : (
        <div className="space-y-6 max-w-4xl">
          {/* Animated Live Resume & Builder Score Card */}
          {(autoBadges.length > 0 || profileNudges.length > 0) && (
            <div className="ks-card p-5 space-y-3">
              {autoBadges.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#164C39] dark:text-[#DDF792] mb-2">
                    Auto-Earned Builder Badges
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {autoBadges.map((b) => (
                      <span key={b} className="ks-badge-lime px-3 py-1 rounded-full text-xs font-bold">
                        ★ {b}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {profileNudges.length > 0 && (
                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Smart Profile Boosters
                  </div>
                  <ul className="space-y-1 text-xs text-[var(--text-muted)]">
                    {profileNudges.map((n) => (
                      <li key={n}>• {n}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Feature #9: 30-Second Browser Voice Intro & Feature #10: Referral Link */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <VoicePitchRecorder value={voiceUrl} durationSec={voiceDuration} onChange={saveVoiceIntro} />

            {referralData?.referralCode && (
              <div className="ks-card p-4 space-y-2.5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#164C39] dark:text-[#DDF792]">
                      Your Live Builder Referral Link
                    </span>
                    <span className="ks-badge-lime text-[10px] font-bold px-2 py-0.5 rounded-full">
                      {referralData.totalReferred} Joined · {referralData.hiredCount} Hired
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] mt-1">
                    Share with classmates or your campus placement cell to track real verified signups &amp; hires:
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 px-3 py-2 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-[11px] font-mono truncate">
                    {`${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'}/?ref=${referralData.referralCode}`}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      const url = `${window.location.origin}/?ref=${referralData.referralCode}`;
                      navigator.clipboard?.writeText(url);
                      setCopiedRef(true);
                      setTimeout(() => setCopiedRef(false), 1800);
                    }}
                    className="ks-btn-secondary min-h-[36px] px-3 py-1 text-xs"
                  >
                    {copiedRef ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <ResumeScoreWidget
            initialFilename={resumeFilename}
            initialScore={resumeAnalysis}
            linkedinUrl={linkedinUrl}
            portfolioUrl={portfolioUrl}
            skills={parsedSkills}
            proofCardsCount={proofCards.filter((c) => c.title && c.url).length}
            collegeName={collegeName}
            degree={degree}
            availability={availability}
            onFileSelected={(meta) => {
              setResumeFileMeta(meta);
              setResumeFilename(meta.filename);
            }}
            onAnalyzed={(a) => setResumeAnalysis(a)}
          />

          <form onSubmit={handleSave} className="space-y-6">
            {savedMsg && (
              <div className="p-4 rounded-2xl bg-[#DDF792]/60 border border-[#164C39]/25 text-sm font-semibold text-[#164C39] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" /> {savedMsg}
              </div>
            )}

            <div className="ks-card p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Interactive 3D Avatar & Gender Identity Panel */}
              <div className="sm:col-span-2 p-4 rounded-2xl bg-gradient-to-r from-[#164C39]/10 via-[#DDF792]/25 to-[#818CF8]/10 border border-[#1C2720]/10 flex flex-col sm:flex-row items-center gap-4">
                <AnimatedAvatar3D
                  name={fullName || actor?.fullName || 'Builder'}
                  gender={gender}
                  skills={parsedSkills}
                  degree={degree}
                  headline={headline}
                  score={resumeAnalysis?.totalScore}
                  avatarId={avatarId || undefined}
                  motion={avatarMotion}
                  size="md"
                  showBubble
                />
                <div className="flex-1 min-w-0 w-full space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#164C39]">
                        3D Leaderboard Avatar ·{' '}
                        {resolveAvatarForUser({
                          name: fullName || actor?.fullName,
                          gender,
                          skills: parsedSkills,
                          preferredAvatarId: avatarId || undefined,
                        }).preset.label}
                      </div>
                      <div className="text-xs text-[#1C2720]/65">
                        Auto-updates from your name, gender &amp; resume skills — or pick any of 50 styles
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStudioOpen(true)}
                      className="px-3.5 py-1.5 rounded-full bg-[#164C39] text-[#DDF792] text-xs font-bold hover:opacity-95"
                    >
                      Choose from 50 3D Avatars
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { id: 'auto', label: 'Auto Gender' },
                      { id: 'female', label: 'Female' },
                      { id: 'male', label: 'Male' },
                      { id: 'neutral', label: 'Neutral' },
                    ].map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => {
                          setGender(g.id);
                          setAvatarId('');
                        }}
                        className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                          gender === g.id
                            ? 'bg-[#164C39] text-white dark:bg-[#DDF792] dark:text-[#122019]'
                            : 'ks-pill-surface'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                    {(['wave', 'jump', 'dance', 'celebrate', 'float', 'type'] as AvatarMotion[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setAvatarMotion(m)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                          avatarMotion === m
                            ? 'ks-badge-lime shadow-xs'
                            : 'ks-pill-surface'
                        }`}
                      >
                        {m === 'wave'
                          ? '👋 Wave Hi'
                          : m === 'jump'
                          ? '🦘 Jump'
                          : m === 'dance'
                          ? '🕺 Dance'
                          : m === 'celebrate'
                          ? '🎉 Celebrate'
                          : m === 'float'
                          ? '🚀 Float'
                          : '⚡ Code'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#1C2720]/75 mb-1.5">Opportunity Track</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'internship', label: 'Internships' },
                    { id: 'job', label: 'Startup Jobs' },
                    { id: 'both', label: 'Internships & Jobs' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCandidateType(opt.id as any)}
                      className={`min-h-[42px] px-3 rounded-xl text-xs font-bold border transition-colors ${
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

              <div>
                <label className="block text-xs font-bold text-[#1C2720]/75 mb-1">Full Name</label>
                <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1C2720]/75 mb-1">Headline</label>
                <input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="e.g., Full-Stack React & Node.js Builder" className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm" />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1C2720]/75 mb-1">LinkedIn Profile Link</label>
                <div className="relative">
                  <Linkedin className="w-4 h-4 text-[#164C39]/60 absolute left-3.5 top-3.5" />
                  <input
                    type="url"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    placeholder="https://linkedin.com/in/yourhandle"
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1C2720]/75 mb-1">Portfolio / GitHub / Behance Link</label>
                <div className="relative">
                  <Globe className="w-4 h-4 text-[#164C39]/60 absolute left-3.5 top-3.5" />
                  <input
                    type="url"
                    value={portfolioUrl}
                    onChange={(e) => setPortfolioUrl(e.target.value)}
                    placeholder="https://yourportfolio.dev"
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1C2720]/75 mb-1">College / University or Current Role</label>
                <input value={collegeName} onChange={(e) => setCollegeName(e.target.value)} className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1C2720]/75 mb-1">Degree</label>
                  <input value={degree} onChange={(e) => setDegree(e.target.value)} className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1C2720]/75 mb-1">Graduation Year</label>
                  <input type="number" value={graduationYear} onChange={(e) => setGraduationYear(Number(e.target.value))} className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1C2720]/75 mb-1">City</label>
                <input value={city} onChange={(e) => setCity(e.target.value)} className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1C2720]/75 mb-1">Availability</label>
                <input value={availability} onChange={(e) => setAvailability(e.target.value)} placeholder="e.g. Immediate · 25 hrs/week or Full-time" className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#1C2720]/75 mb-1">Skills (comma separated)</label>
                <input value={skillsText} onChange={(e) => setSkillsText(e.target.value)} placeholder="React, Next.js, Node.js, TypeScript, Figma" className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#1C2720]/75 mb-1">Short Builder Bio</label>
                <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className="w-full p-3.5 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm" />
              </div>
            </div>

            {/* Proof Cards */}
            <div className="ks-card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold">Proof-of-Work Cards</h2>
                  <p className="text-xs text-[#1C2720]/65">Shipped repos, Figma files, or live demos founders can inspect in one click.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setProofCards([...proofCards, { title: '', url: 'https://github.com/', summary: '', tags: [] }])}
                  className="ks-btn-secondary"
                >
                  <Plus className="w-4 h-4" /> Add Proof Card
                </button>
              </div>

              <div className="space-y-3">
                {proofCards.map((card, idx) => (
                  <div key={idx} className="p-4 rounded-2xl bg-[#F8F6EF] border border-[#1C2720]/10 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#164C39]">Project #{idx + 1}</span>
                      <button
                        type="button"
                        onClick={() => setProofCards(proofCards.filter((_, i) => i !== idx))}
                        className="text-xs text-[#A6412C] hover:underline inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        value={card.title}
                        onChange={(e) => {
                          const next = [...proofCards];
                          next[idx] = { ...card, title: e.target.value };
                          setProofCards(next);
                        }}
                        placeholder="Project title"
                        className="min-h-[44px] px-3 rounded-xl border bg-white text-sm"
                      />
                      <input
                        type="url"
                        value={card.url}
                        onChange={(e) => {
                          const next = [...proofCards];
                          next[idx] = { ...card, url: e.target.value };
                          setProofCards(next);
                        }}
                        placeholder="https://github.com/..."
                        className="min-h-[44px] px-3 rounded-xl border bg-white text-sm"
                      />
                    </div>
                    <input
                      value={card.summary}
                      onChange={(e) => {
                        const next = [...proofCards];
                        next[idx] = { ...card, summary: e.target.value };
                        setProofCards(next);
                      }}
                      placeholder="One-line outcome or engineering detail"
                      className="w-full min-h-[44px] px-3 rounded-xl border bg-white text-sm"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Privacy & Preferences */}
            <div className="ks-card p-6 space-y-4">
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#164C39]" /> Résumé Privacy & Notifications
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#1C2720]/75 mb-1">Resume File on Profile</label>
                  <input
                    value={resumeFilename}
                    onChange={(e) => setResumeFilename(e.target.value)}
                    placeholder="Upload above or enter filename"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1C2720]/75 mb-1">Who can access your résumé?</label>
                  <select
                    value={resumePrivacy}
                    onChange={(e) => setResumePrivacy(e.target.value as any)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1C2720]/15 bg-white text-sm"
                  >
                    <option value="applied_only">Only hiring teams I explicitly apply to</option>
                    <option value="verified_founders">Verified startup founders</option>
                    <option value="private">Private (proof links only)</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-3 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={campusDataSharing}
                  onChange={(e) => setCampusDataSharing(e.target.checked)}
                  className="w-4 h-4 accent-[#164C39]"
                />
                Allow my college placement coordinator to view my aggregated internship/job status
              </label>

              <label className="flex items-center gap-3 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={emailNotifications}
                  onChange={(e) => setEmailNotifications(e.target.checked)}
                  className="w-4 h-4 accent-[#164C39]"
                />
                Receive email notifications for founder replies, interview invites, and offers
              </label>
            </div>

            <button type="submit" disabled={saving} className="ks-btn-primary">
              <Save className="w-4 h-4" />
              {saving ? 'Saving & Updating Score...' : 'Save Builder Profile'}
            </button>
          </form>

          <AvatarStudioModal
            open={studioOpen}
            onClose={() => setStudioOpen(false)}
            initialName={fullName || actor?.fullName || ''}
            initialGender={gender}
            initialSkills={parsedSkills}
            selectedAvatarId={avatarId}
            selectedMotion={avatarMotion}
            onSelect={(sel) => {
              setAvatarId(sel.avatarId);
              setGender(sel.gender);
              setAvatarMotion(sel.motion);
            }}
          />
        </div>
      )}
    </StudentShell>
  );
}
