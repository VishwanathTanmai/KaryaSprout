'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Users,
  Video,
  ExternalLink,
  Clock,
  Lock,
  XCircle,
  Hourglass,
  Archive,
} from 'lucide-react';
import { apiFetch, formatIST, ADMIN_PORTAL_URL } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { StudentShell } from '@/components/StudentShell';
import { SyncIndicator, SkeletonList, EmptyState, RetryState } from '@/components/UiPrimitives';

function extractUrl(text?: string | null): string | null {
  if (!text) return null;
  const match = text.match(/https?:\/\/[^\s]+/i);
  return match ? match[0] : null;
}

export default function OfficeHoursPage() {
  const { actor, openAuthModal, realtimeConnected, lastEvent } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [questions, setQuestions] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ items: any[]; syncedAt: string }>('/v1/office-hours');
      setItems(res.items || []);
      setSyncedAt(res.syncedAt);
    } catch (err: any) {
      if (!silent) setError(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(false);
    const timer = setInterval(() => load(true), 15000);
    return () => clearInterval(timer);
  }, [load, actor?.id]);

  useEffect(() => {
    if (lastEvent?.channel === 'office_hours') {
      load(true);
    }
  }, [lastEvent, load]);

  const rsvp = async (id: string) => {
    if (!actor) return openAuthModal();
    setBusyId(id);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await apiFetch<{ rsvped: boolean; waitlisted?: boolean; waitlistPosition?: number; message?: string }>(
        `/v1/office-hours/${id}/rsvp`,
        {
          method: 'POST',
          body: JSON.stringify({ question: questions[id] || '' }),
        }
      );
      if (res.waitlisted) {
        setActionNotice(res.message || `Added to Auto-Waitlist (Position #${res.waitlistPosition || 1}).`);
      } else {
        setActionNotice('Seat confirmed! Live meeting link unlocked.');
      }
      await load(true);
    } catch (err: any) {
      setActionError(err.message || 'Could not confirm RSVP');
    } finally {
      setBusyId(null);
    }
  };

  const cancelRsvp = async (id: string) => {
    if (!actor) return;
    setBusyId(id);
    setActionError(null);
    setActionNotice(null);
    try {
      await apiFetch(`/v1/office-hours/${id}/rsvp`, { method: 'DELETE' });
      await load(true);
    } catch (err: any) {
      setActionError(err.message || 'Could not cancel RSVP');
    } finally {
      setBusyId(null);
    }
  };

  const upcomingItems = items.filter((oh) => !oh.isPast);
  const pastItems = items.filter((oh) => oh.isPast);
  const visibleItems = tab === 'upcoming' ? upcomingItems : pastItems;

  return (
    <StudentShell
      title="Founder Office Hours"
      subtitle="Meet founders directly in small Q&A sessions — with auto-waitlist promotion, 15-min reminders, and auto-archived past sessions."
      rightHeader={<SyncIndicator syncedAt={syncedAt} live={realtimeConnected} onRefresh={() => load(false)} />}
    >
      {/* Upcoming vs Past Sessions Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="inline-flex p-1 rounded-full bg-[var(--surface-muted)] border border-[var(--border-subtle)] gap-1">
          <button
            type="button"
            onClick={() => setTab('upcoming')}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${
              tab === 'upcoming' ? 'ks-badge-lime' : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            Upcoming ({upcomingItems.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('past')}
            className={`px-4 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
              tab === 'past' ? 'ks-badge-lime' : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
            }`}
          >
            <Archive className="w-3.5 h-3.5" /> Past Sessions ({pastItems.length})
          </button>
        </div>
      </div>

      {actionNotice && (
        <div className="mb-4 px-4 py-3 rounded-xl ks-badge-lime text-sm font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionNotice}</span>
        </div>
      )}

      {actionError && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-700 dark:text-red-300 text-sm font-semibold">
          {actionError}
        </div>
      )}

      {loading ? (
        <SkeletonList count={2} />
      ) : error ? (
        <RetryState message={error} onRetry={() => load(false)} />
      ) : visibleItems.length === 0 ? (
        <EmptyState
          title={tab === 'upcoming' ? 'No upcoming office hours' : 'No past office hours yet'}
          description={
            tab === 'upcoming'
              ? 'Check back soon for founder Q&A schedules — founders and campus admins can publish live sessions from the Admin Portal.'
              : 'Completed Office Hours sessions are automatically archived here once they wrap up.'
          }
          action={
            tab === 'upcoming' ? (
              <a
                href={`${ADMIN_PORTAL_URL}/founder/office-hours`}
                target="_blank"
                rel="noreferrer"
                className="ks-btn-secondary inline-flex items-center gap-2 text-xs"
              >
                Host a Session in Admin Portal <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visibleItems.map((oh) => {
            const meetingUrl = oh.hasRsvped ? extractUrl(oh.meeting_note) : null;
            const isFull = !oh.hasRsvped && Number(oh.rsvp_count) >= Number(oh.capacity);
            return (
              <div key={oh.id} className="ks-card p-6 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#164C39] dark:text-[#DDF792]">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarClock className="w-4 h-4" />
                      {formatIST(oh.scheduled_at)}
                    </span>
                    <div className="flex items-center gap-2.5 text-[var(--text-muted)]">
                      {oh.duration_minutes && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> {oh.duration_minutes}m
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 font-bold text-[var(--text-ink)]">
                        <Users className="w-3.5 h-3.5" /> {oh.rsvp_count}/{oh.capacity}
                      </span>
                      {Number(oh.waitlist_count) > 0 && (
                        <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                          +{oh.waitlist_count} waitlist
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start gap-3 mt-3">
                    {oh.startup_logo && (
                      <img
                        src={oh.startup_logo}
                        alt={oh.startup_name}
                        className="w-11 h-11 rounded-xl object-contain bg-white border border-[var(--border-subtle)] p-1 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <h2 className="font-display text-xl font-bold text-[var(--text-ink)] leading-snug">
                        {oh.title}
                      </h2>
                      <div className="mt-1 text-xs text-[var(--text-muted)]">
                        Hosted by <strong className="text-[var(--text-ink)]">{oh.host_name}</strong> ·{' '}
                        {oh.startup_name}
                        {oh.city ? ` (${oh.city})` : ''}
                      </div>
                    </div>
                  </div>

                  <p className="text-sm text-[var(--text-muted)] mt-3 leading-relaxed">{oh.topic}</p>
                </div>

                <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2.5">
                  {oh.isPast ? (
                    <div className="px-3.5 py-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-muted)] inline-flex items-center gap-2 w-full">
                      <Archive className="w-4 h-4 shrink-0" /> Session completed · Auto-archived
                    </div>
                  ) : oh.hasRsvped ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs font-bold ks-badge-lime px-4 py-2.5 rounded-xl">
                        <span className="inline-flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          Seat confirmed!
                        </span>
                        <button
                          type="button"
                          disabled={busyId === oh.id}
                          onClick={() => cancelRsvp(oh.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold underline opacity-80 hover:opacity-100"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Cancel
                        </button>
                      </div>

                      {meetingUrl ? (
                        <a
                          href={meetingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="ks-btn-primary w-full min-h-[44px]"
                        >
                          <Video className="w-4 h-4" />
                          Join Live Video Session
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <div className="px-3.5 py-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-xs text-[var(--text-ink)]">
                          <strong>Joining info:</strong> {oh.meeting_note}
                        </div>
                      )}

                      {oh.myQuestion && (
                        <div className="text-xs text-[var(--text-muted)] px-3 py-2 rounded-lg bg-[var(--surface-muted)]">
                          <strong className="text-[var(--text-ink)]">Your submitted question:</strong> {oh.myQuestion}
                        </div>
                      )}
                    </div>
                  ) : oh.isWaitlisted ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs font-bold px-4 py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-200">
                        <span className="inline-flex items-center gap-2">
                          <Hourglass className="w-4 h-4 shrink-0" />
                          On Auto-Waitlist (Position #{oh.waitlistPosition || 1})
                        </span>
                        <button
                          type="button"
                          disabled={busyId === oh.id}
                          onClick={() => cancelRsvp(oh.id)}
                          className="underline text-[11px]"
                        >
                          Leave
                        </button>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        You&apos;ll be promoted automatically and notified in real time if a seat opens.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                        <Lock className="w-3.5 h-3.5 text-[#164C39] dark:text-[#DDF792]" />
                        {isFull
                          ? 'Session full — join the Auto-Waitlist for instant promotion if a seat opens'
                          : 'RSVP to unlock the live video room link'}
                      </div>
                      <input
                        type="text"
                        value={questions[oh.id] || ''}
                        onChange={(e) => setQuestions({ ...questions, [oh.id]: e.target.value })}
                        placeholder="Optional: Submit a question for the founder..."
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs text-[var(--text-ink)]"
                      />
                      <button
                        type="button"
                        disabled={busyId === oh.id}
                        onClick={() => rsvp(oh.id)}
                        className="ks-btn-primary w-full"
                      >
                        {busyId === oh.id
                          ? 'Confirming...'
                          : isFull
                          ? 'Join Auto-Waitlist'
                          : 'RSVP & Unlock Meeting Link'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </StudentShell>
  );
}
