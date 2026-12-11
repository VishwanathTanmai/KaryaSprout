'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  ShieldCheck,
  UserPlus,
  CheckCircle2,
  Save,
  Globe,
  Loader2,
  Sparkles,
  ExternalLink,
  AlertCircle,
  Mail,
  Upload,
} from 'lucide-react';
import { adminFetch, formatIST, USER_PORTAL_URL } from '@/lib/api';
import { useAdminAuth } from '@/components/AdminAuthProvider';
import { AdminShell, Badge } from '@/components/AdminShell';

export default function FounderCompanyPage() {
  const { actor } = useAdminAuth();
  const [data, setData] = useState<any>(null);
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [domain, setDomain] = useState('');
  const [city, setCity] = useState('');
  const [logoDataUrl, setLogoDataUrl] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'recruiter' | 'reviewer'>('reviewer');
  const [report, setReport] = useState<any>(null);
  const [emailNote, setEmailNote] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [referralData, setReferralData] = useState<any>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore
    }
  };

  const load = useCallback(async () => {
    if (!actor) return;
    setError(null);
    try {
      const res = await adminFetch('/v1/founder/company');
      setData(res);
      const c = res.company;
      setName(c.name || '');
      setTagline(c.tagline || '');
      setDescription(c.description || '');
      setWebsiteUrl(c.website_url || '');
      setDomain(c.domain || '');
      setCity(c.city || '');
      setLogoDataUrl(c.logo_data_url || '');
      if (res.verificationReport) setReport(res.verificationReport);
      adminFetch('/v1/referrals/me').then(setReferralData).catch(() => {});
    } catch (err: any) {
      setError(err.message);
    }
  }, [actor]);

  useEffect(() => {
    load();
  }, [load]);

  const handleLogoPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      setError('Please upload a company logo smaller than 1.5 MB (PNG, JPG, WebP, or SVG).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoDataUrl(reader.result);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const saveCompany = async (runAutoVerify = false) => {
    setBusy(true);
    if (runAutoVerify) setVerifying(true);
    setMsg(null);
    setError(null);
    setEmailNote(null);
    try {
      const res = await adminFetch('/v1/founder/company', {
        method: 'PUT',
        body: JSON.stringify({
          name,
          tagline,
          description,
          websiteUrl: websiteUrl.trim() || undefined,
          domain: domain.trim() || undefined,
          city,
          logoDataUrl: logoDataUrl || undefined,
          requestVerification: runAutoVerify,
        }),
      });
      if (res.verification?.report) {
        setReport(res.verification.report);
        setEmailNote(res.verification.emailNote || null);
        if (res.verification.report.approved) {
          const extra =
            res.verification.autoPublishedListings > 0
              ? ` ${res.verification.autoPublishedListings} pending job posting(s) were also published live immediately!`
              : '';
          setMsg(
            `Auto-Verified (${res.verification.report.score}/100)! Your company passed website, DNS & public web background checks.${extra}`
          );
        } else {
          setError(res.verification.report.summary);
        }
      } else {
        setMsg('Company details saved.');
      }
      await load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
      setVerifying(false);
    }
  };

  const inviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await adminFetch('/v1/founder/company/invitations', {
        method: 'POST',
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      setInviteEmail('');
      setMsg('Team invitation link generated.');
      await load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell
      title="Company Profile & Automated Verification"
      subtitle="Verify your company once via automated live website, DNS, and public web background checks—then publish job & internship postings instantly."
      onRefresh={load}
      syncedAt={data?.syncedAt}
    >
      {error && (
        <div className="mb-4 p-4 rounded-2xl bg-[#A6412C]/10 border border-[#A6412C]/25 text-sm text-[#A6412C] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {msg && (
        <div className="mb-4 p-4 rounded-2xl ks-badge-lime text-sm font-semibold flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{msg}</span>
        </div>
      )}
      {emailNote && (
        <div className="mb-4 p-3.5 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs text-[var(--text-muted)] flex items-center gap-2">
          <Mail className="w-4 h-4 text-[#164C39] dark:text-[#DDF792] shrink-0" />
          <span>{emailNote}</span>
        </div>
      )}

      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-6">
            <div className="ks-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold">Organization Details</h2>
                <Badge status={data.company.verification_status} />
              </div>

              {/* Company Logo Upload (used automatically on generated Offer Letters) */}
              <div className="p-4 rounded-2xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] flex flex-wrap items-center gap-4">
                {logoDataUrl ? (
                  <img
                    src={logoDataUrl}
                    alt={`${name || 'Company'} logo`}
                    className="w-16 h-16 rounded-2xl object-contain bg-white p-1.5 border border-[var(--border-subtle)] shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-[#164C39] text-[#DDF792] font-display font-extrabold text-xl flex items-center justify-center shrink-0">
                    {(name || 'KS').slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="flex-1 min-w-[200px]">
                  <div className="text-xs font-bold">Company Logo (Used on Generated Offer Letters)</div>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    Upload your PNG, JPG, WebP, or SVG logo to stamp every generated offer letter with your official letterhead.
                  </p>
                  <label className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full ks-pill-surface text-xs font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" /> {logoDataUrl ? 'Replace Logo' : 'Upload Company Logo'}
                    <input type="file" accept="image/*" onChange={handleLogoPick} className="sr-only" />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">Company / College Name</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} className="w-full min-h-[44px] px-3.5 rounded-xl border bg-[#F8F6EF]/60 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Official Website URL</label>
                  <div className="relative">
                    <Globe className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-3.5" />
                    <input
                      value={websiteUrl}
                      onChange={(e) => setWebsiteUrl(e.target.value)}
                      placeholder="https://yourcompany.com"
                      className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border bg-[#F8F6EF]/60 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Official Domain</label>
                  <input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="yourcompany.com" className="w-full min-h-[44px] px-3.5 rounded-xl border bg-[#F8F6EF]/60 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">HQ City</label>
                  <input value={city} onChange={(e) => setCity(e.target.value)} className="w-full min-h-[44px] px-3.5 rounded-xl border bg-[#F8F6EF]/60 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">Tagline</label>
                  <input value={tagline} onChange={(e) => setTagline(e.target.value)} className="w-full min-h-[44px] px-3.5 rounded-xl border bg-[#F8F6EF]/60 text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">About Company</label>
                  <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full p-3.5 rounded-xl border bg-[#F8F6EF]/60 text-sm" />
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <button type="button" disabled={busy} onClick={() => saveCompany(false)} className="ks-btn-secondary">
                  <Save className="w-4 h-4" /> Save Changes
                </button>
                <button type="button" disabled={busy} onClick={() => saveCompany(true)} className="ks-btn-primary">
                  {verifying ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Running Live Website &amp; Web Search Check...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />{' '}
                      {data.company.verification_status === 'verified'
                        ? 'Re-Run Automated Background Check'
                        : 'Run Automated Background Check & Auto-Verify'}
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Automated Background Check Scorecard */}
            {report && (
              <div className="ks-card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#164C39] dark:text-[#DDF792] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" /> Automated Background Check Report
                    </div>
                    <h3 className="font-display text-lg font-bold mt-0.5">
                      Trust Score: {report.score} / 100 · {report.approved ? 'Auto-Approved ✓' : 'Needs Website Info'}
                    </h3>
                  </div>
                  {report.resolvedWebsite && (
                    <a
                      href={report.resolvedWebsite}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#164C39] dark:text-[#DDF792] hover:underline"
                    >
                      {report.resolvedDomain || report.resolvedWebsite} <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(report.checks || []).map((chk: any) => (
                    <div key={chk.key} className="p-3.5 rounded-2xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        <span className="flex items-center gap-1.5">
                          <span className={chk.passed ? 'text-[#164C39] dark:text-[#DDF792]' : 'text-[#A6412C]'}>
                            {chk.passed ? '✓' : '✕'}
                          </span>
                          {chk.label}
                        </span>
                        <span className="font-mono text-[#164C39] dark:text-[#DDF792]">
                          {chk.score}/{chk.maxScore}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">{chk.detail}</p>
                    </div>
                  ))}
                </div>

                {Array.isArray(report.webSearchResults) && report.webSearchResults.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Public Web Search Evidence
                    </div>
                    <div className="space-y-2">
                      {report.webSearchResults.map((w: any, idx: number) => (
                        <a
                          key={idx}
                          href={w.url}
                          target="_blank"
                          rel="noreferrer"
                          className="block p-3 rounded-xl bg-[var(--surface-muted)] hover:border-[#164C39]/40 border border-[var(--border-subtle)] transition-colors"
                        >
                          <div className="text-xs font-bold text-[#164C39] dark:text-[#DDF792] truncate">{w.title}</div>
                          {w.snippet && <p className="text-[11px] text-[var(--text-muted)] line-clamp-2 mt-0.5">{w.snippet}</p>}
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="ks-card p-6 space-y-4">
              <h2 className="font-display text-lg font-bold">Hiring Team ({data.members.length})</h2>
              <div className="space-y-2.5">
                {data.members.map((m: any) => (
                  <div key={m.id} className="flex items-center justify-between p-3 rounded-xl bg-[#F8F6EF]">
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate">{m.full_name}</div>
                      <div className="text-xs text-[#1C2720]/65 truncate">{m.email}</div>
                    </div>
                    <span className="text-xs font-bold uppercase text-[#164C39] bg-white px-2.5 py-1 rounded-full border shrink-0">
                      {m.role}
                    </span>
                  </div>
                ))}
              </div>

              <form onSubmit={inviteMember} className="pt-3 border-t border-[#1C2720]/10 space-y-2.5">
                <div className="text-xs font-bold text-[#164C39]">Invite Reviewer or Recruiter</div>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="teammate@yourstartup.in"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border bg-white text-sm"
                />
                <div className="flex gap-2">
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as any)}
                    className="min-h-[44px] px-3 rounded-xl border bg-white text-xs flex-1"
                  >
                    <option value="reviewer">Reviewer (notes &amp; scorecards)</option>
                    <option value="recruiter">Recruiter (full pipeline &amp; roles)</option>
                  </select>
                  <button type="submit" disabled={busy} className="ks-btn-primary text-xs">
                    <UserPlus className="w-4 h-4" /> Invite
                  </button>
                </div>
              </form>

              {data.invitations.length > 0 && (
                <div className="pt-3 border-t border-[#1C2720]/10 space-y-1.5">
                  <div className="text-[11px] font-bold uppercase text-[#1C2720]/55">Active Invite Codes</div>
                  {data.invitations.map((inv: any) => (
                    <div key={inv.id} className="text-xs flex items-center justify-between bg-[#F8F6EF] px-3 py-2 rounded-lg">
                      <span>{inv.email} ({inv.role})</span>
                      <code className="font-mono font-bold text-[#164C39]">{inv.invite_code}</code>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Feature #7: Free Live Startup Careers Page & Embeddable Widget */}
            {data.company?.slug && (
              <div className="ks-card p-6 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold">Free Startup Careers Page &amp; Widget</h2>
                  <span className="ks-badge-lime text-[10px] font-bold px-2.5 py-0.5 rounded-full">Live ATS</span>
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  Share your branded KaryaSprout Careers Page or paste this 1-line button snippet onto your company website:
                </p>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`${USER_PORTAL_URL}/startups/${data.company.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="ks-btn-primary text-xs min-h-[38px] px-4"
                  >
                    Open Public Careers Page <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => copyText('careers', `${USER_PORTAL_URL}/startups/${data.company.slug}`)}
                    className="ks-btn-secondary text-xs min-h-[38px] px-3.5"
                  >
                    {copiedKey === 'careers' ? 'Copied URL!' : 'Copy Page Link'}
                  </button>
                </div>
                <div className="p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span>Website Embed Snippet</span>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          'embed',
                          `<a href="${USER_PORTAL_URL}/startups/${data.company.slug}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:8px;padding:10px 18px;border-radius:999px;background:#164C39;color:#DDF792;font-weight:700;text-decoration:none;font-family:sans-serif;">🌱 We're Hiring on KaryaSprout →</a>`
                        )
                      }
                      className="text-[#164C39] dark:text-[#DDF792] underline"
                    >
                      {copiedKey === 'embed' ? 'Copied HTML!' : 'Copy HTML'}
                    </button>
                  </div>
                  <code className="block text-[10px] font-mono break-all text-[var(--text-muted)]">
                    {`<a href="${USER_PORTAL_URL}/startups/${data.company.slug}" target="_blank">We're Hiring on KaryaSprout →</a>`}
                  </code>
                </div>
              </div>
            )}

            {/* Feature #10: Partner Referral Tracker */}
            {referralData?.referralCode && (
              <div className="ks-card p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold">Partner Referral Link</h2>
                  <span className="ks-badge-lime text-xs font-bold px-2.5 py-0.5 rounded-full">
                    {referralData.totalReferred} Referred · {referralData.hiredCount} Hired
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  Invite other founders, students, or college cells with your live tracking link:
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 p-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-xs font-mono truncate">
                    {`${USER_PORTAL_URL}/?ref=${referralData.referralCode}`}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText('ref', `${USER_PORTAL_URL}/?ref=${referralData.referralCode}`)}
                    className="ks-btn-secondary text-xs min-h-[38px] px-3"
                  >
                    {copiedKey === 'ref' ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              </div>
            )}

            {data.verificationHistory?.length > 0 && (
              <div className="ks-card p-5 space-y-2">
                <h3 className="font-display text-sm font-bold">Automated Verification Audit Log</h3>
                {data.verificationHistory.map((h: any) => (
                  <div key={h.id} className="text-xs p-2.5 rounded-xl bg-[#F8F6EF] space-y-1">
                    <div className="flex items-center justify-between">
                      <Badge status={h.status} />
                      <span className="text-[#1C2720]/65">{formatIST(h.created_at)}</span>
                    </div>
                    {h.decision_reason && <p className="text-[11px] text-[var(--text-muted)]">{h.decision_reason}</p>}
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
