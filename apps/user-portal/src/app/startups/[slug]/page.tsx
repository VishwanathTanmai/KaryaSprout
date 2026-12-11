'use client';

import React, { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { ArrowLeft, Globe, MapPin, Users, CalendarClock, Flag, Sprout } from 'lucide-react';
import { apiFetch, formatINR, formatIST } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { StatusBadge, SkeletonList, RetryState } from '@/components/UiPrimitives';

export default function StartupProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const { actor, openAuthModal } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportDetails, setReportDetails] = useState('');
  const [reportSent, setReportSent] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/v1/startups/${slug}`);
      setData(res);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [slug]);

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor) return openAuthModal();
    await apiFetch('/v1/reports', {
      method: 'POST',
      body: JSON.stringify({
        targetType: 'organization',
        targetId: data.startup.id,
        category: 'fake_company',
        details: reportDetails,
      }),
    });
    setReportSent(true);
    setReportDetails('');
  };

  return (
    <div className="min-h-screen bg-[#F8F6EF] pb-16">
      <header className="bg-white border-b border-[#1C2720]/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#164C39]">
            <ArrowLeft className="w-4 h-4" /> Back to KaryaSprout
          </Link>
          <span className="inline-flex items-center gap-1.5 font-display font-bold">
            <Sprout className="w-5 h-5 text-[#164C39]" /> karyasprout
          </span>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        {loading ? (
          <SkeletonList count={3} />
        ) : error || !data?.startup ? (
          <RetryState message={error || 'Startup not found'} onRetry={load} />
        ) : (
          <>
            <div className="ks-card p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  {data.startup.logo_data_url && (
                    <img
                      src={data.startup.logo_data_url}
                      alt={`${data.startup.name} logo`}
                      className="w-16 h-16 rounded-2xl object-contain bg-white border border-[var(--border-subtle)] p-1.5 shrink-0 shadow-xs"
                    />
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <StatusBadge status={data.startup.verification_status} />
                      <span className="text-xs font-semibold text-[var(--text-muted)]">{data.startup.stage}</span>
                      {data.startup.avg_response_hours !== null && Number(data.startup.avg_response_hours) <= 24 && (
                        <span className="ks-badge-lime text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                          ⚡ Fast Responder ({data.startup.avg_response_hours}h avg reply)
                        </span>
                      )}
                    </div>
                    <h1 className="font-display text-3xl font-bold">{data.startup.name}</h1>
                    <p className="text-base text-[var(--text-muted)] mt-1">{data.startup.tagline}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setReportOpen(!reportOpen)}
                  className="text-xs text-[#A6412C] hover:underline inline-flex items-center gap-1"
                >
                  <Flag className="w-3.5 h-3.5" /> Report startup
                </button>
              </div>

              <p className="text-sm text-[#1C2720]/80 mt-5 leading-relaxed">{data.startup.description}</p>

              <div className="flex flex-wrap gap-4 mt-5 pt-4 border-t border-[#1C2720]/10 text-xs text-[#1C2720]/70">
                <span className="inline-flex items-center gap-1.5"><MapPin className="w-4 h-4 text-[#164C39]" /> {data.startup.city}</span>
                <span className="inline-flex items-center gap-1.5"><Users className="w-4 h-4 text-[#164C39]" /> {data.startup.team_size} people</span>
                {data.startup.website_url && (
                  <a href={data.startup.website_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[#164C39] font-semibold hover:underline">
                    <Globe className="w-4 h-4" /> {data.startup.domain}
                  </a>
                )}
              </div>

              {reportOpen && (
                <form onSubmit={submitReport} className="mt-4 p-4 rounded-2xl bg-[#A6412C]/5 border border-[#A6412C]/20 space-y-2">
                  <div className="text-xs font-bold text-[#A6412C]">Report this organization to KaryaSprout Staff</div>
                  <textarea
                    required
                    minLength={10}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Share evidence or concern..."
                    className="w-full p-2.5 rounded-xl border text-xs bg-white"
                  />
                  <button type="submit" className="ks-btn-danger text-xs">Submit Report</button>
                  {reportSent && <p className="text-xs text-[#164C39] font-semibold">Report received by Trust & Safety.</p>}
                </form>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-4">
                <h2 className="font-display text-xl font-bold">Open Roles ({data.roles.length})</h2>
                {data.roles.map((r: any) => (
                  <Link key={r.id} href={`/internships/${r.slug}`} className="ks-card p-5 block hover:border-[#164C39]/50 transition-all">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display font-bold text-lg">{r.title}</h3>
                        <p className="text-xs text-[#1C2720]/65 mt-1 capitalize">
                          {r.work_mode} · {r.city} · {r.duration_weeks} wks · {r.workload_hours_per_week} hrs/wk
                        </p>
                      </div>
                      <span className="font-display font-bold text-sm text-[#164C39]">{formatINR(r.stipend_paise)}</span>
                    </div>
                  </Link>
                ))}
              </div>

              <div className="lg:col-span-5 space-y-4">
                <div className="ks-card p-5">
                  <h2 className="font-display text-lg font-bold mb-3">Team</h2>
                  <div className="space-y-3">
                    {data.team.map((m: any) => (
                      <div key={m.id} className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#164C39] text-[#DDF792] text-xs font-bold flex items-center justify-center">
                          {m.avatar_initials}
                        </div>
                        <div>
                          <div className="text-sm font-bold">{m.full_name}</div>
                          <div className="text-xs text-[#1C2720]/65">{m.headline}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="ks-card p-5">
                  <h2 className="font-display text-lg font-bold mb-3 flex items-center gap-2">
                    <CalendarClock className="w-4 h-4 text-[#164C39]" /> Founder Office Hours
                  </h2>
                  {data.officeHours.length === 0 ? (
                    <p className="text-xs text-[#1C2720]/65">No sessions scheduled this week.</p>
                  ) : (
                    <div className="space-y-3">
                      {data.officeHours.map((oh: any) => (
                        <div key={oh.id} className="p-3 rounded-xl bg-[#F8F6EF]">
                          <div className="text-xs font-bold text-[#164C39]">{formatIST(oh.scheduled_at)}</div>
                          <div className="text-sm font-bold mt-0.5">{oh.title}</div>
                          <Link href="/student/office-hours" className="text-xs font-semibold text-[#164C39] hover:underline mt-1 inline-block">
                            RSVP ({oh.rsvp_count}/{oh.capacity}) →
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

