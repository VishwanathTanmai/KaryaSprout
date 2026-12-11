-- Migration 011: Full Resume & Profile Sharing on Invite-to-Apply + Direct Applications

ALTER TABLE ks_student_profiles
  ADD COLUMN IF NOT EXISTS resume_data_url TEXT NOT NULL DEFAULT '';

ALTER TABLE ks_applications
  ADD COLUMN IF NOT EXISTS resume_data_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'direct';

ALTER TABLE ks_applications
  ALTER COLUMN listing_id DROP NOT NULL;

ALTER TABLE ks_talent_invites
  ADD COLUMN IF NOT EXISTS application_id UUID REFERENCES ks_applications(id) ON DELETE SET NULL;

