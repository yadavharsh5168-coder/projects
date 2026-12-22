# CampusDrive Database Schema Explanation

Migrations live in `database/migrations/`:
- `001_initial_schema.sql` — Tables, constraints, foreign keys, indexes, and `updated_at` triggers.
- `002_rls_and_policies.sql` — Row-Level Security (RLS) policies on all 9 tables + private Supabase Storage bucket SQL.

## Tables (9 Total)
1. **`users`** — Accounts with `bcrypt` password hash, normalized unique email, avatar color.
2. **`tenants`** — Club/department workspaces. Stores fixed `quota_bytes = 15728640` (15 MB) and CHECK constraint `used_bytes >= 0 AND used_bytes <= quota_bytes`.
3. **`tenant_members`** — Join table enforcing `role IN ('owner', 'member')` and `UNIQUE(tenant_id, user_id)`.
4. **`invitations`** — Unique invite codes (`CD-XXXX-XXXX`), optional expiry, usage counter, and `is_active` toggle.
5. **`files`** — Logical file records scoped by `UNIQUE(tenant_id, normalized_name)`. Stores current version pointer, version count (`0..3`), download count, and optional AI PDF intelligence (`ai_summary`, `ai_tags`, `ai_status`, `ai_provider`).
6. **`file_versions`** — Physical versioned objects stored in Supabase private storage. Every row counts toward tenant quota. Unique `storage_path` and `SHA-256` checksum.
7. **`share_links`** — Expiring 10-minute public download links storing ONLY `token_hash` (SHA-256), never raw tokens.
8. **`activity_logs`** — Immutable audit trail recording `upload`, `download`, `share`, `restore`, `delete`, `member_join`, `member_remove`, `role_update`, `tenant_create`, `invite_create`, `share_revoke`.
9. **`usage_history`** — Time-series snapshots of `used_bytes`, `file_count`, and `version_count` powering the Recharts storage analytics chart.

## Transaction & Concurrency Strategy
To eliminate quota race conditions during concurrent uploads:
1. Buffer uploads directly to a unique Supabase Storage object path (memory-only, zero local disk).
2. Begin a PostgreSQL transaction and execute `SELECT id, quota_bytes FROM tenants WHERE id = $1 FOR UPDATE`.
3. Sum `file_versions.size_bytes` for the tenant (all stored versions count).
4. Compute evicted bytes from oldest version(s) beyond `MAX_FILE_VERSIONS = 3`.
5. Reject with `HTTP 413` and delete the newly uploaded cloud object if `currentUsed - evicted + newSize > 15 MB`.
6. Commit DB changes, then remove pruned cloud object(s) from Supabase Storage.
