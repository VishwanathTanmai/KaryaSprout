'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Send, ShieldAlert, Ban, Video, ExternalLink, Calendar, Copy, Check } from 'lucide-react';
import { apiFetch, formatIST } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { StudentShell } from '@/components/StudentShell';
import { StatusBadge, SyncIndicator, SkeletonList, EmptyState, RetryState } from '@/components/UiPrimitives';

function renderMessageWithLinks(body: string, mine: boolean) {
  const urlRegex = /(https?:\/\/[^\s]+)/gi;
  const parts = body.split(urlRegex);
  return parts.map((part, idx) =>
    /^https?:\/\//i.test(part) ? (
      <a
        key={idx}
        href={part}
        target="_blank"
        rel="noreferrer"
        className={`underline font-semibold break-all ${
          mine ? 'text-[#DDF792] hover:text-white' : 'text-[#164C39] dark:text-[#DDF792]'
        }`}
      >
        {part}
      </a>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

function parseMeetingInvite(body: string) {
  if (!body.includes('INTERVIEW MEETING INVITE')) return null;
  const lines = body.split('\n');
  const getVal = (prefix: string) =>
    lines.find((l) => l.startsWith(prefix))?.slice(prefix.length).trim() || '';
  const rawLink = getVal('Meeting Link:');
  const linkMatch = rawLink.match(/https?:\/\/[^\s]+/i);
  return {
    role: getVal('Role:'),
    when: getVal('When:'),
    agenda: getVal('Agenda:'),
    rawLocation: rawLink,
    url: linkMatch ? linkMatch[0] : '',
  };
}

export default function StudentInboxPage() {
  const { actor, realtimeConnected, lastEvent } = useAuth();
  const [conversations, setConversations] = useState<any[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [activeConv, setActiveConv] = useState<any>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadConversations = useCallback(async () => {
    if (!actor) return;
    setError(null);
    try {
      const res = await apiFetch<{ conversations: any[]; syncedAt: string }>('/v1/conversations');
      setConversations(res.conversations || []);
      setSyncedAt(res.syncedAt);
      setActiveId((prev) => prev || res.conversations?.[0]?.id || null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [actor]);

  const loadMessages = useCallback(async (convId: string) => {
    try {
      const res = await apiFetch<{ conversation: any; messages: any[]; syncedAt: string }>(
        `/v1/conversations/${convId}/messages`
      );
      setActiveConv(res.conversation);
      setMessages(res.messages || []);
      setSyncedAt(res.syncedAt);
    } catch {
      // handled
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (activeId) loadMessages(activeId);
  }, [activeId, loadMessages]);

  // Live SSE auto-update on new messages & interview invites!
  useEffect(() => {
    if (!lastEvent) return;
    if (lastEvent.aggregateType === 'conversation' || lastEvent.aggregateType === 'application') {
      loadConversations();
      if (activeId) {
        loadMessages(activeId);
      }
    }
  }, [lastEvent, activeId, loadConversations, loadMessages]);

  // Lightweight 2.5s active-chat live sync + Feature #9 Live Online/Typing Presence
  const [presenceOthers, setPresenceOthers] = useState<Array<{ fullName: string; online: boolean; typing: boolean }>>([]);

  useEffect(() => {
    if (!actor || !activeId) {
      setPresenceOthers([]);
      return;
    }
    const pollAll = () => {
      loadMessages(activeId);
      apiFetch<{ others: any[] }>(`/v1/conversations/${activeId}/presence`)
        .then((res) => setPresenceOthers(res.others || []))
        .catch(() => {});
    };
    pollAll();
    const t = setInterval(pollAll, 2500);
    return () => clearInterval(t);
  }, [actor, activeId, loadMessages]);

  const notifyTyping = () => {
    if (!activeId) return;
    apiFetch(`/v1/conversations/${activeId}/typing`, {
      method: 'POST',
      body: JSON.stringify({ isTyping: true }),
    }).catch(() => {});
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || !draft.trim() || sending) return;
    setSending(true);
    const idempotencyKey = `msg-${actor?.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const body = draft.trim();
    try {
      await apiFetch(`/v1/conversations/${activeId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body, idempotencyKey }),
      });
      setDraft('');
      await loadMessages(activeId);
      await loadConversations();
    } finally {
      setSending(false);
    }
  };

  const toggleBlock = async () => {
    if (!activeConv) return;
    await apiFetch(`/v1/conversations/${activeConv.id}/block`, {
      method: 'POST',
      body: JSON.stringify({ blocked: !activeConv.is_blocked }),
    });
    await loadMessages(activeConv.id);
    await loadConversations();
  };

  const reportThread = async () => {
    if (!activeConv) return;
    const reason = prompt('Describe the issue with this thread (min 10 characters):');
    if (!reason || reason.trim().length < 10) return;
    await apiFetch('/v1/reports', {
      method: 'POST',
      body: JSON.stringify({
        targetType: 'conversation',
        targetId: activeConv.id,
        category: 'harassment',
        details: reason.trim(),
      }),
    });
    alert('Report submitted to KaryaSprout Trust & Safety.');
  };

  const copyMeetingUrl = (url: string) => {
    navigator.clipboard?.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 2000);
  };

  return (
    <StudentShell
      title="Inbox"
      subtitle="Direct real-time chat with interviewers & hiring teams. Interview meeting links appear live here."
      rightHeader={<SyncIndicator syncedAt={syncedAt} live={realtimeConnected} onRefresh={loadConversations} />}
    >
      {loading ? (
        <SkeletonList count={3} />
      ) : error ? (
        <RetryState message={error} onRetry={loadConversations} />
      ) : conversations.length === 0 ? (
        <EmptyState
          title="No threads yet"
          description="Once you apply to a role, an authorized real-time chat thread with the interviewer opens here automatically."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Thread List */}
          <div className="lg:col-span-4 space-y-2.5">
            {conversations.map((c) => {
              const active = c.id === activeId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveId(c.id)}
                  className={`ks-card w-full text-left p-4 transition-all ${
                    active ? 'ring-2 ring-[#164C39] border-[#164C39]' : 'hover:border-[#164C39]/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-display font-bold text-sm">{c.startup_name}</div>
                    {c.unread_count > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#164C39] text-[#DDF792] text-[11px] font-bold">
                        {c.unread_count} new
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] truncate mt-0.5">{c.subject}</div>
                  <div className="flex items-center justify-between mt-2 gap-2">
                    {c.application_stage ? (
                      <StatusBadge status={c.application_stage} />
                    ) : c.conversation_type === 'direct_connect' ? (
                      <span className="ks-badge-lime text-[10px] font-bold px-2 py-0.5 rounded-full">
                        🤝 Direct Connect
                      </span>
                    ) : null}
                    <span className="text-[11px] text-[var(--text-muted)] truncate max-w-[150px]">
                      {c.last_message_body || 'Thread opened'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Conversation */}
          <div className="lg:col-span-8 ks-card flex flex-col h-[calc(100dvh-240px)] min-h-[380px] max-h-[600px] lg:h-[580px] overflow-hidden">
            {activeConv ? (
              <>
                <div className="p-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-display font-bold text-base">{activeConv.subject}</div>
                    <div className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      {presenceOthers.some((o) => o.typing)
                        ? `${presenceOthers.find((o) => o.typing)?.fullName || 'Hiring team'} is typing...`
                        : presenceOthers.some((o) => o.online)
                        ? `${presenceOthers.find((o) => o.online)?.fullName || 'Hiring team'} is online now`
                        : 'Live two-way interviewer chat · Real-time sync active'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={reportThread} className="text-xs text-[#A6412C] hover:underline inline-flex items-center gap-1 px-2 py-1">
                      <ShieldAlert className="w-3.5 h-3.5" /> Report
                    </button>
                    <button type="button" onClick={toggleBlock} className="text-xs text-[var(--text-muted)] hover:underline inline-flex items-center gap-1 px-2 py-1">
                      <Ban className="w-3.5 h-3.5" /> {activeConv.is_blocked ? 'Unblock' : 'Block'}
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto ks-scroll p-5 space-y-3.5 bg-[var(--bg-ivory)]/50">
                  {messages.length === 0 ? (
                    <div className="text-center text-xs text-[var(--text-muted)] py-12">
                      Thread is open. Introduce yourself or wait for your interviewer’s message &amp; meeting link!
                    </div>
                  ) : (
                    messages.map((m) => {
                      const mine = m.sender_id === actor?.id;
                      const invite = parseMeetingInvite(m.body || '');
                      return (
                        <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                          {invite ? (
                            <div className="max-w-[90%] sm:max-w-[82%] rounded-2xl p-4 bg-[var(--surface-card)] border-2 border-[#164C39]/35 dark:border-[#DDF792]/35 shadow-sm space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="ks-badge-lime inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold">
                                  <Video className="w-3.5 h-3.5" /> Interview Meeting Invite
                                </span>
                                <span className="text-[11px] font-semibold text-[#164C39] dark:text-[#DDF792]">
                                  {m.sender_name}
                                </span>
                              </div>
                              {invite.role && <div className="font-display font-bold text-sm">{invite.role}</div>}
                              {invite.when && (
                                <div className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                                  <Calendar className="w-3.5 h-3.5 text-[#164C39] dark:text-[#DDF792] shrink-0" />
                                  <span>{invite.when}</span>
                                </div>
                              )}
                              {invite.agenda && (
                                <p className="text-xs text-[var(--text-ink)] bg-[var(--surface-muted)] p-2.5 rounded-xl">
                                  <strong>Agenda:</strong> {invite.agenda}
                                </p>
                              )}
                              {invite.url ? (
                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  <a
                                    href={invite.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="ks-btn-primary !min-h-[38px] text-xs px-4"
                                  >
                                    <Video className="w-3.5 h-3.5" /> Join Meeting Link <ExternalLink className="w-3.5 h-3.5" />
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => copyMeetingUrl(invite.url)}
                                    className="ks-btn-secondary !min-h-[38px] text-xs px-3"
                                  >
                                    {copiedUrl === invite.url ? (
                                      <>
                                        <Check className="w-3.5 h-3.5 text-[#164C39]" /> Copied
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3.5 h-3.5" /> Copy Link
                                      </>
                                    )}
                                  </button>
                                </div>
                              ) : invite.rawLocation ? (
                                <div className="text-xs font-semibold text-[#164C39] dark:text-[#DDF792]">
                                  Location / Link: {invite.rawLocation}
                                </div>
                              ) : null}
                            </div>
                          ) : (
                            <div
                              className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm ${
                                mine
                                  ? 'bg-[#164C39] text-white rounded-br-sm'
                                  : 'bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[var(--text-ink)] rounded-bl-sm'
                              }`}
                            >
                              <div className={`text-[11px] font-semibold mb-1 ${mine ? 'text-[#DDF792]' : 'text-[#164C39] dark:text-[#DDF792]'}`}>
                                {m.sender_name}
                              </div>
                              <p className="whitespace-pre-wrap leading-relaxed break-words">
                                {renderMessageWithLinks(m.body || '', mine)}
                              </p>
                            </div>
                          )}
                          <span className="text-[10px] text-[var(--text-muted)] mt-1 px-1">{formatIST(m.created_at)}</span>
                        </div>
                      );
                    })
                  )}
                  <div ref={bottomRef} />
                </div>

                {activeConv.is_blocked ? (
                  <div className="p-4 bg-[#A6412C]/10 text-xs text-[#A6412C] text-center font-semibold">
                    This conversation is blocked. Unblock to continue messaging.
                  </div>
                ) : (
                  <form onSubmit={sendMessage} className="p-3.5 border-t border-[var(--border-subtle)] flex gap-2 bg-[var(--surface-card)]">
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => {
                        setDraft(e.target.value);
                        notifyTyping();
                      }}
                      placeholder="Reply to the interviewer in real time..."
                      className="flex-1 min-h-[44px] px-4 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm"
                    />
                    <button type="submit" disabled={sending || !draft.trim()} className="ks-btn-primary">
                      <Send className="w-4 h-4" />
                      Send
                    </button>
                  </form>
                )}
              </>
            ) : (
              <div className="m-auto text-sm text-[var(--text-muted)]">Select a conversation</div>
            )}
          </div>
        </div>
      )}
    </StudentShell>
  );
}
