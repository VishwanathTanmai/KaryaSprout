-- Migration 010: 10 Real-Time Zero-External-API Unique Platform Features
-- 1. Interview Slot Picker (ks_interview_slots)
-- 2. Reverse-Recruiting Talent Invites (ks_talent_invites)
-- 3. Live Timed Ship Tests (ks_listings columns + ks_ship_test_submissions)
-- 4. Side-by-Side Comparison & Team Voting (ks_application_votes)
-- 6. Digital Offer E-Signature & Audit Hash (ks_offers columns)
-- 8. Live Role Views & Funnel Analytics (ks_listings.views_count)
-- 9. 30-Sec Browser Voice Intro (ks_student_profiles + ks_applications columns)
-- 10. Campus & Student Referral Tracking (ks_profiles.referral_code + ks_referrals)

-- 1. Built-In Interview Slot Picker
CREATE TABLE IF NOT EXISTS ks_interview_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES ks_organizations(id) ON DELETE CASCADE,
  host_profile_id UUID NOT NULL REFERENCES ks_profiles(id) ON DELETE CASCADE,
  start_at TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 30,
  meeting_link TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  is_booked BOOLEAN NOT NULL DEFAULT false,
  booked_by_application_id UUID REFERENCES ks_applications(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ks_slots_org_start ON ks_interview_slots (organization_id, start_at ASC);

-- 2. Reverse-Recruiting Talent Radar Invites
CREATE TABLE IF NOT EXISTS ks_talent_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES ks_organizations(id) ON DELETE CASCADE,
  invited_by UUID NOT NULL REFERENCES ks_profiles(id) ON DELETE CASCADE,
  student_profile_id UUID NOT NULL REFERENCES ks_profiles(id) ON DELETE CASCADE,
  listing_id UUID REFERENCES ks_listings(id) ON DELETE SET NULL,
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  responded_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_ks_invites_student ON ks_talent_invites (student_profile_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ks_invites_org ON ks_talent_invites (organization_id, created_at DESC);

-- 3. Live Timed Ship Tests & 8. Views Counter on Listings
ALTER TABLE ks_listings
  ADD COLUMN IF NOT EXISTS ship_test_prompt TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS ship_test_minutes INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS views_count INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS ks_ship_test_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES ks_listings(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES ks_profiles(id) ON DELETE CASCADE,
  application_id UUID REFERENCES ks_applications(id) ON DELETE SET NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  answer_text TEXT NOT NULL DEFAULT '',
  demo_url TEXT NOT NULL DEFAULT '',
  elapsed_seconds INTEGER NOT NULL DEFAULT 0,
  UNIQUE (listing_id, student_id)
);

-- 4. Live Team Scorecard Voting
CREATE TABLE IF NOT EXISTS ks_application_votes (
  application_id UUID NOT NULL REFERENCES ks_applications(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES ks_organizations(id) ON DELETE CASCADE,
  voter_id UUID NOT NULL REFERENCES ks_profiles(id) ON DELETE CASCADE,
  vote TEXT NOT NULL CHECK (vote IN ('approve', 'maybe', 'pass')),
  stars INTEGER NOT NULL DEFAULT 4 CHECK (stars >= 1 AND stars <= 5),
  comment TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (application_id, voter_id)
);

-- 6. Digital Offer E-Signature & SHA-256 Audit Certificate
ALTER TABLE ks_offers
  ADD COLUMN IF NOT EXISTS signature_data_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS signature_typed_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS signed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS signature_hash TEXT NOT NULL DEFAULT '';

-- 9. 30-Second Browser Voice Intro
ALTER TABLE ks_student_profiles
  ADD COLUMN IF NOT EXISTS voice_intro_data_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS voice_intro_duration_sec INTEGER NOT NULL DEFAULT 0;

ALTER TABLE ks_applications
  ADD COLUMN IF NOT EXISTS voice_intro_data_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS voice_intro_duration_sec INTEGER NOT NULL DEFAULT 0;

-- 10. Built-In Referral Tracking
ALTER TABLE ks_profiles
  ADD COLUMN IF NOT EXISTS referral_code TEXT,
  ADD COLUMN IF NOT EXISTS referred_by UUID REFERENCES ks_profiles(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_ks_profiles_ref_code ON ks_profiles (referral_code) WHERE referral_code IS NOT NULL;

CREATE TABLE IF NOT EXISTS ks_referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID NOT NULL REFERENCES ks_profiles(id) ON DELETE CASCADE,
  referred_profile_id UUID NOT NULL UNIQUE REFERENCES ks_profiles(id) ON DELETE CASCADE,
  referral_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'signed_up' CHECK (status IN ('signed_up', 'applied', 'hired')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ks_referrals_referrer ON ks_referrals (referrer_id, created_at DESC);

ALTER TABLE ks_interview_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_talent_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_ship_test_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_application_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_referrals ENABLE ROW LEVEL SECURITY;

