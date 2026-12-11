'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  CalendarClock,
  Users,
  Video,
  Plus,
  Trash2,
  ExternalLink,
  Sparkles,
  CheckCircle2,
  MessageSquare,
  Copy,
  Check,
  Clock,
  GraduationCap,
} from 'lucide-react';
import { adminFetch, formatIST, USER_PORTAL_URL } from '@/lib/api';
import { useAdminAuth } from '@/components/AdminAuthProvider';
import { AdminShell } from '@/components/AdminShell';

interface Attendee {
  student_id: string;
  full_name: string;
  email: string;
  headline?: string;
  college?: string;
  degree?: string;
  skills?: string[];
  question?: string;
  rsvped_at: string;
}

interface OfficeHourSession {
  id: string;
  organization_id: string;
  title: string;
  topic: string;
  scheduled_at: string;
  duration_minutes: number;
  capacity: number;
  meeting_note: string;
  startup_name: string;
  city: string;
  host_name: string;
  rsvp_count: number;
  attendees: Attendee[];
}

function defaultTomorrowSlot(): string {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  d.setHours(18, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function extractUrl(text?: string | null): string | null {
  if (!text) return null;
  const match = text.match(/https?:\/\/[^\s]+/i);
  return match ? match[0] : null;
}

export default function FounderOfficeHoursPage() {
  const { actor, lastEvent } = useAdminAuth();
  const [items, setItems] = useState<OfficeHourSession[]>([]);
  const [orgName, setOrgName] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create form state
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [scheduledAt, setScheduledAt] = useState(defaultTomorrowSlot);
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [capacity, setCapacity] = useState(25);
  const [meetingNote, setMeetingNote] = useState('');
  const [saving, setSaving] = useState(false);

  // UI state
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedAttendees, setExpandedAttendees] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    if (!actor) return;
    setError(null);
    try {
      const res = await adminFetch<{
        organization?: { name: string } | null;
        items: OfficeHourSession[];
        syncedAt: string;
      }>('/v1/founder/office-hours');
      setItems(res.items || []);
      if (res.organization?.name) setOrgName(res.organization.name);
      setSyncedAt(res.syncedAt);
    } catch (err: any) {
      setError(err.message || 'Could not load Office Hours');
    } finally {
      setLoading(false);
    }
  }, [actor]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (lastEvent?.channel === 'office_hours') {
      load();
    }
  }, [lastEvent, load]);

  const generateVideoRoom = () => {
    const slug = (orgName || actor?.fullName || 'KaryaSprout')
      .replace(/[^a-zA-Z0-9]+/g, '')
      .slice(0, 18);
    const code = Math.random().toString(36).slice(2, 7).toUpperCase();
    setMeetingNote(`https://meet.jit.si/KaryaSprout-${slug || 'Founder'}-OH-${code}`);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const isoDate = new Date(scheduledAt).toISOString();
      await adminFetch('/v1/founder/office-hours', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          topic: topic.trim(),
          scheduledAt: isoDate,
          durationMinutes: Number(durationMinutes),
          capacity: Number(capacity),
          meetingNote: meetingNote.trim(),
        }),
      });
      setTitle('');
      setTopic('');
      setMeetingNote('');
      setScheduledAt(defaultTomorrowSlot());
      setNotice('Office Hours published live! Students can now RSVP on the Student Portal.');
      await load();
    } catch (err: any) {
      setError(err.message || 'Failed to create Office Hours session');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setError(null);
    try {
      await adminFetch(`/v1/founder/office-hours/${id}`, { method: 'DELETE' });
      setNotice('Session removed from Student Portal.');
      await load();
    } catch (err: any) {
      setError(err.message || 'Could not cancel session');
    } finally {
      setDeletingId(null);
    }
  };

  const copyLink = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const studentOfficeHoursUrl = `${USER_PORTAL_URL}/student/office-hours`;
  const totalRsvps = items.reduce((acc, s) => acc + (s.rsvp_count || 0), 0);

  return (
    <AdminShell
      title="Founder Office Hours"
      subtitle="Host live Q&A sessions that publish instantly to the Student Portal — collect RSVPs, preview student questions, and launch video rooms."
      onRefresh={load}
      syncedAt={syncedAt}
    >
      {/* Live Student Portal Sync Banner */}
      <div className="ks-card p-5 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-[var(--border-subtle)]">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl ks-badge-lime flex items-center justify-center shrink-0">
            <CalendarClock className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-bold text-[var(--text-ink)]">
                Connected to Student Portal Office Hours
              </h2>
              <span className="ks-badge-lime text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                Live Sync Active
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Every session you schedule here appears immediately at{' '}
              <span className="font-mono font-semibold text-[var(--text-ink)]">{studentOfficeHoursUrl}</span>.
              Students RSVP with their questions and unlock your meeting link automatically.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="px-3 py-2 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-ink)]">
            {items.length} Session{items.length === 1 ? '' : 's'} · {totalRsvps} RSVP{totalRsvps === 1 ? '' : 's'}
          </div>
          <a
            href={studentOfficeHoursUrl}
            target="_blank"
            rel="noreferrer"
            className="ks-btn-secondary min-h-[38px] px-3.5 py-1.5 text-xs"
          >
            View Student Page <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Schedule New Office Hours Form */}
        <form onSubmit={handleCreate} className="lg:col-span-5 ks-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-[var(--text-ink)] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#164C39] dark:text-[#DDF792]" />
                Schedule Office Hours
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {orgName ? `Hosting as ${orgName}` : 'Publishes immediately for students to RSVP'}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[var(--text-ink)]">Session Title *</label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Engineering AMA & SDE Internship Q&A"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm text-[var(--text-ink)]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[var(--text-ink)]">Topic & Agenda *</label>
            <textarea
              required
              minLength={5}
              maxLength={600}
              rows={3}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="What will you cover? E.g., Live portfolio teardowns, backend roadmap, and how we evaluate internship projects."
              className="w-full p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm text-[var(--text-ink)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--text-ink)]">Date & Time (IST) *</label>
              <input
                type="datetime-local"
                required
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm text-[var(--text-ink)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--text-ink)]">Duration (mins)</label>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm text-[var(--text-ink)]"
              >
                <option value={30}>30 minutes</option>
                <option value={45}>45 minutes</option>
                <option value={60}>60 minutes</option>
                <option value={90}>90 minutes</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[var(--text-ink)]">Seat Capacity</label>
              <input
                type="number"
                min={2}
                max={500}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm text-[var(--text-ink)]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold text-[var(--text-ink)]">
                Live Video Meeting Link
              </label>
              <button
                type="button"
                onClick={generateVideoRoom}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#164C39] dark:text-[#DDF792] hover:underline"
              >
                <Sparkles className="w-3.5 h-3.5" /> Generate Instant Room
              </button>
            </div>
            <input
              type="text"
              value={meetingNote}
              onChange={(e) => setMeetingNote(e.target.value)}
              placeholder="Paste Google Meet / Zoom link — or leave blank to auto-create Jitsi room"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs text-[var(--text-ink)]"
            />
            <p className="text-[11px] text-[var(--text-muted)]">
              Only students who RSVP can view and click this meeting link.
            </p>
          </div>

          <button type="submit" disabled={saving} className="ks-btn-primary w-full min-h-[46px]">
            <Video className="w-4 h-4" />
            {saving ? 'Publishing to Student Portal...' : 'Publish Live Office Hours'}
          </button>
        </form>

        {/* Right: Upcoming Scheduled Sessions & Live RSVP Attendees */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-[var(--text-ink)]">
              Your Scheduled Sessions ({items.length})
            </h3>
          </div>

          {loading ? (
            <div className="ks-card p-8 text-center text-sm text-[var(--text-muted)]">
              Loading Office Hours...
            </div>
          ) : items.length === 0 ? (
            <div className="ks-card p-10 text-center space-y-2">
              <CalendarClock className="w-9 h-9 mx-auto text-[#164C39] dark:text-[#DDF792] opacity-80" />
              <h4 className="font-display text-lg font-bold text-[var(--text-ink)]">
                No Office Hours scheduled yet
              </h4>
              <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto">
                Schedule your first Founder Q&amp;A session on the left. It will immediately appear on the Student
                Portal so candidates can RSVP and submit questions ahead of time.
              </p>
            </div>
          ) : (
            items.map((session) => {
              const meetingUrl = extractUrl(session.meeting_note);
              const showAttendees = expandedAttendees[session.id] ?? true;
              return (
                <div key={session.id} className="ks-card p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#164C39] dark:text-[#DDF792]">
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="w-3.5 h-3.5" />
                          {formatIST(session.scheduled_at)}
                        </span>
                        <span className="text-[var(--text-muted)]">·</span>
                        <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                          <Clock className="w-3.5 h-3.5" />
                          {session.duration_minutes} mins
                        </span>
                      </div>
                      <h4 className="font-display text-xl font-bold text-[var(--text-ink)] mt-1">
                        {session.title}
                      </h4>
                      <p className="text-sm text-[var(--text-muted)] mt-1">{session.topic}</p>
                      <div className="text-xs text-[var(--text-muted)] mt-2">
                        Host: <strong className="text-[var(--text-ink)]">{session.host_name}</strong> ·{' '}
                        {session.startup_name}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="ks-badge-lime px-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5" />
                        {session.rsvp_count}/{session.capacity}
                      </span>
                      <button
                        type="button"
                        disabled={deletingId === session.id}
                        onClick={() => handleDelete(session.id)}
                        className="p-2 rounded-xl border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors"
                        title="Cancel & delete session"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Meeting Link Bar */}
                  <div className="p-3.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 flex items-center gap-2 text-xs">
                      <Video className="w-4 h-4 text-[#164C39] dark:text-[#DDF792] shrink-0" />
                      <span className="truncate font-mono text-[var(--text-ink)]">{session.meeting_note}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyLink(session.id, meetingUrl || session.meeting_note)}
                        className="ks-btn-secondary min-h-[34px] px-3 py-1 text-xs"
                      >
                        {copiedId === session.id ? (
                          <>
                            <Check className="w-3.5 h-3.5" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" /> Copy Link
                          </>
                        )}
                      </button>
                      {meetingUrl && (
                        <a
                          href={meetingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="ks-btn-primary min-h-[34px] px-3.5 py-1 text-xs"
                        >
                          Launch Room <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* RSVP Attendees & Pre-Submitted Questions */}
                  <div className="pt-2 border-t border-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedAttendees((prev) => ({ ...prev, [session.id]: !showAttendees }))
                      }
                      className="w-full flex items-center justify-between text-xs font-bold text-[var(--text-ink)] py-1"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-[#164C39] dark:text-[#DDF792]" />
                        RSVP&apos;d Students &amp; Questions ({session.attendees.length})
                      </span>
                      <span className="text-[var(--text-muted)]">{showAttendees ? 'Hide' : 'Show'}</span>
                    </button>

                    {showAttendees && (
                      <div className="mt-2.5 space-y-2">
                        {session.attendees.length === 0 ? (
                          <p className="text-xs text-[var(--text-muted)] italic">
                            No student RSVPs yet. Students can book seats from the Student Portal Office Hours tab.
                          </p>
                        ) : (
                          session.attendees.map((att) => (
                            <div
                              key={att.student_id}
                              className="p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] space-y-1.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <span className="text-sm font-bold text-[var(--text-ink)]">{att.full_name}</span>
                                  <span className="text-xs text-[var(--text-muted)] ml-2">{att.email}</span>
                                </div>
                                {att.college && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)]">
                                    <GraduationCap className="w-3.5 h-3.5" />
                                    {att.college}
                                  </span>
                                )}
                              </div>
                              {Array.isArray(att.skills) && att.skills.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                  {att.skills.slice(0, 6).map((sk) => (
                                    <span
                                      key={sk}
                                      className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#164C39]/12 dark:bg-[#DDF792]/15 text-[#164C39] dark:text-[#DDF792]"
                                    >
                                      {sk}
                                    </span>
                                  ))}
                                </div>
                              )}
                              {att.question ? (
                                <div className="text-xs text-[var(--text-ink)] bg-[var(--surface-card)] px-3 py-2 rounded-lg border border-[var(--border-subtle)]">
                                  <span className="font-bold text-[#164C39] dark:text-[#DDF792]">Question: </span>
                                  {att.question}
                                </div>
                              ) : (
                                <div className="text-[11px] text-[var(--text-muted)]">No pre-submitted question</div>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </AdminShell>
  );
}

