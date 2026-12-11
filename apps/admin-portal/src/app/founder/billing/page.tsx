'use client';

import React from 'react';
import Link from 'next/link';
import { Sparkles, CheckCircle2, ArrowRight } from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';

export default function FounderBillingPage() {
  return (
    <AdminShell
      title="Unlimited Free Partner Access"
      subtitle="All hiring features, roles, team seats, and automations are currently unlocked with zero pricing restrictions."
    >
      <div className="ks-card p-8 max-w-2xl space-y-5">
        <div className="inline-flex items-center gap-2 ks-badge-lime px-3.5 py-1.5 rounded-full text-xs font-bold">
          <Sparkles className="w-4 h-4" /> Free Unlimited Mode Active
        </div>
        <h2 className="font-display text-2xl font-bold">Everything is unlocked — zero limits right now.</h2>
        <p className="text-sm text-[var(--text-muted)] leading-relaxed">
          Pricing plans and tier limits are currently disabled across KaryaSprout so startups, colleges, and young talent can collaborate freely without caps.
        </p>
        <ul className="space-y-2.5 text-sm">
          {[
            'Unlimited active internship & startup job postings',
            'Unlimited hiring team & reviewer seats',
            'Unlimited direct talent invites, posts, reactions, reposts & live chats',
            'Full access to automations, interview slot picker, funnel analytics & digital e-sign offers',
          ].map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#164C39] dark:text-[#DDF792] shrink-0 mt-0.5" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <div className="pt-2 flex flex-wrap gap-3">
          <Link href="/founder/roles" className="ks-btn-primary text-xs">
            Post Unlimited Roles <ArrowRight className="w-4 h-4" />
          </Link>
          <Link href="/founder/company" className="ks-btn-secondary text-xs">
            Invite Unlimited Team Seats
          </Link>
        </div>
      </div>
    </AdminShell>
  );
}
