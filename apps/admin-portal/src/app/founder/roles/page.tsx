'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Pause, Play, XCircle, Send, ShieldCheck, CheckCircle2, Loader2 } from 'lucide-react';
import { adminFetch, formatINR, formatIST } from '@/lib/api';
import { useAdminAuth } from '@/components/AdminAuthProvider';
import { AdminShell, Badge } from '@/components/AdminShell';

export default function FounderRolesPage() {
  const { actor } = useAdminAuth();
  const [roles, setRoles] = useState<any[]>([]);
  const [limits, setLimits] = useState<any>(null);
  const [companyStatus, setCompanyStatus] = useState<string>('pending');
  const [companyName, setCompanyName] = useState<string>('');
  const [verifyingOrg, setVerifyingOrg] = useState(false);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [title, setTitle] = useState('');
  const [opportunityType, setOpportunityType] = useState<'internship' | 'job'>('internship');
  const [mission, setMission] = useState('');
  const [expectedDeliverables, setExpectedDeliverables] = useState('');
  const [stipendInr, setStipendInr] = useState(15000);
  const [unpaidDisclosure, setUnpaidDisclosure] = useState('');
  const [workMode, setWorkMode] = useState<'onsite' | 'hybrid' | 'remote'>('hybrid');
  const [city, setCity] = useState('Hyderabad');
  const [durationWeeks, setDurationWeeks] = useState(12);
  const [workloadHoursPerWeek, setWorkloadHoursPerWeek] = useState(25);
  const [eligibility, setEligibility] = useState('Open to students & early-career builders');
  const [promptQuestion, setPromptQuestion] = useState('Share a link to your best shipped project and what part you built.');
  const [shipTestPrompt, setShipTestPrompt] = useState('');
  const [shipTestMinutes, setShipTestMinutes] = useState(30);
  const [skillsText, setSkillsText] = useState('React, TypeScript, Node.js');

  const load = useCallback(async () => {
    if (!actor) return;
    setError(null);
    try {
      const res = await adminFetch('/v1/founder/roles');
      setRoles(res.roles || []);
      setLimits(res.planLimits);
      setCompanyStatus(res.companyVerificationStatus || 'pending');
      setCompanyName(res.companyName || '');
      setSyncedAt(res.syncedAt);
    } catch (err: any) {
      setError(err.message);
    }
  }, [actor]);

  useEffect(() => {
    load();
  }, [load]);

  const runQuickAutoVerify = async () => {
    setVerifyingOrg(true);
    setError(null);
    setMsg(null);
    try {
      const res = await adminFetch('/v1/founder/company/auto-verify', { method: 'POST' });
      if (res.verification?.report?.approved) {
        setMsg(
          `Company Auto-Verified (${res.verification.report.score}/100)! ${
            res.verification.autoPublishedListings > 0
              ? `${res.verification.autoPublishedListings} pending role(s) are now live!`
              : 'All job postings now publish live immediately!'
          }`
        );
      } else {
        setError(res.verification?.report?.summary || 'Update your website URL in Company Profile to finish auto-verification.');
      }
      await load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setVerifyingOrg(false);
    }
  };

  const createRole = async (publishImmediately: boolean) => {
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const res = await adminFetch('/v1/founder/roles', {
        method: 'POST',
        body: JSON.stringify({
          title,
          opportunityType,
          mission,
          expectedDeliverables,
          stipendInr: Number(stipendInr),
          unpaidDisclosure: unpaidDisclosure.trim(),
          workMode,
          city,
          durationWeeks: Number(durationWeeks),
          workloadHoursPerWeek: Number(workloadHoursPerWeek),
          eligibility,
          promptQuestion,
          shipTestPrompt: shipTestPrompt.trim(),
          shipTestMinutes: Number(shipTestMinutes) || 30,
          skills: skillsText.split(',').map((s) => s.trim()).filter(Boolean),
          submitForReview: publishImmediately,
        }),
      });
      setShowForm(false);
      setTitle('');
      setMission('');
      setExpectedDeliverables('');
      setMsg(res.publishedImmediately ? 'Role published live immediately on KaryaSprout!' : 'Saved as draft.');
      await load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const roleAction = async (id: string, action: 'publish' | 'submit_review' | 'pause' | 'reopen' | 'close') => {
    setBusy(true);
    try {
      await adminFetch(`/v1/founder/roles/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      await load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell
      title="Job & Internship Roles"
      subtitle="Once your company passes automated verification, every role publishes live immediately—no admin approval wait."
      onRefresh={load}
      syncedAt={syncedAt}
    >
      {error && (
        <div className="mb-4 p-4 rounded-2xl bg-[#A6412C]/10 border border-[#A6412C]/25 text-sm text-[#A6412C]">
          {error}
        </div>
      )}
      {msg && (
        <div className="mb-4 p-4 rounded-2xl ks-badge-lime text-sm font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {msg}
        </div>
      )}

      {companyStatus === 'verified' ? (
        <div className="mb-5 p-3.5 rounded-2xl bg-[#164C39]/10 dark:bg-[#DDF792]/10 border border-[#164C39]/25 text-xs font-semibold text-[#164C39] dark:text-[#DDF792] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>
            <strong>{companyName || 'Your company'} is Auto-Verified</strong> — Job &amp; internship postings go live immediately on the public marketplace with zero admin wait.
          </span>
        </div>
      ) : (
        <div className="mb-5 p-4 rounded-2xl bg-amber-500/10 border border-amber-600/25 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <div className="font-bold text-[#1C2720] dark:text-[#F2F5F0]">1-Time Automated Company Verification Needed</div>
            <p className="text-[var(--text-muted)] mt-0.5">
              We verify your company website, DNS &amp; web presence automatically (~3 seconds). Once verified, all jobs publish instantly!
            </p>
          </div>
          <button type="button" disabled={verifyingOrg} onClick={runQuickAutoVerify} className="ks-btn-primary text-xs min-h-[38px]">
            {verifyingOrg ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
            {verifyingOrg ? 'Verifying Company...' : 'Auto-Verify Company Now'}
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="text-xs text-[var(--text-muted)]">
          <span className="ks-badge-lime px-3 py-1 rounded-full font-bold text-[11px]">
            Unlimited Active Roles Enabled · Free Partner Access
          </span>
        </div>
        <button type="button" onClick={() => setShowForm(!showForm)} className="ks-btn-primary">
          <Plus className="w-4 h-4" /> Create New Role
        </button>
      </div>

      {showForm && (
        <div className="ks-card p-6 mb-6 space-y-4">
          <h2 className="font-display text-xl font-bold">New Audited Startup Role</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">Opportunity Type</label>
              <div className="grid grid-cols-2 gap-2 max-w-sm">
                <button
                  type="button"
                  onClick={() => setOpportunityType('internship')}
                  className={`min-h-[40px] rounded-xl text-xs font-bold border ${
                    opportunityType === 'internship' ? 'bg-[#164C39] text-white border-[#164C39]' : 'bg-white border-[#1C2720]/15'
                  }`}
                >
                  Internship
                </button>
                <button
                  type="button"
                  onClick={() => setOpportunityType('job')}
                  className={`min-h-[40px] rounded-xl text-xs font-bold border ${
                    opportunityType === 'job' ? 'bg-[#164C39] text-white border-[#164C39]' : 'bg-white border-[#1C2720]/15'
                  }`}
                >
                  Full-Time Startup Job
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Role Title</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Full-Stack Next.js Intern" className="w-full min-h-[44px] px-3.5 rounded-xl border bg-[#F8F6EF]/60 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Monthly Stipend (INR — stored in integer paise)</label>
              <input type="number" min={0} value={stipendInr} onChange={(e) => setStipendInr(Number(e.target.value))} className="w-full min-h-[44px] px-3.5 rounded-xl border bg-[#F8F6EF]/60 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Work Mode</label>
              <select value={workMode} onChange={(e) => setWorkMode(e.target.value as any)} className="w-full min-h-[44px] px-3.5 rounded-xl border bg-white text-sm">
                <option value="hybrid">Hybrid</option>
                <option value="remote">Remote</option>
                <option value="onsite">Onsite</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">City</label>
              <input value={city} onChange={(e) => setCity(e.target.value)} className="w-full min-h-[44px] px-3.5 rounded-xl border bg-[#F8F6EF]/60 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Duration (weeks, 1–104)</label>
              <input type="number" min={1} max={104} value={durationWeeks} onChange={(e) => setDurationWeeks(Number(e.target.value))} className="w-full min-h-[44px] px-3.5 rounded-xl border bg-[#F8F6EF]/60 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Workload (hours/week, 5–60)</label>
              <input type="number" min={5} max={60} value={workloadHoursPerWeek} onChange={(e) => setWorkloadHoursPerWeek(Number(e.target.value))} className="w-full min-h-[44px] px-3.5 rounded-xl border bg-[#F8F6EF]/60 text-sm" />
            </div>
            {Number(stipendInr) === 0 && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1 text-[#A6412C]">Unpaid Learning &amp; Mentorship Disclosure *</label>
                <input
                  value={unpaidDisclosure}
                  onChange={(e) => setUnpaidDisclosure(e.target.value)}
                  placeholder="Describe weekly founder mentorship, learning outcomes, and certificate/PPO path"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#A6412C]/35 bg-[#F8F6EF]/60 text-sm"
                />
              </div>
            )}
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">Role Mission *</label>
              <textarea rows={2} value={mission} onChange={(e) => setMission(e.target.value)} placeholder="What real product problem will this builder help ship?" className="w-full p-3.5 rounded-xl border bg-[#F8F6EF]/60 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">Expected Deliverables</label>
              <textarea rows={2} value={expectedDeliverables} onChange={(e) => setExpectedDeliverables(e.target.value)} placeholder="1) Ship customer dashboard 2) Build REST endpoints" className="w-full p-3.5 rounded-xl border bg-[#F8F6EF]/60 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">Eligibility</label>
              <input value={eligibility} onChange={(e) => setEligibility(e.target.value)} placeholder="e.g., B.Tech / CS students or 0–2 yr early-career builders" className="w-full min-h-[44px] px-3.5 rounded-xl border bg-[#F8F6EF]/60 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">Skills (comma separated)</label>
              <input value={skillsText} onChange={(e) => setSkillsText(e.target.value)} placeholder="React, Next.js, Node.js, PostgreSQL" className="w-full min-h-[44px] px-3.5 rounded-xl border bg-[#F8F6EF]/60 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">Role-Specific Proof Prompt</label>
              <input value={promptQuestion} onChange={(e) => setPromptQuestion(e.target.value)} placeholder="Share a link to your best project and what part you built." className="w-full min-h-[44px] px-3.5 rounded-xl border bg-[#F8F6EF]/60 text-sm" />
            </div>
            <div className="sm:col-span-2 p-4 rounded-2xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-[#164C39] dark:text-[#DDF792]">
                  Optional: Live Timed &quot;Ship Test&quot; Micro-Challenge
                </label>
                <select
                  value={shipTestMinutes}
                  onChange={(e) => setShipTestMinutes(Number(e.target.value))}
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs font-semibold"
                >
                  <option value={15}>15 mins</option>
                  <option value={20}>20 mins</option>
                  <option value={30}>30 mins</option>
                  <option value={45}>45 mins</option>
                </select>
              </div>
              <textarea
                rows={2}
                value={shipTestPrompt}
                onChange={(e) => setShipTestPrompt(e.target.value)}
                placeholder="Optional: Give applicants a crisp 20–30 min mini-task (e.g., 'Design a REST API & Postgres schema for a rate-limited URL shortener')."
                className="w-full p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" disabled={busy} onClick={() => createRole(true)} className="ks-btn-primary">
              <Send className="w-4 h-4" /> Publish Role Live Instantly
            </button>
            <button type="button" disabled={busy} onClick={() => createRole(false)} className="ks-btn-secondary">
              Save as Draft
            </button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {roles.map((r) => (
          <div key={r.id} className="ks-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <Badge status={r.status} />
                <span className="text-xs font-bold text-[#164C39]">{formatINR(r.stipend_paise, '/mo')}</span>
                <span className="text-xs text-[#1C2720]/60 capitalize">{r.work_mode} · {r.city}</span>
              </div>
              <h3 className="font-display text-lg font-bold mt-1">{r.title}</h3>
              <p className="text-xs text-[#1C2720]/65 mt-0.5">
                {r.applicant_count} applicant(s) · {r.shortlisted_count} shortlisted · Updated {formatIST(r.updated_at)}
              </p>
              {r.moderation_note && (
                <p className="text-xs text-[#A6412C] mt-1">Staff note: {r.moderation_note}</p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {['draft', 'pending_review', 'changes_requested'].includes(r.status) && (
                <button type="button" disabled={busy} onClick={() => roleAction(r.id, 'publish')} className="ks-btn-primary text-xs">
                  <Send className="w-3.5 h-3.5" /> Publish Live Now
                </button>
              )}
              {r.status === 'published' && (
                <button type="button" disabled={busy} onClick={() => roleAction(r.id, 'pause')} className="ks-btn-secondary text-xs">
                  <Pause className="w-3.5 h-3.5" /> Pause
                </button>
              )}
              {r.status === 'paused' && (
                <button type="button" disabled={busy} onClick={() => roleAction(r.id, 'reopen')} className="ks-btn-lime text-xs">
                  <Play className="w-3.5 h-3.5" /> Reopen
                </button>
              )}
              {['published', 'paused'].includes(r.status) && (
                <button type="button" disabled={busy} onClick={() => roleAction(r.id, 'close')} className="ks-btn-secondary text-xs text-[#A6412C]">
                  <XCircle className="w-3.5 h-3.5" /> Close
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </AdminShell>
  );
}

