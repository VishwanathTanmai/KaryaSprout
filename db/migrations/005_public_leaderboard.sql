-- KaryaSprout Migration 005: Public Builder Leaderboard & Saved Leaderboards
-- Stores non-PII public builder profiles + 8-section resume scores (never exposes emails).

CREATE TABLE IF NOT EXISTS ks_leaderboard_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL UNIQUE REFERENCES ks_profiles(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  avatar_initials TEXT NOT NULL DEFAULT 'KS',
  headline TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT 'Hyderabad',
  candidate_type TEXT NOT NULL DEFAULT 'both' CHECK (candidate_type IN ('internship', 'job', 'both')),
  degree TEXT NOT NULL DEFAULT '',
  college_name TEXT NOT NULL DEFAULT '',
  linkedin_url TEXT NOT NULL DEFAULT '',
  portfolio_url TEXT NOT NULL DEFAULT '',
  skills TEXT[] NOT NULL DEFAULT '{}',
  total_score INTEGER NOT NULL DEFAULT 0 CHECK (total_score >= 0 AND total_score <= 100),
  tier TEXT NOT NULL DEFAULT 'Getting Started',
  structured_profile JSONB NOT NULL DEFAULT '{}'::jsonb,
  breakdown JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_public BOOLEAN NOT NULL DEFAULT true,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ks_leaderboard_rank ON ks_leaderboard_entries (is_public, total_score DESC, updated_at DESC);

CREATE TABLE IF NOT EXISTS ks_saved_leaderboard (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  saver_profile_id UUID NOT NULL REFERENCES ks_profiles(id) ON DELETE CASCADE,
  entry_id UUID NOT NULL REFERENCES ks_leaderboard_entries(id) ON DELETE CASCADE,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (saver_profile_id, entry_id)
);

CREATE INDEX IF NOT EXISTS idx_ks_saved_lb_saver ON ks_saved_leaderboard (saver_profile_id, created_at DESC);

ALTER TABLE ks_leaderboard_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_saved_leaderboard ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'public_read_leaderboard_entries') THEN
    CREATE POLICY public_read_leaderboard_entries ON ks_leaderboard_entries
      FOR SELECT USING (is_public = true);
  END IF;
END $$;

