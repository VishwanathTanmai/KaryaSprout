-- KaryaSprout Migration 008: Company Logo & Branded / Uploaded Offer Letters

ALTER TABLE ks_organizations
  ADD COLUMN IF NOT EXISTS logo_data_url TEXT NOT NULL DEFAULT '';

ALTER TABLE ks_offers
  ADD COLUMN IF NOT EXISTS offer_mode TEXT NOT NULL DEFAULT 'generated' CHECK (offer_mode IN ('generated', 'uploaded')),
  ADD COLUMN IF NOT EXISTS offer_letter_filename TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS offer_letter_data_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS offer_letter_html TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS company_logo_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS signatory_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS signatory_title TEXT NOT NULL DEFAULT '';

