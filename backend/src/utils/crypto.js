const crypto = require('crypto');

function generateShareToken() {
  return crypto.randomBytes(32).toString('hex');
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

function generateInviteCode() {
  const raw = crypto.randomBytes(6).toString('base64url').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const padded = (raw + crypto.randomBytes(4).toString('hex').toUpperCase()).slice(0, 8);
  return `CD-${padded.slice(0, 4)}-${padded.slice(4, 8)}`;
}

function generateSlug(name) {
  const base = String(name || 'workspace')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'club'}-${suffix}`;
}

function buildStorageObjectPath(tenantId, fileId, versionNumber, extension) {
  const unique = crypto.randomBytes(8).toString('hex');
  return `tenants/${tenantId}/files/${fileId}/v${versionNumber}-${unique}.${extension}`;
}

module.exports = {
  generateShareToken,
  hashToken,
  generateInviteCode,
  generateSlug,
  buildStorageObjectPath,
};
