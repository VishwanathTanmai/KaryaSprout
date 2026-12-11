'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Zap,
  ShieldCheck,
  Clock,
  CheckCircle2,
  Play,
  Save,
  MessageSquare,
  UserCheck,
  BellRing,
  Sparkles,
  Activity,
  Award,
} from 'lucide-react';
import { adminFetch, formatIST } from '@/lib/api';
import { useAdminAuth } from '@/components/AdminAuthProvider';
import { AdminShell } from '@/components/AdminShell';

interface AutomationRules {
  auto_shortlist_enabled: boolean;
  auto_shortlist_min_score: number;
  auto_shortlist_min_skill_pct: number;
  auto_welcome_enabled: boolean;
  auto_welcome_message: string;
  auto_away_enabled: boolean;
  auto_away_message: string;
  auto_close_on_offer_accept: boolean;
  auto_expire_offers: boolean;
  auto_reminders_enabled: boolean;
  auto_scam_shield_enabled: boolean;
}

interface AutomationRun {
  id: string;
  rule_key: string;
  status: string;
  summary: string;
  target_type: string;
  created_at: string;
}

interface VelocityMetrics {
  totalApplications: number;
  repliedCount: number;
  avgResponseHours: number | null;
  fastResponder: boolean;
  shortlistRate: number;
  offerAcceptanceRate: number;
  totalAutomationRuns: number;
}

const RULE_LABELS: Record<string, string> = {
  auto_shortlist: 'Auto-Shortlist',
  auto_welcome: 'Auto-Welcome',
  auto_away_reply: 'Auto-Away Reply',
  auto_close_others_on_accept: 'Auto-Close Filled Role',
  auto_offer_expired: 'Offer Expired',
  auto_role_closed: 'Deadline Closed',
  auto_reminder_15m: '15m Live Reminder',
  auto_waitlist_promoted: 'Waitlist Promoted',
  auto_scam_blocked: 'Scam Shield Block',
  auto_cohort_enrolled: 'Auto-Cohort Match',
};

export default function FounderAutomationsPage() {
  const { actor, lastEvent } = useAdminAuth();
  const [rules, setRules] = useState<AutomationRules | null>(null);
  const [runs, setRuns] = useState<AutomationRun[]>([]);
  const [metrics, setMetrics] = useState<VelocityMetrics | null>(null);
  const [orgName, setOrgName] = useState('');
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sweeping, setSweeping] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!actor) return;
    setError(null);
    try {
      const res = await adminFetch<{
        organization: { name: string };
        rules: AutomationRules;
        runs: AutomationRun[];
        metrics: VelocityMetrics;
        syncedAt: string;
      }>('/v1/founder/automations');
      setOrgName(res.organization?.name || '');
      setRules(res.rules);
      setRuns(res.runs || []);
      setMetrics(res.metrics || null);
      setSyncedAt(res.syncedAt);
    } catch (err: any) {
      setError(err.message || 'Could not load automations');
    } finally {
      setLoading(false);
    }
  }, [actor]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (lastEvent) {
      load();
    }
  }, [lastEvent, load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rules) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await adminFetch<{ rules: AutomationRules; message: string }>('/v1/founder/automations', {
        method: 'PUT',
        body: JSON.stringify({
          autoShortlistEnabled: rules.auto_shortlist_enabled,
          autoShortlistMinScore: Number(rules.auto_shortlist_min_score),
          autoShortlistMinSkillPct: Number(rules.auto_shortlist_min_skill_pct),
          autoWelcomeEnabled: rules.auto_welcome_enabled,
          autoWelcomeMessage: rules.auto_welcome_message,
          autoAwayEnabled: rules.auto_away_enabled,
          autoAwayMessage: rules.auto_away_message,
          autoCloseOnOfferAccept: rules.auto_close_on_offer_accept,
          autoExpireOffers: rules.auto_expire_offers,
          autoRemindersEnabled: rules.auto_reminders_enabled,
          autoScamShieldEnabled: rules.auto_scam_shield_enabled,
        }),
      });
      setRules(res.rules);
      setNotice(res.message || 'Automation rules saved & active immediately!');
    } catch (err: any) {
      setError(err.message || 'Failed to save automation rules');
    } finally {
      setSaving(false);
    }
  };

  const handleSweepNow = async () => {
    setSweeping(true);
    setError(null);
    setNotice(null);
    try {
      const res = await adminFetch<{
        stats: {
          expiredOffers: number;
          closedExpiredRoles: number;
          interviewRemindersSent: number;
          officeHourRemindersSent: number;
        };
      }>('/v1/founder/automations/run-now', { method: 'POST', body: JSON.stringify({}) });
      const s = res.stats;
      setNotice(
        `Sweep completed: ${s.expiredOffers} expired offer(s), ${s.closedExpiredRoles} deadline-closed role(s), ${s.interviewRemindersSent + s.officeHourRemindersSent} live 15-min reminder(s) sent.`
      );
      await load();
    } catch (err: any) {
      setError(err.message || 'Could not run automation sweep');
    } finally {
      setSweeping(false);
    }
  };

  return (
    <AdminShell
      title="Internal Real-Time Automations"
      subtitle="Automated shortlisting, welcome & away replies, 15-min live reminders, offer expiration, and zero-fee scam shield."
      onRefresh={load}
      syncedAt={syncedAt}
    >
      {/* Top Banner + Live Velocity Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="ks-card p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Avg Founder Reply
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="font-display text-2xl font-bold text-[var(--text-ink)]">
              {metrics?.avgResponseHours !== null && metrics?.avgResponseHours !== undefined
                ? `${metrics.avgResponseHours}h`
                : '—'}
            </span>
            {metrics?.fastResponder && (
              <span className="ks-badge-lime text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                <Award className="w-3 h-3" /> Fast Responder
              </span>
            )}
          </div>
          <div className="text-[11px] text-[var(--text-muted)] mt-1">
            {metrics?.repliedCount || 0} of {metrics?.totalApplications || 0} applications replied
          </div>
        </div>

        <div className="ks-card p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Shortlist Rate
          </div>
          <div className="font-display text-2xl font-bold text-[var(--text-ink)] mt-1.5">
            {metrics?.shortlistRate ?? 0}%
          </div>
          <div className="text-[11px] text-[var(--text-muted)] mt-1">Shortlisted, interviewed or offered</div>
        </div>

        <div className="ks-card p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Offer Acceptance
          </div>
          <div className="font-display text-2xl font-bold text-[var(--text-ink)] mt-1.5">
            {metrics?.offerAcceptanceRate ?? 0}%
          </div>
          <div className="text-[11px] text-[var(--text-muted)] mt-1">Calculated live from your offers</div>
        </div>

        <div className="ks-card p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Automations Executed
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <span className="font-display text-2xl font-bold text-[var(--text-ink)]">
              {metrics?.totalAutomationRuns ?? 0}
            </span>
            <button
              type="button"
              disabled={sweeping}
              onClick={handleSweepNow}
              className="ks-btn-secondary min-h-[34px] px-3 py-1 text-xs"
            >
              <Play className="w-3.5 h-3.5" /> {sweeping ? 'Running...' : 'Run Sweep'}
            </button>
          </div>
          <div className="text-[11px] text-[var(--text-muted)] mt-1">Background engine checks every 60s</div>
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

      {loading || !rules ? (
        <div className="ks-card p-8 text-center text-sm text-[var(--text-muted)]">Loading automation engine...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Configurable Real-Time Automation Rules */}
          <form onSubmit={handleSave} className="lg:col-span-7 space-y-4">
            {/* 1. Auto-Shortlist */}
            <div className="ks-card p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl ks-badge-lime flex items-center justify-center shrink-0">
                    <UserCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-base text-[var(--text-ink)]">
                      Auto-Shortlist High-Match Candidates
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Instantly promotes incoming applicants to <strong>Shortlisted</strong> if their Resume Builder
                      Score or skill overlap meets your threshold.
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={rules.auto_shortlist_enabled}
                  onChange={(e) => setRules({ ...rules, auto_shortlist_enabled: e.target.checked })}
                  className="w-5 h-5 accent-[#164C39] cursor-pointer mt-1"
                />
              </div>

              {rules.auto_shortlist_enabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-subtle)]">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-ink)] mb-1">
                      Min Builder Score ({rules.auto_shortlist_min_score}/100)
                    </label>
                    <input
                      type="range"
                      min={20}
                      max={95}
                      step={5}
                      value={rules.auto_shortlist_min_score}
                      onChange={(e) => setRules({ ...rules, auto_shortlist_min_score: Number(e.target.value) })}
                      className="w-full accent-[#164C39]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-ink)] mb-1">
                      Min Skill Match ({rules.auto_shortlist_min_skill_pct}%)
                    </label>
                    <input
                      type="range"
                      min={20}
                      max={100}
                      step={10}
                      value={rules.auto_shortlist_min_skill_pct}
                      onChange={(e) => setRules({ ...rules, auto_shortlist_min_skill_pct: Number(e.target.value) })}
                      className="w-full accent-[#164C39]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 2. Auto-Welcome & Away Responder */}
            <div className="ks-card p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl ks-badge-lime flex items-center justify-center shrink-0">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-base text-[var(--text-ink)]">
                      Auto-Welcome Inbox Message
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Automatically greets candidates in their live inbox thread the second they submit an application.
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={rules.auto_welcome_enabled}
                  onChange={(e) => setRules({ ...rules, auto_welcome_enabled: e.target.checked })}
                  className="w-5 h-5 accent-[#164C39] cursor-pointer mt-1"
                />
              </div>
              {rules.auto_welcome_enabled && (
                <textarea
                  rows={2}
                  value={rules.auto_welcome_message}
                  onChange={(e) => setRules({ ...rules, auto_welcome_message: e.target.value })}
                  className="w-full p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs text-[var(--text-ink)]"
                />
              )}

              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="font-display font-bold text-sm text-[var(--text-ink)]">
                      Founder Away Auto-Responder
                    </h4>
                    <p className="text-xs text-[var(--text-muted)]">
                      Sends an automatic reply (max once every 6h per thread) whenever a student messages you.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={rules.auto_away_enabled}
                    onChange={(e) => setRules({ ...rules, auto_away_enabled: e.target.checked })}
                    className="w-5 h-5 accent-[#164C39] cursor-pointer mt-1"
                  />
                </div>
                {rules.auto_away_enabled && (
                  <textarea
                    rows={2}
                    value={rules.auto_away_message}
                    onChange={(e) => setRules({ ...rules, auto_away_message: e.target.value })}
                    className="w-full p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs text-[var(--text-ink)]"
                  />
                )}
              </div>
            </div>

            {/* 3. Lifecycle, Reminders & Zero-Fee Safety */}
            <div className="ks-card p-5 space-y-3.5">
              <div className="flex items-center gap-2 font-display font-bold text-base text-[var(--text-ink)]">
                <BellRing className="w-4 h-4 text-[#164C39] dark:text-[#DDF792]" />
                Lifecycle, Reminders &amp; Safety Automations
              </div>

              {[
                {
                  key: 'auto_reminders_enabled' as const,
                  title: '15-Minute Live In-App Reminders',
                  desc: 'Pushes clickable Join Session banners via SSE 15 mins before interviews & Office Hours.',
                },
                {
                  key: 'auto_expire_offers' as const,
                  title: 'Auto-Expire Past-Due Offers & Role Deadlines',
                  desc: 'Automatically marks expired offers & closes roles past their application deadline every 60s.',
                },
                {
                  key: 'auto_close_on_offer_accept' as const,
                  title: 'Auto-Close Remaining Applicants on Offer Accept',
                  desc: 'Sends a polite status update to remaining pending candidates when a role is filled.',
                },
                {
                  key: 'auto_scam_shield_enabled' as const,
                  title: 'Real-Time Zero-Fee Scam Shield',
                  desc: 'Automatically blocks any chat message requesting registration fees, training fees, or deposits.',
                },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-start justify-between gap-3 p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-bold text-[var(--text-ink)]">{item.title}</div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{item.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={rules[item.key]}
                    onChange={(e) => setRules({ ...rules, [item.key]: e.target.checked })}
                    className="w-5 h-5 accent-[#164C39] shrink-0 mt-0.5"
                  />
                </label>
              ))}
            </div>

            <button type="submit" disabled={saving} className="ks-btn-primary w-full min-h-[46px]">
              <Save className="w-4 h-4" />
              {saving ? 'Saving Rules...' : `Save Live Automation Rules${orgName ? ` for ${orgName}` : ''}`}
            </button>
          </form>

          {/* Right: Live Automation Execution Audit Log */}
          <div className="lg:col-span-5 ks-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold text-[var(--text-ink)] flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#164C39] dark:text-[#DDF792]" />
                  Live Execution Log
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Real-time log of automations executed for your team.
                </p>
              </div>
              <span className="ks-badge-lime text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                {runs.length} Event{runs.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)] space-y-1">
              <div className="font-bold text-[var(--text-ink)] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#164C39] dark:text-[#DDF792]" />
                Always-On Built-In Automations
              </div>
              <div>• Office Hours Auto-Waitlist &amp; Instant Seat Promotion on cancel</div>
              <div>• Auto-Archive Past Office Hours sessions</div>
              <div>• Automatic College Cohort Matching by verified domain</div>
              <div>• Real-Time Resume Skill Match % &amp; Fast Responder Badges</div>
            </div>

            {runs.length === 0 ? (
              <div className="p-8 text-center rounded-xl border border-dashed border-[var(--border-subtle)] space-y-1.5">
                <Zap className="w-7 h-7 mx-auto text-[#164C39] dark:text-[#DDF792] opacity-70" />
                <div className="text-sm font-bold text-[var(--text-ink)]">Waiting for live events</div>
                <p className="text-xs text-[var(--text-muted)]">
                  As candidates apply, message, join waitlists, or approach interview times, every automated action
                  appears here in real time.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
                {runs.map((run) => (
                  <div
                    key={run.id}
                    className="p-3.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#164C39]/12 dark:bg-[#DDF792]/15 text-[#164C39] dark:text-[#DDF792]">
                        <ShieldCheck className="w-3 h-3" />
                        {RULE_LABELS[run.rule_key] || run.rule_key}
                      </span>
                      <span className="text-[10px] text-[var(--text-muted)] inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatIST(run.created_at)}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-[var(--text-ink)] leading-snug">{run.summary}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}

