-- KaryaSprout Migration 002: Google & Firebase Identity Sync in Supabase PostgreSQL
-- Links Google Sign-In and Email/Password identities directly to Supabase ks_profiles & ks_auth_identities.

ALTER TABLE ks_profiles
  ADD COLUMN IF NOT EXISTS firebase_uid TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS auth_provider TEXT NOT NULL DEFAULT 'password',
  ADD COLUMN IF NOT EXISTS avatar_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;

ALTER TABLE ks_staff_roles
  ADD COLUMN IF NOT EXISTS mfa_secret TEXT;

CREATE TABLE IF NOT EXISTS ks_auth_identities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES ks_profiles(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  provider_uid TEXT NOT NULL,
  email TEXT NOT NULL,
  display_name TEXT DEFAULT '',
  avatar_url TEXT DEFAULT '',
  email_verified BOOLEAN NOT NULL DEFAULT false,
  last_sign_in_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider, provider_uid)
);

CREATE INDEX IF NOT EXISTS idx_ks_auth_identities_profile ON ks_auth_identities (profile_id);
ALTER TABLE ks_auth_identities ENABLE ROW LEVEL SECURITY;

