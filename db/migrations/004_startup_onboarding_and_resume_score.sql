-- KaryaSprout Migration 004: Rich Candidate/Admin Onboarding, LinkedIn, Portfolio, Resume Score & Jobs/Internships

ALTER TABLE ks_profiles
  ADD COLUMN IF NOT EXISTS linkedin_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS portfolio_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS poster_bio TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS poster_title TEXT DEFAULT '';

ALTER TABLE ks_student_profiles
  ADD COLUMN IF NOT EXISTS candidate_type TEXT NOT NULL DEFAULT 'both'
    CHECK (candidate_type IN ('internship', 'job', 'both')),
  ADD COLUMN IF NOT EXISTS linkedin_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS portfolio_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS resume_size_bytes INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS resume_mime_type TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS resume_extracted_summary TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS resume_score INTEGER NOT NULL DEFAULT 0 CHECK (resume_score >= 0 AND resume_score <= 100),
  ADD COLUMN IF NOT EXISTS resume_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE ks_listings
  ADD COLUMN IF NOT EXISTS opportunity_type TEXT NOT NULL DEFAULT 'internship'
    CHECK (opportunity_type IN ('internship', 'job'));

CREATE INDEX IF NOT EXISTS idx_ks_listings_opp_type ON ks_listings (opportunity_type, status);

