import express from 'express';
import cors from 'cors';
import { z } from 'zod';
import {
  ENV,
  query,
  withTransaction,
  insertOutboxEvent,
  requireAuth,
  optionalAuth,
  hasOrgAccess,
  AppError,
  asyncHandler,
  errorHandler,
} from '@karyasprout/shared';

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '10mb' }));

const ALLOWED_POST_EMOJIS = ['🔥', '🚀', '👏', '💡', '❤️', '🤯', '⚡', '🎯', '🏆', '🙌', '💻', '🌱'] as const;

const SCAM_FEE_PATTERN =
  /\b(registration fee|security deposit|training fee|pay to apply|processing fee|deposit required|pay rs\.?|upi to unlock|transfer fee|onboarding fee)\b/i;

app.get('/health', async (_req, res) => {
  try {
    await query('SELECT 1');
    res.json({ service: 'messaging-service', status: 'ok', port: ENV.MESSAGING_SERVICE_PORT });
  } catch (err) {
    res.status(503).json({ service: 'messaging-service', status: 'degraded', error: String(err) });
  }
});

// List participant-scoped conversations with unread count and last message preview
app.get(
  '/v1/conversations',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const actor = req.actor!;
    const orgIds = actor.memberships.map((m) => m.organizationId);

    const result = await query(
      `SELECT c.id, c.application_id, c.listing_id, c.organization_id, c.student_id, c.subject,
              c.conversation_type, c.is_blocked, c.blocked_by, c.last_message_at,
              COALESCE(o.name,
                (SELECT p2.full_name FROM ks_conversation_members cm2
                 JOIN ks_profiles p2 ON p2.id = cm2.profile_id
                 WHERE cm2.conversation_id = c.id AND cm2.profile_id != $1
                 LIMIT 1),
                'Direct Connection'
              ) AS startup_name,
              COALESCE(o.slug, '') AS startup_slug,
              s.full_name AS student_name, s.avatar_initials AS student_initials,
              (SELECT p2.full_name FROM ks_conversation_members cm2
               JOIN ks_profiles p2 ON p2.id = cm2.profile_id
               WHERE cm2.conversation_id = c.id AND cm2.profile_id != $1
               LIMIT 1) AS other_name,
              (SELECT p2.primary_role FROM ks_conversation_members cm2
               JOIN ks_profiles p2 ON p2.id = cm2.profile_id
               WHERE cm2.conversation_id = c.id AND cm2.profile_id != $1
               LIMIT 1) AS other_role,
              a.stage AS application_stage,
              cm.last_read_at,
              (SELECT m.body FROM ks_messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message_body,
              (SELECT m.sender_id FROM ks_messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_sender_id,
              (SELECT COUNT(*)::int FROM ks_messages m
               WHERE m.conversation_id = c.id
                 AND m.sender_id != $1
                 AND m.created_at > COALESCE(cm.last_read_at, '1970-01-01'::timestamptz)) AS unread_count
       FROM ks_conversations c
       LEFT JOIN ks_organizations o ON o.id = c.organization_id
       JOIN ks_profiles s ON s.id = c.student_id
       LEFT JOIN ks_applications a ON a.id = c.application_id
       LEFT JOIN ks_conversation_members cm ON cm.conversation_id = c.id AND cm.profile_id = $1
       WHERE c.student_id = $1
          OR (c.organization_id IS NOT NULL AND c.organization_id = ANY($2::uuid[]))
          OR EXISTS (SELECT 1 FROM ks_conversation_members cmx WHERE cmx.conversation_id = c.id AND cmx.profile_id = $1)
       ORDER BY c.last_message_at DESC`,
      [actor.id, orgIds]
    );

    res.json({
      conversations: result.rows,
      syncedAt: new Date().toISOString(),
    });
  })
);

// Fetch messages in a conversation (strictly participant-only)
app.get(
  '/v1/conversations/:id/messages',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const convRes = await query<{
      id: string;
      student_id: string;
      organization_id: string;
      subject: string;
      is_blocked: boolean;
      blocked_by: string | null;
      application_id: string | null;
    }>(`SELECT * FROM ks_conversations WHERE id = $1`, [req.params.id]);

    if (convRes.rows.length === 0) {
      throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found.');
    }
    const conv = convRes.rows[0];
    const memberCheck = await query(
      `SELECT 1 FROM ks_conversation_members WHERE conversation_id = $1 AND profile_id = $2 LIMIT 1`,
      [conv.id, req.actor!.id]
    );
    const isParticipant =
      conv.student_id === req.actor!.id ||
      (Boolean(conv.organization_id) && hasOrgAccess(req.actor!, conv.organization_id)) ||
      memberCheck.rows.length > 0;

    if (!isParticipant) {
      throw new AppError(403, 'PARTICIPANT_ONLY', 'You are not a participant in this conversation.');
    }

    const msgs = await query(
      `SELECT m.id, m.conversation_id, m.sender_id, m.body, m.idempotency_key, m.created_at,
              p.full_name AS sender_name, p.avatar_initials AS sender_initials, p.primary_role AS sender_role
       FROM ks_messages m
       JOIN ks_profiles p ON p.id = m.sender_id
       WHERE m.conversation_id = $1
       ORDER BY m.created_at ASC`,
      [conv.id]
    );

    // Update read marker
    await query(
      `INSERT INTO ks_conversation_members (conversation_id, profile_id, member_role, last_read_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (conversation_id, profile_id) DO UPDATE SET last_read_at = NOW()`,
      [conv.id, req.actor!.id, conv.student_id === req.actor!.id ? 'student' : 'founder_team']
    );

    res.json({
      conversation: conv,
      messages: msgs.rows,
      syncedAt: new Date().toISOString(),
    });
  })
);

// Send message with server-derived sender_id, idempotency_key deduplication, and atomic outbox commit
app.post(
  '/v1/conversations/:id/messages',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      body: z.string().min(1).max(3000),
      idempotencyKey: z.string().min(4).max(120),
    });
    const data = schema.parse(req.body);

    const convRes = await query<{
      id: string;
      student_id: string;
      organization_id: string;
      application_id: string | null;
      is_blocked: boolean;
    }>(`SELECT id, student_id, organization_id, application_id, is_blocked FROM ks_conversations WHERE id = $1`, [
      req.params.id,
    ]);

    if (convRes.rows.length === 0) {
      throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found.');
    }
    const conv = convRes.rows[0];
    const memberCheck = await query(
      `SELECT 1 FROM ks_conversation_members WHERE conversation_id = $1 AND profile_id = $2 LIMIT 1`,
      [conv.id, req.actor!.id]
    );
    const isStudent = conv.student_id === req.actor!.id;
    const isFounderTeam = Boolean(conv.organization_id) && hasOrgAccess(req.actor!, conv.organization_id);
    const isDirectMember = memberCheck.rows.length > 0;

    if (!isStudent && !isFounderTeam && !isDirectMember) {
      throw new AppError(403, 'PARTICIPANT_ONLY', 'You cannot post to a conversation you do not belong to.');
    }
    if (conv.is_blocked) {
      throw new AppError(403, 'CONVERSATION_BLOCKED', 'This conversation has been blocked.');
    }

    // Automation 4: Real-Time Zero-Fee Scam Shield in Chat
    const autoCfgRes = conv.organization_id
      ? await query<{
          auto_scam_shield_enabled: boolean;
          auto_away_enabled: boolean;
          auto_away_message: string;
        }>(`SELECT auto_scam_shield_enabled, auto_away_enabled, auto_away_message FROM ks_org_automations WHERE organization_id = $1`, [
          conv.organization_id,
        ])
      : { rows: [] };
    const autoCfg = autoCfgRes.rows[0] || {
      auto_scam_shield_enabled: true,
      auto_away_enabled: false,
      auto_away_message: '',
    };

    if (autoCfg.auto_scam_shield_enabled && SCAM_FEE_PATTERN.test(data.body)) {
      if (conv.organization_id) {
        await query(
          `INSERT INTO ks_automation_runs (organization_id, rule_key, status, summary, target_type, target_id, metadata)
           VALUES ($1, 'auto_scam_blocked', 'blocked', $2, 'conversation', $3, $4::jsonb)`,
          [
            conv.organization_id,
            `Blocked forbidden fee/deposit request in chat thread`,
            conv.id,
            JSON.stringify({ senderId: req.actor!.id }),
          ]
        );
      }
      throw new AppError(
        400,
        'SCAM_SHIELD_BLOCKED',
        'KaryaSprout Zero-Fee Scam Shield blocked this message: requesting registration fees, training fees, or deposits from candidates is strictly prohibited.'
      );
    }

    const result = await withTransaction(async (client) => {
      // Idempotency check per sender
      const existing = await client.query(
        `SELECT m.*, p.full_name AS sender_name, p.avatar_initials AS sender_initials, p.primary_role AS sender_role
         FROM ks_messages m
         JOIN ks_profiles p ON p.id = m.sender_id
         WHERE m.sender_id = $1 AND m.idempotency_key = $2`,
        [req.actor!.id, data.idempotencyKey]
      );
      if (existing.rows.length > 0) {
        return { message: existing.rows[0], deduplicated: true };
      }

      const ins = await client.query(
        `INSERT INTO ks_messages (conversation_id, sender_id, body, idempotency_key)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [conv.id, req.actor!.id, data.body.trim(), data.idempotencyKey]
      );

      await client.query(`UPDATE ks_conversations SET last_message_at = NOW() WHERE id = $1`, [conv.id]);

      // Track first founder reply SLA metric if founder replies
      if (isFounderTeam && conv.application_id) {
        await client.query(
          `UPDATE ks_applications SET first_founder_reply_at = COALESCE(first_founder_reply_at, NOW()) WHERE id = $1`,
          [conv.application_id]
        );
      }

      const orgMembers = conv.organization_id
        ? await client.query<{ profile_id: string }>(
            `SELECT profile_id FROM ks_memberships WHERE organization_id = $1 AND status = 'active'`,
            [conv.organization_id]
          )
        : { rows: [] };
      const convMembers = await client.query<{ profile_id: string }>(
        `SELECT profile_id FROM ks_conversation_members WHERE conversation_id = $1`,
        [conv.id]
      );

      const recipients = Array.from(
        new Set([
          conv.student_id,
          ...orgMembers.rows.map((r) => r.profile_id),
          ...convMembers.rows.map((r) => r.profile_id),
        ])
      );

      // Atomic outbox event — keep message text out of broadcast payload; send IDs only!
      await insertOutboxEvent(client, {
        channel: `conversation:${conv.id}`,
        eventType: 'message.created',
        aggregateType: 'conversation',
        aggregateId: conv.id,
        recipientIds: recipients,
        payload: { messageId: ins.rows[0].id },
      });

      // Automation 5: Founder Auto-Responder (Away Message) when student messages
      if (isStudent && autoCfg.auto_away_enabled && autoCfg.auto_away_message.trim() && orgMembers.rows.length > 0) {
        const recentAway = await client.query(
          `SELECT 1 FROM ks_messages
           WHERE conversation_id = $1
             AND idempotency_key LIKE 'auto-away:%'
             AND created_at > NOW() - INTERVAL '6 hours'
           LIMIT 1`,
          [conv.id]
        );
        if (recentAway.rows.length === 0) {
          const founderSenderId = orgMembers.rows[0].profile_id;
          const awayKey = `auto-away:${conv.id}:${Date.now()}`;
          const awayIns = await client.query(
            `INSERT INTO ks_messages (conversation_id, sender_id, body, idempotency_key)
             VALUES ($1, $2, $3, $4)
             RETURNING id`,
            [conv.id, founderSenderId, `🤖 Auto-Reply: ${autoCfg.auto_away_message.trim()}`, awayKey]
          );
          await client.query(`UPDATE ks_conversations SET last_message_at = NOW() WHERE id = $1`, [conv.id]);
          await client.query(
            `INSERT INTO ks_automation_runs (organization_id, rule_key, summary, target_type, target_id, metadata)
             VALUES ($1, 'auto_away_reply', $2, 'conversation', $3, $4::jsonb)`,
            [
              conv.organization_id,
              `Sent automated away reply to ${req.actor!.fullName}`,
              conv.id,
              JSON.stringify({ messageId: awayIns.rows[0].id }),
            ]
          );
          await insertOutboxEvent(client, {
            channel: `conversation:${conv.id}`,
            eventType: 'message.created',
            aggregateType: 'conversation',
            aggregateId: conv.id,
            recipientIds: recipients,
            payload: { messageId: awayIns.rows[0].id, automated: true },
          });
        }
      }

      return {
        message: {
          ...ins.rows[0],
          sender_name: req.actor!.fullName,
          sender_role: req.actor!.primaryRole,
        },
        deduplicated: false,
      };
    });

    res.status(result.deduplicated ? 200 : 201).json(result);
  })
);

// Block / Unblock conversation
app.post(
  '/v1/conversations/:id/block',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const { blocked } = z.object({ blocked: z.boolean() }).parse(req.body);
    const convRes = await query<{ id: string; student_id: string; organization_id: string }>(
      `SELECT id, student_id, organization_id FROM ks_conversations WHERE id = $1`,
      [req.params.id]
    );
    if (convRes.rows.length === 0) throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found.');
    const conv = convRes.rows[0];
    const memberCheck = await query(
      `SELECT 1 FROM ks_conversation_members WHERE conversation_id = $1 AND profile_id = $2 LIMIT 1`,
      [conv.id, req.actor!.id]
    );
    if (
      conv.student_id !== req.actor!.id &&
      !(Boolean(conv.organization_id) && hasOrgAccess(req.actor!, conv.organization_id)) &&
      memberCheck.rows.length === 0
    ) {
      throw new AppError(403, 'PARTICIPANT_ONLY', 'Not authorized.');
    }

    const updated = await query(
      `UPDATE ks_conversations
       SET is_blocked = $2, blocked_by = CASE WHEN $2 = true THEN $3::uuid ELSE NULL END
       WHERE id = $1 RETURNING *`,
      [conv.id, blocked, req.actor!.id]
    );
    res.json({ conversation: updated.rows[0] });
  })
);

// Real-Time In-Memory Presence & Typing Indicators (Zero External APIs)
const conversationPresence = new Map<
  string,
  Map<string, { fullName: string; role: string; typingUntil: number; lastSeenAt: number }>
>();

app.post(
  '/v1/conversations/:id/typing',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const convId = String(req.params.id);
    const { isTyping } = z.object({ isTyping: z.boolean().default(true) }).parse(req.body || {});
    let map = conversationPresence.get(convId);
    if (!map) {
      map = new Map();
      conversationPresence.set(convId, map);
    }
    const now = Date.now();
    map.set(req.actor!.id, {
      fullName: req.actor!.fullName,
      role: req.actor!.primaryRole,
      typingUntil: isTyping ? now + 4500 : 0,
      lastSeenAt: now,
    });
    res.json({ ok: true, ts: now });
  })
);

app.get(
  '/v1/conversations/:id/presence',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const convId = String(req.params.id);
    let map = conversationPresence.get(convId);
    if (!map) {
      map = new Map();
      conversationPresence.set(convId, map);
    }
    const now = Date.now();
    // Record caller's own heartbeat
    const prev = map.get(req.actor!.id);
    map.set(req.actor!.id, {
      fullName: req.actor!.fullName,
      role: req.actor!.primaryRole,
      typingUntil: prev?.typingUntil || 0,
      lastSeenAt: now,
    });

    const others: Array<{ userId: string; fullName: string; role: string; online: boolean; typing: boolean }> = [];
    for (const [uid, info] of map.entries()) {
      if (uid === req.actor!.id) continue;
      if (now - info.lastSeenAt > 120_000) continue;
      others.push({
        userId: uid,
        fullName: info.fullName,
        role: info.role,
        online: now - info.lastSeenAt < 25_000,
        typing: info.typingUntil > now,
      });
    }
    res.json({ others, syncedAt: new Date().toISOString() });
  })
);

// ============================================================================
// YOUNG TALENT POSTS FEED (12+ Emoji Reactions, Comments, Reposts, Share-to-Inbox)
// ============================================================================

app.get(
  '/v1/posts',
  optionalAuth(),
  asyncHandler(async (req, res) => {
    const filter = typeof req.query.filter === 'string' ? req.query.filter : 'all';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const tag = typeof req.query.tag === 'string' ? req.query.tag.trim() : '';
    const viewerId = req.actor?.id || null;

    const params: unknown[] = [];
    const conds: string[] = [];

    if (filter === 'talent') {
      conds.push(`po.author_role = 'student'`);
    } else if (filter === 'founders') {
      conds.push(`po.author_role != 'student'`);
    } else if (filter === 'mine' && viewerId) {
      params.push(viewerId);
      conds.push(`po.author_id = $${params.length}`);
    }

    if (q) {
      params.push(`%${q}%`);
      const idx = params.length;
      conds.push(
        `(po.title ILIKE $${idx} OR po.body ILIKE $${idx} OR p.full_name ILIKE $${idx} OR COALESCE(o.name, '') ILIKE $${idx})`
      );
    }
    if (tag) {
      params.push(tag.toLowerCase());
      conds.push(`EXISTS (SELECT 1 FROM unnest(po.tags) t WHERE LOWER(t) = $${params.length})`);
    }

    const whereSql = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';
    const postsRes = await query(
      `SELECT po.*,
              p.full_name AS author_name, p.primary_role AS author_primary_role,
              p.headline AS author_headline, p.city AS author_city,
              p.avatar_initials AS author_initials, p.avatar_id AS author_avatar_id, p.gender AS author_gender,
              p.linkedin_url AS author_linkedin_url, p.portfolio_url AS author_portfolio_url,
              COALESCE(o.name, '') AS author_org_name, COALESCE(o.slug, '') AS author_org_slug,
              COALESCE(o.verification_status, '') AS author_org_status,
              GREATEST(COALESCE(sp.resume_score, 0), COALESCE(lb.total_score, 0)) AS author_builder_score,
              COALESCE(sp.college_name, lb.college_name, '') AS author_college,
              COALESCE(sp.degree, lb.degree, '') AS author_degree,
              COALESCE(sp.skills, lb.skills, '{}') AS author_skills,
              (SELECT COUNT(*)::int FROM ks_posts rp WHERE rp.repost_of_id = po.id) AS repost_count
       FROM ks_posts po
       JOIN ks_profiles p ON p.id = po.author_id
       LEFT JOIN ks_organizations o ON o.id = po.organization_id
       LEFT JOIN ks_student_profiles sp ON sp.profile_id = po.author_id
       LEFT JOIN ks_leaderboard_entries lb ON lb.profile_id = po.author_id
       ${whereSql}
       ORDER BY po.created_at DESC
       LIMIT 60`,
      params
    );

    const rows = postsRes.rows;
    const postIds = rows.map((r) => r.id);
    const repostIds = Array.from(new Set(rows.map((r) => r.repost_of_id).filter(Boolean)));
    const allLookupIds = Array.from(new Set([...postIds, ...repostIds]));

    const reactionsByPost = new Map<string, Array<{ emoji: string; count: number; reactedByMe: boolean }>>();
    const commentsByPost = new Map<string, any[]>();
    const origById = new Map<string, any>();

    if (allLookupIds.length > 0) {
      const reactRes = await query<{ post_id: string; emoji: string; cnt: number; reacted_by_me: boolean }>(
        `SELECT post_id, emoji, COUNT(*)::int AS cnt,
                BOOL_OR(profile_id = $2::uuid) AS reacted_by_me
         FROM ks_post_reactions
         WHERE post_id = ANY($1::uuid[])
         GROUP BY post_id, emoji
         ORDER BY cnt DESC, emoji ASC`,
        [allLookupIds, viewerId]
      );
      for (const r of reactRes.rows) {
        const list = reactionsByPost.get(r.post_id) || [];
        list.push({ emoji: r.emoji, count: r.cnt, reactedByMe: Boolean(r.reacted_by_me) });
        reactionsByPost.set(r.post_id, list);
      }

      const commRes = await query(
        `SELECT c.*, p.full_name AS author_name, p.primary_role AS author_role,
                p.avatar_id AS author_avatar_id, p.gender AS author_gender,
                (SELECT o2.name FROM ks_memberships m2 JOIN ks_organizations o2 ON o2.id = m2.organization_id
                 WHERE m2.profile_id = c.author_id AND m2.status = 'active' LIMIT 1) AS author_org_name
         FROM ks_post_comments c
         JOIN ks_profiles p ON p.id = c.author_id
         WHERE c.post_id = ANY($1::uuid[])
         ORDER BY c.created_at ASC`,
        [postIds]
      );
      for (const c of commRes.rows) {
        const list = commentsByPost.get(c.post_id) || [];
        list.push(c);
        commentsByPost.set(c.post_id, list);
      }
    }

    if (repostIds.length > 0) {
      const origRes = await query(
        `SELECT po.id, po.author_id, po.author_role, po.category, po.title, po.body,
                po.project_url, po.media_data_url, po.tags, po.created_at,
                p.full_name AS author_name, p.avatar_id AS author_avatar_id, p.gender AS author_gender,
                COALESCE(o.name, '') AS author_org_name
         FROM ks_posts po
         JOIN ks_profiles p ON p.id = po.author_id
         LEFT JOIN ks_organizations o ON o.id = po.organization_id
         WHERE po.id = ANY($1::uuid[])`,
        [repostIds]
      );
      for (const o of origRes.rows) origById.set(o.id, o);
    }

    // Connection status per author for the signed-in viewer
    const connByAuthor = new Map<string, { id: string; status: string; direction: string; conversationId: string | null }>();
    if (viewerId && rows.length > 0) {
      const authorIds = Array.from(new Set(rows.map((r) => r.author_id).filter((id) => id !== viewerId)));
      if (authorIds.length > 0) {
        const connRes = await query<{
          id: string;
          requester_id: string;
          recipient_id: string;
          status: string;
          conversation_id: string | null;
        }>(
          `SELECT id, requester_id, recipient_id, status, conversation_id
           FROM ks_connection_requests
           WHERE (requester_id = $1 AND recipient_id = ANY($2::uuid[]))
              OR (recipient_id = $1 AND requester_id = ANY($2::uuid[]))
           ORDER BY CASE WHEN status = 'accepted' THEN 0 WHEN status = 'pending' THEN 1 ELSE 2 END, created_at DESC`,
          [viewerId, authorIds]
        );
        for (const c of connRes.rows) {
          const otherId = c.requester_id === viewerId ? c.recipient_id : c.requester_id;
          if (!connByAuthor.has(otherId)) {
            connByAuthor.set(otherId, {
              id: c.id,
              status: c.status,
              direction: c.requester_id === viewerId ? 'outgoing' : 'incoming',
              conversationId: c.conversation_id,
            });
          }
        }
      }
    }

    res.json({
      emojis: ALLOWED_POST_EMOJIS,
      posts: rows.map((r) => ({
        ...r,
        reactions: reactionsByPost.get(r.id) || [],
        comments: commentsByPost.get(r.id) || [],
        repostOf: r.repost_of_id ? origById.get(r.repost_of_id) || null : null,
        connection: connByAuthor.get(r.author_id) || null,
      })),
      syncedAt: new Date().toISOString(),
    });
  })
);

app.post(
  '/v1/posts',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        category: z
          .enum(['project_showcase', 'build_in_public', 'prototype', 'design', 'ai_code', 'startup_update', 'hiring_shoutout'])
          .default('project_showcase'),
        title: z.string().trim().min(2, 'Add a headline for your post').max(180),
        body: z.string().trim().min(5, 'Share a few details about what you built or are looking for').max(4000),
        projectUrl: z.string().trim().max(400).optional().default(''),
        mediaDataUrl: z.string().max(6_000_000).optional().default(''),
        tags: z.array(z.string().trim().min(1).max(32)).max(10).optional().default([]),
      })
      .parse(req.body || {});

    const cleanUrl = /^https?:\/\//i.test(body.projectUrl) ? body.projectUrl : '';
    const orgId = req.actor!.memberships[0]?.organizationId || null;

    const post = await withTransaction(async (client) => {
      const ins = await client.query(
        `INSERT INTO ks_posts (author_id, organization_id, author_role, category, title, body, project_url, media_data_url, tags)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING *`,
        [req.actor!.id, orgId, req.actor!.primaryRole, body.category, body.title, body.body, cleanUrl, body.mediaDataUrl, body.tags]
      );
      await insertOutboxEvent(client, {
        channel: 'posts:feed',
        eventType: 'post.created',
        aggregateType: 'post',
        aggregateId: ins.rows[0].id,
        recipientIds: [req.actor!.id],
        payload: { authorRole: req.actor!.primaryRole },
      });
      return ins.rows[0];
    });

    res.status(201).json({ post });
  })
);

app.delete(
  '/v1/posts/:id',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const del = await query(`DELETE FROM ks_posts WHERE id = $1 AND author_id = $2 RETURNING id`, [
      req.params.id,
      req.actor!.id,
    ]);
    if (del.rows.length === 0) throw new AppError(404, 'POST_NOT_FOUND', 'Post not found or not owned by you.');
    res.json({ deleted: true, id: req.params.id });
  })
);

app.post(
  '/v1/posts/:id/react',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const { emoji } = z.object({ emoji: z.enum(ALLOWED_POST_EMOJIS) }).parse(req.body || {});
    const postRes = await query<{ id: string; author_id: string }>(`SELECT id, author_id FROM ks_posts WHERE id = $1`, [
      req.params.id,
    ]);
    if (postRes.rows.length === 0) throw new AppError(404, 'POST_NOT_FOUND', 'Post not found.');

    const existing = await query(
      `SELECT 1 FROM ks_post_reactions WHERE post_id = $1 AND profile_id = $2 AND emoji = $3`,
      [postRes.rows[0].id, req.actor!.id, emoji]
    );

    let reacted = false;
    if (existing.rows.length > 0) {
      await query(`DELETE FROM ks_post_reactions WHERE post_id = $1 AND profile_id = $2 AND emoji = $3`, [
        postRes.rows[0].id,
        req.actor!.id,
        emoji,
      ]);
      reacted = false;
    } else {
      await query(
        `INSERT INTO ks_post_reactions (post_id, profile_id, emoji) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
        [postRes.rows[0].id, req.actor!.id, emoji]
      );
      reacted = true;
      await query(
        `INSERT INTO ks_outbox (channel, event_type, aggregate_type, aggregate_id, recipient_ids, payload)
         VALUES ('posts:feed', 'post.reacted', 'post', $1, $2, $3::jsonb)`,
        [postRes.rows[0].id, Array.from(new Set([postRes.rows[0].author_id, req.actor!.id])), JSON.stringify({ emoji })]
      );
    }

    const updated = await query<{ emoji: string; cnt: number; reacted_by_me: boolean }>(
      `SELECT emoji, COUNT(*)::int AS cnt, BOOL_OR(profile_id = $2::uuid) AS reacted_by_me
       FROM ks_post_reactions WHERE post_id = $1 GROUP BY emoji ORDER BY cnt DESC, emoji ASC`,
      [postRes.rows[0].id, req.actor!.id]
    );
    res.json({
      reacted,
      emoji,
      reactions: updated.rows.map((r) => ({ emoji: r.emoji, count: r.cnt, reactedByMe: Boolean(r.reacted_by_me) })),
    });
  })
);

app.post(
  '/v1/posts/:id/comments',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const { body } = z.object({ body: z.string().trim().min(1, 'Write a comment first').max(1500) }).parse(req.body || {});
    const postRes = await query<{ id: string; author_id: string }>(`SELECT id, author_id FROM ks_posts WHERE id = $1`, [
      req.params.id,
    ]);
    if (postRes.rows.length === 0) throw new AppError(404, 'POST_NOT_FOUND', 'Post not found.');

    const comment = await withTransaction(async (client) => {
      const ins = await client.query(
        `INSERT INTO ks_post_comments (post_id, author_id, body) VALUES ($1, $2, $3) RETURNING *`,
        [postRes.rows[0].id, req.actor!.id, body]
      );
      await insertOutboxEvent(client, {
        channel: 'posts:feed',
        eventType: 'post.commented',
        aggregateType: 'post',
        aggregateId: postRes.rows[0].id,
        recipientIds: Array.from(new Set([postRes.rows[0].author_id, req.actor!.id])),
        payload: { commentId: ins.rows[0].id },
      });
      return ins.rows[0];
    });

    res.status(201).json({
      comment: {
        ...comment,
        author_name: req.actor!.fullName,
        author_role: req.actor!.primaryRole,
      },
    });
  })
);

app.post(
  '/v1/posts/:id/repost',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const { note } = z.object({ note: z.string().trim().max(1500).optional().default('') }).parse(req.body || {});
    const origRes = await query<{ id: string; author_id: string; title: string; repost_of_id: string | null }>(
      `SELECT id, author_id, title, repost_of_id FROM ks_posts WHERE id = $1`,
      [req.params.id]
    );
    if (origRes.rows.length === 0) throw new AppError(404, 'POST_NOT_FOUND', 'Original post not found.');
    const rootId = origRes.rows[0].repost_of_id || origRes.rows[0].id;
    const orgId = req.actor!.memberships[0]?.organizationId || null;

    const repost = await withTransaction(async (client) => {
      const ins = await client.query(
        `INSERT INTO ks_posts (author_id, organization_id, author_role, category, title, body, repost_of_id)
         VALUES ($1, $2, $3, 'repost', $4, $5, $6)
         RETURNING *`,
        [
          req.actor!.id,
          orgId,
          req.actor!.primaryRole,
          `Reposted: ${origRes.rows[0].title}`,
          note || `Sharing this awesome work by our KaryaSprout community!`,
          rootId,
        ]
      );
      await insertOutboxEvent(client, {
        channel: 'posts:feed',
        eventType: 'post.reposted',
        aggregateType: 'post',
        aggregateId: rootId,
        recipientIds: Array.from(new Set([origRes.rows[0].author_id, req.actor!.id])),
        payload: { repostId: ins.rows[0].id },
      });
      return ins.rows[0];
    });

    res.status(201).json({ repost });
  })
);

app.post(
  '/v1/posts/:id/share-inbox',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const data = z
      .object({
        conversationId: z.string().uuid().optional(),
        recipientProfileId: z.string().uuid().optional(),
        note: z.string().trim().max(600).optional().default(''),
      })
      .parse(req.body || {});

    if (!data.conversationId && !data.recipientProfileId) {
      throw new AppError(400, 'TARGET_REQUIRED', 'Choose a conversation or recipient to share this post in Inbox.');
    }

    const postRes = await query<{
      id: string;
      title: string;
      body: string;
      project_url: string;
      author_name: string;
      author_role: string;
    }>(
      `SELECT po.id, po.title, po.body, po.project_url, p.full_name AS author_name, po.author_role
       FROM ks_posts po JOIN ks_profiles p ON p.id = po.author_id
       WHERE po.id = $1`,
      [req.params.id]
    );
    const post = postRes.rows[0];
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Post not found.');

    const shared = await withTransaction(async (client) => {
      let convId = data.conversationId || '';
      let recipients: string[] = [req.actor!.id];

      if (convId) {
        const convRes = await client.query<{ id: string; student_id: string; organization_id: string | null }>(
          `SELECT id, student_id, organization_id FROM ks_conversations WHERE id = $1`,
          [convId]
        );
        const conv = convRes.rows[0];
        if (!conv) throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found.');
        const mem = await client.query<{ profile_id: string }>(
          `SELECT profile_id FROM ks_conversation_members WHERE conversation_id = $1`,
          [conv.id]
        );
        const isAllowed =
          conv.student_id === req.actor!.id ||
          (Boolean(conv.organization_id) && hasOrgAccess(req.actor!, conv.organization_id!)) ||
          mem.rows.some((m) => m.profile_id === req.actor!.id);
        if (!isAllowed) throw new AppError(403, 'PARTICIPANT_ONLY', 'You are not a member of that conversation.');
        recipients = Array.from(new Set([conv.student_id, req.actor!.id, ...mem.rows.map((m) => m.profile_id)]));
      } else if (data.recipientProfileId) {
        const recipRes = await client.query<{ id: string; full_name: string; primary_role: string }>(
          `SELECT id, full_name, primary_role FROM ks_profiles WHERE id = $1`,
          [data.recipientProfileId]
        );
        const recip = recipRes.rows[0];
        if (!recip) throw new AppError(404, 'RECIPIENT_NOT_FOUND', 'Recipient not found.');

        // Find or create direct conversation between actor and recipient
        const existingConv = await client.query<{ id: string }>(
          `SELECT c.id FROM ks_conversations c
           JOIN ks_conversation_members m1 ON m1.conversation_id = c.id AND m1.profile_id = $1
           JOIN ks_conversation_members m2 ON m2.conversation_id = c.id AND m2.profile_id = $2
           WHERE c.conversation_type = 'direct_connect'
           ORDER BY c.last_message_at DESC LIMIT 1`,
          [req.actor!.id, recip.id]
        );
        if (existingConv.rows[0]) {
          convId = existingConv.rows[0].id;
        } else {
          const orgId = req.actor!.memberships[0]?.organizationId || null;
          const studentSide = recip.primary_role === 'student' ? recip.id : req.actor!.id;
          const cIns = await client.query<{ id: string }>(
            `INSERT INTO ks_conversations (organization_id, student_id, subject, conversation_type)
             VALUES ($1, $2, $3, 'direct_connect') RETURNING id`,
            [orgId, studentSide, `Direct Chat · ${req.actor!.fullName} & ${recip.full_name}`]
          );
          convId = cIns.rows[0].id;
          await client.query(
            `INSERT INTO ks_conversation_members (conversation_id, profile_id, member_role)
             VALUES ($1, $2, $3), ($1, $4, $5) ON CONFLICT DO NOTHING`,
            [
              convId,
              req.actor!.id,
              req.actor!.primaryRole === 'student' ? 'student' : 'founder_team',
              recip.id,
              recip.primary_role === 'student' ? 'student' : 'founder_team',
            ]
          );
        }
        recipients = Array.from(new Set([req.actor!.id, recip.id]));
      }

      const shareBody = [
        `📌 SHARED YOUNG TALENT POST`,
        `Title: ${post.title}`,
        `By: ${post.author_name} (${post.author_role === 'student' ? 'Young Talent' : 'Founder / Admin'})`,
        `${post.body.slice(0, 280)}${post.body.length > 280 ? '...' : ''}`,
        post.project_url ? `Link: ${post.project_url}` : '',
        data.note ? `Note from ${req.actor!.fullName}: "${data.note}"` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const msgIns = await client.query<{ id: string }>(
        `INSERT INTO ks_messages (conversation_id, sender_id, body, idempotency_key)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [convId, req.actor!.id, shareBody, `share-post-${post.id}-${Date.now()}`]
      );
      await client.query(`UPDATE ks_conversations SET last_message_at = NOW() WHERE id = $1`, [convId]);
      await client.query(`UPDATE ks_posts SET share_count = share_count + 1 WHERE id = $1`, [post.id]);

      await insertOutboxEvent(client, {
        channel: `conversation:${convId}`,
        eventType: 'message.created',
        aggregateType: 'conversation',
        aggregateId: convId,
        recipientIds: recipients,
        payload: { messageId: msgIns.rows[0].id, kind: 'shared_post', postId: post.id },
      });

      return { conversationId: convId, messageId: msgIns.rows[0].id };
    });

    res.status(201).json(shared);
  })
);

// Full Candidate / Member Profile Preview when clicking any user name in Comments or Posts
app.get(
  '/v1/posts/profiles/:profileId',
  optionalAuth(),
  asyncHandler(async (req, res) => {
    const profileId = String(req.params.profileId);
    const viewerId = req.actor?.id || null;
    const viewerIsFounder = Boolean(
      req.actor && (req.actor.primaryRole !== 'student' || req.actor.memberships.some((m) => m.orgType === 'startup'))
    );
    const isSelf = viewerId === profileId;

    const profRes = await query(
      `SELECT p.id, p.full_name, p.primary_role, p.headline, p.city, p.gender,
              p.avatar_id, p.avatar_initials, p.poster_title, p.poster_bio,
              COALESCE(NULLIF(sp.linkedin_url, ''), NULLIF(p.linkedin_url, ''), lb.linkedin_url, '') AS linkedin_url,
              COALESCE(NULLIF(sp.portfolio_url, ''), NULLIF(p.portfolio_url, ''), lb.portfolio_url, '') AS portfolio_url,
              COALESCE(NULLIF(sp.college_name, ''), lb.college_name, '') AS college_name,
              COALESCE(NULLIF(sp.degree, ''), lb.degree, '') AS degree,
              sp.graduation_year,
              CASE WHEN array_length(sp.skills, 1) > 0 THEN sp.skills ELSE COALESCE(lb.skills, '{}') END AS skills,
              COALESCE(sp.availability, '') AS availability,
              COALESCE(sp.candidate_type, lb.candidate_type, 'both') AS candidate_type,
              COALESCE(sp.experience_summary, '') AS experience_summary,
              COALESCE(sp.proof_cards, '[]'::jsonb) AS proof_cards,
              GREATEST(COALESCE(sp.resume_score, 0), COALESCE(lb.total_score, 0)) AS builder_score,
              COALESCE(lb.tier, '') AS builder_tier,
              COALESCE(sp.resume_extracted_summary, '') AS resume_extracted_summary,
              COALESCE(lb.structured_profile, '{}'::jsonb) AS structured_profile,
              COALESCE(sp.voice_intro_data_url, '') AS voice_intro_data_url,
              COALESCE(sp.voice_intro_duration_sec, 0) AS voice_intro_duration_sec,
              sp.resume_filename,
              sp.resume_data_url,
              sp.resume_privacy,
              p.email,
              p.mobile_number,
              (SELECT o.name FROM ks_memberships m JOIN ks_organizations o ON o.id = m.organization_id
               WHERE m.profile_id = p.id AND m.status = 'active' LIMIT 1) AS org_name,
              (SELECT o.slug FROM ks_memberships m JOIN ks_organizations o ON o.id = m.organization_id
               WHERE m.profile_id = p.id AND m.status = 'active' LIMIT 1) AS org_slug,
              (SELECT o.tagline FROM ks_memberships m JOIN ks_organizations o ON o.id = m.organization_id
               WHERE m.profile_id = p.id AND m.status = 'active' LIMIT 1) AS org_tagline,
              (SELECT o.website_url FROM ks_memberships m JOIN ks_organizations o ON o.id = m.organization_id
               WHERE m.profile_id = p.id AND m.status = 'active' LIMIT 1) AS org_website
       FROM ks_profiles p
       LEFT JOIN ks_student_profiles sp ON sp.profile_id = p.id
       LEFT JOIN ks_leaderboard_entries lb ON lb.profile_id = p.id
       WHERE p.id = $1`,
      [profileId]
    );
    const row = profRes.rows[0];
    if (!row) throw new AppError(404, 'PROFILE_NOT_FOUND', 'Candidate profile not found.');

    const canSeePrivateContact = isSelf || viewerIsFounder;
    const canSeeResume = isSelf || viewerIsFounder || row.resume_privacy === 'verified_founders';

    const recentPostsRes = await query(
      `SELECT id, category, title, body, project_url, tags, created_at
       FROM ks_posts
       WHERE author_id = $1 AND repost_of_id IS NULL
       ORDER BY created_at DESC LIMIT 5`,
      [profileId]
    );

    let connection: { id: string; status: string; direction: string; conversationId: string | null } | null = null;
    if (viewerId && viewerId !== profileId) {
      const cRes = await query<{
        id: string;
        requester_id: string;
        status: string;
        conversation_id: string | null;
      }>(
        `SELECT id, requester_id, status, conversation_id
         FROM ks_connection_requests
         WHERE (requester_id = $1 AND recipient_id = $2) OR (requester_id = $2 AND recipient_id = $1)
         ORDER BY CASE WHEN status = 'accepted' THEN 0 WHEN status = 'pending' THEN 1 ELSE 2 END, created_at DESC
         LIMIT 1`,
        [viewerId, profileId]
      );
      if (cRes.rows[0]) {
        connection = {
          id: cRes.rows[0].id,
          status: cRes.rows[0].status,
          direction: cRes.rows[0].requester_id === viewerId ? 'outgoing' : 'incoming',
          conversationId: cRes.rows[0].conversation_id,
        };
      }
    }

    res.json({
      profile: {
        ...row,
        email: canSeePrivateContact ? row.email : '',
        mobile_number: canSeePrivateContact ? row.mobile_number : '',
        resume_filename: canSeeResume ? row.resume_filename : null,
        resume_data_url: canSeeResume ? row.resume_data_url : '',
      },
      recentPosts: recentPostsRes.rows,
      connection,
      syncedAt: new Date().toISOString(),
    });
  })
);

// Searchable list of real Candidates / Builders / Founders to share a post directly into their Inbox
app.get(
  '/v1/posts/share-targets',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const params: unknown[] = [req.actor!.id];
    let qClause = '';
    if (q) {
      params.push(`%${q}%`);
      qClause = `AND (p.full_name ILIKE $2 OR p.headline ILIKE $2 OR COALESCE(sp.college_name, '') ILIKE $2 OR EXISTS (SELECT 1 FROM unnest(COALESCE(sp.skills, lb.skills, '{}')) sk WHERE sk ILIKE $2))`;
    }

    const targetsRes = await query(
      `SELECT p.id, p.full_name, p.primary_role, p.headline, p.city, p.gender, p.avatar_id,
              GREATEST(COALESCE(sp.resume_score, 0), COALESCE(lb.total_score, 0)) AS builder_score,
              COALESCE(sp.degree, lb.degree, '') AS degree,
              COALESCE(sp.college_name, lb.college_name, '') AS college_name,
              CASE WHEN array_length(sp.skills, 1) > 0 THEN sp.skills ELSE COALESCE(lb.skills, '{}') END AS skills,
              (SELECT o.name FROM ks_memberships m JOIN ks_organizations o ON o.id = m.organization_id
               WHERE m.profile_id = p.id AND m.status = 'active' LIMIT 1) AS org_name
       FROM ks_profiles p
       LEFT JOIN ks_student_profiles sp ON sp.profile_id = p.id
       LEFT JOIN ks_leaderboard_entries lb ON lb.profile_id = p.id
       WHERE p.id != $1 ${qClause}
       ORDER BY CASE WHEN p.primary_role = 'student' THEN 0 ELSE 1 END,
                GREATEST(COALESCE(sp.resume_score, 0), COALESCE(lb.total_score, 0)) DESC,
                p.updated_at DESC
       LIMIT 50`,
      params
    );

    res.json({
      targets: targetsRes.rows,
      syncedAt: new Date().toISOString(),
    });
  })
);

// ============================================================================
// DIRECT CONNECTION REQUESTS & LIVE SPEAKING WITH YOUNG TALENT
// ============================================================================

app.get(
  '/v1/connections',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const uid = req.actor!.id;
    const rowsRes = await query(
      `SELECT cr.*,
              reqp.full_name AS requester_name, reqp.primary_role AS requester_role,
              reqp.headline AS requester_headline, reqp.avatar_id AS requester_avatar_id, reqp.gender AS requester_gender,
              recp.full_name AS recipient_name, recp.primary_role AS recipient_role,
              recp.headline AS recipient_headline, recp.avatar_id AS recipient_avatar_id, recp.gender AS recipient_gender,
              COALESCE(o.name, '') AS requester_org_name,
              COALESCE(po.title, '') AS post_title
       FROM ks_connection_requests cr
       JOIN ks_profiles reqp ON reqp.id = cr.requester_id
       JOIN ks_profiles recp ON recp.id = cr.recipient_id
       LEFT JOIN ks_organizations o ON o.id = cr.organization_id
       LEFT JOIN ks_posts po ON po.id = cr.post_id
       WHERE cr.requester_id = $1 OR cr.recipient_id = $1
       ORDER BY cr.created_at DESC`,
      [uid]
    );

    const all = rowsRes.rows;
    res.json({
      incoming: all.filter((r) => r.recipient_id === uid && r.status === 'pending'),
      outgoing: all.filter((r) => r.requester_id === uid && r.status === 'pending'),
      connected: all.filter((r) => r.status === 'accepted'),
      syncedAt: new Date().toISOString(),
    });
  })
);

app.post(
  '/v1/connections/request',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const data = z
      .object({
        recipientId: z.string().uuid(),
        postId: z.string().uuid().optional().nullable(),
        message: z.string().trim().max(600).optional().default(''),
      })
      .parse(req.body || {});

    if (data.recipientId === req.actor!.id) {
      throw new AppError(400, 'SELF_CONNECT', 'You cannot send a connection request to yourself.');
    }

    // If already connected, return the existing live chat conversation immediately
    const alreadyConn = await query<{ id: string; conversation_id: string | null }>(
      `SELECT id, conversation_id FROM ks_connection_requests
       WHERE status = 'accepted'
         AND ((requester_id = $1 AND recipient_id = $2) OR (requester_id = $2 AND recipient_id = $1))
       LIMIT 1`,
      [req.actor!.id, data.recipientId]
    );
    if (alreadyConn.rows[0]) {
      res.json({ alreadyConnected: true, request: alreadyConn.rows[0], conversationId: alreadyConn.rows[0].conversation_id });
      return;
    }

    // If pending already exists from this requester, return it cleanly
    const pendingEx = await query(
      `SELECT * FROM ks_connection_requests
       WHERE status = 'pending' AND requester_id = $1 AND recipient_id = $2 LIMIT 1`,
      [req.actor!.id, data.recipientId]
    );
    if (pendingEx.rows[0]) {
      res.json({ alreadyPending: true, request: pendingEx.rows[0] });
      return;
    }

    const orgId = req.actor!.memberships[0]?.organizationId || null;
    const orgName = req.actor!.memberships[0]?.organizationName || '';
    const note =
      data.message ||
      `Hi! I loved your work on KaryaSprout Posts${orgName ? ` (${orgName})` : ''} and would love to connect and speak with you!`;

    const created = await withTransaction(async (client) => {
      const ins = await client.query(
        `INSERT INTO ks_connection_requests (requester_id, recipient_id, organization_id, post_id, message, status)
         VALUES ($1, $2, $3, $4, $5, 'pending') RETURNING *`,
        [req.actor!.id, data.recipientId, orgId, data.postId || null, note]
      );
      await insertOutboxEvent(client, {
        channel: `connections:${data.recipientId}`,
        eventType: 'connection.requested',
        aggregateType: 'connection',
        aggregateId: ins.rows[0].id,
        recipientIds: [data.recipientId, req.actor!.id],
        payload: { requesterName: req.actor!.fullName, orgName },
      });
      return ins.rows[0];
    });

    res.status(201).json({ request: created });
  })
);

app.post(
  '/v1/connections/:id/respond',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const { status } = z.object({ status: z.enum(['accepted', 'declined']) }).parse(req.body || {});
    const reqRes = await query<{
      id: string;
      requester_id: string;
      recipient_id: string;
      organization_id: string | null;
      post_id: string | null;
      message: string;
      status: string;
      conversation_id: string | null;
      requester_name: string;
      requester_role: string;
      org_name: string | null;
      post_title: string | null;
    }>(
      `SELECT cr.*, p.full_name AS requester_name, p.primary_role AS requester_role,
              o.name AS org_name, po.title AS post_title
       FROM ks_connection_requests cr
       JOIN ks_profiles p ON p.id = cr.requester_id
       LEFT JOIN ks_organizations o ON o.id = cr.organization_id
       LEFT JOIN ks_posts po ON po.id = cr.post_id
       WHERE cr.id = $1 AND cr.recipient_id = $2`,
      [req.params.id, req.actor!.id]
    );
    const connReq = reqRes.rows[0];
    if (!connReq) throw new AppError(404, 'CONNECTION_NOT_FOUND', 'Connection request not found.');

    if (status === 'declined') {
      const upd = await query(
        `UPDATE ks_connection_requests SET status = 'declined', responded_at = NOW() WHERE id = $1 RETURNING *`,
        [connReq.id]
      );
      res.json({ request: upd.rows[0], conversationId: null });
      return;
    }

    const accepted = await withTransaction(async (client) => {
      let convId = connReq.conversation_id;
      if (!convId) {
        const existingConv = await client.query<{ id: string }>(
          `SELECT c.id FROM ks_conversations c
           JOIN ks_conversation_members m1 ON m1.conversation_id = c.id AND m1.profile_id = $1
           JOIN ks_conversation_members m2 ON m2.conversation_id = c.id AND m2.profile_id = $2
           WHERE c.conversation_type = 'direct_connect'
           ORDER BY c.last_message_at DESC LIMIT 1`,
          [connReq.requester_id, connReq.recipient_id]
        );
        if (existingConv.rows[0]) {
          convId = existingConv.rows[0].id;
        } else {
          const studentSide = req.actor!.primaryRole === 'student' ? req.actor!.id : connReq.requester_id;
          const subject = connReq.post_title
            ? `Direct Connect · ${connReq.post_title}`
            : `Direct Connect · ${connReq.requester_name}${connReq.org_name ? ` (${connReq.org_name})` : ''} & ${req.actor!.fullName}`;
          const cIns = await client.query<{ id: string }>(
            `INSERT INTO ks_conversations (organization_id, student_id, subject, conversation_type)
             VALUES ($1, $2, $3, 'direct_connect') RETURNING id`,
            [connReq.organization_id || null, studentSide, subject]
          );
          convId = cIns.rows[0].id;
          await client.query(
            `INSERT INTO ks_conversation_members (conversation_id, profile_id, member_role)
             VALUES ($1, $2, $3), ($1, $4, $5) ON CONFLICT DO NOTHING`,
            [
              convId,
              connReq.requester_id,
              connReq.requester_role === 'student' ? 'student' : 'founder_team',
              connReq.recipient_id,
              req.actor!.primaryRole === 'student' ? 'student' : 'founder_team',
            ]
          );
        }
      }

      const upd = await client.query(
        `UPDATE ks_connection_requests
         SET status = 'accepted', responded_at = NOW(), conversation_id = $2
         WHERE id = $1 RETURNING *`,
        [connReq.id, convId]
      );

      const introKey = `conn-accept-${connReq.id}`;
      const exMsg = await client.query(`SELECT id FROM ks_messages WHERE conversation_id = $1 AND idempotency_key = $2`, [
        convId,
        introKey,
      ]);
      let msgId: string | null = exMsg.rows[0]?.id || null;
      if (!msgId) {
        const welcomeBody = [
          `🤝 DIRECT CONNECTION ACCEPTED`,
          connReq.post_title ? `Connected over post: "${connReq.post_title}"` : `Connected via KaryaSprout Young Talent Posts!`,
          connReq.message ? `${connReq.requester_name}'s intro: "${connReq.message}"` : '',
          `You can now speak directly right here in real time!`,
        ]
          .filter(Boolean)
          .join('\n');
        const mIns = await client.query<{ id: string }>(
          `INSERT INTO ks_messages (conversation_id, sender_id, body, idempotency_key)
           VALUES ($1, $2, $3, $4) RETURNING id`,
          [convId, req.actor!.id, welcomeBody, introKey]
        );
        msgId = mIns.rows[0].id;
      }
      await client.query(`UPDATE ks_conversations SET last_message_at = NOW() WHERE id = $1`, [convId]);

      const recipients = [connReq.requester_id, connReq.recipient_id];
      await insertOutboxEvent(client, {
        channel: `connections:${connReq.requester_id}`,
        eventType: 'connection.accepted',
        aggregateType: 'connection',
        aggregateId: connReq.id,
        recipientIds: recipients,
        payload: { conversationId: convId, acceptedBy: req.actor!.fullName },
      });
      if (msgId) {
        await insertOutboxEvent(client, {
          channel: `conversation:${convId}`,
          eventType: 'message.created',
          aggregateType: 'conversation',
          aggregateId: convId,
          recipientIds: recipients,
          payload: { messageId: msgId },
        });
      }

      return { request: upd.rows[0], conversationId: convId };
    });

    res.status(201).json(accepted);
  })
);

app.use(errorHandler);

if (!process.env.VERCEL && process.env.KS_EMBEDDED !== '1') {
  app.listen(ENV.MESSAGING_SERVICE_PORT, () => {
    console.log(`[messaging-service] running on http://localhost:${ENV.MESSAGING_SERVICE_PORT}`);
  });
}

export default app;

