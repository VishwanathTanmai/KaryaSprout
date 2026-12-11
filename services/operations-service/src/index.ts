import express from 'express';
import cors from 'cors';
import { z } from 'zod';
import {
  ENV,
  query,
  withTransaction,
  insertOutboxEvent,
  requireAuth,
  requireStaff,
  formatPaiseToINR,
  AppError,
  asyncHandler,
  errorHandler,
} from '@karyasprout/shared';

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '1mb' }));

const PLANS = {
  starter: {
    id: 'starter',
    name: 'Startup Starter',
    pricePaise: 0,
    maxActiveRoles: 1,
    maxSeats: 1,
    billingCycle: 'monthly',
    features: ['1 active role', '1 recruiter seat', 'Applicant inbox & shared timeline'],
  },
  growth: {
    id: 'growth',
    name: 'Startup Growth',
    pricePaise: 99900,
    maxActiveRoles: 5,
    maxSeats: 3,
    billingCycle: 'monthly',
    features: ['5 active roles', '3 seats', 'Shortlists, templates & funnel metrics'],
  },
  team: {
    id: 'team',
    name: 'Startup Team',
    pricePaise: 249900,
    maxActiveRoles: 15,
    maxSeats: 10,
    billingCycle: 'monthly',
    features: ['15 active roles', '10 seats', 'Reviewer notes, structured scorecards & exports'],
  },
} as const;

app.get('/health', async (_req, res) => {
  try {
    await query('SELECT 1');
    res.json({ service: 'operations-service', status: 'ok', port: ENV.OPERATIONS_SERVICE_PORT });
  } catch (err) {
    res.status(503).json({ service: 'operations-service', status: 'degraded', error: String(err) });
  }
});

// ============================================================================
// STAFF-ONLY ADMIN CONSOLE (MFA REQUIRED)
// ============================================================================

app.get(
  '/v1/admin/overview',
  requireAuth(),
  requireStaff(),
  asyncHandler(async (_req, res) => {
    const metricsRes = await query(`
      SELECT
        (SELECT COUNT(*)::int FROM ks_verification_reviews WHERE status = 'pending') AS pending_reviews,
        (SELECT COUNT(*)::int FROM ks_reports WHERE status IN ('open', 'investigating')) AS open_reports,
        (SELECT COUNT(*)::int FROM ks_organizations WHERE org_type = 'startup' AND verification_status = 'verified') AS verified_startups,
        (SELECT COUNT(*)::int FROM ks_listings WHERE status = 'published') AS published_roles,
        (SELECT COUNT(*)::int FROM ks_listings WHERE status = 'published' AND updated_at < NOW() - INTERVAL '21 days') AS stale_roles,
        (SELECT COUNT(*)::int FROM ks_applications) AS total_applications,
        (SELECT COUNT(*)::int FROM ks_applications WHERE first_founder_reply_at IS NOT NULL) AS responded_applications,
        (SELECT COUNT(*)::int FROM ks_applications WHERE stage IN ('interview', 'offer', 'accepted')) AS interview_plus,
        (SELECT COUNT(*)::int FROM ks_offers WHERE status = 'accepted') AS accepted_offers,
        (SELECT COUNT(*)::int FROM ks_offers) AS total_offers,
        (SELECT COALESCE(ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (first_founder_reply_at - created_at)) / 3600.0)::numeric, 1), 0)
         FROM ks_applications WHERE first_founder_reply_at IS NOT NULL) AS median_reply_hours
    `);

    const m = metricsRes.rows[0];
    const responseRate = m.total_applications > 0 ? Math.round((m.responded_applications / m.total_applications) * 100) : 0;
    const interviewConversion = m.total_applications > 0 ? Math.round((m.interview_plus / m.total_applications) * 100) : 0;
    const offerAcceptance = m.total_offers > 0 ? Math.round((m.accepted_offers / m.total_offers) * 100) : 0;

    res.json({
      metrics: {
        ...m,
        responseRatePercent: responseRate,
        interviewConversionPercent: interviewConversion,
        offerAcceptancePercent: offerAcceptance,
      },
      syncedAt: new Date().toISOString(),
    });
  })
);

app.get(
  '/v1/admin/reviews',
  requireAuth(),
  requireStaff(['verification_reviewer', 'super_admin']),
  asyncHandler(async (_req, res) => {
    const reviewsRes = await query(`
      SELECT r.*,
             sub.full_name AS submitted_by_name, sub.email AS submitted_by_email,
             rev.full_name AS reviewed_by_name,
             o.name AS org_name, o.domain AS org_domain, o.city AS org_city, o.verification_evidence, o.verification_status AS org_status,
             l.title AS listing_title, l.stipend_paise AS listing_stipend_paise, l.expected_deliverables AS listing_deliverables,
             l.work_mode AS listing_work_mode, l.city AS listing_city, l.status AS listing_status,
             lo.name AS listing_org_name
      FROM ks_verification_reviews r
      JOIN ks_profiles sub ON sub.id = r.submitted_by
      LEFT JOIN ks_profiles rev ON rev.id = r.reviewed_by
      LEFT JOIN ks_organizations o ON r.target_type = 'organization' AND o.id = r.target_id
      LEFT JOIN ks_listings l ON r.target_type = 'listing' AND l.id = r.target_id
      LEFT JOIN ks_organizations lo ON lo.id = l.organization_id
      ORDER BY CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END, r.created_at DESC
    `);

    res.json({
      reviews: reviewsRes.rows.map((row) => ({
        ...row,
        listingStipendFormatted:
          row.listing_stipend_paise !== null && row.listing_stipend_paise !== undefined
            ? formatPaiseToINR(row.listing_stipend_paise)
            : null,
      })),
      syncedAt: new Date().toISOString(),
    });
  })
);

app.post(
  '/v1/admin/reviews/:id/decision',
  requireAuth(),
  requireStaff(['verification_reviewer', 'super_admin']),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      decision: z.enum(['approved', 'changes_requested', 'rejected']),
      reason: z.string().min(5).max(1000),
    });
    const { decision, reason } = schema.parse(req.body);

    const revRes = await query<{
      id: string;
      target_type: 'organization' | 'listing';
      target_id: string;
      submitted_by: string;
      status: string;
    }>(`SELECT * FROM ks_verification_reviews WHERE id = $1`, [req.params.id]);

    if (revRes.rows.length === 0) {
      throw new AppError(404, 'REVIEW_NOT_FOUND', 'Verification review record not found.');
    }
    const review = revRes.rows[0];

    const result = await withTransaction(async (client) => {
      const updReview = await client.query(
        `UPDATE ks_verification_reviews
         SET status = $2, decision_reason = $3, reviewed_by = $4, reviewed_at = NOW()
         WHERE id = $1 RETURNING *`,
        [review.id, decision, reason, req.actor!.id]
      );

      if (review.target_type === 'organization') {
        const nextOrgStatus =
          decision === 'approved' ? 'verified' : decision === 'changes_requested' ? 'changes_requested' : 'suspended';
        await client.query(
          `UPDATE ks_organizations
           SET verification_status = $2,
               verified_at = CASE WHEN $2 = 'verified' THEN NOW() ELSE verified_at END,
               updated_at = NOW()
           WHERE id = $1`,
          [review.target_id, nextOrgStatus]
        );
      } else if (review.target_type === 'listing') {
        const nextListingStatus =
          decision === 'approved' ? 'published' : decision === 'changes_requested' ? 'changes_requested' : 'suspended';
        await client.query(
          `UPDATE ks_listings
           SET status = $2,
               moderation_note = $3,
               published_at = CASE WHEN $2 = 'published' THEN COALESCE(published_at, NOW()) ELSE published_at END,
               updated_at = NOW()
           WHERE id = $1`,
          [review.target_id, nextListingStatus, reason]
        );
      }

      await client.query(
        `INSERT INTO ks_audit_events (actor_id, target_type, target_id, action, reason, metadata)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
        [
          req.actor!.id,
          review.target_type,
          review.target_id,
          `review_${decision}`,
          reason,
          JSON.stringify({ reviewId: review.id }),
        ]
      );

      await insertOutboxEvent(client, {
        channel: `user:${review.submitted_by}`,
        eventType: `review.${decision}`,
        aggregateType: review.target_type,
        aggregateId: review.target_id,
        recipientIds: [review.submitted_by, req.actor!.id],
        payload: { decision },
      });

      return updReview.rows[0];
    });

    res.json({ review: result });
  })
);

// Suspend a listing with mandatory audit event & notifications to impacted users
app.post(
  '/v1/admin/listings/:id/suspend',
  requireAuth(),
  requireStaff(['trust_safety', 'super_admin']),
  asyncHandler(async (req, res) => {
    const { reason } = z.object({ reason: z.string().min(5).max(1000) }).parse(req.body);
    const listingRes = await query<{ id: string; organization_id: string; created_by: string; title: string }>(
      `SELECT id, organization_id, created_by, title FROM ks_listings WHERE id = $1`,
      [req.params.id]
    );
    if (listingRes.rows.length === 0) throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found.');
    const listing = listingRes.rows[0];

    await withTransaction(async (client) => {
      await client.query(
        `UPDATE ks_listings SET status = 'suspended', moderation_note = $2, updated_at = NOW() WHERE id = $1`,
        [listing.id, reason]
      );
      await client.query(
        `INSERT INTO ks_sanctions_appeals (target_type, target_id, sanction_type, reason, issued_by)
         VALUES ('listing', $1, 'listing_suspended', $2, $3)`,
        [listing.id, reason, req.actor!.id]
      );
      await client.query(
        `INSERT INTO ks_audit_events (actor_id, target_type, target_id, action, reason)
         VALUES ($1, 'listing', $2, 'listing_suspended', $3)`,
        [req.actor!.id, listing.id, reason]
      );

      // Notify founder + any impacted applicants
      const impacted = await client.query<{ student_id: string }>(
        `SELECT student_id FROM ks_applications WHERE listing_id = $1`,
        [listing.id]
      );
      const recipients = Array.from(new Set([listing.created_by, ...impacted.rows.map((r) => r.student_id)]));
      await insertOutboxEvent(client, {
        channel: `listing:${listing.id}`,
        eventType: 'listing.suspended',
        aggregateType: 'listing',
        aggregateId: listing.id,
        recipientIds: recipients,
        payload: { status: 'suspended' },
      });
    });

    res.json({ suspended: true, listingId: listing.id, reason });
  })
);

// Reports: user submission + staff triage
app.post(
  '/v1/reports',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      targetType: z.enum(['listing', 'organization', 'conversation', 'user']),
      targetId: z.string().uuid(),
      category: z.enum(['fee_requested', 'misleading_stipend', 'harassment', 'spam', 'fake_company', 'other']),
      details: z.string().min(10).max(1500),
    });
    const data = schema.parse(req.body);
    const ins = await query(
      `INSERT INTO ks_reports (reporter_id, target_type, target_id, category, details)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [req.actor!.id, data.targetType, data.targetId, data.category, data.details]
    );
    res.status(201).json({ report: ins.rows[0] });
  })
);

app.get(
  '/v1/admin/reports',
  requireAuth(),
  requireStaff(['trust_safety', 'super_admin']),
  asyncHandler(async (_req, res) => {
    const reports = await query(`
      SELECT r.*, rep.full_name AS reporter_name, rep.email AS reporter_email,
             res.full_name AS resolved_by_name
      FROM ks_reports r
      JOIN ks_profiles rep ON rep.id = r.reporter_id
      LEFT JOIN ks_profiles res ON res.id = r.resolved_by
      ORDER BY CASE WHEN r.status = 'open' THEN 0 ELSE 1 END, r.created_at DESC
    `);
    res.json({ reports: reports.rows, syncedAt: new Date().toISOString() });
  })
);

app.patch(
  '/v1/admin/reports/:id',
  requireAuth(),
  requireStaff(['trust_safety', 'super_admin']),
  asyncHandler(async (req, res) => {
    const { status, resolutionNote } = z
      .object({
        status: z.enum(['investigating', 'resolved', 'dismissed']),
        resolutionNote: z.string().min(5).max(1000),
      })
      .parse(req.body);

    const updated = await withTransaction(async (client) => {
      const r = await client.query(
        `UPDATE ks_reports
         SET status = $2, resolution_note = $3, resolved_by = $4, resolved_at = NOW()
         WHERE id = $1 RETURNING *`,
        [req.params.id, status, resolutionNote, req.actor!.id]
      );
      if (r.rows.length === 0) throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found.');

      await client.query(
        `INSERT INTO ks_audit_events (actor_id, target_type, target_id, action, reason)
         VALUES ($1, 'report', $2, $3, $4)`,
        [req.actor!.id, req.params.id, `report_${status}`, resolutionNote]
      );
      return r.rows[0];
    });

    res.json({ report: updated });
  })
);

app.get(
  '/v1/admin/sanctions',
  requireAuth(),
  requireStaff(['trust_safety', 'super_admin']),
  asyncHandler(async (_req, res) => {
    const sanctions = await query(`
      SELECT s.*, p.full_name AS issued_by_name
      FROM ks_sanctions_appeals s
      JOIN ks_profiles p ON p.id = s.issued_by
      ORDER BY s.created_at DESC
    `);
    res.json({ sanctions: sanctions.rows, syncedAt: new Date().toISOString() });
  })
);

app.get(
  '/v1/admin/audit',
  requireAuth(),
  requireStaff(),
  asyncHandler(async (_req, res) => {
    const logs = await query(`
      SELECT a.*, p.full_name AS actor_name, p.email AS actor_email
      FROM ks_audit_events a
      JOIN ks_profiles p ON p.id = a.actor_id
      ORDER BY a.created_at DESC
      LIMIT 100
    `);
    res.json({ events: logs.rows, syncedAt: new Date().toISOString() });
  })
);

// ============================================================================
// FOUNDER BILLING (INR / PAISE / GST / RAZORPAY-READY)
// ============================================================================

app.get(
  '/v1/founder/billing',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const startupMem = req.actor!.memberships.find((m) => m.orgType === 'startup');
    if (!startupMem) throw new AppError(403, 'NO_STARTUP_ORG', 'Startup membership required.');

    const subRes = await query(`SELECT * FROM ks_subscriptions WHERE organization_id = $1`, [startupMem.organizationId]);
    const invoicesRes = await query(
      `SELECT * FROM ks_invoices WHERE organization_id = $1 ORDER BY issued_at DESC LIMIT 20`,
      [startupMem.organizationId]
    );
    const usageRes = await query(
      `SELECT
         (SELECT COUNT(*)::int FROM ks_listings WHERE organization_id = $1 AND status IN ('published', 'pending_review')) AS active_roles,
         (SELECT COUNT(*)::int FROM ks_memberships WHERE organization_id = $1 AND status = 'active') AS active_seats`,
      [startupMem.organizationId]
    );

    res.json({
      unlimited: true,
      subscription: {
        ...(subRes.rows[0] || {}),
        plan_tier: 'unlimited',
        price_paise: 0,
        max_active_roles: 999999,
        max_seats: 999999,
        status: 'active',
      },
      usage: usageRes.rows[0],
      invoices: invoicesRes.rows,
      availablePlans: [],
      syncedAt: new Date().toISOString(),
    });
  })
);

app.post(
  '/v1/founder/billing/upgrade',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const startupMem = req.actor!.memberships.find((m) => m.orgType === 'startup');
    if (!startupMem) throw new AppError(403, 'NO_STARTUP_ORG', 'Startup membership required.');

    const { planTier } = z.object({ planTier: z.enum(['starter', 'growth', 'team']) }).parse(req.body);
    const plan = PLANS[planTier];
    const subtotalPaise = plan.pricePaise;
    const gstPaise = Math.round(subtotalPaise * 0.18);
    const totalPaise = subtotalPaise + gstPaise;

    const result = await withTransaction(async (client) => {
      const sub = await client.query(
        `INSERT INTO ks_subscriptions (organization_id, plan_tier, price_paise, max_active_roles, max_seats, status, renews_at)
         VALUES ($1, $2, $3, $4, $5, 'active', NOW() + INTERVAL '30 days')
         ON CONFLICT (organization_id) DO UPDATE
           SET plan_tier = EXCLUDED.plan_tier,
               price_paise = EXCLUDED.price_paise,
               max_active_roles = EXCLUDED.max_active_roles,
               max_seats = EXCLUDED.max_seats,
               status = 'active',
               renews_at = NOW() + INTERVAL '30 days',
               updated_at = NOW()
         RETURNING *`,
        [startupMem.organizationId, plan.id, plan.pricePaise, plan.maxActiveRoles, plan.maxSeats]
      );

      let invoice = null;
      if (subtotalPaise > 0) {
        const invNumber = `KS-2026-${Date.now().toString().slice(-6)}`;
        const invRes = await client.query(
          `INSERT INTO ks_invoices (organization_id, invoice_number, plan_tier, subtotal_paise, gst_paise, total_paise, status)
           VALUES ($1, $2, $3, $4, $5, $6, 'paid') RETURNING *`,
          [startupMem.organizationId, invNumber, plan.id, subtotalPaise, gstPaise, totalPaise]
        );
        invoice = invRes.rows[0];
      }

      await client.query(
        `INSERT INTO ks_audit_events (actor_id, target_type, target_id, action, reason)
         VALUES ($1, 'subscription', $2, 'plan_changed', $3)`,
        [req.actor!.id, startupMem.organizationId, `Switched plan to ${plan.name} (total incl. 18% GST: ${formatPaiseToINR(totalPaise)})`]
      );

      return { subscription: sub.rows[0], invoice };
    });

    res.json(result);
  })
);

// ============================================================================
// INTERNAL REAL-TIME AUTOMATIONS ENGINE (Zero External APIs)
// ============================================================================

async function runInternalAutomationSweep() {
  const stats = {
    expiredOffers: 0,
    closedExpiredRoles: 0,
    interviewRemindersSent: 0,
    officeHourRemindersSent: 0,
    ranAt: new Date().toISOString(),
  };

  try {
    // 1. Auto-Expire Stale Offers (for orgs with auto_expire_offers enabled or default)
    const expOffers = await query<{
      offer_id: string;
      application_id: string;
      organization_id: string;
      student_id: string;
      listing_title: string;
    }>(
      `SELECT off.id AS offer_id, off.application_id, a.organization_id, a.student_id, l.title AS listing_title
       FROM ks_offers off
       JOIN ks_applications a ON a.id = off.application_id
       JOIN ks_listings l ON l.id = a.listing_id
       LEFT JOIN ks_org_automations oa ON oa.organization_id = a.organization_id
       WHERE off.status = 'pending'
         AND off.expires_at < NOW()
         AND COALESCE(oa.auto_expire_offers, true) = true`
    );

    for (const row of expOffers.rows) {
      await withTransaction(async (client) => {
        await client.query(`UPDATE ks_offers SET status = 'expired' WHERE id = $1`, [row.offer_id]);
        await client.query(
          `UPDATE ks_applications SET stage = 'closed', version = version + 1, updated_at = NOW() WHERE id = $1 AND stage = 'offer'`,
          [row.application_id]
        );
        const members = await client.query<{ profile_id: string }>(
          `SELECT profile_id FROM ks_memberships WHERE organization_id = $1 AND status = 'active'`,
          [row.organization_id]
        );
        const actorId = members.rows[0]?.profile_id || row.student_id;
        await client.query(
          `INSERT INTO ks_application_events (application_id, actor_id, event_type, from_stage, to_stage, candidate_note)
           VALUES ($1, $2, 'offer_auto_expired', 'offer', 'closed', 'Offer validity period expired automatically.')`,
          [row.application_id, actorId]
        );
        await client.query(
          `INSERT INTO ks_automation_runs (organization_id, rule_key, summary, target_type, target_id, metadata)
           VALUES ($1, 'auto_offer_expired', $2, 'application', $3, $4::jsonb)`,
          [
            row.organization_id,
            `Auto-expired pending offer for "${row.listing_title}" past deadline`,
            row.application_id,
            JSON.stringify({ offerId: row.offer_id }),
          ]
        );
        await insertOutboxEvent(client, {
          channel: `application:${row.application_id}`,
          eventType: 'offer.expired',
          aggregateType: 'application',
          aggregateId: row.application_id,
          recipientIds: Array.from(new Set([row.student_id, ...members.rows.map((m) => m.profile_id)])),
          payload: { title: row.listing_title, automated: true },
        });
      });
      stats.expiredOffers += 1;
    }

    // 2. Auto-Close Published Roles Past Deadline
    const expRoles = await query<{ id: string; organization_id: string; title: string }>(
      `UPDATE ks_listings
       SET status = 'closed', updated_at = NOW()
       WHERE status = 'published' AND deadline_at IS NOT NULL AND deadline_at < NOW()
       RETURNING id, organization_id, title`
    );
    for (const r of expRoles.rows) {
      const members = await query<{ profile_id: string }>(
        `SELECT profile_id FROM ks_memberships WHERE organization_id = $1 AND status = 'active'`,
        [r.organization_id]
      );
      await query(
        `INSERT INTO ks_automation_runs (organization_id, rule_key, summary, target_type, target_id, metadata)
         VALUES ($1, 'auto_role_closed', $2, 'listing', $3, $4::jsonb)`,
        [r.organization_id, `Auto-closed role "${r.title}" after application deadline passed`, r.id, JSON.stringify({})]
      );
      if (members.rows.length > 0) {
        await query(
          `INSERT INTO ks_outbox (channel, event_type, aggregate_type, aggregate_id, recipient_ids, payload)
           VALUES ($1, 'listing.auto_closed', 'listing', $2, $3, $4::jsonb)`,
          [
            `org:${r.organization_id}`,
            r.id,
            members.rows.map((m) => m.profile_id),
            JSON.stringify({ title: r.title, automated: true }),
          ]
        );
      }
      stats.closedExpiredRoles += 1;
    }

    // 3. Real-Time 15-Minute Interview Reminders (Deduplicated via ks_reminder_dispatches)
    const soonInterviews = await query<{
      id: string;
      application_id: string;
      organization_id: string;
      student_id: string;
      scheduled_by: string;
      scheduled_at: string;
      location_or_link: string;
      listing_title: string;
      org_name: string;
    }>(
      `SELECT i.id, i.application_id, a.organization_id, a.student_id, i.scheduled_by,
              i.scheduled_at, i.location_or_link, l.title AS listing_title, o.name AS org_name
       FROM ks_interviews i
       JOIN ks_applications a ON a.id = i.application_id
       JOIN ks_listings l ON l.id = a.listing_id
       JOIN ks_organizations o ON o.id = a.organization_id
       LEFT JOIN ks_org_automations oa ON oa.organization_id = a.organization_id
       WHERE i.status = 'scheduled'
         AND i.scheduled_at > NOW() - INTERVAL '2 minutes'
         AND i.scheduled_at <= NOW() + INTERVAL '15 minutes'
         AND COALESCE(oa.auto_reminders_enabled, true) = true`
    );

    for (const iv of soonInterviews.rows) {
      const key = `interview_15m:${iv.id}`;
      const claimed = await query(
        `INSERT INTO ks_reminder_dispatches (reminder_key) VALUES ($1) ON CONFLICT DO NOTHING RETURNING reminder_key`,
        [key]
      );
      if (claimed.rows.length === 0) continue;

      const recipients = Array.from(new Set([iv.student_id, iv.scheduled_by]));
      await query(
        `INSERT INTO ks_automation_runs (organization_id, rule_key, summary, target_type, target_id, metadata)
         VALUES ($1, 'auto_reminder_15m', $2, 'interview', $3, $4::jsonb)`,
        [
          iv.organization_id,
          `Sent 15-min live interview reminder for "${iv.listing_title}"`,
          iv.id,
          JSON.stringify({ scheduledAt: iv.scheduled_at }),
        ]
      );
      await query(
        `INSERT INTO ks_outbox (channel, event_type, aggregate_type, aggregate_id, recipient_ids, payload)
         VALUES ('reminders', 'reminder.upcoming', 'interview', $1, $2, $3::jsonb)`,
        [
          iv.id,
          recipients,
          JSON.stringify({
            kind: 'interview',
            title: `Interview starting soon: ${iv.listing_title} (${iv.org_name})`,
            scheduledAt: iv.scheduled_at,
            meetingLink: iv.location_or_link || '',
          }),
        ]
      );
      stats.interviewRemindersSent += 1;
    }

    // 4. Real-Time 15-Minute Founder Office Hours Reminders
    const soonOh = await query<{
      id: string;
      organization_id: string;
      host_profile_id: string;
      title: string;
      scheduled_at: string;
      meeting_note: string;
    }>(
      `SELECT oh.id, oh.organization_id, oh.host_profile_id, oh.title, oh.scheduled_at, oh.meeting_note
       FROM ks_office_hours oh
       LEFT JOIN ks_org_automations oa ON oa.organization_id = oh.organization_id
       WHERE oh.scheduled_at > NOW() - INTERVAL '2 minutes'
         AND oh.scheduled_at <= NOW() + INTERVAL '15 minutes'
         AND COALESCE(oa.auto_reminders_enabled, true) = true`
    );

    for (const oh of soonOh.rows) {
      const key = `office_hour_15m:${oh.id}`;
      const claimed = await query(
        `INSERT INTO ks_reminder_dispatches (reminder_key) VALUES ($1) ON CONFLICT DO NOTHING RETURNING reminder_key`,
        [key]
      );
      if (claimed.rows.length === 0) continue;

      const rsvps = await query<{ student_id: string }>(
        `SELECT student_id FROM ks_office_hour_rsvps WHERE office_hour_id = $1`,
        [oh.id]
      );
      const recipients = Array.from(new Set([oh.host_profile_id, ...rsvps.rows.map((r) => r.student_id)]));
      await query(
        `INSERT INTO ks_automation_runs (organization_id, rule_key, summary, target_type, target_id, metadata)
         VALUES ($1, 'auto_reminder_15m', $2, 'office_hour', $3, $4::jsonb)`,
        [
          oh.organization_id,
          `Sent 15-min live Office Hours reminder for "${oh.title}" (${recipients.length} participant(s))`,
          oh.id,
          JSON.stringify({ scheduledAt: oh.scheduled_at, recipientCount: recipients.length }),
        ]
      );
      await query(
        `INSERT INTO ks_outbox (channel, event_type, aggregate_type, aggregate_id, recipient_ids, payload)
         VALUES ('reminders', 'reminder.upcoming', 'office_hour', $1, $2, $3::jsonb)`,
        [
          oh.id,
          recipients,
          JSON.stringify({
            kind: 'office_hour',
            title: `Office Hours starting soon: ${oh.title}`,
            scheduledAt: oh.scheduled_at,
            meetingLink: oh.meeting_note || '',
          }),
        ]
      );
      stats.officeHourRemindersSent += 1;
    }
  } catch (err) {
    console.error('[Internal Automation Sweep Error]', err);
  }

  return stats;
}

// Get Founder/Org Automation Settings, Live Velocity Metrics & Real Execution Log
app.get(
  '/v1/founder/automations',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const orgMem =
      req.actor!.memberships.find((m) => m.orgType === 'startup') ||
      req.actor!.memberships.find((m) => m.orgType === 'college') ||
      req.actor!.memberships[0];
    if (!orgMem) {
      throw new AppError(403, 'ORG_REQUIRED', 'Startup or college membership required to manage automations.');
    }

    const rulesRes = await query(`SELECT * FROM ks_org_automations WHERE organization_id = $1`, [orgMem.organizationId]);
    const rules = rulesRes.rows[0] || {
      organization_id: orgMem.organizationId,
      auto_shortlist_enabled: true,
      auto_shortlist_min_score: 75,
      auto_shortlist_min_skill_pct: 50,
      auto_welcome_enabled: true,
      auto_welcome_message:
        'Thanks for applying! Our team reviews proof-of-work portfolios directly and responds right here in your inbox.',
      auto_away_enabled: false,
      auto_away_message:
        'Thanks for reaching out! Our team is heads-down building right now and typically responds within 24 hours.',
      auto_close_on_offer_accept: false,
      auto_expire_offers: true,
      auto_reminders_enabled: true,
      auto_scam_shield_enabled: true,
    };

    const runsRes = await query(
      `SELECT id, rule_key, status, summary, target_type, target_id, metadata, created_at
       FROM ks_automation_runs
       WHERE organization_id = $1
       ORDER BY created_at DESC
       LIMIT 30`,
      [orgMem.organizationId]
    );

    // Live auto-computed Founder Hiring Metrics from real Supabase data
    const metricsRes = await query(
      `SELECT
         (SELECT COUNT(*)::int FROM ks_applications WHERE organization_id = $1) AS total_applications,
         (SELECT COUNT(*)::int FROM ks_applications WHERE organization_id = $1 AND stage IN ('shortlisted', 'interview', 'offer', 'accepted')) AS shortlisted_plus,
         (SELECT COUNT(*)::int FROM ks_applications WHERE organization_id = $1 AND first_founder_reply_at IS NOT NULL) AS replied_count,
         (SELECT ROUND(AVG(EXTRACT(EPOCH FROM (first_founder_reply_at - created_at)) / 3600.0)::numeric, 1)
          FROM ks_applications WHERE organization_id = $1 AND first_founder_reply_at IS NOT NULL) AS avg_response_hours,
         (SELECT COUNT(*)::int FROM ks_offers off JOIN ks_applications a ON a.id = off.application_id WHERE a.organization_id = $1) AS total_offers,
         (SELECT COUNT(*)::int FROM ks_offers off JOIN ks_applications a ON a.id = off.application_id WHERE a.organization_id = $1 AND off.status = 'accepted') AS accepted_offers,
         (SELECT COUNT(*)::int FROM ks_automation_runs WHERE organization_id = $1) AS total_automation_runs`,
      [orgMem.organizationId]
    );

    const m = metricsRes.rows[0];
    const avgHours = m.avg_response_hours !== null ? Number(m.avg_response_hours) : null;
    const shortlistRate = m.total_applications > 0 ? Math.round((m.shortlisted_plus / m.total_applications) * 100) : 0;
    const offerAcceptanceRate = m.total_offers > 0 ? Math.round((m.accepted_offers / m.total_offers) * 100) : 0;

    res.json({
      organization: { id: orgMem.organizationId, name: orgMem.organizationName },
      rules,
      runs: runsRes.rows,
      metrics: {
        totalApplications: m.total_applications,
        repliedCount: m.replied_count,
        avgResponseHours: avgHours,
        fastResponder: avgHours !== null && avgHours <= 24,
        shortlistRate,
        offerAcceptanceRate,
        totalAutomationRuns: m.total_automation_runs,
      },
      schedulerIntervalSeconds: 60,
      syncedAt: new Date().toISOString(),
    });
  })
);

app.put(
  '/v1/founder/automations',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const orgMem =
      req.actor!.memberships.find((m) => m.orgType === 'startup') ||
      req.actor!.memberships.find((m) => m.orgType === 'college') ||
      req.actor!.memberships[0];
    if (!orgMem) {
      throw new AppError(403, 'ORG_REQUIRED', 'Startup or college membership required.');
    }

    const body = z
      .object({
        autoShortlistEnabled: z.boolean().default(true),
        autoShortlistMinScore: z.coerce.number().int().min(10).max(100).default(75),
        autoShortlistMinSkillPct: z.coerce.number().int().min(10).max(100).default(50),
        autoWelcomeEnabled: z.boolean().default(true),
        autoWelcomeMessage: z.string().trim().max(1000).default(''),
        autoAwayEnabled: z.boolean().default(false),
        autoAwayMessage: z.string().trim().max(1000).default(''),
        autoCloseOnOfferAccept: z.boolean().default(false),
        autoExpireOffers: z.boolean().default(true),
        autoRemindersEnabled: z.boolean().default(true),
        autoScamShieldEnabled: z.boolean().default(true),
      })
      .parse(req.body || {});

    const saved = await query(
      `INSERT INTO ks_org_automations (
         organization_id, auto_shortlist_enabled, auto_shortlist_min_score, auto_shortlist_min_skill_pct,
         auto_welcome_enabled, auto_welcome_message, auto_away_enabled, auto_away_message,
         auto_close_on_offer_accept, auto_expire_offers, auto_reminders_enabled, auto_scam_shield_enabled, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW())
       ON CONFLICT (organization_id) DO UPDATE SET
         auto_shortlist_enabled = EXCLUDED.auto_shortlist_enabled,
         auto_shortlist_min_score = EXCLUDED.auto_shortlist_min_score,
         auto_shortlist_min_skill_pct = EXCLUDED.auto_shortlist_min_skill_pct,
         auto_welcome_enabled = EXCLUDED.auto_welcome_enabled,
         auto_welcome_message = EXCLUDED.auto_welcome_message,
         auto_away_enabled = EXCLUDED.auto_away_enabled,
         auto_away_message = EXCLUDED.auto_away_message,
         auto_close_on_offer_accept = EXCLUDED.auto_close_on_offer_accept,
         auto_expire_offers = EXCLUDED.auto_expire_offers,
         auto_reminders_enabled = EXCLUDED.auto_reminders_enabled,
         auto_scam_shield_enabled = EXCLUDED.auto_scam_shield_enabled,
         updated_at = NOW()
       RETURNING *`,
      [
        orgMem.organizationId,
        body.autoShortlistEnabled,
        body.autoShortlistMinScore,
        body.autoShortlistMinSkillPct,
        body.autoWelcomeEnabled,
        body.autoWelcomeMessage,
        body.autoAwayEnabled,
        body.autoAwayMessage,
        body.autoCloseOnOfferAccept,
        body.autoExpireOffers,
        body.autoRemindersEnabled,
        body.autoScamShieldEnabled,
      ]
    );

    res.json({ rules: saved.rows[0], message: 'Automation rules saved & active immediately!' });
  })
);

app.post(
  '/v1/founder/automations/run-now',
  requireAuth(),
  asyncHandler(async (_req, res) => {
    const stats = await runInternalAutomationSweep();
    res.json({ stats, message: 'Internal automation sweep completed.' });
  })
);

// Real-Time Upcoming In-App Reminders (Interviews + Office Hours within next 60 mins)
app.get(
  '/v1/notifications/upcoming',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const actor = req.actor!;
    const orgIds = actor.memberships.map((m) => m.organizationId);

    const interviews = await query<{
      id: string;
      scheduled_at: string;
      location_or_link: string;
      listing_title: string;
      org_name: string;
    }>(
      `SELECT i.id, i.scheduled_at, i.location_or_link, l.title AS listing_title, o.name AS org_name
       FROM ks_interviews i
       JOIN ks_applications a ON a.id = i.application_id
       JOIN ks_listings l ON l.id = a.listing_id
       JOIN ks_organizations o ON o.id = a.organization_id
       WHERE i.status = 'scheduled'
         AND i.scheduled_at > NOW() - INTERVAL '15 minutes'
         AND i.scheduled_at <= NOW() + INTERVAL '60 minutes'
         AND (a.student_id = $1 OR i.scheduled_by = $1 OR a.organization_id = ANY($2::uuid[]))
       ORDER BY i.scheduled_at ASC`,
      [actor.id, orgIds]
    );

    const officeHours = await query<{
      id: string;
      title: string;
      scheduled_at: string;
      meeting_note: string;
      startup_name: string;
    }>(
      `SELECT oh.id, oh.title, oh.scheduled_at, oh.meeting_note, o.name AS startup_name
       FROM ks_office_hours oh
       JOIN ks_organizations o ON o.id = oh.organization_id
       WHERE oh.scheduled_at > NOW() - INTERVAL '15 minutes'
         AND oh.scheduled_at <= NOW() + INTERVAL '60 minutes'
         AND (
           oh.host_profile_id = $1
           OR EXISTS (SELECT 1 FROM ks_office_hour_rsvps r WHERE r.office_hour_id = oh.id AND r.student_id = $1)
         )
       ORDER BY oh.scheduled_at ASC`,
      [actor.id]
    );

    const reminders = [
      ...interviews.rows.map((iv) => ({
        id: `iv:${iv.id}`,
        kind: 'interview' as const,
        title: `Interview: ${iv.listing_title} · ${iv.org_name}`,
        scheduledAt: iv.scheduled_at,
        meetingLink: iv.location_or_link || '',
      })),
      ...officeHours.rows.map((oh) => ({
        id: `oh:${oh.id}`,
        kind: 'office_hour' as const,
        title: `Office Hours: ${oh.title} · ${oh.startup_name}`,
        scheduledAt: oh.scheduled_at,
        meetingLink: oh.meeting_note || '',
      })),
    ].sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt));

    res.json({ reminders, syncedAt: new Date().toISOString() });
  })
);

// Offline Reconnect Event Recovery (Outbox Replay)
app.get(
  '/v1/events/since',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const since = typeof req.query.since === 'string' ? req.query.since : new Date(Date.now() - 60000).toISOString();
    const events = await query(
      `SELECT id, channel, event_type, aggregate_type, aggregate_id, payload, created_at
       FROM ks_outbox
       WHERE created_at > $1::timestamptz
         AND $2::uuid = ANY(recipient_ids)
       ORDER BY created_at ASC
       LIMIT 100`,
      [since, req.actor!.id]
    );
    res.json({ events: events.rows, syncedAt: new Date().toISOString() });
  })
);

app.use(errorHandler);

if (!process.env.VERCEL && process.env.KS_EMBEDDED !== '1') {
  // Start internal zero-external-API automation scheduler (every 60s)
  setInterval(() => {
    void runInternalAutomationSweep();
  }, 60_000);

  app.listen(ENV.OPERATIONS_SERVICE_PORT, () => {
    console.log(`[operations-service] running on http://localhost:${ENV.OPERATIONS_SERVICE_PORT}`);
    // Initial lightweight sweep 5 seconds after boot
    setTimeout(() => void runInternalAutomationSweep(), 5000);
  });
}

export default app;

