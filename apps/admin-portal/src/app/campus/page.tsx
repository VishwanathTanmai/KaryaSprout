'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { GraduationCap, Plus, ShieldCheck, Users } from 'lucide-react';
import { adminFetch, formatINR } from '@/lib/api';
import { useAdminAuth } from '@/components/AdminAuthProvider';
import { AdminShell, Badge } from '@/components/AdminShell';

export default function CampusPartnerPage() {
  const { actor } = useAdminAuth();
  const [data, setData] = useState<any>(null);
  const [cohortName, setCohortName] = useState('');
  const [gradYear, setGradYear] = useState(2027);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!actor) return;
    setError(null);
    try {
      const res = await adminFetch('/v1/campus/overview');
      setData(res);
    } catch (err: any) {
      setError(err.message);
    }
  }, [actor]);

  useEffect(() => {
    load();
  }, [load]);

  const createCohort = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cohortName.trim()) return;
    setBusy(true);
    try {
      await adminFetch('/v1/campus/cohorts', {
        method: 'POST',
        body: JSON.stringify({ name: cohortName.trim(), graduationYear: Number(gradYear) }),
      });
      setCohortName('');
      await load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell
      title="College & Campus Partner Workspace"
      subtitle="Verified student cohorts, approved startup partner roles, and consented aggregate outcomes."
      onRefresh={load}
      syncedAt={data?.syncedAt}
    >
      {error && <div className="mb-4 p-4 rounded-2xl bg-[#A6412C]/10 text-sm text-[#A6412C]">{error}</div>}

      {data && !data.college && (
        <div className="ks-card p-10 text-center text-sm text-[#1C2720]/70">
          No college campus workspace is registered yet. Sign up as a College / Campus Coordinator to create your campus cohorts.
        </div>
      )}

      {data && data.college && (
        <div className="space-y-6">
          {/* Campus Banner & Aggregate KPIs */}
          <div className="ks-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#164C39] text-[#DDF792] flex items-center justify-center">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-xl font-bold">{data.college.name}</h2>
                  <Badge status={data.college.verification_status} />
                </div>
                <p className="text-xs text-[#1C2720]/70 mt-0.5">
                  Domain: {data.college.domain} · {data.college.city} · Free Unlimited Campus Access
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="text-center px-3 py-2 rounded-xl bg-[#F8F6EF]">
                <div className="font-display text-xl font-bold text-[#164C39]">
                  {data.aggregatedOutcomes?.opted_in_students ?? 0}
                </div>
                <div className="text-[11px] text-[#1C2720]/65">Consented Builders</div>
              </div>
              <div className="text-center px-3 py-2 rounded-xl bg-[#F8F6EF]">
                <div className="font-display text-xl font-bold text-[#164C39]">
                  {data.aggregatedOutcomes?.shortlisted_or_beyond ?? 0}
                </div>
                <div className="text-[11px] text-[#1C2720]/65">Shortlisted+</div>
              </div>
              <div className="text-center px-3 py-2 rounded-xl bg-[#DDF792]/50">
                <div className="font-display text-xl font-bold text-[#164C39]">
                  {data.aggregatedOutcomes?.offers_received ?? 0}
                </div>
                <div className="text-[11px] text-[#1C2720]/75">Offers</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Verified Cohorts */}
            <div className="lg:col-span-5 ks-card p-6 space-y-4">
              <h3 className="font-display text-lg font-bold flex items-center gap-2">
                <Users className="w-4 h-4 text-[#164C39]" /> Verified Cohort Invitations
              </h3>
              <div className="space-y-2.5">
                {(data.cohorts || []).map((c: any) => (
                  <div key={c.id} className="p-3.5 rounded-xl bg-[#F8F6EF] flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold">{c.name}</div>
                      <div className="text-xs text-[#1C2720]/65">
                        Class of {c.graduation_year} · {c.verified_student_count} verified students
                      </div>
                    </div>
                    <code className="text-xs font-mono font-bold bg-white px-2.5 py-1 rounded-lg border text-[#164C39]">
                      {c.invite_code}
                    </code>
                  </div>
                ))}
              </div>

              <form onSubmit={createCohort} className="pt-3 border-t border-[#1C2720]/10 space-y-2.5">
                <div className="text-xs font-bold text-[#164C39]">Create Cohort Invite Code</div>
                <input
                  value={cohortName}
                  onChange={(e) => setCohortName(e.target.value)}
                  placeholder="e.g., B.Tech CSE Summer 2027 Cohort"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border bg-white text-sm"
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={gradYear}
                    onChange={(e) => setGradYear(Number(e.target.value))}
                    className="w-28 min-h-[44px] px-3 rounded-xl border bg-white text-sm"
                  />
                  <button type="submit" disabled={busy} className="ks-btn-primary flex-1 text-xs">
                    <Plus className="w-4 h-4" /> Generate Cohort
                  </button>
                </div>
              </form>
            </div>

            {/* Approved Partner Roles & Consented Outcomes */}
            <div className="lg:col-span-7 space-y-5">
              <div className="ks-card p-6 space-y-3">
                <h3 className="font-display text-lg font-bold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#164C39]" /> Approved Partner Startup Roles
                </h3>
                <div className="space-y-2">
                  {(data.approvedPartnerRoles || []).map((r: any) => (
                    <div key={r.id} className="p-3.5 rounded-xl bg-[#F8F6EF] flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold">{r.title}</div>
                        <div className="text-xs text-[#1C2720]/65 capitalize">
                          {r.startup_name} · {r.work_mode} · {r.city}
                        </div>
                      </div>
                      <span className="font-display font-bold text-xs text-[#164C39]">
                        {formatINR(r.stipend_paise, '/mo')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="ks-card p-6 space-y-3">
                <div>
                  <h3 className="font-display text-lg font-bold">Consented Student Outcomes</h3>
                  <p className="text-xs text-[#1C2720]/65">
                    Only students who explicitly enabled campus data sharing in their Profile appear below.
                  </p>
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8F6EF] border-b border-[#1C2720]/10">
                    <tr>
                      <th className="p-3 font-bold">Student</th>
                      <th className="p-3 font-bold">College / Batch</th>
                      <th className="p-3 font-bold">Applications</th>
                      <th className="p-3 font-bold">Latest Stage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1C2720]/10">
                    {(data.consentedStudentSummaries || []).map((s: any, i: number) => (
                      <tr key={i}>
                        <td className="p-3 font-semibold">{s.full_name}</td>
                        <td className="p-3">{s.college_name} · {s.graduation_year}</td>
                        <td className="p-3">{s.application_count}</td>
                        <td className="p-3">{s.latest_stage ? <Badge status={s.latest_stage} /> : 'Exploring'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}

