-- CampusDrive Row-Level Security (RLS) Policies & Tenant Isolation
-- Migration: 002_rls_and_policies.sql
--
-- Defense-in-depth note:
-- The Express backend connects using the privileged PostgreSQL connection string
-- (or Supabase service role) and strictly enforces JWT + tenant_members checks
-- on every API route. Enabling RLS on all tables ensures that even if Supabase
-- PostgREST anon/authenticated keys are ever exposed or queried directly,
-- unauthorized cross-tenant reads and writes are DENIED by default.

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE files ENABLE ROW LEVEL SECURITY;
ALTER TABLE file_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE share_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_history ENABLE ROW LEVEL SECURITY;

-- Optional helper functions referencing app-level session variable `app.current_user_id`
-- (Can be set via `SET LOCAL app.current_user_id = '<uuid>';` for additional DB enforcement)
CREATE OR REPLACE FUNCTION app_current_user_id()
RETURNS UUID
SET search_path = public
AS $$
BEGIN
  RETURN NULLIF(current_setting('app.current_user_id', true), '')::uuid;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION app_is_tenant_member(target_tenant_id UUID)
RETURNS BOOLEAN
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM tenant_members tm
    WHERE tm.tenant_id = target_tenant_id
      AND tm.user_id = app_current_user_id()
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION app_is_tenant_owner(target_tenant_id UUID)
RETURNS BOOLEAN
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM tenant_members tm
    WHERE tm.tenant_id = target_tenant_id
      AND tm.user_id = app_current_user_id()
      AND tm.role = 'owner'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

REVOKE EXECUTE ON FUNCTION public.app_is_tenant_member(UUID) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.app_is_tenant_owner(UUID) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.app_current_user_id() FROM PUBLIC, anon, authenticated;

-- Users: users can only see/update their own profile
DROP POLICY IF EXISTS users_self_select ON users;
CREATE POLICY users_self_select ON users
  FOR SELECT USING (id = app_current_user_id());

DROP POLICY IF EXISTS users_self_update ON users;
CREATE POLICY users_self_update ON users
  FOR UPDATE USING (id = app_current_user_id());

-- Tenants: visible only to members; mutable only by owner
DROP POLICY IF EXISTS tenants_member_select ON tenants;
CREATE POLICY tenants_member_select ON tenants
  FOR SELECT USING (app_is_tenant_member(id));

DROP POLICY IF EXISTS tenants_owner_update ON tenants;
CREATE POLICY tenants_owner_update ON tenants
  FOR UPDATE USING (app_is_tenant_owner(id));

DROP POLICY IF EXISTS tenants_owner_delete ON tenants;
CREATE POLICY tenants_owner_delete ON tenants
  FOR DELETE USING (app_is_tenant_owner(id));

-- Tenant members: visible to members of the same tenant; managed by owner
DROP POLICY IF EXISTS tenant_members_select ON tenant_members;
CREATE POLICY tenant_members_select ON tenant_members
  FOR SELECT USING (app_is_tenant_member(tenant_id));

DROP POLICY IF EXISTS tenant_members_owner_manage ON tenant_members;
CREATE POLICY tenant_members_owner_manage ON tenant_members
  FOR ALL USING (app_is_tenant_owner(tenant_id));

-- Invitations: only tenant owners may read/create/manage invitations
DROP POLICY IF EXISTS invitations_owner_all ON invitations;
CREATE POLICY invitations_owner_all ON invitations
  FOR ALL USING (app_is_tenant_owner(tenant_id));

-- Files: members can view/insert/update/delete files in their own tenant only
DROP POLICY IF EXISTS files_member_select ON files;
CREATE POLICY files_member_select ON files
  FOR SELECT USING (app_is_tenant_member(tenant_id));

DROP POLICY IF EXISTS files_member_insert ON files;
CREATE POLICY files_member_insert ON files
  FOR INSERT WITH CHECK (app_is_tenant_member(tenant_id));

DROP POLICY IF EXISTS files_member_update ON files;
CREATE POLICY files_member_update ON files
  FOR UPDATE USING (app_is_tenant_member(tenant_id));

DROP POLICY IF EXISTS files_member_delete ON files;
CREATE POLICY files_member_delete ON files
  FOR DELETE USING (app_is_tenant_member(tenant_id));

-- File versions: strictly tenant-scoped
DROP POLICY IF EXISTS file_versions_member_all ON file_versions;
CREATE POLICY file_versions_member_all ON file_versions
  FOR ALL USING (app_is_tenant_member(tenant_id))
  WITH CHECK (app_is_tenant_member(tenant_id));

-- Share links: strictly tenant-scoped (public access goes through backend /s/:token)
DROP POLICY IF EXISTS share_links_member_all ON share_links;
CREATE POLICY share_links_member_all ON share_links
  FOR ALL USING (app_is_tenant_member(tenant_id))
  WITH CHECK (app_is_tenant_member(tenant_id));

-- Activity logs: readable by tenant members; immutable audit trail via app inserts
DROP POLICY IF EXISTS activity_logs_member_select ON activity_logs;
CREATE POLICY activity_logs_member_select ON activity_logs
  FOR SELECT USING (app_is_tenant_member(tenant_id));

DROP POLICY IF EXISTS activity_logs_member_insert ON activity_logs;
CREATE POLICY activity_logs_member_insert ON activity_logs
  FOR INSERT WITH CHECK (app_is_tenant_member(tenant_id));

-- Usage history: readable by tenant members
DROP POLICY IF EXISTS usage_history_member_select ON usage_history;
CREATE POLICY usage_history_member_select ON usage_history
  FOR SELECT USING (app_is_tenant_member(tenant_id));

-- Supabase Storage bucket setup (run in Supabase SQL Editor if desired)
-- Ensures bucket is PRIVATE (public = false) so files can only be fetched via signed URLs.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'campusdrive-files',
  'campusdrive-files',
  FALSE,
  15728640,
  ARRAY[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = 15728640;
