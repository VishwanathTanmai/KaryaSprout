'use client';

import React, { useEffect, useState, use } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ShieldCheck,
  MapPin,
  Clock,
  Calendar,
  Bookmark,
  Flag,
  CheckCircle2,
  Sprout,
} from 'lucide-react';
import { apiFetch, formatINR, formatIST } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { StatusBadge, SkeletonList, RetryState } from '@/components/UiPrimitives';
import { ApplyDrawer } from '@/components/ApplyDrawer';

export default function InternshipDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const { actor, openAuthModal } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [applyOpen, setApplyOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportCategory, setReportCategory] = useState('fee_requested');
  const [reportDetails, setReportDetails] = useState('');
  const [reportMsg, setReportMsg] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/v1/internships/${slug}`);
      setData(res);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [slug, actor?.id]);

  const toggleSave = async () => {
    if (!actor) return openAuthModal();
    if (!data?.internship) return;
    if (data.isSaved) {
      await apiFetch(`/v1/student/saved/${data.internship.id}`, { method: 'DELETE' });
    } else {
      await apiFetch(`/v1/student/saved/${data.internship.id}`, { method: 'POST' });
    }
    load();
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor) return openAuthModal();
    await apiFetch('/v1/reports', {
      method: 'POST',
      body: JSON.stringify({
        targetType: 'listing',
        targetId: data.internship.id,
        category: reportCategory,
        details: reportDetails,
      }),
    });
    setReportMsg('Report filed with KaryaSprout Trust & Safety. Thank you for keeping the marketplace clean.');
    setReportDetails('');
  };

  const role = data?.internship;

  return (
    <div className="min-h-screen bg-[#F8F6EF] pb-24">
      <header className="bg-white border-b border-[#1C2720]/10 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between">
          <Link href="/student/discover" className="inline-flex items-center gap-2 text-sm font-semibold text-[#164C39]">
            <ArrowLeft className="w-4 h-4" />
            Back to roles
          </Link>
          <Link href="/" className="inline-flex items-center gap-2 font-display font-bold text-lg">
            <Sprout className="w-5 h-5 text-[#164C39]" /> karyasprout
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-8 py-8">
        {loading ? (
          <SkeletonList count={3} />
        ) : error || !role ? (
          <RetryState message={error || 'Role not found'} onRetry={load} />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-5">
              <div className="ks-card p-6 sm:p-8">
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <Link href={`/startups/${role.startup_slug}`} className="text-sm font-bold text-[#164C39] hover:underline">
                    {role.startup_name}
                  </Link>
                  <StatusBadge status={role.verification_status} />
                  <StatusBadge status={role.status} />
                </div>

                <h1 className="font-display text-3xl font-bold text-[#1C2720]">{role.title}</h1>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 p-4 rounded-2xl bg-[#F8F6EF]">
                  <div>
                    <div className="text-[11px] uppercase font-bold text-[#1C2720]/55">Monthly Stipend</div>
                    <div className="font-display font-bold text-base text-[#164C39] mt-0.5">
                      {formatINR(role.stipend_paise)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase font-bold text-[#1C2720]/55">Mode & City</div>
                    <div className="font-semibold text-sm mt-0.5 capitalize">
                      {role.work_mode} · {role.city}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase font-bold text-[#1C2720]/55">Workload</div>
                    <div className="font-semibold text-sm mt-0.5">
                      {role.workload_hours_per_week} hrs/wk · {role.duration_weeks} wks
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase font-bold text-[#1C2720]/55">Apply By (IST)</div>
                    <div className="font-semibold text-xs mt-1">{formatIST(role.deadline_at)}</div>
                  </div>
                </div>

                {role.stipend_paise === 0 && role.unpaid_disclosure && (
                  <div className="mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900">
                    <strong>Unpaid Role Disclosure:</strong> {role.unpaid_disclosure}
                  </div>
                )}

                <div className="mt-6 space-y-5">
                  <div>
                    <h2 className="font-display text-lg font-bold">Role Mission</h2>
                    <p className="text-sm text-[#1C2720]/80 mt-1.5 leading-relaxed">{role.mission}</p>
                  </div>

                  <div>
                    <h2 className="font-display text-lg font-bold">Expected Deliverables</h2>
                    <p className="text-sm text-[#1C2720]/80 mt-1.5 leading-relaxed whitespace-pre-line">
                      {role.expected_deliverables}
                    </p>
                  </div>

                  <div>
                    <h2 className="font-display text-lg font-bold">Eligibility</h2>
                    <p className="text-sm text-[#1C2720]/80 mt-1.5">{role.eligibility}</p>
                  </div>

                  <div>
                    <h2 className="font-display text-lg font-bold">Skills & Tools</h2>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {(role.skills || []).map((s: string) => (
                        <span
                          key={s}
                          className="px-3 py-1 rounded-full text-xs font-semibold bg-[#F8F6EF] border border-[#1C2720]/10"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#DDF792]/35 border border-[#164C39]/20">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#164C39]">Application Prompt</div>
                    <p className="text-sm font-medium text-[#1C2720] mt-1">“{role.prompt_question}”</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Contextual Sidebar */}
            <div className="lg:col-span-4 space-y-4">
              <div className="ks-card p-6 space-y-4 sticky top-24">
                {data.existingApplication ? (
                  <div className="p-4 rounded-2xl bg-[#DDF792]/40 border border-[#164C39]/25 space-y-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#164C39]">
                      <CheckCircle2 className="w-4 h-4" /> Already Applied
                    </div>
                    <div className="text-xs text-[#1C2720]/80">
                      Current stage: <StatusBadge status={data.existingApplication.stage} />
                    </div>
                    <Link href="/student/applications" className="ks-btn-primary w-full mt-2">
                      View Shared Timeline
                    </Link>
                  </div>
                ) : (
                  <button type="button" onClick={() => setApplyOpen(true)} className="ks-btn-primary w-full">
                    Apply with Proof of Work
                  </button>
                )}

                <button type="button" onClick={toggleSave} className="ks-btn-secondary w-full">
                  <Bookmark className="w-4 h-4" />
                  {data.isSaved ? 'Saved to Shortlist' : 'Save Role'}
                </button>

                <div className="pt-4 border-t border-[#1C2720]/10 space-y-2 text-xs text-[#1C2720]/75">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#164C39]" />
                    Starts: {formatIST(role.starts_at)}
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-[#164C39]" />
                    {role.city} ({role.work_mode})
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#164C39]" />
                    {role.workload_hours_per_week} hrs/week · {role.duration_weeks} weeks
                  </div>
                </div>

                <div className="pt-4 border-t border-[#1C2720]/10">
                  <div className="text-xs font-bold uppercase text-[#1C2720]/55 mb-2">Hiring Founder</div>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#164C39] text-[#DDF792] font-bold flex items-center justify-center text-sm">
                      {role.founder_initials || 'F'}
                    </div>
                    <div>
                      <div className="text-sm font-bold">{role.founder_name}</div>
                      <div className="text-xs text-[#1C2720]/65">{role.founder_headline}</div>
                    </div>
                  </div>
                  <Link
                    href={`/startups/${role.startup_slug}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#164C39] mt-3 hover:underline"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" /> View {role.startup_name} profile →
                  </Link>
                </div>

                <button
                  type="button"
                  onClick={() => setReportOpen(!reportOpen)}
                  className="text-xs text-[#A6412C] hover:underline inline-flex items-center gap-1 pt-2"
                >
                  <Flag className="w-3.5 h-3.5" /> Report listing
                </button>

                {reportOpen && (
                  <form onSubmit={submitReport} className="p-3 rounded-xl bg-[#A6412C]/5 border border-[#A6412C]/20 space-y-2">
                    <select
                      value={reportCategory}
                      onChange={(e) => setReportCategory(e.target.value)}
                      className="w-full min-h-[40px] px-2 rounded-lg border text-xs bg-white"
                    >
                      <option value="fee_requested">Requested applicant fee / deposit</option>
                      <option value="misleading_stipend">Misleading stipend or hours</option>
                      <option value="fake_company">Unverified / fake company</option>
                      <option value="other">Other safety issue</option>
                    </select>
                    <textarea
                      required
                      minLength={10}
                      rows={3}
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      placeholder="Describe what happened..."
                      className="w-full p-2 rounded-lg border text-xs bg-white"
                    />
                    <button type="submit" className="ks-btn-danger w-full text-xs">
                      Submit Report to Staff
                    </button>
                    {reportMsg && <p className="text-xs text-[#164C39] font-medium">{reportMsg}</p>}
                  </form>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Sticky Mobile Apply CTA */}
      {role && !data?.existingApplication && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 bg-white border-t border-[#1C2720]/10 p-3 z-30 flex items-center justify-between gap-3">
          <div>
            <div className="font-display font-bold text-sm text-[#164C39]">{formatINR(role.stipend_paise)}</div>
            <div className="text-xs text-[#1C2720]/65 truncate max-w-[180px]">{role.title}</div>
          </div>
          <button type="button" onClick={() => setApplyOpen(true)} className="ks-btn-primary">
            Apply Now
          </button>
        </div>
      )}

      <ApplyDrawer listing={role} open={applyOpen} onClose={() => setApplyOpen(false)} onApplied={() => load()} />
    </div>
  );
}

