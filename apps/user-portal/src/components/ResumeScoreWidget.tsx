'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Upload,
  FileText,
  Sparkles,
  CheckCircle2,
  Loader2,
  Linkedin,
  Globe,
  TrendingUp,
  Trophy,
  Award,
  Briefcase,
  FolderGit2,
  GraduationCap,
  BadgeCheck,
  ArrowRight,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from './AuthProvider';
import { AnimatedAvatar3D } from './AnimatedAvatar3D';
import { AvatarStudioModal } from './AvatarStudioModal';
import { matchAvatarsFromResume, type AvatarMotion, type AvatarPreset3D } from '@/lib/avatars';

export interface StructuredResumeProfile {
  detectedName?: string;
  summary: string;
  degree: string;
  skills: string[];
  experience: string[];
  projects: string[];
  achievements: string[];
  certifications: string[];
  detectedLinkedin: string;
  detectedPortfolio: string;
}

export interface ResumeAnalysis {
  totalScore: number;
  tier: string;
  breakdown: Array<{
    key: string;
    label: string;
    score: number;
    maxScore: number;
    detail: string;
  }>;
  structured?: StructuredResumeProfile;
  suggestions: string[];
  detectedKeywords: string[];
}

export interface ResumeFileMeta {
  filename: string;
  sizeBytes: number;
  mimeType: string;
  extractedText: string;
  fileBase64?: string;
}

const SCAN_STEPS = [
  'Reading PDF / DOCX resume & extracting text...',
  'Parsing Summary, Degree, Skills & Experience...',
  'Evaluating Projects, Achievements & Certifications...',
  'Computing 8-section score & Leaderboard Rank...',
];

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function readResumeFile(file: File): Promise<ResumeFileMeta> {
  const buf = await file.arrayBuffer();
  const fileBase64 = arrayBufferToBase64(buf);
  let extractedText = '';
  if (file.name.toLowerCase().endsWith('.txt') || file.type.startsWith('text/')) {
    extractedText = new TextDecoder('utf-8').decode(buf).slice(0, 35000);
  }
  return {
    filename: file.name,
    sizeBytes: file.size,
    mimeType: file.type || 'application/pdf',
    extractedText,
    fileBase64,
  };
}

export function ResumeScoreWidget({
  initialFilename = '',
  initialScore,
  linkedinUrl = '',
  portfolioUrl = '',
  skills = [],
  proofCardsCount = 0,
  collegeName = '',
  degree = '',
  availability = '',
  compact = false,
  onAnalyzed,
  onFileSelected,
  onLinksChange,
}: {
  initialFilename?: string;
  initialScore?: ResumeAnalysis | null;
  linkedinUrl?: string;
  portfolioUrl?: string;
  skills?: string[];
  proofCardsCount?: number;
  collegeName?: string;
  degree?: string;
  availability?: string;
  compact?: boolean;
  onAnalyzed?: (analysis: ResumeAnalysis, fileMeta: ResumeFileMeta | null) => void;
  onFileSelected?: (meta: ResumeFileMeta) => void;
  onLinksChange?: (links: { linkedinUrl: string; portfolioUrl: string }) => void;
}) {
  const { actor, openAuthModal } = useAuth();
  const [fileMeta, setFileMeta] = useState<ResumeFileMeta | null>(
    initialFilename ? { filename: initialFilename, sizeBytes: 0, mimeType: 'application/pdf', extractedText: '' } : null
  );
  const [localLinkedIn, setLocalLinkedIn] = useState(linkedinUrl);
  const [localPortfolio, setLocalPortfolio] = useState(portfolioUrl);
  const [localName, setLocalName] = useState(actor?.fullName || '');
  const [localGender, setLocalGender] = useState<string>(actor?.gender && actor.gender !== 'unspecified' ? actor.gender : 'auto');
  const [selectedAvatarId, setSelectedAvatarId] = useState<string>(actor?.avatarId || '');
  const [selectedMotion, setSelectedMotion] = useState<AvatarMotion | ''>((actor?.avatarMotion as AvatarMotion) || '');
  const [resumeMatches, setResumeMatches] = useState<AvatarPreset3D[]>([]);
  const [resumeMatchReasons, setResumeMatchReasons] = useState<string[]>([]);
  const [resumePersona, setResumePersona] = useState<string>('');
  const [resumeBadges, setResumeBadges] = useState<string[]>([]);
  const [studioOpen, setStudioOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanStep, setScanStep] = useState(0);
  const [analysis, setAnalysis] = useState<ResumeAnalysis | null>(initialScore || null);
  const [predictedRank, setPredictedRank] = useState<number | null>(null);
  const [publishedRank, setPublishedRank] = useState<number | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [displayScore, setDisplayScore] = useState(initialScore?.totalScore || 0);
  const [viewMode, setViewMode] = useState<'scores' | 'structured'>('scores');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLocalLinkedIn(linkedinUrl);
  }, [linkedinUrl]);

  useEffect(() => {
    setLocalPortfolio(portfolioUrl);
  }, [portfolioUrl]);

  useEffect(() => {
    if (actor?.fullName && !localName) setLocalName(actor.fullName);
    if (actor?.gender && actor.gender !== 'unspecified' && localGender === 'auto') setLocalGender(actor.gender);
    if (actor?.avatarId && !selectedAvatarId) setSelectedAvatarId(actor.avatarId);
  }, [actor?.fullName, actor?.gender, actor?.avatarId]);

  const computedMatch = matchAvatarsFromResume({
    name:
      localName ||
      analysis?.structured?.detectedName ||
      actor?.fullName ||
      fileMeta?.filename?.replace(/\.(pdf|docx|txt)$/i, '') ||
      'Builder',
    gender: localGender,
    skills: analysis?.detectedKeywords?.length ? analysis.detectedKeywords : skills,
    degree: analysis?.structured?.degree || degree,
    summary: analysis?.structured?.summary,
    experience: analysis?.structured?.experience,
    projects: analysis?.structured?.projects,
    achievements: analysis?.structured?.achievements,
    certifications: analysis?.structured?.certifications,
    score: analysis?.totalScore,
    rank: publishedRank || predictedRank || undefined,
    preferredAvatarId: selectedAvatarId || undefined,
    preferredMotion: selectedMotion || undefined,
  });
  const liveAvatar = computedMatch.primary;
  const activeTopMatches = resumeMatches.length > 0 ? resumeMatches : computedMatch.topMatches;
  const activeReasons = resumeMatchReasons.length > 0 ? resumeMatchReasons : computedMatch.matchReasons;
  const activePersona = resumePersona || computedMatch.resumePersona;
  const activeBadges = resumeBadges.length > 0 ? resumeBadges : computedMatch.earnedBadges;

  useEffect(() => {
    if (initialScore && !analysis) {
      setAnalysis({
        ...initialScore,
        breakdown: Array.isArray(initialScore.breakdown) ? initialScore.breakdown : [],
        suggestions: Array.isArray(initialScore.suggestions) ? initialScore.suggestions : [],
        detectedKeywords: Array.isArray(initialScore.detectedKeywords) ? initialScore.detectedKeywords : [],
      });
    }
  }, [initialScore]);

  useEffect(() => {
    const target = analysis?.totalScore ?? 0;
    if (target === displayScore) return;
    const step = target > displayScore ? 2 : -2;
    const t = setInterval(() => {
      setDisplayScore((prev) => {
        const next = prev + step;
        if ((step > 0 && next >= target) || (step < 0 && next <= target)) {
          clearInterval(t);
          return target;
        }
        return next;
      });
    }, 18);
    return () => clearInterval(t);
  }, [analysis?.totalScore]);

  const runAnalysis = async (
    nextFile: ResumeFileMeta | null = fileMeta,
    li = localLinkedIn,
    pf = localPortfolio
  ) => {
    setScanning(true);
    setError(null);
    setPublishedRank(null);
    setScanStep(0);

    const s1 = setTimeout(() => setScanStep(1), 240);
    const s2 = setTimeout(() => setScanStep(2), 520);
    const s3 = setTimeout(() => setScanStep(3), 780);

    try {
      const [res] = await Promise.all([
        apiFetch<{
          analysis: ResumeAnalysis;
          detectedName?: string;
          recommendedAvatar?: { preset: AvatarPreset3D; motion: AvatarMotion };
          resumeMatchedAvatars?: AvatarPreset3D[];
          matchReasons?: string[];
          resumePersona?: string;
          earnedBadges?: string[];
          predictedRank?: number;
        }>('/v1/student/resume/analyze', {
          method: 'POST',
          body: JSON.stringify({
            resumeFilename: nextFile?.filename || undefined,
            resumeSizeBytes: nextFile?.sizeBytes || 0,
            extractedText: nextFile?.extractedText || '',
            fileBase64: nextFile?.fileBase64 || undefined,
            mimeType: nextFile?.mimeType || undefined,
            linkedinUrl: li,
            portfolioUrl: pf,
            skills,
            proofCardsCount,
            collegeName,
            degree,
            availability,
            name: localName || actor?.fullName || undefined,
            gender: localGender,
          }),
        }),
        new Promise((resolve) => setTimeout(resolve, 980)),
      ]);
      setAnalysis(res.analysis);
      setPredictedRank(res.predictedRank ?? null);
      if (res.detectedName && !localName.trim()) {
        setLocalName(res.detectedName);
      }
      if (res.recommendedAvatar?.preset?.id) {
        setSelectedAvatarId(res.recommendedAvatar.preset.id);
        setSelectedMotion(res.recommendedAvatar.motion);
      }
      if (Array.isArray(res.resumeMatchedAvatars)) {
        setResumeMatches(res.resumeMatchedAvatars);
      }
      if (Array.isArray(res.matchReasons)) {
        setResumeMatchReasons(res.matchReasons);
      }
      if (res.resumePersona) setResumePersona(res.resumePersona);
      if (Array.isArray(res.earnedBadges)) setResumeBadges(res.earnedBadges);
      if (res.analysis.structured?.detectedLinkedin && !li) {
        setLocalLinkedIn(res.analysis.structured.detectedLinkedin);
      }
      if (res.analysis.structured?.detectedPortfolio && !pf) {
        setLocalPortfolio(res.analysis.structured.detectedPortfolio);
      }
      onAnalyzed?.(res.analysis, nextFile);
    } catch (err: any) {
      setError(err?.message || 'Unable to parse resume right now.');
    } finally {
      clearTimeout(s1);
      clearTimeout(s2);
      clearTimeout(s3);
      setScanning(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Please upload a resume smaller than 5 MB.');
      return;
    }
    const meta = await readResumeFile(file);
    setFileMeta(meta);
    onFileSelected?.(meta);
    await runAnalysis(meta, localLinkedIn, localPortfolio);
  };

  const publishToLeaderboard = async () => {
    if (!actor) {
      openAuthModal();
      return;
    }
    if (!analysis) return;
    setPublishing(true);
    setError(null);
    try {
      const res = await apiFetch<{ rank: number }>('/v1/leaderboard/publish', {
        method: 'POST',
        body: JSON.stringify({
          displayName: localName.trim() || undefined,
          degree: analysis.structured?.degree || degree || undefined,
          collegeName: collegeName || undefined,
          linkedinUrl: localLinkedIn || analysis.structured?.detectedLinkedin || undefined,
          portfolioUrl: localPortfolio || analysis.structured?.detectedPortfolio || undefined,
          skills: analysis.detectedKeywords || skills || [],
          totalScore: analysis.totalScore,
          tier: analysis.tier,
          structured: analysis.structured || {},
          breakdown: analysis.breakdown || [],
          gender: localGender === 'auto' ? liveAvatar.inferredGender : localGender,
          avatarId: selectedAvatarId || liveAvatar.preset.id,
          avatarMotion: selectedMotion || liveAvatar.motion,
        }),
      });
      setPublishedRank(res.rank);
      setPredictedRank(res.rank);
    } catch (err: any) {
      setError(err?.message || 'Failed to publish to leaderboard.');
    } finally {
      setPublishing(false);
    }
  };

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (displayScore / 100) * circumference;

  return (
    <div className="ks-card p-5 sm:p-6 space-y-4 overflow-hidden min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#164C39] dark:text-[#DDF792]">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>8-Section Resume Parser & Public Leaderboard</span>
          </div>
          <h3 className="font-display text-lg font-bold mt-0.5">
            {compact ? 'Upload Resume & Score' : 'Structured Career Profile & Live Score'}
          </h3>
        </div>
        {analysis && !scanning && (
          <div className="flex items-center gap-1.5 shrink-0">
            {predictedRank && (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#1C2720] text-[#DDF792]">
                Rank #{predictedRank}
              </span>
            )}
            <span className="ks-badge-lime px-3 py-1 rounded-full text-xs font-bold">
              {analysis.tier}
            </span>
          </div>
        )}
      </div>

      {/* Live Real-Time 3D Avatar Companion (reacts to Name, Gender & Resume Skills) */}
      <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#164C39]/10 via-[#DDF792]/25 to-[#818CF8]/10 border border-[var(--border-subtle)] flex flex-col sm:flex-row items-center gap-4">
        <AnimatedAvatar3D
          preset={liveAvatar.preset}
          name={localName || actor?.fullName || 'Builder'}
          motion={scanning ? 'jump' : liveAvatar.motion}
          greeting={scanning ? 'Scanning!' : liveAvatar.greeting}
          size="md"
          showBubble
        />
        <div className="flex-1 min-w-0 w-full space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#164C39] dark:text-[#DDF792]">
                Your Animated 3D Leaderboard Avatar · #{String(liveAvatar.preset.number).padStart(2, '0')} {liveAvatar.preset.label}
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                Auto-matched by name, gender &amp; resume skills ({liveAvatar.inferredDomain.toUpperCase()})
              </div>
            </div>
            <button
              type="button"
              onClick={() => setStudioOpen(true)}
              className="px-3 py-1.5 rounded-full bg-[#164C39] text-[#DDF792] text-[11px] font-bold hover:opacity-90 shrink-0"
            >
              Browse 50 3D Avatars
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={localName}
              onChange={(e) => {
                setLocalName(e.target.value);
                if (!selectedAvatarId) setSelectedAvatarId('');
              }}
              placeholder="Your name (updates 3D avatar live)"
              className="sm:col-span-5 h-9 px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs"
            />
            <div className="sm:col-span-7 flex flex-wrap items-center gap-1">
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
                    setLocalGender(g.id);
                    setSelectedAvatarId('');
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                    localGender === g.id
                      ? 'bg-[#164C39] text-white dark:bg-[#DDF792] dark:text-[#122019]'
                      : 'ks-pill-surface'
                  }`}
                >
                  {g.label}
                </button>
              ))}
              {(['wave', 'jump', 'dance', 'celebrate'] as AvatarMotion[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSelectedMotion(m)}
                  className={`px-2 py-1 rounded-full text-[10px] font-bold transition-colors ${
                    liveAvatar.motion === m
                      ? 'ks-badge-lime shadow-xs'
                      : 'ks-pill-surface'
                  }`}
                >
                  {m === 'wave' ? '👋 Hi' : m === 'jump' ? '🦘 Jump' : m === 'dance' ? '🕺 Dance' : '🎉 Party'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* File Dropzone */}
      <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-[#164C39]/30 bg-[var(--surface-muted)] hover:bg-[#DDF792]/20 transition-colors p-4 text-center">
        <input type="file" accept=".pdf,.doc,.docx,.txt" onChange={handleFileChange} className="sr-only" />
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#164C39] text-[#DDF792] flex items-center justify-center shrink-0">
            {fileMeta ? <FileText className="w-5 h-5" /> : <Upload className="w-5 h-5" />}
          </div>
          <div className="text-left min-w-0">
            <div className="text-sm font-bold truncate max-w-[280px]">
              {fileMeta ? fileMeta.filename : 'Upload Resume (PDF, DOCX, or TXT)'}
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              {fileMeta
                ? `${fileMeta.sizeBytes ? `${Math.max(1, Math.round(fileMeta.sizeBytes / 1024))} KB · ` : ''}Parsed into Summary, Skills, Experience, Projects, Achievements, Certs & Degree`
                : 'Real PDF/DOCX extraction — see your structured profile & live leaderboard rank'}
            </div>
          </div>
        </div>
      </label>

      {onLinksChange && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="relative min-w-0">
            <Linkedin className="w-4 h-4 text-[#164C39]/60 absolute left-3 top-3.5" />
            <input
              type="url"
              value={localLinkedIn}
              onChange={(e) => {
                setLocalLinkedIn(e.target.value);
                onLinksChange({ linkedinUrl: e.target.value, portfolioUrl: localPortfolio });
              }}
              placeholder="https://linkedin.com/in/you"
              className="w-full min-w-0 min-h-[44px] pl-9 pr-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs"
            />
          </div>
          <div className="relative min-w-0">
            <Globe className="w-4 h-4 text-[#164C39]/60 absolute left-3 top-3.5" />
            <input
              type="url"
              value={localPortfolio}
              onChange={(e) => {
                setLocalPortfolio(e.target.value);
                onLinksChange({ linkedinUrl: localLinkedIn, portfolioUrl: e.target.value });
              }}
              placeholder="https://yourportfolio.dev or github.com/you"
              className="w-full min-w-0 min-h-[44px] pl-9 pr-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs"
            />
          </div>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-[#A6412C]/10 text-xs text-[#A6412C] break-words">{error}</div>
      )}

      {scanning ? (
        <div className="p-5 rounded-2xl bg-[#1C2720] text-white space-y-3">
          <div className="flex items-center gap-2.5 text-sm font-bold text-[#DDF792]">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>Extracting Structured Career Profile...</span>
          </div>
          <div className="w-full h-2 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-[#DDF792] rounded-full transition-all duration-300"
              style={{ width: `${((scanStep + 1) / SCAN_STEPS.length) * 100}%` }}
            />
          </div>
          <ul className="space-y-1.5 text-xs">
            {SCAN_STEPS.map((label, i) => (
              <li
                key={label}
                className={`flex items-center gap-2 transition-opacity ${
                  i <= scanStep ? 'opacity-100 text-white' : 'opacity-40 text-white/60'
                }`}
              >
                <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${i < scanStep ? 'text-[#DDF792]' : 'text-white/40'}`} />
                <span className="truncate">{label}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : analysis ? (
        <div className="space-y-4">
          {/* Resume-Generated 3D Avatar Squad & Match Breakdown */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-[#DDF792]/30 via-[var(--surface-muted)] to-[#818CF8]/10 border border-[#164C39]/20 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#164C39] dark:text-[#DDF792] flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> 3D Avatars Generated From Your Resume
                </div>
                <div className="font-display font-bold text-sm mt-0.5">
                  Persona: {activePersona} · #{String(liveAvatar.preset.number).padStart(2, '0')} {liveAvatar.preset.label}
                </div>
              </div>
              {activeBadges.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {activeBadges.map((b) => (
                    <span
                      key={b}
                      className="px-2 py-0.5 rounded-full bg-white/85 dark:bg-[#151F19] border border-[var(--border-subtle)] text-[10px] font-bold"
                    >
                      {b}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Why this 3D Avatar was matched from your resume */}
            {activeReasons.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {activeReasons.map((reason) => (
                  <span
                    key={reason}
                    className="px-2.5 py-1 rounded-full bg-[#164C39]/10 dark:bg-[#DDF792]/15 text-[#164C39] dark:text-[#DDF792] text-[10px] font-semibold"
                  >
                    ✓ {reason}
                  </span>
                ))}
              </div>
            )}

            {/* Top 6 Resume-Matched Animated 3D Avatars Selector */}
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                Top 6 3D Avatars Matched to Your Resume (Click any to switch live)
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {activeTopMatches.map((av, idx) => {
                  const isPicked = liveAvatar.preset.id === av.id;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => {
                        setSelectedAvatarId(av.id);
                        setLocalGender(av.gender);
                      }}
                      className={`relative rounded-xl p-2 pt-4 text-center border transition-all flex flex-col items-center ${
                        isPicked
                          ? 'bg-white dark:bg-[#151F19] border-[#164C39] ring-2 ring-[#164C39]/35 shadow-sm -translate-y-0.5'
                          : 'bg-white/65 dark:bg-[#151F19]/65 border-[var(--border-subtle)] hover:border-[#164C39]/40'
                      }`}
                    >
                      {idx === 0 && (
                        <span className="absolute -top-2 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-[#164C39] text-[#DDF792] text-[9px] font-extrabold whitespace-nowrap">
                          Best Fit
                        </span>
                      )}
                      <AnimatedAvatar3D
                        preset={av}
                        name={localName || analysis.structured?.detectedName || av.label}
                        motion={isPicked ? liveAvatar.motion : av.defaultMotion}
                        size="xs"
                        showBubble={false}
                        interactive={false}
                      />
                      <span className="text-[10px] font-bold truncate w-full mt-1">
                        {av.label.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Switch between Score Breakdown & TryEngage-style Extracted Structured Profile */}
          <div className="inline-flex p-1 rounded-full bg-[var(--surface-muted)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setViewMode('scores')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                viewMode === 'scores' ? 'bg-[#164C39] text-white' : 'text-[var(--text-muted)]'
              }`}
            >
              8-Section Score
            </button>
            <button
              type="button"
              onClick={() => setViewMode('structured')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                viewMode === 'structured' ? 'bg-[#164C39] text-white' : 'text-[var(--text-muted)]'
              }`}
            >
              Extracted Profile
            </button>
          </div>

          {viewMode === 'scores' ? (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center p-4 rounded-2xl bg-[var(--surface-muted)]">
              <div className="sm:col-span-4 flex flex-col items-center justify-center">
                <div className="relative w-28 h-28 flex items-center justify-center">
                  <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                    <circle cx="50" cy="50" r={radius} fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="9" />
                    <circle
                      cx="50"
                      cy="50"
                      r={radius}
                      fill="none"
                      stroke={displayScore >= 70 ? '#164C39' : displayScore >= 40 ? '#CA8A04' : '#A6412C'}
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={dashOffset}
                      className="transition-all duration-500"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-display text-3xl font-bold leading-none">{displayScore}</span>
                    <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] mt-0.5">/ 100</span>
                  </div>
                </div>
                <div className="text-xs font-bold text-[#164C39] dark:text-[#DDF792] mt-1">{analysis.tier}</div>
              </div>

              <div className="sm:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 min-w-0">
                {(analysis.breakdown || []).map((b) => (
                  <div key={b.key} className="space-y-0.5 min-w-0">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold truncate">{b.label}</span>
                      <span className="font-mono font-bold text-[#164C39] dark:text-[#DDF792] shrink-0">
                        {b.score}/{b.maxScore}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#1C2720]/10 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-[#164C39] dark:bg-[#DDF792] rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.round((b.score / (b.maxScore || 1)) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* TryEngage-Style Structured Profile Cards */
            <div className="p-4 rounded-2xl bg-[var(--surface-muted)] space-y-3 text-xs">
              {analysis.structured?.summary && (
                <div>
                  <div className="font-bold text-[#164C39] dark:text-[#DDF792] uppercase text-[10px]">Summary</div>
                  <p className="mt-0.5 leading-relaxed">{analysis.structured.summary}</p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                  <div className="font-bold flex items-center gap-1.5 text-[#164C39] dark:text-[#DDF792]">
                    <GraduationCap className="w-3.5 h-3.5" /> Degree & Education
                  </div>
                  <p className="mt-1 text-[var(--text-muted)]">
                    {analysis.structured?.degree || 'Not detected yet — include B.Tech / B.E. / Degree in resume'}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                  <div className="font-bold flex items-center gap-1.5 text-[#164C39] dark:text-[#DDF792]">
                    <BadgeCheck className="w-3.5 h-3.5" /> Certifications ({analysis.structured?.certifications?.length || 0})
                  </div>
                  <p className="mt-1 text-[var(--text-muted)] truncate">
                    {analysis.structured?.certifications?.[0] || 'None detected yet'}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                  <div className="font-bold flex items-center gap-1.5 text-[#164C39] dark:text-[#DDF792]">
                    <Briefcase className="w-3.5 h-3.5" /> Experience ({analysis.structured?.experience?.length || 0})
                  </div>
                  <p className="mt-1 text-[var(--text-muted)] line-clamp-2">
                    {analysis.structured?.experience?.[0] || 'Add internships or work roles'}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                  <div className="font-bold flex items-center gap-1.5 text-[#164C39] dark:text-[#DDF792]">
                    <FolderGit2 className="w-3.5 h-3.5" /> Projects ({analysis.structured?.projects?.length || 0})
                  </div>
                  <p className="mt-1 text-[var(--text-muted)] line-clamp-2">
                    {analysis.structured?.projects?.[0] || 'Add shipped projects with links'}
                  </p>
                </div>
              </div>

              {analysis.structured?.achievements && analysis.structured.achievements.length > 0 && (
                <div className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                  <div className="font-bold flex items-center gap-1.5 text-[#164C39] dark:text-[#DDF792]">
                    <Award className="w-3.5 h-3.5" /> Achievements & Impact
                  </div>
                  <ul className="mt-1 space-y-0.5 text-[var(--text-muted)]">
                    {analysis.structured.achievements.slice(0, 3).map((a, i) => (
                      <li key={i}>• {a}</li>
                    ))}
                  </ul>
                </div>
              )}

              {Array.isArray(analysis.detectedKeywords) && analysis.detectedKeywords.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {analysis.detectedKeywords.map((sk) => (
                    <span
                      key={sk}
                      className="px-2.5 py-0.5 rounded-full bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[11px] font-semibold"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Publish to Public Leaderboard Callout */}
          {publishedRank ? (
            <div className="p-3.5 rounded-2xl bg-[#DDF792]/55 dark:bg-[#164C39]/35 border border-[#164C39]/30 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#164C39] dark:text-[#DDF792] flex items-center gap-1.5">
                <Trophy className="w-4 h-4 shrink-0" /> Published live! You are currently Rank #{publishedRank} on the Public Leaderboard.
              </span>
              <Link href="/leaderboard" className="font-bold underline text-[#164C39] dark:text-[#DDF792]">
                View Leaderboard →
              </Link>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={publishing}
                onClick={publishToLeaderboard}
                className="ks-btn-primary flex-1 text-xs"
              >
                <Trophy className="w-4 h-4" />
                {publishing
                  ? 'Publishing...'
                  : actor
                  ? 'Publish My Score to Public Leaderboard'
                  : 'Sign In to Publish on Public Leaderboard'}
              </button>
              <Link href="/leaderboard" className="ks-btn-secondary text-xs">
                View Leaderboard <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}

          {Array.isArray(analysis.suggestions) && analysis.suggestions.length > 0 && !compact && (
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-[#164C39] dark:text-[#DDF792]" /> Top Ways to Climb the Leaderboard
              </div>
              <ul className="space-y-1 text-xs text-[var(--text-muted)]">
                {analysis.suggestions.slice(0, 3).map((s) => (
                  <li key={s} className="flex items-start gap-1.5">
                    <span className="text-[#164C39] dark:text-[#DDF792] font-bold">→</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : null}

      <button
        type="button"
        disabled={scanning}
        onClick={() => runAnalysis(fileMeta, localLinkedIn, localPortfolio)}
        className="ks-btn-lime w-full text-xs"
      >
        {scanning ? 'Scanning Resume...' : analysis ? 'Re-Analyze 8 Sections' : 'Analyze Resume & Predict Rank'}
      </button>

      <AvatarStudioModal
        open={studioOpen}
        onClose={() => setStudioOpen(false)}
        initialName={localName || actor?.fullName || ''}
        initialGender={localGender}
        initialSkills={Array.isArray(analysis?.detectedKeywords) && analysis.detectedKeywords.length > 0 ? analysis.detectedKeywords : skills}
        selectedAvatarId={selectedAvatarId || liveAvatar.preset.id}
        selectedMotion={liveAvatar.motion}
        onSelect={(sel) => {
          setSelectedAvatarId(sel.avatarId);
          setLocalGender(sel.gender);
          setSelectedMotion(sel.motion);
        }}
      />
    </div>
  );
}
