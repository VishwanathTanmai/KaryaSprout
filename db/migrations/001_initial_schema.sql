-- KaryaSprout Initial Schema (v001)
-- Compatible with Supabase PostgreSQL 15+
-- Rupee amounts stored in integer paise. Timestamps stored in TIMESTAMPTZ (formatted in IST on UI).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Schema migration tracking
CREATE TABLE IF NOT EXISTS ks_schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 1. IDENTITY DOMAIN
-- ============================================================================

CREATE TABLE IF NOT EXISTS ks_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  primary_role TEXT NOT NULL CHECK (primary_role IN ('student', 'founder', 'staff', 'campus_admin')),
  avatar_initials TEXT NOT NULL DEFAULT 'KS',
  headline TEXT DEFAULT '',
  city TEXT DEFAULT 'Hyderabad',
  email_notifications BOOLEAN NOT NULL DEFAULT true,
  is_suspended BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ks_student_profiles (
  profile_id UUID PRIMARY KEY REFERENCES ks_profiles(id) ON DELETE CASCADE,
  college_name TEXT NOT NULL DEFAULT '',
  degree TEXT NOT NULL DEFAULT 'B.Tech',
  graduation_year INTEGER NOT NULL DEFAULT 2027,
  skills TEXT[] NOT NULL DEFAULT '{}',
  availability TEXT NOT NULL DEFAULT 'Immediate · 20 hrs/week',
  bio TEXT NOT NULL DEFAULT '',
  proof_cards JSONB NOT NULL DEFAULT '[]'::jsonb,
  resume_filename TEXT,
  resume_storage_key TEXT,
  resume_privacy TEXT NOT NULL DEFAULT 'applied_only' CHECK (resume_privacy IN ('applied_only', 'verified_founders', 'private')),
  campus_data_sharing BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ks_organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  org_type TEXT NOT NULL DEFAULT 'startup' CHECK (org_type IN ('startup', 'college')),
  tagline TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  website_url TEXT NOT NULL DEFAULT '',
  domain TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT 'Hyderabad',
  team_size TEXT NOT NULL DEFAULT '2–10',
  stage TEXT NOT NULL DEFAULT 'Seed',
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('unverified', 'pending', 'verified', 'changes_requested', 'suspended')),
  verification_evidence TEXT NOT NULL DEFAULT '',
  verified_at TIMESTAMPTZ,
  created_by UUID REFERENCES ks_profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ks_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES ks_organizations(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES ks_profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'recruiter', 'reviewer', 'campus_coordinator')),
  permissions TEXT[] NOT NULL DEFAULT ARRAY['listings:read', 'listings:write', 'pipeline:read', 'pipeline:write', 'messaging:write'],
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'invited', 'revoked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, profile_id)
);

CREATE TABLE IF NOT EXISTS ks_org_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES ks_organizations(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('recruiter', 'reviewer', 'campus_coordinator')),
  invite_code TEXT NOT NULL UNIQUE,
  invited_by UUID NOT NULL REFERENCES ks_profiles(id),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ks_staff_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL UNIQUE REFERENCES ks_profiles(id) ON DELETE CASCADE,
  scope TEXT NOT NULL CHECK (scope IN ('super_admin', 'verification_reviewer', 'trust_safety', 'support')),
  mfa_enabled BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  invited_by UUID REFERENCES ks_profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ks_otp_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  code TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ks_otp_email ON ks_otp_codes (email, created_at DESC);

-- ============================================================================
-- 2. LISTINGS DOMAIN
-- ============================================================================

CREATE TABLE IF NOT EXISTS ks_listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES ks_organizations(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES ks_profiles(id),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  mission TEXT NOT NULL,
  expected_deliverables TEXT NOT NULL,
  stipend_paise INTEGER NOT NULL DEFAULT 0 CHECK (stipend_paise >= 0),
  unpaid_disclosure TEXT DEFAULT '',
  work_mode TEXT NOT NULL CHECK (work_mode IN ('onsite', 'hybrid', 'remote')),
  city TEXT NOT NULL DEFAULT 'Hyderabad',
  duration_weeks INTEGER NOT NULL DEFAULT 12,
  workload_hours_per_week INTEGER NOT NULL DEFAULT 20,
  eligibility TEXT NOT NULL DEFAULT 'Open to all college students with relevant project work',
  prompt_question TEXT NOT NULL DEFAULT 'Share one shipped project or PR that shows how you would tackle this role.',
  starts_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '14 days'),
  deadline_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '45 days'),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending_review', 'published', 'changes_requested', 'paused', 'closed', 'suspended')),
  moderation_note TEXT DEFAULT '',
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ks_listings_status_created ON ks_listings (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ks_listings_org ON ks_listings (organization_id);

CREATE TABLE IF NOT EXISTS ks_listing_skills (
  listing_id UUID NOT NULL REFERENCES ks_listings(id) ON DELETE CASCADE,
  skill TEXT NOT NULL,
  PRIMARY KEY (listing_id, skill)
);

CREATE TABLE IF NOT EXISTS ks_verification_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type TEXT NOT NULL CHECK (target_type IN ('organization', 'listing')),
  target_id UUID NOT NULL,
  submitted_by UUID NOT NULL REFERENCES ks_profiles(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'changes_requested', 'rejected')),
  decision_reason TEXT DEFAULT '',
  checklist JSONB NOT NULL DEFAULT '{}'::jsonb,
  reviewed_by UUID REFERENCES ks_profiles(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ks_reviews_status ON ks_verification_reviews (status, created_at DESC);

CREATE TABLE IF NOT EXISTS ks_saved_listings (
  profile_id UUID NOT NULL REFERENCES ks_profiles(id) ON DELETE CASCADE,
  listing_id UUID NOT NULL REFERENCES ks_listings(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (profile_id, listing_id)
);

CREATE TABLE IF NOT EXISTS ks_office_hours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES ks_organizations(id) ON DELETE CASCADE,
  host_profile_id UUID NOT NULL REFERENCES ks_profiles(id),
  title TEXT NOT NULL,
  topic TEXT NOT NULL,
  scheduled_at TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 45,
  capacity INTEGER NOT NULL DEFAULT 25,
  meeting_note TEXT NOT NULL DEFAULT 'In-app Q&A link shared 15 minutes before start',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ks_office_hour_rsvps (
  office_hour_id UUID NOT NULL REFERENCES ks_office_hours(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES ks_profiles(id) ON DELETE CASCADE,
  question TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (office_hour_id, student_id)
);

-- ============================================================================
-- 3. HIRING DOMAIN
-- ============================================================================

CREATE TABLE IF NOT EXISTS ks_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES ks_listings(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES ks_organizations(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES ks_profiles(id) ON DELETE CASCADE,
  stage TEXT NOT NULL DEFAULT 'applied' CHECK (stage IN ('applied', 'shortlisted', 'interview', 'offer', 'accepted', 'declined', 'withdrawn', 'closed')),
  proof_title TEXT NOT NULL,
  proof_url TEXT NOT NULL,
  prompt_answer TEXT NOT NULL,
  shared_resume BOOLEAN NOT NULL DEFAULT false,
  version INTEGER NOT NULL DEFAULT 1,
  first_founder_reply_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (listing_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_ks_apps_student ON ks_applications (student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ks_apps_org ON ks_applications (organization_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_ks_apps_listing ON ks_applications (listing_id, stage);

CREATE TABLE IF NOT EXISTS ks_application_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES ks_applications(id) ON DELETE CASCADE,
  actor_id UUID NOT NULL REFERENCES ks_profiles(id),
  event_type TEXT NOT NULL,
  from_stage TEXT,
  to_stage TEXT,
  candidate_note TEXT NOT NULL DEFAULT '',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ks_app_events ON ks_application_events (application_id, created_at ASC);

CREATE TABLE IF NOT EXISTS ks_interviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES ks_applications(id) ON DELETE CASCADE,
  scheduled_by UUID NOT NULL REFERENCES ks_profiles(id),
  scheduled_at TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 30,
  mode TEXT NOT NULL DEFAULT 'video' CHECK (mode IN ('video', 'in_person', 'async_review')),
  location_or_link TEXT NOT NULL DEFAULT '',
  agenda TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ks_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL UNIQUE REFERENCES ks_applications(id) ON DELETE CASCADE,
  issued_by UUID NOT NULL REFERENCES ks_profiles(id),
  stipend_paise INTEGER NOT NULL DEFAULT 0,
  start_date DATE NOT NULL,
  duration_weeks INTEGER NOT NULL DEFAULT 12,
  expires_at TIMESTAMPTZ NOT NULL,
  terms_summary TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'expired', 'withdrawn')),
  responded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ks_private_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES ks_applications(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES ks_organizations(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES ks_profiles(id),
  body TEXT NOT NULL,
  scorecard JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ks_notes_app ON ks_private_notes (application_id, created_at DESC);

-- ============================================================================
-- 4. MESSAGING DOMAIN
-- ============================================================================

CREATE TABLE IF NOT EXISTS ks_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID UNIQUE REFERENCES ks_applications(id) ON DELETE CASCADE,
  listing_id UUID REFERENCES ks_listings(id) ON DELETE SET NULL,
  organization_id UUID NOT NULL REFERENCES ks_organizations(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES ks_profiles(id) ON DELETE CASCADE,
  subject TEXT NOT NULL DEFAULT '',
  is_blocked BOOLEAN NOT NULL DEFAULT false,
  blocked_by UUID REFERENCES ks_profiles(id),
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ks_conversation_members (
  conversation_id UUID NOT NULL REFERENCES ks_conversations(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES ks_profiles(id) ON DELETE CASCADE,
  member_role TEXT NOT NULL CHECK (member_role IN ('student', 'founder_team')),
  last_read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (conversation_id, profile_id)
);

CREATE TABLE IF NOT EXISTS ks_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES ks_conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES ks_profiles(id),
  body TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (sender_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_ks_messages_conv ON ks_messages (conversation_id, created_at ASC);

CREATE TABLE IF NOT EXISTS ks_receipts (
  message_id UUID NOT NULL REFERENCES ks_messages(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES ks_profiles(id) ON DELETE CASCADE,
  read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (message_id, profile_id)
);

-- ============================================================================
-- 5. OPERATIONS, BILLING, CAMPUS & OUTBOX DOMAIN
-- ============================================================================

CREATE TABLE IF NOT EXISTS ks_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES ks_profiles(id),
  target_type TEXT NOT NULL CHECK (target_type IN ('listing', 'organization', 'conversation', 'user')),
  target_id UUID NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('fee_requested', 'misleading_stipend', 'harassment', 'spam', 'fake_company', 'other')),
  details TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved', 'dismissed')),
  resolution_note TEXT DEFAULT '',
  resolved_by UUID REFERENCES ks_profiles(id),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ks_sanctions_appeals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type TEXT NOT NULL CHECK (target_type IN ('listing', 'organization', 'user')),
  target_id UUID NOT NULL,
  sanction_type TEXT NOT NULL CHECK (sanction_type IN ('warning', 'listing_suspended', 'org_suspended', 'account_suspended')),
  reason TEXT NOT NULL,
  issued_by UUID NOT NULL REFERENCES ks_profiles(id),
  appeal_text TEXT DEFAULT '',
  appeal_status TEXT NOT NULL DEFAULT 'none' CHECK (appeal_status IN ('none', 'submitted', 'upheld', 'overturned')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ks_audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID NOT NULL REFERENCES ks_profiles(id),
  target_type TEXT NOT NULL,
  target_id UUID NOT NULL,
  action TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ks_audit_created ON ks_audit_events (created_at DESC);

CREATE TABLE IF NOT EXISTS ks_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL UNIQUE REFERENCES ks_organizations(id) ON DELETE CASCADE,
  plan_tier TEXT NOT NULL DEFAULT 'starter' CHECK (plan_tier IN ('starter', 'growth', 'team', 'college_pilot')),
  price_paise INTEGER NOT NULL DEFAULT 0,
  max_active_roles INTEGER NOT NULL DEFAULT 1,
  max_seats INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'past_due', 'cancelled')),
  billing_cycle TEXT NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'semester')),
  renews_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
  provider TEXT NOT NULL DEFAULT 'razorpay',
  provider_event_id TEXT UNIQUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ks_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES ks_organizations(id) ON DELETE CASCADE,
  invoice_number TEXT NOT NULL UNIQUE,
  plan_tier TEXT NOT NULL,
  subtotal_paise INTEGER NOT NULL DEFAULT 0,
  gst_paise INTEGER NOT NULL DEFAULT 0,
  total_paise INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'paid' CHECK (status IN ('paid', 'pending', 'failed', 'refunded')),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ks_campus_cohorts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_org_id UUID NOT NULL REFERENCES ks_organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  graduation_year INTEGER NOT NULL,
  invite_code TEXT NOT NULL UNIQUE,
  verified_student_count INTEGER NOT NULL DEFAULT 0,
  approved_listing_ids UUID[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ks_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  channel TEXT NOT NULL,
  event_type TEXT NOT NULL,
  aggregate_type TEXT NOT NULL,
  aggregate_id UUID NOT NULL,
  recipient_ids UUID[] NOT NULL DEFAULT '{}',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ks_outbox_created ON ks_outbox (created_at DESC);

-- ============================================================================
-- 6. ROW-LEVEL SECURITY (RLS) ENFORCEMENT
-- ============================================================================

ALTER TABLE ks_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_staff_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_listing_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_verification_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_application_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_interviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_private_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_outbox ENABLE ROW LEVEL SECURITY;

-- Public read policies for approved/published listings & verified startups
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'public_read_published_listings') THEN
    CREATE POLICY public_read_published_listings ON ks_listings
      FOR SELECT USING (status = 'published');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'public_read_verified_orgs') THEN
    CREATE POLICY public_read_verified_orgs ON ks_organizations
      FOR SELECT USING (verification_status = 'verified');
  END IF;
END $$;

