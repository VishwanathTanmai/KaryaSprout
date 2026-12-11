'use client';

import React from 'react';
import { RefreshCw, AlertTriangle, Inbox } from 'lucide-react';
import { formatTimeAgo } from '@/lib/api';

const STAGE_STYLES: Record<string, { label: string; cls: string }> = {
  applied: { label: 'Applied', cls: 'bg-[#F8F6EF] text-[#1C2720] border-[#1C2720]/20' },
  shortlisted: { label: 'Shortlisted', cls: 'bg-[#DDF792] text-[#1C2720] border-[#164C39]/25' },
  interview: { label: 'Interview', cls: 'bg-[#164C39]/10 text-[#164C39] border-[#164C39]/30' },
  offer: { label: 'Offer Issued', cls: 'bg-[#164C39] text-white border-[#164C39]' },
  accepted: { label: 'Offer Accepted', cls: 'bg-[#164C39] text-[#DDF792] border-[#164C39]' },
  declined: { label: 'Offer Declined', cls: 'bg-[#A6412C]/10 text-[#A6412C] border-[#A6412C]/30' },
  withdrawn: { label: 'Withdrawn', cls: 'bg-neutral-100 text-neutral-600 border-neutral-300' },
  closed: { label: 'Closed', cls: 'bg-neutral-100 text-neutral-600 border-neutral-300' },
  verified: { label: 'Verified Startup', cls: 'bg-[#DDF792]/70 text-[#164C39] border-[#164C39]/25' },
  published: { label: 'Live Role', cls: 'bg-[#164C39]/10 text-[#164C39] border-[#164C39]/20' },
};

export function StatusBadge({ status }: { status: string }) {
  const cfg = STAGE_STYLES[status] || {
    label: status.replace(/_/g, ' '),
    cls: 'bg-neutral-100 text-[#1C2720] border-neutral-200',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${cfg.cls}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" aria-hidden="true" />
      {cfg.label}
    </span>
  );
}

export function SyncIndicator({
  syncedAt,
  live,
  onRefresh,
}: {
  syncedAt?: string | null;
  live?: boolean;
  onRefresh?: () => void;
}) {
  return (
    <div className="inline-flex items-center gap-2 text-xs text-[#1C2720]/65">
      <span
        className={`w-2 h-2 rounded-full ${live ? 'bg-[#164C39]' : 'bg-amber-500'}`}
        title={live ? 'Live updates connected' : 'Polling / reconnecting'}
      />
      <span>{live ? 'Live' : 'Synced'} · {formatTimeAgo(syncedAt)}</span>
      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-full hover:bg-[#1C2720]/5 text-[#164C39] font-medium"
          aria-label="Refresh data"
        >
          <RefreshCw className="w-3 h-3" />
          Sync
        </button>
      )}
    </div>
  );
}

export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="ks-card p-5 animate-pulse">
          <div className="h-4 w-2/5 bg-[#1C2720]/10 rounded mb-3" />
          <div className="h-3 w-4/5 bg-[#1C2720]/8 rounded mb-2" />
          <div className="h-3 w-3/5 bg-[#1C2720]/8 rounded" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="ks-card p-8 text-center flex flex-col items-center justify-center">
      <div className="w-12 h-12 rounded-2xl bg-[#F8F6EF] flex items-center justify-center text-[#164C39] mb-3">
        <Inbox className="w-6 h-6" />
      </div>
      <h3 className="font-display text-lg font-semibold text-[#1C2720]">{title}</h3>
      <p className="text-sm text-[#1C2720]/70 max-w-md mt-1">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function RetryState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="ks-card p-6 border-[#A6412C]/30 bg-[#A6412C]/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-[#A6412C] shrink-0 mt-0.5" />
        <div>
          <h3 className="font-semibold text-sm text-[#A6412C]">Unable to load data</h3>
          <p className="text-sm text-[#1C2720]/80 mt-0.5">{message}</p>
        </div>
      </div>
      <button type="button" onClick={onRetry} className="ks-btn-secondary shrink-0">
        <RefreshCw className="w-4 h-4" />
        Retry
      </button>
    </div>
  );
}

