-- CampusDrive Initial PostgreSQL Schema (Supabase Compatible)
-- Migration: 001_initial_schema.sql

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. USERS
-- ============================================================================
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL CHECK (char_length(trim(name)) >= 2),
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  avatar_color VARCHAR(20) NOT NULL DEFAULT '#1d36d8',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users (LOWER(email));

-- ============================================================================
-- 2. TENANTS (Club / Department Workspaces)
-- ============================================================================
CREATE TABLE IF NOT EXISTS tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL CHECK (char_length(trim(name)) >= 2),
  slug VARCHAR(140) NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  department VARCHAR(120) NOT NULL DEFAULT 'General',
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  quota_bytes BIGINT NOT NULL DEFAULT 15728640 CHECK (quota_bytes = 15728640),
  used_bytes BIGINT NOT NULL DEFAULT 0 CHECK (used_bytes >= 0 AND used_bytes <= quota_bytes),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tenants_owner_id ON tenants (owner_id);
CREATE INDEX IF NOT EXISTS idx_tenants_slug ON tenants (slug);

-- ============================================================================
-- 3. TENANT MEMBERS
-- ============================================================================
CREATE TABLE IF NOT EXISTS tenant_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_tenant_members_tenant_id ON tenant_members (tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_members_user_id ON tenant_members (user_id);

-- ============================================================================
-- 4. INVITATIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  code VARCHAR(32) NOT NULL UNIQUE,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ,
  max_uses INTEGER CHECK (max_uses IS NULL OR max_uses > 0),
  uses_count INTEGER NOT NULL DEFAULT 0 CHECK (uses_count >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invitations_tenant_id ON invitations (tenant_id);
CREATE INDEX IF NOT EXISTS idx_invitations_code ON invitations (UPPER(code));

-- ============================================================================
-- 5. FILES
-- ============================================================================
CREATE TABLE IF NOT EXISTS files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  normalized_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(120) NOT NULL,
  extension VARCHAR(16) NOT NULL CHECK (extension IN ('pdf', 'png', 'jpg', 'docx')),
  current_version_id UUID,
  current_size_bytes BIGINT NOT NULL DEFAULT 0 CHECK (current_size_bytes >= 0),
  total_size_bytes BIGINT NOT NULL DEFAULT 0 CHECK (total_size_bytes >= 0),
  latest_version_number INTEGER NOT NULL DEFAULT 0 CHECK (latest_version_number >= 0),
  version_count INTEGER NOT NULL DEFAULT 0 CHECK (version_count >= 0 AND version_count <= 3),
  download_count INTEGER NOT NULL DEFAULT 0 CHECK (download_count >= 0),
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ai_summary TEXT,
  ai_tags TEXT[] NOT NULL DEFAULT '{}',
  ai_status VARCHAR(20) NOT NULL DEFAULT 'not_applicable' CHECK (ai_status IN ('not_applicable', 'pending', 'completed', 'failed')),
  ai_provider VARCHAR(40),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, normalized_name)
);

CREATE INDEX IF NOT EXISTS idx_files_tenant_id ON files (tenant_id);
CREATE INDEX IF NOT EXISTS idx_files_tenant_created ON files (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_files_extension ON files (tenant_id, extension);

-- ============================================================================
-- 6. FILE VERSIONS (Max 3 retained per file, all versions count toward quota)
-- ============================================================================
CREATE TABLE IF NOT EXISTS file_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_id UUID NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL CHECK (version_number >= 1),
  storage_path TEXT NOT NULL UNIQUE,
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
  mime_type VARCHAR(120) NOT NULL,
  checksum_sha256 VARCHAR(64) NOT NULL,
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (file_id, version_number)
);

CREATE INDEX IF NOT EXISTS idx_file_versions_file_id ON file_versions (file_id, version_number DESC);
CREATE INDEX IF NOT EXISTS idx_file_versions_tenant_id ON file_versions (tenant_id);

-- Add FK from files.current_version_id -> file_versions.id (deferred so inserts work cleanly)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'fk_files_current_version'
  ) THEN
    ALTER TABLE files
      ADD CONSTRAINT fk_files_current_version
      FOREIGN KEY (current_version_id) REFERENCES file_versions(id) ON DELETE SET NULL;
  END IF;
END $$;

-- ============================================================================
-- 7. SHARE LINKS (10-minute expiry, SHA-256 hashed tokens only)
-- ============================================================================
CREATE TABLE IF NOT EXISTS share_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_id UUID NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  token_hash VARCHAR(64) NOT NULL UNIQUE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  access_count INTEGER NOT NULL DEFAULT 0 CHECK (access_count >= 0),
  last_accessed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_share_links_token_hash ON share_links (token_hash);
CREATE INDEX IF NOT EXISTS idx_share_links_tenant_id ON share_links (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_share_links_file_id ON share_links (file_id);

-- ============================================================================
-- 8. ACTIVITY LOGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  file_id UUID REFERENCES files(id) ON DELETE SET NULL,
  file_name VARCHAR(255),
  action VARCHAR(32) NOT NULL CHECK (action IN (
    'upload',
    'download',
    'share',
    'restore',
    'delete',
    'member_join',
    'member_remove',
    'role_update',
    'tenant_create',
    'invite_create',
    'share_revoke'
  )),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_tenant_created ON activity_logs (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_action ON activity_logs (tenant_id, action);

-- ============================================================================
-- 9. USAGE HISTORY (Storage Analytics Time-Series)
-- ============================================================================
CREATE TABLE IF NOT EXISTS usage_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  used_bytes BIGINT NOT NULL CHECK (used_bytes >= 0),
  file_count INTEGER NOT NULL DEFAULT 0 CHECK (file_count >= 0),
  version_count INTEGER NOT NULL DEFAULT 0 CHECK (version_count >= 0),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_usage_history_tenant_time ON usage_history (tenant_id, recorded_at DESC);

-- ============================================================================
-- UPDATED_AT TRIGGER HELPER
-- ============================================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_tenants_updated_at ON tenants;
CREATE TRIGGER trg_tenants_updated_at
  BEFORE UPDATE ON tenants FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_files_updated_at ON files;
CREATE TRIGGER trg_files_updated_at
  BEFORE UPDATE ON files FOR EACH ROW EXECUTE FUNCTION set_updated_at();
