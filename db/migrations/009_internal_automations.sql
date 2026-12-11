-- Migration 009: Real-Time Internal Automations (Zero External APIs)
-- Adds configurable per-org automation rules, live automation execution audit log,
-- Office Hours waitlist queue, and idempotent reminder dispatch tracking.

CREATE TABLE IF NOT EXISTS ks_org_automations (
  organization_id UUID PRIMARY KEY REFERENCES ks_organizations(id) ON DELETE CASCADE,
  auto_shortlist_enabled BOOLEAN NOT NULL DEFAULT true,
  auto_shortlist_min_score INTEGER NOT NULL DEFAULT 75,
  auto_shortlist_min_skill_pct INTEGER NOT NULL DEFAULT 50,
  auto_welcome_enabled BOOLEAN NOT NULL DEFAULT true,
  auto_welcome_message TEXT NOT NULL DEFAULT 'Thanks for applying! Our team reviews proof-of-work portfolios directly and responds right here in your inbox.',
  auto_away_enabled BOOLEAN NOT NULL DEFAULT false,
  auto_away_message TEXT NOT NULL DEFAULT 'Thanks for reaching out! Our team is heads-down building right now and typically responds within 24 hours.',
  auto_close_on_offer_accept BOOLEAN NOT NULL DEFAULT false,
  auto_expire_offers BOOLEAN NOT NULL DEFAULT true,
  auto_reminders_enabled BOOLEAN NOT NULL DEFAULT true,
  auto_scam_shield_enabled BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ks_automation_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES ks_organizations(id) ON DELETE CASCADE,
  rule_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'executed',
  summary TEXT NOT NULL,
  target_type TEXT NOT NULL DEFAULT '',
  target_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ks_automation_runs_org ON ks_automation_runs (organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ks_automation_runs_created ON ks_automation_runs (created_at DESC);

CREATE TABLE IF NOT EXISTS ks_office_hour_waitlist (
  office_hour_id UUID NOT NULL REFERENCES ks_office_hours(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES ks_profiles(id) ON DELETE CASCADE,
  question TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (office_hour_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_ks_oh_waitlist_order ON ks_office_hour_waitlist (office_hour_id, created_at ASC);

CREATE TABLE IF NOT EXISTS ks_reminder_dispatches (
  reminder_key TEXT PRIMARY KEY,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE ks_org_automations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_automation_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_office_hour_waitlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_reminder_dispatches ENABLE ROW LEVEL SECURITY;

