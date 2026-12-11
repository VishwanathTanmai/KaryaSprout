'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Flame,
  MessageCircle,
  Repeat2,
  Send,
  Share2,
  UserPlus,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Image as ImageIcon,
  Search,
  Sparkles,
  Trash2,
  SmilePlus,
  MessageSquare,
  X,
  Clock,
  Globe,
  Linkedin,
  GraduationCap,
  MapPin,
  Download,
  Mic,
  User as UserIcon,
} from 'lucide-react';
import { adminFetch, formatIST } from '@/lib/api';
import { useAdminAuth } from '@/components/AdminAuthProvider';
import { AdminShell } from '@/components/AdminShell';
import { AnimatedAvatar3D } from '@/components/AnimatedAvatar3D';

const EMOJI_PALETTE = [
  { emoji: '🔥', label: 'Fire' },
  { emoji: '🚀', label: 'Ship It' },
  { emoji: '👏', label: 'Clap' },
  { emoji: '💡', label: 'Brilliant' },
  { emoji: '❤️', label: 'Love' },
  { emoji: '🤯', label: 'Mind Blown' },
  { emoji: '⚡', label: 'Fast' },
  { emoji: '🎯', label: 'Spot On' },
  { emoji: '🏆', label: 'Winner' },
  { emoji: '🙌', label: 'Respect' },
  { emoji: '💻', label: 'Clean Code' },
  { emoji: '🌱', label: 'Sprout' },
];

const CATEGORIES = [
  { id: 'hiring_shoutout', label: 'Hiring Shoutout' },
  { id: 'startup_update', label: 'Startup Update' },
  { id: 'build_in_public', label: 'Build in Public' },
  { id: 'project_showcase', label: 'Product / Project Showcase' },
  { id: 'prototype', label: 'Prototype / Challenge' },
  { id: 'ai_code', label: 'Engineering / AI' },
];

export default function AdminPostsPage() {
  const { actor, lastEvent } = useAdminAuth();
  const [posts, setPosts] = useState<any[]>([]);
  const [connections, setConnections] = useState<{ incoming: any[]; outgoing: any[]; connected: any[] }>({
    incoming: [],
    outgoing: [],
    connected: [],
  });
  const [conversations, setConversations] = useState<any[]>([]);
  const [filter, setFilter] = useState<'all' | 'talent' | 'founders' | 'mine'>('all');
  const [q, setQ] = useState('');
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Composer state
  const [category, setCategory] = useState('hiring_shoutout');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [projectUrl, setProjectUrl] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [mediaDataUrl, setMediaDataUrl] = useState('');
  const [mediaName, setMediaName] = useState('');
  const [posting, setPosting] = useState(false);

  // Interactive controls
  const [openEmojiFor, setOpenEmojiFor] = useState<string | null>(null);
  const [openCommentsFor, setOpenCommentsFor] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [repostTarget, setRepostTarget] = useState<any | null>(null);
  const [repostNote, setRepostNote] = useState('');
  const [shareTarget, setShareTarget] = useState<any | null>(null);
  const [shareMode, setShareMode] = useState<'candidate' | 'thread'>('candidate');
  const [shareCandidates, setShareCandidates] = useState<any[]>([]);
  const [shareCandidateQuery, setShareCandidateQuery] = useState('');
  const [shareRecipientId, setShareRecipientId] = useState('');
  const [shareConvId, setShareConvId] = useState('');
  const [shareNote, setShareNote] = useState('');
  const [connectTarget, setConnectTarget] = useState<any | null>(null);
  const [connectMessage, setConnectMessage] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Full Candidate / Member Profile Modal (opened when clicking any name in comments or posts)
  const [profileModalData, setProfileModalData] = useState<{
    profile: any;
    recentPosts: any[];
    connection: any;
  } | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const openUserProfile = async (profileId: string) => {
    setProfileLoading(true);
    setProfileModalData(null);
    try {
      const res = await adminFetch<{ profile: any; recentPosts: any[]; connection: any }>(
        `/v1/posts/profiles/${profileId}`
      );
      setProfileModalData(res);
    } catch (err: any) {
      setError(err.message || 'Could not load candidate profile');
    } finally {
      setProfileLoading(false);
    }
  };

  const openShareModal = async (post: any) => {
    setShareTarget(post);
    setShareNote('');
    setShareCandidateQuery('');
    setShareMode('candidate');
    setShareRecipientId('');
    try {
      const res = await adminFetch<{ targets: any[] }>('/v1/posts/share-targets');
      setShareCandidates(res.targets || []);
    } catch {
      setShareCandidates([]);
    }
  };

  // Built-in Live Direct Talent Chat Drawer
  const [activeChatConvId, setActiveChatConvId] = useState<string | null>(null);
  const [activeChatTitle, setActiveChatTitle] = useState<string>('Direct Talent Chat');
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [chatPresence, setChatPresence] = useState<any[]>([]);

  const loadFeed = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (filter !== 'all') qs.set('filter', filter);
      if (q.trim()) qs.set('q', q.trim());
      const res = await adminFetch<{ posts: any[]; syncedAt: string }>(`/v1/posts?${qs.toString()}`);
      setPosts(res.posts || []);
      setSyncedAt(res.syncedAt);
    } catch (err: any) {
      setError(err.message);
    }
  }, [filter, q]);

  const loadSocial = useCallback(async () => {
    if (!actor) return;
    try {
      const [cRes, convRes] = await Promise.all([
        adminFetch<{ incoming: any[]; outgoing: any[]; connected: any[] }>('/v1/connections'),
        adminFetch<{ conversations: any[] }>('/v1/conversations'),
      ]);
      setConnections({
        incoming: cRes.incoming || [],
        outgoing: cRes.outgoing || [],
        connected: cRes.connected || [],
      });
      const list = convRes.conversations || [];
      setConversations(list);
      if (!shareConvId && list[0]?.id) setShareConvId(list[0].id);
    } catch {
      // ignore
    }
  }, [actor, shareConvId]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  useEffect(() => {
    loadSocial();
  }, [loadSocial]);

  useEffect(() => {
    if (!lastEvent) return;
    if (['post', 'connection', 'conversation'].includes(lastEvent.aggregateType)) {
      loadFeed();
      loadSocial();
    }
  }, [lastEvent, loadFeed, loadSocial]);

  useEffect(() => {
    const t = setInterval(() => {
      loadFeed();
      if (actor) loadSocial();
    }, 6000);
    return () => clearInterval(t);
  }, [loadFeed, loadSocial, actor]);

  const loadChatMessages = useCallback(async (convId: string) => {
    try {
      const [mRes, pRes] = await Promise.all([
        adminFetch<{ messages: any[] }>(`/v1/conversations/${convId}/messages`),
        adminFetch<{ others: any[] }>(`/v1/conversations/${convId}/presence`),
      ]);
      setChatMessages(mRes.messages || []);
      setChatPresence(pRes.others || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!activeChatConvId) return;
    loadChatMessages(activeChatConvId);
    const t = setInterval(() => loadChatMessages(activeChatConvId), 2500);
    return () => clearInterval(t);
  }, [activeChatConvId, loadChatMessages]);

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setError('Please pick an image under 3 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setMediaDataUrl(String(reader.result || ''));
      setMediaName(file.name);
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const createPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setPosting(true);
    setError(null);
    try {
      const tags = tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 10);
      await adminFetch('/v1/posts', {
        method: 'POST',
        body: JSON.stringify({
          category,
          title: title.trim(),
          body: body.trim(),
          projectUrl: projectUrl.trim(),
          mediaDataUrl,
          tags,
        }),
      });
      setTitle('');
      setBody('');
      setProjectUrl('');
      setTagsText('');
      setMediaDataUrl('');
      setMediaName('');
      setNotice('Post published live to both the Founder & Young Talent feeds!');
      await loadFeed();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setPosting(false);
    }
  };

  const toggleReaction = async (postId: string, emoji: string) => {
    try {
      const res = await adminFetch<{ reactions: any[] }>(`/v1/posts/${postId}/react`, {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      });
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, reactions: res.reactions } : p)));
    } catch (err: any) {
      setError(err.message);
    }
  };

  const addComment = async (postId: string, e: React.FormEvent) => {
    e.preventDefault();
    const text = (commentDrafts[postId] || '').trim();
    if (!text) return;
    setBusyId(`comment-${postId}`);
    try {
      await adminFetch(`/v1/posts/${postId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body: text }),
      });
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
      setOpenCommentsFor((prev) => ({ ...prev, [postId]: true }));
      await loadFeed();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const submitRepost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repostTarget) return;
    setBusyId(`repost-${repostTarget.id}`);
    try {
      await adminFetch(`/v1/posts/${repostTarget.id}/repost`, {
        method: 'POST',
        body: JSON.stringify({ note: repostNote.trim() }),
      });
      setRepostTarget(null);
      setRepostNote('');
      setNotice('Reposted live to the community feed!');
      await loadFeed();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const submitShareInbox = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shareTarget) return;
    const useCandidate = shareMode === 'candidate';
    if (useCandidate && !shareRecipientId) {
      setError('Please select which candidate or member to share this post with.');
      return;
    }
    if (!useCandidate && !shareConvId) {
      setError('Select an Inbox thread to share this post.');
      return;
    }
    setBusyId(`share-${shareTarget.id}`);
    try {
      const payload = useCandidate
        ? { recipientProfileId: shareRecipientId, note: shareNote.trim() }
        : { conversationId: shareConvId, note: shareNote.trim() };
      const chosen = shareCandidates.find((c) => c.id === shareRecipientId);
      await adminFetch(`/v1/posts/${shareTarget.id}/share-inbox`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setShareTarget(null);
      setShareNote('');
      setShareRecipientId('');
      setNotice(
        useCandidate && chosen
          ? `Shared post directly to ${chosen.full_name}'s Inbox!`
          : 'Shared directly into Inbox conversation!'
      );
      await Promise.all([loadFeed(), loadSocial()]);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const submitConnectRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!connectTarget) return;
    setBusyId(`connect-${connectTarget.id}`);
    try {
      const res = await adminFetch<{ alreadyConnected?: boolean; conversationId?: string }>('/v1/connections/request', {
        method: 'POST',
        body: JSON.stringify({
          recipientId: connectTarget.author_id,
          postId: connectTarget.id,
          message:
            connectMessage.trim() ||
            `We loved your build "${connectTarget.title}" — would love to connect and speak with you!`,
        }),
      });
      setConnectTarget(null);
      setConnectMessage('');
      if (res.alreadyConnected && res.conversationId) {
        setActiveChatTitle(connectTarget.author_name);
        setActiveChatConvId(res.conversationId);
      } else {
        setNotice(`Connection request sent to ${connectTarget.author_name}! Once accepted, you can speak live right here.`);
      }
      await Promise.all([loadFeed(), loadSocial()]);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const respondConnection = async (reqRow: any, status: 'accepted' | 'declined') => {
    setBusyId(`conn-${reqRow.id}`);
    try {
      const res = await adminFetch<{ conversationId?: string }>(`/v1/connections/${reqRow.id}/respond`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      await Promise.all([loadFeed(), loadSocial()]);
      if (status === 'accepted' && res.conversationId) {
        setNotice(`Connected with ${reqRow.requester_name}! Live direct chat is now open.`);
        setActiveChatTitle(reqRow.requester_name);
        setActiveChatConvId(res.conversationId);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const sendDirectChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChatConvId || !chatDraft.trim() || !actor) return;
    const text = chatDraft.trim();
    setChatDraft('');
    try {
      await adminFetch(`/v1/conversations/${activeChatConvId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body: text, idempotencyKey: `achat-${actor.id}-${Date.now()}` }),
      });
      await loadChatMessages(activeChatConvId);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const deletePost = async (postId: string) => {
    if (!confirm('Delete this post?')) return;
    await adminFetch(`/v1/posts/${postId}`, { method: 'DELETE' });
    await loadFeed();
  };

  return (
    <AdminShell
      title="Young Talent Posts & Discovery Feed"
      subtitle="See what young builders are shipping in real time — react, comment, repost, share to inbox, or connect & speak directly."
      onRefresh={() => {
        loadFeed();
        loadSocial();
      }}
      syncedAt={syncedAt}
    >
      {error && <div className="mb-4 p-3.5 rounded-2xl bg-[#A6412C]/10 text-xs font-bold text-[#A6412C]">{error}</div>}
      {notice && (
        <div className="mb-4 p-3.5 rounded-2xl ks-badge-lime text-xs font-bold flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {notice}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="underline text-[11px]">
            Dismiss
          </button>
        </div>
      )}

      {/* Incoming Connection Requests Banner */}
      {connections.incoming.length > 0 && (
        <div className="mb-5 space-y-2.5">
          {connections.incoming.map((reqRow) => (
            <div
              key={reqRow.id}
              className="ks-card p-4 border-2 border-[#164C39] dark:border-[#DDF792] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <AnimatedAvatar3D
                  name={reqRow.requester_name}
                  gender={reqRow.requester_gender}
                  avatarId={reqRow.requester_avatar_id || undefined}
                  size="xs"
                  showBubble={false}
                  interactive={false}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="ks-badge-lime text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                      🤝 Connect Request
                    </span>
                    <span className="text-sm font-bold text-[var(--text-ink)]">
                      {reqRow.requester_name} wants to connect &amp; speak with your team!
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">“{reqRow.message}”</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busyId === `conn-${reqRow.id}`}
                  onClick={() => respondConnection(reqRow, 'accepted')}
                  className="ks-btn-primary text-xs !min-h-[38px] px-4"
                >
                  <MessageSquare className="w-3.5 h-3.5" /> Accept &amp; Speak
                </button>
                <button
                  type="button"
                  disabled={busyId === `conn-${reqRow.id}`}
                  onClick={() => respondConnection(reqRow, 'declined')}
                  className="ks-btn-secondary text-xs !min-h-[38px] px-3"
                >
                  <XCircle className="w-3.5 h-3.5" /> Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Main Feed & Founder Post Composer */}
        <div className="lg:col-span-8 space-y-5">
          <form onSubmit={createPost} className="ks-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display font-bold text-base">
                <Flame className="w-4 h-4 text-[#164C39] dark:text-[#DDF792]" />
                Post Startup Update or Hiring Shoutout to Young Talent
              </div>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="min-h-[34px] px-3 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs font-bold"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Headline (e.g. Looking for a sharp Next.js + AI Intern to ship v2 with us)"
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm font-semibold"
            />
            <textarea
              required
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Share what your startup is building, challenge prompts for young talent, or product milestones..."
              className="w-full p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                value={projectUrl}
                onChange={(e) => setProjectUrl(e.target.value)}
                placeholder="Product / Role / Demo URL (optional)"
                className="min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs"
              />
              <input
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="Tags (comma-separated: Hiring, AI, Frontend, Founder)"
                className="min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs"
              />
            </div>

            {mediaDataUrl && (
              <div className="relative rounded-xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-2">
                <img src={mediaDataUrl} alt="Upload preview" className="max-h-56 rounded-lg mx-auto object-contain" />
                <button
                  type="button"
                  onClick={() => {
                    setMediaDataUrl('');
                    setMediaName('');
                  }}
                  className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#1C2720] text-white text-[11px] font-bold"
                >
                  Remove {mediaName ? `(${mediaName.slice(0, 14)})` : ''}
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="ks-btn-secondary !min-h-[38px] px-3.5 text-xs cursor-pointer">
                <ImageIcon className="w-3.5 h-3.5" /> Add Image / Banner
                <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
              </label>
              <button type="submit" disabled={posting} className="ks-btn-primary !min-h-[40px] px-5 text-xs">
                <Sparkles className="w-3.5 h-3.5" /> {posting ? 'Publishing Live...' : 'Publish Post'}
              </button>
            </div>
          </form>

          {/* Feed Filter & Search */}
          <div className="ks-card p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all', label: 'All Posts' },
                { id: 'talent', label: 'Young Talent Builds' },
                { id: 'founders', label: 'Founders & Startups' },
                { id: 'mine', label: 'My Posts' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFilter(t.id as any)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                    filter === t.id ? 'ks-badge-lime' : 'ks-pill-surface'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-2.5" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search projects, skills, or talent..."
                className="w-full min-h-[34px] pl-8 pr-3 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs"
              />
            </div>
          </div>

          {posts.length === 0 ? (
            <div className="ks-card p-10 text-center space-y-2">
              <div className="font-display text-lg font-bold">No posts yet</div>
              <p className="text-xs text-[var(--text-muted)]">
                Publish a founder update above or wait for young builders to showcase their projects live!
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {posts.map((post) => {
                const isMine = actor?.id === post.author_id;
                const conn = post.connection;
                const commentsOpen = Boolean(openCommentsFor[post.id]) || (post.comments?.length || 0) <= 2;
                return (
                  <article key={post.id} className="ks-card ks-card-3d-lift p-5 space-y-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <AnimatedAvatar3D
                          name={post.author_name}
                          gender={post.author_gender}
                          avatarId={post.author_avatar_id || undefined}
                          size="xs"
                          showBubble={false}
                          interactive={false}
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openUserProfile(post.author_id)}
                              className="font-display font-bold text-sm text-[var(--text-ink)] hover:text-[#164C39] dark:hover:text-[#DDF792] hover:underline text-left cursor-pointer"
                            >
                              {post.author_name}
                            </button>
                            <span className="ks-badge-lime text-[10px] font-bold px-2 py-0.5 rounded-full">
                              {post.author_role === 'student'
                                ? 'Young Talent'
                                : post.author_org_name
                                ? `Founder · ${post.author_org_name}`
                                : 'Founder / Admin'}
                            </span>
                            {post.author_builder_score > 0 && post.author_role === 'student' && (
                              <span className="ks-pill-surface text-[10px] font-bold px-2 py-0.5 rounded-full">
                                Builder Score {post.author_builder_score}/100
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 mt-0.5">
                            <Clock className="w-3 h-3" /> {formatIST(post.created_at)}
                            {post.author_degree ? ` · ${post.author_degree}` : ''}
                            {post.author_city ? ` · ${post.author_city}` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {!isMine && actor && (
                          conn?.status === 'accepted' && conn.conversationId ? (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveChatTitle(post.author_name);
                                setActiveChatConvId(conn.conversationId);
                              }}
                              className="ks-btn-primary !min-h-[34px] px-3 text-xs"
                            >
                              <MessageSquare className="w-3.5 h-3.5" /> Speak to Talent
                            </button>
                          ) : conn?.status === 'pending' && conn.direction === 'outgoing' ? (
                            <span className="ks-pill-surface text-[11px] font-bold px-3 py-1 rounded-full">
                              ⏳ Connect Request Sent
                            </span>
                          ) : conn?.status === 'pending' && conn.direction === 'incoming' ? (
                            <button
                              type="button"
                              onClick={() => respondConnection({ id: conn.id, requester_name: post.author_name }, 'accepted')}
                              className="ks-btn-lime !min-h-[34px] px-3 text-xs"
                            >
                              Accept &amp; Speak
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setConnectTarget(post);
                                setConnectMessage(
                                  `Hi ${post.author_name}! We loved your work "${post.title}" — let's connect and speak about building together!`
                                );
                              }}
                              className="ks-btn-lime !min-h-[34px] px-3.5 text-xs"
                            >
                              <UserPlus className="w-3.5 h-3.5" /> Connect &amp; Speak
                            </button>
                          )
                        )}
                        {isMine && (
                          <button
                            type="button"
                            onClick={() => deletePost(post.id)}
                            title="Delete post"
                            className="w-8 h-8 rounded-full hover:bg-[#A6412C]/10 text-[#A6412C] flex items-center justify-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      {post.repost_of_id && (
                        <div className="text-xs font-bold text-[#164C39] dark:text-[#DDF792] flex items-center gap-1.5">
                          <Repeat2 className="w-3.5 h-3.5" /> Reposted
                        </div>
                      )}
                      {!post.repost_of_id && (
                        <h3 className="font-display font-bold text-lg text-[var(--text-ink)]">{post.title}</h3>
                      )}
                      <p className="text-sm text-[var(--text-ink)] whitespace-pre-wrap leading-relaxed">{post.body}</p>

                      {post.project_url && (
                        <a
                          href={post.project_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#164C39] dark:text-[#DDF792] hover:underline"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> {post.project_url}
                        </a>
                      )}

                      {post.media_data_url && (
                        <img
                          src={post.media_data_url}
                          alt={post.title}
                          className="w-full max-h-96 object-contain rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]"
                        />
                      )}

                      {post.repostOf && (
                        <div className="p-4 rounded-2xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] space-y-1.5">
                          <div className="text-xs font-bold text-[#164C39] dark:text-[#DDF792]">
                            Original by {post.repostOf.author_name}
                            {post.repostOf.author_org_name ? ` · ${post.repostOf.author_org_name}` : ''}
                          </div>
                          <div className="font-display font-bold text-sm">{post.repostOf.title}</div>
                          <p className="text-xs text-[var(--text-ink)] whitespace-pre-wrap">{post.repostOf.body}</p>
                          {post.repostOf.project_url && (
                            <a
                              href={post.repostOf.project_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#164C39] dark:text-[#DDF792] underline"
                            >
                              <ExternalLink className="w-3 h-3" /> {post.repostOf.project_url}
                            </a>
                          )}
                          {post.repostOf.media_data_url && (
                            <img
                              src={post.repostOf.media_data_url}
                              alt={post.repostOf.title}
                              className="max-h-64 rounded-xl object-contain mt-2"
                            />
                          )}
                        </div>
                      )}

                      {Array.isArray(post.tags) && post.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {post.tags.map((t: string) => (
                            <span
                              key={t}
                              className="px-2.5 py-0.5 rounded-full bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-[11px] font-semibold"
                            >
                              #{t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* 12+ Emoji Reactions */}
                    <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(post.reactions || []).map((r: any) => (
                          <button
                            key={r.emoji}
                            type="button"
                            onClick={() => toggleReaction(post.id, r.emoji)}
                            className={`px-2.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1 transition-transform active:scale-95 ${
                              r.reactedByMe ? 'ks-badge-lime' : 'ks-pill-surface'
                            }`}
                          >
                            <span>{r.emoji}</span>
                            <span>{r.count}</span>
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setOpenEmojiFor(openEmojiFor === post.id ? null : post.id)}
                          className="ks-pill-surface px-2.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1"
                        >
                          <SmilePlus className="w-3.5 h-3.5" /> React
                        </button>
                      </div>

                      {openEmojiFor === post.id && (
                        <div className="p-2.5 rounded-2xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] flex flex-wrap gap-1.5">
                          {EMOJI_PALETTE.map((em) => {
                            const active = (post.reactions || []).some((r: any) => r.emoji === em.emoji && r.reactedByMe);
                            return (
                              <button
                                key={em.emoji}
                                type="button"
                                onClick={() => toggleReaction(post.id, em.emoji)}
                                title={em.label}
                                className={`px-2.5 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1 transition-all hover:scale-105 ${
                                  active ? 'ks-badge-lime' : 'bg-[var(--surface-card)] border border-[var(--border-subtle)]'
                                }`}
                              >
                                <span className="text-sm">{em.emoji}</span>
                                <span className="text-[10px]">{em.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setOpenCommentsFor((p) => ({ ...p, [post.id]: !p[post.id] }))}
                          className="ks-pill-surface px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> Comments ({post.comments?.length || 0})
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRepostTarget(post);
                            setRepostNote('');
                          }}
                          className="ks-pill-surface px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Repeat2 className="w-3.5 h-3.5" /> Repost ({post.repost_count || 0})
                        </button>
                        <button
                          type="button"
                          onClick={() => openShareModal(post)}
                          className="ks-pill-surface px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Share2 className="w-3.5 h-3.5" /> Share in Inbox ({post.share_count || 0})
                        </button>
                      </div>
                    </div>

                    {commentsOpen && (
                      <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2.5">
                        {(post.comments || []).map((c: any) => (
                          <div
                            key={c.id}
                            className="p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => openUserProfile(c.author_id)}
                                title="View candidate profile"
                                className="font-bold text-[#164C39] dark:text-[#DDF792] hover:underline inline-flex items-center gap-1 text-left cursor-pointer"
                              >
                                <UserIcon className="w-3 h-3 shrink-0" />
                                <span>
                                  {c.author_name}
                                  {c.author_org_name ? ` · ${c.author_org_name}` : c.author_role === 'student' ? ' · Young Talent' : ''}
                                </span>
                              </button>
                              <span className="text-[10px] text-[var(--text-muted)]">{formatIST(c.created_at)}</span>
                            </div>
                            <p className="text-[var(--text-ink)]">{c.body}</p>
                          </div>
                        ))}
                        <form onSubmit={(e) => addComment(post.id, e)} className="flex gap-2">
                          <input
                            value={commentDrafts[post.id] || ''}
                            onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                            placeholder="Write founder feedback or ask a question..."
                            className="flex-1 min-h-[38px] px-3.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs"
                          />
                          <button
                            type="submit"
                            disabled={busyId === `comment-${post.id}`}
                            className="ks-btn-primary !min-h-[38px] px-4 text-xs"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        </form>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Rail: Direct Talent Chats & Outgoing Connect Requests */}
        <div className="lg:col-span-4 space-y-4">
          <div className="ks-card p-5 space-y-3">
            <h3 className="font-display font-bold text-base">Direct Talent Chats ({connections.connected.length})</h3>
            {connections.connected.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                Spot great work on the feed and click <strong>Connect &amp; Speak</strong>. Once the builder accepts, live 1-on-1 chat appears right here.
              </p>
            ) : (
              <div className="space-y-2">
                {connections.connected.map((c) => {
                  const isRequester = c.requester_id === actor?.id;
                  const otherName = isRequester ? c.recipient_name : c.requester_name;
                  return (
                    <div
                      key={c.id}
                      className="p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{otherName}</div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate">
                          {c.post_title || 'Connected Young Talent'}
                        </div>
                      </div>
                      {c.conversation_id && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveChatTitle(otherName);
                            setActiveChatConvId(c.conversation_id);
                          }}
                          className="ks-btn-primary !min-h-[32px] px-3 text-[11px] shrink-0"
                        >
                          Speak
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {connections.outgoing.length > 0 && (
            <div className="ks-card p-5 space-y-2.5">
              <h3 className="font-display font-bold text-sm">Pending Sent Requests ({connections.outgoing.length})</h3>
              {connections.outgoing.map((r) => (
                <div key={r.id} className="p-2.5 rounded-xl bg-[var(--surface-muted)] text-xs flex justify-between items-center gap-2">
                  <span className="font-semibold truncate">{r.recipient_name}</span>
                  <span className="text-[10px] font-bold text-[var(--text-muted)]">Awaiting Accept</span>
                </div>
              ))}
            </div>
          )}

          {conversations.length > 0 && (
            <div className="ks-card p-5 space-y-2.5">
              <h3 className="font-display font-bold text-sm">All Active Inbox Threads ({conversations.length})</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {conversations.map((cv) => (
                  <button
                    key={cv.id}
                    type="button"
                    onClick={() => {
                      setActiveChatTitle(cv.other_name || cv.student_name || cv.subject);
                      setActiveChatConvId(cv.id);
                    }}
                    className="w-full text-left p-2.5 rounded-xl bg-[var(--surface-muted)] hover:border-[#164C39] border border-[var(--border-subtle)] text-xs"
                  >
                    <div className="font-bold truncate">{cv.other_name || cv.student_name}</div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">{cv.last_message_body || cv.subject}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal: Repost */}
      {repostTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={submitRepost} className="ks-card p-6 w-full max-w-md space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">Repost to Feed</h3>
              <button type="button" onClick={() => setRepostTarget(null)}><X className="w-4 h-4" /></button>
            </div>
            <div className="p-3 rounded-xl bg-[var(--surface-muted)] text-xs">
              <strong>{repostTarget.author_name}:</strong> {repostTarget.title}
            </div>
            <textarea
              rows={3}
              value={repostNote}
              onChange={(e) => setRepostNote(e.target.value)}
              placeholder="Add founder shoutout or commentary (optional)..."
              className="w-full p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs"
            />
            <button type="submit" disabled={Boolean(busyId)} className="ks-btn-primary w-full text-xs">
              <Repeat2 className="w-4 h-4" /> Repost Now
            </button>
          </form>
        </div>
      )}

      {/* Modal: Share in Inbox — Ask which Candidate / Member to Share To */}
      {shareTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={submitShareInbox} className="ks-card p-6 w-full max-w-lg space-y-3.5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-lg">Share Post to Which Candidate?</h3>
                <p className="text-xs text-[var(--text-muted)]">Select a candidate, young builder, or existing Inbox thread.</p>
              </div>
              <button type="button" onClick={() => setShareTarget(null)}><X className="w-4 h-4" /></button>
            </div>
            <div className="p-3 rounded-xl bg-[var(--surface-muted)] text-xs">
              <strong>{shareTarget.title}</strong> by {shareTarget.author_name}
            </div>

            <div className="inline-flex p-1 rounded-full bg-[var(--surface-muted)] border border-[var(--border-subtle)] w-full">
              <button
                type="button"
                onClick={() => setShareMode('candidate')}
                className={`flex-1 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  shareMode === 'candidate' ? 'ks-badge-lime' : 'text-[var(--text-muted)]'
                }`}
              >
                Pick Candidate / Member ({shareCandidates.length})
              </button>
              <button
                type="button"
                onClick={() => setShareMode('thread')}
                className={`flex-1 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  shareMode === 'thread' ? 'ks-badge-lime' : 'text-[var(--text-muted)]'
                }`}
              >
                Existing Inbox Thread ({conversations.length})
              </button>
            </div>

            {shareMode === 'candidate' ? (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-3" />
                  <input
                    value={shareCandidateQuery}
                    onChange={(e) => setShareCandidateQuery(e.target.value)}
                    placeholder="Search candidate name, skill, or college..."
                    className="w-full min-h-[38px] pl-9 pr-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs"
                  />
                </div>
                <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                  {shareCandidates
                    .filter((c) => {
                      if (!shareCandidateQuery.trim()) return true;
                      const needle = shareCandidateQuery.trim().toLowerCase();
                      return (
                        String(c.full_name || '').toLowerCase().includes(needle) ||
                        String(c.headline || '').toLowerCase().includes(needle) ||
                        String(c.college_name || '').toLowerCase().includes(needle) ||
                        (c.skills || []).some((sk: string) => sk.toLowerCase().includes(needle))
                      );
                    })
                    .map((cand) => {
                      const selected = shareRecipientId === cand.id;
                      return (
                        <button
                          key={cand.id}
                          type="button"
                          onClick={() => setShareRecipientId(cand.id)}
                          className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2.5 ${
                            selected
                              ? 'border-[#164C39] dark:border-[#DDF792] bg-[#DDF792]/25'
                              : 'border-[var(--border-subtle)] bg-[var(--surface-muted)] hover:border-[#164C39]/50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <AnimatedAvatar3D
                              name={cand.full_name}
                              gender={cand.gender}
                              avatarId={cand.avatar_id || undefined}
                              size="xs"
                              showBubble={false}
                              interactive={false}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold truncate">{cand.full_name}</div>
                              <div className="text-[11px] text-[var(--text-muted)] truncate">
                                {cand.primary_role === 'student'
                                  ? [cand.degree, cand.college_name, cand.city].filter(Boolean).join(' · ') || 'Young Talent Candidate'
                                  : cand.org_name || 'Founder / Admin'}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {cand.builder_score > 0 && (
                              <span className="ks-badge-lime text-[10px] font-bold px-2 py-0.5 rounded-full">
                                {cand.builder_score}/100
                              </span>
                            )}
                            {selected && <CheckCircle2 className="w-4 h-4 text-[#164C39] dark:text-[#DDF792]" />}
                          </div>
                        </button>
                      );
                    })}
                  {shareCandidates.length === 0 && (
                    <p className="text-xs text-[var(--text-muted)] text-center py-4">No other users found yet.</p>
                  )}
                </div>
              </div>
            ) : (
              <select
                value={shareConvId}
                onChange={(e) => setShareConvId(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-xs font-semibold"
              >
                <option value="">Select an Inbox thread...</option>
                {conversations.map((cv) => (
                  <option key={cv.id} value={cv.id}>
                    {cv.other_name || cv.student_name} — {cv.subject}
                  </option>
                ))}
              </select>
            )}

            <input
              value={shareNote}
              onChange={(e) => setShareNote(e.target.value)}
              placeholder="Add a note for the chat (optional)..."
              className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs"
            />
            <button
              type="submit"
              disabled={(shareMode === 'candidate' ? !shareRecipientId : !shareConvId) || Boolean(busyId)}
              className="ks-btn-primary w-full text-xs"
            >
              <Share2 className="w-4 h-4" />{' '}
              {shareMode === 'candidate' && shareRecipientId
                ? `Share to ${shareCandidates.find((c) => c.id === shareRecipientId)?.full_name || 'Candidate'}'s Inbox`
                : 'Send to Inbox Chat'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Full Candidate / Member Profile (Clicked from Comments or Post Header) */}
      {(profileLoading || profileModalData) && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="ks-card p-6 w-full max-w-2xl max-h-[88vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-3 min-w-0">
                {profileModalData?.profile && (
                  <AnimatedAvatar3D
                    name={profileModalData.profile.full_name}
                    gender={profileModalData.profile.gender}
                    avatarId={profileModalData.profile.avatar_id || undefined}
                    size="sm"
                    showBubble={false}
                  />
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display font-bold text-xl">
                      {profileLoading ? 'Loading candidate profile...' : profileModalData?.profile?.full_name}
                    </h3>
                    {profileModalData?.profile && (
                      <span className="ks-badge-lime text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                        {profileModalData.profile.primary_role === 'student'
                          ? 'Young Talent Candidate'
                          : profileModalData.profile.org_name
                          ? `Founder · ${profileModalData.profile.org_name}`
                          : 'Founder / Admin'}
                      </span>
                    )}
                    {profileModalData && profileModalData.profile?.builder_score > 0 && (
                      <span className="ks-pill-surface text-[10px] font-bold px-2.5 py-0.5 rounded-full">
                        Builder Score {profileModalData.profile.builder_score}/100
                        {profileModalData.profile.builder_tier ? ` · ${profileModalData.profile.builder_tier}` : ''}
                      </span>
                    )}
                  </div>
                  {profileModalData?.profile && (
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      {profileModalData.profile.email ? `${profileModalData.profile.email}` : ''}
                      {profileModalData.profile.mobile_number ? ` · ${profileModalData.profile.mobile_number}` : ''}
                      {profileModalData.profile.headline ? ` · ${profileModalData.profile.headline}` : ''}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProfileModalData(null);
                  setProfileLoading(false);
                }}
                className="w-8 h-8 rounded-full hover:bg-[var(--surface-muted)] flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {profileModalData?.profile && (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[var(--surface-muted)] border border-[var(--border-subtle)]">
                  <div className="flex items-start gap-2">
                    <GraduationCap className="w-4 h-4 text-[#164C39] dark:text-[#DDF792] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Education / Org</div>
                      <div className="font-semibold">
                        {profileModalData.profile.primary_role === 'student'
                          ? [
                              profileModalData.profile.degree,
                              profileModalData.profile.college_name,
                              profileModalData.profile.graduation_year,
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'Builder'
                          : profileModalData.profile.org_name || 'Partner Organization'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[#164C39] dark:text-[#DDF792] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Location &amp; Availability</div>
                      <div className="font-semibold">
                        {[profileModalData.profile.city, profileModalData.profile.availability].filter(Boolean).join(' · ') || 'India'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Links, Resume Download & Connect */}
                <div className="flex flex-wrap items-center gap-2">
                  {profileModalData.profile.portfolio_url && (
                    <a
                      href={profileModalData.profile.portfolio_url}
                      target="_blank"
                      rel="noreferrer"
                      className="ks-btn-secondary !min-h-[34px] px-3 text-xs"
                    >
                      <Globe className="w-3.5 h-3.5" /> Portfolio <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {profileModalData.profile.linkedin_url && (
                    <a
                      href={profileModalData.profile.linkedin_url}
                      target="_blank"
                      rel="noreferrer"
                      className="ks-btn-secondary !min-h-[34px] px-3 text-xs"
                    >
                      <Linkedin className="w-3.5 h-3.5" /> LinkedIn <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {profileModalData.profile.resume_data_url && (
                    <a
                      href={profileModalData.profile.resume_data_url}
                      download={profileModalData.profile.resume_filename || 'Candidate_Resume.pdf'}
                      className="ks-btn-primary !min-h-[34px] px-3.5 text-xs"
                    >
                      <Download className="w-3.5 h-3.5" /> Download Resume ({profileModalData.profile.resume_filename || 'File'})
                    </a>
                  )}
                  {actor && actor.id !== profileModalData.profile.id && (
                    profileModalData.connection?.status === 'accepted' && profileModalData.connection.conversationId ? (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveChatTitle(profileModalData.profile.full_name);
                          setActiveChatConvId(profileModalData.connection.conversationId);
                          setProfileModalData(null);
                        }}
                        className="ks-btn-primary !min-h-[34px] px-3.5 text-xs"
                      >
                        <MessageSquare className="w-3.5 h-3.5" /> Speak to Talent
                      </button>
                    ) : profileModalData.connection?.status === 'pending' ? (
                      <span className="ks-pill-surface px-3 py-1.5 rounded-full font-bold text-[11px]">
                        ⏳ Connection Request Pending
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          const p = profileModalData.profile;
                          setProfileModalData(null);
                          setConnectTarget({ id: null, author_id: p.id, author_name: p.full_name, title: p.headline || 'your profile' });
                          setConnectMessage(`Hi ${p.full_name}! We saw your profile on KaryaSprout Posts — let's connect and speak!`);
                        }}
                        className="ks-btn-lime !min-h-[34px] px-3.5 text-xs"
                      >
                        <UserPlus className="w-3.5 h-3.5" /> Connect &amp; Speak
                      </button>
                    )
                  )}
                </div>

                {profileModalData.profile.voice_intro_data_url && (
                  <div className="p-3.5 rounded-2xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] space-y-1.5">
                    <div className="font-bold text-[#164C39] dark:text-[#DDF792] flex items-center gap-1.5">
                      <Mic className="w-3.5 h-3.5" /> 30-Second Voice Pitch
                    </div>
                    <audio controls src={profileModalData.profile.voice_intro_data_url} className="w-full h-9" />
                  </div>
                )}

                {Array.isArray(profileModalData.profile.skills) && profileModalData.profile.skills.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Core Skills</div>
                    <div className="flex flex-wrap gap-1.5">
                      {profileModalData.profile.skills.map((sk: string) => (
                        <span key={sk} className="px-2.5 py-0.5 rounded-full bg-[var(--surface-muted)] border border-[var(--border-subtle)] font-semibold">
                          {sk}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {(profileModalData.profile.structured_profile?.summary ||
                  profileModalData.profile.experience_summary ||
                  profileModalData.profile.resume_extracted_summary ||
                  profileModalData.profile.poster_bio) && (
                  <div className="p-3.5 rounded-2xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] space-y-1">
                    <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">About / Summary</div>
                    <p className="leading-relaxed">
                      {profileModalData.profile.structured_profile?.summary ||
                        profileModalData.profile.experience_summary ||
                        profileModalData.profile.resume_extracted_summary ||
                        profileModalData.profile.poster_bio}
                    </p>
                  </div>
                )}

                {Array.isArray(profileModalData.profile.structured_profile?.projects) &&
                  profileModalData.profile.structured_profile.projects.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Projects</div>
                      <ul className="list-disc pl-4 space-y-1">
                        {profileModalData.profile.structured_profile.projects.slice(0, 4).map((pr: string, idx: number) => (
                          <li key={idx}>{pr}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                {Array.isArray(profileModalData.recentPosts) && profileModalData.recentPosts.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
                    <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Recent Posts</div>
                    {profileModalData.recentPosts.map((rp: any) => (
                      <div key={rp.id} className="p-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border-subtle)]">
                        <div className="font-bold">{rp.title}</div>
                        <p className="text-[11px] text-[var(--text-muted)] line-clamp-2 mt-0.5">{rp.body}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Send Connection Request to Young Talent */}
      {connectTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={submitConnectRequest} className="ks-card p-6 w-full max-w-md space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">Connect &amp; Speak → {connectTarget.author_name}</h3>
              <button type="button" onClick={() => setConnectTarget(null)}><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Send a direct request to connect over “{connectTarget.title}”. As soon as {connectTarget.author_name} accepts, live 1-on-1 chat opens in real time!
            </p>
            <textarea
              rows={3}
              required
              value={connectMessage}
              onChange={(e) => setConnectMessage(e.target.value)}
              className="w-full p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs"
            />
            <button type="submit" disabled={Boolean(busyId)} className="ks-btn-primary w-full text-xs">
              <UserPlus className="w-4 h-4" /> Send Connect Request
            </button>
          </form>
        </div>
      )}

      {/* Built-in Live Direct Chat Drawer */}
      {activeChatConvId && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end">
          <div className="bg-[var(--surface-card)] text-[var(--text-ink)] w-full max-w-md h-full flex flex-col shadow-2xl border-l border-[var(--border-subtle)]">
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <div>
                <div className="font-display font-bold text-base">{activeChatTitle}</div>
                <div className="text-[11px] text-[#164C39] dark:text-[#DDF792] font-semibold">
                  {chatPresence.some((o) => o.typing)
                    ? `${chatPresence.find((o) => o.typing)?.fullName} is typing...`
                    : chatPresence.some((o) => o.online)
                    ? 'Online now · Live sync'
                    : 'Direct Talent Chat'}
                </div>
              </div>
              <button type="button" onClick={() => setActiveChatConvId(null)} className="w-8 h-8 rounded-full hover:bg-[var(--surface-muted)] flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {chatMessages.map((m) => {
                const mine = m.sender_id === actor?.id;
                return (
                  <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs whitespace-pre-wrap break-words ${
                        mine ? 'bg-[#164C39] text-white' : 'bg-[var(--surface-muted)] border border-[var(--border-subtle)]'
                      }`}
                    >
                      <div className={`text-[10px] font-bold mb-0.5 ${mine ? 'text-[#DDF792]' : 'text-[#164C39] dark:text-[#DDF792]'}`}>
                        {m.sender_name}
                      </div>
                      {m.body}
                    </div>
                  </div>
                );
              })}
            </div>
            <form onSubmit={sendDirectChat} className="p-3 border-t border-[var(--border-subtle)] flex gap-2">
              <input
                value={chatDraft}
                onChange={(e) => {
                  setChatDraft(e.target.value);
                  adminFetch(`/v1/conversations/${activeChatConvId}/typing`, {
                    method: 'POST',
                    body: JSON.stringify({ isTyping: true }),
                  }).catch(() => {});
                }}
                placeholder="Speak directly with this builder..."
                className="flex-1 min-h-[42px] px-3.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs"
              />
              <button type="submit" disabled={!chatDraft.trim()} className="ks-btn-primary !min-h-[42px] px-4 text-xs">
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
}

