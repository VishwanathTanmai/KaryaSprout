import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import { ENV } from './env';
import { query } from './db';
import { AppError } from './errors';
import type { AuthenticatedActor, ActorMembership, PrimaryRole } from './types';

export interface SessionTokenPayload {
  sub: string;
  email: string;
  mfaVerified?: boolean;
}

declare global {
  namespace Express {
    interface Request {
      actor?: AuthenticatedActor;
    }
  }
}

export function signSessionToken(payload: SessionTokenPayload): string {
  return jwt.sign(payload, ENV.JWT_SECRET, { expiresIn: '7d' });
}

export function verifySessionToken(token: string): SessionTokenPayload {
  return jwt.verify(token, ENV.JWT_SECRET) as SessionTokenPayload;
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const parts = cookieHeader.split(';').map((p) => p.trim());
    for (const p of parts) {
      if (p.startsWith('ks_session=')) {
        return decodeURIComponent(p.slice('ks_session='.length));
      }
    }
  }
  if (typeof req.query.token === 'string' && req.query.token.length > 0) {
    return req.query.token;
  }
  return null;
}

/**
 * Resolves authoritative actor identity, memberships, and staff role directly from PostgreSQL.
 */
export async function resolveActorById(
  userId: string,
  tokenMfaVerified = false
): Promise<AuthenticatedActor | null> {
  const profileRes = await query<{
    id: string;
    email: string;
    full_name: string;
    primary_role: PrimaryRole;
    gender: string;
    avatar_id: string;
    avatar_motion: string;
    is_suspended: boolean;
  }>(
    `SELECT id, email, full_name, primary_role, gender, avatar_id, avatar_motion, is_suspended
     FROM ks_profiles
     WHERE id = $1`,
    [userId]
  );

  if (profileRes.rows.length === 0) return null;
  const p = profileRes.rows[0];
  if (p.is_suspended) {
    throw new AppError(403, 'ACCOUNT_SUSPENDED', 'This account has been suspended by moderation.');
  }

  const memRes = await query<{
    organization_id: string;
    org_name: string;
    org_slug: string;
    org_type: 'startup' | 'college';
    role: 'owner' | 'recruiter' | 'reviewer' | 'campus_coordinator';
    permissions: string[];
  }>(
    `SELECT m.organization_id, o.name AS org_name, o.slug AS org_slug, o.org_type, m.role, m.permissions
     FROM ks_memberships m
     JOIN ks_organizations o ON o.id = m.organization_id
     WHERE m.profile_id = $1 AND m.status = 'active'`,
    [userId]
  );

  const staffRes = await query<{
    scope: 'super_admin' | 'verification_reviewer' | 'trust_safety' | 'support';
    mfa_enabled: boolean;
  }>(
    `SELECT scope, mfa_enabled
     FROM ks_staff_roles
     WHERE profile_id = $1 AND is_active = true`,
    [userId]
  );

  const memberships: ActorMembership[] = memRes.rows.map((r) => ({
    organizationId: r.organization_id,
    organizationName: r.org_name,
    organizationSlug: r.org_slug,
    orgType: r.org_type,
    role: r.role,
    permissions: Array.isArray(r.permissions) ? r.permissions : [],
  }));

  const staffRole =
    staffRes.rows.length > 0
      ? {
          scope: staffRes.rows[0].scope,
          mfaVerified: tokenMfaVerified,
        }
      : null;

  return {
    id: p.id,
    email: p.email,
    fullName: p.full_name,
    primaryRole: p.primary_role,
    gender: p.gender || 'unspecified',
    avatarId: p.avatar_id || '',
    avatarMotion: p.avatar_motion || 'wave',
    mfaVerified: tokenMfaVerified,
    memberships,
    staffRole,
  };
}

export function optionalAuth() {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const token = extractBearerToken(req);
      if (!token) return next();
      const payload = verifySessionToken(token);
      const actor = await resolveActorById(payload.sub, Boolean(payload.mfaVerified));
      if (actor) req.actor = actor;
      next();
    } catch {
      next();
    }
  };
}

export function requireAuth() {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
      }
      let payload: SessionTokenPayload;
      try {
        payload = verifySessionToken(token);
      } catch {
        throw new AppError(401, 'INVALID_SESSION', 'Session token is invalid or expired.');
      }
      const actor = await resolveActorById(payload.sub, Boolean(payload.mfaVerified));
      if (!actor) {
        throw new AppError(401, 'ACTOR_NOT_FOUND', 'User account not found.');
      }
      req.actor = actor;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireStaff(allowedScopes?: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.actor?.staffRole) {
      return next(new AppError(403, 'STAFF_REQUIRED', 'Staff authorization is required.'));
    }
    if (!req.actor.staffRole.mfaVerified) {
      return next(
        new AppError(403, 'MFA_REQUIRED', 'Staff MFA verification is required for this action.')
      );
    }
    if (allowedScopes && !allowedScopes.includes(req.actor.staffRole.scope) && req.actor.staffRole.scope !== 'super_admin') {
      return next(
        new AppError(403, 'INSUFFICIENT_STAFF_SCOPE', 'Your staff role does not permit this action.')
      );
    }
    next();
  };
}

export function hasOrgAccess(
  actor: AuthenticatedActor,
  organizationId: string,
  requiredPermission?: string
): boolean {
  const mem = actor.memberships.find((m) => m.organizationId === organizationId);
  if (!mem) return false;
  if (!requiredPermission) return true;
  if (mem.role === 'owner' || mem.permissions.includes('*')) return true;
  return mem.permissions.includes(requiredPermission);
}

