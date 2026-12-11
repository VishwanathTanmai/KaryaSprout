'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  ExternalLink,
  MessageSquare,
  Send,
  Lock,
  CalendarPlus,
  Award,
  FileText,
  Phone,
  Briefcase,
  Video,
  Sparkles,
  Upload,
  Download,
  Image as ImageIcon,
  EyeOff,
  Eye,
  Scale,
  ThumbsUp,
  HelpCircle,
  ThumbsDown,
  Mic,
  Timer,
  ShieldCheck,
  Globe,
  Linkedin,
  GraduationCap,
  MapPin,
} from 'lucide-react';
import { adminFetch, formatINR, formatIST } from '@/lib/api';
import { useAdminAuth } from '@/components/AdminAuthProvider';
import { AdminShell, Badge } from '@/components/AdminShell';
import { AnimatedAvatar3D } from '@/components/AnimatedAvatar3D';

export default function FounderPipelinePage() {
  const { actor, lastEvent } = useAdminAuth();
  const [apps, setApps] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [stageFilter, setStageFilter] = useState('all');
  const [messages, setMessages] = useState<any[]>([]);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Forms
  const [stageNote, setStageNote] = useState('');
  const [privateNote, setPrivateNote] = useState('');
  const [scoreProof, setScoreProof] = useState(5);
  const [msgDraft, setMsgDraft] = useState('');
  const [offerOpen, setOfferOpen] = useState(false);
  const [offerMode, setOfferMode] = useState<'generated' | 'uploaded'>('generated');
  const [offerStipend, setOfferStipend] = useState(25000);
  const [offerStartDate, setOfferStartDate] = useState(() => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const [offerDuration, setOfferDuration] = useState(12);
  const [offerSignatoryName, setOfferSignatoryName] = useState('');
  const [offerSignatoryTitle, setOfferSignatoryTitle] = useState('Founder / Hiring Lead');
  const [offerLogoDataUrl, setOfferLogoDataUrl] = useState('');
  const [offerFileName, setOfferFileName] = useState('');
  const [offerFileDataUrl, setOfferFileDataUrl] = useState('');
  const [offerTerms, setOfferTerms] = useState('');
  const [offerError, setOfferError] = useState<string | null>(null);
  const [interviewOpen, setInterviewOpen] = useState(false);
  const [interviewDateTime, setInterviewDateTime] = useState(() => {
    const d = new Date(Date.now() + 24 * 3600 * 1000);
    d.setMinutes(0, 0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const [interviewDuration, setInterviewDuration] = useState(30);
  const [interviewLink, setInterviewLink] = useState('');
  const [interviewAgenda, setInterviewAgenda] = useState('Technical discussion & live project walkthrough');
  const [chatMsg, setChatMsg] = useState<string | null>(null);
  // Features #4, #5, #9: Blind Hiring Mode, Side-by-Side Comparison, Live Team Voting & Live Presence
  const [blindMode, setBlindMode] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  const [presenceOthers, setPresenceOthers] = useState<Array<{ fullName: string; online: boolean; typing: boolean }>>([]);
  const [voteBusy, setVoteBusy] = useState(false);

  const displayNameFor = (app: any, idx?: number) => {
    if (!blindMode) return app.student_name;
    const rankNum = idx !== undefined ? idx + 1 : Math.max(1, apps.findIndex((a) => a.id === app.id) + 1);
    return `Builder #${rankNum}`;
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev
    );
  };

  const submitTeamVote = async (vote: 'approve' | 'maybe' | 'pass', stars: number) => {
    if (!selectedApp) return;
    setVoteBusy(true);
    try {
      await adminFetch(`/v1/applications/${selectedApp.id}/vote`, {
        method: 'POST',
        body: JSON.stringify({ vote, stars, comment: '' }),
      });
      await loadPipeline();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setVoteBusy(false);
    }
  };

  const loadPipeline = useCallback(async () => {
    if (!actor) return;
    setError(null);
    try {
      const qs = stageFilter !== 'all' ? `?stage=${stageFilter}` : '';
      const res = await adminFetch<{ items: any[]; syncedAt: string }>(`/v1/founder/pipeline${qs}`);
      setApps(res.items || []);
      setSyncedAt(res.syncedAt);
      setSelectedId((prev) => prev || res.items?.[0]?.id || null);
    } catch (err: any) {
      setError(err.message);
    }
  }, [actor, stageFilter]);

  const selectedApp = apps.find((a) => a.id === selectedId) || null;

  const loadMessages = useCallback(async (convId?: string | null) => {
    if (!convId) {
      setMessages([]);
      return;
    }
    try {
      const res = await adminFetch<{ messages: any[] }>(`/v1/conversations/${convId}/messages`);
      setMessages(res.messages || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadPipeline();
  }, [loadPipeline]);

  // Live online / typing presence heartbeat for selected conversation
  useEffect(() => {
    const convId = selectedApp?.conversation_id;
    if (!convId) {
      setPresenceOthers([]);
      return;
    }
    const poll = () => {
      adminFetch<{ others: any[] }>(`/v1/conversations/${convId}/presence`)
        .then((res) => setPresenceOthers(res.others || []))
        .catch(() => {});
    };
    poll();
    const timer = setInterval(poll, 3500);
    return () => clearInterval(timer);
  }, [selectedApp?.conversation_id]);

  useEffect(() => {
    loadMessages(selectedApp?.conversation_id);
    if (selectedApp) {
      if (selectedApp.company_logo_url && !offerLogoDataUrl) setOfferLogoDataUrl(selectedApp.company_logo_url);
      if (selectedApp.stipend_paise && offerStipend === 25000) {
        setOfferStipend(Math.round(selectedApp.stipend_paise / 100));
      }
    }
    if (actor?.fullName && !offerSignatoryName) setOfferSignatoryName(actor.fullName);
  }, [selectedApp?.conversation_id, selectedApp?.id, actor?.fullName, loadMessages]);

  // Live SSE auto-refresh on new applications, student replies, or offer acceptances!
  useEffect(() => {
    if (!lastEvent) return;
    loadPipeline();
    if (selectedApp?.conversation_id && (lastEvent.aggregateType === 'conversation' || lastEvent.aggregateType === 'application')) {
      loadMessages(selectedApp.conversation_id);
    }
  }, [lastEvent, loadPipeline, loadMessages, selectedApp?.conversation_id]);

  // Lightweight 2.5s active-chat live sync fallback so student replies appear in real time
  useEffect(() => {
    if (!actor || !selectedApp?.conversation_id) return;
    const t = setInterval(() => {
      loadMessages(selectedApp.conversation_id);
    }, 2500);
    return () => clearInterval(t);
  }, [actor, selectedApp?.conversation_id, loadMessages]);

  const updateStage = async (stage: 'shortlisted' | 'interview' | 'offer' | 'closed') => {
    if (!selectedApp) return;
    setBusy(true);
    setError(null);
    try {
      await adminFetch(`/v1/applications/${selectedApp.id}/stage`, {
        method: 'PATCH',
        body: JSON.stringify({
          stage,
          candidateNote:
            stageNote.trim() || `Moved to ${stage} by ${actor?.fullName}. Check your inbox for next steps.`,
          expectedVersion: selectedApp.version,
        }),
      });
      setStageNote('');
      await loadPipeline();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const addPrivateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp || !privateNote.trim()) return;
    setBusy(true);
    try {
      await adminFetch(`/v1/applications/${selectedApp.id}/notes`, {
        method: 'POST',
        body: JSON.stringify({
          body: privateNote.trim(),
          scorecard: { proof_quality: scoreProof },
        }),
      });
      setPrivateNote('');
      await loadPipeline();
    } finally {
      setBusy(false);
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp?.conversation_id || !msgDraft.trim()) return;
    setBusy(true);
    const idempotencyKey = `fmsg-${actor?.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    try {
      await adminFetch(`/v1/conversations/${selectedApp.conversation_id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body: msgDraft.trim(), idempotencyKey }),
      });
      setMsgDraft('');
      await loadMessages(selectedApp.conversation_id);
    } finally {
      setBusy(false);
    }
  };

  const generateInstantVideoLink = () => {
    const slug = `KaryaSprout-${(selectedApp?.listing_title || 'Interview').replace(/[^a-zA-Z0-9]+/g, '')}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;
    setInterviewLink(`https://meet.jit.si/${slug}`);
  };

  const scheduleInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp) return;
    setBusy(true);
    setError(null);
    setChatMsg(null);
    try {
      const scheduledIso = interviewDateTime
        ? new Date(interviewDateTime).toISOString()
        : new Date(Date.now() + 24 * 3600 * 1000).toISOString();
      const link =
        interviewLink.trim() ||
        `https://meet.jit.si/KaryaSprout-${Math.random().toString(36).slice(2, 10)}`;
      await adminFetch(`/v1/applications/${selectedApp.id}/interviews`, {
        method: 'POST',
        body: JSON.stringify({
          scheduledAt: scheduledIso,
          durationMinutes: Number(interviewDuration) || 30,
          mode: 'video',
          locationOrLink: link,
          agenda: interviewAgenda.trim() || 'Technical & role fit interview',
        }),
      });
      setInterviewOpen(false);
      setChatMsg('Interview invite & clickable meeting link sent live to the candidate’s Inbox!');
      await loadPipeline();
      if (selectedApp.conversation_id) {
        await loadMessages(selectedApp.conversation_id);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleOfferLogoPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOfferError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      if (!raw) return;
      // Auto-resize raster logo cleanly to <= 320px so payload stays tiny (~20-40KB) and sharp on letterheads
      if (file.type === 'image/svg+xml') {
        setOfferLogoDataUrl(raw);
        return;
      }
      const img = new window.Image();
      img.onload = () => {
        const maxDim = 320;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setOfferLogoDataUrl(canvas.toDataURL('image/png', 0.9));
        } else {
          setOfferLogoDataUrl(raw);
        }
      };
      img.onerror = () => setOfferLogoDataUrl(raw);
      img.src = raw;
    };
    reader.readAsDataURL(file);
  };

  const handleOfferFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOfferError(null);
    if (file.size > 8 * 1024 * 1024) {
      setOfferError('Offer letter file must be under 8 MB.');
      return;
    }
    setOfferFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setOfferFileDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const openGeneratedOfferPreview = (html: string) => {
    const win = window.open('', '_blank');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
    }
  };

  const issueOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp) return;
    setOfferError(null);
    if (offerMode === 'uploaded' && !offerFileDataUrl) {
      setOfferError('Please choose an Offer Letter file (PDF, DOCX, or image) first.');
      return;
    }
    setBusy(true);
    setError(null);
    setChatMsg(null);
    try {
      const payload =
        offerMode === 'uploaded'
          ? {
              offerMode: 'uploaded',
              offerLetterFilename: offerFileName,
              offerLetterDataUrl: offerFileDataUrl,
            }
          : {
              offerMode: 'generated',
              stipendInr: Number(offerStipend) || 0,
              startDate: offerStartDate || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
              durationWeeks: Number(offerDuration) || 12,
              expiresInDays: 7,
              termsSummary: offerTerms.trim(),
              companyLogoUrl: offerLogoDataUrl || selectedApp.company_logo_url || '',
              signatoryName: offerSignatoryName.trim() || actor?.fullName || '',
              signatoryTitle: offerSignatoryTitle.trim() || 'Founder / Hiring Lead',
            };
      const res = await adminFetch<{ offer: any }>(`/v1/applications/${selectedApp.id}/offers`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setOfferOpen(false);
      setChatMsg(
        offerMode === 'uploaded'
          ? `Uploaded Offer Letter (${offerFileName}) sent live to ${selectedApp.student_name}’s Applications & Inbox!`
          : `Branded Offer Letter generated & sent live to ${selectedApp.student_name}’s Applications & Inbox!`
      );
      await loadPipeline();
      if (selectedApp.conversation_id) await loadMessages(selectedApp.conversation_id);
      if (res.offer?.offer_letter_html && offerMode === 'generated') {
        openGeneratedOfferPreview(res.offer.offer_letter_html);
      }
    } catch (err: any) {
      const msg = err?.message || 'Unable to issue offer letter.';
      setOfferError(msg);
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminShell
      title="Founder Applicant Pipeline"
      subtitle="Inspect proof-of-work links, write company-scoped notes, message live, and move candidates through stages."
      onRefresh={loadPipeline}
      syncedAt={syncedAt}
    >
      {error && (
        <div className="mb-4 p-4 rounded-2xl bg-[#A6412C]/10 border border-[#A6412C]/25 text-sm text-[#A6412C]">
          {error}
        </div>
      )}

      {/* Stage Filter Pills + Blind Hiring Mode & Side-by-Side Compare Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex flex-wrap gap-2">
          {['all', 'applied', 'shortlisted', 'interview', 'offer', 'accepted', 'closed'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStageFilter(st)}
              className={`min-h-[40px] px-4 rounded-full text-xs font-bold capitalize transition-colors ${
                stageFilter === st
                  ? 'ks-badge-lime'
                  : 'ks-pill-surface'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setBlindMode((v) => !v)}
            className={`min-h-[38px] px-3.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 border transition-colors ${
              blindMode ? 'ks-badge-lime border-[#164C39]/30' : 'ks-pill-surface'
            }`}
            title="Hide candidate names, email, phone & college for skill-first evaluation"
          >
            {blindMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {blindMode ? 'Blind Hiring: ON' : 'Blind Hiring Mode'}
          </button>

          {compareIds.length >= 2 && (
            <button
              type="button"
              onClick={() => setShowCompare((v) => !v)}
              className="ks-btn-primary min-h-[38px] px-4 py-1 text-xs"
            >
              <Scale className="w-3.5 h-3.5" />
              {showCompare ? 'Hide Compare' : `Compare (${compareIds.length})`}
            </button>
          )}
        </div>
      </div>

      {/* Feature #4: Side-by-Side Candidate Comparison Matrix */}
      {showCompare && compareIds.length >= 2 && (
        <div className="ks-card p-5 mb-5 space-y-3 overflow-x-auto">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#164C39] dark:text-[#DDF792]" />
              Side-by-Side Candidate Comparison ({compareIds.length})
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowCompare(false);
                setCompareIds([]);
              }}
              className="text-xs font-bold underline"
            >
              Clear comparison
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {apps
              .filter((a) => compareIds.includes(a.id))
              .map((cand) => {
                const approves = (cand.votes || []).filter((v: any) => v.vote === 'approve').length;
                return (
                  <div key={cand.id} className="p-4 rounded-2xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] space-y-2 text-xs">
                    <div className="flex items-center gap-2">
                      <AnimatedAvatar3D
                        name={displayNameFor(cand)}
                        gender={blindMode ? 'neutral' : cand.student_gender}
                        avatarId={cand.student_avatar_id || undefined}
                        size="xs"
                        showBubble={false}
                      />
                      <div className="min-w-0">
                        <div className="font-display font-bold text-sm truncate">{displayNameFor(cand)}</div>
                        <Badge status={cand.stage} />
                      </div>
                    </div>
                    <div>
                      <strong>Builder Score:</strong> {cand.builder_score ? `${cand.builder_score}/100` : 'N/A'}
                    </div>
                    <div>
                      <strong>Team Votes:</strong> {approves} Approve · {(cand.votes || []).length} total
                    </div>
                    <div>
                      <strong>Experience:</strong> {cand.student_experience || '—'}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(cand.student_skills || []).slice(0, 5).map((sk: string) => (
                        <span key={sk} className="px-2 py-0.5 rounded-full bg-[var(--surface-card)] text-[10px] font-semibold">
                          {sk}
                        </span>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedId(cand.id)}
                      className="ks-btn-secondary w-full min-h-[34px] text-[11px]"
                    >
                      Inspect Full Profile
                    </button>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {apps.length === 0 ? (
        <div className="ks-card p-10 text-center text-sm text-[#1C2720]/70">
          No candidates in this stage yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Candidate Rail */}
          <div className="lg:col-span-4 space-y-3">
            {apps.map((app, idx) => {
              const active = app.id === selectedId;
              const checked = compareIds.includes(app.id);
              return (
                <div
                  key={app.id}
                  onClick={() => setSelectedId(app.id)}
                  className={`ks-card ks-card-3d-lift w-full text-left p-4 cursor-pointer transition-all ${
                    active ? 'ring-2 ring-[#164C39] border-[#164C39]' : 'hover:border-[#164C39]/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggleCompare(app.id)}
                        title="Select to compare side-by-side"
                        className="accent-[#164C39] w-4 h-4 shrink-0"
                      />
                      <AnimatedAvatar3D
                        name={displayNameFor(app, idx)}
                        gender={blindMode ? 'neutral' : app.student_gender}
                        avatarId={app.student_avatar_id || undefined}
                        size="xs"
                        showBubble={false}
                        interactive={false}
                      />
                      <div className="min-w-0">
                        <div className="font-display font-bold text-base truncate">{displayNameFor(app, idx)}</div>
                        <div className="text-xs text-[var(--text-muted)] truncate">
                          {blindMode
                            ? `Score: ${app.builder_score || '—'}/100 · Blind Mode`
                            : `${app.college_name || 'Builder'} · ${app.graduation_year || ''}`}
                        </div>
                      </div>
                    </div>
                    <Badge status={app.stage} />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <span className="text-xs font-semibold text-[#164C39] dark:text-[#DDF792]">{app.listing_title}</span>
                    {app.source === 'talent_invite' && (
                      <span className="ks-badge-lime text-[10px] font-bold px-2 py-0.5 rounded-full">
                        ✨ Direct Invite
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate mt-1">
                    {app.accessible_resume_filename ? `Resume: ${app.accessible_resume_filename}` : `Proof: ${app.proof_title}`}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Candidate Detail, Controls, Private Notes & Live Thread */}
          {selectedApp && (
            <div className="lg:col-span-8 space-y-5">
              {/* Evidence & Stage Action Card */}
              <div className="ks-card p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-display text-2xl font-bold">{displayNameFor(selectedApp)}</h2>
                      <Badge status={selectedApp.stage} />
                      {selectedApp.source === 'talent_invite' && (
                        <span className="ks-badge-lime text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                          ✨ Direct Invite Applied
                        </span>
                      )}
                      {selectedApp.builder_score > 0 && (
                        <span className="ks-badge-lime text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                          Builder Score {selectedApp.builder_score}/100{selectedApp.builder_tier ? ` · ${selectedApp.builder_tier}` : ''}
                        </span>
                      )}
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">v{selectedApp.version}</span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      {blindMode
                        ? 'Identity & college masked in Blind Hiring Mode — evaluating purely on skills & proof of work.'
                        : `${selectedApp.student_email}${selectedApp.student_mobile ? ` · ${selectedApp.student_mobile}` : ''}${
                            selectedApp.college_name ? ` · ${selectedApp.college_name}` : ''
                          }${selectedApp.degree ? ` (${selectedApp.degree} ${selectedApp.graduation_year || ''})` : ''}`}
                    </p>
                  </div>
                  {(selectedApp.accessible_resume_filename || selectedApp.accessible_resume_data_url) && (
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedApp.accessible_resume_data_url ? (
                        <a
                          href={selectedApp.accessible_resume_data_url}
                          download={selectedApp.accessible_resume_filename || `${selectedApp.student_name || 'Candidate'}_Resume.pdf`}
                          className="ks-btn-primary !min-h-[36px] text-xs px-3.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download Resume ({selectedApp.accessible_resume_filename || 'File'})
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-[#164C39] dark:text-[#DDF792]">
                          <FileText className="w-3.5 h-3.5" /> {selectedApp.accessible_resume_filename}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Full Candidate Profile, Contact, Links & Core Skills Summary */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-xs">
                  <div className="flex items-start gap-2">
                    <Phone className="w-3.5 h-3.5 text-[#164C39] dark:text-[#DDF792] mt-0.5 shrink-0" />
                    <div>
                      <div className="font-bold text-[10px] uppercase text-[var(--text-muted)]">Mobile Number</div>
                      <div className="font-semibold">{blindMode ? 'Hidden (Blind Mode)' : selectedApp.student_mobile || 'Not provided'}</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Briefcase className="w-3.5 h-3.5 text-[#164C39] dark:text-[#DDF792] mt-0.5 shrink-0" />
                    <div>
                      <div className="font-bold text-[10px] uppercase text-[var(--text-muted)]">Experience &amp; Headline</div>
                      <div className="font-semibold">
                        {selectedApp.student_experience || selectedApp.student_headline || selectedApp.availability || 'Not specified'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <GraduationCap className="w-3.5 h-3.5 text-[#164C39] dark:text-[#DDF792] mt-0.5 shrink-0" />
                    <div>
                      <div className="font-bold text-[10px] uppercase text-[var(--text-muted)]">Education</div>
                      <div className="font-semibold">
                        {blindMode
                          ? 'Hidden (Blind Mode)'
                          : [selectedApp.degree, selectedApp.college_name, selectedApp.graduation_year]
                              .filter(Boolean)
                              .join(' · ') || 'Not specified'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[#164C39] dark:text-[#DDF792] mt-0.5 shrink-0" />
                    <div>
                      <div className="font-bold text-[10px] uppercase text-[var(--text-muted)]">City &amp; Availability</div>
                      <div className="font-semibold">
                        {[selectedApp.student_city, selectedApp.availability, selectedApp.candidate_type]
                          .filter(Boolean)
                          .join(' · ') || 'India'}
                      </div>
                    </div>
                  </div>

                  {!blindMode && (selectedApp.student_linkedin_url || selectedApp.student_portfolio_url) && (
                    <div className="sm:col-span-2 pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-2.5">
                      <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Profile Links:</span>
                      {selectedApp.student_portfolio_url && (
                        <a
                          href={selectedApp.student_portfolio_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold text-[#164C39] dark:text-[#DDF792] hover:underline"
                        >
                          <Globe className="w-3.5 h-3.5" /> Portfolio <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {selectedApp.student_linkedin_url && (
                        <a
                          href={selectedApp.student_linkedin_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold text-[#164C39] dark:text-[#DDF792] hover:underline"
                        >
                          <Linkedin className="w-3.5 h-3.5" /> LinkedIn <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )}

                  {Array.isArray(selectedApp.student_skills) && selectedApp.student_skills.length > 0 && (
                    <div className="sm:col-span-2 pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] mr-1">Core Skills:</span>
                      {selectedApp.student_skills.map((sk: string) => (
                        <span key={sk} className="px-2 py-0.5 rounded-full bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[11px] font-semibold">
                          {sk}
                        </span>
                      ))}
                    </div>
                  )}

                  {(selectedApp.resume_extracted_summary ||
                    selectedApp.structured_profile?.summary ||
                    (selectedApp.structured_profile?.projects || []).length > 0 ||
                    (selectedApp.structured_profile?.experience || []).length > 0 ||
                    (selectedApp.structured_profile?.achievements || []).length > 0 ||
                    (selectedApp.structured_profile?.certifications || []).length > 0 ||
                    (selectedApp.proof_cards || []).length > 0) && (
                    <div className="sm:col-span-2 pt-2.5 border-t border-[var(--border-subtle)] space-y-2">
                      <div className="text-[10px] font-bold uppercase text-[#164C39] dark:text-[#DDF792]">
                        Shared Resume &amp; Full Builder Profile Details
                      </div>
                      {(selectedApp.structured_profile?.summary || selectedApp.resume_extracted_summary) && (
                        <p className="text-xs text-[var(--text-ink)] leading-relaxed">
                          {selectedApp.structured_profile?.summary || selectedApp.resume_extracted_summary}
                        </p>
                      )}
                      {Array.isArray(selectedApp.structured_profile?.experience) &&
                        selectedApp.structured_profile.experience.length > 0 && (
                          <div>
                            <div className="font-bold text-[10px] uppercase text-[var(--text-muted)]">Experience Highlights</div>
                            <ul className="list-disc pl-4 space-y-0.5 mt-0.5 text-[var(--text-ink)]">
                              {selectedApp.structured_profile.experience.slice(0, 4).map((item: string, i: number) => (
                                <li key={i}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      {Array.isArray(selectedApp.structured_profile?.projects) &&
                        selectedApp.structured_profile.projects.length > 0 && (
                          <div>
                            <div className="font-bold text-[10px] uppercase text-[var(--text-muted)]">Projects</div>
                            <ul className="list-disc pl-4 space-y-0.5 mt-0.5 text-[var(--text-ink)]">
                              {selectedApp.structured_profile.projects.slice(0, 4).map((item: string, i: number) => (
                                <li key={i}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      {Array.isArray(selectedApp.structured_profile?.achievements) &&
                        selectedApp.structured_profile.achievements.length > 0 && (
                          <div>
                            <div className="font-bold text-[10px] uppercase text-[var(--text-muted)]">Achievements</div>
                            <ul className="list-disc pl-4 space-y-0.5 mt-0.5 text-[var(--text-ink)]">
                              {selectedApp.structured_profile.achievements.slice(0, 3).map((item: string, i: number) => (
                                <li key={i}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      {Array.isArray(selectedApp.structured_profile?.certifications) &&
                        selectedApp.structured_profile.certifications.length > 0 && (
                          <div>
                            <div className="font-bold text-[10px] uppercase text-[var(--text-muted)]">Certifications</div>
                            <ul className="list-disc pl-4 space-y-0.5 mt-0.5 text-[var(--text-ink)]">
                              {selectedApp.structured_profile.certifications.slice(0, 3).map((item: string, i: number) => (
                                <li key={i}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      {Array.isArray(selectedApp.proof_cards) && selectedApp.proof_cards.length > 0 && (
                        <div>
                          <div className="font-bold text-[10px] uppercase text-[var(--text-muted)] mb-1">Proof-of-Work Cards</div>
                          <div className="flex flex-wrap gap-2">
                            {selectedApp.proof_cards.map((pc: any, i: number) => (
                              <a
                                key={i}
                                href={pc.url || '#'}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[#164C39] dark:text-[#DDF792] hover:underline"
                              >
                                {pc.title || pc.url} <ExternalLink className="w-3 h-3" />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {chatMsg && (
                  <div className="p-3 rounded-xl ks-badge-lime text-xs font-bold">{chatMsg}</div>
                )}

                {/* Feature #9: 30-Second Candidate Voice Intro Player */}
                {selectedApp.voice_intro_url && (
                  <div className="p-4 rounded-2xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] space-y-2">
                    <div className="text-xs font-bold text-[#164C39] dark:text-[#DDF792] flex items-center gap-1.5">
                      <Mic className="w-3.5 h-3.5" />
                      Candidate Voice Intro ({selectedApp.voice_intro_duration || 30}s Pitch)
                    </div>
                    <audio controls src={selectedApp.voice_intro_url} className="w-full h-9" />
                  </div>
                )}

                {/* Feature #3: Timed Ship Test Submission Card */}
                {selectedApp.shipTest?.submitted_at && (
                  <div className="p-4 rounded-2xl bg-[var(--surface-muted)] border border-[#164C39]/25 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#164C39] dark:text-[#DDF792]">
                      <span className="inline-flex items-center gap-1.5">
                        <Timer className="w-3.5 h-3.5" /> Live Timed Ship Test Submission
                      </span>
                      <span>Completed in {Math.max(1, Math.round((selectedApp.shipTest.elapsed_seconds || 60) / 60))} min</span>
                    </div>
                    <p className="text-xs text-[var(--text-ink)] whitespace-pre-wrap">{selectedApp.shipTest.answer_text}</p>
                    {selectedApp.shipTest.demo_url && (
                      <a
                        href={selectedApp.shipTest.demo_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#164C39] dark:text-[#DDF792] underline"
                      >
                        View Ship Test Demo Link <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                )}

                {/* Feature #6: Signed Offer Digital E-Signature Certificate */}
                {selectedApp.offer_signed_at && (
                  <div className="p-4 rounded-2xl ks-badge-lime space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" /> Offer Digitally E-Signed by {selectedApp.offer_signature_typed_name}
                      </span>
                      <span>{formatIST(selectedApp.offer_signed_at)}</span>
                    </div>
                    {selectedApp.offer_signature_data_url && (
                      <img
                        src={selectedApp.offer_signature_data_url}
                        alt="Candidate E-Signature"
                        className="h-14 rounded-lg bg-white p-1.5 border border-[#164C39]/20"
                      />
                    )}
                    <div className="text-[11px] font-mono break-all">
                      Verification ID: <strong>{selectedApp.offer_signature_hash}</strong>
                    </div>
                  </div>
                )}

                {/* Submitted Proof-of-Work */}
                <div className="p-4 rounded-2xl bg-[#DDF792]/35 dark:bg-[#164C39]/25 border border-[#164C39]/20 space-y-1.5">
                  <div className="text-xs font-bold uppercase text-[#164C39] dark:text-[#DDF792]">Submitted Application Note &amp; Proof</div>
                  {selectedApp.proof_url ? (
                    <a
                      href={selectedApp.proof_url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-display font-bold text-base text-[#164C39] dark:text-[#DDF792] hover:underline inline-flex items-center gap-1.5"
                    >
                      {selectedApp.proof_title} <ExternalLink className="w-4 h-4" />
                    </a>
                  ) : (
                    <div className="font-display font-bold text-base">{selectedApp.proof_title}</div>
                  )}
                  <p className="text-sm pt-1">“{selectedApp.prompt_answer}”</p>
                </div>

                {/* Candidate-visible stage transition */}
                <div className="pt-3 border-t border-[#1C2720]/10 space-y-3">
                  <input
                    value={stageNote}
                    onChange={(e) => setStageNote(e.target.value)}
                    placeholder="Candidate-visible update note (sent to student's live timeline)..."
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={busy} onClick={() => updateStage('shortlisted')} className="ks-btn-lime text-xs">
                      Move to Shortlisted
                    </button>
                    <button type="button" disabled={busy} onClick={() => setInterviewOpen(!interviewOpen)} className="ks-btn-secondary text-xs">
                      <CalendarPlus className="w-4 h-4" /> Schedule Interview
                    </button>
                    <button type="button" disabled={busy} onClick={() => setOfferOpen(!offerOpen)} className="ks-btn-primary text-xs">
                      <Award className="w-4 h-4" /> Issue Offer
                    </button>
                    <button type="button" disabled={busy} onClick={() => updateStage('closed')} className="ks-btn-secondary text-xs text-[#A6412C]">
                      Close Application
                    </button>
                  </div>

                  {interviewOpen && (
                    <form onSubmit={scheduleInterview} className="p-4 rounded-2xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-bold text-[#164C39] dark:text-[#DDF792] flex items-center gap-1.5">
                          <Video className="w-3.5 h-3.5" /> Schedule Interview &amp; Send Link to Candidate Inbox
                        </div>
                        <button
                          type="button"
                          onClick={generateInstantVideoLink}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full ks-badge-lime text-[10px] font-bold"
                        >
                          <Sparkles className="w-3 h-3" /> Generate Instant Video Link
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="datetime-local"
                          required
                          value={interviewDateTime}
                          onChange={(e) => setInterviewDateTime(e.target.value)}
                          className="w-full min-h-[40px] px-3 rounded-xl border bg-[var(--surface-card)] text-xs"
                        />
                        <select
                          value={interviewDuration}
                          onChange={(e) => setInterviewDuration(Number(e.target.value))}
                          className="w-full min-h-[40px] px-3 rounded-xl border bg-[var(--surface-card)] text-xs"
                        >
                          <option value={15}>15 minutes</option>
                          <option value={30}>30 minutes</option>
                          <option value={45}>45 minutes</option>
                          <option value={60}>60 minutes</option>
                        </select>
                      </div>
                      <input
                        required
                        value={interviewLink}
                        onChange={(e) => setInterviewLink(e.target.value)}
                        placeholder="https://meet.google.com/... or click Generate Instant Video Link"
                        className="w-full min-h-[40px] px-3 rounded-xl border bg-[var(--surface-card)] text-xs"
                      />
                      <input
                        required
                        value={interviewAgenda}
                        onChange={(e) => setInterviewAgenda(e.target.value)}
                        placeholder="Interview agenda (e.g., Architecture walkthrough & live coding)"
                        className="w-full min-h-[40px] px-3 rounded-xl border bg-[var(--surface-card)] text-xs"
                      />
                      <button type="submit" disabled={busy} className="ks-btn-primary text-xs">
                        <Video className="w-3.5 h-3.5" /> Send Meeting Link to Candidate Inbox
                      </button>
                    </form>
                  )}

                  {selectedApp.offer_id && (
                    <div className="p-4 rounded-2xl bg-[#164C39]/10 dark:bg-[#DDF792]/10 border border-[#164C39]/25 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="font-bold text-[#164C39] dark:text-[#DDF792] uppercase text-[10px]">
                          Issued Offer Letter ({selectedApp.offer_status})
                        </div>
                        <div className="font-semibold mt-0.5">
                          {formatINR(selectedApp.offer_stipend_paise, '/mo')} ·{' '}
                          {selectedApp.offer_mode === 'uploaded'
                            ? `Uploaded: ${selectedApp.offer_letter_filename}`
                            : 'Branded Offer Letter Generated'}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {selectedApp.offer_letter_html && (
                          <button
                            type="button"
                            onClick={() => openGeneratedOfferPreview(selectedApp.offer_letter_html)}
                            className="ks-btn-primary !min-h-[36px] text-xs px-3.5"
                          >
                            <ExternalLink className="w-3.5 h-3.5" /> View / Print Offer Letter
                          </button>
                        )}
                        {selectedApp.offer_letter_data_url && (
                          <a
                            href={selectedApp.offer_letter_data_url}
                            download={selectedApp.offer_letter_filename || 'Offer_Letter.pdf'}
                            className="ks-btn-primary !min-h-[36px] text-xs px-3.5"
                          >
                            <Download className="w-3.5 h-3.5" /> Download Uploaded Offer
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {offerOpen && (
                    <form onSubmit={issueOffer} className="p-5 rounded-2xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-bold text-[#164C39] dark:text-[#DDF792] flex items-center gap-1.5">
                          <Award className="w-4 h-4" /> Issue Formal Offer Letter
                        </div>
                        <div className="inline-flex p-1 rounded-full bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                          <button
                            type="button"
                            onClick={() => {
                              setOfferMode('generated');
                              setOfferError(null);
                            }}
                            className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${
                              offerMode === 'generated' ? 'ks-tab-active' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            Generate with Logo
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOfferMode('uploaded');
                              setOfferError(null);
                            }}
                            className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${
                              offerMode === 'uploaded' ? 'ks-tab-active' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            Upload Offer File
                          </button>
                        </div>
                      </div>

                      {offerError && (
                        <div className="p-3 rounded-xl bg-[#A6412C]/15 border border-[#A6412C]/35 text-xs font-semibold text-[#A6412C] dark:text-[#FCA5A5]">
                          {offerError}
                        </div>
                      )}

                      {offerMode === 'uploaded' ? (
                        /* Upload-Only Mode: ONLY asks for the Offer Letter file — no extra fields! */
                        <label className="flex items-center gap-3.5 p-5 rounded-2xl border-2 border-dashed border-[#164C39]/40 bg-[var(--surface-card)] cursor-pointer hover:bg-[#DDF792]/15 transition-colors">
                          <input
                            type="file"
                            accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                            onChange={handleOfferFilePick}
                            className="sr-only"
                          />
                          <div className="w-11 h-11 rounded-xl bg-[#164C39] text-[#DDF792] flex items-center justify-center shrink-0">
                            <Upload className="w-5 h-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-bold truncate">
                              {offerFileName ? `Ready to send: ${offerFileName}` : 'Upload Offer Letter File (PDF, DOCX, or Image)'}
                            </div>
                            <div className="text-xs text-[var(--text-muted)] mt-0.5">
                              {offerFileName
                                ? 'Click to replace file — or click Upload & Send Offer Letter below'
                                : 'No extra details needed — just upload your Offer Letter and send directly to the candidate'}
                            </div>
                          </div>
                        </label>
                      ) : (
                        <>
                          <div className="p-3.5 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] flex flex-wrap items-center gap-3">
                            {offerLogoDataUrl || selectedApp.company_logo_url ? (
                              <img
                                src={offerLogoDataUrl || selectedApp.company_logo_url}
                                alt="Company logo"
                                className="w-12 h-12 rounded-xl object-contain bg-white p-1 border shrink-0"
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-xl bg-[#164C39] text-[#DDF792] flex items-center justify-center shrink-0">
                                <ImageIcon className="w-5 h-5" />
                              </div>
                            )}
                            <div className="flex-1 min-w-[180px]">
                              <div className="text-xs font-bold">Company Logo for Letterhead</div>
                              <div className="text-[11px] text-[var(--text-muted)]">
                                {offerLogoDataUrl || selectedApp.company_logo_url
                                  ? 'Logo ready — will stamp your generated offer letter!'
                                  : 'Upload your PNG/JPG/SVG logo to generate an official branded offer letter'}
                              </div>
                            </div>
                            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full ks-pill-surface text-xs font-bold cursor-pointer">
                              <Upload className="w-3.5 h-3.5" /> Upload Logo
                              <input type="file" accept="image/*" onChange={handleOfferLogoPick} className="sr-only" />
                            </label>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div>
                              <label className="block text-[11px] font-bold mb-1">Monthly Compensation (INR)</label>
                              <input
                                type="number"
                                min={0}
                                value={offerStipend}
                                onChange={(e) => setOfferStipend(Number(e.target.value))}
                                className="w-full min-h-[40px] px-3 rounded-xl border bg-[var(--surface-card)] text-xs"
                              />
                              <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                                Shown: <strong>{formatINR(offerStipend * 100, '/mo')}</strong>
                              </div>
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold mb-1">Start Date</label>
                              <input
                                type="date"
                                required
                                value={offerStartDate}
                                onChange={(e) => setOfferStartDate(e.target.value)}
                                className="w-full min-h-[40px] px-3 rounded-xl border bg-[var(--surface-card)] text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold mb-1">Term / Duration</label>
                              <select
                                value={offerDuration}
                                onChange={(e) => setOfferDuration(Number(e.target.value))}
                                className="w-full min-h-[40px] px-3 rounded-xl border bg-[var(--surface-card)] text-xs"
                              >
                                <option value={8}>8 Weeks (Internship)</option>
                                <option value={12}>12 Weeks (Internship)</option>
                                <option value={24}>24 Weeks (6-Month Intern)</option>
                                <option value={52}>Full-Time / Permanent</option>
                              </select>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <input
                              value={offerSignatoryName}
                              onChange={(e) => setOfferSignatoryName(e.target.value)}
                              placeholder="Signatory Name (e.g. Tanmai M)"
                              className="min-h-[40px] px-3 rounded-xl border bg-[var(--surface-card)] text-xs"
                            />
                            <input
                              value={offerSignatoryTitle}
                              onChange={(e) => setOfferSignatoryTitle(e.target.value)}
                              placeholder="Signatory Title (e.g. Founder & CTO)"
                              className="min-h-[40px] px-3 rounded-xl border bg-[var(--surface-card)] text-xs"
                            />
                          </div>

                          <textarea
                            rows={2}
                            value={offerTerms}
                            onChange={(e) => setOfferTerms(e.target.value)}
                            placeholder="Offer terms, deliverables, perks, or PPO details (optional — smart summary auto-filled if brief)..."
                            className="w-full p-3 rounded-xl border bg-[var(--surface-card)] text-xs"
                          />
                        </>
                      )}

                      <button type="submit" disabled={busy} className="ks-btn-primary text-xs">
                        <Award className="w-4 h-4" />
                        {busy
                          ? 'Sending Offer Letter...'
                          : offerMode === 'uploaded'
                          ? 'Upload & Send Offer Letter'
                          : 'Generate Branded Offer Letter & Send'}
                      </button>
                    </form>
                  )}
                </div>
              </div>

              {/* Feature #4: Live Team Scorecard Voting + Internal Private Notes */}
              <div className="ks-card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase text-[var(--text-muted)]">
                    <Lock className="w-3.5 h-3.5 text-[#164C39] dark:text-[#DDF792]" /> Live Team Voting &amp; Private Notes (Company-Scoped)
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={voteBusy}
                      onClick={() => submitTeamVote('approve', scoreProof)}
                      className="ks-badge-lime px-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ThumbsUp className="w-3 h-3" /> Approve ({(selectedApp.votes || []).filter((v: any) => v.vote === 'approve').length})
                    </button>
                    <button
                      type="button"
                      disabled={voteBusy}
                      onClick={() => submitTeamVote('maybe', scoreProof)}
                      className="ks-pill-surface px-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <HelpCircle className="w-3 h-3" /> Maybe ({(selectedApp.votes || []).filter((v: any) => v.vote === 'maybe').length})
                    </button>
                    <button
                      type="button"
                      disabled={voteBusy}
                      onClick={() => submitTeamVote('pass', scoreProof)}
                      className="ks-pill-surface px-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ThumbsDown className="w-3 h-3" /> Pass ({(selectedApp.votes || []).filter((v: any) => v.vote === 'pass').length})
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  {(selectedApp.privateNotes || []).map((n: any) => (
                    <div key={n.id} className="p-3 rounded-xl bg-[#F8F6EF] text-xs">
                      <div className="flex justify-between font-semibold text-[#164C39]">
                        <span>{n.author_name}</span>
                        <span className="text-[#1C2720]/50">{formatIST(n.created_at)}</span>
                      </div>
                      <p className="text-[#1C2720]/85 mt-1">{n.body}</p>
                    </div>
                  ))}
                </div>
                <form onSubmit={addPrivateNote} className="flex flex-col sm:flex-row gap-2">
                  <input
                    value={privateNote}
                    onChange={(e) => setPrivateNote(e.target.value)}
                    placeholder="Add private reviewer note (never visible to student)..."
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl border bg-white text-xs"
                  />
                  <select
                    value={scoreProof}
                    onChange={(e) => setScoreProof(Number(e.target.value))}
                    className="min-h-[44px] px-3 rounded-xl border bg-white text-xs"
                  >
                    <option value={5}>Proof Score: 5/5</option>
                    <option value={4}>Proof Score: 4/5</option>
                    <option value={3}>Proof Score: 3/5</option>
                    <option value={2}>Proof Score: 2/5</option>
                  </select>
                  <button type="submit" disabled={busy} className="ks-btn-secondary text-xs">
                    Save Note
                  </button>
                </form>
              </div>

              {/* Live Candidate Thread */}
              <div className="ks-card p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-display font-bold text-base">
                    <MessageSquare className="w-4 h-4 text-[#164C39] dark:text-[#DDF792]" /> Candidate Conversation (Live Sync)
                  </div>
                  {presenceOthers.length > 0 && (
                    <span className="text-xs font-bold text-[#164C39] dark:text-[#DDF792] inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      {presenceOthers.some((o) => o.typing)
                        ? `${blindMode ? 'Candidate' : presenceOthers.find((o) => o.typing)?.fullName} is typing...`
                        : `${blindMode ? 'Candidate' : presenceOthers[0].fullName} is online now`}
                    </span>
                  )}
                </div>
                <div className="max-h-64 overflow-y-auto space-y-2.5 p-3 rounded-xl bg-[#F8F6EF]/60">
                  {messages.length === 0 ? (
                    <p className="text-xs text-[#1C2720]/60 text-center py-4">No messages yet. Say hello to {selectedApp.student_name}!</p>
                  ) : (
                    messages.map((m) => {
                      const mine = m.sender_id === actor?.id;
                      return (
                        <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                          <div
                            className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs ${
                              mine ? 'bg-[#164C39] text-white' : 'bg-white border border-[#1C2720]/10 text-[#1C2720]'
                            }`}
                          >
                            <div className={`font-bold text-[10px] mb-0.5 ${mine ? 'text-[#DDF792]' : 'text-[#164C39] dark:text-[#DDF792]'}`}>
                              {m.sender_name}
                            </div>
                            <div className="whitespace-pre-wrap break-words leading-relaxed">
                              {(m.body || '').split(/(https?:\/\/[^\s]+)/gi).map((part: string, i: number) =>
                                /^https?:\/\//i.test(part) ? (
                                  <a
                                    key={i}
                                    href={part}
                                    target="_blank"
                                    rel="noreferrer"
                                    className={`underline font-bold break-all ${mine ? 'text-[#DDF792]' : 'text-[#164C39] dark:text-[#DDF792]'}`}
                                  >
                                    {part}
                                  </a>
                                ) : (
                                  <React.Fragment key={i}>{part}</React.Fragment>
                                )
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                <form onSubmit={sendMessage} className="flex gap-2">
                  <input
                    value={msgDraft}
                    onChange={(e) => {
                      setMsgDraft(e.target.value);
                      if (selectedApp?.conversation_id) {
                        adminFetch(`/v1/conversations/${selectedApp.conversation_id}/typing`, {
                          method: 'POST',
                          body: JSON.stringify({ isTyping: true }),
                        }).catch(() => {});
                      }
                    }}
                    placeholder={`Message ${displayNameFor(selectedApp)}...`}
                    className="flex-1 min-h-[44px] px-4 rounded-full border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-xs"
                  />
                  <button type="submit" disabled={busy || !msgDraft.trim()} className="ks-btn-primary text-xs">
                    <Send className="w-4 h-4" /> Send
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </AdminShell>
  );
}

