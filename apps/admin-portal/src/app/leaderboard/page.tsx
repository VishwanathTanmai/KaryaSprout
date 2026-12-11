'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Trophy, Bookmark, Globe, Linkedin, GraduationCap, MapPin, ChevronDown, ChevronUp, Sparkles, Send, CheckCircle2, Search } from 'lucide-react';
import { adminFetch } from '@/lib/api';
import { useAdminAuth } from '@/components/AdminAuthProvider';
import { AdminShell } from '@/components/AdminShell';
import { AnimatedAvatar3D } from '@/components/AnimatedAvatar3D';
import { AvatarStudioModal } from '@/components/AvatarStudioModal';

export default function AdminLeaderboardPage() {
  const { actor } = useAdminAuth();
  const [tab, setTab] = useState<'public' | 'saved'>('public');
  const [entries, setEntries] = useState<any[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  // Feature #2: Reverse-Recruiting Talent Radar Filters + Direct Invite to Apply
  const [skillFilter, setSkillFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [minScoreFilter, setMinScoreFilter] = useState(0);
  const [myRoles, setMyRoles] = useState<any[]>([]);
  const [inviteTarget, setInviteTarget] = useState<any | null>(null);
  const [inviteListingId, setInviteListingId] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteNotice, setInviteNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!actor) return;
    adminFetch<{ roles: any[] }>('/v1/founder/roles')
      .then((res) => {
        const list = res.roles || [];
        setMyRoles(list);
        if (list[0]) setInviteListingId(list[0].id);
      })
      .catch(() => {});
  }, [actor]);

  const sendTalentInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteTarget) return;
    setInviteBusy(true);
    setError(null);
    try {
      await adminFetch('/v1/founder/invites', {
        method: 'POST',
        body: JSON.stringify({
          studentProfileId: inviteTarget.profile_id,
          listingId: inviteListingId || null,
          message:
            inviteMessage.trim() ||
            `We loved your Builder Score (${inviteTarget.total_score}/100) and skills — we'd love to invite you to apply directly!`,
        }),
      });
      setInviteNotice(`Direct invite sent in real time to ${inviteTarget.display_name}!`);
      setInviteTarget(null);
      setInviteMessage('');
    } catch (err: any) {
      setError(err.message || 'Could not send invite');
    } finally {
      setInviteBusy(false);
    }
  };

  const filteredEntries = entries.filter((e) => {
    if (minScoreFilter > 0 && Number(e.total_score || 0) < minScoreFilter) return false;
    if (cityFilter.trim() && !String(e.city || '').toLowerCase().includes(cityFilter.trim().toLowerCase())) return false;
    if (skillFilter.trim()) {
      const q = skillFilter.trim().toLowerCase();
      const hasSkill = (e.skills || []).some((s: string) => s.toLowerCase().includes(q));
      if (!hasSkill) return false;
    }
    return true;
  });

  const load = useCallback(async () => {
    setError(null);
    try {
      const path = tab === 'saved' ? '/v1/leaderboard/saved' : '/v1/leaderboard';
      const res = await adminFetch<{ entries: any[]; syncedAt: string }>(path);
      setEntries(res.entries || []);
      setSyncedAt(res.syncedAt);
    } catch (err: any) {
      setError(err.message);
    }
  }, [tab]);

  useEffect(() => {
    if (actor || tab === 'public') load();
  }, [load, actor, tab]);

  const toggleSave = async (entry: any) => {
    if (entry.is_saved_by_me) {
      await adminFetch(`/v1/leaderboard/${entry.id}/save`, { method: 'DELETE' });
    } else {
      await adminFetch(`/v1/leaderboard/${entry.id}/save`, { method: 'POST', body: JSON.stringify({}) });
    }
    load();
  };

  return (
    <AdminShell
      title="Public & Saved Builder Leaderboard"
      subtitle="Inspect top-ranked candidates by their 8-section resume score, portfolio & LinkedIn, and bookmark favorites."
      onRefresh={load}
      syncedAt={syncedAt}
    >
      {error && <div className="mb-4 p-4 rounded-2xl bg-[#A6412C]/10 text-sm text-[#A6412C]">{error}</div>}
      {inviteNotice && (
        <div className="mb-4 p-4 rounded-2xl ks-badge-lime text-sm font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {inviteNotice}
        </div>
      )}

      {/* Talent Radar Reverse-Recruiting Filter Bar */}
      <div className="ks-card p-4 mb-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" />
          <input
            type="text"
            value={skillFilter}
            onChange={(e) => setSkillFilter(e.target.value)}
            placeholder="Filter skill (e.g. React, Python, Node)..."
            className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs"
          />
        </div>
        <input
          type="text"
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          placeholder="Filter city (e.g. Hyderabad, Bengaluru)..."
          className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs"
        />
        <select
          value={minScoreFilter}
          onChange={(e) => setMinScoreFilter(Number(e.target.value))}
          className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs font-semibold"
        >
          <option value={0}>Any Builder Score</option>
          <option value={60}>Score 60+</option>
          <option value={75}>Score 75+</option>
          <option value={85}>Score 85+ (Top Builders)</option>
        </select>
      </div>

      {/* Inline Direct Invite to Apply Drawer/Card */}
      {inviteTarget && (
        <form onSubmit={sendTalentInvite} className="ks-card p-5 mb-5 border-2 border-[#164C39] dark:border-[#DDF792] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base">
              Send Direct Invite to Apply → {inviteTarget.display_name}
            </h3>
            <button type="button" onClick={() => setInviteTarget(null)} className="text-xs underline">
              Cancel
            </button>
          </div>
          {myRoles.length > 0 && (
            <select
              value={inviteListingId}
              onChange={(e) => setInviteListingId(e.target.value)}
              className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs"
            >
              <option value="">General Invite (any open role)</option>
              {myRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  Role: {r.title} ({r.status})
                </option>
              ))}
            </select>
          )}
          <textarea
            rows={2}
            required
            value={inviteMessage}
            onChange={(e) => setInviteMessage(e.target.value)}
            placeholder={`Hi ${inviteTarget.display_name}, we saw your ${inviteTarget.total_score}/100 Builder Score and would love to fast-track your application!`}
            className="w-full p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs"
          />
          <p className="text-[11px] text-[var(--text-muted)]">
            When {inviteTarget.display_name} accepts this invite, their full Builder Profile, skills, links &amp; resume will automatically appear in your <strong>Applicant Pipeline</strong> and open a live chat thread.
          </p>
          <button type="submit" disabled={inviteBusy} className="ks-btn-primary text-xs">
            <Send className="w-3.5 h-3.5" /> {inviteBusy ? 'Sending Live Invite...' : 'Send Direct Invite'}
          </button>
        </form>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="inline-flex p-1 rounded-full bg-[var(--surface-muted)] border border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setTab('public')}
            className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 ${
              tab === 'public' ? 'bg-[#164C39] text-white' : 'text-[var(--text-muted)]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" /> Public Leaderboard
          </button>
          <button
            type="button"
            onClick={() => setTab('saved')}
            className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 ${
              tab === 'saved' ? 'bg-[#164C39] text-white' : 'text-[var(--text-muted)]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" /> My Saved Shortlist
          </button>
        </div>

        <button
          type="button"
          onClick={() => setStudioOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#164C39] text-[#DDF792] text-xs font-bold hover:opacity-95"
        >
          <Sparkles className="w-3.5 h-3.5" /> Browse 50 3D Avatars
        </button>
      </div>

      {filteredEntries.length === 0 ? (
        <div className="ks-card p-10 text-center text-sm text-[var(--text-muted)]">
          {tab === 'saved'
            ? 'No saved builders yet. Bookmark candidates from the Public Leaderboard tab.'
            : 'No builders match these Talent Radar filters yet.'}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredEntries.map((e) => {
            const expanded = expandedId === e.id;
            return (
              <div key={e.id} className="ks-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-[#164C39] text-[#DDF792] font-display font-extrabold flex items-center justify-center shrink-0">
                      #{e.rank}
                    </div>
                    <div className="shrink-0 pt-2">
                      <AnimatedAvatar3D
                        name={e.display_name}
                        gender={e.gender}
                        skills={e.skills}
                        degree={e.degree}
                        headline={e.headline}
                        summary={e.structured_profile?.summary}
                        experience={e.structured_profile?.experience}
                        projects={e.structured_profile?.projects}
                        achievements={e.structured_profile?.achievements}
                        certifications={e.structured_profile?.certifications}
                        score={e.total_score}
                        rank={e.rank}
                        avatarId={e.avatar_id || undefined}
                        motion={e.avatar_motion || undefined}
                        size="sm"
                        showBubble
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-display font-bold text-lg">{e.display_name}</h3>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#DDF792]/75 text-[#164C39]">
                          {e.tier}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--text-muted)] flex flex-wrap gap-3 mt-0.5">
                        {e.degree && (
                          <span className="inline-flex items-center gap-1"><GraduationCap className="w-3.5 h-3.5" /> {e.degree}</span>
                        )}
                        <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {e.city}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="px-3.5 py-1.5 rounded-2xl bg-[var(--surface-muted)] text-center">
                      <div className="font-display text-xl font-extrabold text-[#164C39] dark:text-[#DDF792] leading-none">
                        {e.total_score}/100
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setInviteTarget(e);
                        setInviteMessage(
                          `Hi ${e.display_name}, we were impressed by your ${e.total_score}/100 Builder Score and skills — we'd love to invite you to apply!`
                        );
                      }}
                      className="ks-badge-lime min-h-[40px] px-3.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" /> Invite to Apply
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSave(e)}
                      className={`min-h-[40px] px-3.5 rounded-full text-xs font-bold border inline-flex items-center gap-1.5 ${
                        e.is_saved_by_me ? 'bg-[#DDF792] text-[#164C39] border-[#164C39]/30' : 'bg-[var(--surface-card)] border-[var(--border-subtle)]'
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5" /> {e.is_saved_by_me ? 'Saved' : 'Save'} ({e.save_count})
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : e.id)}
                      className="w-9 h-9 rounded-full border border-[var(--border-subtle)] flex items-center justify-center"
                    >
                      {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs">
                  <div className="flex flex-wrap gap-1.5">
                    {(e.skills || []).slice(0, 8).map((s: string) => (
                      <span key={s} className="px-2.5 py-0.5 rounded-full bg-[var(--surface-muted)] font-semibold text-[11px]">
                        {s}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-3 font-semibold">
                    {e.portfolio_url && (
                      <a href={e.portfolio_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#164C39] dark:text-[#DDF792] hover:underline">
                        <Globe className="w-3.5 h-3.5" /> Portfolio
                      </a>
                    )}
                    {e.linkedin_url && (
                      <a href={e.linkedin_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#164C39] dark:text-[#DDF792] hover:underline">
                        <Linkedin className="w-3.5 h-3.5" /> LinkedIn
                      </a>
                    )}
                  </div>
                </div>

                {expanded && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                    {(e.breakdown || []).map((b: any) => (
                      <div key={b.key} className="p-2.5 rounded-xl bg-[var(--surface-muted)] text-[11px]">
                        <div className="flex justify-between font-bold">
                          <span className="truncate">{b.label}</span>
                          <span className="font-mono text-[#164C39] dark:text-[#DDF792]">{b.score}/{b.maxScore}</span>
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">{b.detail}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <AvatarStudioModal
        open={studioOpen}
        onClose={() => setStudioOpen(false)}
        initialName={actor?.fullName || ''}
      />
    </AdminShell>
  );
}

