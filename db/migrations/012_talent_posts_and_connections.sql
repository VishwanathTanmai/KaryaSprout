-- Migration 012: Young Talent Posts Feed (12+ Emoji Reactions, Comments, Reposts, Share-to-Inbox & Direct Connect Requests)

CREATE TABLE IF NOT EXISTS ks_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID NOT NULL REFERENCES ks_profiles(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES ks_organizations(id) ON DELETE SET NULL,
  author_role TEXT NOT NULL DEFAULT 'student',
  category TEXT NOT NULL DEFAULT 'project_showcase',
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  project_url TEXT NOT NULL DEFAULT '',
  media_data_url TEXT NOT NULL DEFAULT '',
  tags TEXT[] NOT NULL DEFAULT '{}',
  repost_of_id UUID REFERENCES ks_posts(id) ON DELETE SET NULL,
  share_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ks_posts_created ON ks_posts (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ks_posts_author ON ks_posts (author_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ks_posts_repost ON ks_posts (repost_of_id);

CREATE TABLE IF NOT EXISTS ks_post_reactions (
  post_id UUID NOT NULL REFERENCES ks_posts(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES ks_profiles(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (post_id, profile_id, emoji)
);

CREATE INDEX IF NOT EXISTS idx_ks_post_reactions_post ON ks_post_reactions (post_id);

CREATE TABLE IF NOT EXISTS ks_post_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES ks_posts(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES ks_profiles(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ks_post_comments_post ON ks_post_comments (post_id, created_at ASC);

-- Allow direct post-connection conversations (peer-to-peer or admin-to-talent without requiring an application/org)
ALTER TABLE ks_conversations
  ALTER COLUMN organization_id DROP NOT NULL;

ALTER TABLE ks_conversations
  ADD COLUMN IF NOT EXISTS conversation_type TEXT NOT NULL DEFAULT 'application';

CREATE TABLE IF NOT EXISTS ks_connection_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL REFERENCES ks_profiles(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES ks_profiles(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES ks_organizations(id) ON DELETE SET NULL,
  post_id UUID REFERENCES ks_posts(id) ON DELETE SET NULL,
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  conversation_id UUID REFERENCES ks_conversations(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  responded_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_ks_conn_req_recipient ON ks_connection_requests (recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ks_conn_req_requester ON ks_connection_requests (requester_id, created_at DESC);

ALTER TABLE ks_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_post_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_post_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE ks_connection_requests ENABLE ROW LEVEL SECURITY;

