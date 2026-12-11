import express from 'express';
import cors from 'cors';
import { z } from 'zod';
import {
  ENV,
  query,
  withTransaction,
  optionalAuth,
  requireAuth,
  encodeCursor,
  decodeCursor,
  formatPaiseToINR,
  AppError,
  asyncHandler,
  errorHandler,
} from '@karyasprout/shared';

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '1mb' }));

const FORBIDDEN_FEE_PATTERN = /\b(registration fee|security deposit|training fee|pay to apply|processing fee|deposit required)\b/i;

app.get('/health', async (_req, res) => {
  try {
    await query('SELECT 1');
    res.json({ service: 'listings-service', status: 'ok', port: ENV.LISTINGS_SERVICE_PORT });
  } catch (err) {
    res.status(503).json({ service: 'listings-service', status: 'degraded', error: String(err) });
  }
});

// Public & Student Internship Discovery (published listings only, cursor pagination, evidence-based match explanations)
app.get(
  '/v1/internships',
  optionalAuth(),
  asyncHandler(async (req, res) => {
    const limit = Math.min(Math.max(Number(req.query.limit || 20), 1), 50);
    const cursor = decodeCursor(typeof req.query.cursor === 'string' ? req.query.cursor : null);
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
    const workMode = typeof req.query.workMode === 'string' ? req.query.workMode.trim() : '';
    const opportunityType = typeof req.query.opportunityType === 'string' ? req.query.opportunityType.trim() : '';
    const skill = typeof req.query.skill === 'string' ? req.query.skill.trim() : '';
    const minStipendInr = req.query.minStipend ? Number(req.query.minStipend) : 0;
    const maxStipendInr = req.query.maxStipend ? Number(req.query.maxStipend) : 0;
    const paidOnly = req.query.paidOnly === 'true';
    const sort = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'newest';
    const maxDuration = req.query.maxDuration ? Number(req.query.maxDuration) : 0;

    const params: unknown[] = [];
    const conditions: string[] = [`l.status = 'published'`, `o.verification_status = 'verified'`];

    if (q) {
      params.push(`%${q}%`);
      conditions.push(`(l.title ILIKE $${params.length} OR l.mission ILIKE $${params.length} OR o.name ILIKE $${params.length} OR l.city ILIKE $${params.length})`);
    }
    if (city && city !== 'all') {
      params.push(`%${city}%`);
      conditions.push(`l.city ILIKE $${params.length}`);
    }
    if (workMode && workMode !== 'all') {
      params.push(workMode);
      conditions.push(`l.work_mode = $${params.length}`);
    }
    if (opportunityType && opportunityType !== 'all') {
      params.push(opportunityType);
      conditions.push(`l.opportunity_type = $${params.length}`);
    }
    if (paidOnly) {
      conditions.push(`l.stipend_paise > 0`);
    }
    if (minStipendInr > 0) {
      params.push(Math.round(minStipendInr * 100));
      conditions.push(`l.stipend_paise >= $${params.length}`);
    }
    if (maxStipendInr > 0) {
      params.push(Math.round(maxStipendInr * 100));
      conditions.push(`l.stipend_paise <= $${params.length}`);
    }
    if (maxDuration > 0) {
      params.push(maxDuration);
      conditions.push(`l.duration_weeks <= $${params.length}`);
    }
    if (skill) {
      params.push(`%${skill}%`);
      conditions.push(
        `EXISTS (SELECT 1 FROM ks_listing_skills ls2 WHERE ls2.listing_id = l.id AND ls2.skill ILIKE $${params.length})`
      );
    }
    if (cursor) {
      params.push(cursor.createdAt, cursor.id);
      conditions.push(`(l.created_at, l.id) < ($${params.length - 1}::timestamptz, $${params.length}::uuid)`);
    }

    params.push(limit + 1);
    const sql = `
      SELECT l.id, l.slug, l.title, l.opportunity_type, l.mission, l.expected_deliverables, l.stipend_paise, l.unpaid_disclosure,
             l.work_mode, l.city, l.duration_weeks, l.workload_hours_per_week, l.eligibility,
             l.prompt_question, l.ship_test_prompt, l.ship_test_minutes, l.views_count,
             l.starts_at, l.deadline_at, l.published_at, l.created_at,
             o.id AS organization_id, o.slug AS startup_slug, o.name AS startup_name,
             o.tagline AS startup_tagline, o.verification_status, o.stage AS startup_stage,
             (SELECT ROUND(AVG(EXTRACT(EPOCH FROM (a.first_founder_reply_at - a.created_at)) / 3600.0)::numeric, 1)
              FROM ks_applications a
              WHERE a.organization_id = o.id AND a.first_founder_reply_at IS NOT NULL) AS avg_response_hours,
             p.full_name AS founder_name, p.headline AS founder_headline,
             COALESCE(array_agg(DISTINCT ls.skill) FILTER (WHERE ls.skill IS NOT NULL), '{}') AS skills
      FROM ks_listings l
      JOIN ks_organizations o ON o.id = l.organization_id
      JOIN ks_profiles p ON p.id = l.created_by
      LEFT JOIN ks_listing_skills ls ON ls.listing_id = l.id
      WHERE ${conditions.join(' AND ')}
      GROUP BY l.id, o.id, p.id
      ORDER BY ${sort === 'highest_stipend' ? 'l.stipend_paise DESC, l.created_at DESC' : 'l.created_at DESC'}, l.id DESC
      LIMIT $${params.length}
    `;

    const result = await query(sql, params);
    const hasMore = result.rows.length > limit;
    const rows = hasMore ? result.rows.slice(0, limit) : result.rows;
    const nextCursor = hasMore
      ? encodeCursor(rows[rows.length - 1].created_at, rows[rows.length - 1].id)
      : null;

    // Fetch student skills + saved + applied status for evidence-based match explanations
    let studentSkills: string[] = [];
    let proofTags: string[] = [];
    let savedIds = new Set<string>();
    let appliedIds = new Set<string>();

    if (req.actor?.primaryRole === 'student') {
      const spRes = await query<{ skills: string[]; proof_cards: Array<{ title: string; tags?: string[] }> }>(
        `SELECT skills, proof_cards FROM ks_student_profiles WHERE profile_id = $1`,
        [req.actor.id]
      );
      if (spRes.rows[0]) {
        studentSkills = spRes.rows[0].skills || [];
        proofTags = (spRes.rows[0].proof_cards || []).flatMap((c) => c.tags || []);
      }
      const savedRes = await query<{ listing_id: string }>(
        `SELECT listing_id FROM ks_saved_listings WHERE profile_id = $1`,
        [req.actor.id]
      );
      savedIds = new Set(savedRes.rows.map((r) => r.listing_id));

      const appRes = await query<{ listing_id: string }>(
        `SELECT listing_id FROM ks_applications WHERE student_id = $1`,
        [req.actor.id]
      );
      appliedIds = new Set(appRes.rows.map((r) => r.listing_id));
    }

    const items = rows.map((row) => {
      const listingSkills: string[] = row.skills || [];
      const matchedSkills = listingSkills.filter((s) =>
        studentSkills.some((us) => us.toLowerCase() === s.toLowerCase())
      );
      const proofOverlap = listingSkills.filter((s) =>
        proofTags.some((pt) => pt.toLowerCase() === s.toLowerCase())
      );

      const fitReasons: string[] = [];
      if (matchedSkills.length > 0) {
        fitReasons.push(`Matches ${matchedSkills.length} of your declared skills: ${matchedSkills.join(', ')}`);
      }
      if (proofOverlap.length > 0) {
        fitReasons.push(`Backed by your project proof tags: ${proofOverlap.join(', ')}`);
      }
      if (fitReasons.length === 0) {
        fitReasons.push(`Verified ${row.startup_stage} team in ${row.city} · ${formatPaiseToINR(row.stipend_paise)}/mo`);
      }

      const matchPercent =
        listingSkills.length > 0
          ? Math.min(100, Math.round(((matchedSkills.length + proofOverlap.length * 0.5) / listingSkills.length) * 100))
          : 0;
      const avgResp = row.avg_response_hours !== null && row.avg_response_hours !== undefined ? Number(row.avg_response_hours) : null;
      const fastResponder = avgResp !== null && avgResp <= 24;

      return {
        ...row,
        stipendFormatted: formatPaiseToINR(row.stipend_paise),
        fitReasons,
        matchScore: matchedSkills.length * 25 + proofOverlap.length * 15,
        matchPercent,
        isTopMatch: matchPercent >= 50 && matchedSkills.length > 0,
        avgResponseHours: avgResp,
        fastResponder,
        isSaved: savedIds.has(row.id),
        hasApplied: appliedIds.has(row.id),
      };
    });

    if (sort === 'best_match') {
      items.sort((a, b) => b.matchPercent - a.matchPercent || Number((b as any).stipend_paise || 0) - Number((a as any).stipend_paise || 0));
    }

    res.json({
      items,
      nextCursor,
      hasMore,
      syncedAt: new Date().toISOString(),
    });
  })
);

// Public Internship Detail by slug or UUID
app.get(
  '/v1/internships/:slug',
  optionalAuth(),
  asyncHandler(async (req, res) => {
    const key = String(req.params.slug);
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key);
    const result = await query(
      `SELECT l.*,
              o.slug AS startup_slug, o.name AS startup_name, o.tagline AS startup_tagline,
              o.description AS startup_description, o.city AS startup_city, o.team_size,
              o.stage AS startup_stage, o.verification_status, o.website_url,
              p.full_name AS founder_name, p.headline AS founder_headline, p.avatar_initials AS founder_initials,
              COALESCE(array_agg(DISTINCT ls.skill) FILTER (WHERE ls.skill IS NOT NULL), '{}') AS skills
       FROM ks_listings l
       JOIN ks_organizations o ON o.id = l.organization_id
       JOIN ks_profiles p ON p.id = l.created_by
       LEFT JOIN ks_listing_skills ls ON ls.listing_id = l.id
       WHERE ${isUuid ? 'l.id = $1::uuid' : 'l.slug = $1'}
       GROUP BY l.id, o.id, p.id`,
      [key]
    );

    if (result.rows.length === 0) {
      throw new AppError(404, 'LISTING_NOT_FOUND', 'Internship role not found.');
    }

    const row = result.rows[0];
    // Public users can only see published listings; org owners and staff can preview non-published
    const isOrgMember = req.actor?.memberships.some((m) => m.organizationId === row.organization_id);
    const isStaff = Boolean(req.actor?.staffRole);
    if (row.status !== 'published' && !isOrgMember && !isStaff) {
      throw new AppError(404, 'LISTING_NOT_PUBLISHED', 'This internship is not currently published.');
    }

    // Live Role Views Tracking (for Real-Time Funnel Analytics)
    if (row.status === 'published' && !isOrgMember) {
      await query(`UPDATE ks_listings SET views_count = views_count + 1 WHERE id = $1`, [row.id]).catch(() => {});
    }

    let existingApplication = null;
    let isSaved = false;
    if (req.actor) {
      const appRes = await query(
        `SELECT id, stage, created_at FROM ks_applications WHERE listing_id = $1 AND student_id = $2`,
        [row.id, req.actor.id]
      );
      existingApplication = appRes.rows[0] || null;
      const savedRes = await query(
        `SELECT 1 FROM ks_saved_listings WHERE listing_id = $1 AND profile_id = $2`,
        [row.id, req.actor.id]
      );
      isSaved = savedRes.rows.length > 0;
    }

    res.json({
      internship: {
        ...row,
        stipendFormatted: formatPaiseToINR(row.stipend_paise),
      },
      existingApplication,
      isSaved,
      syncedAt: new Date().toISOString(),
    });
  })
);

// Save / Unsave roles for students
app.get(
  '/v1/student/saved',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const result = await query(
      `SELECT l.id, l.slug, l.title, l.stipend_paise, l.work_mode, l.city, l.duration_weeks,
              o.name AS startup_name, o.slug AS startup_slug, s.created_at AS saved_at
       FROM ks_saved_listings s
       JOIN ks_listings l ON l.id = s.listing_id
       JOIN ks_organizations o ON o.id = l.organization_id
       WHERE s.profile_id = $1 AND l.status = 'published'
       ORDER BY s.created_at DESC`,
      [req.actor!.id]
    );
    res.json({ items: result.rows, syncedAt: new Date().toISOString() });
  })
);

app.post(
  '/v1/student/saved/:listingId',
  requireAuth(),
  asyncHandler(async (req, res) => {
    await query(
      `INSERT INTO ks_saved_listings (profile_id, listing_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [req.actor!.id, req.params.listingId]
    );
    res.status(201).json({ saved: true, listingId: req.params.listingId });
  })
);

app.delete(
  '/v1/student/saved/:listingId',
  requireAuth(),
  asyncHandler(async (req, res) => {
    await query(`DELETE FROM ks_saved_listings WHERE profile_id = $1 AND listing_id = $2`, [
      req.actor!.id,
      req.params.listingId,
    ]);
    res.json({ saved: false, listingId: req.params.listingId });
  })
);

// Office Hours Roster, Auto-Archive & Auto-Waitlist RSVP
app.get(
  '/v1/office-hours',
  optionalAuth(),
  asyncHandler(async (req, res) => {
    const result = await query(
      `SELECT oh.id, oh.title, oh.topic, oh.scheduled_at, oh.duration_minutes, oh.capacity, oh.meeting_note,
              oh.created_at,
              (oh.scheduled_at + (oh.duration_minutes || ' minutes')::interval < NOW()) AS is_past,
              o.id AS organization_id, o.name AS startup_name, o.slug AS startup_slug, o.city,
              o.logo_data_url AS startup_logo,
              p.id AS host_profile_id, p.full_name AS host_name, p.headline AS host_headline,
              p.avatar_initials AS host_initials,
              (SELECT COUNT(*)::int FROM ks_office_hour_rsvps r WHERE r.office_hour_id = oh.id) AS rsvp_count,
              (SELECT COUNT(*)::int FROM ks_office_hour_waitlist w WHERE w.office_hour_id = oh.id) AS waitlist_count
       FROM ks_office_hours oh
       JOIN ks_organizations o ON o.id = oh.organization_id
       JOIN ks_profiles p ON p.id = oh.host_profile_id
       ORDER BY oh.scheduled_at ASC`
    );

    const myRsvps = new Map<string, string>();
    const myWaitlist = new Map<string, { position: number; question: string }>();
    if (req.actor) {
      const r = await query<{ office_hour_id: string; question: string }>(
        `SELECT office_hour_id, question FROM ks_office_hour_rsvps WHERE student_id = $1`,
        [req.actor.id]
      );
      for (const row of r.rows) {
        myRsvps.set(row.office_hour_id, row.question || '');
      }

      const w = await query<{ office_hour_id: string; question: string; pos: number }>(
        `SELECT office_hour_id, question, pos::int FROM (
           SELECT office_hour_id, student_id, question,
                  ROW_NUMBER() OVER (PARTITION BY office_hour_id ORDER BY created_at ASC) AS pos
           FROM ks_office_hour_waitlist
         ) sub
         WHERE student_id = $1`,
        [req.actor.id]
      );
      for (const row of w.rows) {
        myWaitlist.set(row.office_hour_id, { position: row.pos, question: row.question || '' });
      }
    }

    res.json({
      items: result.rows.map((row) => {
        const hasRsvped = myRsvps.has(row.id);
        const wl = myWaitlist.get(row.id);
        return {
          ...row,
          isPast: Boolean(row.is_past),
          hasRsvped,
          isWaitlisted: Boolean(wl) && !hasRsvped,
          waitlistPosition: wl && !hasRsvped ? wl.position : null,
          myQuestion: hasRsvped ? myRsvps.get(row.id) || '' : wl?.question || '',
          // Reveal the live meeting link/note once the student RSVPs (or to the host)
          meeting_note:
            hasRsvped || (req.actor && req.actor.id === row.host_profile_id)
              ? row.meeting_note
              : 'RSVP to unlock the live meeting link',
        };
      }),
      syncedAt: new Date().toISOString(),
    });
  })
);

app.post(
  '/v1/office-hours/:id/rsvp',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const { question } = z.object({ question: z.string().max(400).optional().default('') }).parse(req.body || {});
    const sessionRes = await query<{
      id: string;
      title: string;
      capacity: number;
      host_profile_id: string;
      organization_id: string;
      rsvp_count: number;
    }>(
      `SELECT oh.id, oh.title, oh.capacity, oh.host_profile_id, oh.organization_id,
              (SELECT COUNT(*)::int FROM ks_office_hour_rsvps r WHERE r.office_hour_id = oh.id) AS rsvp_count
       FROM ks_office_hours oh
       WHERE oh.id = $1`,
      [req.params.id]
    );
    const session = sessionRes.rows[0];
    if (!session) {
      throw new AppError(404, 'OFFICE_HOUR_NOT_FOUND', 'Office Hours session not found.');
    }

    const existing = await query(
      `SELECT 1 FROM ks_office_hour_rsvps WHERE office_hour_id = $1 AND student_id = $2`,
      [req.params.id, req.actor!.id]
    );

    // Automation 6: Auto-Waitlist when session is at full capacity
    if (existing.rows.length === 0 && session.rsvp_count >= session.capacity) {
      await query(
        `INSERT INTO ks_office_hour_waitlist (office_hour_id, student_id, question)
         VALUES ($1, $2, $3)
         ON CONFLICT (office_hour_id, student_id) DO UPDATE SET question = EXCLUDED.question`,
        [req.params.id, req.actor!.id, question]
      );
      const posRes = await query<{ pos: number }>(
        `SELECT COUNT(*)::int AS pos
         FROM ks_office_hour_waitlist
         WHERE office_hour_id = $1
           AND created_at <= (SELECT created_at FROM ks_office_hour_waitlist WHERE office_hour_id = $1 AND student_id = $2)`,
        [req.params.id, req.actor!.id]
      );
      res.status(201).json({
        rsvped: false,
        waitlisted: true,
        waitlistPosition: posRes.rows[0]?.pos || 1,
        officeHourId: req.params.id,
        message: 'Session is full — you have been added to the Auto-Waitlist and will be promoted automatically if a seat opens!',
      });
      return;
    }

    await query(
      `INSERT INTO ks_office_hour_rsvps (office_hour_id, student_id, question)
       VALUES ($1, $2, $3)
       ON CONFLICT (office_hour_id, student_id) DO UPDATE SET question = EXCLUDED.question`,
      [req.params.id, req.actor!.id, question]
    );
    await query(`DELETE FROM ks_office_hour_waitlist WHERE office_hour_id = $1 AND student_id = $2`, [
      req.params.id,
      req.actor!.id,
    ]);

    // Notify host via transactional outbox for instant Admin Portal sync
    await query(
      `INSERT INTO ks_outbox (channel, event_type, aggregate_type, aggregate_id, recipient_ids, payload)
       VALUES ('office_hours', 'office_hour.rsvped', 'office_hour', $1, $2, $3::jsonb)`,
      [
        session.id,
        [session.host_profile_id, req.actor!.id],
        JSON.stringify({ officeHourId: session.id, title: session.title, studentName: req.actor!.fullName }),
      ]
    );

    res.status(201).json({ rsvped: true, waitlisted: false, officeHourId: req.params.id });
  })
);

app.delete(
  '/v1/office-hours/:id/rsvp',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const promoted = await withTransaction(async (client) => {
      const delRsvp = await client.query(
        `DELETE FROM ks_office_hour_rsvps WHERE office_hour_id = $1 AND student_id = $2 RETURNING student_id`,
        [req.params.id, req.actor!.id]
      );
      await client.query(`DELETE FROM ks_office_hour_waitlist WHERE office_hour_id = $1 AND student_id = $2`, [
        req.params.id,
        req.actor!.id,
      ]);

      // Automation 6b: Auto-promote earliest waitlisted student when a confirmed seat opens!
      if (delRsvp.rows.length > 0) {
        const nextWl = await client.query<{ student_id: string; question: string }>(
          `SELECT student_id, question
           FROM ks_office_hour_waitlist
           WHERE office_hour_id = $1
           ORDER BY created_at ASC
           LIMIT 1`,
          [req.params.id]
        );
        if (nextWl.rows.length > 0) {
          const nextStudent = nextWl.rows[0];
          const ohRes = await client.query<{
            id: string;
            organization_id: string;
            host_profile_id: string;
            title: string;
            meeting_note: string;
          }>(
            `SELECT id, organization_id, host_profile_id, title, meeting_note FROM ks_office_hours WHERE id = $1`,
            [req.params.id]
          );
          const oh = ohRes.rows[0];
          if (oh) {
            await client.query(
              `INSERT INTO ks_office_hour_rsvps (office_hour_id, student_id, question)
               VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
              [oh.id, nextStudent.student_id, nextStudent.question || '']
            );
            await client.query(
              `DELETE FROM ks_office_hour_waitlist WHERE office_hour_id = $1 AND student_id = $2`,
              [oh.id, nextStudent.student_id]
            );
            const stuNameRes = await client.query<{ full_name: string }>(
              `SELECT full_name FROM ks_profiles WHERE id = $1`,
              [nextStudent.student_id]
            );
            const stuName = stuNameRes.rows[0]?.full_name || 'Waitlisted Student';
            await client.query(
              `INSERT INTO ks_automation_runs (organization_id, rule_key, summary, target_type, target_id, metadata)
               VALUES ($1, 'auto_waitlist_promoted', $2, 'office_hour', $3, $4::jsonb)`,
              [
                oh.organization_id,
                `Auto-promoted ${stuName} from waitlist into "${oh.title}"`,
                oh.id,
                JSON.stringify({ promotedStudentId: nextStudent.student_id }),
              ]
            );
            await client.query(
              `INSERT INTO ks_outbox (channel, event_type, aggregate_type, aggregate_id, recipient_ids, payload)
               VALUES ('office_hours', 'office_hour.waitlist_promoted', 'office_hour', $1, $2, $3::jsonb)`,
              [
                oh.id,
                [nextStudent.student_id, oh.host_profile_id],
                JSON.stringify({
                  officeHourId: oh.id,
                  title: oh.title,
                  studentName: stuName,
                  meetingNote: oh.meeting_note,
                }),
              ]
            );
            return stuName;
          }
        }
      }
      return null;
    });

    res.json({ rsvped: false, waitlisted: false, officeHourId: req.params.id, promotedFromWaitlist: promoted });
  })
);

// Admin / Founder / Campus Office Hours Management (linked directly to Student Portal)
app.get(
  '/v1/founder/office-hours',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const orgMem =
      req.actor!.memberships.find((m) => m.orgType === 'startup') ||
      req.actor!.memberships.find((m) => m.orgType === 'college') ||
      req.actor!.memberships[0];
    const isStaff = Boolean(req.actor!.staffRole);

    if (!orgMem && !isStaff) {
      throw new AppError(403, 'ORG_MEMBERSHIP_REQUIRED', 'Startup, college, or staff admin membership required.');
    }

    const sessionsRes = await query(
      `SELECT oh.id, oh.organization_id, oh.host_profile_id, oh.title, oh.topic,
              oh.scheduled_at, oh.duration_minutes, oh.capacity, oh.meeting_note, oh.created_at,
              o.name AS startup_name, o.city, o.logo_data_url AS startup_logo,
              p.full_name AS host_name, p.headline AS host_headline
       FROM ks_office_hours oh
       JOIN ks_organizations o ON o.id = oh.organization_id
       JOIN ks_profiles p ON p.id = oh.host_profile_id
       ${orgMem ? 'WHERE oh.organization_id = $1' : ''}
       ORDER BY oh.scheduled_at ASC`,
      orgMem ? [orgMem.organizationId] : []
    );

    const sessionIds = sessionsRes.rows.map((r) => r.id);
    const attendeesBySession = new Map<string, any[]>();
    if (sessionIds.length > 0) {
      const rsvpRes = await query(
        `SELECT r.office_hour_id, r.student_id, r.question, r.created_at AS rsvped_at,
                p.full_name, p.email, p.headline,
                sp.college_name AS college, sp.degree, sp.skills
         FROM ks_office_hour_rsvps r
         JOIN ks_profiles p ON p.id = r.student_id
         LEFT JOIN ks_student_profiles sp ON sp.profile_id = r.student_id
         WHERE r.office_hour_id = ANY($1::uuid[])
         ORDER BY r.created_at DESC`,
        [sessionIds]
      );
      for (const row of rsvpRes.rows) {
        const list = attendeesBySession.get(row.office_hour_id) || [];
        list.push(row);
        attendeesBySession.set(row.office_hour_id, list);
      }
    }

    res.json({
      organization: orgMem
        ? { id: orgMem.organizationId, name: orgMem.organizationName, orgType: orgMem.orgType }
        : null,
      items: sessionsRes.rows.map((s) => {
        const attendees = attendeesBySession.get(s.id) || [];
        return {
          ...s,
          rsvp_count: attendees.length,
          attendees,
        };
      }),
      syncedAt: new Date().toISOString(),
    });
  })
);

app.post(
  '/v1/founder/office-hours',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const orgMem =
      req.actor!.memberships.find((m) => m.orgType === 'startup') ||
      req.actor!.memberships.find((m) => m.orgType === 'college') ||
      req.actor!.memberships[0];

    let organizationId = orgMem?.organizationId || null;
    if (!organizationId && req.actor!.staffRole) {
      const anyOrg = await query<{ id: string }>(`SELECT id FROM ks_organizations ORDER BY created_at ASC LIMIT 1`);
      organizationId = anyOrg.rows[0]?.id || null;
    }
    if (!organizationId) {
      throw new AppError(
        403,
        'NO_ORGANIZATION',
        'Please complete your Company or College profile first before scheduling Office Hours.'
      );
    }

    const body = z
      .object({
        title: z.string().trim().min(3, 'Title must be at least 3 characters').max(140),
        topic: z.string().trim().min(5, 'Topic/agenda must be at least 5 characters').max(600),
        scheduledAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Please pick a valid date and time'),
        durationMinutes: z.coerce.number().int().min(15).max(180).default(45),
        capacity: z.coerce.number().int().min(2).max(500).default(25),
        meetingNote: z.string().trim().max(500).optional().default(''),
      })
      .parse(req.body || {});

    const cleanMeetingNote =
      body.meetingNote.trim() ||
      `https://meet.jit.si/KaryaSprout-OH-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

    const inserted = await query(
      `INSERT INTO ks_office_hours (organization_id, host_profile_id, title, topic, scheduled_at, duration_minutes, capacity, meeting_note)
       VALUES ($1, $2, $3, $4, $5::timestamptz, $6, $7, $8)
       RETURNING *`,
      [
        organizationId,
        req.actor!.id,
        body.title,
        body.topic,
        body.scheduledAt,
        body.durationMinutes,
        body.capacity,
        cleanMeetingNote,
      ]
    );

    res.status(201).json({
      session: inserted.rows[0],
      message: 'Office Hours session is now live on the Student Portal!',
    });
  })
);

app.patch(
  '/v1/founder/office-hours/:id',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const existing = await query<{ id: string; organization_id: string; host_profile_id: string }>(
      `SELECT id, organization_id, host_profile_id FROM ks_office_hours WHERE id = $1`,
      [req.params.id]
    );
    const session = existing.rows[0];
    if (!session) {
      throw new AppError(404, 'OFFICE_HOUR_NOT_FOUND', 'Office Hours session not found.');
    }
    const allowed =
      Boolean(req.actor!.staffRole) ||
      session.host_profile_id === req.actor!.id ||
      req.actor!.memberships.some((m) => m.organizationId === session.organization_id);
    if (!allowed) {
      throw new AppError(403, 'FORBIDDEN', 'You can only edit Office Hours for your own organization.');
    }

    const body = z
      .object({
        title: z.string().trim().min(3).max(140).optional(),
        topic: z.string().trim().min(5).max(600).optional(),
        scheduledAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date').optional(),
        durationMinutes: z.coerce.number().int().min(15).max(180).optional(),
        capacity: z.coerce.number().int().min(2).max(500).optional(),
        meetingNote: z.string().trim().max(500).optional(),
      })
      .parse(req.body || {});

    const updated = await query(
      `UPDATE ks_office_hours
       SET title = COALESCE($2, title),
           topic = COALESCE($3, topic),
           scheduled_at = COALESCE($4::timestamptz, scheduled_at),
           duration_minutes = COALESCE($5, duration_minutes),
           capacity = COALESCE($6, capacity),
           meeting_note = COALESCE($7, meeting_note)
       WHERE id = $1
       RETURNING *`,
      [
        req.params.id,
        body.title ?? null,
        body.topic ?? null,
        body.scheduledAt ?? null,
        body.durationMinutes ?? null,
        body.capacity ?? null,
        body.meetingNote ?? null,
      ]
    );

    res.json({ session: updated.rows[0] });
  })
);

app.delete(
  '/v1/founder/office-hours/:id',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const existing = await query<{ id: string; organization_id: string; host_profile_id: string }>(
      `SELECT id, organization_id, host_profile_id FROM ks_office_hours WHERE id = $1`,
      [req.params.id]
    );
    const session = existing.rows[0];
    if (!session) {
      throw new AppError(404, 'OFFICE_HOUR_NOT_FOUND', 'Office Hours session not found.');
    }
    const allowed =
      Boolean(req.actor!.staffRole) ||
      session.host_profile_id === req.actor!.id ||
      req.actor!.memberships.some((m) => m.organizationId === session.organization_id);
    if (!allowed) {
      throw new AppError(403, 'FORBIDDEN', 'You can only cancel Office Hours for your own organization.');
    }

    await query(`DELETE FROM ks_office_hours WHERE id = $1`, [req.params.id]);
    res.json({ deleted: true, id: req.params.id });
  })
);

// Founder Roles CRUD & Lifecycle
app.get(
  '/v1/founder/roles',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const startupMem = req.actor!.memberships.find((m) => m.orgType === 'startup');
    if (!startupMem) {
      throw new AppError(403, 'NO_STARTUP_ORG', 'Startup membership required.');
    }

    const result = await query(
      `SELECT l.*,
              COALESCE(array_agg(DISTINCT ls.skill) FILTER (WHERE ls.skill IS NOT NULL), '{}') AS skills,
              (SELECT COUNT(*)::int FROM ks_applications a WHERE a.listing_id = l.id) AS applicant_count,
              (SELECT COUNT(*)::int FROM ks_applications a WHERE a.listing_id = l.id AND a.stage = 'shortlisted') AS shortlisted_count
       FROM ks_listings l
       LEFT JOIN ks_listing_skills ls ON ls.listing_id = l.id
       WHERE l.organization_id = $1
       GROUP BY l.id
       ORDER BY l.created_at DESC`,
      [startupMem.organizationId]
    );

    const orgRes = await query<{ name: string; verification_status: string; website_url: string }>(
      `SELECT name, verification_status, website_url FROM ks_organizations WHERE id = $1`,
      [startupMem.organizationId]
    );

    res.json({
      roles: result.rows.map((r) => ({ ...r, stipendFormatted: formatPaiseToINR(r.stipend_paise) })),
      planLimits: { plan_tier: 'unlimited', max_active_roles: 999999, max_seats: 999999, unlimited: true },
      companyVerificationStatus: orgRes.rows[0]?.verification_status || 'pending',
      companyName: orgRes.rows[0]?.name || startupMem.organizationName,
      syncedAt: new Date().toISOString(),
    });
  })
);

app.post(
  '/v1/founder/roles',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const startupMem = req.actor!.memberships.find((m) => m.orgType === 'startup');
    if (!startupMem) {
      throw new AppError(403, 'NO_STARTUP_ORG', 'Startup membership required.');
    }

    const schema = z.object({
      title: z.string().trim().min(3, 'Title must be at least 3 characters').max(140),
      opportunityType: z.enum(['internship', 'job']).optional().default('internship'),
      mission: z.string().trim().min(5, 'Role mission must be at least 5 characters').max(2000),
      expectedDeliverables: z.string().trim().max(2000).optional().default(''),
      stipendInr: z.number().min(0).max(5000000),
      unpaidDisclosure: z.string().trim().max(400).optional().default(''),
      workMode: z.enum(['onsite', 'hybrid', 'remote']),
      city: z.string().trim().min(2, 'City must be at least 2 characters').max(80),
      durationWeeks: z.number().int().min(1).max(104).default(12),
      workloadHoursPerWeek: z.number().int().min(5, 'Workload must be at least 5 hrs/week').max(60, 'Workload must be 60 hrs/week or less').default(20),
      eligibility: z.string().trim().max(500).optional().default(''),
      promptQuestion: z.string().trim().max(400).optional().default(''),
      shipTestPrompt: z.string().trim().max(1500).optional().default(''),
      shipTestMinutes: z.coerce.number().int().min(10).max(90).optional().default(30),
      skills: z.array(z.string().trim().min(1).max(40)).max(15).optional().default([]),
      startsAt: z.string().optional(),
      deadlineAt: z.string().optional(),
      submitForReview: z.boolean().optional().default(true),
    });

    const parsed = schema.parse(req.body);
    const data = {
      ...parsed,
      expectedDeliverables:
        parsed.expectedDeliverables || `Deliver core milestones aligned with: ${parsed.mission.slice(0, 140)}`,
      eligibility: parsed.eligibility || 'Open to students & early-career builders',
      promptQuestion:
        parsed.promptQuestion || 'Share a link to your best shipped project and what part you built.',
      skills: parsed.skills.length > 0 ? parsed.skills : ['Problem Solving'],
    };
    const combinedText = `${data.title} ${data.mission} ${data.expectedDeliverables} ${data.eligibility}`;
    if (FORBIDDEN_FEE_PATTERN.test(combinedText)) {
      throw new AppError(
        400,
        'FEE_POLICY_VIOLATION',
        'KaryaSprout strictly blocks listings requesting recruitment fees, deposits, or training payments from students.'
      );
    }

    if (data.stipendInr === 0 && data.unpaidDisclosure.trim().length < 10) {
      throw new AppError(
        400,
        'UNPAID_DISCLOSURE_REQUIRED',
        'Unpaid roles must include a clear learning and mentorship disclosure.'
      );
    }

    // Check company verification status (only company registration needs verification — once verified, jobs publish instantly!)
    const orgCheck = await query<{ verification_status: string }>(
      `SELECT verification_status FROM ks_organizations WHERE id = $1`,
      [startupMem.organizationId]
    );
    const isCompanyVerified = orgCheck.rows[0]?.verification_status === 'verified';

    if (data.submitForReview && !isCompanyVerified) {
      throw new AppError(
        403,
        'COMPANY_VERIFICATION_REQUIRED',
        'Complete automated company verification first (takes ~3 seconds in Company Profile). Once your company is verified, all job & internship postings publish live instantly!'
      );
    }

    // Unlimited active roles enabled — no pricing or plan-tier role limits!

    const stipendPaise = Math.round(data.stipendInr * 100);
    const slug = `${startupMem.organizationSlug}-${data.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')}-${Date.now().toString(36).slice(-4)}`;
    // Verified companies publish immediately — zero admin review queue for job postings!
    const status = data.submitForReview && isCompanyVerified ? 'published' : 'draft';

    const created = await withTransaction(async (client) => {
      const ins = await client.query(
        `INSERT INTO ks_listings (
           organization_id, created_by, slug, title, opportunity_type, mission, expected_deliverables,
           stipend_paise, unpaid_disclosure, work_mode, city, duration_weeks,
           workload_hours_per_week, eligibility, prompt_question, ship_test_prompt, ship_test_minutes,
           starts_at, deadline_at, status, published_at
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7,
           $8, $9, $10, $11, $12,
           $13, $14, $15, $16, $17,
           COALESCE($18::timestamptz, NOW() + INTERVAL '14 days'),
           COALESCE($19::timestamptz, NOW() + INTERVAL '45 days'), $20,
           CASE WHEN $20 = 'published' THEN NOW() ELSE NULL END
         ) RETURNING *`,
        [
          startupMem.organizationId,
          req.actor!.id,
          slug,
          data.title,
          data.opportunityType,
          data.mission,
          data.expectedDeliverables,
          stipendPaise,
          data.unpaidDisclosure,
          data.workMode,
          data.city,
          data.durationWeeks,
          data.workloadHoursPerWeek,
          data.eligibility,
          data.promptQuestion,
          data.shipTestPrompt || '',
          data.shipTestMinutes || 30,
          data.startsAt || null,
          data.deadlineAt || null,
          status,
        ]
      );
      const listing = ins.rows[0];
      for (const s of data.skills) {
        await client.query(`INSERT INTO ks_listing_skills (listing_id, skill) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [
          listing.id,
          s.trim(),
        ]);
      }

      return listing;
    });

    res.status(201).json({ role: { ...created, skills: data.skills }, publishedImmediately: status === 'published' });
  })
);

app.patch(
  '/v1/founder/roles/:id',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const startupMem = req.actor!.memberships.find((m) => m.orgType === 'startup');
    if (!startupMem) throw new AppError(403, 'NO_STARTUP_ORG', 'Startup membership required.');

    const existing = await query<{ id: string; organization_id: string; status: string }>(
      `SELECT id, organization_id, status FROM ks_listings WHERE id = $1`,
      [req.params.id]
    );
    if (existing.rows.length === 0) throw new AppError(404, 'LISTING_NOT_FOUND', 'Role not found.');
    if (existing.rows[0].organization_id !== startupMem.organizationId) {
      throw new AppError(403, 'CROSS_ORG_DENIED', 'You cannot modify roles belonging to another startup.');
    }

    const schema = z.object({
      action: z.enum(['publish', 'submit_review', 'pause', 'reopen', 'close']).optional(),
      title: z.string().min(3).max(140).optional(),
      mission: z.string().min(5).max(2000).optional(),
      expectedDeliverables: z.string().max(2000).optional(),
      stipendInr: z.number().min(0).max(5000000).optional(),
    });
    const data = schema.parse(req.body);
    const currentStatus = existing.rows[0].status;

    if (currentStatus === 'suspended') {
      throw new AppError(403, 'LISTING_SUSPENDED', 'Suspended listings cannot be modified by founders; submit an appeal.');
    }

    let nextStatus = currentStatus;
    if (data.action === 'publish' || data.action === 'submit_review') {
      const orgCheck = await query<{ verification_status: string }>(
        `SELECT verification_status FROM ks_organizations WHERE id = $1`,
        [startupMem.organizationId]
      );
      if (orgCheck.rows[0]?.verification_status !== 'verified') {
        throw new AppError(
          403,
          'COMPANY_VERIFICATION_REQUIRED',
          'Complete automated company verification in Company Profile before publishing roles live.'
        );
      }
      nextStatus = 'published';
    }
    if (data.action === 'pause' && currentStatus === 'published') nextStatus = 'paused';
    if (data.action === 'reopen' && currentStatus === 'paused') nextStatus = 'published';
    if (data.action === 'close') nextStatus = 'closed';

    const updated = await withTransaction(async (client) => {
      const r = await client.query(
        `UPDATE ks_listings
         SET title = COALESCE($2, title),
             mission = COALESCE($3, mission),
             expected_deliverables = COALESCE($4, expected_deliverables),
             stipend_paise = COALESCE($5, stipend_paise),
             status = $6,
             published_at = CASE WHEN $6 = 'published' THEN COALESCE(published_at, NOW()) ELSE published_at END,
             updated_at = NOW()
         WHERE id = $1 RETURNING *`,
        [
          req.params.id,
          data.title ?? null,
          data.mission ?? null,
          data.expectedDeliverables ?? null,
          data.stipendInr !== undefined ? Math.round(data.stipendInr * 100) : null,
          nextStatus,
        ]
      );

      return r.rows[0];
    });

    res.json({ role: updated });
  })
);

app.use(errorHandler);

if (!process.env.VERCEL && process.env.KS_EMBEDDED !== '1') {
  app.listen(ENV.LISTINGS_SERVICE_PORT, () => {
    console.log(`[listings-service] running on http://localhost:${ENV.LISTINGS_SERVICE_PORT}`);
  });
}

export default app;

