import express from 'express';
import cors from 'cors';
import crypto from 'crypto';
import QRCode from 'qrcode';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import {
  ENV,
  query,
  withTransaction,
  requireAuth,
  optionalAuth,
  signSessionToken,
  resolveActorById,
  verifyFirebaseIdToken,
  generateTotpSecret,
  verifyTotpCode,
  buildOtpAuthUri,
  computeResumeScore,
  resolveAvatarForUser,
  matchAvatarsFromResume,
  runCompanyBackgroundCheck,
  type CompanyVerificationReport,
  hasOrgAccess,
  AppError,
  asyncHandler,
  errorHandler,
} from '@karyasprout/shared';

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '10mb' }));

app.get('/health', async (_req, res) => {
  try {
    await query('SELECT 1');
    res.json({ service: 'identity-service', status: 'ok', port: ENV.IDENTITY_SERVICE_PORT });
  } catch (err) {
    res.status(503).json({ service: 'identity-service', status: 'degraded', error: String(err) });
  }
});

async function sendCompanyVerifiedEmail(params: {
  toEmail: string;
  founderName: string;
  companyName: string;
  report: CompanyVerificationReport;
}): Promise<{ sent: boolean; note: string }> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) {
    return {
      sent: false,
      note: 'Company verified automatically! (Configure SMTP_HOST, SMTP_USER, SMTP_PASS in .env to also dispatch external confirmation emails.)',
    };
  }
  try {
    const transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user, pass },
    });

    const checksHtml = params.report.checks
      .map(
        (c) =>
          `<li style="margin:6px 0;font-size:13px"><strong>${c.passed ? '✓' : '•'} ${c.label}</strong> (${c.score}/${c.maxScore}): ${c.detail}</li>`
      )
      .join('');

    await transporter.sendMail({
      from: process.env.SMTP_FROM || `"KaryaSprout Verification" <${user}>`,
      to: params.toEmail,
      subject: `🎉 ${params.companyName} is Verified on KaryaSprout — Publish Roles Instantly!`,
      text: `Hi ${params.founderName}, ${params.companyName} has passed KaryaSprout's automated background & website verification (${params.report.score}/100). You can now publish internships and startup jobs immediately with zero admin wait at http://localhost:3001/founder/roles.`,
      html: `<div style="font-family:sans-serif;background:#F8F6EF;padding:28px;color:#1C2720"><div style="max-width:540px;margin:0 auto;background:#fff;border-radius:20px;padding:30px;border:1px solid #e5e2d9"><p style="font-size:12px;font-weight:700;color:#164C39;letter-spacing:0.08em;text-transform:uppercase;margin:0 0 8px">KaryaSprout Automated Trust Engine</p><h2 style="margin:0 0 10px;font-size:24px">🎉 ${params.companyName} is Verified!</h2><p style="font-size:14px;line-height:1.55;margin:0 0 18px">Hi ${params.founderName}, our automated background check verified your website, DNS, public web presence, and zero-fee safety compliance with a Trust Score of <strong>${params.report.score}/100</strong>.</p><div style="background:#F8F6EF;border-radius:14px;padding:14px 18px;margin-bottom:18px"><ul style="margin:0;padding-left:18px">${checksHtml}</ul></div><p style="font-size:14px;line-height:1.5;margin:0 0 20px"><strong>Job &amp; internship postings now publish live immediately</strong> — no admin verification wait required!</p><a href="http://localhost:3001/founder/roles" style="display:inline-block;background:#164C39;color:#DDF792;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px;font-size:14px">Publish Your First Role Live →</a></div></div>`,
    });
    return { sent: true, note: `Verification approval email sent to ${params.toEmail}.` };
  } catch (err) {
    console.warn('[Company Verified Email Error]', err);
    return { sent: false, note: 'Company verified automatically (SMTP delivery error logged).' };
  }
}

async function executeAutoVerifyOrganization(params: {
  organizationId: string;
  actorId: string;
  actorEmail: string;
  actorName: string;
  linkedinUrl?: string;
}): Promise<{
  report: CompanyVerificationReport;
  emailSent: boolean;
  emailNote: string;
  autoPublishedListings: number;
}> {
  const orgRes = await query<{
    id: string;
    name: string;
    website_url: string;
    domain: string;
    description: string;
    verification_status: string;
  }>(`SELECT id, name, website_url, domain, description, verification_status FROM ks_organizations WHERE id = $1`, [
    params.organizationId,
  ]);
  const org = orgRes.rows[0];
  if (!org) throw new AppError(404, 'ORG_NOT_FOUND', 'Organization not found.');

  const report = await runCompanyBackgroundCheck({
    name: org.name,
    websiteUrl: org.website_url,
    domain: org.domain,
    email: params.actorEmail,
    linkedinUrl: params.linkedinUrl,
    description: org.description,
  });

  let autoPublishedListings = 0;

  await withTransaction(async (client) => {
    await client.query(
      `UPDATE ks_organizations
       SET verification_status = $2,
           verified_at = CASE WHEN $2 = 'verified' THEN COALESCE(verified_at, NOW()) ELSE verified_at END,
           website_url = CASE WHEN $3 != '' THEN $3 ELSE website_url END,
           domain = CASE WHEN $4 != '' THEN $4 ELSE domain END,
           verification_evidence = $5,
           updated_at = NOW()
       WHERE id = $1`,
      [
        org.id,
        report.status,
        report.resolvedWebsite || '',
        report.resolvedDomain || '',
        JSON.stringify(report),
      ]
    );

    // Record automated verification audit entry
    await client.query(
      `INSERT INTO ks_verification_reviews (target_type, target_id, submitted_by, status, decision_reason, checklist, reviewed_at)
       VALUES ('organization', $1, $2, $3, $4, $5::jsonb, NOW())`,
      [
        org.id,
        params.actorId,
        report.approved ? 'approved' : report.status === 'rejected' ? 'rejected' : 'pending',
        report.summary,
        JSON.stringify(report),
      ]
    );

    if (report.approved) {
      // Auto-publish any pending_review listings for this newly verified company!
      const pubRes = await client.query(
        `UPDATE ks_listings
         SET status = 'published', published_at = COALESCE(published_at, NOW()), updated_at = NOW()
         WHERE organization_id = $1 AND status = 'pending_review'
         RETURNING id`,
        [org.id]
      );
      autoPublishedListings = pubRes.rows.length;
    }
  });

  let emailSent = false;
  let emailNote = report.summary;
  if (report.approved) {
    const mail = await sendCompanyVerifiedEmail({
      toEmail: params.actorEmail,
      founderName: params.actorName,
      companyName: org.name,
      report,
    });
    emailSent = mail.sent;
    emailNote = mail.note;
  }

  return { report, emailSent, emailNote, autoPublishedListings };
}

/**
 * Upserts a verified external identity (Firebase Google Sign-In, Firebase Email/Password,
 * or Supabase Auth Google OAuth) into Supabase PostgreSQL (`ks_profiles` + `ks_auth_identities`)
 * and provisions the requested workspace role for first-time users.
 */
async function upsertExternalIdentityInSupabase(params: {
  provider: string;
  providerUid: string;
  email: string;
  displayName?: string;
  avatarUrl?: string;
  emailVerified: boolean;
  role: 'student' | 'founder' | 'campus_admin';
  organizationName?: string;
  orgAbout?: string;
  websiteUrl?: string;
  posterTitle?: string;
  posterBio?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  city?: string;
  candidateType?: 'internship' | 'job' | 'both';
  collegeName?: string;
  skills?: string[];
  resumeFilename?: string;
  resumeSizeBytes?: number;
  resumeMimeType?: string;
  resumeExtractedText?: string;
  gender?: string;
  avatarId?: string;
  avatarMotion?: string;
}): Promise<string> {
  const email = params.email.trim().toLowerCase();
  const displayName =
    params.displayName?.trim() || email.split('@')[0].replace(/[._-]/g, ' ') || 'User';
  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0].toUpperCase())
      .join('') || 'KS';

  const resumeScoreResult =
    params.role === 'student'
      ? computeResumeScore({
          resumeFilename: params.resumeFilename,
          resumeSizeBytes: params.resumeSizeBytes,
          extractedText: params.resumeExtractedText,
          linkedinUrl: params.linkedinUrl,
          portfolioUrl: params.portfolioUrl,
          skills: params.skills,
          collegeName: params.collegeName,
          availability: 'Immediate · 20 hrs/week',
        })
      : null;

  const avatarMatch = matchAvatarsFromResume({
    name: displayName || resumeScoreResult?.structured.detectedName,
    gender: params.gender,
    skills: resumeScoreResult?.detectedKeywords || params.skills,
    degree: resumeScoreResult?.structured.degree,
    summary: resumeScoreResult?.structured.summary,
    experience: resumeScoreResult?.structured.experience,
    projects: resumeScoreResult?.structured.projects,
    achievements: resumeScoreResult?.structured.achievements,
    certifications: resumeScoreResult?.structured.certifications,
    headline: params.posterTitle,
    score: resumeScoreResult?.totalScore,
    preferredAvatarId: params.avatarId,
    preferredMotion: params.avatarMotion,
  });
  const resolvedAvatar = avatarMatch.primary;
  const finalGender =
    params.gender && params.gender !== 'auto' && params.gender !== 'unspecified'
      ? params.gender
      : resolvedAvatar.inferredGender;
  const finalAvatarId = params.avatarId || resolvedAvatar.preset.id;
  const finalAvatarMotion = params.avatarMotion || resolvedAvatar.motion;

  return withTransaction(async (client) => {
    const existing = await client.query<{ id: string }>(
      `SELECT id FROM ks_profiles WHERE email = $1 OR firebase_uid = $2 LIMIT 1`,
      [email, params.providerUid]
    );

    let profileId: string;
    if (existing.rows.length > 0) {
      profileId = existing.rows[0].id;
      await client.query(
        `UPDATE ks_profiles
         SET firebase_uid = COALESCE(firebase_uid, $2),
             auth_provider = $3,
             avatar_url = CASE WHEN $4 != '' THEN $4 ELSE avatar_url END,
             email_verified = email_verified OR $5,
             linkedin_url = CASE WHEN $6 != '' THEN $6 ELSE linkedin_url END,
             portfolio_url = CASE WHEN $7 != '' THEN $7 ELSE portfolio_url END,
             poster_title = CASE WHEN $8 != '' THEN $8 ELSE poster_title END,
             poster_bio = CASE WHEN $9 != '' THEN $9 ELSE poster_bio END,
             headline = CASE WHEN $8 != '' THEN $8 ELSE headline END,
             gender = CASE WHEN $10 != '' AND $10 != 'unspecified' THEN $10 ELSE gender END,
             avatar_id = CASE WHEN $11 != '' THEN $11 ELSE avatar_id END,
             avatar_motion = CASE WHEN $12 != '' THEN $12 ELSE avatar_motion END,
             last_login_at = NOW(),
             updated_at = NOW()
         WHERE id = $1`,
        [
          profileId,
          params.providerUid,
          params.provider,
          params.avatarUrl || '',
          params.emailVerified,
          params.linkedinUrl || '',
          params.portfolioUrl || '',
          params.posterTitle || '',
          params.posterBio || '',
          params.gender || '',
          params.avatarId || '',
          params.avatarMotion || '',
        ]
      );
    } else {
      const created = await client.query<{ id: string }>(
        `INSERT INTO ks_profiles (
           email, full_name, primary_role, avatar_initials,
           headline, city, linkedin_url, portfolio_url, poster_title, poster_bio,
           firebase_uid, auth_provider, avatar_url, email_verified,
           gender, avatar_id, avatar_motion, last_login_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, NOW())
         RETURNING id`,
        [
          email,
          displayName,
          params.role,
          initials,
          params.posterTitle || '',
          params.city || 'Hyderabad',
          params.linkedinUrl || '',
          params.portfolioUrl || '',
          params.posterTitle || '',
          params.posterBio || '',
          params.providerUid,
          params.provider,
          params.avatarUrl || '',
          params.emailVerified,
          finalGender,
          finalAvatarId,
          finalAvatarMotion,
        ]
      );
      profileId = created.rows[0].id;

      if (params.role === 'student') {
        await client.query(
          `INSERT INTO ks_student_profiles (
             profile_id, candidate_type, college_name, skills,
             linkedin_url, portfolio_url, resume_filename, resume_size_bytes,
             resume_mime_type, resume_extracted_summary, resume_score, resume_breakdown
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb)
           ON CONFLICT (profile_id) DO NOTHING`,
          [
            profileId,
            params.candidateType || 'both',
            params.collegeName || '',
            resumeScoreResult?.detectedKeywords || params.skills || [],
            params.linkedinUrl || '',
            params.portfolioUrl || '',
            params.resumeFilename || null,
            params.resumeSizeBytes || 0,
            params.resumeMimeType || '',
            (params.resumeExtractedText || '').slice(0, 600),
            resumeScoreResult?.totalScore || 0,
            JSON.stringify(resumeScoreResult || {}),
          ]
        );
      } else if (params.role === 'founder' || params.role === 'campus_admin') {
        const orgType = params.role === 'campus_admin' ? 'college' : 'startup';
        const orgName =
          params.organizationName?.trim() ||
          (orgType === 'college' ? `${displayName} Campus Cell` : `${displayName}'s Startup`);
        const slug = `${orgName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${profileId.slice(0, 6)}`;
        let domain = email.split('@')[1] || '';
        if (params.websiteUrl) {
          try {
            domain = new URL(params.websiteUrl).hostname.replace(/^www\./, '');
          } catch {
            // keep email domain
          }
        }

        const org = await client.query<{ id: string }>(
          `INSERT INTO ks_organizations (
             slug, name, org_type, tagline, description, website_url, domain, city, verification_status, created_by
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', $9) RETURNING id`,
          [
            slug,
            orgName,
            orgType,
            (params.orgAbout || '').slice(0, 180),
            params.orgAbout || '',
            params.websiteUrl || '',
            domain,
            params.city || 'Hyderabad',
            profileId,
          ]
        );
        await client.query(
          `INSERT INTO ks_memberships (organization_id, profile_id, role, permissions)
           VALUES ($1, $2, $3, ARRAY['*'])`,
          [org.rows[0].id, profileId, orgType === 'college' ? 'campus_coordinator' : 'owner']
        );
        await client.query(
          `INSERT INTO ks_subscriptions (organization_id, plan_tier, price_paise, max_active_roles, max_seats, billing_cycle)
           VALUES ($1, $2, 0, 999999, 999999, $3)`,
          [
            org.rows[0].id,
            orgType === 'college' ? 'college_pilot' : 'starter',
            orgType === 'college' ? 'semester' : 'monthly',
          ]
        );
        await client.query(
          `INSERT INTO ks_verification_reviews (target_type, target_id, submitted_by, status, checklist)
           VALUES ('organization', $1, $2, 'pending', $3::jsonb)`,
          [
            org.rows[0].id,
            profileId,
            JSON.stringify({
              website_provided: Boolean(params.websiteUrl),
              linkedin_provided: Boolean(params.linkedinUrl),
              about_provided: Boolean(params.orgAbout),
            }),
          ]
        );
      }
    }

    // Record linked Google / Email identity in Supabase ks_auth_identities
    await client.query(
      `INSERT INTO ks_auth_identities (
         profile_id, provider, provider_uid, email, display_name, avatar_url, email_verified, last_sign_in_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
       ON CONFLICT (provider, provider_uid) DO UPDATE
         SET email = EXCLUDED.email,
             display_name = EXCLUDED.display_name,
             avatar_url = EXCLUDED.avatar_url,
             email_verified = EXCLUDED.email_verified,
             last_sign_in_at = NOW()`,
      [
        profileId,
        params.provider,
        params.providerUid,
        email,
        displayName,
        params.avatarUrl || '',
        params.emailVerified,
      ]
    );

    return profileId;
  });
}

// 1. Exchange verified Firebase Auth ID Token (Google Sign-In or Email/Password) -> Linked Supabase Profile + Session
app.post(
  '/v1/auth/firebase',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      idToken: z.string().min(20),
      role: z.enum(['student', 'founder', 'campus_admin']).optional().default('student'),
      fullName: z.string().min(2).max(120).optional(),
      organizationName: z.string().min(2).max(120).optional(),
      orgAbout: z.string().max(2000).optional(),
      websiteUrl: z.string().max(300).optional(),
      posterTitle: z.string().max(120).optional(),
      posterBio: z.string().max(1200).optional(),
      linkedinUrl: z.string().max(300).optional(),
      portfolioUrl: z.string().max(300).optional(),
      city: z.string().max(80).optional(),
      candidateType: z.enum(['internship', 'job', 'both']).optional(),
      collegeName: z.string().max(150).optional(),
      skills: z.array(z.string().max(40)).max(25).optional(),
      resumeFilename: z.string().max(180).optional(),
      resumeSizeBytes: z.number().int().min(0).optional(),
      resumeMimeType: z.string().max(100).optional(),
      resumeExtractedText: z.string().max(8000).optional(),
      gender: z.enum(['female', 'male', 'neutral', 'auto', 'unspecified']).optional(),
      avatarId: z.string().max(40).optional(),
      avatarMotion: z.enum(['wave', 'jump', 'dance', 'celebrate', 'float', 'type']).optional(),
    });
    const body = schema.parse(req.body);
    const fb = await verifyFirebaseIdToken(body.idToken);

    const userId = await upsertExternalIdentityInSupabase({
      provider: fb.signInProvider,
      providerUid: fb.uid,
      email: fb.email,
      displayName: body.fullName || fb.name,
      avatarUrl: fb.picture,
      emailVerified: fb.emailVerified,
      role: body.role,
      organizationName: body.organizationName,
      orgAbout: body.orgAbout,
      websiteUrl: body.websiteUrl,
      posterTitle: body.posterTitle,
      posterBio: body.posterBio,
      linkedinUrl: body.linkedinUrl,
      portfolioUrl: body.portfolioUrl,
      city: body.city,
      candidateType: body.candidateType,
      collegeName: body.collegeName,
      skills: body.skills,
      resumeFilename: body.resumeFilename,
      resumeSizeBytes: body.resumeSizeBytes,
      resumeMimeType: body.resumeMimeType,
      resumeExtractedText: body.resumeExtractedText,
      gender: body.gender,
      avatarId: body.avatarId,
      avatarMotion: body.avatarMotion,
    });

    const actor = await resolveActorById(userId, false);
    if (!actor) throw new AppError(500, 'AUTH_FAILED', 'Failed to resolve user profile.');

    // Auto-run real-time web/website/DNS background check if founder/college org is still pending
    let companyVerification: any = null;
    const primaryOrg = actor.memberships[0];
    if (primaryOrg) {
      const orgState = await query<{ verification_status: string }>(
        `SELECT verification_status FROM ks_organizations WHERE id = $1`,
        [primaryOrg.organizationId]
      );
      if (orgState.rows[0]?.verification_status === 'pending') {
        try {
          companyVerification = await executeAutoVerifyOrganization({
            organizationId: primaryOrg.organizationId,
            actorId: actor.id,
            actorEmail: actor.email,
            actorName: actor.fullName,
            linkedinUrl: body.linkedinUrl,
          });
        } catch (vErr) {
          console.warn('[Auto-Verify on Signup Warning]', vErr);
        }
      }
    }

    const token = signSessionToken({ sub: actor.id, email: actor.email, mfaVerified: false });
    res.json({
      token,
      actor,
      firebaseUid: fb.uid,
      provider: fb.signInProvider,
      supabaseSynced: true,
      companyVerification,
      requiresStaffMfa: Boolean(actor.staffRole),
    });
  })
);

// 2. Exchange Supabase Auth Google OAuth access token -> Linked Supabase Profile + Session
app.post(
  '/v1/auth/supabase',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      accessToken: z.string().min(20),
      role: z.enum(['student', 'founder', 'campus_admin']).optional().default('student'),
      organizationName: z.string().min(2).max(120).optional(),
    });
    const body = schema.parse(req.body);
    if (!ENV.SUPABASE_URL) {
      throw new AppError(500, 'SUPABASE_NOT_CONFIGURED', 'SUPABASE_URL is not configured.');
    }

    const headers: Record<string, string> = {
      authorization: `Bearer ${body.accessToken}`,
    };
    if (ENV.SUPABASE_ANON_KEY) {
      headers.apikey = ENV.SUPABASE_ANON_KEY;
    }

    const sbRes = await fetch(`${ENV.SUPABASE_URL}/auth/v1/user`, { headers });
    if (!sbRes.ok) {
      throw new AppError(401, 'INVALID_SUPABASE_TOKEN', 'Supabase Auth token verification failed.');
    }
    const sbUser = (await sbRes.json()) as {
      id: string;
      email?: string;
      email_confirmed_at?: string;
      app_metadata?: { provider?: string };
      user_metadata?: { full_name?: string; name?: string; avatar_url?: string; picture?: string };
    };
    if (!sbUser.id || !sbUser.email) {
      throw new AppError(400, 'SUPABASE_EMAIL_REQUIRED', 'Supabase Google account must include an email.');
    }

    const userId = await upsertExternalIdentityInSupabase({
      provider: `supabase:${sbUser.app_metadata?.provider || 'google'}`,
      providerUid: sbUser.id,
      email: sbUser.email,
      displayName: sbUser.user_metadata?.full_name || sbUser.user_metadata?.name,
      avatarUrl: sbUser.user_metadata?.avatar_url || sbUser.user_metadata?.picture,
      emailVerified: Boolean(sbUser.email_confirmed_at),
      role: body.role,
      organizationName: body.organizationName,
    });

    const actor = await resolveActorById(userId, false);
    if (!actor) throw new AppError(500, 'AUTH_FAILED', 'Failed to resolve user profile.');

    const token = signSessionToken({ sub: actor.id, email: actor.email, mfaVerified: false });
    res.json({
      token,
      actor,
      supabaseUserId: sbUser.id,
      provider: sbUser.app_metadata?.provider || 'google',
      supabaseSynced: true,
      requiresStaffMfa: Boolean(actor.staffRole),
    });
  })
);

// Check if initial Platform Staff Admin bootstrap is needed (true ONLY when 0 staff exist)
app.get(
  '/v1/auth/staff/bootstrap-status',
  asyncHandler(async (_req, res) => {
    const countRes = await query<{ c: number }>(
      `SELECT COUNT(*)::int AS c FROM ks_staff_roles WHERE is_active = true`
    );
    res.json({ needsBootstrap: countRes.rows[0].c === 0 });
  })
);

// Claim initial super_admin ONLY when zero active staff exist in Supabase
app.post(
  '/v1/auth/staff/bootstrap',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const secret = generateTotpSecret();
    await withTransaction(async (client) => {
      const countRes = await client.query<{ c: number }>(
        `SELECT COUNT(*)::int AS c FROM ks_staff_roles WHERE is_active = true`
      );
      if (countRes.rows[0].c > 0) {
        throw new AppError(
          403,
          'STAFF_ALREADY_BOOTSTRAPPED',
          'Platform staff already exists. Ask an existing super_admin to invite you.'
        );
      }
      await client.query(
        `INSERT INTO ks_staff_roles (profile_id, scope, mfa_enabled, is_active, mfa_secret)
         VALUES ($1, 'super_admin', true, true, $2)`,
        [req.actor!.id, secret]
      );
      await client.query(`UPDATE ks_profiles SET primary_role = 'staff', updated_at = NOW() WHERE id = $1`, [
        req.actor!.id,
      ]);
    });

    const actor = await resolveActorById(req.actor!.id, false);
    const token = signSessionToken({ sub: req.actor!.id, email: req.actor!.email, mfaVerified: false });
    const otpauthUri = buildOtpAuthUri(req.actor!.email, secret);
    const qrDataUrl = await QRCode.toDataURL(otpauthUri, { width: 220, margin: 1 });
    res.status(201).json({
      token,
      actor,
      mfaSetup: {
        secret,
        otpauthUri,
        qrDataUrl,
      },
    });
  })
);

// Staff TOTP MFA Setup (creates real RFC 6238 secret + QR code if not yet enrolled)
app.post(
  '/v1/auth/staff/mfa-setup',
  requireAuth(),
  asyncHandler(async (req, res) => {
    if (!req.actor?.staffRole) {
      throw new AppError(403, 'NOT_STAFF', 'Only platform staff can configure staff MFA.');
    }
    const existing = await query<{ mfa_secret: string | null }>(
      `SELECT mfa_secret FROM ks_staff_roles WHERE profile_id = $1 AND is_active = true`,
      [req.actor.id]
    );
    let secret = existing.rows[0]?.mfa_secret || null;
    if (!secret) {
      secret = generateTotpSecret();
      await query(`UPDATE ks_staff_roles SET mfa_secret = $2 WHERE profile_id = $1`, [req.actor.id, secret]);
    }
    const otpauthUri = buildOtpAuthUri(req.actor.email, secret);
    const qrDataUrl = await QRCode.toDataURL(otpauthUri, { width: 220, margin: 1 });
    res.json({
      secret,
      otpauthUri,
      qrDataUrl,
    });
  })
);

// ============================================================================
// GENERAL TWO-FACTOR AUTHENTICATION (ALL USERS: TOTP + FIREBASE EMAIL LINK + SMTP EMAIL OTP)
// ============================================================================

app.get(
  '/v1/auth/2fa/status',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const r = await query<{
      email: string;
      email_verified: boolean;
      two_factor_enabled: boolean;
      two_factor_method: string;
      totp_secret: string | null;
      auth_provider: string;
    }>(
      `SELECT email, email_verified, two_factor_enabled, two_factor_method, totp_secret, auth_provider
       FROM ks_profiles WHERE id = $1`,
      [req.actor!.id]
    );
    const row = r.rows[0];
    const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
    res.json({
      email: row?.email || req.actor!.email,
      emailVerified: Boolean(row?.email_verified),
      twoFactorEnabled: Boolean(row?.two_factor_enabled),
      twoFactorMethod: row?.two_factor_method || 'none',
      totpEnrolled: Boolean(row?.totp_secret),
      authProvider: row?.auth_provider || 'password',
      sessionMfaVerified: Boolean(req.actor!.mfaVerified),
      smtpConfigured,
    });
  })
);

app.post(
  '/v1/auth/2fa/totp/setup',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const existing = await query<{ totp_secret: string | null }>(
      `SELECT totp_secret FROM ks_profiles WHERE id = $1`,
      [req.actor!.id]
    );
    let secret = existing.rows[0]?.totp_secret || null;
    if (!secret) {
      secret = generateTotpSecret();
      await query(`UPDATE ks_profiles SET totp_secret = $2, updated_at = NOW() WHERE id = $1`, [
        req.actor!.id,
        secret,
      ]);
    }
    const otpauthUri = buildOtpAuthUri(req.actor!.email, secret);
    const qrDataUrl = await QRCode.toDataURL(otpauthUri, { width: 220, margin: 1 });
    res.json({ secret, otpauthUri, qrDataUrl });
  })
);

app.post(
  '/v1/auth/2fa/totp/verify',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const { code } = z.object({ code: z.string().length(6) }).parse(req.body);
    const r = await query<{ totp_secret: string | null }>(
      `SELECT totp_secret FROM ks_profiles WHERE id = $1`,
      [req.actor!.id]
    );
    const secret = r.rows[0]?.totp_secret;
    if (!secret) {
      throw new AppError(400, 'TOTP_NOT_ENROLLED', 'Generate a TOTP QR code before verifying.');
    }
    if (!verifyTotpCode(secret, code)) {
      throw new AppError(400, 'INVALID_2FA_CODE', 'The 6-digit authenticator code is invalid or expired.');
    }
    await query(
      `UPDATE ks_profiles
       SET two_factor_enabled = true, two_factor_method = 'totp', updated_at = NOW()
       WHERE id = $1`,
      [req.actor!.id]
    );
    const actor = await resolveActorById(req.actor!.id, true);
    const token = signSessionToken({ sub: req.actor!.id, email: req.actor!.email, mfaVerified: true });
    res.json({ verified: true, method: 'totp', token, actor });
  })
);

// Confirm real-time Firebase Email Link / Email Verification 2FA step with a freshly issued Firebase ID Token
app.post(
  '/v1/auth/2fa/email-link/confirm',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const { idToken } = z.object({ idToken: z.string().min(20) }).parse(req.body);
    const fb = await verifyFirebaseIdToken(idToken);
    if (fb.email !== req.actor!.email.toLowerCase()) {
      throw new AppError(403, 'EMAIL_MISMATCH', 'Verified Firebase email does not match your signed-in account.');
    }
    if (!fb.emailVerified) {
      throw new AppError(400, 'EMAIL_NOT_VERIFIED_YET', 'Please click the Firebase link in your email inbox first.');
    }
    await query(
      `UPDATE ks_profiles
       SET email_verified = true, two_factor_enabled = true,
           two_factor_method = CASE WHEN two_factor_method = 'totp' THEN 'totp' ELSE 'email_link' END,
           updated_at = NOW()
       WHERE id = $1`,
      [req.actor!.id]
    );
    const actor = await resolveActorById(req.actor!.id, true);
    const token = signSessionToken({ sub: req.actor!.id, email: req.actor!.email, mfaVerified: true });
    res.json({ verified: true, method: 'email_link', token, actor });
  })
);

// Real 6-Digit Email OTP via configured SMTP (never returns fake/mock codes)
app.post(
  '/v1/auth/2fa/email-otp/request',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const host = process.env.SMTP_HOST;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    if (!host || !user || !pass) {
      throw new AppError(
        503,
        'SMTP_NOT_CONFIGURED',
        'Direct 6-digit email OTP requires SMTP_HOST, SMTP_USER, and SMTP_PASS in .env. Use the Firebase Email Link tab for instant zero-config Firebase emails, or Authenticator TOTP for 6-digit codes.'
      );
    }

    const code = String(crypto.randomInt(100000, 1000000));
    await query(
      `INSERT INTO ks_otp_codes (email, code, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '10 minutes')`,
      [req.actor!.email.toLowerCase(), code]
    );

    const transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user, pass },
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM || `"KaryaSprout Security" <${user}>`,
      to: req.actor!.email,
      subject: `${code} is your KaryaSprout verification code`,
      text: `Your KaryaSprout 6-digit security code is ${code}. It expires in 10 minutes.`,
      html: `<div style="font-family:sans-serif;background:#F8F6EF;padding:24px;color:#1C2720"><div style="max-width:460px;margin:0 auto;background:#fff;border-radius:16px;padding:28px;border:1px solid #e5e2d9"><p style="font-size:12px;font-weight:700;color:#164C39;letter-spacing:0.08em;text-transform:uppercase;margin:0 0 8px">KaryaSprout Security</p><h2 style="margin:0 0 12px;font-size:22px">Your verification code</h2><p style="font-size:14px;line-height:1.5;margin:0 0 20px">Enter this 6-digit code in KaryaSprout to complete two-factor verification:</p><div style="font-family:monospace;font-size:32px;font-weight:700;letter-spacing:8px;text-align:center;background:#DDF792;color:#1C2720;padding:16px;border-radius:12px">${code}</div><p style="font-size:12px;color:#556058;margin:18px 0 0">Expires in 10 minutes. If you did not request this code, ignore this email.</p></div></div>`,
    });

    res.json({ sent: true, email: req.actor!.email, expiresInSeconds: 600 });
  })
);

app.post(
  '/v1/auth/2fa/email-otp/verify',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const { code } = z.object({ code: z.string().length(6) }).parse(req.body);
    const otpRes = await query<{ id: string }>(
      `SELECT id FROM ks_otp_codes
       WHERE email = $1 AND code = $2 AND consumed_at IS NULL AND expires_at > NOW()
       ORDER BY created_at DESC LIMIT 1`,
      [req.actor!.email.toLowerCase(), code]
    );
    if (otpRes.rows.length === 0) {
      throw new AppError(400, 'INVALID_OTP', 'The 6-digit email code is invalid or expired.');
    }
    await query(`UPDATE ks_otp_codes SET consumed_at = NOW() WHERE id = $1`, [otpRes.rows[0].id]);
    await query(
      `UPDATE ks_profiles
       SET email_verified = true, two_factor_enabled = true, two_factor_method = 'email_otp', updated_at = NOW()
       WHERE id = $1`,
      [req.actor!.id]
    );
    const actor = await resolveActorById(req.actor!.id, true);
    const token = signSessionToken({ sub: req.actor!.id, email: req.actor!.email, mfaVerified: true });
    res.json({ verified: true, method: 'email_otp', token, actor });
  })
);

app.post(
  '/v1/auth/2fa/disable',
  requireAuth(),
  asyncHandler(async (req, res) => {
    await query(
      `UPDATE ks_profiles
       SET two_factor_enabled = false, two_factor_method = 'none', totp_secret = NULL, updated_at = NOW()
       WHERE id = $1`,
      [req.actor!.id]
    );
    res.json({ disabled: true });
  })
);

// Staff Real TOTP MFA Verification (RFC 6238 — no hardcoded demo codes)
app.post(
  '/v1/auth/staff/mfa-verify',
  requireAuth(),
  asyncHandler(async (req, res) => {
    if (!req.actor?.staffRole) {
      throw new AppError(403, 'NOT_STAFF', 'Only invited platform staff can complete staff MFA.');
    }
    const { code } = z.object({ code: z.string().length(6) }).parse(req.body);
    const staffRow = await query<{ mfa_secret: string | null }>(
      `SELECT mfa_secret FROM ks_staff_roles WHERE profile_id = $1 AND is_active = true`,
      [req.actor.id]
    );
    const secret = staffRow.rows[0]?.mfa_secret;
    if (!secret) {
      throw new AppError(400, 'MFA_NOT_ENROLLED', 'Enroll an authenticator app via MFA setup first.');
    }
    if (!verifyTotpCode(secret, code)) {
      throw new AppError(400, 'INVALID_MFA', 'Invalid 6-digit authenticator code.');
    }
    const actor = await resolveActorById(req.actor.id, true);
    const token = signSessionToken({ sub: req.actor.id, email: req.actor.email, mfaVerified: true });
    res.json({ token, actor, mfaVerified: true });
  })
);

// Current actor session
app.get(
  '/v1/auth/me',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const actor = req.actor!;
    let studentProfile = null;
    if (actor.primaryRole === 'student') {
      const sp = await query(
        `SELECT p.id, p.email, p.full_name, p.mobile_number, p.avatar_initials, p.avatar_url, p.auth_provider,
                p.headline, p.city, p.email_notifications,
                sp.college_name, sp.degree, sp.graduation_year, sp.skills, sp.availability, sp.experience_summary,
                sp.bio, sp.proof_cards, sp.resume_filename, sp.resume_privacy, sp.campus_data_sharing
         FROM ks_profiles p
         LEFT JOIN ks_student_profiles sp ON sp.profile_id = p.id
         WHERE p.id = $1`,
        [actor.id]
      );
      studentProfile = sp.rows[0] || null;
    }

    const identities = await query(
      `SELECT provider, email, last_sign_in_at FROM ks_auth_identities WHERE profile_id = $1`,
      [actor.id]
    );

    res.json({
      actor,
      studentProfile,
      identities: identities.rows,
      syncedAt: new Date().toISOString(),
    });
  })
);

// Universal My Profile GET / PUT (Founders, Recruiters, College Partners, Staff Admins & Students)
app.get(
  '/v1/profile/me',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const prof = await query(
      `SELECT id, email, full_name, primary_role, avatar_initials, avatar_url, auth_provider,
              headline, poster_title, poster_bio, mobile_number, city,
              linkedin_url, portfolio_url, gender, avatar_id, avatar_motion,
              email_verified, two_factor_enabled, two_factor_method, created_at, updated_at
       FROM ks_profiles WHERE id = $1`,
      [req.actor!.id]
    );
    const orgs = await query(
      `SELECT o.id, o.name, o.slug, o.org_type, o.website_url, o.domain, o.city,
              o.verification_status, o.logo_data_url, m.role AS member_role
       FROM ks_memberships m
       JOIN ks_organizations o ON o.id = m.organization_id
       WHERE m.profile_id = $1 AND m.status = 'active'`,
      [req.actor!.id]
    );
    res.json({
      profile: prof.rows[0] || null,
      organizations: orgs.rows,
      syncedAt: new Date().toISOString(),
    });
  })
);

app.put(
  '/v1/profile/me',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      fullName: z.string().trim().min(2).max(120).optional(),
      headline: z.string().trim().max(180).optional(),
      posterTitle: z.string().trim().max(120).optional(),
      posterBio: z.string().trim().max(1500).optional(),
      mobileNumber: z.string().trim().max(25).optional(),
      city: z.string().trim().max(80).optional(),
      linkedinUrl: z.string().trim().max(300).optional(),
      portfolioUrl: z.string().trim().max(300).optional(),
      gender: z.enum(['female', 'male', 'neutral', 'auto', 'unspecified']).optional(),
      avatarId: z.string().max(40).optional(),
      avatarMotion: z.enum(['wave', 'jump', 'dance', 'celebrate', 'float', 'type']).optional(),
    });
    const d = schema.parse(req.body);
    await query(
      `UPDATE ks_profiles
       SET full_name = COALESCE($2, full_name),
           headline = COALESCE($3, headline),
           poster_title = COALESCE($4, poster_title),
           poster_bio = COALESCE($5, poster_bio),
           mobile_number = COALESCE($6, mobile_number),
           city = COALESCE($7, city),
           linkedin_url = COALESCE($8, linkedin_url),
           portfolio_url = COALESCE($9, portfolio_url),
           gender = COALESCE($10, gender),
           avatar_id = COALESCE($11, avatar_id),
           avatar_motion = COALESCE($12, avatar_motion),
           updated_at = NOW()
       WHERE id = $1`,
      [
        req.actor!.id,
        d.fullName ?? null,
        d.headline ?? d.posterTitle ?? null,
        d.posterTitle ?? null,
        d.posterBio ?? null,
        d.mobileNumber ?? null,
        d.city ?? null,
        d.linkedinUrl ?? null,
        d.portfolioUrl ?? null,
        d.gender ?? null,
        d.avatarId ?? null,
        d.avatarMotion ?? null,
      ]
    );
    const updated = await query(
      `SELECT id, email, full_name, primary_role, avatar_initials, avatar_url, auth_provider,
              headline, poster_title, poster_bio, mobile_number, city,
              linkedin_url, portfolio_url, gender, avatar_id, avatar_motion,
              email_verified, two_factor_enabled, two_factor_method, updated_at
       FROM ks_profiles WHERE id = $1`,
      [req.actor!.id]
    );
    res.json({ profile: updated.rows[0], syncedAt: new Date().toISOString() });
  })
);

// Real-Time Resume & Proof Readiness Analyzer (text or real PDF/DOCX file via base64)
app.post(
  '/v1/student/resume/analyze',
  optionalAuth(),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      resumeFilename: z.string().max(180).optional(),
      resumeSizeBytes: z.number().int().min(0).optional(),
      extractedText: z.string().max(40000).optional(),
      fileBase64: z.string().max(9000000).optional(),
      mimeType: z.string().max(120).optional(),
      linkedinUrl: z.string().max(300).optional(),
      portfolioUrl: z.string().max(300).optional(),
      skills: z.array(z.string().max(40)).max(25).optional(),
      proofCardsCount: z.number().int().min(0).max(10).optional(),
      collegeName: z.string().max(150).optional(),
      degree: z.string().max(120).optional(),
      availability: z.string().max(120).optional(),
      name: z.string().max(120).optional(),
      gender: z.enum(['female', 'male', 'neutral', 'auto', 'unspecified']).optional(),
      avatarId: z.string().max(40).optional(),
    });
    const data = schema.parse(req.body);
    let text = data.extractedText || '';

    // Parse real binary PDF or DOCX files on the server when uploaded
    if (data.fileBase64) {
      const buf = Buffer.from(data.fileBase64, 'base64');
      const fname = (data.resumeFilename || '').toLowerCase();
      try {
        if (fname.endsWith('.pdf') || data.mimeType === 'application/pdf') {
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          const pdfParse = require('pdf-parse');
          const parsed = await pdfParse(buf);
          if (parsed?.text) text = parsed.text;
        } else if (
          fname.endsWith('.docx') ||
          data.mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        ) {
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          const mammoth = require('mammoth');
          const parsed = await mammoth.extractRawText({ buffer: buf });
          if (parsed?.value) text = parsed.value;
        } else {
          text = buf.toString('utf8');
        }
      } catch (parseErr) {
        console.warn('[Resume Parse Fallback]', parseErr);
      }
    }

    const analysis = computeResumeScore({
      ...data,
      extractedText: text,
    });

    // Persist uploaded resume file + extracted summary & score to signed-in student profile so Invite-to-Apply shares it live
    if (req.actor?.id && (data.fileBase64 || data.resumeFilename || text)) {
      const safeMime = data.mimeType || 'application/pdf';
      const resumeDataUrl =
        data.fileBase64 && data.fileBase64.length <= 5_500_000 ? `data:${safeMime};base64,${data.fileBase64}` : '';
      await query(
        `INSERT INTO ks_student_profiles (
           profile_id, resume_filename, resume_size_bytes, resume_mime_type,
           resume_extracted_summary, resume_score, resume_breakdown, resume_data_url, updated_at
         ) VALUES ($1, NULLIF($2, ''), $3, $4, $5, $6, $7::jsonb, $8, NOW())
         ON CONFLICT (profile_id) DO UPDATE SET
           resume_filename = COALESCE(EXCLUDED.resume_filename, ks_student_profiles.resume_filename),
           resume_size_bytes = CASE WHEN EXCLUDED.resume_size_bytes > 0 THEN EXCLUDED.resume_size_bytes ELSE ks_student_profiles.resume_size_bytes END,
           resume_mime_type = CASE WHEN EXCLUDED.resume_mime_type != '' THEN EXCLUDED.resume_mime_type ELSE ks_student_profiles.resume_mime_type END,
           resume_extracted_summary = CASE WHEN EXCLUDED.resume_extracted_summary != '' THEN EXCLUDED.resume_extracted_summary ELSE ks_student_profiles.resume_extracted_summary END,
           resume_score = GREATEST(EXCLUDED.resume_score, ks_student_profiles.resume_score),
           resume_breakdown = CASE WHEN EXCLUDED.resume_breakdown != '{}'::jsonb THEN EXCLUDED.resume_breakdown ELSE ks_student_profiles.resume_breakdown END,
           resume_data_url = CASE WHEN EXCLUDED.resume_data_url != '' THEN EXCLUDED.resume_data_url ELSE ks_student_profiles.resume_data_url END,
           updated_at = NOW()`,
        [
          req.actor.id,
          data.resumeFilename || '',
          data.resumeSizeBytes || 0,
          safeMime,
          (analysis.structured.summary || text).slice(0, 1500),
          analysis.totalScore,
          JSON.stringify(analysis.breakdown || []),
          resumeDataUrl,
        ]
      ).catch(() => {});
    }

    // Compute predicted rank on the live public leaderboard
    const rankRes = await query<{ higher_count: number; total_entries: number }>(
      `SELECT
         COUNT(*) FILTER (WHERE total_score > $1)::int AS higher_count,
         COUNT(*)::int AS total_entries
       FROM ks_leaderboard_entries
       WHERE is_public = true`,
      [analysis.totalScore]
    );
    const predictedRank = (rankRes.rows[0]?.higher_count ?? 0) + 1;
    const totalEntries = rankRes.rows[0]?.total_entries ?? 0;

    const effectiveName =
      data.name?.trim() ||
      analysis.structured.detectedName ||
      req.actor?.fullName ||
      data.resumeFilename?.replace(/\.(pdf|docx|txt)$/i, '');

    const resumeAvatarMatch = matchAvatarsFromResume({
      name: effectiveName,
      gender: data.gender || req.actor?.gender,
      skills: analysis.structured.skills,
      degree: analysis.structured.degree || data.degree,
      summary: analysis.structured.summary,
      experience: analysis.structured.experience,
      projects: analysis.structured.projects,
      achievements: analysis.structured.achievements,
      certifications: analysis.structured.certifications,
      score: analysis.totalScore,
      preferredAvatarId: data.avatarId || undefined,
    });

    res.json({
      analysis,
      detectedName: analysis.structured.detectedName || '',
      recommendedAvatar: resumeAvatarMatch.primary,
      resumeMatchedAvatars: resumeAvatarMatch.topMatches,
      matchReasons: resumeAvatarMatch.matchReasons,
      resumePersona: resumeAvatarMatch.resumePersona,
      earnedBadges: resumeAvatarMatch.earnedBadges,
      extractedTextPreview: text.slice(0, 1200),
      predictedRank,
      totalEntries,
      analyzedAt: new Date().toISOString(),
    });
  })
);

// ============================================================================
// PUBLIC BUILDER LEADERBOARD & SAVED LEADERBOARDS (ZERO PII EXPOSED)
// ============================================================================

app.get(
  '/v1/leaderboard',
  optionalAuth(),
  asyncHandler(async (req, res) => {
    const track = typeof req.query.track === 'string' ? req.query.track.trim() : 'all';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const skill = typeof req.query.skill === 'string' ? req.query.skill.trim() : '';

    const params: unknown[] = [];
    const conditions: string[] = ['e.is_public = true'];
    if (track && track !== 'all') {
      params.push(track);
      conditions.push(`(e.candidate_type = $${params.length} OR e.candidate_type = 'both')`);
    }
    if (q) {
      params.push(`%${q}%`);
      conditions.push(
        `(e.display_name ILIKE $${params.length} OR e.headline ILIKE $${params.length} OR e.degree ILIKE $${params.length} OR e.college_name ILIKE $${params.length})`
      );
    }
    if (skill) {
      params.push(skill.toLowerCase());
      conditions.push(`EXISTS (SELECT 1 FROM unnest(e.skills) s WHERE LOWER(s) = $${params.length})`);
    }

    const viewerId = req.actor?.id || null;
    params.push(viewerId);
    const viewerParam = `$${params.length}::uuid`;

    const result = await query(
      `SELECT e.id, e.profile_id, e.display_name, e.avatar_initials, e.headline, e.city,
              e.candidate_type, e.degree, e.college_name, e.linkedin_url, e.portfolio_url,
              e.skills, e.total_score, e.tier, e.structured_profile, e.breakdown,
              e.gender, e.avatar_id, e.avatar_motion,
              e.published_at, e.updated_at,
              ROW_NUMBER() OVER (ORDER BY e.total_score DESC, e.updated_at DESC)::int AS rank,
              (SELECT COUNT(*)::int FROM ks_saved_leaderboard sl WHERE sl.entry_id = e.id) AS save_count,
              CASE WHEN ${viewerParam} IS NOT NULL AND EXISTS (
                SELECT 1 FROM ks_saved_leaderboard sl WHERE sl.entry_id = e.id AND sl.saver_profile_id = ${viewerParam}
              ) THEN true ELSE false END AS is_saved_by_me,
              CASE WHEN ${viewerParam} IS NOT NULL AND e.profile_id = ${viewerParam} THEN true ELSE false END AS is_me
       FROM ks_leaderboard_entries e
       WHERE ${conditions.join(' AND ')}
       ORDER BY e.total_score DESC, e.updated_at DESC
       LIMIT 100`,
      params
    );

    res.json({
      entries: result.rows,
      totalCount: result.rows.length,
      syncedAt: new Date().toISOString(),
    });
  })
);

app.get(
  '/v1/leaderboard/saved',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const result = await query(
      `WITH ranked AS (
         SELECT e.*, ROW_NUMBER() OVER (ORDER BY e.total_score DESC, e.updated_at DESC)::int AS rank
         FROM ks_leaderboard_entries e
         WHERE e.is_public = true
       )
       SELECT r.id, r.profile_id, r.display_name, r.avatar_initials, r.headline, r.city,
              r.candidate_type, r.degree, r.college_name, r.linkedin_url, r.portfolio_url,
              r.skills, r.total_score, r.tier, r.structured_profile, r.breakdown,
              r.gender, r.avatar_id, r.avatar_motion,
              r.rank, sl.note AS saved_note, sl.created_at AS saved_at,
              (SELECT COUNT(*)::int FROM ks_saved_leaderboard s2 WHERE s2.entry_id = r.id) AS save_count,
              true AS is_saved_by_me,
              (r.profile_id = $1) AS is_me
       FROM ks_saved_leaderboard sl
       JOIN ranked r ON r.id = sl.entry_id
       WHERE sl.saver_profile_id = $1
       ORDER BY sl.created_at DESC`,
      [req.actor!.id]
    );
    res.json({ entries: result.rows, syncedAt: new Date().toISOString() });
  })
);

app.post(
  '/v1/leaderboard/publish',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      displayName: z.string().min(2).max(120).optional(),
      headline: z.string().max(180).optional(),
      city: z.string().max(80).optional(),
      candidateType: z.enum(['internship', 'job', 'both']).optional(),
      degree: z.string().max(120).optional(),
      collegeName: z.string().max(150).optional(),
      linkedinUrl: z.string().max(300).optional(),
      portfolioUrl: z.string().max(300).optional(),
      skills: z.array(z.string().max(40)).max(25).optional(),
      totalScore: z.number().int().min(0).max(100),
      tier: z.string().max(60),
      structured: z.record(z.any()).optional().default({}),
      breakdown: z.array(z.any()).optional().default([]),
      gender: z.enum(['female', 'male', 'neutral', 'auto', 'unspecified']).optional(),
      avatarId: z.string().max(40).optional(),
      avatarMotion: z.enum(['wave', 'jump', 'dance', 'celebrate', 'float', 'type']).optional(),
    });
    const data = schema.parse(req.body);

    const profRes = await query<{
      full_name: string;
      avatar_initials: string;
      headline: string;
      city: string;
      linkedin_url: string;
      portfolio_url: string;
      gender: string;
      avatar_id: string;
      avatar_motion: string;
      college_name: string | null;
      degree: string | null;
      candidate_type: string | null;
      skills: string[] | null;
    }>(
      `SELECT p.full_name, p.avatar_initials, p.headline, p.city, p.linkedin_url, p.portfolio_url,
              p.gender, p.avatar_id, p.avatar_motion,
              sp.college_name, sp.degree, sp.candidate_type, sp.skills
       FROM ks_profiles p
       LEFT JOIN ks_student_profiles sp ON sp.profile_id = p.id
       WHERE p.id = $1`,
      [req.actor!.id]
    );
    const p = profRes.rows[0];
    const displayName = data.displayName?.trim() || p?.full_name || req.actor!.fullName;
    const headline = data.headline?.trim() || p?.headline || `${data.tier} Builder`;
    const city = data.city?.trim() || p?.city || 'Hyderabad';
    const degree = data.degree?.trim() || p?.degree || '';
    const collegeName = data.collegeName?.trim() || p?.college_name || '';
    const candidateType = data.candidateType || (p?.candidate_type as any) || 'both';
    const linkedinUrl = data.linkedinUrl?.trim() || p?.linkedin_url || '';
    const portfolioUrl = data.portfolioUrl?.trim() || p?.portfolio_url || '';
    const skills = data.skills && data.skills.length > 0 ? data.skills : p?.skills || [];

    const spObj = (data.structured || {}) as Record<string, any>;
    const resolvedAvatar = matchAvatarsFromResume({
      name: displayName,
      gender: data.gender || p?.gender,
      skills,
      degree,
      headline,
      summary: typeof spObj.summary === 'string' ? spObj.summary : undefined,
      experience: Array.isArray(spObj.experience) ? spObj.experience : undefined,
      projects: Array.isArray(spObj.projects) ? spObj.projects : undefined,
      achievements: Array.isArray(spObj.achievements) ? spObj.achievements : undefined,
      certifications: Array.isArray(spObj.certifications) ? spObj.certifications : undefined,
      score: data.totalScore,
      preferredAvatarId: data.avatarId || p?.avatar_id || undefined,
      preferredMotion: data.avatarMotion || undefined,
    }).primary;
    const gender =
      data.gender && data.gender !== 'auto' && data.gender !== 'unspecified'
        ? data.gender
        : p?.gender && p.gender !== 'unspecified'
          ? p.gender
          : resolvedAvatar.inferredGender;
    const avatarId = data.avatarId || p?.avatar_id || resolvedAvatar.preset.id;
    const avatarMotion = data.avatarMotion || resolvedAvatar.motion;

    const upserted = await query(
      `INSERT INTO ks_leaderboard_entries (
         profile_id, display_name, avatar_initials, headline, city, candidate_type,
         degree, college_name, linkedin_url, portfolio_url, skills,
         total_score, tier, structured_profile, breakdown,
         gender, avatar_id, avatar_motion, is_public, updated_at
       ) VALUES (
         $1, $2, $3, $4, $5, $6,
         $7, $8, $9, $10, $11,
         $12, $13, $14::jsonb, $15::jsonb,
         $16, $17, $18, true, NOW()
       )
       ON CONFLICT (profile_id) DO UPDATE SET
         display_name = EXCLUDED.display_name,
         headline = EXCLUDED.headline,
         city = EXCLUDED.city,
         candidate_type = EXCLUDED.candidate_type,
         degree = EXCLUDED.degree,
         college_name = EXCLUDED.college_name,
         linkedin_url = EXCLUDED.linkedin_url,
         portfolio_url = EXCLUDED.portfolio_url,
         skills = EXCLUDED.skills,
         total_score = EXCLUDED.total_score,
         tier = EXCLUDED.tier,
         structured_profile = EXCLUDED.structured_profile,
         breakdown = EXCLUDED.breakdown,
         gender = EXCLUDED.gender,
         avatar_id = EXCLUDED.avatar_id,
         avatar_motion = EXCLUDED.avatar_motion,
         is_public = true,
         updated_at = NOW()
       RETURNING *`,
      [
        req.actor!.id,
        displayName,
        p?.avatar_initials || 'KS',
        headline,
        city,
        candidateType,
        degree,
        collegeName,
        linkedinUrl,
        portfolioUrl,
        skills,
        data.totalScore,
        data.tier,
        JSON.stringify(data.structured || {}),
        JSON.stringify(data.breakdown || []),
        gender,
        avatarId,
        avatarMotion,
      ]
    );

    // Sync avatar preference back onto profile as well
    await query(
      `UPDATE ks_profiles
       SET gender = $2, avatar_id = $3, avatar_motion = $4, updated_at = NOW()
       WHERE id = $1`,
      [req.actor!.id, gender, avatarId, avatarMotion]
    );

    // Also update student_profiles score if exists
    await query(
      `UPDATE ks_student_profiles
       SET resume_score = $2, resume_breakdown = $3::jsonb, updated_at = NOW()
       WHERE profile_id = $1`,
      [
        req.actor!.id,
        data.totalScore,
        JSON.stringify({
          totalScore: data.totalScore,
          tier: data.tier,
          breakdown: data.breakdown || [],
          structured: data.structured || {},
          suggestions: [],
          detectedKeywords: skills || [],
        }),
      ]
    );

    const rankRes = await query<{ rank: number }>(
      `SELECT rank FROM (
         SELECT profile_id, ROW_NUMBER() OVER (ORDER BY total_score DESC, updated_at DESC)::int AS rank
         FROM ks_leaderboard_entries WHERE is_public = true
       ) t WHERE profile_id = $1`,
      [req.actor!.id]
    );

    res.status(201).json({
      entry: upserted.rows[0],
      rank: rankRes.rows[0]?.rank ?? 1,
    });
  })
);

app.delete(
  '/v1/leaderboard/publish',
  requireAuth(),
  asyncHandler(async (req, res) => {
    await query(`DELETE FROM ks_leaderboard_entries WHERE profile_id = $1`, [req.actor!.id]);
    res.json({ unpublished: true });
  })
);

app.post(
  '/v1/leaderboard/:entryId/save',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const { note } = z.object({ note: z.string().max(300).optional().default('') }).parse(req.body || {});
    await query(
      `INSERT INTO ks_saved_leaderboard (saver_profile_id, entry_id, note)
       VALUES ($1, $2, $3)
       ON CONFLICT (saver_profile_id, entry_id) DO UPDATE SET note = EXCLUDED.note`,
      [req.actor!.id, req.params.entryId, note]
    );
    res.status(201).json({ saved: true, entryId: req.params.entryId });
  })
);

app.delete(
  '/v1/leaderboard/:entryId/save',
  requireAuth(),
  asyncHandler(async (req, res) => {
    await query(`DELETE FROM ks_saved_leaderboard WHERE saver_profile_id = $1 AND entry_id = $2`, [
      req.actor!.id,
      req.params.entryId,
    ]);
    res.json({ saved: false, entryId: req.params.entryId });
  })
);

// Student Profile GET / PUT
app.get(
  '/v1/student/profile',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const result = await query(
      `SELECT p.id, p.email, p.full_name, p.avatar_initials, p.avatar_url, p.auth_provider,
              p.headline, p.city, p.email_notifications, p.gender, p.avatar_id, p.avatar_motion,
              COALESCE(NULLIF(sp.linkedin_url, ''), p.linkedin_url) AS linkedin_url,
              COALESCE(NULLIF(sp.portfolio_url, ''), p.portfolio_url) AS portfolio_url,
              sp.candidate_type, sp.college_name, sp.degree, sp.graduation_year, sp.skills, sp.availability,
              sp.bio, sp.proof_cards, sp.resume_filename, sp.resume_size_bytes, sp.resume_mime_type,
              sp.resume_extracted_summary, sp.resume_score, sp.resume_breakdown,
              sp.voice_intro_data_url, sp.voice_intro_duration_sec,
              sp.resume_privacy, sp.campus_data_sharing, sp.updated_at
       FROM ks_profiles p
       LEFT JOIN ks_student_profiles sp ON sp.profile_id = p.id
       WHERE p.id = $1`,
      [req.actor!.id]
    );
    const row = result.rows[0];
    // Automation 9 & 10: Real-time Auto-Computed Badges, Profile Nudges & College Domain Cohort Check
    let autoBadges: string[] = [];
    let profileNudges: string[] = [];
    let autoMatchedCollege: string | null = null;

    if (row) {
      const appCountRes = await query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM ks_applications WHERE student_id = $1`,
        [req.actor!.id]
      );
      const lbRankRes = await query<{ rank: number }>(
        `SELECT rank::int FROM (
           SELECT profile_id, RANK() OVER (ORDER BY total_score DESC, updated_at ASC) AS rank
           FROM ks_leaderboard_entries WHERE is_public = true
         ) r WHERE profile_id = $1`,
        [req.actor!.id]
      );

      const score = Number(row.resume_score || 0);
      if (score >= 80) autoBadges.push('Resume Ready 80+');
      else if (score >= 60) autoBadges.push('Verified Resume');
      if (row.portfolio_url) autoBadges.push('Shipped Portfolio');
      if (row.linkedin_url) autoBadges.push('LinkedIn Verified');
      if (Array.isArray(row.skills) && row.skills.length >= 5) autoBadges.push('Multi-Stack Builder');
      if ((appCountRes.rows[0]?.cnt || 0) >= 1) autoBadges.push('Active Applicant');
      if (lbRankRes.rows[0]?.rank && lbRankRes.rows[0].rank <= 10) {
        autoBadges.push(`Top #${lbRankRes.rows[0].rank} Leaderboard`);
      }

      if (!row.resume_filename) profileNudges.push('Upload your resume to unlock instant role skill matching and Auto-Shortlist');
      if (!row.portfolio_url) profileNudges.push('Add your GitHub or live portfolio URL to stand out to founders');
      if (!row.linkedin_url) profileNudges.push('Link your LinkedIn profile for faster founder trust');
      if (!Array.isArray(row.skills) || row.skills.length < 3) profileNudges.push('Add at least 3 core skills to activate Top Match alerts');

      // Auto-match registered college cohort by email domain
      const emailDomain = String(row.email || '').split('@')[1]?.toLowerCase() || '';
      if (emailDomain && !['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com'].includes(emailDomain)) {
        const collegeRes = await query<{ id: string; name: string }>(
          `SELECT id, name FROM ks_organizations WHERE org_type = 'college' AND LOWER(domain) = $1 LIMIT 1`,
          [emailDomain]
        );
        if (collegeRes.rows[0]) {
          autoMatchedCollege = collegeRes.rows[0].name;
          autoBadges.push(`${collegeRes.rows[0].name} Verified Student`);
          if (!row.college_name) {
            await query(`UPDATE ks_student_profiles SET college_name = $2, updated_at = NOW() WHERE profile_id = $1`, [
              req.actor!.id,
              collegeRes.rows[0].name,
            ]);
            row.college_name = collegeRes.rows[0].name;
            await query(
              `INSERT INTO ks_automation_runs (organization_id, rule_key, summary, target_type, target_id, metadata)
               VALUES ($1, 'auto_cohort_enrolled', $2, 'profile', $3, $4::jsonb)`,
              [
                collegeRes.rows[0].id,
                `Auto-matched ${row.full_name} to ${collegeRes.rows[0].name} via domain @${emailDomain}`,
                req.actor!.id,
                JSON.stringify({ domain: emailDomain }),
              ]
            );
          }
        }
      }
    }

    res.json({
      profile: row,
      autoBadges,
      profileNudges,
      autoMatchedCollege,
      syncedAt: new Date().toISOString(),
    });
  })
);

app.put(
  '/v1/student/profile',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      fullName: z.string().min(2).max(120).optional(),
      headline: z.string().max(180).optional(),
      city: z.string().max(80).optional(),
      gender: z.enum(['female', 'male', 'neutral', 'auto', 'unspecified']).optional(),
      avatarId: z.string().max(40).optional(),
      avatarMotion: z.enum(['wave', 'jump', 'dance', 'celebrate', 'float', 'type']).optional(),
      emailNotifications: z.boolean().optional(),
      candidateType: z.enum(['internship', 'job', 'both']).optional(),
      linkedinUrl: z.string().max(300).optional(),
      portfolioUrl: z.string().max(300).optional(),
      collegeName: z.string().max(150).optional(),
      degree: z.string().max(100).optional(),
      graduationYear: z.number().int().min(2020).max(2035).optional(),
      skills: z.array(z.string().min(1).max(40)).max(25).optional(),
      availability: z.string().max(120).optional(),
      bio: z.string().max(1000).optional(),
      proofCards: z
        .array(
          z.object({
            id: z.string().optional(),
            title: z.string().min(2).max(140),
            url: z.string().url(),
            summary: z.string().max(400),
            tags: z.array(z.string()).max(8).default([]),
          })
        )
        .max(6)
        .optional(),
      resumeFilename: z.string().max(180).nullable().optional(),
      resumeSizeBytes: z.number().int().min(0).optional(),
      resumeMimeType: z.string().max(100).optional(),
      resumeExtractedText: z.string().max(12000).optional(),
      resumePrivacy: z.enum(['applied_only', 'verified_founders', 'private']).optional(),
      campusDataSharing: z.boolean().optional(),
    });

    const data = schema.parse(req.body);
    const computedScore = computeResumeScore({
      resumeFilename: data.resumeFilename || undefined,
      resumeSizeBytes: data.resumeSizeBytes,
      extractedText: data.resumeExtractedText,
      linkedinUrl: data.linkedinUrl,
      portfolioUrl: data.portfolioUrl,
      skills: data.skills,
      proofCardsCount: data.proofCards?.length || 0,
      collegeName: data.collegeName,
      availability: data.availability,
    });

    await withTransaction(async (client) => {
      await client.query(
        `UPDATE ks_profiles
         SET full_name = COALESCE($2, full_name),
             headline = COALESCE($3, headline),
             city = COALESCE($4, city),
             email_notifications = COALESCE($5, email_notifications),
             linkedin_url = COALESCE($6, linkedin_url),
             portfolio_url = COALESCE($7, portfolio_url),
             gender = COALESCE($8, gender),
             avatar_id = COALESCE($9, avatar_id),
             avatar_motion = COALESCE($10, avatar_motion),
             updated_at = NOW()
         WHERE id = $1`,
        [
          req.actor!.id,
          data.fullName ?? null,
          data.headline ?? null,
          data.city ?? null,
          data.emailNotifications ?? null,
          data.linkedinUrl ?? null,
          data.portfolioUrl ?? null,
          data.gender ?? null,
          data.avatarId ?? null,
          data.avatarMotion ?? null,
        ]
      );
      if (data.gender || data.avatarId || data.avatarMotion) {
        await client.query(
          `UPDATE ks_leaderboard_entries
           SET gender = COALESCE($2, gender),
               avatar_id = COALESCE($3, avatar_id),
               avatar_motion = COALESCE($4, avatar_motion),
               updated_at = NOW()
           WHERE profile_id = $1`,
          [req.actor!.id, data.gender ?? null, data.avatarId ?? null, data.avatarMotion ?? null]
        );
      }

      await client.query(
        `INSERT INTO ks_student_profiles (profile_id) VALUES ($1) ON CONFLICT (profile_id) DO NOTHING`,
        [req.actor!.id]
      );

      await client.query(
        `UPDATE ks_student_profiles
         SET college_name = COALESCE($2, college_name),
             degree = COALESCE($3, degree),
             graduation_year = COALESCE($4, graduation_year),
             skills = COALESCE($5, skills),
             availability = COALESCE($6, availability),
             bio = COALESCE($7, bio),
             proof_cards = COALESCE($8::jsonb, proof_cards),
             resume_filename = COALESCE($9, resume_filename),
             resume_privacy = COALESCE($10, resume_privacy),
             campus_data_sharing = COALESCE($11, campus_data_sharing),
             candidate_type = COALESCE($12, candidate_type),
             linkedin_url = COALESCE($13, linkedin_url),
             portfolio_url = COALESCE($14, portfolio_url),
             resume_size_bytes = COALESCE($15, resume_size_bytes),
             resume_mime_type = COALESCE($16, resume_mime_type),
             resume_extracted_summary = COALESCE($17, resume_extracted_summary),
             resume_score = $18,
             resume_breakdown = $19::jsonb,
             updated_at = NOW()
         WHERE profile_id = $1`,
        [
          req.actor!.id,
          data.collegeName ?? null,
          data.degree ?? null,
          data.graduationYear ?? null,
          data.skills ?? null,
          data.availability ?? null,
          data.bio ?? null,
          data.proofCards ? JSON.stringify(data.proofCards) : null,
          data.resumeFilename === undefined ? null : data.resumeFilename,
          data.resumePrivacy ?? null,
          data.campusDataSharing ?? null,
          data.candidateType ?? null,
          data.linkedinUrl ?? null,
          data.portfolioUrl ?? null,
          data.resumeSizeBytes ?? null,
          data.resumeMimeType ?? null,
          data.resumeExtractedText ? data.resumeExtractedText.slice(0, 600) : null,
          computedScore.totalScore,
          JSON.stringify(computedScore),
        ]
      );
    });

    const updated = await query(
      `SELECT p.id, p.email, p.full_name, p.avatar_initials, p.avatar_url, p.auth_provider,
              p.headline, p.city, p.email_notifications, p.gender, p.avatar_id, p.avatar_motion,
              sp.candidate_type, sp.linkedin_url, sp.portfolio_url,
              sp.college_name, sp.degree, sp.graduation_year, sp.skills, sp.availability,
              sp.bio, sp.proof_cards, sp.resume_filename, sp.resume_size_bytes, sp.resume_mime_type,
              sp.resume_extracted_summary, sp.resume_score, sp.resume_breakdown,
              sp.voice_intro_data_url, sp.voice_intro_duration_sec,
              sp.resume_privacy, sp.campus_data_sharing, sp.updated_at
       FROM ks_profiles p
       JOIN ks_student_profiles sp ON sp.profile_id = p.id
       WHERE p.id = $1`,
      [req.actor!.id]
    );
    res.json({ profile: updated.rows[0], score: computedScore, syncedAt: new Date().toISOString() });
  })
);

// Public Startup Profile
app.get(
  '/v1/startups/:slug',
  optionalAuth(),
  asyncHandler(async (req, res) => {
    const orgRes = await query(
      `SELECT id, slug, name, org_type, tagline, description, website_url, domain, city, team_size, stage,
              verification_status, verified_at, logo_data_url,
              (SELECT ROUND(AVG(EXTRACT(EPOCH FROM (a.first_founder_reply_at - a.created_at)) / 3600.0)::numeric, 1)
               FROM ks_applications a WHERE a.organization_id = ks_organizations.id AND a.first_founder_reply_at IS NOT NULL) AS avg_response_hours
       FROM ks_organizations
       WHERE slug = $1 AND org_type = 'startup'`,
      [req.params.slug]
    );
    if (orgRes.rows.length === 0) {
      throw new AppError(404, 'STARTUP_NOT_FOUND', 'Startup profile not found.');
    }
    const org = orgRes.rows[0];

    const foundersRes = await query(
      `SELECT p.id, p.full_name, p.headline, p.avatar_initials, m.role
       FROM ks_memberships m
       JOIN ks_profiles p ON p.id = m.profile_id
       WHERE m.organization_id = $1 AND m.status = 'active'`,
      [org.id]
    );

    const rolesRes = await query(
      `SELECT l.id, l.slug, l.title, l.stipend_paise, l.unpaid_disclosure, l.work_mode, l.city,
              l.duration_weeks, l.workload_hours_per_week, l.deadline_at, l.published_at,
              COALESCE(array_agg(ls.skill) FILTER (WHERE ls.skill IS NOT NULL), '{}') AS skills
       FROM ks_listings l
       LEFT JOIN ks_listing_skills ls ON ls.listing_id = l.id
       WHERE l.organization_id = $1 AND l.status = 'published'
       GROUP BY l.id
       ORDER BY l.published_at DESC`,
      [org.id]
    );

    const officeHoursRes = await query(
      `SELECT oh.id, oh.title, oh.topic, oh.scheduled_at, oh.duration_minutes, oh.capacity,
              p.full_name AS host_name,
              (SELECT COUNT(*)::int FROM ks_office_hour_rsvps r WHERE r.office_hour_id = oh.id) AS rsvp_count
       FROM ks_office_hours oh
       JOIN ks_profiles p ON p.id = oh.host_profile_id
       WHERE oh.organization_id = $1 AND oh.scheduled_at > NOW() - INTERVAL '1 day'
       ORDER BY oh.scheduled_at ASC`,
      [org.id]
    );

    res.json({
      startup: org,
      team: foundersRes.rows,
      roles: rolesRes.rows,
      officeHours: officeHoursRes.rows,
      syncedAt: new Date().toISOString(),
    });
  })
);

// Public Verified Startups & Founders List
app.get(
  '/v1/startups',
  asyncHandler(async (_req, res) => {
    const result = await query(
      `SELECT o.id, o.slug, o.name, o.tagline, o.description, o.website_url, o.logo_data_url,
              o.city, o.team_size, o.stage, o.verification_status,
              (SELECT COUNT(*)::int FROM ks_listings l WHERE l.organization_id = o.id AND l.status = 'published') AS open_roles,
              f.full_name AS founder_name,
              f.headline AS founder_headline,
              f.poster_bio AS founder_bio,
              f.linkedin_url AS founder_linkedin,
              f.avatar_id AS founder_avatar_id,
              f.gender AS founder_gender
       FROM ks_organizations o
       LEFT JOIN LATERAL (
         SELECT p.full_name, p.headline, p.poster_bio, p.linkedin_url, p.avatar_id, p.gender
         FROM ks_memberships m
         JOIN ks_profiles p ON p.id = m.profile_id
         WHERE m.organization_id = o.id AND m.status = 'active'
         ORDER BY CASE WHEN m.role = 'owner' THEN 0 ELSE 1 END, m.created_at ASC
         LIMIT 1
       ) f ON true
       WHERE o.org_type = 'startup' AND o.verification_status = 'verified'
       ORDER BY o.verified_at DESC NULLS LAST`
    );
    res.json({ startups: result.rows, syncedAt: new Date().toISOString() });
  })
);

// Founder Company Management
app.get(
  '/v1/founder/company',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const startupMem = req.actor!.memberships.find((m) => m.orgType === 'startup');
    if (!startupMem) {
      throw new AppError(403, 'NO_STARTUP_ORG', 'No active startup membership found for this account.');
    }

    const orgRes = await query(`SELECT * FROM ks_organizations WHERE id = $1`, [startupMem.organizationId]);
    const membersRes = await query(
      `SELECT m.id, m.role, m.permissions, m.status, m.created_at,
              p.id AS profile_id, p.email, p.full_name, p.headline, p.avatar_initials
       FROM ks_memberships m
       JOIN ks_profiles p ON p.id = m.profile_id
       WHERE m.organization_id = $1
       ORDER BY m.created_at ASC`,
      [startupMem.organizationId]
    );
    const invitesRes = await query(
      `SELECT id, email, role, invite_code, expires_at, accepted_at, created_at
       FROM ks_org_invitations
       WHERE organization_id = $1
       ORDER BY created_at DESC LIMIT 20`,
      [startupMem.organizationId]
    );
    const reviewsRes = await query(
      `SELECT id, status, decision_reason, reviewed_at, created_at
       FROM ks_verification_reviews
       WHERE target_type = 'organization' AND target_id = $1
       ORDER BY created_at DESC LIMIT 5`,
      [startupMem.organizationId]
    );

    const org = orgRes.rows[0];
    let verificationReport: CompanyVerificationReport | null = null;
    if (org?.verification_evidence && typeof org.verification_evidence === 'string' && org.verification_evidence.startsWith('{')) {
      try {
        verificationReport = JSON.parse(org.verification_evidence);
      } catch {
        verificationReport = null;
      }
    }

    res.json({
      company: org,
      verificationReport,
      members: membersRes.rows,
      invitations: invitesRes.rows,
      verificationHistory: reviewsRes.rows,
      syncedAt: new Date().toISOString(),
    });
  })
);

app.put(
  '/v1/founder/company',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const startupMem = req.actor!.memberships.find((m) => m.orgType === 'startup');
    if (!startupMem || !hasOrgAccess(req.actor!, startupMem.organizationId)) {
      throw new AppError(403, 'FORBIDDEN', 'Startup membership required.');
    }

    const schema = z.object({
      name: z.string().min(2).max(120).optional(),
      tagline: z.string().max(200).optional(),
      description: z.string().max(2000).optional(),
      websiteUrl: z.string().max(300).optional(),
      domain: z.string().max(120).optional(),
      city: z.string().max(80).optional(),
      teamSize: z.string().max(40).optional(),
      stage: z.string().max(40).optional(),
      logoDataUrl: z.string().max(2500000).optional(),
      verificationEvidence: z.string().max(600).optional(),
      requestVerification: z.boolean().optional(),
    });

    const data = schema.parse(req.body);
    await withTransaction(async (client) => {
      await client.query(
        `UPDATE ks_organizations
         SET name = COALESCE($2, name),
             tagline = COALESCE($3, tagline),
             description = COALESCE($4, description),
             website_url = COALESCE($5, website_url),
             domain = COALESCE($6, domain),
             city = COALESCE($7, city),
             team_size = COALESCE($8, team_size),
             stage = COALESCE($9, stage),
             verification_evidence = CASE WHEN $10 IS NOT NULL AND $10 != '' THEN $10 ELSE verification_evidence END,
             logo_data_url = CASE WHEN $11 IS NOT NULL AND $11 != '' THEN $11 ELSE logo_data_url END,
             updated_at = NOW()
         WHERE id = $1`,
        [
          startupMem.organizationId,
          data.name ?? null,
          data.tagline ?? null,
          data.description ?? null,
          data.websiteUrl ?? null,
          data.domain ?? null,
          data.city ?? null,
          data.teamSize ?? null,
          data.stage ?? null,
          data.verificationEvidence ?? null,
          data.logoDataUrl ?? null,
        ]
      );
    });

    let verification: any = null;
    if (data.requestVerification) {
      const prof = await query<{ linkedin_url: string }>(`SELECT linkedin_url FROM ks_profiles WHERE id = $1`, [
        req.actor!.id,
      ]);
      verification = await executeAutoVerifyOrganization({
        organizationId: startupMem.organizationId,
        actorId: req.actor!.id,
        actorEmail: req.actor!.email,
        actorName: req.actor!.fullName,
        linkedinUrl: prof.rows[0]?.linkedin_url || '',
      });
    }

    const updated = await query(`SELECT * FROM ks_organizations WHERE id = $1`, [startupMem.organizationId]);
    res.json({ company: updated.rows[0], verification, syncedAt: new Date().toISOString() });
  })
);

// Dedicated 1-Click Automated Company Background Check (Website + DNS + Public Web Search -> Auto-Approve + Email)
app.post(
  '/v1/founder/company/auto-verify',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const startupMem = req.actor!.memberships.find((m) => m.orgType === 'startup' || m.orgType === 'college');
    if (!startupMem || !hasOrgAccess(req.actor!, startupMem.organizationId)) {
      throw new AppError(403, 'FORBIDDEN', 'Organization membership required.');
    }
    const prof = await query<{ linkedin_url: string }>(`SELECT linkedin_url FROM ks_profiles WHERE id = $1`, [
      req.actor!.id,
    ]);
    const verification = await executeAutoVerifyOrganization({
      organizationId: startupMem.organizationId,
      actorId: req.actor!.id,
      actorEmail: req.actor!.email,
      actorName: req.actor!.fullName,
      linkedinUrl: prof.rows[0]?.linkedin_url || '',
    });
    const updated = await query(`SELECT * FROM ks_organizations WHERE id = $1`, [startupMem.organizationId]);
    res.json({ company: updated.rows[0], verification, syncedAt: new Date().toISOString() });
  })
);

app.post(
  '/v1/founder/company/invitations',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const startupMem = req.actor!.memberships.find((m) => m.orgType === 'startup');
    if (!startupMem || startupMem.role !== 'owner') {
      throw new AppError(403, 'OWNER_REQUIRED', 'Only company owners can invite team members.');
    }

    const { email, role } = z
      .object({
        email: z.string().email(),
        role: z.enum(['recruiter', 'reviewer']),
      })
      .parse(req.body);

    // Unlimited hiring team seats enabled — no pricing/plan seat restrictions!
    const inviteCode = `KS-INV-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const created = await query(
      `INSERT INTO ks_org_invitations (organization_id, email, role, invite_code, invited_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [startupMem.organizationId, email.toLowerCase(), role, inviteCode, req.actor!.id]
    );
    res.status(201).json({ invitation: created.rows[0] });
  })
);

// College / Campus Partner Overview
app.get(
  '/v1/campus/overview',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const collegeMem = req.actor!.memberships.find((m) => m.orgType === 'college');
    if (!collegeMem && !req.actor!.staffRole) {
      throw new AppError(403, 'CAMPUS_ACCESS_REQUIRED', 'College partner or staff access required.');
    }

    const orgId = collegeMem?.organizationId;
    const collegeRes = orgId
      ? await query(`SELECT * FROM ks_organizations WHERE id = $1`, [orgId])
      : await query(`SELECT * FROM ks_organizations WHERE org_type = 'college' LIMIT 1`);
    const college = collegeRes.rows[0];
    if (!college) {
      res.json({
        college: null,
        cohorts: [],
        approvedPartnerRoles: [],
        aggregatedOutcomes: { opted_in_students: 0, total_applications: 0, shortlisted_or_beyond: 0, offers_received: 0 },
        consentedStudentSummaries: [],
        syncedAt: new Date().toISOString(),
      });
      return;
    }

    const cohortsRes = await query(
      `SELECT * FROM ks_campus_cohorts WHERE college_org_id = $1 ORDER BY created_at DESC`,
      [college.id]
    );

    const approvedListingsRes = await query(
      `SELECT l.id, l.slug, l.title, l.stipend_paise, l.work_mode, l.city, o.name AS startup_name, o.verification_status
       FROM ks_listings l
       JOIN ks_organizations o ON o.id = l.organization_id
       WHERE l.status = 'published'
       ORDER BY l.published_at DESC LIMIT 20`
    );

    const outcomesRes = await query(
      `SELECT
         COUNT(DISTINCT sp.profile_id)::int AS opted_in_students,
         COUNT(a.id)::int AS total_applications,
         COUNT(a.id) FILTER (WHERE a.stage IN ('shortlisted', 'interview', 'offer', 'accepted'))::int AS shortlisted_or_beyond,
         COUNT(a.id) FILTER (WHERE a.stage IN ('offer', 'accepted'))::int AS offers_received
       FROM ks_student_profiles sp
       LEFT JOIN ks_applications a ON a.student_id = sp.profile_id
       WHERE sp.campus_data_sharing = true`
    );

    const sharedStudentsRes = await query(
      `SELECT p.full_name, sp.college_name, sp.graduation_year, sp.skills,
              COUNT(a.id)::int AS application_count,
              MAX(a.stage) AS latest_stage
       FROM ks_student_profiles sp
       JOIN ks_profiles p ON p.id = sp.profile_id
       LEFT JOIN ks_applications a ON a.student_id = sp.profile_id
       WHERE sp.campus_data_sharing = true
       GROUP BY p.id, sp.college_name, sp.graduation_year, sp.skills`
    );

    res.json({
      college,
      cohorts: cohortsRes.rows,
      approvedPartnerRoles: approvedListingsRes.rows,
      aggregatedOutcomes: outcomesRes.rows[0],
      consentedStudentSummaries: sharedStudentsRes.rows,
      syncedAt: new Date().toISOString(),
    });
  })
);

app.post(
  '/v1/campus/cohorts',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const collegeMem = req.actor!.memberships.find((m) => m.orgType === 'college');
    if (!collegeMem) {
      throw new AppError(403, 'CAMPUS_ACCESS_REQUIRED', 'College coordinator role required.');
    }
    const { name, graduationYear } = z
      .object({
        name: z.string().min(3).max(120),
        graduationYear: z.number().int().min(2025).max(2032),
      })
      .parse(req.body);

    const inviteCode = `CAMPUS-${graduationYear}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const created = await query(
      `INSERT INTO ks_campus_cohorts (college_org_id, name, graduation_year, invite_code)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [collegeMem.organizationId, name, graduationYear, inviteCode]
    );
    res.status(201).json({ cohort: created.rows[0] });
  })
);

// Feature #9: Save 30-Second Browser Voice Intro (Zero External APIs)
app.put(
  '/v1/student/voice-intro',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        voiceIntroDataUrl: z.string().max(4_000_000).default(''),
        durationSec: z.coerce.number().int().min(0).max(45).default(0),
      })
      .parse(req.body || {});

    await query(
      `INSERT INTO ks_student_profiles (profile_id, voice_intro_data_url, voice_intro_duration_sec)
       VALUES ($1, $2, $3)
       ON CONFLICT (profile_id) DO UPDATE
         SET voice_intro_data_url = EXCLUDED.voice_intro_data_url,
             voice_intro_duration_sec = EXCLUDED.voice_intro_duration_sec,
             updated_at = NOW()`,
      [req.actor!.id, body.voiceIntroDataUrl, body.durationSec]
    );
    res.json({
      saved: true,
      hasVoiceIntro: Boolean(body.voiceIntroDataUrl),
      durationSec: body.durationSec,
    });
  })
);

// Feature #10: Built-In Campus & Student Referral Tracking
app.get(
  '/v1/referrals/me',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const profRes = await query<{ referral_code: string | null; full_name: string }>(
      `SELECT referral_code, full_name FROM ks_profiles WHERE id = $1`,
      [req.actor!.id]
    );
    let code = profRes.rows[0]?.referral_code;
    if (!code) {
      const slug = (profRes.rows[0]?.full_name || 'KS')
        .replace(/[^a-zA-Z0-9]/g, '')
        .toUpperCase()
        .slice(0, 5) || 'KS';
      code = `KS-${slug}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      await query(`UPDATE ks_profiles SET referral_code = $2 WHERE id = $1`, [req.actor!.id, code]);
    }

    const refsRes = await query(
      `SELECT r.id, r.status, r.created_at,
              p.full_name AS referred_name, p.primary_role AS referred_role, p.city AS referred_city,
              (SELECT COUNT(*)::int FROM ks_applications a WHERE a.student_id = r.referred_profile_id) AS applications_count,
              (SELECT COUNT(*)::int FROM ks_applications a WHERE a.student_id = r.referred_profile_id AND a.stage = 'accepted') AS hires_count
       FROM ks_referrals r
       JOIN ks_profiles p ON p.id = r.referred_profile_id
       WHERE r.referrer_id = $1
       ORDER BY r.created_at DESC`,
      [req.actor!.id]
    );

    const referrals = refsRes.rows.map((r) => ({
      ...r,
      liveStatus: r.hires_count > 0 ? 'hired' : r.applications_count > 0 ? 'applied' : 'signed_up',
    }));

    res.json({
      referralCode: code,
      totalReferred: referrals.length,
      appliedCount: referrals.filter((r) => r.liveStatus === 'applied' || r.liveStatus === 'hired').length,
      hiredCount: referrals.filter((r) => r.liveStatus === 'hired').length,
      referrals,
      syncedAt: new Date().toISOString(),
    });
  })
);

app.post(
  '/v1/referrals/claim',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const { code } = z.object({ code: z.string().trim().min(3).max(40) }).parse(req.body || {});
    const referrerRes = await query<{ id: string; full_name: string }>(
      `SELECT id, full_name FROM ks_profiles WHERE UPPER(referral_code) = UPPER($1) LIMIT 1`,
      [code]
    );
    const referrer = referrerRes.rows[0];
    if (!referrer) {
      throw new AppError(404, 'INVALID_REFERRAL_CODE', 'Referral code not found.');
    }
    if (referrer.id === req.actor!.id) {
      throw new AppError(400, 'SELF_REFERRAL', 'You cannot claim your own referral code.');
    }

    const ins = await query(
      `INSERT INTO ks_referrals (referrer_id, referred_profile_id, referral_code, status)
       VALUES ($1, $2, $3, 'signed_up')
       ON CONFLICT (referred_profile_id) DO NOTHING
       RETURNING id`,
      [referrer.id, req.actor!.id, code.toUpperCase()]
    );
    if (ins.rows.length > 0) {
      await query(`UPDATE ks_profiles SET referred_by = $2 WHERE id = $1 AND referred_by IS NULL`, [
        req.actor!.id,
        referrer.id,
      ]);
    }
    res.status(201).json({ claimed: ins.rows.length > 0, referrerName: referrer.full_name });
  })
);

app.use(errorHandler);

if (!process.env.VERCEL && process.env.KS_EMBEDDED !== '1') {
  app.listen(ENV.IDENTITY_SERVICE_PORT, () => {
    console.log(`[identity-service] running on http://localhost:${ENV.IDENTITY_SERVICE_PORT}`);
  });
}

export default app;
