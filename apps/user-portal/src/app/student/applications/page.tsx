'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { ExternalLink, MessageSquare, CheckCircle2, XCircle, Clock, FileText, Download, CalendarClock, ShieldCheck, PenTool } from 'lucide-react';
import { apiFetch, formatINR, formatIST } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { StudentShell } from '@/components/StudentShell';
import { StatusBadge, SyncIndicator, SkeletonList, EmptyState, RetryState } from '@/components/UiPrimitives';
import { OfferESignModal } from '@/components/OfferESignModal';

export default function StudentApplicationsPage() {
  const { actor, realtimeConnected, lastEvent } = useAuth();
  const [apps, setApps] = useState<any[]>([]);
  const [talentInvites, setTalentInvites] = useState<any[]>([]);
  const [inviteNotice, setInviteNotice] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [timeline, setTimeline] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const loadApps = useCallback(async () => {
    if (!actor) return;
    setError(null);
    try {
      const res = await apiFetch<{ items: any[]; syncedAt: string }>('/v1/student/applications');
      setApps(res.items || []);
      setSyncedAt(res.syncedAt);
      setSelectedId((prev) => prev || res.items?.[0]?.id || null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [actor]);

  const loadTimeline = useCallback(async (appId: string) => {
    try {
      const res = await apiFetch(`/v1/applications/${appId}/events`);
      setTimeline(res);
    } catch {
      // handled gracefully
    }
  }, []);

  const loadInvites = useCallback(() => {
    if (!actor) return;
    apiFetch<{ invites: any[] }>('/v1/student/invites')
      .then((res) => setTalentInvites((res.invites || []).filter((i) => i.status === 'pending')))
      .catch(() => {});
  }, [actor]);

  useEffect(() => {
    loadApps();
    loadInvites();
  }, [loadApps, loadInvites]);

  useEffect(() => {
    if (selectedId) loadTimeline(selectedId);
  }, [selectedId, loadTimeline]);

  // Live SSE auto-refresh when a founder shortlists, invites, schedules interview, or issues offer!
  useEffect(() => {
    if (!lastEvent) return;
    if (lastEvent.aggregateType === 'application' || lastEvent.aggregateType === 'talent_invite') {
      loadApps();
      loadInvites();
      if (selectedId) loadTimeline(selectedId);
    }
  }, [lastEvent, loadApps, loadInvites, loadTimeline, selectedId]);

  const respondInvite = async (invite: any, status: 'accepted' | 'declined') => {
    setActionBusy(true);
    setInviteNotice(null);
    try {
      const res = await apiFetch<{ invite: any; application?: any }>(`/v1/student/invites/${invite.id}/respond`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      await loadInvites();
      await loadApps();
      if (status === 'accepted' && res.application?.id) {
        setSelectedId(res.application.id);
        setInviteNotice(
          `Accepted invite from ${invite.startup_name}! Your full Builder Profile & resume are now shared with their hiring team.`
        );
      }
    } catch (err: any) {
      setError(err.message || 'Could not respond to invite');
    } finally {
      setActionBusy(false);
    }
  };

  const selectedApp = apps.find((a) => a.id === selectedId) || null;

  const withdraw = async (appId: string) => {
    if (!confirm('Withdraw this application? The founder will be notified on the timeline.')) return;
    setActionBusy(true);
    try {
      await apiFetch(`/v1/applications/${appId}/withdraw`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Withdrawn by student' }),
      });
      await loadApps();
      await loadTimeline(appId);
    } finally {
      setActionBusy(false);
    }
  };

  const openBrandedOffer = (html: string) => {
    const win = window.open('', '_blank');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
    }
  };

  const [esignOpen, setEsignOpen] = useState(false);
  const [availableSlots, setAvailableSlots] = useState<any[]>([]);
  const [slotNotice, setSlotNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedId) {
      setAvailableSlots([]);
      return;
    }
    apiFetch<{ slots: any[] }>(`/v1/applications/${selectedId}/available-slots`)
      .then((res) => setAvailableSlots(res.slots || []))
      .catch(() => setAvailableSlots([]));
  }, [selectedId, timeline?.application?.stage]);

  const bookSlot = async (appId: string, slotId: string) => {
    setActionBusy(true);
    setSlotNotice(null);
    try {
      await apiFetch(`/v1/applications/${appId}/book-slot`, {
        method: 'POST',
        body: JSON.stringify({ slotId }),
      });
      setSlotNotice('Interview slot booked! Meeting invite link has been added to your Inbox.');
      await loadApps();
      await loadTimeline(appId);
    } catch (err: any) {
      setSlotNotice(err.message || 'Could not book slot');
    } finally {
      setActionBusy(false);
    }
  };

  const respondOffer = async (
    appId: string,
    decision: 'accepted' | 'declined',
    sig?: { signatureDataUrl: string; signatureTypedName: string }
  ) => {
    setActionBusy(true);
    try {
      await apiFetch(`/v1/applications/${appId}/offer/respond`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          signatureDataUrl: sig?.signatureDataUrl || '',
          signatureTypedName: sig?.signatureTypedName || '',
        }),
      });
      setEsignOpen(false);
      await loadApps();
      await loadTimeline(appId);
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <StudentShell
      title="My Applications"
      subtitle="Shared status timeline synced live with the hiring team—zero black holes."
      rightHeader={<SyncIndicator syncedAt={syncedAt} live={realtimeConnected} onRefresh={loadApps} />}
    >
      {inviteNotice && (
        <div className="mb-5 p-4 rounded-2xl ks-badge-lime text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{inviteNotice}</span>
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
                  Accepting shares your resume &amp; entire Builder Profile with the admin and adds it to your applications below.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => respondInvite(inv, 'accepted')}
                  className="ks-btn-primary text-xs min-h-[38px] px-4"
                >
                  Accept &amp; Share Profile
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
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

      {loading ? (
        <SkeletonList count={3} />
      ) : error ? (
        <RetryState message={error} onRetry={loadApps} />
      ) : apps.length === 0 ? (
        <EmptyState
          title="No applications yet"
          description="Pick a verified startup role and attach one shipped project link to start a conversation."
          action={
            <Link href="/student/discover" className="ks-btn-primary">
              Browse Internships
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Application Rail */}
          <div className="lg:col-span-5 space-y-3">
            {apps.map((app) => {
              const active = app.id === selectedId;
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => setSelectedId(app.id)}
                  className={`ks-card ks-card-3d-lift w-full text-left p-5 transition-all ${
                    active ? 'ring-2 ring-[#164C39] border-[#164C39]' : 'hover:border-[#164C39]/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-[#164C39] dark:text-[#DDF792]">{app.startup_name}</span>
                        {app.source === 'talent_invite' && (
                          <span className="ks-badge-lime text-[10px] font-bold px-2 py-0.5 rounded-full">
                            ✨ Direct Invite
                          </span>
                        )}
                      </div>
                      <div className="font-display font-bold text-base text-[var(--text-ink)] mt-0.5">
                        {app.listing_title}
                      </div>
                    </div>
                    <StatusBadge status={app.stage} />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-xs text-[#1C2720]/65">
                    <span>{formatINR(app.stipend_paise)} · {app.city}</span>
                    <span>Updated {formatIST(app.updated_at)}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detail + Live Event Timeline */}
          {selectedApp && (
            <div className="lg:col-span-7 ks-card p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#1C2720]/10">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#164C39] dark:text-[#DDF792]">{selectedApp.startup_name}</span>
                    <StatusBadge status={selectedApp.stage} />
                    {selectedApp.source === 'talent_invite' && (
                      <span className="ks-badge-lime text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                        ✨ Direct Invite · Full Profile &amp; Resume Shared
                      </span>
                    )}
                  </div>
                  <h2 className="font-display text-2xl font-bold mt-1">{selectedApp.listing_title}</h2>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    {selectedApp.proof_url ? (
                      <>
                        Proof attached:{' '}
                        <a
                          href={selectedApp.proof_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#164C39] dark:text-[#DDF792] font-semibold hover:underline inline-flex items-center gap-1"
                        >
                          {selectedApp.proof_title} <ExternalLink className="w-3 h-3" />
                        </a>
                      </>
                    ) : (
                      <>Shared profile: <strong>{selectedApp.proof_title}</strong></>
                    )}
                    {selectedApp.resume_filename ? ` · Resume: ${selectedApp.resume_filename}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {selectedApp.conversation_id && (
                    <Link href={`/student/inbox?conv=${selectedApp.conversation_id}`} className="ks-btn-secondary">
                      <MessageSquare className="w-4 h-4" /> Open Thread
                    </Link>
                  )}
                  {!['withdrawn', 'accepted', 'closed'].includes(selectedApp.stage) && (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => withdraw(selectedApp.id)}
                      className="ks-btn-secondary text-[#A6412C] border-[#A6412C]/30 hover:bg-[#A6412C]/5"
                    >
                      Withdraw
                    </button>
                  )}
                </div>
              </div>

              {/* Feature #1: Built-In 1-Click Interview Slot Picker */}
              {slotNotice && (
                <div className="p-3.5 rounded-xl ks-badge-lime text-xs font-bold">{slotNotice}</div>
              )}
              {availableSlots.length > 0 && ['applied', 'shortlisted'].includes(selectedApp.stage) && (
                <div className="p-5 rounded-2xl bg-[var(--surface-muted)] border border-[#164C39]/25 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#164C39] dark:text-[#DDF792] flex items-center gap-1.5">
                      <CalendarClock className="w-4 h-4" />
                      1-Click Interview Slot Picker · {selectedApp.startup_name}
                    </div>
                    <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                      {availableSlots.length} open slot(s)
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    Pick any open founder time below to book instantly—your video meeting link will arrive in Inbox immediately.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {availableSlots.slice(0, 6).map((sl) => (
                      <button
                        key={sl.id}
                        type="button"
                        disabled={actionBusy}
                        onClick={() => bookSlot(selectedApp.id, sl.id)}
                        className="p-3 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] hover:border-[#164C39] dark:hover:border-[#DDF792] text-left transition-colors"
                      >
                        <div className="text-xs font-bold text-[var(--text-ink)]">{formatIST(sl.start_at)}</div>
                        <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          {sl.duration_minutes} mins · Host: {sl.host_name}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Active Offer Response Card */}
              {timeline?.offer && (
                <div className="p-5 rounded-2xl bg-[#164C39] text-white space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      {timeline.offer.company_logo_url && (
                        <img
                          src={timeline.offer.company_logo_url}
                          alt={`${selectedApp.startup_name} logo`}
                          className="w-10 h-10 rounded-xl object-contain bg-white p-1"
                        />
                      )}
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-[#DDF792]">
                          Official Offer Letter
                        </span>
                        <div className="text-[11px] text-white/75">{selectedApp.startup_name}</div>
                      </div>
                    </div>
                    <span className="text-xs bg-white/15 px-2.5 py-0.5 rounded-full capitalize">
                      {timeline.offer.status}
                    </span>
                  </div>
                  <div className="font-display text-2xl font-bold">
                    {formatINR(timeline.offer.stipend_paise)} ·{' '}
                    {timeline.offer.duration_weeks >= 52 ? 'Full-Time' : `${timeline.offer.duration_weeks} weeks`}
                  </div>
                  <p className="text-sm text-white/85 leading-relaxed">{timeline.offer.terms_summary}</p>
                  <div className="text-xs text-[#DDF792] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    Respond by: {formatIST(timeline.offer.expires_at)}
                  </div>

                  {/* Attached / Generated Offer Letter File Banner & High-Contrast Actions */}
                  {(timeline.offer.offer_letter_html || timeline.offer.offer_letter_data_url) && (
                    <div className="p-3.5 rounded-2xl bg-[#0F3528] border border-[#DDF792]/30 space-y-2.5">
                      <div className="flex items-center gap-2 text-xs text-white min-w-0">
                        <FileText className="w-4 h-4 text-[#DDF792] shrink-0" />
                        <span className="text-white/75 shrink-0">Offer Letter File:</span>
                        <span className="font-mono font-bold text-[#DDF792] truncate">
                          {timeline.offer.offer_letter_filename ||
                            (timeline.offer.offer_mode === 'uploaded'
                              ? 'Official_Offer_Letter.pdf'
                              : `${selectedApp.startup_name.replace(/\s+/g, '_')}_Offer_Letter.html`)}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2.5">
                        {timeline.offer.offer_letter_html && (
                          <button
                            type="button"
                            onClick={() => openBrandedOffer(timeline.offer.offer_letter_html)}
                            className="ks-badge-lime inline-flex items-center gap-2 min-h-[40px] px-4 rounded-full font-extrabold text-xs shadow-sm hover:opacity-95 transition-opacity"
                          >
                            <FileText className="w-4 h-4" />
                            <span>
                              View / Print Offer ({timeline.offer.offer_letter_filename || 'Offer_Letter.html'})
                            </span>
                          </button>
                        )}
                        {timeline.offer.offer_letter_data_url && (
                          <a
                            href={timeline.offer.offer_letter_data_url}
                            download={timeline.offer.offer_letter_filename || 'Official_Offer_Letter.pdf'}
                            className="ks-badge-lime inline-flex items-center gap-2 min-h-[40px] px-4 rounded-full font-extrabold text-xs shadow-sm hover:opacity-95 transition-opacity"
                          >
                            <Download className="w-4 h-4" />
                            <span>Download {timeline.offer.offer_letter_filename || 'Official_Offer_Letter.pdf'}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {timeline.offer.status === 'pending' && selectedApp.stage === 'offer' && (
                    <div className="flex flex-wrap gap-3 pt-2 border-t border-white/15">
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => setEsignOpen(true)}
                        className="ks-btn-lime"
                      >
                        <PenTool className="w-4 h-4" /> E-Sign &amp; Accept Offer
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => respondOffer(selectedApp.id, 'declined')}
                        className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full bg-white/10 hover:bg-white/20 text-white text-sm font-medium"
                      >
                        <XCircle className="w-4 h-4" /> Decline
                      </button>
                    </div>
                  )}

                  {/* Feature #6: Signed Offer Digital E-Signature Certificate */}
                  {timeline.offer.signed_at && (
                    <div className="p-3.5 rounded-2xl bg-[#0F3528] border border-[#DDF792]/35 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-[#DDF792]">
                        <span className="inline-flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4" /> Digitally E-Signed by {timeline.offer.signature_typed_name}
                        </span>
                        <span>{formatIST(timeline.offer.signed_at)}</span>
                      </div>
                      {timeline.offer.signature_data_url && (
                        <img
                          src={timeline.offer.signature_data_url}
                          alt="Your E-Signature"
                          className="h-12 rounded-lg bg-white p-1"
                        />
                      )}
                      <div className="text-[11px] font-mono text-white/80 break-all">
                        Verification ID: <strong className="text-[#DDF792]">{timeline.offer.signature_hash}</strong>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <OfferESignModal
                open={esignOpen}
                startupName={selectedApp.startup_name}
                roleTitle={selectedApp.listing_title}
                defaultName={actor?.fullName || ''}
                busy={actionBusy}
                onClose={() => setEsignOpen(false)}
                onSignConfirm={(sig) => respondOffer(selectedApp.id, 'accepted', sig)}
              />

              {/* Shared Event Timeline */}
              <div>
                <h3 className="font-display text-lg font-bold mb-4">Shared Event Timeline</h3>
                <ol className="relative border-l-2 border-[#164C39]/20 ml-3 space-y-5">
                  {(timeline?.events || []).map((ev: any) => (
                    <li key={ev.id} className="pl-6 relative">
                      <span className="w-3 h-3 rounded-full bg-[#164C39] ring-4 ring-[#F8F6EF] absolute -left-[7px] top-1.5" />
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[#1C2720]">{ev.actor_name}</span>
                        {ev.to_stage && <StatusBadge status={ev.to_stage} />}
                        <span className="text-[11px] text-[#1C2720]/55">{formatIST(ev.created_at)}</span>
                      </div>
                      <p className="text-sm text-[#1C2720]/80 mt-1">{ev.candidate_note}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </div>
      )}
    </StudentShell>
  );
}

