'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  CalendarPlus,
  Trash2,
  BarChart3,
  Clock,
  CheckCircle2,
  Sparkles,
  Video,
  ExternalLink,
  TrendingUp,
  Users,
  Eye,
} from 'lucide-react';
import { adminFetch, formatIST } from '@/lib/api';
import { useAdminAuth } from '@/components/AdminAuthProvider';
import { AdminShell } from '@/components/AdminShell';

function defaultSlotTime() {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  d.setHours(15, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function SlotsAndAnalyticsPage() {
  const { actor, lastEvent } = useAdminAuth();
  const [slots, setSlots] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Create Slot form
  const [startAt, setStartAt] = useState(defaultSlotTime);
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [meetingLink, setMeetingLink] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!actor) return;
    setError(null);
    try {
      const [slotsRes, analyticsRes] = await Promise.all([
        adminFetch<{ slots: any[]; syncedAt: string }>('/v1/founder/slots'),
        adminFetch<any>('/v1/founder/analytics'),
      ]);
      setSlots(slotsRes.slots || []);
      setAnalytics(analyticsRes);
      setSyncedAt(analyticsRes.syncedAt || slotsRes.syncedAt);
    } catch (err: any) {
      setError(err.message || 'Could not load slots and analytics');
    } finally {
      setLoading(false);
    }
  }, [actor]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (lastEvent) load();
  }, [lastEvent, load]);

  const addSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await adminFetch('/v1/founder/slots', {
        method: 'POST',
        body: JSON.stringify({
          startAt: new Date(startAt).toISOString(),
          durationMinutes: Number(durationMinutes),
          meetingLink: meetingLink.trim(),
          note: note.trim(),
        }),
      });
      setMeetingLink('');
      setNote('');
      setNotice('Interview slot published! Shortlisted candidates can now book it in 1 click without double-booking.');
      await load();
    } catch (err: any) {
      setError(err.message || 'Failed to add slot');
    } finally {
      setSaving(false);
    }
  };

  const deleteSlot = async (id: string) => {
    await adminFetch(`/v1/founder/slots/${id}`, { method: 'DELETE' });
    await load();
  };

  const generateRoom = () => {
    setMeetingLink(`https://meet.jit.si/KaryaSprout-Interview-${Math.random().toString(36).slice(2, 8).toUpperCase()}`);
  };

  const s = analytics?.summary || {};
  const funnelSteps = [
    { label: 'Role Views', count: s.total_views || 0 },
    { label: 'Applications', count: s.total_applied || 0 },
    { label: 'Shortlisted', count: s.total_shortlisted || 0 },
    { label: 'Interviewed', count: s.total_interviewed || 0 },
    { label: 'Offered', count: s.total_offered || 0 },
    { label: 'Accepted', count: s.total_accepted || 0 },
  ];
  const maxFunnel = Math.max(1, ...funnelSteps.map((x) => x.count));

  return (
    <AdminShell
      title="Interview Slots & Live Hiring Funnel"
      subtitle="Built-in 1-click interview slot picker and real-time role conversion analytics."
      onRefresh={load}
      syncedAt={syncedAt}
    >
      {notice && (
        <div className="mb-5 px-4 py-3 rounded-xl ks-badge-lime text-sm font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-700 dark:text-red-300 text-sm font-semibold">
          {error}
        </div>
      )}

      {/* Live Funnel Overview KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
        {[
          { label: 'Total Role Views', value: s.total_views ?? 0, icon: Eye },
          { label: 'Applications', value: s.total_applied ?? 0, icon: Users },
          { label: 'Booked Slots', value: s.booked_slots ?? 0, icon: Clock },
          { label: 'Talent Invites Sent', value: s.total_invites ?? 0, icon: Sparkles },
          {
            label: 'Avg Founder Reply',
            value: s.avg_reply_hours !== null && s.avg_reply_hours !== undefined ? `${s.avg_reply_hours}h` : '—',
            icon: TrendingUp,
          },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="ks-card p-4">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                <span>{k.label}</span>
                <Icon className="w-3.5 h-3.5 text-[#164C39] dark:text-[#DDF792]" />
              </div>
              <div className="font-display text-2xl font-bold text-[var(--text-ink)] mt-1">{k.value}</div>
            </div>
          );
        })}
      </div>

      {/* Live Conversion Funnel + Top Skills */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
        <div className="lg:col-span-7 ks-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#164C39] dark:text-[#DDF792]" />
              Live Hiring Funnel Conversion
            </h2>
            <span className="text-[11px] font-bold text-[var(--text-muted)]">100% Real DB Counts</span>
          </div>

          <div className="space-y-3">
            {funnelSteps.map((step) => {
              const pct = Math.max(step.count > 0 ? 8 : 0, Math.round((step.count / maxFunnel) * 100));
              return (
                <div key={step.label} className="space-y-1">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-[var(--text-ink)]">{step.label}</span>
                    <span className="text-[#164C39] dark:text-[#DDF792]">{step.count}</span>
                  </div>
                  <div className="h-3 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#164C39] to-[#DDF792] transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {analytics?.perRoleFunnel?.length > 0 && (
            <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Per-Role Breakdown</div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                      <th className="py-2 pr-3">Role</th>
                      <th className="py-2 px-2">Views</th>
                      <th className="py-2 px-2">Applied</th>
                      <th className="py-2 px-2">Shortlist</th>
                      <th className="py-2 px-2">Interview</th>
                      <th className="py-2 pl-2">Accepted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.perRoleFunnel.map((r: any) => (
                      <tr key={r.id} className="border-b border-[var(--border-subtle)]/50">
                        <td className="py-2 pr-3 font-bold text-[var(--text-ink)]">{r.title}</td>
                        <td className="py-2 px-2">{r.views_count}</td>
                        <td className="py-2 px-2">{r.applied_count}</td>
                        <td className="py-2 px-2">{r.shortlisted_count}</td>
                        <td className="py-2 px-2">{r.interviewed_count}</td>
                        <td className="py-2 pl-2 font-bold text-[#164C39] dark:text-[#DDF792]">{r.accepted_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 ks-card p-6 space-y-4">
          <h2 className="font-display text-lg font-bold">Top Incoming Applicant Skills</h2>
          {analytics?.topApplicantSkills?.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {analytics.topApplicantSkills.map((sk: any) => (
                <span key={sk.skill} className="ks-badge-lime px-3 py-1.5 rounded-full text-xs font-bold">
                  {sk.skill} · {sk.cnt}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">
              Skill supply insights populate automatically as real candidates apply to your roles.
            </p>
          )}
        </div>
      </div>

      {/* Built-In 1-Click Interview Slot Picker Manager */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={addSlot} className="lg:col-span-5 ks-card p-6 space-y-4">
          <div>
            <h3 className="font-display text-lg font-bold flex items-center gap-2">
              <CalendarPlus className="w-5 h-5 text-[#164C39] dark:text-[#DDF792]" />
              Add Open Interview Slot
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Shortlisted candidates pick an open slot in 1 click — automatically locking it and posting the meeting invite to Inbox.
            </p>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold">Date &amp; Time (IST) *</label>
            <input
              type="datetime-local"
              required
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold">Duration</label>
            <select
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm"
            >
              <option value={20}>20 minutes</option>
              <option value={30}>30 minutes</option>
              <option value={45}>45 minutes</option>
              <option value={60}>60 minutes</option>
            </select>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold">Video Room Link</label>
              <button
                type="button"
                onClick={generateRoom}
                className="text-[11px] font-bold text-[#164C39] dark:text-[#DDF792] hover:underline inline-flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" /> Generate Jitsi Link
              </button>
            </div>
            <input
              type="text"
              value={meetingLink}
              onChange={(e) => setMeetingLink(e.target.value)}
              placeholder="Leave blank to auto-generate instant video room"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold">Agenda / Note (optional)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Live code walkthrough & system design chat"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs"
            />
          </div>

          <button type="submit" disabled={saving} className="ks-btn-primary w-full">
            <CalendarPlus className="w-4 h-4" />
            {saving ? 'Adding Slot...' : 'Publish Open Interview Slot'}
          </button>
        </form>

        <div className="lg:col-span-7 ks-card p-6 space-y-3">
          <h3 className="font-display text-lg font-bold">Published Interview Slots ({slots.length})</h3>
          {loading ? (
            <p className="text-xs text-[var(--text-muted)]">Loading slots...</p>
          ) : slots.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              No interview slots added yet. Publish your open times on the left so shortlisted candidates can self-book in 1 click.
            </p>
          ) : (
            <div className="space-y-2.5">
              {slots.map((slot) => (
                <div
                  key={slot.id}
                  className="p-4 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[var(--text-ink)]">{formatIST(slot.start_at)}</span>
                      <span className="text-xs text-[var(--text-muted)]">· {slot.duration_minutes}m</span>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                          slot.is_booked
                            ? 'ks-badge-lime'
                            : 'bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[var(--text-muted)]'
                        }`}
                      >
                        {slot.is_booked ? `Booked by ${slot.booked_student_name || 'Candidate'}` : 'Open for Booking'}
                      </span>
                    </div>
                    {slot.booked_role_title && (
                      <div className="text-xs font-semibold text-[#164C39] dark:text-[#DDF792]">
                        Role: {slot.booked_role_title}
                      </div>
                    )}
                    {slot.note && <div className="text-xs text-[var(--text-muted)]">{slot.note}</div>}
                  </div>
                  <div className="flex items-center gap-2">
                    {slot.meeting_link && (
                      <a
                        href={slot.meeting_link}
                        target="_blank"
                        rel="noreferrer"
                        className="ks-btn-secondary min-h-[34px] px-3 py-1 text-xs"
                      >
                        <Video className="w-3.5 h-3.5" /> Room <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {!slot.is_booked && (
                      <button
                        type="button"
                        onClick={() => deleteSlot(slot.id)}
                        className="p-2 rounded-xl border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10"
                        title="Remove open slot"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AdminShell>
  );
}

