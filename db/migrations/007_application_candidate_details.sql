-- KaryaSprout Migration 007: Rich Candidate Application Details (Full Name, Mobile, Experience, Core Skills, Resume)

ALTER TABLE ks_profiles
  ADD COLUMN IF NOT EXISTS mobile_number TEXT NOT NULL DEFAULT '';

ALTER TABLE ks_student_profiles
  ADD COLUMN IF NOT EXISTS experience_summary TEXT NOT NULL DEFAULT '';

ALTER TABLE ks_applications
  ADD COLUMN IF NOT EXISTS applicant_full_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS applicant_mobile TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS applicant_experience TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS applicant_skills TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS resume_filename TEXT DEFAULT '';

