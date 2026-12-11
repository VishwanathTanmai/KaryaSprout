'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Link2,
  FileCheck2,
  ShieldAlert,
  CheckCircle2,
  User as UserIcon,
  Phone,
  Briefcase,
  Code2,
  Upload,
  FileText,
  Timer,
} from 'lucide-react';
import { apiFetch, formatINR } from '@/lib/api';
import { useAuth } from './AuthProvider';
import { readResumeFile, type ResumeFileMeta } from './ResumeScoreWidget';
import { VoicePitchRecorder } from './VoicePitchRecorder';

export function ApplyDrawer({
  listing,
  open,
  onClose,
  onApplied,
}: {
  listing: any;
  open: boolean;
  onClose: () => void;
  onApplied?: (app: any) => void;
}) {
  const { actor, studentProfile, openAuthModal } = useAuth();
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [experience, setExperience] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [resumeMeta, setResumeMeta] = useState<ResumeFileMeta | null>(null);
  const [existingResumeName, setExistingResumeName] = useState('');
  const [proofTitle, setProofTitle] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [promptAnswer, setPromptAnswer] = useState('');
  const [sharedResume, setSharedResume] = useState(true);
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [voiceUrl, setVoiceUrl] = useState('');
  const [voiceDuration, setVoiceDuration] = useState(0);
  const [shipStarted, setShipStarted] = useState(false);
  const [shipSubmitted, setShipSubmitted] = useState(false);
  const [shipSecondsLeft, setShipSecondsLeft] = useState((listing?.ship_test_minutes || 30) * 60);
  const [shipAnswer, setShipAnswer] = useState('');
  const [shipDemoUrl, setShipDemoUrl] = useState('');
  const [shipBusy, setShipBusy] = useState(false);

  useEffect(() => {
    setShipStarted(false);
    setShipSubmitted(false);
    setShipSecondsLeft((listing?.ship_test_minutes || 30) * 60);
    setShipAnswer('');
    setShipDemoUrl('');
  }, [listing?.id, listing?.ship_test_minutes]);

  useEffect(() => {
    if (!shipStarted || shipSubmitted) return;
    const t = setInterval(() => setShipSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [shipStarted, shipSubmitted]);

  const startShipTest = async () => {
    if (!listing?.id) return;
    setShipBusy(true);
    try {
      await apiFetch(`/v1/ship-tests/${listing.id}/start`, { method: 'POST', body: '{}' });
      setShipStarted(true);
    } finally {
      setShipBusy(false);
    }
  };

  const submitShipTest = async () => {
    if (!listing?.id) return;
    if (shipAnswer.trim().length < 10) {
      setError('Write at least 10 characters for your Ship Test solution.');
      return;
    }
    setShipBusy(true);
    setError(null);
    try {
      await apiFetch(`/v1/ship-tests/${listing.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answerText: shipAnswer.trim(), demoUrl: shipDemoUrl.trim() }),
      });
      setShipSubmitted(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setShipBusy(false);
    }
  };

  useEffect(() => {
    if (actor?.fullName && !fullName) setFullName(actor.fullName);
    if (studentProfile) {
      if (studentProfile.mobile_number && !mobileNumber) setMobileNumber(studentProfile.mobile_number);
      if (studentProfile.experience_summary && !experience) setExperience(studentProfile.experience_summary);
      if (Array.isArray(studentProfile.skills) && studentProfile.skills.length > 0 && !skillsText) {
        setSkillsText(studentProfile.skills.join(', '));
      }
      if (studentProfile.resume_filename && !existingResumeName) {
        setExistingResumeName(studentProfile.resume_filename);
      }
      if (studentProfile.proof_cards?.length > 0 && !proofTitle) {
        const first = studentProfile.proof_cards[0];
        setProofTitle(first.title || '');
        setProofUrl(first.url || '');
      }
    }
  }, [actor, studentProfile]);

  if (!open || !listing) return null;

  const handleResumePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Please upload a resume smaller than 5 MB.');
      return;
    }
    const meta = await readResumeFile(file);
    setResumeMeta(meta);
    setExistingResumeName(meta.filename);
    setSharedResume(true);
    setError(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const coreSkills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (coreSkills.length === 0) {
      setError('Please enter at least one core skill (comma separated).');
      return;
    }
    if (!resumeMeta && !existingResumeName) {
      setError('Please upload your resume (PDF, DOCX, or TXT) to apply.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch<{ application: any; alreadyApplied?: boolean }>(
        `/v1/internships/${listing.id}/applications`,
        {
          method: 'POST',
          body: JSON.stringify({
            fullName: fullName.trim(),
            mobileNumber: mobileNumber.trim(),
            experience: experience.trim(),
            coreSkills,
            resumeFilename: resumeMeta?.filename || existingResumeName,
            resumeExtractedText: resumeMeta?.extractedText || '',
            resumeDataUrl: resumeMeta?.fileBase64
              ? `data:${resumeMeta.mimeType || 'application/pdf'};base64,${resumeMeta.fileBase64}`
              : '',
            voiceIntroDataUrl: voiceUrl,
            voiceIntroDurationSec: voiceDuration,
            proofTitle: proofTitle.trim() || undefined,
            proofUrl: proofUrl.trim() || undefined,
            promptAnswer: promptAnswer.trim(),
            sharedResume,
            confirmedDisclosure: true,
          }),
        }
      );
      setDone(
        res.alreadyApplied
          ? 'Your application was already on file — no duplicate was created.'
          : 'Application submitted with your resume & profile! Direct live chat thread with the hiring team is now open in Inbox.'
      );
      onApplied?.(res.application);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#1C2720]/55 backdrop-blur-xs flex justify-end">
      <div className="bg-[var(--surface-card)] text-[var(--text-ink)] w-full max-w-xl h-full overflow-y-auto overflow-x-hidden ks-scroll p-6 shadow-2xl flex flex-col">
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-[#164C39] dark:text-[#DDF792]">
              Application · {listing.startup_name}
            </p>
            <h2 className="font-display text-xl font-bold mt-0.5 truncate">{listing.title}</h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              {formatINR(listing.stipend_paise)} · {listing.work_mode} · {listing.city}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full ks-pill-surface flex items-center justify-center shrink-0"
            aria-label="Close apply drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!actor ? (
          <div className="my-auto py-12 text-center space-y-4">
            <h3 className="font-display text-xl font-bold">Sign in as a student to apply</h3>
            <p className="text-sm text-[var(--text-muted)] max-w-sm mx-auto">
              Applications are ₹0 for candidates. Upload your resume and chat directly with interviewers in real time.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                openAuthModal();
              }}
              className="ks-btn-primary"
            >
              Sign in / Create Account
            </button>
          </div>
        ) : done ? (
          <div className="my-auto py-12 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl ks-badge-lime flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="font-display text-2xl font-bold">You’re in the pipeline!</h3>
            <p className="text-sm text-[var(--text-muted)] max-w-sm mx-auto">{done}</p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <a href="/student/inbox" className="ks-btn-primary">
                Open Live Inbox
              </a>
              <a href="/student/applications" className="ks-btn-secondary">
                View Timeline
              </a>
              <button type="button" onClick={onClose} className="ks-btn-secondary">
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-4 flex-1">
            {error && (
              <div className="p-3 rounded-xl bg-[#A6412C]/10 border border-[#A6412C]/25 text-xs sm:text-sm text-[#A6412C] break-words">
                {error}
              </div>
            )}

            {/* 1. Full Name & Mobile Number */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">
                  1. Full Name <span className="text-[#A6412C]">*</span>
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Aarav Sharma"
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  2. Mobile Number <span className="text-[#A6412C]">*</span>
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-3.5" />
                  <input
                    type="tel"
                    required
                    minLength={7}
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm"
                  />
                </div>
              </div>
            </div>

            {/* 3. Experience */}
            <div>
              <label className="block text-xs font-bold mb-1">
                3. Experience <span className="text-[#A6412C]">*</span>
              </label>
              <div className="relative">
                <Briefcase className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  required
                  minLength={2}
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  placeholder="e.g., Fresher (2026 Grad) · 1 internship, or 2 years Full-Stack SDE"
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm"
                />
              </div>
            </div>

            {/* 4. Core Skills */}
            <div>
              <label className="block text-xs font-bold mb-1">
                4. Core Skills (comma separated) <span className="text-[#A6412C]">*</span>
              </label>
              <div className="relative">
                <Code2 className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  required
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  placeholder="React, Next.js, Node.js, TypeScript, PostgreSQL, Python"
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm"
                />
              </div>
            </div>

            {/* 5. Resume Upload */}
            <div>
              <label className="block text-xs font-bold mb-1">
                5. Upload Resume (PDF, DOCX, or TXT) <span className="text-[#A6412C]">*</span>
              </label>
              <label className="flex items-center gap-3 p-3.5 rounded-2xl border-2 border-dashed border-[#164C39]/35 bg-[var(--surface-muted)] hover:bg-[#DDF792]/20 cursor-pointer transition-colors">
                <input type="file" accept=".pdf,.doc,.docx,.txt" onChange={handleResumePick} className="sr-only" />
                <div className="w-10 h-10 rounded-xl bg-[#164C39] text-[#DDF792] flex items-center justify-center shrink-0">
                  {resumeMeta || existingResumeName ? <FileText className="w-5 h-5" /> : <Upload className="w-5 h-5" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold truncate">
                    {resumeMeta
                      ? `${resumeMeta.filename} (${Math.max(1, Math.round(resumeMeta.sizeBytes / 1024))} KB)`
                      : existingResumeName
                      ? `Attached: ${existingResumeName} (Click to replace)`
                      : 'Click to upload your Resume (PDF, DOCX, TXT)'}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Shared privately with {listing.startup_name}’s verified hiring team
                  </div>
                </div>
              </label>
            </div>

            {/* Optional Portfolio / Proof Card */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-bold mb-1">Featured Project / Portfolio Title</label>
                <input
                  type="text"
                  value={proofTitle}
                  onChange={(e) => setProofTitle(e.target.value)}
                  placeholder="e.g., KaryaFlow SaaS App"
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Portfolio / GitHub / Live Link</label>
                <div className="relative">
                  <Link2 className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-3.5" />
                  <input
                    type="url"
                    value={proofUrl}
                    onChange={(e) => setProofUrl(e.target.value)}
                    placeholder="https://github.com/..."
                    className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs"
                  />
                </div>
              </div>
            </div>

            {/* 6. Role-Specific Prompt */}
            <div>
              <label className="block text-xs font-bold mb-1">
                6. Role-Specific Note / Prompt <span className="text-[#A6412C]">*</span>
              </label>
              {listing.prompt_question && (
                <p className="text-xs text-[var(--text-muted)] mb-2 bg-[var(--surface-muted)] p-3 rounded-xl border border-[var(--border-subtle)]">
                  “{listing.prompt_question}”
                </p>
              )}
              <textarea
                required
                minLength={5}
                rows={3}
                value={promptAnswer}
                onChange={(e) => setPromptAnswer(e.target.value)}
                placeholder="Tell the interviewer what you've built and why you're a great fit..."
                className="w-full p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm"
              />
            </div>

            {/* 7. Optional 30-Second Browser Voice Pitch */}
            <VoicePitchRecorder
              compact
              value={voiceUrl}
              durationSec={voiceDuration}
              onChange={(url, sec) => {
                setVoiceUrl(url);
                setVoiceDuration(sec);
              }}
            />

            {/* 8. Optional Live Timed Ship Test Micro-Challenge */}
            {listing.ship_test_prompt && (
              <div className="p-4 rounded-2xl bg-[var(--surface-muted)] border border-[#164C39]/30 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#164C39] dark:text-[#DDF792]">
                  <span className="inline-flex items-center gap-1.5">
                    <Timer className="w-4 h-4" /> Live Timed Ship Test ({listing.ship_test_minutes || 30} mins)
                  </span>
                  {shipStarted && !shipSubmitted && (
                    <span className="ks-badge-lime px-2.5 py-0.5 rounded-full font-mono text-[11px]">
                      {Math.floor(shipSecondsLeft / 60)}:{String(shipSecondsLeft % 60).padStart(2, '0')} left
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--text-ink)]">{listing.ship_test_prompt}</p>
                {shipSubmitted ? (
                  <div className="text-xs font-bold text-[#164C39] dark:text-[#DDF792] inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" /> Ship Test submitted — will attach automatically to your application!
                  </div>
                ) : !shipStarted ? (
                  <button type="button" disabled={shipBusy} onClick={startShipTest} className="ks-btn-secondary text-xs min-h-[36px] px-4">
                    Start Timed Ship Test Now
                  </button>
                ) : (
                  <div className="space-y-2">
                    <textarea
                      rows={3}
                      value={shipAnswer}
                      onChange={(e) => setShipAnswer(e.target.value)}
                      placeholder="Write your concise solution, architecture, or code notes..."
                      className="w-full p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs"
                    />
                    <input
                      type="url"
                      value={shipDemoUrl}
                      onChange={(e) => setShipDemoUrl(e.target.value)}
                      placeholder="Optional: GitHub / CodeSandbox / Figma link"
                      className="w-full min-h-[38px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs"
                    />
                    <button type="button" disabled={shipBusy} onClick={submitShipTest} className="ks-badge-lime px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer">
                      {shipBusy ? 'Saving...' : 'Submit Ship Test Solution'}
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="p-4 rounded-2xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#164C39] dark:text-[#DDF792]">
                <FileCheck2 className="w-4 h-4" />
                Exact Sharing Disclosure
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                {listing.startup_name} will receive your Full Name, Mobile Number, Experience, Core Skills, uploaded Resume, and role prompt response, and a direct real-time Inbox chat will open immediately.
              </p>

              <label className="flex items-start gap-2.5 text-xs cursor-pointer pt-1 border-t border-[var(--border-subtle)]">
                <input
                  type="checkbox"
                  required
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-[#164C39]"
                />
                <span>
                  I confirm my details &amp; resume for {listing.startup_name} (₹0 applicant fee guaranteed).
                </span>
              </label>
            </div>

            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <ShieldAlert className="w-4 h-4 text-[#164C39] dark:text-[#DDF792] shrink-0" />
              Zero applicant fees allowed. Report any employer requesting payment.
            </div>

            <div className="pt-2 flex gap-3 pb-4">
              <button type="button" onClick={onClose} className="ks-btn-secondary flex-1">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="ks-btn-primary flex-1">
                {submitting ? 'Submitting...' : 'Submit Application'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
