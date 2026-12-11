export type PrimaryRole = 'student' | 'founder' | 'staff' | 'campus_admin';

export type ApplicationStage =
  | 'applied'
  | 'shortlisted'
  | 'interview'
  | 'offer'
  | 'accepted'
  | 'declined'
  | 'withdrawn'
  | 'closed';

export type ListingStatus =
  | 'draft'
  | 'pending_review'
  | 'published'
  | 'changes_requested'
  | 'paused'
  | 'closed'
  | 'suspended';

export type WorkMode = 'onsite' | 'hybrid' | 'remote';

export type PlanTier = 'starter' | 'growth' | 'team' | 'college_pilot';

export interface ActorMembership {
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  orgType: 'startup' | 'college';
  role: 'owner' | 'recruiter' | 'reviewer' | 'campus_coordinator';
  permissions: string[];
}

export interface ActorStaffRole {
  scope: 'super_admin' | 'verification_reviewer' | 'trust_safety' | 'support';
  mfaVerified: boolean;
}

export interface AuthenticatedActor {
  id: string;
  email: string;
  fullName: string;
  primaryRole: PrimaryRole;
  gender?: string;
  avatarId?: string;
  avatarMotion?: string;
  mfaVerified: boolean;
  memberships: ActorMembership[];
  staffRole: ActorStaffRole | null;
}

export interface ProofCard {
  id?: string;
  title: string;
  url: string;
  summary: string;
  tags: string[];
}

