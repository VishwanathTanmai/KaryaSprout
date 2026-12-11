-- KaryaSprout Migration 006: Gender & Animated 3D Avatar Preferences
-- Stores user gender, selected 3D avatar preset (1..50), and preferred animation motion
-- across profiles and public leaderboard entries.

ALTER TABLE ks_profiles
  ADD COLUMN IF NOT EXISTS gender TEXT NOT NULL DEFAULT 'unspecified',
  ADD COLUMN IF NOT EXISTS avatar_id TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS avatar_motion TEXT NOT NULL DEFAULT 'wave';

ALTER TABLE ks_leaderboard_entries
  ADD COLUMN IF NOT EXISTS gender TEXT NOT NULL DEFAULT 'unspecified',
  ADD COLUMN IF NOT EXISTS avatar_id TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS avatar_motion TEXT NOT NULL DEFAULT 'wave';

