const { AppError } = require('../utils/errors');
const { SHARE_LINK_EXPIRY_MS, SHARE_LINK_EXPIRY_MINUTES, ACTIVITY_ACTIONS } = require('../config/constants');
const { env } = require('../config/env');
const { generateShareToken, hashToken } = require('../utils/crypto');
const {
  assertValidUuid,
  requireMembership,
  getFileWithAccess,
  logActivity,
} = require('../services/tenantAccessService');

function createShareController({ db, storage }) {
  return {
    /**
     * POST /api/files/:id/share
     * Generates a cryptographically random share token expiring in EXACTLY 10 minutes.
     * Only the SHA-256 hash is stored in PostgreSQL.
     */
    async createShareLink(req, res) {
      const file = await getFileWithAccess(db, req.params.id, req.user.id);
      const rawToken = generateShareToken();
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + SHARE_LINK_EXPIRY_MS);

      const { rows } = await db.query(
        `INSERT INTO share_links (file_id, tenant_id, token_hash, created_by, expires_at)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, file_id, tenant_id, expires_at, created_at, access_count`,
        [file.id, file.tenant_id, tokenHash, req.user.id, expiresAt.toISOString()]
      );

      await logActivity(db, {
        tenantId: file.tenant_id,
        userId: req.user.id,
        fileId: file.id,
        fileName: file.name,
        action: ACTIVITY_ACTIONS.SHARE,
        metadata: {
          shareId: rows[0].id,
          expiresInMinutes: SHARE_LINK_EXPIRY_MINUTES,
          expiresAt: rows[0].expires_at,
        },
      });

      const baseUrl = env.publicBaseUrl || `${req.protocol}://${req.get('host')}`;
      const shareUrl = `${baseUrl}/s/${rawToken}`;

      res.status(201).json({
        share: {
          id: rows[0].id,
          fileId: file.id,
          fileName: file.name,
          shareUrl,
          expiresAt: rows[0].expires_at,
          expiresInMinutes: SHARE_LINK_EXPIRY_MINUTES,
          createdAt: rows[0].created_at,
          accessCount: rows[0].access_count,
        },
      });
    },

    async listTenantShares(req, res) {
      const tenantId = req.params.id;
      await requireMembership(db, tenantId, req.user.id);

      const { rows } = await db.query(
        `SELECT s.id, s.file_id, s.expires_at, s.revoked_at, s.access_count,
                s.last_accessed_at, s.created_at,
                f.name AS file_name, f.extension, f.current_size_bytes,
                u.name AS created_by_name
         FROM share_links s
         JOIN files f ON f.id = s.file_id
         LEFT JOIN users u ON u.id = s.created_by
         WHERE s.tenant_id = $1
         ORDER BY s.created_at DESC
         LIMIT 100`,
        [tenantId]
      );

      const now = Date.now();
      res.json({
        shares: rows.map((r) => {
          const isRevoked = Boolean(r.revoked_at);
          const isExpired = new Date(r.expires_at).getTime() <= now;
          return {
            id: r.id,
            fileId: r.file_id,
            fileName: r.file_name,
            extension: r.extension,
            sizeBytes: Number(r.current_size_bytes || 0),
            createdByName: r.created_by_name,
            expiresAt: r.expires_at,
            revokedAt: r.revoked_at,
            accessCount: r.access_count,
            lastAccessedAt: r.last_accessed_at,
            createdAt: r.created_at,
            status: isRevoked ? 'revoked' : isExpired ? 'expired' : 'active',
          };
        }),
      });
    },

    async revokeShareLink(req, res) {
      const shareId = assertValidUuid(req.params.shareId, 'share ID');
      const { rows } = await db.query(
        `SELECT s.id, s.tenant_id, s.file_id, s.created_by, f.name AS file_name
         FROM share_links s
         JOIN files f ON f.id = s.file_id
         WHERE s.id = $1`,
        [shareId]
      );

      if (rows.length === 0) {
        throw new AppError('Share link not found.', 404, 'SHARE_NOT_FOUND');
      }
      const share = rows[0];
      const membership = await requireMembership(db, share.tenant_id, req.user.id);

      if (membership.role !== 'owner' && share.created_by !== req.user.id) {
        throw new AppError('Only the link creator or workspace owner can revoke this link.', 403, 'FORBIDDEN');
      }

      await db.query(
        'UPDATE share_links SET revoked_at = NOW() WHERE id = $1 AND revoked_at IS NULL',
        [shareId]
      );

      await logActivity(db, {
        tenantId: share.tenant_id,
        userId: req.user.id,
        fileId: share.file_id,
        fileName: share.file_name,
        action: ACTIVITY_ACTIONS.SHARE_REVOKE,
        metadata: { shareId },
      });

      res.json({ message: 'Share link revoked.' });
    },

    /**
     * GET /s/:token
     * Public download route (NO login required).
     *  - Unknown token -> HTTP 404
     *  - Expired (>10 min) or revoked token -> HTTP 410 Gone
     *  - Valid token -> 302 redirect to short-lived private Supabase Storage signed URL
     */
    async accessPublicShare(req, res) {
      const rawToken = req.params.token;
      if (!rawToken || rawToken.length < 16) {
        throw new AppError('Share link is invalid.', 404, 'SHARE_NOT_FOUND');
      }

      const tokenHash = hashToken(rawToken);
      const { rows } = await db.query(
        `SELECT s.id, s.file_id, s.tenant_id, s.expires_at, s.revoked_at,
                f.name AS file_name, f.mime_type, f.current_version_id,
                fv.storage_path, fv.size_bytes
         FROM share_links s
         JOIN files f ON f.id = s.file_id
         JOIN file_versions fv ON fv.id = f.current_version_id
         WHERE s.token_hash = $1`,
        [tokenHash]
      );

      if (rows.length === 0) {
        return res.status(404).json({
          error: 'Share link not found or invalid.',
          code: 'SHARE_NOT_FOUND',
        });
      }

      const share = rows[0];
      if (share.revoked_at || new Date(share.expires_at).getTime() <= Date.now()) {
        return res.status(410).json({
          error: share.revoked_at
            ? 'This share link has been revoked by the workspace owner.'
            : 'This share link has expired (links are valid for 10 minutes).',
          code: share.revoked_at ? 'SHARE_REVOKED' : 'SHARE_EXPIRED',
          expiredAt: share.expires_at,
        });
      }

      const signedUrl = await storage.createSignedUrl(
        share.storage_path,
        60,
        { download: share.file_name }
      );

      await db.query(
        `UPDATE share_links
         SET access_count = access_count + 1, last_accessed_at = NOW()
         WHERE id = $1`,
        [share.id]
      );

      await db.query(
        'UPDATE files SET download_count = download_count + 1 WHERE id = $1',
        [share.file_id]
      );

      await logActivity(db, {
        tenantId: share.tenant_id,
        userId: null,
        fileId: share.file_id,
        fileName: share.file_name,
        action: ACTIVITY_ACTIONS.DOWNLOAD,
        metadata: { viaShareLink: true, shareId: share.id },
      });

      if (req.query.format === 'json') {
        return res.json({
          fileName: share.file_name,
          mimeType: share.mime_type,
          sizeBytes: Number(share.size_bytes),
          expiresAt: share.expires_at,
          downloadUrl: signedUrl,
        });
      }

      res.set('X-Content-Type-Options', 'nosniff');
      res.set('Cache-Control', 'no-store');
      return res.redirect(302, signedUrl);
    },
  };
}

module.exports = { createShareController };
