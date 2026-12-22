const { AppError } = require('../utils/errors');
const { ROLES } = require('../config/constants');
const { uuidSchema } = require('../validators/schemas');

function assertValidUuid(id, label = 'ID') {
  const parsed = uuidSchema.safeParse(id);
  if (!parsed.success) {
    throw new AppError(`Invalid ${label}.`, 400, 'INVALID_ID');
  }
  return parsed.data;
}

async function requireMembership(dbClient, tenantId, userId) {
  assertValidUuid(tenantId, 'workspace ID');
  const { rows } = await dbClient.query(
    `SELECT tm.id, tm.tenant_id, tm.user_id, tm.role, tm.joined_at,
            t.name AS tenant_name, t.slug, t.description, t.department,
            t.owner_id, t.quota_bytes, t.used_bytes, t.created_at, t.updated_at
     FROM tenant_members tm
     JOIN tenants t ON t.id = tm.tenant_id
     WHERE tm.tenant_id = $1 AND tm.user_id = $2`,
    [tenantId, userId]
  );

  if (rows.length === 0) {
    // Deliberately return 403/404 without leaking tenant metadata
    throw new AppError('Workspace not found or you do not have access.', 403, 'TENANT_ACCESS_DENIED');
  }
  return rows[0];
}

async function requireOwner(dbClient, tenantId, userId) {
  const membership = await requireMembership(dbClient, tenantId, userId);
  if (membership.role !== ROLES.OWNER) {
    throw new AppError('Only the workspace owner can perform this action.', 403, 'OWNER_REQUIRED');
  }
  return membership;
}

async function getFileWithAccess(dbClient, fileId, userId) {
  assertValidUuid(fileId, 'file ID');
  const { rows } = await dbClient.query(
    `SELECT f.*, tm.role AS user_role, t.quota_bytes, t.used_bytes, t.name AS tenant_name
     FROM files f
     JOIN tenant_members tm ON tm.tenant_id = f.tenant_id AND tm.user_id = $2
     JOIN tenants t ON t.id = f.tenant_id
     WHERE f.id = $1`,
    [fileId, userId]
  );

  if (rows.length === 0) {
    throw new AppError('File not found or access denied.', 404, 'FILE_NOT_FOUND');
  }
  return rows[0];
}

async function logActivity(dbClient, { tenantId, userId = null, fileId = null, fileName = null, action, metadata = {} }) {
  await dbClient.query(
    `INSERT INTO activity_logs (tenant_id, user_id, file_id, file_name, action, metadata)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
    [tenantId, userId, fileId, fileName, action, JSON.stringify(metadata)]
  );
}

async function recordUsageSnapshot(dbClient, tenantId, usedBytes) {
  const { rows } = await dbClient.query(
    `SELECT COUNT(DISTINCT f.id)::int AS file_count,
            COUNT(fv.id)::int AS version_count
     FROM files f
     LEFT JOIN file_versions fv ON fv.file_id = f.id
     WHERE f.tenant_id = $1`,
    [tenantId]
  );
  const fileCount = rows[0]?.file_count || 0;
  const versionCount = rows[0]?.version_count || 0;

  await dbClient.query(
    `INSERT INTO usage_history (tenant_id, used_bytes, file_count, version_count)
     VALUES ($1, $2, $3, $4)`,
    [tenantId, usedBytes, fileCount, versionCount]
  );
}

module.exports = {
  assertValidUuid,
  requireMembership,
  requireOwner,
  getFileWithAccess,
  logActivity,
  recordUsageSnapshot,
};
