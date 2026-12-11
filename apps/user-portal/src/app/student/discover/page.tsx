'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Search, Bookmark, Sparkles, MapPin, Clock, CheckCircle2, ShieldCheck, IndianRupee, X, SlidersHorizontal } from 'lucide-react';
import { apiFetch, formatINR, formatIST } from '@/lib/api';
import { syncSavedListingToFirestore } from '@/lib/firestore-sync';
import { useAuth } from '@/components/AuthProvider';
import { StudentShell } from '@/components/StudentShell';
import { SyncIndicator, SkeletonList, EmptyState, RetryState } from '@/components/UiPrimitives';
import { ApplyDrawer } from '@/components/ApplyDrawer';

export default function DiscoverPage() {
  const { actor, studentProfile, firebaseUser, realtimeConnected, openAuthModal, lastEvent } = useAuth();
  const [showWelcomeStrip, setShowWelcomeStrip] = useState(true);
  const [items, setItems] = useState<any[]>([]);
  const [talentInvites, setTalentInvites] = useState<any[]>([]);
  const [inviteNotice, setInviteNotice] = useState<string | null>(null);
  const [inviteBusyId, setInviteBusyId] = useState<string | null>(null);
  const [selected, setSelected] = useState<any | null>(null);
  const [applyTarget, setApplyTarget] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);

  // Filters
  const [q, setQ] = useState('');
  const [oppType, setOppType] = useState<'all' | 'internship' | 'job'>('all');
  const [city, setCity] = useState('all');
  const [customCity, setCustomCity] = useState('');
  const [workMode, setWorkMode] = useState('all');
  const [stipendPreset, setStipendPreset] = useState('0');
  const [customMinStipend, setCustomMinStipend] = useState('');
  const [customMaxStipend, setCustomMaxStipend] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'best_match' | 'highest_stipend'>('newest');
  const [skill, setSkill] = useState('');

  const effectiveCity = city === 'custom' ? customCity.trim() : city !== 'all' ? city : '';
  const effectiveMinStipend =
    stipendPreset === 'custom'
      ? Number(customMinStipend || 0)
      : stipendPreset === 'paid'
      ? 0
      : Number(stipendPreset || 0);
  const effectiveMaxStipend = stipendPreset === 'custom' ? Number(customMaxStipend || 0) : 0;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (q.trim()) qs.set('q', q.trim());
      if (oppType !== 'all') qs.set('opportunityType', oppType);
      if (effectiveCity) qs.set('city', effectiveCity);
      if (workMode !== 'all') qs.set('workMode', workMode);
      if (stipendPreset === 'paid') qs.set('paidOnly', 'true');
      if (effectiveMinStipend > 0) qs.set('minStipend', String(effectiveMinStipend));
      if (effectiveMaxStipend > 0) qs.set('maxStipend', String(effectiveMaxStipend));
      if (sortBy !== 'newest') qs.set('sort', sortBy);
      if (skill.trim()) qs.set('skill', skill.trim());

      const res = await apiFetch<{ items: any[]; syncedAt: string }>(`/v1/internships?${qs.toString()}`);
      setItems(res.items || []);
      setSyncedAt(res.syncedAt);
      setSelected((prev: any) => {
        if (prev) return res.items.find((r) => r.id === prev.id) || res.items[0] || null;
        return res.items[0] || null;
      });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [q, oppType, effectiveCity, workMode, stipendPreset, effectiveMinStipend, effectiveMaxStipend, sortBy, skill]);

  useEffect(() => {
    load();
  }, [city, workMode, stipendPreset, sortBy, oppType, actor?.id]);

  // Feature #2: Load live Direct Invites from founders on Talent Radar
  const loadInvites = useCallback(() => {
    if (!actor) return;
    apiFetch<{ invites: any[] }>('/v1/student/invites')
      .then((res) => setTalentInvites((res.invites || []).filter((i) => i.status === 'pending')))
      .catch(() => {});
  }, [actor]);

  useEffect(() => {
    loadInvites();
  }, [loadInvites, lastEvent?.id]);

  const respondInvite = async (invite: any, status: 'accepted' | 'declined') => {
    setInviteBusyId(invite.id);
    setInviteNotice(null);
    try {
      const res = await apiFetch<{ invite: any; application?: any }>(`/v1/student/invites/${invite.id}/respond`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      loadInvites();
      if (status === 'accepted') {
        setInviteNotice(
          `Applied to ${invite.startup_name}${invite.listing_title ? ` (${invite.listing_title})` : ''}! Your full Builder Profile & resume have been shared with the hiring team and added to My Applications.`
        );
        if (res.application) {
          load();
        }
      }
    } catch (err: any) {
      setError(err.message || 'Could not respond to invite');
    } finally {
      setInviteBusyId(null);
    }
  };

  const resetAllFilters = () => {
    setQ('');
    setOppType('all');
    setCity('all');
    setCustomCity('');
    setWorkMode('all');
    setStipendPreset('0');
    setCustomMinStipend('');
    setCustomMaxStipend('');
    setSortBy('newest');
    setSkill('');
  };

  const toggleSave = async (item: any) => {
    if (!actor) return openAuthModal();
    const nextSaved = !item.isSaved;
    if (item.isSaved) {
      await apiFetch(`/v1/student/saved/${item.id}`, { method: 'DELETE' });
    } else {
      await apiFetch(`/v1/student/saved/${item.id}`, { method: 'POST' });
    }
    if (firebaseUser) {
      await syncSavedListingToFirestore(firebaseUser.uid, item.id, nextSaved).catch(() => {});
    }
    load();
  };

  return (
    <StudentShell
      title="Discover Internships & Startup Jobs"
      subtitle="Verified Indian startups with transparent INR compensation and concrete match evidence."
      rightHeader={<SyncIndicator syncedAt={syncedAt} live={realtimeConnected} onRefresh={load} />}
    >
      {/* TryEngage-Style Calm Student Quick-Start Journey Strip */}
      {actor && showWelcomeStrip && (
        <div className="mb-5 p-4 rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-sm font-display font-bold text-[var(--text-ink)]">
              Hey {actor.fullName.split(' ')[0]} 👋 — everything you need to get hired, in one smooth flow
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              100% free for students · Direct founder replies · Live timeline &amp; instant chat
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/student/profile"
              className={`px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
                (studentProfile?.resume_score || 0) > 0 ? 'ks-badge-lime' : 'ks-pill-surface'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {(studentProfile?.resume_score || 0) > 0
                ? `Resume ${studentProfile.resume_score}/100`
                : '1. Scan Resume'}
            </Link>
            <Link
              href="/student/posts"
              className="ks-pill-surface px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#164C39] dark:text-[#DDF792]" />
              2. Share a Build
            </Link>
            <Link
              href="/leaderboard"
              className="ks-pill-surface px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5"
            >
              3. Leaderboard
            </Link>
            <button
              type="button"
              onClick={() => setShowWelcomeStrip(false)}
              title="Dismiss"
              className="w-7 h-7 rounded-full hover:bg-[var(--surface-muted)] flex items-center justify-center text-[var(--text-muted)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Feature #2: Live Reverse-Recruiting Founder Invites Banner */}
      {inviteNotice && (
        <div className="mb-5 p-4 rounded-2xl ks-badge-lime flex flex-wrap items-center justify-between gap-3 text-xs font-bold">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {inviteNotice}
          </span>
          <Link href="/student/applications" className="px-3.5 py-1.5 rounded-full bg-[#164C39] text-[#DDF792] text-xs font-bold">
            Open My Applications →
          </Link>
        </div>
      )}

      {talentInvites.length > 0 && (
        <div className="mb-5 space-y-2.5">
          {talentInvites.map((inv) => (
            <div
              key={inv.id}
              className="ks-card p-4 border-2 border-[#164C39] dark:border-[#DDF792] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="ks-badge-lime text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                    ✨ Direct Founder Invite
                  </span>
                  <span className="text-sm font-bold text-[var(--text-ink)]">
                    {inv.founder_name} at {inv.startup_name} invited you to apply
                    {inv.listing_title ? ` for ${inv.listing_title}` : ''}!
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)]">“{inv.message}”</p>
                <p className="text-[11px] text-[#164C39] dark:text-[#DDF792] font-semibold">
                  Accepting shares your full Builder Profile &amp; resume directly with the hiring team and adds this role to My Applications.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={inviteBusyId === inv.id}
                  onClick={() => respondInvite(inv, 'accepted')}
                  className="ks-btn-primary text-xs min-h-[38px] px-4"
                >
                  {inviteBusyId === inv.id ? 'Sharing Profile...' : 'Accept & Share Profile'}
                </button>
                <button
                  type="button"
                  disabled={inviteBusyId === inv.id}
                  onClick={() => respondInvite(inv, 'declined')}
                  className="ks-btn-secondary text-xs min-h-[38px] px-3"
                >
                  Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All Roles' },
            { id: 'internship', label: 'Internships' },
            { id: 'job', label: 'Full-Time Startup Jobs' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setOppType(t.id as any)}
              className={`min-h-[40px] px-4 rounded-full text-xs font-bold transition-colors ${
                oppType === t.id
                  ? 'ks-badge-lime'
                  : 'ks-pill-surface'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center gap-2 text-xs">
          <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            aria-label="Sort roles"
            className="min-h-[38px] px-3 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs font-semibold text-[var(--text-ink)]"
          >
            <option value="newest">Sort: Newest</option>
            <option value="best_match">Sort: Best Resume Match</option>
            <option value="highest_stipend">Sort: Highest Stipend</option>
          </select>
        </div>
      </div>

      {/* Rich Filter Bar with Custom City & Custom Stipend Range */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          load();
        }}
        className="ks-card p-4 mb-6 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search role, mission, or startup..."
              className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm text-[var(--text-ink)]"
            />
          </div>

          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            aria-label="Filter by city"
            className="min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-sm text-[var(--text-ink)]"
          >
            <option value="all">Any City</option>
            <option value="Hyderabad">Hyderabad</option>
            <option value="Bengaluru">Bengaluru</option>
            <option value="Mumbai">Mumbai</option>
            <option value="Delhi NCR">Delhi NCR</option>
            <option value="Pune">Pune</option>
            <option value="Chennai">Chennai</option>
            <option value="Gurugram">Gurugram</option>
            <option value="Noida">Noida</option>
            <option value="Kolkata">Kolkata</option>
            <option value="Ahmedabad">Ahmedabad</option>
            <option value="Jaipur">Jaipur</option>
            <option value="Kochi">Kochi</option>
            <option value="Indore">Indore</option>
            <option value="Visakhapatnam">Visakhapatnam</option>
            <option value="custom">✏️ Custom City...</option>
          </select>

          <select
            value={workMode}
            onChange={(e) => setWorkMode(e.target.value)}
            aria-label="Filter by work mode"
            className="min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-sm text-[var(--text-ink)]"
          >
            <option value="all">Any Work Mode</option>
            <option value="remote">Remote</option>
            <option value="hybrid">Hybrid</option>
            <option value="onsite">Onsite</option>
          </select>

          <select
            value={stipendPreset}
            onChange={(e) => setStipendPreset(e.target.value)}
            aria-label="Filter by stipend"
            className="min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-sm text-[var(--text-ink)]"
          >
            <option value="0">Any Stipend</option>
            <option value="paid">Paid Only (&gt; ₹0)</option>
            <option value="5000">₹5,000+/mo</option>
            <option value="10000">₹10,000+/mo</option>
            <option value="15000">₹15,000+/mo</option>
            <option value="20000">₹20,000+/mo</option>
            <option value="25000">₹25,000+/mo</option>
            <option value="40000">₹40,000+/mo</option>
            <option value="60000">₹60,000+/mo</option>
            <option value="100000">₹1,00,000+/mo</option>
            <option value="custom">✏️ Custom Range (₹)...</option>
          </select>

          <div className="flex gap-2">
            <input
              type="text"
              value={skill}
              onChange={(e) => setSkill(e.target.value)}
              placeholder="Skill (e.g. React)"
              className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm text-[var(--text-ink)]"
            />
            <button type="submit" className="ks-btn-primary shrink-0">
              Go
            </button>
          </div>
        </div>

        {/* Inline Custom City & Custom Stipend Range Row */}
        {(city === 'custom' || stipendPreset === 'custom') && (
          <div className="pt-3 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            {city === 'custom' && (
              <div className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#164C39] dark:text-[#DDF792]">
                  Custom City Name
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" />
                  <input
                    type="text"
                    value={customCity}
                    onChange={(e) => setCustomCity(e.target.value)}
                    placeholder="e.g., Chandigarh, Surat, Vizag, Coimbatore..."
                    className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs text-[var(--text-ink)]"
                  />
                </div>
              </div>
            )}

            {stipendPreset === 'custom' && (
              <>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#164C39] dark:text-[#DDF792]">
                    Min Stipend / Salary (₹/mo)
                  </label>
                  <div className="relative">
                    <IndianRupee className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-3.5" />
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={customMinStipend}
                      onChange={(e) => setCustomMinStipend(e.target.value)}
                      placeholder="e.g., 12000"
                      className="w-full min-h-[42px] pl-8 pr-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs text-[var(--text-ink)]"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#164C39] dark:text-[#DDF792]">
                    Max Stipend / Salary (₹/mo)
                  </label>
                  <div className="relative">
                    <IndianRupee className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-3.5" />
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={customMaxStipend}
                      onChange={(e) => setCustomMaxStipend(e.target.value)}
                      placeholder="e.g., 80000 (optional)"
                      className="w-full min-h-[42px] pl-8 pr-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs text-[var(--text-ink)]"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="sm:col-span-3 flex justify-end">
              <button type="submit" className="ks-badge-lime px-4 py-2 rounded-full text-xs font-bold cursor-pointer">
                Apply Custom Filters
              </button>
            </div>
          </div>
        )}

        {/* Active Filter Pills */}
        {(effectiveCity || effectiveMinStipend > 0 || effectiveMaxStipend > 0 || stipendPreset === 'paid' || workMode !== 'all' || skill.trim() || q.trim()) && (
          <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[11px] font-bold text-[var(--text-muted)]">Active:</span>
            {effectiveCity && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full ks-pill-surface font-semibold">
                <MapPin className="w-3 h-3" /> {effectiveCity}
                <button type="button" onClick={() => { setCity('all'); setCustomCity(''); }} aria-label="Clear city">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {(stipendPreset === 'paid' || effectiveMinStipend > 0 || effectiveMaxStipend > 0) && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full ks-pill-surface font-semibold">
                <IndianRupee className="w-3 h-3" />
                {stipendPreset === 'paid'
                  ? 'Paid Only'
                  : effectiveMinStipend > 0 && effectiveMaxStipend > 0
                  ? `₹${effectiveMinStipend.toLocaleString('en-IN')} – ₹${effectiveMaxStipend.toLocaleString('en-IN')}/mo`
                  : effectiveMinStipend > 0
                  ? `₹${effectiveMinStipend.toLocaleString('en-IN')}+/mo`
                  : `Up to ₹${effectiveMaxStipend.toLocaleString('en-IN')}/mo`}
                <button
                  type="button"
                  onClick={() => {
                    setStipendPreset('0');
                    setCustomMinStipend('');
                    setCustomMaxStipend('');
                  }}
                  aria-label="Clear stipend"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {workMode !== 'all' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full ks-pill-surface font-semibold capitalize">
                {workMode}
                <button type="button" onClick={() => setWorkMode('all')} aria-label="Clear work mode">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {skill.trim() && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full ks-pill-surface font-semibold">
                Skill: {skill.trim()}
                <button type="button" onClick={() => setSkill('')} aria-label="Clear skill">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-[11px] font-bold text-[#164C39] dark:text-[#DDF792] hover:underline ml-auto"
            >
              Clear all
            </button>
          </div>
        )}
      </form>

      {loading ? (
        <SkeletonList count={4} />
      ) : error ? (
        <RetryState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No internships match those filters"
          description="Try lowering the stipend floor or clearing the city/skill filter."
          action={
            <button type="button" onClick={resetAllFilters} className="ks-btn-secondary">
              Reset filters
            </button>
          }
        />
      ) : (
        /* Desktop Content Rail + Contextual Detail Panel */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 space-y-3">
            {items.map((role) => {
              const isSelected = selected?.id === role.id;
              return (
                <div
                  key={role.id}
                  onClick={() => setSelected(role)}
                  className={`ks-card ks-card-3d-lift p-5 cursor-pointer transition-all ${
                    isSelected ? 'ring-2 ring-[#164C39] dark:ring-[#DDF792] border-[#164C39]' : 'hover:border-[#164C39]/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-[#164C39]">{role.startup_name}</span>
                        <span className="inline-flex items-center gap-1 text-[11px] bg-[#DDF792]/60 text-[#164C39] font-semibold px-2 py-0.5 rounded-full">
                          <ShieldCheck className="w-3 h-3" /> Verified
                        </span>
                        {role.isTopMatch && (
                          <span className="inline-flex items-center gap-1 text-[11px] ks-badge-lime font-bold px-2.5 py-0.5 rounded-full">
                            <Sparkles className="w-3 h-3" /> Top Match · {role.matchPercent}%
                          </span>
                        )}
                        {role.fastResponder && (
                          <span className="inline-flex items-center gap-1 text-[11px] bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/30 font-semibold px-2 py-0.5 rounded-full">
                            ⚡ Fast Responder ({role.avgResponseHours}h)
                          </span>
                        )}
                        {role.hasApplied && (
                          <span className="inline-flex items-center gap-1 text-[11px] bg-[#164C39] text-white font-semibold px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3 h-3" /> Applied
                          </span>
                        )}
                      </div>
                      <h2 className="font-display text-lg font-bold text-[#1C2720] mt-1">{role.title}</h2>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSave(role);
                      }}
                      className={`w-10 h-10 rounded-full flex items-center justify-center border ${
                        role.isSaved
                          ? 'bg-[#DDF792] border-[#164C39]/30 text-[#164C39]'
                          : 'border-[#1C2720]/10 text-[#1C2720]/50 hover:bg-[#F8F6EF]'
                      }`}
                      aria-label={role.isSaved ? 'Remove saved role' : 'Save role'}
                    >
                      <Bookmark className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-[#1C2720]/70">
                    <span className="font-bold text-[#164C39]">{formatINR(role.stipend_paise)}</span>
                    <span className="inline-flex items-center gap-1 capitalize">
                      <MapPin className="w-3.5 h-3.5" /> {role.city} · {role.work_mode}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {role.duration_weeks} wks · {role.workload_hours_per_week} hrs/wk
                    </span>
                  </div>

                  {/* Concrete evidence match explanation */}
                  {role.fitReasons?.length > 0 && (
                    <div className="mt-3 p-2.5 rounded-xl bg-[#F8F6EF] text-xs text-[#1C2720]/80 flex items-start gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-[#164C39] shrink-0 mt-0.5" />
                      <div>{role.fitReasons[0]}</div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {(role.skills || []).map((s: string) => (
                      <span
                        key={s}
                        className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-white border border-[#1C2720]/10"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Contextual Detail Panel (Desktop) */}
          {selected && (
            <div className="lg:col-span-6 ks-card p-6 sticky top-24 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Link href={`/startups/${selected.startup_slug}`} className="text-xs font-bold text-[#164C39] hover:underline">
                    {selected.startup_name} · {selected.startup_stage}
                  </Link>
                  <h2 className="font-display text-2xl font-bold mt-1">{selected.title}</h2>
                  <p className="text-xs text-[#1C2720]/65 mt-1">
                    Founder: {selected.founder_name} · Deadline: {formatIST(selected.deadline_at)}
                  </p>
                </div>
                <div className="font-display text-lg font-bold text-[#164C39] shrink-0">
                  {formatINR(selected.stipend_paise)}
                </div>
              </div>

              <div className="space-y-3 text-sm text-[#1C2720]/80">
                <div>
                  <h3 className="font-bold text-xs uppercase tracking-wider text-[#1C2720]/55">Mission</h3>
                  <p className="mt-1 leading-relaxed">{selected.mission}</p>
                </div>
                <div>
                  <h3 className="font-bold text-xs uppercase tracking-wider text-[#1C2720]/55">Expected Deliverables</h3>
                  <p className="mt-1 whitespace-pre-line">{selected.expected_deliverables}</p>
                </div>
                <div>
                  <h3 className="font-bold text-xs uppercase tracking-wider text-[#1C2720]/55">Why This Matches You</h3>
                  <ul className="mt-1 space-y-1 text-xs">
                    {(selected.fitReasons || []).map((r: string, i: number) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#164C39] shrink-0 mt-0.5" />
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-3 border-t border-[#1C2720]/10">
                {selected.hasApplied ? (
                  <Link href="/student/applications" className="ks-btn-primary flex-1">
                    Track Application Timeline
                  </Link>
                ) : (
                  <button type="button" onClick={() => setApplyTarget(selected)} className="ks-btn-primary flex-1">
                    Apply with Proof of Work
                  </button>
                )}
                <Link href={`/internships/${selected.slug}`} className="ks-btn-secondary">
                  Full Page
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      <ApplyDrawer
        listing={applyTarget}
        open={Boolean(applyTarget)}
        onClose={() => setApplyTarget(null)}
        onApplied={() => load()}
      />
    </StudentShell>
  );
}

