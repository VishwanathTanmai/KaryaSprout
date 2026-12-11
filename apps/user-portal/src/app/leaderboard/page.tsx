'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Trophy,
  Bookmark,
  Search,
  Linkedin,
  Globe,
  Share2,
  ChevronDown,
  ChevronUp,
  Sprout,
  ArrowLeft,
  CheckCircle2,
  GraduationCap,
  MapPin,
  Trash2,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { ThemeToggle } from '@/components/ThemeToggle';
import { SkeletonList, EmptyState, RetryState } from '@/components/UiPrimitives';
import { AnimatedAvatar3D } from '@/components/AnimatedAvatar3D';
import { AvatarStudioModal } from '@/components/AvatarStudioModal';
import { AVATAR_CATALOG } from '@/lib/avatars';

export default function PublicLeaderboardPage() {
  const { actor, openAuthModal } = useAuth();
  const [tab, setTab] = useState<'public' | 'saved'>('public');
  const [track, setTrack] = useState<'all' | 'internship' | 'job'>('all');
  const [q, setQ] = useState('');
  const [skill, setSkill] = useState('');
  const [entries, setEntries] = useState<any[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (tab === 'saved') {
        if (!actor) {
          setEntries([]);
          setLoading(false);
          return;
        }
        const res = await apiFetch<{ entries: any[] }>('/v1/leaderboard/saved');
        setEntries(res.entries || []);
      } else {
        const qs = new URLSearchParams();
        if (track !== 'all') qs.set('track', track);
        if (q.trim()) qs.set('q', q.trim());
        if (skill.trim()) qs.set('skill', skill.trim());
        const res = await apiFetch<{ entries: any[] }>(`/v1/leaderboard?${qs.toString()}`);
        setEntries(res.entries || []);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [tab, track, q, skill, actor]);

  useEffect(() => {
    load();
  }, [tab, track, actor?.id]);

  const toggleSave = async (entry: any) => {
    if (!actor) return openAuthModal();
    if (entry.is_saved_by_me) {
      await apiFetch(`/v1/leaderboard/${entry.id}/save`, { method: 'DELETE' });
    } else {
      await apiFetch(`/v1/leaderboard/${entry.id}/save`, { method: 'POST', body: JSON.stringify({}) });
    }
    load();
  };

  const unpublishMine = async () => {
    if (!confirm('Remove your score from the public leaderboard? You can re-publish anytime.')) return;
    await apiFetch('/v1/leaderboard/publish', { method: 'DELETE' });
    load();
  };

  const shareEntry = (id: string) => {
    const url = `${window.location.origin}/leaderboard?entry=${id}`;
    navigator.clipboard?.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] text-[var(--text-ink)] overflow-x-hidden pb-16">
      {/* Floating Pill Navbar */}
      <div className="sticky top-3 z-40 px-4 sm:px-6">
        <header className="max-w-5xl mx-auto ks-pill-nav rounded-full px-4 h-14 flex items-center justify-between gap-3 shadow-sm">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <span className="w-8 h-8 rounded-full bg-[#164C39] text-[#DDF792] flex items-center justify-center">
              <Sprout className="w-4 h-4" />
            </span>
            <span className="font-display font-bold text-lg tracking-tight lowercase">karyasprout</span>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link href="/" className="text-xs font-semibold text-[#164C39] dark:text-[#DDF792] hover:underline inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Home
            </Link>
            <ThemeToggle />
            {actor ? (
              <Link href="/student/profile" className="ks-btn-primary min-h-[36px] px-4 py-1 text-xs">
                Update My Score
              </Link>
            ) : (
              <button type="button" onClick={openAuthModal} className="ks-btn-primary min-h-[36px] px-4 py-1 text-xs">
                Join & Rank
              </button>
            )}
          </div>
        </header>
      </div>

      <main className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        {/* Header Banner */}
        <div className="relative rounded-[28px] overflow-hidden border border-[var(--border-subtle)] p-6 sm:p-8 text-center">
          <div
            className="absolute inset-0 bg-cover bg-center opacity-80 dark:opacity-25"
            style={{
              backgroundImage:
                "linear-gradient(180deg, rgba(248,246,239,0.72) 0%, rgba(248,246,239,0.92) 100%), url('/hero-scenery.jpg')",
            }}
            aria-hidden="true"
          />
          <div
            className="hidden dark:block absolute inset-0 bg-gradient-to-b from-[#0E1511]/85 via-[#0E1511]/75 to-[#0E1511]"
            aria-hidden="true"
          />
          <div className="relative z-10 max-w-2xl mx-auto space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 dark:bg-[#151F19]/90 border border-[var(--border-subtle)] text-[#164C39] dark:text-[#DDF792] text-[11px] font-bold">
              <Trophy className="w-3.5 h-3.5" /> PUBLIC BUILDER LEADERBOARD · ZERO PII
            </span>
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight lowercase">
              builder leaderboard
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-muted)]">
              Transparent 8-section resume scores with real-time animated 3D avatars matched to every builder’s name, gender &amp; skills. Save top builders to your personal leaderboard or publish your own score!
            </p>
            <div className="pt-3 flex flex-wrap items-center justify-center gap-3">
              <div className="flex items-center -space-x-2">
                {[AVATAR_CATALOG[0], AVATAR_CATALOG[20], AVATAR_CATALOG[7], AVATAR_CATALOG[23], AVATAR_CATALOG[49]].map((av) => (
                  <div key={av.id} className="pt-2">
                    <AnimatedAvatar3D preset={av} motion={av.defaultMotion} size="xs" showBubble={false} />
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setStudioOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#164C39] text-[#DDF792] text-xs font-bold shadow-sm hover:opacity-95"
              >
                <Sparkles className="w-3.5 h-3.5" /> Explore All 50 3D Avatars
              </button>
            </div>
          </div>
        </div>

        {/* Public vs Saved Tabs + Filters */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-full bg-[var(--surface-muted)] border border-[var(--border-subtle)] self-start">
            <button
              type="button"
              onClick={() => setTab('public')}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-colors flex items-center gap-1.5 ${
                tab === 'public' ? 'bg-[#164C39] text-white' : 'text-[var(--text-muted)]'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" /> Public Leaderboard
            </button>
            <button
              type="button"
              onClick={() => setTab('saved')}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-colors flex items-center gap-1.5 ${
                tab === 'saved' ? 'bg-[#164C39] text-white' : 'text-[var(--text-muted)]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" /> Saved Leaderboard
            </button>
          </div>

          {tab === 'public' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                load();
              }}
              className="flex flex-wrap gap-2"
            >
              <div className="relative">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Name, degree, college..."
                  className="min-h-[40px] pl-9 pr-3 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs"
                />
              </div>
              <input
                value={skill}
                onChange={(e) => setSkill(e.target.value)}
                placeholder="Skill (e.g. React)"
                className="w-32 min-h-[40px] px-3 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs"
              />
              <select
                value={track}
                onChange={(e) => setTrack(e.target.value as any)}
                className="min-h-[40px] px-3 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs"
              >
                <option value="all">All Tracks</option>
                <option value="internship">Internships</option>
                <option value="job">Startup Jobs</option>
              </select>
              <button type="submit" className="ks-btn-lime min-h-[40px] px-4 py-1 text-xs">
                Filter
              </button>
            </form>
          )}
        </div>

        {/* Entries List */}
        {tab === 'saved' && !actor ? (
          <EmptyState
            title="Sign in to view your Saved Leaderboard"
            description="Bookmark top builders from the public leaderboard to compare skills, portfolios, and scores anytime."
            action={
              <button type="button" onClick={openAuthModal} className="ks-btn-primary">
                Sign In / Google
              </button>
            }
          />
        ) : loading ? (
          <SkeletonList count={4} />
        ) : error ? (
          <RetryState message={error} onRetry={load} />
        ) : entries.length === 0 ? (
          <EmptyState
            title={tab === 'saved' ? 'No saved builders yet' : 'Be #1 on the KaryaSprout Leaderboard!'}
            description={
              tab === 'saved'
                ? 'Click "Save" on any profile in the Public Leaderboard to build your saved shortlist.'
                : 'Upload your PDF/DOCX resume in your profile or on the homepage and click "Publish My Score to Public Leaderboard".'
            }
            action={
              <Link href={actor ? '/student/profile' : '/#resume-score'} className="ks-btn-primary">
                Upload Resume & Claim Rank #1
              </Link>
            }
          />
        ) : (
          <div className="space-y-5">
            {/* Animated Top-3 3D Podium Stage */}
            {tab === 'public' && entries.length >= 1 && (
              <div className="ks-card p-6 bg-gradient-to-b from-[#DDF792]/25 via-[var(--surface-card)] to-[var(--surface-card)]">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#164C39] dark:text-[#DDF792] flex items-center gap-1.5">
                    <Trophy className="w-4 h-4" /> Top Builders Dancing &amp; Celebrating Live
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)]">Click any 3D avatar to wave Hi!</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                  {entries.slice(0, 3).map((top) => (
                    <div
                      key={top.id}
                      className={`rounded-2xl p-4 pt-6 border text-center flex flex-col items-center transition-all ${
                        top.rank === 1
                          ? 'bg-[#DDF792]/30 border-[#164C39]/35 shadow-md sm:order-2 sm:-translate-y-2'
                          : top.rank === 2
                          ? 'bg-[var(--surface-muted)] border-[var(--border-subtle)] sm:order-1'
                          : 'bg-[var(--surface-muted)] border-[var(--border-subtle)] sm:order-3'
                      }`}
                    >
                      <span
                        className={`px-3 py-0.5 rounded-full text-[11px] font-extrabold mb-3 ${
                          top.rank === 1
                            ? 'bg-[#164C39] text-[#DDF792]'
                            : 'bg-[var(--surface-card)] border border-[var(--border-subtle)]'
                        }`}
                      >
                        {top.rank === 1 ? '👑 #1 CHAMPION' : top.rank === 2 ? '🥈 #2 DANCING' : '🥉 #3 JUMPING'}
                      </span>
                      <AnimatedAvatar3D
                        name={top.display_name}
                        gender={top.gender}
                        skills={top.skills}
                        degree={top.degree}
                        headline={top.headline}
                        summary={top.structured_profile?.summary}
                        experience={top.structured_profile?.experience}
                        projects={top.structured_profile?.projects}
                        achievements={top.structured_profile?.achievements}
                        certifications={top.structured_profile?.certifications}
                        score={top.total_score}
                        rank={top.rank}
                        avatarId={top.avatar_id || undefined}
                        motion={top.rank === 1 ? 'celebrate' : top.rank === 2 ? 'dance' : 'jump'}
                        size={top.rank === 1 ? 'lg' : 'md'}
                        showBubble
                      />
                      <div className="font-display font-bold text-base mt-2 truncate max-w-full">{top.display_name}</div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate max-w-full">{top.headline}</div>
                      <div className="mt-2 px-3 py-1 rounded-full bg-[#164C39] text-[#DDF792] font-display font-extrabold text-sm">
                        {top.total_score} / 100
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
            {entries.map((entry) => {
              const isExpanded = expandedId === entry.id;
              const isTop3 = entry.rank <= 3;
              return (
                <div
                  key={entry.id}
                  className={`ks-card p-5 transition-all ${
                    entry.is_me ? 'ring-2 ring-[#164C39] dark:ring-[#DDF792]' : ''
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-2xl font-display font-extrabold text-base flex items-center justify-center shrink-0 ${
                          entry.rank === 1
                            ? 'bg-[#DDF792] text-[#164C39] shadow-sm'
                            : isTop3
                            ? 'bg-[#164C39] text-[#DDF792]'
                            : 'bg-[var(--surface-muted)] text-[var(--text-ink)]'
                        }`}
                      >
                        #{entry.rank}
                      </div>

                      <div className="shrink-0 pt-2">
                        <AnimatedAvatar3D
                          name={entry.display_name}
                          gender={entry.gender}
                          skills={entry.skills}
                          degree={entry.degree}
                          headline={entry.headline}
                          summary={entry.structured_profile?.summary}
                          experience={entry.structured_profile?.experience}
                          projects={entry.structured_profile?.projects}
                          achievements={entry.structured_profile?.achievements}
                          certifications={entry.structured_profile?.certifications}
                          score={entry.total_score}
                          rank={entry.rank}
                          avatarId={entry.avatar_id || undefined}
                          motion={entry.avatar_motion || undefined}
                          size="sm"
                          showBubble
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display font-bold text-lg truncate">{entry.display_name}</h2>
                          {entry.is_me && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#164C39] text-[#DDF792]">
                              YOU
                            </span>
                          )}
                          <span className="ks-badge-lime px-2.5 py-0.5 rounded-full text-[11px] font-bold">
                            {entry.tier}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5">{entry.headline}</p>
                        <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] text-[var(--text-muted)]">
                          {entry.degree && (
                            <span className="inline-flex items-center gap-1">
                              <GraduationCap className="w-3.5 h-3.5" /> {entry.degree}
                            </span>
                          )}
                          {entry.college_name && <span>· {entry.college_name}</span>}
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" /> {entry.city}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Score + Save / Share Actions */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <div className="px-3.5 py-2 rounded-2xl bg-[var(--surface-muted)] text-center">
                        <div className="font-display text-2xl font-extrabold text-[#164C39] dark:text-[#DDF792] leading-none">
                          {entry.total_score}
                        </div>
                        <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">/ 100</div>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleSave(entry)}
                        className={`min-h-[40px] px-3.5 rounded-full text-xs font-bold border inline-flex items-center gap-1.5 transition-colors ${
                          entry.is_saved_by_me
                            ? 'bg-[#DDF792] text-[#164C39] border-[#164C39]/30'
                            : 'bg-[var(--surface-card)] border-[var(--border-subtle)] hover:bg-[var(--surface-muted)]'
                        }`}
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                        <span>{entry.is_saved_by_me ? 'Saved' : 'Save'}</span>
                        <span className="opacity-70">({entry.save_count})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => shareEntry(entry.id)}
                        className="w-10 h-10 rounded-full border border-[var(--border-subtle)] hover:bg-[var(--surface-muted)] flex items-center justify-center"
                        title="Copy shareable leaderboard link"
                        aria-label="Share leaderboard link"
                      >
                        {copiedId === entry.id ? (
                          <CheckCircle2 className="w-4 h-4 text-[#164C39]" />
                        ) : (
                          <Share2 className="w-4 h-4" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                        className="w-10 h-10 rounded-full border border-[var(--border-subtle)] hover:bg-[var(--surface-muted)] flex items-center justify-center"
                        aria-label="Toggle 8-section score breakdown"
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Skill Pills & Links */}
                  <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-3 border-t border-[var(--border-subtle)]">
                    <div className="flex flex-wrap gap-1.5">
                      {(entry.skills || []).slice(0, 8).map((s: string) => (
                        <span
                          key={s}
                          className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--surface-muted)]"
                        >
                          {s}
                        </span>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                      {entry.portfolio_url && (
                        <a
                          href={entry.portfolio_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#164C39] dark:text-[#DDF792] hover:underline"
                        >
                          <Globe className="w-3.5 h-3.5" /> Portfolio
                        </a>
                      )}
                      {entry.linkedin_url && (
                        <a
                          href={entry.linkedin_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#164C39] dark:text-[#DDF792] hover:underline"
                        >
                          <Linkedin className="w-3.5 h-3.5" /> LinkedIn
                        </a>
                      )}
                      {entry.is_me && (
                        <button
                          type="button"
                          onClick={unpublishMine}
                          className="inline-flex items-center gap-1 text-[#A6412C] hover:underline"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Unpublish
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Expanded 8-Section Score Breakdown & Structured Profile */}
                  {isExpanded && (
                    <div className="mt-4 pt-4 border-t border-[var(--border-subtle)] space-y-4">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {(entry.breakdown || []).map((b: any) => (
                          <div key={b.key} className="p-3 rounded-xl bg-[var(--surface-muted)] space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-bold">
                              <span className="truncate">{b.label}</span>
                              <span className="font-mono text-[#164C39] dark:text-[#DDF792]">
                                {b.score}/{b.maxScore}
                              </span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-[#1C2720]/10 dark:bg-white/10 overflow-hidden">
                              <div
                                className="h-full bg-[#164C39] dark:bg-[#DDF792] rounded-full"
                                style={{ width: `${Math.round((b.score / b.maxScore) * 100)}%` }}
                              />
                            </div>
                            <div className="text-[10px] text-[var(--text-muted)] truncate">{b.detail}</div>
                          </div>
                        ))}
                      </div>

                      {entry.structured_profile?.summary && (
                        <div className="p-3.5 rounded-xl bg-[var(--surface-muted)] text-xs leading-relaxed">
                          <span className="font-bold text-[#164C39] dark:text-[#DDF792]">Summary: </span>
                          {entry.structured_profile.summary}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          </div>
        )}
      </main>

      <AvatarStudioModal
        open={studioOpen}
        onClose={() => setStudioOpen(false)}
        initialName={actor?.fullName || ''}
        initialGender={actor?.gender || 'auto'}
        selectedAvatarId={actor?.avatarId || ''}
      />
    </div>
  );
}

