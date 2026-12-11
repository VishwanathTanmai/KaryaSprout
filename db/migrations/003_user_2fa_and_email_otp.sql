-- KaryaSprout Migration 003: User Two-Factor Authentication (TOTP & Firebase Email Link)

ALTER TABLE ks_profiles
  ADD COLUMN IF NOT EXISTS totp_secret TEXT,
  ADD COLUMN IF NOT EXISTS two_factor_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS two_factor_method TEXT NOT NULL DEFAULT 'none'
    CHECK (two_factor_method IN ('none', 'totp', 'email_link', 'email_otp'));

