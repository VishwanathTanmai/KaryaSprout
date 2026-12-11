'use client';

import React, { useState } from 'react';
import {
  Inbox,
  Wand2,
  GitCommitHorizontal,
  Sparkles,
  CheckCircle2,
  Send,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';

export function MiniatureWorkspacePreview({
  onGetStarted,
}: {
  onGetStarted: () => void;
}) {
  const [tab, setTab] = useState<'inbox' | 'rewrite' | 'timeline'>('inbox');
  const [rewriteMode, setRewriteMode] = useState<'before' | 'after'>('after');
  const [stageIdx, setStageIdx] = useState(2);
  const [approvedReply, setApprovedReply] = useState(false);

  const stages = [
    { key: 'applied', label: 'Applied', note: 'Proof link + role prompt delivered with explicit sharing disclosure.' },
    { key: 'shortlisted', label: 'Shortlisted', note: 'Founder reviewed your shipped project & opened a direct thread.' },
    { key: 'interview', label: 'Interview', note: '25-min code walkthrough scheduled in IST — zero recruiter black holes.' },
    { key: 'offer', label: 'Offer Issued', note: 'Formal monthly stipend/CTC terms & response deadline synced live.' },
  ];

  return (
    <div className="w-full max-w-4xl mx-auto rounded-[24px] border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[0_24px_70px_rgba(28,39,32,0.12)] overflow-hidden text-left">
      {/* Window Chrome */}
      <div className="px-3 sm:px-4 py-2.5 sm:py-3 border-b border-[var(--border-subtle)] bg-[var(--surface-muted)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-[#E57368]" />
          <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-[#F2C96B]" />
          <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-[#6BC48B]" />
        </div>
        <div className="hidden sm:block px-3.5 py-1 rounded-full bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-muted)] truncate max-w-[260px]">
          app.karyasprout.in / interactive-preview
        </div>
        <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-semibold text-[#164C39] dark:text-[#DDF792] shrink-0">
          <span className="w-2 h-2 rounded-full bg-[#164C39] dark:bg-[#DDF792] animate-pulse" />
          Live UX Demo
        </span>
      </div>

      {/* Framed Miniature Workspace Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 md:min-h-[360px]">
        {/* Mini Sidebar */}
        <div className="md:col-span-3 border-b md:border-b-0 md:border-r border-[var(--border-subtle)] p-2 sm:p-3 bg-[var(--surface-muted)]/50 grid grid-cols-3 md:flex md:flex-col gap-1.5">
          {[
            { id: 'inbox', label: 'Founder Inbox', shortLabel: 'Inbox', icon: Inbox, badge: 'Live' },
            { id: 'rewrite', label: 'Pitch Rewrite', shortLabel: 'Pitch', icon: Wand2, badge: 'Try' },
            { id: 'timeline', label: 'Status Timeline', shortLabel: 'Timeline', icon: GitCommitHorizontal, badge: '4 steps' },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as any)}
                className={`flex items-center justify-center md:justify-between gap-1.5 px-2 sm:px-3 min-h-[38px] sm:min-h-[42px] rounded-xl text-[11px] sm:text-xs font-semibold transition-all min-w-0 ${
                  active
                    ? 'bg-[#164C39] text-white dark:bg-[#DDF792] dark:text-[#0E1511] shadow-xs'
                    : 'text-[var(--text-muted)] hover:bg-[var(--surface-card)] hover:text-[var(--text-ink)]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="sm:hidden truncate">{item.shortLabel}</span>
                  <span className="hidden sm:inline truncate">{item.label}</span>
                </span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full hidden md:inline shrink-0 ${
                    active ? 'bg-white/20 text-current' : 'bg-[var(--surface-card)] text-[var(--text-muted)]'
                  }`}
                >
                  {item.badge}
                </span>
              </button>
            );
          })}

          <div className="hidden md:block mt-auto pt-3 border-t border-[var(--border-subtle)]">
            <div className="p-3 rounded-xl bg-[#DDF792]/40 dark:bg-[#DDF792]/15 text-[11px] space-y-1">
              <div className="font-bold text-[#164C39] dark:text-[#DDF792] flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Human-in-the-loop
              </div>
              <p className="text-[var(--text-muted)] leading-snug">
                Nothing is sent without your explicit approval & sharing disclosure.
              </p>
            </div>
          </div>
        </div>

        {/* Interactive Stage Canvas */}
        <div className="md:col-span-9 p-3.5 sm:p-6 flex flex-col justify-between gap-3.5 sm:gap-4 min-w-0">
          {tab === 'inbox' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
                <div>
                  <div className="text-xs font-bold text-[#164C39] dark:text-[#DDF792]">
                    Direct Founder Thread · Verified Startup
                  </div>
                  <div className="font-display font-bold text-base">
                    Product Engineering Intern / Founding Engineer
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#DDF792] text-[#1C2720]">
                  Shortlisted
                </span>
              </div>

              <div className="space-y-2.5">
                <div className="max-w-[88%] rounded-2xl rounded-bl-sm p-3.5 bg-[var(--surface-muted)] text-xs leading-relaxed">
                  <div className="font-bold text-[#164C39] dark:text-[#DDF792] mb-1">Hiring Founder</div>
                  Checked out your live portfolio & GitHub repo from your proof card—really clean state sync and crisp UI. Would you be free for a 20-min build walkthrough this week?
                </div>

                {approvedReply ? (
                  <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm p-3.5 bg-[#164C39] text-white text-xs leading-relaxed">
                    <div className="font-bold text-[#DDF792] mb-1">You · Sent & synced</div>
                    Thank you! Thursday 4:00 PM IST works great—looking forward to walking through the architecture and live demo.
                  </div>
                ) : (
                  <div className="p-3.5 rounded-2xl border border-dashed border-[#164C39]/40 bg-[#DDF792]/20 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] sm:text-[11px] font-bold text-[#164C39] dark:text-[#DDF792]">
                      <span className="inline-flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" /> Draft reply awaiting approval
                      </span>
                      <span>Human-in-the-loop</span>
                    </div>
                    <p className="text-xs text-[var(--text-ink)] leading-relaxed">
                      “Thank you! Thursday 4:00 PM IST works great—looking forward to walking through the architecture and live demo.”
                    </p>
                    <button
                      type="button"
                      onClick={() => setApprovedReply(true)}
                      className="ks-btn-primary !min-h-[38px] px-4 py-1.5 text-xs"
                    >
                      <Send className="w-3.5 h-3.5 shrink-0" /> Approve &amp; Send
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'rewrite' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#164C39] dark:text-[#DDF792]">Proof-First Pitch Comparison</div>
                  <div className="font-display font-bold text-base">Why founders reply 4x faster on KaryaSprout</div>
                </div>
                <div className="inline-flex p-1 rounded-full bg-[var(--surface-muted)] border border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => setRewriteMode('before')}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                      rewriteMode === 'before' ? 'bg-[var(--surface-card)] text-[#A6412C]' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    Generic Apply
                  </button>
                  <button
                    type="button"
                    onClick={() => setRewriteMode('after')}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                      rewriteMode === 'after' ? 'bg-[#164C39] text-white' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    KaryaSprout Pitch
                  </button>
                </div>
              </div>

              {rewriteMode === 'before' ? (
                <div className="p-4 rounded-2xl bg-[#A6412C]/8 border border-[#A6412C]/25 space-y-2 text-xs">
                  <div className="font-bold text-[#A6412C]">Typical Job Portal Application (Ignored)</div>
                  <p className="text-[var(--text-ink)] leading-relaxed italic">
                    “Dear Sir/Madam, I am a hardworking student looking for an opportunity to learn and grow in your esteemed organization. Please find attached my resume.”
                  </p>
                  <div className="text-[11px] text-[#A6412C]">
                    ✗ No shipped work · ✗ No portfolio or LinkedIn · ✗ Buried in 500 identical PDFs
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-[#DDF792]/30 dark:bg-[#164C39]/25 border border-[#164C39]/30 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#164C39] dark:text-[#DDF792] inline-flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" /> Proof-Backed Builder Intro
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#164C39] text-[#DDF792] font-bold text-[10px]">
                      Readiness 92/100
                    </span>
                  </div>
                  <p className="text-[var(--text-ink)] leading-relaxed">
                    “Built a live telemetry dashboard in Next.js + PostgreSQL handling 18 real-time sensor streams under 380ms latency. Attached my live demo, GitHub repo, LinkedIn, and tailored answer to your role prompt.”
                  </p>
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--surface-card)] border border-[var(--border-subtle)] font-semibold">
                      ✓ Verified Portfolio
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--surface-card)] border border-[var(--border-subtle)] font-semibold">
                      ✓ LinkedIn Linked
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--surface-card)] border border-[var(--border-subtle)] font-semibold">
                      ✓ Resume Scored
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'timeline' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-bold text-[#164C39] dark:text-[#DDF792]">Shared Live Status Timeline</div>
                <div className="font-display font-bold text-base">Click any stage to see how both sides stay synced</div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {stages.map((st, idx) => (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => setStageIdx(idx)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      idx === stageIdx
                        ? 'bg-[#164C39] text-white border-[#164C39]'
                        : idx < stageIdx
                        ? 'bg-[#DDF792]/40 border-[#164C39]/25 text-[#1C2720]'
                        : 'bg-[var(--surface-muted)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    <div className="text-[10px] font-mono opacity-75">STEP 0{idx + 1}</div>
                    <div className="font-display font-bold text-xs mt-0.5">{st.label}</div>
                  </button>
                ))}
              </div>

              <div className="p-4 rounded-2xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-xs space-y-1">
                <div className="font-bold text-[#164C39] dark:text-[#DDF792]">
                  Stage: {stages[stageIdx].label}
                </div>
                <p className="text-[var(--text-ink)] leading-relaxed">{stages[stageIdx].note}</p>
              </div>
            </div>
          )}

          {/* Bottom interactive CTA strip */}
          <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[var(--text-muted)]">
              Ready to try it with your real resume, LinkedIn & portfolio?
            </span>
            <button type="button" onClick={onGetStarted} className="ks-btn-lime min-h-[38px] px-4 py-1.5 text-xs">
              Start Free Now <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

