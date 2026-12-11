import express from 'express';
import cors from 'cors';
import crypto from 'crypto';
import { z } from 'zod';
import {
  ENV,
  query,
  withTransaction,
  insertOutboxEvent,
  requireAuth,
  hasOrgAccess,
  formatPaiseToINR,
  formatIST,
  AppError,
  asyncHandler,
  errorHandler,
  type ApplicationStage,
} from '@karyasprout/shared';

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '15mb' }));

const ALLOWED_FOUNDER_TRANSITIONS: Record<ApplicationStage, ApplicationStage[]> = {
  applied: ['shortlisted', 'interview', 'offer', 'closed'],
  shortlisted: ['interview', 'offer', 'closed'],
  interview: ['offer', 'closed'],
  offer: ['closed'],
  accepted: [],
  declined: ['closed'],
  withdrawn: [],
  closed: ['shortlisted'],
};

app.get('/health', async (_req, res) => {
  try {
    await query('SELECT 1');
    res.json({ service: 'hiring-service', status: 'ok', port: ENV.HIRING_SERVICE_PORT });
  } catch (err) {
    res.status(503).json({ service: 'hiring-service', status: 'degraded', error: String(err) });
  }
});

// Student applies to a published internship (atomic: application + initial timeline event + conversation + outbox)
app.post(
  '/v1/internships/:id/applications',
  requireAuth(),
  asyncHandler(async (req, res) => {
    if (req.actor!.primaryRole !== 'student') {
      throw new AppError(403, 'STUDENT_ONLY', 'Only student accounts can submit internship applications.');
    }

    const schema = z.object({
      fullName: z.string().trim().min(2, 'Please enter your full name').max(120),
      mobileNumber: z.string().trim().min(7, 'Please enter a valid mobile number').max(25),
      experience: z.string().trim().min(2, 'Please describe your experience (e.g. Fresher or 2 years SDE)').max(600),
      coreSkills: z.array(z.string().trim().min(1).max(40)).min(1, 'Add at least 1 core skill').max(20),
      resumeFilename: z.string().trim().max(180).optional().default(''),
      resumeExtractedText: z.string().max(15000).optional().default(''),
      resumeDataUrl: z.string().max(6_000_000).optional().default(''),
      voiceIntroDataUrl: z.string().max(4_000_000).optional().default(''),
      voiceIntroDurationSec: z.coerce.number().int().min(0).max(45).optional().default(0),
      proofTitle: z.string().trim().max(160).optional().default(''),
      proofUrl: z.string().trim().max(400).optional().default(''),
      promptAnswer: z.string().trim().min(5, 'Please write a short note or answer to the role prompt').max(2000),
      sharedResume: z.boolean().optional().default(true),
      confirmedDisclosure: z.literal(true),
    });
    const parsed = schema.parse(req.body);
    const body = {
      ...parsed,
      proofTitle: parsed.proofTitle || `${parsed.fullName} — Resume & Core Skills`,
      proofUrl: /^https?:\/\//i.test(parsed.proofUrl) ? parsed.proofUrl : '',
    };
    const listingId = req.params.id;

    const listingRes = await query<{
      id: string;
      organization_id: string;
      title: string;
      status: string;
      org_name: string;
    }>(
      `SELECT l.id, l.organization_id, l.title, l.status, o.name AS org_name
       FROM ks_listings l
       JOIN ks_organizations o ON o.id = l.organization_id
       WHERE l.id = $1`,
      [listingId]
    );

    if (listingRes.rows.length === 0 || listingRes.rows[0].status !== 'published') {
      throw new AppError(404, 'LISTING_UNAVAILABLE', 'This internship is not currently accepting applications.');
    }
    const listing = listingRes.rows[0];

    // Double-click / duplicate protection: return existing application safely if already applied
    const existingRes = await query(
      `SELECT * FROM ks_applications WHERE listing_id = $1 AND student_id = $2`,
      [listing.id, req.actor!.id]
    );
    if (existingRes.rows.length > 0) {
      res.status(200).json({
        application: existingRes.rows[0],
        alreadyApplied: true,
        message: 'You have already applied to this role.',
      });
      return;
    }

    const result = await withTransaction(async (client) => {
      // Sync candidate's Full Name, Mobile Number, Experience, Core Skills & Resume to profile
      await client.query(
        `UPDATE ks_profiles
         SET full_name = CASE WHEN $2 != '' THEN $2 ELSE full_name END,
             mobile_number = CASE WHEN $3 != '' THEN $3 ELSE mobile_number END,
             updated_at = NOW()
         WHERE id = $1`,
        [req.actor!.id, body.fullName, body.mobileNumber]
      );
      await client.query(
        `INSERT INTO ks_student_profiles (profile_id, experience_summary, skills, resume_filename, resume_extracted_summary, resume_data_url)
         VALUES ($1, $2, $3, NULLIF($4, ''), $5, $6)
         ON CONFLICT (profile_id) DO UPDATE
           SET experience_summary = CASE WHEN EXCLUDED.experience_summary != '' THEN EXCLUDED.experience_summary ELSE ks_student_profiles.experience_summary END,
               skills = CASE WHEN array_length(EXCLUDED.skills, 1) > 0 THEN EXCLUDED.skills ELSE ks_student_profiles.skills END,
               resume_filename = COALESCE(EXCLUDED.resume_filename, ks_student_profiles.resume_filename),
               resume_extracted_summary = CASE WHEN EXCLUDED.resume_extracted_summary != '' THEN EXCLUDED.resume_extracted_summary ELSE ks_student_profiles.resume_extracted_summary END,
               resume_data_url = CASE WHEN EXCLUDED.resume_data_url != '' THEN EXCLUDED.resume_data_url ELSE ks_student_profiles.resume_data_url END,
               updated_at = NOW()`,
        [
          req.actor!.id,
          body.experience,
          body.coreSkills,
          body.resumeFilename,
          body.resumeExtractedText.slice(0, 800),
          body.resumeDataUrl || '',
        ]
      );

      // Atomic insert with ON CONFLICT safety for concurrent double clicks
      const appIns = await client.query(
        `INSERT INTO ks_applications (
           listing_id, organization_id, student_id, stage, proof_title, proof_url, prompt_answer, shared_resume,
           applicant_full_name, applicant_mobile, applicant_experience, applicant_skills, resume_filename, resume_data_url,
           voice_intro_data_url, voice_intro_duration_sec, source
         ) VALUES ($1, $2, $3, 'applied', $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'direct')
         ON CONFLICT (listing_id, student_id) DO NOTHING
         RETURNING *`,
        [
          listing.id,
          listing.organization_id,
          req.actor!.id,
          body.proofTitle,
          body.proofUrl,
          body.promptAnswer,
          body.sharedResume || Boolean(body.resumeFilename),
          body.fullName,
          body.mobileNumber,
          body.experience,
          body.coreSkills,
          body.resumeFilename,
          body.resumeDataUrl || '',
          body.voiceIntroDataUrl || '',
          body.voiceIntroDurationSec || 0,
        ]
      );

      if (appIns.rows.length === 0) {
        const dupe = await client.query(
          `SELECT * FROM ks_applications WHERE listing_id = $1 AND student_id = $2`,
          [listing.id, req.actor!.id]
        );
        return { application: dupe.rows[0], alreadyApplied: true };
      }

      const application = appIns.rows[0];

      // Link any completed Ship Test submission to this application
      await client.query(
        `UPDATE ks_ship_test_submissions SET application_id = $1 WHERE listing_id = $2 AND student_id = $3`,
        [application.id, listing.id, req.actor!.id]
      );

      // 1st timeline event in same transaction
      await client.query(
        `INSERT INTO ks_application_events (application_id, actor_id, event_type, from_stage, to_stage, candidate_note)
         VALUES ($1, $2, 'application_submitted', NULL, 'applied', $3)`,
        [
          application.id,
          req.actor!.id,
          `Submitted proof-of-work: ${body.proofTitle}${body.sharedResume ? ' (with private résumé shared)' : ''}`,
        ]
      );

      // Create authorized application thread
      const convIns = await client.query<{ id: string }>(
        `INSERT INTO ks_conversations (application_id, listing_id, organization_id, student_id, subject)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (application_id) DO UPDATE SET subject = EXCLUDED.subject
         RETURNING id`,
        [application.id, listing.id, listing.organization_id, req.actor!.id, `${listing.title} · ${listing.org_name}`]
      );
      const convId = convIns.rows[0].id;

      await client.query(
        `INSERT INTO ks_conversation_members (conversation_id, profile_id, member_role)
         VALUES ($1, $2, 'student') ON CONFLICT DO NOTHING`,
        [convId, req.actor!.id]
      );

      const orgMembers = await client.query<{ profile_id: string }>(
        `SELECT profile_id FROM ks_memberships WHERE organization_id = $1 AND status = 'active'`,
        [listing.organization_id]
      );
      const recipientIds: string[] = [req.actor!.id];
      for (const m of orgMembers.rows) {
        recipientIds.push(m.profile_id);
        await client.query(
          `INSERT INTO ks_conversation_members (conversation_id, profile_id, member_role)
           VALUES ($1, $2, 'founder_team') ON CONFLICT DO NOTHING`,
          [convId, m.profile_id]
        );
      }

      // Outbox event (non-sensitive IDs only)
      await insertOutboxEvent(client, {
        channel: `org:${listing.organization_id}`,
        eventType: 'application.created',
        aggregateType: 'application',
        aggregateId: application.id,
        recipientIds,
        payload: { listingId: listing.id, stage: 'applied' },
      });

      // ---- REAL-TIME INTERNAL AUTOMATIONS (Zero External APIs) ----
      const autoRes = await client.query<{
        auto_shortlist_enabled: boolean;
        auto_shortlist_min_score: number;
        auto_shortlist_min_skill_pct: number;
        auto_welcome_enabled: boolean;
        auto_welcome_message: string;
      }>(`SELECT * FROM ks_org_automations WHERE organization_id = $1`, [listing.organization_id]);
      const rules = autoRes.rows[0] || {
        auto_shortlist_enabled: true,
        auto_shortlist_min_score: 75,
        auto_shortlist_min_skill_pct: 50,
        auto_welcome_enabled: true,
        auto_welcome_message:
          'Thanks for applying! Our team reviews proof-of-work portfolios directly and responds right here in your inbox.',
      };

      const automationsTriggered: string[] = [];
      let finalApplication = application;

      // Automation 1: Auto-Shortlist by Resume Builder Score or Skill Match %
      if (rules.auto_shortlist_enabled) {
        const stuRes = await client.query<{ resume_score: number | null }>(
          `SELECT resume_score FROM ks_student_profiles WHERE profile_id = $1`,
          [req.actor!.id]
        );
        const listingSkillsRes = await client.query<{ skill: string }>(
          `SELECT skill FROM ks_listing_skills WHERE listing_id = $1`,
          [listing.id]
        );
        const builderScore = Number(stuRes.rows[0]?.resume_score || 0);
        const reqSkills = listingSkillsRes.rows.map((r) => r.skill.toLowerCase());
        const candSkills = new Set(body.coreSkills.map((s) => s.toLowerCase()));
        const matchedCount = reqSkills.filter((sk) => candSkills.has(sk)).length;
        const skillMatchPct = reqSkills.length > 0 ? Math.round((matchedCount / reqSkills.length) * 100) : 0;

        const scoreQualifies = builderScore >= rules.auto_shortlist_min_score && builderScore > 0;
        const skillQualifies = reqSkills.length > 0 && skillMatchPct >= rules.auto_shortlist_min_skill_pct;

        if (scoreQualifies || skillQualifies) {
          const reasonParts: string[] = [];
          if (scoreQualifies) reasonParts.push(`Builder Score ${builderScore}/100`);
          if (skillQualifies) reasonParts.push(`${skillMatchPct}% skill match`);
          const reasonText = `Auto-shortlisted instantly (${reasonParts.join(' · ')})`;

          const updApp = await client.query(
            `UPDATE ks_applications SET stage = 'shortlisted', version = version + 1, updated_at = NOW() WHERE id = $1 RETURNING *`,
            [application.id]
          );
          finalApplication = updApp.rows[0];

          const primaryHostId = orgMembers.rows[0]?.profile_id || req.actor!.id;
          await client.query(
            `INSERT INTO ks_application_events (application_id, actor_id, event_type, from_stage, to_stage, candidate_note)
             VALUES ($1, $2, 'auto_shortlisted', 'applied', 'shortlisted', $3)`,
            [application.id, primaryHostId, reasonText]
          );
          await client.query(
            `INSERT INTO ks_automation_runs (organization_id, rule_key, summary, target_type, target_id, metadata)
             VALUES ($1, 'auto_shortlist', $2, 'application', $3, $4::jsonb)`,
            [
              listing.organization_id,
              `${body.fullName} auto-shortlisted for ${listing.title} (${reasonParts.join(', ')})`,
              application.id,
              JSON.stringify({ builderScore, skillMatchPct, listingTitle: listing.title }),
            ]
          );
          await insertOutboxEvent(client, {
            channel: `application:${application.id}`,
            eventType: 'application.auto_shortlisted',
            aggregateType: 'application',
            aggregateId: application.id,
            recipientIds,
            payload: { stage: 'shortlisted', title: listing.title, reason: reasonText },
          });
          automationsTriggered.push('auto_shortlist');
        }
      }

      // Automation 2: Auto-Welcome Inbox Message
      if (rules.auto_welcome_enabled && rules.auto_welcome_message.trim() && orgMembers.rows.length > 0) {
        const senderId = orgMembers.rows[0].profile_id;
        const welcomeKey = `auto-welcome:${application.id}`;
        const msgIns = await client.query(
          `INSERT INTO ks_messages (conversation_id, sender_id, body, idempotency_key)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (sender_id, idempotency_key) DO NOTHING
           RETURNING id`,
          [convId, senderId, rules.auto_welcome_message.trim(), welcomeKey]
        );
        if (msgIns.rows.length > 0) {
          await client.query(`UPDATE ks_conversations SET last_message_at = NOW() WHERE id = $1`, [convId]);
          await client.query(
            `INSERT INTO ks_automation_runs (organization_id, rule_key, summary, target_type, target_id, metadata)
             VALUES ($1, 'auto_welcome', $2, 'conversation', $3, $4::jsonb)`,
            [
              listing.organization_id,
              `Sent auto-welcome message to ${body.fullName} for ${listing.title}`,
              convId,
              JSON.stringify({ applicationId: application.id }),
            ]
          );
          await insertOutboxEvent(client, {
            channel: `conversation:${convId}`,
            eventType: 'message.created',
            aggregateType: 'conversation',
            aggregateId: convId,
            recipientIds,
            payload: { messageId: msgIns.rows[0].id, automated: true },
          });
          automationsTriggered.push('auto_welcome');
        }
      }

      return { application: finalApplication, conversationId: convId, alreadyApplied: false, automationsTriggered };
    });

    res.status(result.alreadyApplied ? 200 : 201).json(result);
  })
);

// Student Applications List
app.get(
  '/v1/student/applications',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const result = await query(
      `SELECT a.*,
              COALESCE(l.slug, '') AS listing_slug,
              COALESCE(l.title, 'Direct Founder Invite') AS listing_title,
              COALESCE(l.stipend_paise, 0) AS stipend_paise,
              COALESCE(l.work_mode, 'remote') AS work_mode,
              COALESCE(l.city, o.city) AS city,
              COALESCE(l.duration_weeks, 12) AS duration_weeks,
              o.slug AS startup_slug, o.name AS startup_name, o.verification_status,
              c.id AS conversation_id,
              off.id AS offer_id, off.stipend_paise AS offer_stipend_paise, off.start_date AS offer_start_date,
              off.duration_weeks AS offer_duration_weeks, off.expires_at AS offer_expires_at,
              off.terms_summary AS offer_terms_summary, off.status AS offer_status,
              off.signature_data_url AS offer_signature_data_url, off.signature_typed_name AS offer_signature_typed_name,
              off.signed_at AS offer_signed_at, off.signature_hash AS offer_signature_hash,
              (SELECT COUNT(*)::int FROM ks_interview_slots sl WHERE sl.organization_id = a.organization_id AND sl.is_booked = false AND sl.start_at > NOW()) AS available_slots_count
       FROM ks_applications a
       LEFT JOIN ks_listings l ON l.id = a.listing_id
       JOIN ks_organizations o ON o.id = a.organization_id
       LEFT JOIN ks_conversations c ON c.application_id = a.id
       LEFT JOIN ks_offers off ON off.application_id = a.id
       WHERE a.student_id = $1
       ORDER BY a.updated_at DESC`,
      [req.actor!.id]
    );

    res.json({
      items: result.rows.map((r) => ({
        ...r,
        stipendFormatted: formatPaiseToINR(r.stipend_paise),
      })),
      syncedAt: new Date().toISOString(),
    });
  })
);

// Application Events Timeline (enforces student owner OR org member OR staff)
app.get(
  '/v1/applications/:id/events',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const appRes = await query<{
      id: string;
      student_id: string;
      organization_id: string;
      stage: string;
      version: number;
    }>(`SELECT id, student_id, organization_id, stage, version FROM ks_applications WHERE id = $1`, [
      req.params.id,
    ]);

    if (appRes.rows.length === 0) {
      throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
    }
    const application = appRes.rows[0];
    const isOwnerStudent = application.student_id === req.actor!.id;
    const isOrgMember = hasOrgAccess(req.actor!, application.organization_id);
    const isStaff = Boolean(req.actor!.staffRole);

    if (!isOwnerStudent && !isOrgMember && !isStaff) {
      throw new AppError(403, 'TENANT_ACCESS_DENIED', 'You are not authorized to view this application timeline.');
    }

    const events = await query(
      `SELECT e.*, p.full_name AS actor_name, p.primary_role AS actor_role
       FROM ks_application_events e
       JOIN ks_profiles p ON p.id = e.actor_id
       WHERE e.application_id = $1
       ORDER BY e.created_at ASC`,
      [application.id]
    );

    const interviews = await query(
      `SELECT * FROM ks_interviews WHERE application_id = $1 ORDER BY scheduled_at DESC`,
      [application.id]
    );
    const offer = await query(`SELECT * FROM ks_offers WHERE application_id = $1`, [application.id]);

    res.json({
      application,
      events: events.rows,
      interviews: interviews.rows,
      offer: offer.rows[0] || null,
      syncedAt: new Date().toISOString(),
    });
  })
);

// Student Withdraw Application
app.post(
  '/v1/applications/:id/withdraw',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const { reason } = z.object({ reason: z.string().max(400).optional().default('') }).parse(req.body || {});
    const appRes = await query<{ id: string; listing_id: string; student_id: string; organization_id: string; stage: string }>(
      `SELECT id, listing_id, student_id, organization_id, stage FROM ks_applications WHERE id = $1`,
      [req.params.id]
    );
    if (appRes.rows.length === 0) throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
    const appRow = appRes.rows[0];
    if (appRow.student_id !== req.actor!.id) {
      throw new AppError(403, 'CROSS_STUDENT_DENIED', 'You can only withdraw your own applications.');
    }
    if (['withdrawn', 'accepted', 'closed'].includes(appRow.stage)) {
      throw new AppError(400, 'CANNOT_WITHDRAW', `Cannot withdraw an application in stage "${appRow.stage}".`);
    }

    const updated = await withTransaction(async (client) => {
      const upd = await client.query(
        `UPDATE ks_applications SET stage = 'withdrawn', version = version + 1, updated_at = NOW()
         WHERE id = $1 RETURNING *`,
        [appRow.id]
      );
      await client.query(
        `INSERT INTO ks_application_events (application_id, actor_id, event_type, from_stage, to_stage, candidate_note)
         VALUES ($1, $2, 'application_withdrawn', $3, 'withdrawn', $4)`,
        [appRow.id, req.actor!.id, appRow.stage, reason || 'Student withdrew application.']
      );
      const orgMembers = await client.query<{ profile_id: string }>(
        `SELECT profile_id FROM ks_memberships WHERE organization_id = $1 AND status = 'active'`,
        [appRow.organization_id]
      );
      await insertOutboxEvent(client, {
        channel: `application:${appRow.id}`,
        eventType: 'application.stage_changed',
        aggregateType: 'application',
        aggregateId: appRow.id,
        recipientIds: [req.actor!.id, ...orgMembers.rows.map((m) => m.profile_id)],
        payload: { stage: 'withdrawn' },
      });
      return upd.rows[0];
    });

    res.json({ application: updated });
  })
);

// Student Accept or Decline Offer (with Feature #6 Digital E-Signature & SHA-256 Audit Certificate)
app.post(
  '/v1/applications/:id/offer/respond',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const { decision, note, signatureDataUrl, signatureTypedName } = z
      .object({
        decision: z.enum(['accepted', 'declined']),
        note: z.string().max(400).optional().default(''),
        signatureDataUrl: z.string().max(2_000_000).optional().default(''),
        signatureTypedName: z.string().trim().max(120).optional().default(''),
      })
      .parse(req.body);

    const appRes = await query<{ id: string; listing_id: string; student_id: string; organization_id: string; stage: string }>(
      `SELECT id, listing_id, student_id, organization_id, stage FROM ks_applications WHERE id = $1`,
      [req.params.id]
    );
    if (appRes.rows.length === 0) throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
    const appRow = appRes.rows[0];
    if (appRow.student_id !== req.actor!.id) {
      throw new AppError(403, 'CROSS_STUDENT_DENIED', 'You can only respond to your own offer.');
    }
    if (appRow.stage !== 'offer') {
      throw new AppError(400, 'NO_ACTIVE_OFFER', 'There is no pending offer for this application.');
    }

    const signedAtIso = new Date().toISOString();
    const effectiveTypedName = signatureTypedName || req.actor!.fullName;
    const signatureHash =
      decision === 'accepted'
        ? crypto
            .createHash('sha256')
            .update(`${appRow.id}|${req.actor!.id}|${effectiveTypedName}|${signedAtIso}|${signatureDataUrl.slice(0, 128)}`)
            .digest('hex')
            .slice(0, 32)
            .toUpperCase()
        : '';

    const updated = await withTransaction(async (client) => {
      await client.query(
        `UPDATE ks_offers
         SET status = $2,
             responded_at = NOW(),
             signature_data_url = CASE WHEN $2 = 'accepted' THEN $3 ELSE signature_data_url END,
             signature_typed_name = CASE WHEN $2 = 'accepted' THEN $4 ELSE signature_typed_name END,
             signed_at = CASE WHEN $2 = 'accepted' THEN NOW() ELSE signed_at END,
             signature_hash = CASE WHEN $2 = 'accepted' THEN $5 ELSE signature_hash END
         WHERE application_id = $1`,
        [appRow.id, decision, signatureDataUrl, effectiveTypedName, signatureHash]
      );
      const upd = await client.query(
        `UPDATE ks_applications SET stage = $2, version = version + 1, updated_at = NOW()
         WHERE id = $1 RETURNING *`,
        [appRow.id, decision]
      );
      await client.query(
        `INSERT INTO ks_application_events (application_id, actor_id, event_type, from_stage, to_stage, candidate_note)
         VALUES ($1, $2, $3, 'offer', $4, $5)`,
        [
          appRow.id,
          req.actor!.id,
          decision === 'accepted' ? 'offer_accepted' : 'offer_declined',
          decision,
          note ||
            (decision === 'accepted'
              ? `Offer digitally e-signed & accepted by ${effectiveTypedName} (Audit Hash: ${signatureHash})`
              : 'Student declined the offer.'),
        ]
      );
      const orgMembers = await client.query<{ profile_id: string }>(
        `SELECT profile_id FROM ks_memberships WHERE organization_id = $1 AND status = 'active'`,
        [appRow.organization_id]
      );
      await insertOutboxEvent(client, {
        channel: `application:${appRow.id}`,
        eventType: `offer.${decision}`,
        aggregateType: 'application',
        aggregateId: appRow.id,
        recipientIds: [req.actor!.id, ...orgMembers.rows.map((m) => m.profile_id)],
        payload: { stage: decision },
      });

      // Automation 3: Auto-Close remaining pending applications with a polite update when offer is accepted
      if (decision === 'accepted') {
        const autoRes = await client.query<{ auto_close_on_offer_accept: boolean }>(
          `SELECT auto_close_on_offer_accept FROM ks_org_automations WHERE organization_id = $1`,
          [appRow.organization_id]
        );
        if (autoRes.rows[0]?.auto_close_on_offer_accept) {
          const others = await client.query<{ id: string; student_id: string; stage: string }>(
            `UPDATE ks_applications
             SET stage = 'closed', version = version + 1, updated_at = NOW()
             WHERE listing_id = $1 AND id != $2 AND stage IN ('applied', 'shortlisted')
             RETURNING id, student_id, stage`,
            [appRow.listing_id, appRow.id]
          );
          const hostActorId = orgMembers.rows[0]?.profile_id || req.actor!.id;
          for (const other of others.rows) {
            await client.query(
              `INSERT INTO ks_application_events (application_id, actor_id, event_type, from_stage, to_stage, candidate_note)
               VALUES ($1, $2, 'auto_closed_role_filled', $3, 'closed', $4)`,
              [
                other.id,
                hostActorId,
                other.stage,
                'This role has been filled! Thank you for sharing your proof of work — we appreciate your effort and hope to connect on future roles.',
              ]
            );
            await insertOutboxEvent(client, {
              channel: `application:${other.id}`,
              eventType: 'application.stage_changed',
              aggregateType: 'application',
              aggregateId: other.id,
              recipientIds: [other.student_id, ...orgMembers.rows.map((m) => m.profile_id)],
              payload: { stage: 'closed', automated: true },
            });
          }
          if (others.rows.length > 0) {
            await client.query(
              `INSERT INTO ks_automation_runs (organization_id, rule_key, summary, target_type, target_id, metadata)
               VALUES ($1, 'auto_close_others_on_accept', $2, 'listing', $3, $4::jsonb)`,
              [
                appRow.organization_id,
                `Auto-closed ${others.rows.length} remaining application(s) with polite update after offer acceptance`,
                appRow.listing_id,
                JSON.stringify({ closedCount: others.rows.length }),
              ]
            );
          }
        }
      }

      return upd.rows[0];
    });

    res.json({ application: updated });
  })
);

// Founder Pipeline (role-scoped applicants with proof links, company-scoped private notes, interviews, offers)
app.get(
  '/v1/founder/pipeline',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const startupMem = req.actor!.memberships.find((m) => m.orgType === 'startup');
    if (!startupMem) {
      throw new AppError(403, 'NO_STARTUP_ORG', 'Startup membership required.');
    }

    const listingId = typeof req.query.listingId === 'string' ? req.query.listingId : '';
    const stage = typeof req.query.stage === 'string' ? req.query.stage : '';

    const params: unknown[] = [startupMem.organizationId];
    const conds: string[] = ['a.organization_id = $1'];
    if (listingId && listingId !== 'all') {
      params.push(listingId);
      conds.push(`a.listing_id = $${params.length}`);
    }
    if (stage && stage !== 'all') {
      params.push(stage);
      conds.push(`a.stage = $${params.length}`);
    }

    const appsRes = await query(
      `SELECT a.*,
              COALESCE(l.title, 'Direct Founder Invite') AS listing_title,
              COALESCE(l.slug, '') AS listing_slug,
              COALESCE(l.stipend_paise, 0) AS stipend_paise,
              COALESCE(NULLIF(a.applicant_full_name, ''), p.full_name) AS student_name,
              p.email AS student_email,
              COALESCE(NULLIF(a.applicant_mobile, ''), p.mobile_number) AS student_mobile,
              COALESCE(NULLIF(a.applicant_experience, ''), sp.experience_summary) AS student_experience,
              CASE WHEN array_length(a.applicant_skills, 1) > 0 THEN a.applicant_skills ELSE COALESCE(sp.skills, lb.skills, '{}') END AS student_skills,
              p.avatar_initials AS student_initials, p.avatar_id AS student_avatar_id, p.gender AS student_gender,
              COALESCE(NULLIF(p.headline, ''), lb.headline, '') AS student_headline,
              COALESCE(NULLIF(p.city, ''), lb.city, '') AS student_city,
              COALESCE(NULLIF(sp.linkedin_url, ''), NULLIF(p.linkedin_url, ''), lb.linkedin_url, '') AS student_linkedin_url,
              COALESCE(NULLIF(sp.portfolio_url, ''), NULLIF(p.portfolio_url, ''), lb.portfolio_url, '') AS student_portfolio_url,
              COALESCE(NULLIF(sp.college_name, ''), lb.college_name, '') AS college_name,
              COALESCE(NULLIF(sp.degree, ''), lb.degree, '') AS degree,
              sp.graduation_year,
              GREATEST(COALESCE(sp.resume_score, 0), COALESCE(lb.total_score, 0)) AS builder_score,
              COALESCE(lb.tier, '') AS builder_tier,
              COALESCE(sp.candidate_type, lb.candidate_type, 'both') AS candidate_type,
              sp.availability,
              COALESCE(sp.proof_cards, '[]'::jsonb) AS proof_cards,
              COALESCE(NULLIF(sp.resume_extracted_summary, ''), '') AS resume_extracted_summary,
              COALESCE(lb.breakdown, sp.resume_breakdown, '[]'::jsonb) AS resume_breakdown,
              COALESCE(lb.structured_profile, '{}'::jsonb) AS structured_profile,
              COALESCE(NULLIF(a.voice_intro_data_url, ''), sp.voice_intro_data_url) AS voice_intro_url,
              GREATEST(a.voice_intro_duration_sec, COALESCE(sp.voice_intro_duration_sec, 0)) AS voice_intro_duration,
              COALESCE(NULLIF(a.resume_filename, ''), CASE WHEN a.shared_resume = true OR sp.resume_privacy = 'verified_founders' THEN sp.resume_filename ELSE NULL END) AS accessible_resume_filename,
              COALESCE(NULLIF(a.resume_data_url, ''), CASE WHEN a.shared_resume = true OR sp.resume_privacy = 'verified_founders' THEN sp.resume_data_url ELSE '' END) AS accessible_resume_data_url,
              c.id AS conversation_id,
              o.name AS company_name, o.logo_data_url AS company_logo_url, o.website_url AS company_website,
              off.id AS offer_id, off.status AS offer_status, off.stipend_paise AS offer_stipend_paise,
              off.expires_at AS offer_expires_at, off.offer_mode, off.offer_letter_filename,
              off.offer_letter_data_url, off.offer_letter_html, off.company_logo_url AS offer_company_logo,
              off.signature_data_url AS offer_signature_data_url, off.signature_typed_name AS offer_signature_typed_name,
              off.signed_at AS offer_signed_at, off.signature_hash AS offer_signature_hash
       FROM ks_applications a
       LEFT JOIN ks_listings l ON l.id = a.listing_id
       JOIN ks_organizations o ON o.id = a.organization_id
       JOIN ks_profiles p ON p.id = a.student_id
       LEFT JOIN ks_student_profiles sp ON sp.profile_id = a.student_id
       LEFT JOIN ks_leaderboard_entries lb ON lb.profile_id = a.student_id
       LEFT JOIN ks_conversations c ON c.application_id = a.id
       LEFT JOIN ks_offers off ON off.application_id = a.id
       WHERE ${conds.join(' AND ')}
       ORDER BY a.updated_at DESC`,
      params
    );

    const appIds = appsRes.rows.map((r) => r.id);
    const notesByApp = new Map<string, unknown[]>();
    const votesByApp = new Map<string, unknown[]>();
    const shipTestByKey = new Map<string, unknown>();
    if (appIds.length > 0) {
      const notesRes = await query(
        `SELECT n.*, p.full_name AS author_name
         FROM ks_private_notes n
         JOIN ks_profiles p ON p.id = n.author_id
         WHERE n.application_id = ANY($1::uuid[]) AND n.organization_id = $2
         ORDER BY n.created_at DESC`,
        [appIds, startupMem.organizationId]
      );
      for (const n of notesRes.rows) {
        const list = notesByApp.get(n.application_id) || [];
        list.push(n);
        notesByApp.set(n.application_id, list);
      }

      const votesRes = await query(
        `SELECT v.*, p.full_name AS voter_name
         FROM ks_application_votes v
         JOIN ks_profiles p ON p.id = v.voter_id
         WHERE v.application_id = ANY($1::uuid[]) AND v.organization_id = $2
         ORDER BY v.updated_at DESC`,
        [appIds, startupMem.organizationId]
      );
      for (const v of votesRes.rows) {
        const list = votesByApp.get(v.application_id) || [];
        list.push(v);
        votesByApp.set(v.application_id, list);
      }

      const listingIds = appsRes.rows.map((r) => r.listing_id).filter(Boolean);
      const shipRes = await query(
        `SELECT st.*, l.ship_test_prompt
         FROM ks_ship_test_submissions st
         JOIN ks_listings l ON l.id = st.listing_id
         WHERE st.application_id = ANY($1::uuid[])
            OR (st.listing_id = ANY($2::uuid[]) AND st.student_id = ANY($3::uuid[]))`,
        [appIds, listingIds, appsRes.rows.map((r) => r.student_id)]
      );
      for (const st of shipRes.rows) {
        shipTestByKey.set(`${st.listing_id}:${st.student_id}`, st);
      }
    }

    res.json({
      items: appsRes.rows.map((r) => ({
        ...r,
        privateNotes: notesByApp.get(r.id) || [],
        votes: votesByApp.get(r.id) || [],
        shipTest: shipTestByKey.get(`${r.listing_id}:${r.student_id}`) || null,
      })),
      syncedAt: new Date().toISOString(),
    });
  })
);

// Founder Stage Transition (Optimistic concurrency version check + atomic event + outbox!)
app.patch(
  '/v1/applications/:id/stage',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      stage: z.enum(['shortlisted', 'interview', 'offer', 'closed']),
      candidateNote: z.string().min(3).max(1000),
      expectedVersion: z.number().int().positive().optional(),
    });
    const data = schema.parse(req.body);

    const appRes = await query<{
      id: string;
      organization_id: string;
      student_id: string;
      stage: ApplicationStage;
      version: number;
      first_founder_reply_at: string | null;
    }>(`SELECT id, organization_id, student_id, stage, version, first_founder_reply_at FROM ks_applications WHERE id = $1`, [
      req.params.id,
    ]);

    if (appRes.rows.length === 0) throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
    const current = appRes.rows[0];

    if (!hasOrgAccess(req.actor!, current.organization_id, 'pipeline:write')) {
      throw new AppError(403, 'CROSS_ORG_DENIED', 'You do not have permission to update this organization pipeline.');
    }

    if (data.expectedVersion !== undefined && data.expectedVersion !== current.version) {
      throw new AppError(
        409,
        'CONCURRENT_EDIT_CONFLICT',
        `Another teammate updated this candidate (current version ${current.version}). Refresh and try again.`
      );
    }

    const allowed = ALLOWED_FOUNDER_TRANSITIONS[current.stage] || [];
    if (!allowed.includes(data.stage)) {
      throw new AppError(
        400,
        'INVALID_STAGE_TRANSITION',
        `Cannot move application from "${current.stage}" to "${data.stage}".`
      );
    }

    const updated = await withTransaction(async (client) => {
      const upd = await client.query(
        `UPDATE ks_applications
         SET stage = $2,
             version = version + 1,
             first_founder_reply_at = COALESCE(first_founder_reply_at, NOW()),
             updated_at = NOW()
         WHERE id = $1 AND version = $3
         RETURNING *`,
        [current.id, data.stage, current.version]
      );
      if (upd.rows.length === 0) {
        throw new AppError(409, 'CONCURRENT_EDIT_CONFLICT', 'Concurrent update detected. Please retry.');
      }

      await client.query(
        `INSERT INTO ks_application_events (application_id, actor_id, event_type, from_stage, to_stage, candidate_note)
         VALUES ($1, $2, 'stage_changed', $3, $4, $5)`,
        [current.id, req.actor!.id, current.stage, data.stage, data.candidateNote]
      );

      const orgMembers = await client.query<{ profile_id: string }>(
        `SELECT profile_id FROM ks_memberships WHERE organization_id = $1 AND status = 'active'`,
        [current.organization_id]
      );

      await insertOutboxEvent(client, {
        channel: `application:${current.id}`,
        eventType: 'application.stage_changed',
        aggregateType: 'application',
        aggregateId: current.id,
        recipientIds: [current.student_id, ...orgMembers.rows.map((m) => m.profile_id)],
        payload: { stage: data.stage },
      });

      return upd.rows[0];
    });

    res.json({ application: updated });
  })
);

// Company-scoped Private Note (never exposed to student)
app.post(
  '/v1/applications/:id/notes',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      body: z.string().min(2).max(2000),
      scorecard: z
        .object({
          proof_quality: z.number().int().min(1).max(5).optional(),
          domain_fit: z.number().int().min(1).max(5).optional(),
          communication: z.number().int().min(1).max(5).optional(),
        })
        .optional(),
    });
    const data = schema.parse(req.body);

    const appRes = await query<{ id: string; organization_id: string }>(
      `SELECT id, organization_id FROM ks_applications WHERE id = $1`,
      [req.params.id]
    );
    if (appRes.rows.length === 0) throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
    const appRow = appRes.rows[0];
    if (!hasOrgAccess(req.actor!, appRow.organization_id, 'pipeline:write')) {
      throw new AppError(403, 'CROSS_ORG_DENIED', 'Private notes are restricted to hiring team members.');
    }

    const ins = await query(
      `INSERT INTO ks_private_notes (application_id, organization_id, author_id, body, scorecard)
       VALUES ($1, $2, $3, $4, $5::jsonb)
       RETURNING *`,
      [appRow.id, appRow.organization_id, req.actor!.id, data.body, JSON.stringify(data.scorecard || {})]
    );

    res.status(201).json({ note: { ...ins.rows[0], author_name: req.actor!.fullName } });
  })
);

// Schedule Interview Invite
app.post(
  '/v1/applications/:id/interviews',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      scheduledAt: z.string(),
      durationMinutes: z.number().int().min(15).max(120).default(30),
      mode: z.enum(['video', 'in_person', 'async_review']).default('video'),
      locationOrLink: z.string().min(3).max(400),
      agenda: z.string().min(3).max(600),
    });
    const data = schema.parse(req.body);

    const appRes = await query<{
      id: string;
      listing_id: string;
      organization_id: string;
      student_id: string;
      stage: string;
      listing_title: string;
      org_name: string;
    }>(
      `SELECT a.id, a.listing_id, a.organization_id, a.student_id, a.stage, COALESCE(l.title, 'Direct Founder Invite') AS listing_title, o.name AS org_name
       FROM ks_applications a
       LEFT JOIN ks_listings l ON l.id = a.listing_id
       JOIN ks_organizations o ON o.id = a.organization_id
       WHERE a.id = $1`,
      [req.params.id]
    );
    if (appRes.rows.length === 0) throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
    const appRow = appRes.rows[0];
    if (!hasOrgAccess(req.actor!, appRow.organization_id, 'pipeline:write')) {
      throw new AppError(403, 'CROSS_ORG_DENIED', 'Not authorized.');
    }

    const interview = await withTransaction(async (client) => {
      const ins = await client.query(
        `INSERT INTO ks_interviews (application_id, scheduled_by, scheduled_at, duration_minutes, mode, location_or_link, agenda)
         VALUES ($1, $2, $3::timestamptz, $4, $5, $6, $7) RETURNING *`,
        [appRow.id, req.actor!.id, data.scheduledAt, data.durationMinutes, data.mode, data.locationOrLink, data.agenda]
      );
      if (['applied', 'shortlisted'].includes(appRow.stage)) {
        await client.query(
          `UPDATE ks_applications SET stage = 'interview', version = version + 1, first_founder_reply_at = COALESCE(first_founder_reply_at, NOW()), updated_at = NOW() WHERE id = $1`,
          [appRow.id]
        );
      }
      await client.query(
        `INSERT INTO ks_application_events (application_id, actor_id, event_type, from_stage, to_stage, candidate_note)
         VALUES ($1, $2, 'interview_scheduled', $3, 'interview', $4)`,
        [appRow.id, req.actor!.id, appRow.stage, `Interview scheduled (${data.mode}, ${data.durationMinutes} min): ${data.agenda}`]
      );

      // Ensure conversation thread exists and automatically post the clickable Meeting Invite message into Inbox!
      const convIns = await client.query<{ id: string }>(
        `INSERT INTO ks_conversations (application_id, listing_id, organization_id, student_id, subject)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (application_id) DO UPDATE SET last_message_at = NOW()
         RETURNING id`,
        [appRow.id, appRow.listing_id, appRow.organization_id, appRow.student_id, `${appRow.listing_title} · ${appRow.org_name}`]
      );
      const convId = convIns.rows[0].id;

      await client.query(
        `INSERT INTO ks_conversation_members (conversation_id, profile_id, member_role)
         VALUES ($1, $2, 'student'), ($1, $3, 'founder_team')
         ON CONFLICT DO NOTHING`,
        [convId, appRow.student_id, req.actor!.id]
      );

      const whenFormatted = formatIST(data.scheduledAt);
      const inviteMessage = [
        `📅 INTERVIEW MEETING INVITE`,
        `Role: ${appRow.listing_title} · ${appRow.org_name}`,
        `When: ${whenFormatted} (${data.durationMinutes} min · ${data.mode})`,
        `Agenda: ${data.agenda}`,
        `Meeting Link: ${data.locationOrLink}`,
        `Reply directly in this chat if you need to reschedule or have any questions!`,
      ].join('\n');

      const msgIns = await client.query<{ id: string }>(
        `INSERT INTO ks_messages (conversation_id, sender_id, body, idempotency_key)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [convId, req.actor!.id, inviteMessage, `invite-${ins.rows[0].id}-${crypto.randomBytes(3).toString('hex')}`]
      );

      await client.query(`UPDATE ks_conversations SET last_message_at = NOW() WHERE id = $1`, [convId]);

      const membersRes = await client.query<{ profile_id: string }>(
        `SELECT profile_id FROM ks_conversation_members WHERE conversation_id = $1`,
        [convId]
      );
      const recipientIds = Array.from(new Set([appRow.student_id, req.actor!.id, ...membersRes.rows.map((m) => m.profile_id)]));

      await insertOutboxEvent(client, {
        channel: `application:${appRow.id}`,
        eventType: 'interview.scheduled',
        aggregateType: 'application',
        aggregateId: appRow.id,
        recipientIds,
        payload: { stage: 'interview', conversationId: convId },
      });

      // Emit real-time conversation message event so Student Inbox & Founder Chat update live!
      await insertOutboxEvent(client, {
        channel: `conversation:${convId}`,
        eventType: 'message.created',
        aggregateType: 'conversation',
        aggregateId: convId,
        recipientIds,
        payload: { messageId: msgIns.rows[0].id, kind: 'interview_invite' },
      });

      return ins.rows[0];
    });

    res.status(201).json({ interview });
  })
);

// Helper to safely escape HTML for generated branded offer letters
function escHtml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildBrandedOfferLetterHtml(params: {
  companyName: string;
  companyWebsite: string;
  companyCity: string;
  companyLogoUrl: string;
  candidateName: string;
  candidateEmail: string;
  roleTitle: string;
  stipendFormatted: string;
  startDate: string;
  durationWeeks: number;
  termsSummary: string;
  signatoryName: string;
  signatoryTitle: string;
  issuedDate: string;
}): string {
  const logoHtml = params.companyLogoUrl
    ? `<img src="${params.companyLogoUrl}" alt="${escHtml(params.companyName)} logo" style="max-height:56px;max-width:180px;object-fit:contain;border-radius:10px;" />`
    : `<div style="width:48px;height:48px;border-radius:12px;background:#164C39;color:#DDF792;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:20px;">${escHtml(
        params.companyName.slice(0, 2).toUpperCase()
      )}</div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Offer Letter — ${escHtml(params.candidateName)} · ${escHtml(params.companyName)}</title>
<style>
  body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; background: #F8F6EF; color: #1C2720; margin: 0; padding: 32px 16px; }
  .sheet { max-width: 760px; margin: 0 auto; background: #FFFFFF; border-radius: 20px; border: 1px solid #E5E2D9; padding: 44px; box-shadow: 0 12px 36px rgba(22,76,57,0.08); }
  .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #164C39; padding-bottom: 20px; margin-bottom: 28px; gap: 16px; }
  .company-name { font-size: 22px; font-weight: 800; color: #164C39; margin: 0; }
  .company-meta { font-size: 12px; color: #556058; margin-top: 4px; }
  .badge { display: inline-block; background: #DDF792; color: #122019; font-weight: 800; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; padding: 6px 14px; border-radius: 999px; }
  h1 { font-size: 26px; margin: 14px 0 6px; color: #1C2720; }
  .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; background: #F8F6EF; padding: 20px; border-radius: 14px; margin: 22px 0; }
  .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #556058; font-weight: 700; }
  .value { font-size: 15px; font-weight: 700; color: #164C39; margin-top: 3px; }
  .terms { background: #FAF9F5; border-left: 4px solid #164C39; padding: 16px 20px; border-radius: 8px; white-space: pre-wrap; line-height: 1.65; font-size: 14px; }
  .sig { margin-top: 36px; display: flex; justify-content: space-between; align-items: flex-end; border-top: 1px solid #E5E2D9; padding-top: 22px; }
  @media print { body { background: #fff; padding: 0; } .sheet { box-shadow: none; border: none; } }
</style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div style="display:flex;align-items:center;gap:14px;">
        ${logoHtml}
        <div>
          <p class="company-name">${escHtml(params.companyName)}</p>
          <div class="company-meta">${escHtml(params.companyCity)}${params.companyWebsite ? ` · ${escHtml(params.companyWebsite)}` : ''}</div>
        </div>
      </div>
      <div style="text-align:right;">
        <span class="badge">Official Offer Letter</span>
        <div class="company-meta" style="margin-top:8px;">Issued: ${escHtml(params.issuedDate)}</div>
      </div>
    </div>

    <p style="font-size:14px;">Dear <strong>${escHtml(params.candidateName)}</strong> (${escHtml(params.candidateEmail)}),</p>
    <h1>Welcome to ${escHtml(params.companyName)}!</h1>
    <p style="font-size:14px;line-height:1.65;color:#2E3B33;">
      We are delighted to extend a formal offer for the position of <strong>${escHtml(params.roleTitle)}</strong> at <strong>${escHtml(params.companyName)}</strong>. Following our discussions and review of your work, we believe you will make a tremendous impact on our team.
    </p>

    <div class="grid">
      <div><div class="label">Position / Role</div><div class="value">${escHtml(params.roleTitle)}</div></div>
      <div><div class="label">Compensation</div><div class="value">${escHtml(params.stipendFormatted)} / month</div></div>
      <div><div class="label">Start Date</div><div class="value">${escHtml(params.startDate)}</div></div>
      <div><div class="label">Duration / Term</div><div class="value">${params.durationWeeks >= 52 ? 'Full-Time / Permanent' : `${params.durationWeeks} weeks`}</div></div>
    </div>

    <div class="label" style="margin-bottom:8px;">Key Terms, Deliverables &amp; Perks</div>
    <div class="terms">${escHtml(params.termsSummary)}</div>

    <p style="font-size:13px;line-height:1.6;color:#556058;margin-top:20px;">
      This offer is issued transparently via KaryaSprout with zero candidate fees or deposits. Please accept or respond directly inside your KaryaSprout Applications portal.
    </p>

    <div class="sig">
      <div>
        <div style="font-weight:800;font-size:16px;color:#164C39;">${escHtml(params.signatoryName)}</div>
        <div style="font-size:12px;color:#556058;">${escHtml(params.signatoryTitle)} · ${escHtml(params.companyName)}</div>
      </div>
      <div style="font-size:11px;color:#556058;text-align:right;">
        Verified on KaryaSprout<br/>Zero-Fee Startup Offer
      </div>
    </div>
  </div>
</body>
</html>`;
}

// Issue Formal Offer (Mode A: Generate Branded Offer Letter with Company Logo, or Mode B: Upload Offer Letter PDF/Doc)
app.post(
  '/v1/applications/:id/offers',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      stipendInr: z.number().min(0).max(5000000).optional(),
      startDate: z.string().optional(),
      durationWeeks: z.number().int().min(1).max(104).optional(),
      expiresInDays: z.number().int().min(1).max(60).optional().default(7),
      termsSummary: z.string().trim().max(2500).optional().default(''),
      offerMode: z.enum(['generated', 'uploaded']).optional().default('generated'),
      companyLogoUrl: z.string().max(4000000).optional().default(''),
      offerLetterFilename: z.string().max(200).optional().default(''),
      offerLetterDataUrl: z.string().max(12000000).optional().default(''),
      signatoryName: z.string().trim().max(120).optional().default(''),
      signatoryTitle: z.string().trim().max(120).optional().default(''),
    });
    const data = schema.parse(req.body);

    const appRes = await query<{
      id: string;
      listing_id: string;
      organization_id: string;
      student_id: string;
      stage: string;
      listing_title: string;
      listing_stipend_paise: number;
      listing_duration_weeks: number;
      org_name: string;
      org_website: string;
      org_city: string;
      org_logo: string;
      student_name: string;
      student_email: string;
    }>(
      `SELECT a.id, a.listing_id, a.organization_id, a.student_id, a.stage,
              COALESCE(l.title, 'Direct Founder Invite') AS listing_title,
              COALESCE(l.stipend_paise, 0) AS listing_stipend_paise,
              COALESCE(l.duration_weeks, 12) AS listing_duration_weeks,
              o.name AS org_name, o.website_url AS org_website, o.city AS org_city, o.logo_data_url AS org_logo,
              COALESCE(NULLIF(a.applicant_full_name, ''), p.full_name) AS student_name,
              p.email AS student_email
       FROM ks_applications a
       LEFT JOIN ks_listings l ON l.id = a.listing_id
       JOIN ks_organizations o ON o.id = a.organization_id
       JOIN ks_profiles p ON p.id = a.student_id
       WHERE a.id = $1`,
      [req.params.id]
    );
    if (appRes.rows.length === 0) throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
    const appRow = appRes.rows[0];
    if (!hasOrgAccess(req.actor!, appRow.organization_id, 'pipeline:write')) {
      throw new AppError(403, 'CROSS_ORG_DENIED', 'Not authorized.');
    }

    if (data.offerMode === 'uploaded' && !data.offerLetterDataUrl) {
      throw new AppError(400, 'OFFER_FILE_REQUIRED', 'Please select an Offer Letter file (PDF, DOCX, or image) to upload.');
    }

    const stipendPaise =
      data.stipendInr !== undefined ? Math.round(data.stipendInr * 100) : appRow.listing_stipend_paise || 0;
    const effectiveStartDate =
      data.startDate && data.startDate.length >= 8
        ? data.startDate
        : new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    const effectiveDuration = data.durationWeeks || appRow.listing_duration_weeks || 12;
    const effectiveLogo = data.companyLogoUrl || appRow.org_logo || '';
    const effectiveTerms =
      data.termsSummary ||
      (data.offerMode === 'uploaded'
        ? `Official Offer Letter attached (${data.offerLetterFilename || 'Offer_Letter.pdf'}). Download and review the full terms below.`
        : `Compensation: ${formatPaiseToINR(stipendPaise)}/month · Start Date: ${effectiveStartDate} · Direct mentorship & transparent deliverables.`);
    const signatoryName = data.signatoryName || req.actor!.fullName;
    const signatoryTitle = data.signatoryTitle || 'Hiring Team / Founder';

    const generatedHtml =
      data.offerMode === 'generated'
        ? buildBrandedOfferLetterHtml({
            companyName: appRow.org_name,
            companyWebsite: appRow.org_website || '',
            companyCity: appRow.org_city || 'India',
            companyLogoUrl: effectiveLogo,
            candidateName: appRow.student_name,
            candidateEmail: appRow.student_email,
            roleTitle: appRow.listing_title,
            stipendFormatted: formatPaiseToINR(stipendPaise),
            startDate: effectiveStartDate,
            durationWeeks: effectiveDuration,
            termsSummary: effectiveTerms,
            signatoryName,
            signatoryTitle,
            issuedDate: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
          })
        : '';

    const offer = await withTransaction(async (client) => {
      // Persist newly uploaded company logo onto organization so future offers reuse it automatically!
      if (data.companyLogoUrl && data.companyLogoUrl !== appRow.org_logo) {
        await client.query(`UPDATE ks_organizations SET logo_data_url = $2, updated_at = NOW() WHERE id = $1`, [
          appRow.organization_id,
          data.companyLogoUrl,
        ]);
      }

      const ins = await client.query(
        `INSERT INTO ks_offers (
           application_id, issued_by, stipend_paise, start_date, duration_weeks, expires_at, terms_summary,
           offer_mode, offer_letter_filename, offer_letter_data_url, offer_letter_html,
           company_logo_url, signatory_name, signatory_title, status
         ) VALUES (
           $1, $2, $3, $4::date, $5, NOW() + ($6 || ' days')::interval, $7,
           $8, $9, $10, $11,
           $12, $13, $14, 'pending'
         )
         ON CONFLICT (application_id) DO UPDATE
           SET stipend_paise = EXCLUDED.stipend_paise,
               start_date = EXCLUDED.start_date,
               duration_weeks = EXCLUDED.duration_weeks,
               expires_at = EXCLUDED.expires_at,
               terms_summary = EXCLUDED.terms_summary,
               offer_mode = EXCLUDED.offer_mode,
               offer_letter_filename = EXCLUDED.offer_letter_filename,
               offer_letter_data_url = EXCLUDED.offer_letter_data_url,
               offer_letter_html = EXCLUDED.offer_letter_html,
               company_logo_url = EXCLUDED.company_logo_url,
               signatory_name = EXCLUDED.signatory_name,
               signatory_title = EXCLUDED.signatory_title,
               status = 'pending'
         RETURNING *`,
        [
          appRow.id,
          req.actor!.id,
          stipendPaise,
          effectiveStartDate,
          effectiveDuration,
          String(data.expiresInDays),
          effectiveTerms,
          data.offerMode,
          data.offerLetterFilename || (data.offerMode === 'generated' ? `${appRow.org_name.replace(/\s+/g, '_')}_Offer_Letter.html` : ''),
          data.offerLetterDataUrl,
          generatedHtml,
          effectiveLogo,
          signatoryName,
          signatoryTitle,
        ]
      );
      await client.query(
        `UPDATE ks_applications SET stage = 'offer', version = version + 1, first_founder_reply_at = COALESCE(first_founder_reply_at, NOW()), updated_at = NOW() WHERE id = $1`,
        [appRow.id]
      );
      await client.query(
        `INSERT INTO ks_application_events (application_id, actor_id, event_type, from_stage, to_stage, candidate_note)
         VALUES ($1, $2, 'offer_issued', $3, 'offer', $4)`,
        [
          appRow.id,
          req.actor!.id,
          appRow.stage,
          `Formal offer letter issued (${formatPaiseToINR(stipendPaise)}/month · ${
            data.offerMode === 'uploaded' ? `Attached: ${data.offerLetterFilename}` : 'Branded Offer Letter Generated'
          }).`,
        ]
      );

      // Post Offer Letter notification straight into Candidate Inbox conversation!
      const convRes = await client.query<{ id: string }>(
        `SELECT id FROM ks_conversations WHERE application_id = $1 LIMIT 1`,
        [appRow.id]
      );
      const convId = convRes.rows[0]?.id;
      if (convId) {
        const offerNotice = [
          `🎉 FORMAL OFFER LETTER ISSUED!`,
          `Role: ${appRow.listing_title} · ${appRow.org_name}`,
          data.offerMode === 'uploaded'
            ? `Offer Letter File: ${data.offerLetterFilename}`
            : `Compensation: ${formatPaiseToINR(stipendPaise)}/month · Start Date: ${effectiveStartDate}\nBranded Offer Letter generated with ${appRow.org_name} letterhead`,
          `Open "My Applications" in your sidebar to view/download your official Offer Letter and Accept!`,
        ].join('\n');
        const msgIns = await client.query<{ id: string }>(
          `INSERT INTO ks_messages (conversation_id, sender_id, body, idempotency_key)
           VALUES ($1, $2, $3, $4) RETURNING id`,
          [convId, req.actor!.id, offerNotice, `offer-${ins.rows[0].id}-${Date.now()}`]
        );
        await client.query(`UPDATE ks_conversations SET last_message_at = NOW() WHERE id = $1`, [convId]);
        await insertOutboxEvent(client, {
          channel: `conversation:${convId}`,
          eventType: 'message.created',
          aggregateType: 'conversation',
          aggregateId: convId,
          recipientIds: [appRow.student_id, req.actor!.id],
          payload: { messageId: msgIns.rows[0].id, kind: 'offer_issued' },
        });
      }

      await insertOutboxEvent(client, {
        channel: `application:${appRow.id}`,
        eventType: 'offer.issued',
        aggregateType: 'application',
        aggregateId: appRow.id,
        recipientIds: [appRow.student_id, req.actor!.id],
        payload: { stage: 'offer' },
      });
      return ins.rows[0];
    });

    res.status(201).json({ offer });
  })
);

// ============================================================================
// FEATURE #1: BUILT-IN 1-CLICK INTERVIEW SLOT PICKER (Zero External Calendly)
// ============================================================================

app.get(
  '/v1/founder/slots',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const startupMem = req.actor!.memberships.find((m) => m.orgType === 'startup');
    if (!startupMem) throw new AppError(403, 'NO_STARTUP_ORG', 'Startup membership required.');

    const slotsRes = await query(
      `SELECT s.*, p.full_name AS host_name,
              a.id AS application_id, COALESCE(NULLIF(a.applicant_full_name, ''), sp.full_name) AS booked_student_name,
              l.title AS booked_role_title
       FROM ks_interview_slots s
       JOIN ks_profiles p ON p.id = s.host_profile_id
       LEFT JOIN ks_applications a ON a.id = s.booked_by_application_id
       LEFT JOIN ks_profiles sp ON sp.id = a.student_id
       LEFT JOIN ks_listings l ON l.id = a.listing_id
       WHERE s.organization_id = $1
       ORDER BY s.start_at ASC`,
      [startupMem.organizationId]
    );
    res.json({ slots: slotsRes.rows, syncedAt: new Date().toISOString() });
  })
);

app.post(
  '/v1/founder/slots',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const startupMem = req.actor!.memberships.find((m) => m.orgType === 'startup');
    if (!startupMem) throw new AppError(403, 'NO_STARTUP_ORG', 'Startup membership required.');

    const body = z
      .object({
        startAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Pick a valid date and time'),
        durationMinutes: z.coerce.number().int().min(15).max(120).default(30),
        meetingLink: z.string().trim().max(400).optional().default(''),
        note: z.string().trim().max(300).optional().default(''),
      })
      .parse(req.body || {});

    const cleanLink =
      body.meetingLink ||
      `https://meet.jit.si/KaryaSprout-Slot-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

    const ins = await query(
      `INSERT INTO ks_interview_slots (organization_id, host_profile_id, start_at, duration_minutes, meeting_link, note)
       VALUES ($1, $2, $3::timestamptz, $4, $5, $6) RETURNING *`,
      [startupMem.organizationId, req.actor!.id, body.startAt, body.durationMinutes, cleanLink, body.note]
    );
    res.status(201).json({ slot: ins.rows[0] });
  })
);

app.delete(
  '/v1/founder/slots/:id',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const startupMem = req.actor!.memberships.find((m) => m.orgType === 'startup');
    if (!startupMem) throw new AppError(403, 'NO_STARTUP_ORG', 'Startup membership required.');
    await query(`DELETE FROM ks_interview_slots WHERE id = $1 AND organization_id = $2`, [
      req.params.id,
      startupMem.organizationId,
    ]);
    res.json({ deleted: true, id: req.params.id });
  })
);

app.get(
  '/v1/applications/:id/available-slots',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const appRes = await query<{ id: string; student_id: string; organization_id: string; stage: string }>(
      `SELECT id, student_id, organization_id, stage FROM ks_applications WHERE id = $1`,
      [req.params.id]
    );
    const appRow = appRes.rows[0];
    if (!appRow) throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
    if (appRow.student_id !== req.actor!.id && !hasOrgAccess(req.actor!, appRow.organization_id)) {
      throw new AppError(403, 'FORBIDDEN', 'Not authorized.');
    }
    const slots = await query(
      `SELECT s.id, s.start_at, s.duration_minutes, s.note, p.full_name AS host_name
       FROM ks_interview_slots s
       JOIN ks_profiles p ON p.id = s.host_profile_id
       WHERE s.organization_id = $1 AND s.is_booked = false AND s.start_at > NOW()
       ORDER BY s.start_at ASC
       LIMIT 20`,
      [appRow.organization_id]
    );
    res.json({ slots: slots.rows });
  })
);

app.post(
  '/v1/applications/:id/book-slot',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const { slotId } = z.object({ slotId: z.string().uuid() }).parse(req.body || {});
    const appRes = await query<{
      id: string;
      student_id: string;
      organization_id: string;
      stage: string;
      listing_title: string;
      org_name: string;
    }>(
      `SELECT a.id, a.student_id, a.organization_id, a.stage, COALESCE(l.title, 'Direct Founder Invite') AS listing_title, o.name AS org_name
       FROM ks_applications a
       LEFT JOIN ks_listings l ON l.id = a.listing_id
       JOIN ks_organizations o ON o.id = a.organization_id
       WHERE a.id = $1`,
      [req.params.id]
    );
    const appRow = appRes.rows[0];
    if (!appRow) throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
    if (appRow.student_id !== req.actor!.id) {
      throw new AppError(403, 'STUDENT_ONLY', 'Only the applicant can book an interview slot.');
    }

    const booked = await withTransaction(async (client) => {
      // Atomic slot lock — prevents double-booking!
      const lock = await client.query<{
        id: string;
        host_profile_id: string;
        start_at: string;
        duration_minutes: number;
        meeting_link: string;
        note: string;
      }>(
        `UPDATE ks_interview_slots
         SET is_booked = true, booked_by_application_id = $2
         WHERE id = $1 AND organization_id = $3 AND is_booked = false
         RETURNING id, host_profile_id, start_at, duration_minutes, meeting_link, note`,
        [slotId, appRow.id, appRow.organization_id]
      );
      if (lock.rows.length === 0) {
        throw new AppError(409, 'SLOT_ALREADY_BOOKED', 'That slot was just booked by another candidate. Please pick another open slot.');
      }
      const slot = lock.rows[0];

      const ivIns = await client.query(
        `INSERT INTO ks_interviews (application_id, scheduled_by, scheduled_at, duration_minutes, mode, location_or_link, agenda)
         VALUES ($1, $2, $3::timestamptz, $4, 'video', $5, $6) RETURNING *`,
        [
          appRow.id,
          slot.host_profile_id,
          slot.start_at,
          slot.duration_minutes,
          slot.meeting_link,
          slot.note || 'Candidate self-booked via 1-Click Slot Picker',
        ]
      );

      await client.query(
        `UPDATE ks_applications SET stage = 'interview', version = version + 1, updated_at = NOW() WHERE id = $1`,
        [appRow.id]
      );
      await client.query(
        `INSERT INTO ks_application_events (application_id, actor_id, event_type, from_stage, to_stage, candidate_note)
         VALUES ($1, $2, 'interview_slot_booked', $3, 'interview', $4)`,
        [appRow.id, req.actor!.id, appRow.stage, `Booked ${slot.duration_minutes}-min interview slot for ${formatIST(slot.start_at)}`]
      );

      const convRes = await client.query<{ id: string }>(`SELECT id FROM ks_conversations WHERE application_id = $1`, [appRow.id]);
      const convId = convRes.rows[0]?.id;
      if (convId) {
        const inviteBody = [
          `📅 INTERVIEW MEETING INVITE (Self-Booked Slot)`,
          `Role: ${appRow.listing_title} · ${appRow.org_name}`,
          `When: ${formatIST(slot.start_at)} (${slot.duration_minutes} mins · Video)`,
          `Meeting Link: ${slot.meeting_link}`,
        ].join('\n');
        const msgIns = await client.query<{ id: string }>(
          `INSERT INTO ks_messages (conversation_id, sender_id, body, idempotency_key)
           VALUES ($1, $2, $3, $4) RETURNING id`,
          [convId, slot.host_profile_id, inviteBody, `slot-book-${slot.id}`]
        );
        await client.query(`UPDATE ks_conversations SET last_message_at = NOW() WHERE id = $1`, [convId]);
        await insertOutboxEvent(client, {
          channel: `conversation:${convId}`,
          eventType: 'message.created',
          aggregateType: 'conversation',
          aggregateId: convId,
          recipientIds: [appRow.student_id, slot.host_profile_id],
          payload: { messageId: msgIns.rows[0].id, kind: 'interview_invite' },
        });
      }

      await insertOutboxEvent(client, {
        channel: `application:${appRow.id}`,
        eventType: 'interview.scheduled',
        aggregateType: 'application',
        aggregateId: appRow.id,
        recipientIds: [appRow.student_id, slot.host_profile_id],
        payload: { stage: 'interview', scheduledAt: slot.start_at },
      });

      return { slot, interview: ivIns.rows[0] };
    });

    res.status(201).json(booked);
  })
);

// ============================================================================
// FEATURE #2: REVERSE-RECRUITING TALENT RADAR ("INVITE TO APPLY")
// ============================================================================

app.get(
  '/v1/founder/invites',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const startupMem = req.actor!.memberships.find((m) => m.orgType === 'startup');
    if (!startupMem) throw new AppError(403, 'NO_STARTUP_ORG', 'Startup membership required.');
    const invites = await query(
      `SELECT ti.*, p.full_name AS student_name, p.headline AS student_headline,
              l.title AS listing_title, l.slug AS listing_slug
       FROM ks_talent_invites ti
       JOIN ks_profiles p ON p.id = ti.student_profile_id
       LEFT JOIN ks_listings l ON l.id = ti.listing_id
       WHERE ti.organization_id = $1
       ORDER BY ti.created_at DESC`,
      [startupMem.organizationId]
    );
    res.json({ invites: invites.rows });
  })
);

app.post(
  '/v1/founder/invites',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const startupMem = req.actor!.memberships.find((m) => m.orgType === 'startup');
    if (!startupMem) throw new AppError(403, 'NO_STARTUP_ORG', 'Startup membership required.');

    const body = z
      .object({
        studentProfileId: z.string().uuid(),
        listingId: z.string().uuid().optional().nullable(),
        message: z.string().trim().min(5, 'Add a short note for the candidate').max(600),
      })
      .parse(req.body || {});

    const ins = await query(
      `INSERT INTO ks_talent_invites (organization_id, invited_by, student_profile_id, listing_id, message)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [startupMem.organizationId, req.actor!.id, body.studentProfileId, body.listingId || null, body.message]
    );

    await query(
      `INSERT INTO ks_outbox (channel, event_type, aggregate_type, aggregate_id, recipient_ids, payload)
       VALUES ('talent_invites', 'talent.invited', 'talent_invite', $1, $2, $3::jsonb)`,
      [
        ins.rows[0].id,
        [body.studentProfileId, req.actor!.id],
        JSON.stringify({ orgName: startupMem.organizationName, message: body.message.slice(0, 120) }),
      ]
    );

    res.status(201).json({ invite: ins.rows[0] });
  })
);

app.get(
  '/v1/student/invites',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const invites = await query(
      `SELECT ti.*, o.name AS startup_name, o.slug AS startup_slug, o.logo_data_url AS startup_logo, o.city,
              p.full_name AS founder_name,
              l.id AS role_id, l.title AS listing_title, l.slug AS listing_slug, l.stipend_paise
       FROM ks_talent_invites ti
       JOIN ks_organizations o ON o.id = ti.organization_id
       JOIN ks_profiles p ON p.id = ti.invited_by
       LEFT JOIN ks_listings l ON l.id = ti.listing_id
       WHERE ti.student_profile_id = $1
       ORDER BY ti.created_at DESC`,
      [req.actor!.id]
    );
    res.json({ invites: invites.rows });
  })
);

app.post(
  '/v1/student/invites/:id/respond',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const { status } = z.object({ status: z.enum(['accepted', 'declined']) }).parse(req.body || {});

    const invRes = await query<{
      id: string;
      organization_id: string;
      invited_by: string;
      student_profile_id: string;
      listing_id: string | null;
      message: string;
      status: string;
      application_id: string | null;
      org_name: string;
      listing_title: string | null;
    }>(
      `SELECT ti.*, o.name AS org_name, l.title AS listing_title
       FROM ks_talent_invites ti
       JOIN ks_organizations o ON o.id = ti.organization_id
       LEFT JOIN ks_listings l ON l.id = ti.listing_id
       WHERE ti.id = $1 AND ti.student_profile_id = $2`,
      [req.params.id, req.actor!.id]
    );
    const inv = invRes.rows[0];
    if (!inv) throw new AppError(404, 'INVITE_NOT_FOUND', 'Invite not found.');

    if (status === 'declined') {
      const upd = await query(
        `UPDATE ks_talent_invites SET status = 'declined', responded_at = NOW() WHERE id = $1 RETURNING *`,
        [inv.id]
      );
      res.json({ invite: upd.rows[0], application: null });
      return;
    }

    // Accepted: automatically share ENTIRE student profile + resume to Admin & create live Application + Inbox thread!
    const result = await withTransaction(async (client) => {
      const profRes = await client.query<{
        full_name: string;
        email: string;
        mobile_number: string;
        headline: string;
        city: string;
        linkedin_url: string;
        portfolio_url: string;
        college_name: string | null;
        degree: string | null;
        graduation_year: number | null;
        experience_summary: string | null;
        skills: string[] | null;
        availability: string | null;
        proof_cards: Array<{ title?: string; url?: string }> | null;
        resume_filename: string | null;
        resume_data_url: string | null;
        resume_extracted_summary: string | null;
        resume_score: number | null;
        voice_intro_data_url: string | null;
        voice_intro_duration_sec: number | null;
        lb_skills: string[] | null;
        lb_portfolio: string | null;
        lb_linkedin: string | null;
        lb_score: number | null;
        lb_degree: string | null;
        lb_college: string | null;
      }>(
        `SELECT p.full_name, p.email, p.mobile_number, p.headline, p.city, p.linkedin_url, p.portfolio_url,
                sp.college_name, sp.degree, sp.graduation_year, sp.experience_summary, sp.skills,
                sp.availability, sp.proof_cards, sp.resume_filename, sp.resume_data_url,
                sp.resume_extracted_summary, sp.resume_score,
                sp.voice_intro_data_url, sp.voice_intro_duration_sec,
                lb.skills AS lb_skills, lb.portfolio_url AS lb_portfolio, lb.linkedin_url AS lb_linkedin,
                lb.total_score AS lb_score, lb.degree AS lb_degree, lb.college_name AS lb_college
         FROM ks_profiles p
         LEFT JOIN ks_student_profiles sp ON sp.profile_id = p.id
         LEFT JOIN ks_leaderboard_entries lb ON lb.profile_id = p.id
         WHERE p.id = $1`,
        [req.actor!.id]
      );
      const prof = profRes.rows[0];
      const fullName = prof?.full_name || req.actor!.fullName;
      const mobile = prof?.mobile_number || '';
      const skills =
        (prof?.skills && prof.skills.length > 0 ? prof.skills : prof?.lb_skills || []).slice(0, 20);
      const degreeStr = prof?.degree || prof?.lb_degree || '';
      const collegeStr = prof?.college_name || prof?.lb_college || '';
      const experience =
        prof?.experience_summary?.trim() ||
        prof?.headline?.trim() ||
        [degreeStr, collegeStr].filter(Boolean).join(' · ') ||
        prof?.availability ||
        'Builder Profile shared via Direct Founder Invite';
      const resumeFilename = prof?.resume_filename || '';
      const resumeDataUrl = prof?.resume_data_url || '';
      const firstProof = Array.isArray(prof?.proof_cards) && prof.proof_cards.length > 0 ? prof.proof_cards[0] : null;
      const proofTitle =
        firstProof?.title?.trim() || `${fullName} — Full Builder Profile & Resume`;
      const proofUrl =
        firstProof?.url?.trim() ||
        prof?.portfolio_url?.trim() ||
        prof?.lb_portfolio?.trim() ||
        prof?.linkedin_url?.trim() ||
        prof?.lb_linkedin?.trim() ||
        '';
      const score = Math.max(Number(prof?.resume_score || 0), Number(prof?.lb_score || 0));
      const promptAnswer = [
        `Accepted direct founder invite from ${inv.org_name}${inv.listing_title ? ` for ${inv.listing_title}` : ''}.`,
        `Full Builder Profile, core skills (${skills.slice(0, 8).join(', ') || 'listed on profile'})${
          score > 0 ? `, Builder Score (${score}/100)` : ''
        }${resumeFilename ? `, and resume (${resumeFilename})` : ''} have been automatically shared with the hiring team.`,
      ].join(' ');

      let application: any = null;

      // Reuse existing application if already linked to this invite or already applied to the invited listing
      if (inv.application_id) {
        const ex = await client.query(`SELECT * FROM ks_applications WHERE id = $1`, [inv.application_id]);
        application = ex.rows[0] || null;
      }
      if (!application && inv.listing_id) {
        const ex = await client.query(
          `SELECT * FROM ks_applications WHERE listing_id = $1 AND student_id = $2`,
          [inv.listing_id, req.actor!.id]
        );
        if (ex.rows[0]) {
          const updApp = await client.query(
            `UPDATE ks_applications
             SET shared_resume = true,
                 resume_filename = COALESCE(NULLIF($2, ''), resume_filename),
                 resume_data_url = COALESCE(NULLIF($3, ''), resume_data_url),
                 applicant_full_name = COALESCE(NULLIF($4, ''), applicant_full_name),
                 applicant_mobile = COALESCE(NULLIF($5, ''), applicant_mobile),
                 applicant_experience = COALESCE(NULLIF($6, ''), applicant_experience),
                 applicant_skills = CASE WHEN array_length($7::text[], 1) > 0 THEN $7::text[] ELSE applicant_skills END,
                 stage = CASE WHEN stage = 'applied' THEN 'shortlisted' ELSE stage END,
                 version = version + 1,
                 updated_at = NOW()
             WHERE id = $1
             RETURNING *`,
            [ex.rows[0].id, resumeFilename, resumeDataUrl, fullName, mobile, experience, skills]
          );
          application = updApp.rows[0];
        }
      }

      if (!application) {
        const insApp = await client.query(
          `INSERT INTO ks_applications (
             listing_id, organization_id, student_id, stage, proof_title, proof_url, prompt_answer,
             shared_resume, applicant_full_name, applicant_mobile, applicant_experience, applicant_skills,
             resume_filename, resume_data_url, voice_intro_data_url, voice_intro_duration_sec, source
           ) VALUES (
             $1, $2, $3, 'shortlisted', $4, $5, $6,
             true, $7, $8, $9, $10,
             $11, $12, $13, $14, 'talent_invite'
           ) RETURNING *`,
          [
            inv.listing_id || null,
            inv.organization_id,
            req.actor!.id,
            proofTitle,
            proofUrl,
            promptAnswer,
            fullName,
            mobile,
            experience,
            skills,
            resumeFilename,
            resumeDataUrl,
            prof?.voice_intro_data_url || '',
            prof?.voice_intro_duration_sec || 0,
          ]
        );
        application = insApp.rows[0];

        await client.query(
          `INSERT INTO ks_application_events (application_id, actor_id, event_type, from_stage, to_stage, candidate_note)
           VALUES ($1, $2, 'invite_accepted_applied', NULL, 'shortlisted', $3)`,
          [
            application.id,
            req.actor!.id,
            `Accepted Direct Founder Invite & shared full profile${resumeFilename ? ` + resume (${resumeFilename})` : ''}`,
          ]
        );
      }

      const updInv = await client.query(
        `UPDATE ks_talent_invites
         SET status = 'accepted', responded_at = NOW(), application_id = $2
         WHERE id = $1
         RETURNING *`,
        [inv.id, application.id]
      );

      // Ensure live conversation exists & notify hiring team in real time
      const roleLabel = inv.listing_title || 'Direct Founder Invite';
      const convIns = await client.query<{ id: string }>(
        `INSERT INTO ks_conversations (application_id, listing_id, organization_id, student_id, subject)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (application_id) DO UPDATE SET last_message_at = NOW()
         RETURNING id`,
        [application.id, inv.listing_id || null, inv.organization_id, req.actor!.id, `${roleLabel} · ${inv.org_name}`]
      );
      const convId = convIns.rows[0].id;

      await client.query(
        `INSERT INTO ks_conversation_members (conversation_id, profile_id, member_role)
         VALUES ($1, $2, 'student') ON CONFLICT DO NOTHING`,
        [convId, req.actor!.id]
      );
      const orgMembers = await client.query<{ profile_id: string }>(
        `SELECT profile_id FROM ks_memberships WHERE organization_id = $1 AND status = 'active'`,
        [inv.organization_id]
      );
      const recipientIds = Array.from(new Set([req.actor!.id, inv.invited_by, ...orgMembers.rows.map((m) => m.profile_id)]));
      for (const m of orgMembers.rows) {
        await client.query(
          `INSERT INTO ks_conversation_members (conversation_id, profile_id, member_role)
           VALUES ($1, $2, 'founder_team') ON CONFLICT DO NOTHING`,
          [convId, m.profile_id]
        );
      }

      const msgKey = `invite-accept-${inv.id}`;
      const existingMsg = await client.query<{ id: string }>(
        `SELECT id FROM ks_messages WHERE conversation_id = $1 AND idempotency_key = $2 LIMIT 1`,
        [convId, msgKey]
      );
      let msgId = existingMsg.rows[0]?.id || null;
      if (!msgId) {
        const msgIns = await client.query<{ id: string }>(
          `INSERT INTO ks_messages (conversation_id, sender_id, body, idempotency_key)
           VALUES ($1, $2, $3, $4)
           RETURNING id`,
          [
            convId,
            req.actor!.id,
            `✨ Accepted your Direct Invite for ${roleLabel}! My full Builder Profile${resumeFilename ? ` & resume (${resumeFilename})` : ''} are now shared in your Applicant Pipeline.`,
            msgKey,
          ]
        );
        msgId = msgIns.rows[0]?.id || null;
      }
      await client.query(`UPDATE ks_conversations SET last_message_at = NOW() WHERE id = $1`, [convId]);

      await insertOutboxEvent(client, {
        channel: `org:${inv.organization_id}`,
        eventType: 'application.created',
        aggregateType: 'application',
        aggregateId: application.id,
        recipientIds,
        payload: { listingId: inv.listing_id, stage: application.stage, source: 'talent_invite' },
      });
      if (msgId) {
        await insertOutboxEvent(client, {
          channel: `conversation:${convId}`,
          eventType: 'message.created',
          aggregateType: 'conversation',
          aggregateId: convId,
          recipientIds,
          payload: { messageId: msgId },
        });
      }

      return { invite: updInv.rows[0], application, conversationId: convId };
    });

    res.status(201).json(result);
  })
);

// ============================================================================
// FEATURE #3: LIVE TIMED 30-MINUTE "SHIP TESTS" (In-App Micro-Challenges)
// ============================================================================

app.get(
  '/v1/ship-tests/:listingId',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const sub = await query(
      `SELECT * FROM ks_ship_test_submissions WHERE listing_id = $1 AND student_id = $2`,
      [req.params.listingId, req.actor!.id]
    );
    res.json({ submission: sub.rows[0] || null });
  })
);

app.post(
  '/v1/ship-tests/:listingId/start',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const ins = await query(
      `INSERT INTO ks_ship_test_submissions (listing_id, student_id, started_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (listing_id, student_id) DO UPDATE SET listing_id = EXCLUDED.listing_id
       RETURNING *`,
      [req.params.listingId, req.actor!.id]
    );
    res.status(201).json({ submission: ins.rows[0] });
  })
);

app.post(
  '/v1/ship-tests/:listingId/submit',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        answerText: z.string().trim().min(10, 'Write your Ship Test solution (at least 10 characters)').max(6000),
        demoUrl: z.string().trim().max(400).optional().default(''),
      })
      .parse(req.body || {});

    const existing = await query<{ started_at: string }>(
      `SELECT started_at FROM ks_ship_test_submissions WHERE listing_id = $1 AND student_id = $2`,
      [req.params.listingId, req.actor!.id]
    );
    const startedAt = existing.rows[0]?.started_at ? new Date(existing.rows[0].started_at).getTime() : Date.now();
    const elapsedSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));

    const saved = await query(
      `INSERT INTO ks_ship_test_submissions (listing_id, student_id, started_at, submitted_at, answer_text, demo_url, elapsed_seconds)
       VALUES ($1, $2, NOW(), NOW(), $3, $4, $5)
       ON CONFLICT (listing_id, student_id) DO UPDATE
         SET submitted_at = NOW(),
             answer_text = EXCLUDED.answer_text,
             demo_url = EXCLUDED.demo_url,
             elapsed_seconds = EXCLUDED.elapsed_seconds
       RETURNING *`,
      [req.params.listingId, req.actor!.id, body.answerText, body.demoUrl, elapsedSec]
    );
    res.json({ submission: saved.rows[0] });
  })
);

// ============================================================================
// FEATURE #4: LIVE TEAM SCORECARD VOTING (Synced via SSE)
// ============================================================================

app.post(
  '/v1/applications/:id/vote',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        vote: z.enum(['approve', 'maybe', 'pass']),
        stars: z.coerce.number().int().min(1).max(5).default(4),
        comment: z.string().trim().max(400).optional().default(''),
      })
      .parse(req.body || {});

    const appRes = await query<{ id: string; organization_id: string }>(
      `SELECT id, organization_id FROM ks_applications WHERE id = $1`,
      [req.params.id]
    );
    const appRow = appRes.rows[0];
    if (!appRow) throw new AppError(404, 'APPLICATION_NOT_FOUND', 'Application not found.');
    if (!hasOrgAccess(req.actor!, appRow.organization_id)) {
      throw new AppError(403, 'CROSS_ORG_DENIED', 'Only hiring team members can vote.');
    }

    const ins = await query(
      `INSERT INTO ks_application_votes (application_id, organization_id, voter_id, vote, stars, comment, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (application_id, voter_id) DO UPDATE
         SET vote = EXCLUDED.vote, stars = EXCLUDED.stars, comment = EXCLUDED.comment, updated_at = NOW()
       RETURNING *`,
      [appRow.id, appRow.organization_id, req.actor!.id, body.vote, body.stars, body.comment]
    );

    const members = await query<{ profile_id: string }>(
      `SELECT profile_id FROM ks_memberships WHERE organization_id = $1 AND status = 'active'`,
      [appRow.organization_id]
    );
    await query(
      `INSERT INTO ks_outbox (channel, event_type, aggregate_type, aggregate_id, recipient_ids, payload)
       VALUES ($1, 'application.voted', 'application', $2, $3, $4::jsonb)`,
      [
        `org:${appRow.organization_id}`,
        appRow.id,
        members.rows.map((m) => m.profile_id),
        JSON.stringify({ vote: body.vote, stars: body.stars, voter: req.actor!.fullName }),
      ]
    );

    res.status(201).json({ vote: { ...ins.rows[0], voter_name: req.actor!.fullName } });
  })
);

// ============================================================================
// FEATURE #8: LIVE HIRING FUNNEL & ROLE CONVERSION ANALYTICS
// ============================================================================

app.get(
  '/v1/founder/analytics',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const startupMem = req.actor!.memberships.find((m) => m.orgType === 'startup');
    if (!startupMem) throw new AppError(403, 'NO_STARTUP_ORG', 'Startup membership required.');

    const rolesRes = await query(
      `SELECT l.id, l.title, l.status, l.views_count, l.created_at,
              (SELECT COUNT(*)::int FROM ks_applications a WHERE a.listing_id = l.id) AS applied_count,
              (SELECT COUNT(*)::int FROM ks_applications a WHERE a.listing_id = l.id AND a.stage IN ('shortlisted', 'interview', 'offer', 'accepted')) AS shortlisted_count,
              (SELECT COUNT(*)::int FROM ks_applications a WHERE a.listing_id = l.id AND a.stage IN ('interview', 'offer', 'accepted')) AS interviewed_count,
              (SELECT COUNT(*)::int FROM ks_applications a WHERE a.listing_id = l.id AND a.stage IN ('offer', 'accepted')) AS offered_count,
              (SELECT COUNT(*)::int FROM ks_applications a WHERE a.listing_id = l.id AND a.stage = 'accepted') AS accepted_count
       FROM ks_listings l
       WHERE l.organization_id = $1
       ORDER BY l.created_at DESC`,
      [startupMem.organizationId]
    );

    const summaryRes = await query(
      `SELECT
         COALESCE(SUM(l.views_count), 0)::int AS total_views,
         (SELECT COUNT(*)::int FROM ks_applications WHERE organization_id = $1) AS total_applied,
         (SELECT COUNT(*)::int FROM ks_applications WHERE organization_id = $1 AND stage IN ('shortlisted', 'interview', 'offer', 'accepted')) AS total_shortlisted,
         (SELECT COUNT(*)::int FROM ks_applications WHERE organization_id = $1 AND stage IN ('interview', 'offer', 'accepted')) AS total_interviewed,
         (SELECT COUNT(*)::int FROM ks_applications WHERE organization_id = $1 AND stage IN ('offer', 'accepted')) AS total_offered,
         (SELECT COUNT(*)::int FROM ks_applications WHERE organization_id = $1 AND stage = 'accepted') AS total_accepted,
         (SELECT ROUND(AVG(EXTRACT(EPOCH FROM (first_founder_reply_at - created_at)) / 3600.0)::numeric, 1)
          FROM ks_applications WHERE organization_id = $1 AND first_founder_reply_at IS NOT NULL) AS avg_reply_hours,
         (SELECT COUNT(*)::int FROM ks_talent_invites WHERE organization_id = $1) AS total_invites,
         (SELECT COUNT(*)::int FROM ks_interview_slots WHERE organization_id = $1 AND is_booked = true) AS booked_slots
       FROM ks_listings l
       WHERE l.organization_id = $1`,
      [startupMem.organizationId]
    );

    const skillsRes = await query<{ skill: string; cnt: number }>(
      `SELECT sk AS skill, COUNT(*)::int AS cnt
       FROM ks_applications a, unnest(a.applicant_skills) AS sk
       WHERE a.organization_id = $1
       GROUP BY sk
       ORDER BY cnt DESC
       LIMIT 10`,
      [startupMem.organizationId]
    );

    res.json({
      summary: summaryRes.rows[0],
      perRoleFunnel: rolesRes.rows,
      topApplicantSkills: skillsRes.rows,
      syncedAt: new Date().toISOString(),
    });
  })
);

app.use(errorHandler);

if (!process.env.VERCEL && process.env.KS_EMBEDDED !== '1') {
  app.listen(ENV.HIRING_SERVICE_PORT, () => {
    console.log(`[hiring-service] running on http://localhost:${ENV.HIRING_SERVICE_PORT}`);
  });
}

export default app;

