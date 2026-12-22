const crypto = require('crypto');
const { AppError } = require('../utils/errors');
const {
  TENANT_STORAGE_QUOTA_BYTES,
  MAX_FILE_VERSIONS,
  ACTIVITY_ACTIONS,
} = require('../config/constants');
const { validateUploadedFile } = require('../utils/fileValidator');
const { buildStorageObjectPath } = require('../utils/crypto');
const {
  assertValidUuid,
  requireMembership,
  getFileWithAccess,
  logActivity,
  recordUsageSnapshot,
} = require('../services/tenantAccessService');
const { processPdfIntelligence } = require('../services/aiService');

function formatFile(row) {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    name: row.name,
    mimeType: row.mime_type,
    extension: row.extension,
    currentVersionId: row.current_version_id,
    currentSizeBytes: Number(row.current_size_bytes || 0),
    totalSizeBytes: Number(row.total_size_bytes || 0),
    latestVersionNumber: Number(row.latest_version_number || 0),
    versionCount: Number(row.version_count || 0),
    downloadCount: Number(row.download_count || 0),
    uploadedBy: row.uploaded_by,
    uploaderName: row.uploader_name || null,
    aiSummary: row.ai_summary || null,
    aiTags: Array.isArray(row.ai_tags) ? row.ai_tags : [],
    aiStatus: row.ai_status || 'not_applicable',
    aiProvider: row.ai_provider || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildQuotaPayload(quotaBytes, usedBytes) {
  const q = Number(quotaBytes || TENANT_STORAGE_QUOTA_BYTES);
  const u = Number(usedBytes || 0);
  const r = Math.max(0, q - u);
  return {
    quotaBytes: q,
    usedBytes: u,
    remainingBytes: r,
    usagePercent: Math.min(100, Number(((u / q) * 100).toFixed(2))),
  };
}

const SORT_COLUMNS = {
  name: 'f.name',
  size: 'f.current_size_bytes',
  type: 'f.extension',
  updatedAt: 'f.updated_at',
  createdAt: 'f.created_at',
  downloads: 'f.download_count',
  versions: 'f.version_count',
};

function createFileController({ db, storage, enableAi = true }) {
  return {
    /**
     * POST /api/files
     * Uploads a file to Supabase Storage (memory-only buffer -> private bucket).
     * Atomically enforces:
     *  - Strict tenant membership
     *  - File extension, MIME, and magic-byte validation
     *  - Row-locked 15 MB tenant quota (prevents concurrent upload race conditions)
     *  - Automatic 3-version history limit (prunes oldest DB rows + storage objects)
     *  - Non-blocking AI PDF intelligence extraction
     */
    async uploadFile(req, res) {
      const tenantId = assertValidUuid(req.body?.tenantId, 'workspace ID');
      await requireMembership(db, tenantId, req.user.id);

      const meta = validateUploadedFile(req.file);
      const tempFileId = crypto.randomUUID();
      const provisionalVersion = 1;
      const objectPath = buildStorageObjectPath(
        tenantId,
        tempFileId,
        Date.now() + '-' + provisionalVersion,
        meta.extension
      );

      // 1. Upload buffer directly to Supabase private storage (NEVER local disk)
      await storage.uploadBuffer(objectPath, req.file.buffer, meta.mimeType);

      let prunedPaths = [];
      let txResult;

      try {
        // 2. Serialize quota & versioning inside a PostgreSQL transaction
        //    locking the tenant row via FOR UPDATE to prevent concurrent race conditions.
        txResult = await db.withTransaction(async (client) => {
          const tenantLock = await client.query(
            'SELECT id, quota_bytes, used_bytes FROM tenants WHERE id = $1 FOR UPDATE',
            [tenantId]
          );
          if (tenantLock.rows.length === 0) {
            throw new AppError('Workspace not found.', 404, 'TENANT_NOT_FOUND');
          }
          const quotaBytes = Number(tenantLock.rows[0].quota_bytes);

          // Actual used space across EVERY stored version in this tenant
          const usageRes = await client.query(
            'SELECT COALESCE(SUM(size_bytes), 0)::bigint AS total_used FROM file_versions WHERE tenant_id = $1',
            [tenantId]
          );
          const currentUsedBytes = Number(usageRes.rows[0].total_used);

          // Check if file with same normalized name already exists in tenant
          const existingRes = await client.query(
            'SELECT * FROM files WHERE tenant_id = $1 AND normalized_name = $2 FOR UPDATE',
            [tenantId, meta.normalizedName]
          );
          const existingFile = existingRes.rows[0] || null;

          let versionsToPrune = [];
          let evictedBytes = 0;

          if (existingFile) {
            const verRes = await client.query(
              `SELECT id, version_number, storage_path, size_bytes
               FROM file_versions
               WHERE file_id = $1
               ORDER BY version_number DESC`,
              [existingFile.id]
            );
            const existingVersions = verRes.rows;
            // Retain latest (MAX_FILE_VERSIONS - 1) existing versions + 1 new = MAX_FILE_VERSIONS
            if (existingVersions.length >= MAX_FILE_VERSIONS) {
              versionsToPrune = existingVersions.slice(MAX_FILE_VERSIONS - 1);
              evictedBytes = versionsToPrune.reduce((sum, v) => sum + Number(v.size_bytes), 0);
            }
          }

          const projectedUsedBytes = currentUsedBytes - evictedBytes + meta.sizeBytes;
          if (projectedUsedBytes > quotaBytes) {
            throw new AppError(
              `Storage quota exceeded. Uploading this file requires ${(meta.sizeBytes / (1024 * 1024)).toFixed(2)} MB, but only ${((quotaBytes - currentUsedBytes + evictedBytes) / (1024 * 1024)).toFixed(2)} MB is available of the 15 MB limit.`,
              413,
              'QUOTA_EXCEEDED',
              buildQuotaPayload(quotaBytes, currentUsedBytes)
            );
          }

          let fileRow;
          let nextVersionNumber;
          const isPdf = meta.extension === 'pdf';

          if (existingFile) {
            fileRow = existingFile;
            nextVersionNumber = Number(existingFile.latest_version_number) + 1;
          } else {
            nextVersionNumber = 1;
            const insertFile = await client.query(
              `INSERT INTO files (
                 id, tenant_id, name, normalized_name, mime_type, extension,
                 current_size_bytes, total_size_bytes, latest_version_number, version_count,
                 uploaded_by, ai_status
               ) VALUES ($1, $2, $3, $4, $5, $6, $7, $7, 0, 0, $8, $9)
               RETURNING *`,
              [
                tempFileId,
                tenantId,
                meta.sanitizedName,
                meta.normalizedName,
                meta.mimeType,
                meta.extension,
                meta.sizeBytes,
                req.user.id,
                isPdf ? 'pending' : 'not_applicable',
              ]
            );
            fileRow = insertFile.rows[0];
          }

          // Insert new version row
          const versionInsert = await client.query(
            `INSERT INTO file_versions (
               file_id, tenant_id, version_number, storage_path, size_bytes,
               mime_type, checksum_sha256, uploaded_by
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING *`,
            [
              fileRow.id,
              tenantId,
              nextVersionNumber,
              objectPath,
              meta.sizeBytes,
              meta.mimeType,
              meta.checksum,
              req.user.id,
            ]
          );
          const newVersion = versionInsert.rows[0];

          // Prune oldest versions beyond MAX_FILE_VERSIONS (3)
          if (versionsToPrune.length > 0) {
            const pruneIds = versionsToPrune.map((v) => v.id);
            await client.query(
              'DELETE FROM file_versions WHERE id = ANY($1::uuid[])',
              [pruneIds]
            );
            prunedPaths = versionsToPrune.map((v) => v.storage_path);
          }

          // Recompute file version stats accurately
          const fileStatsRes = await client.query(
            `SELECT COUNT(*)::int AS version_count,
                    COALESCE(SUM(size_bytes), 0)::bigint AS total_size
             FROM file_versions WHERE file_id = $1`,
            [fileRow.id]
          );
          const updatedFileRes = await client.query(
            `UPDATE files
             SET name = $2,
                 mime_type = $3,
                 current_version_id = $4,
                 current_size_bytes = $5,
                 total_size_bytes = $6,
                 latest_version_number = $7,
                 version_count = $8,
                 uploaded_by = $9,
                 ai_status = $10,
                 ai_summary = CASE WHEN $11 THEN NULL ELSE ai_summary END,
                 ai_tags = CASE WHEN $11 THEN '{}' ELSE ai_tags END
             WHERE id = $1
             RETURNING *`,
            [
              fileRow.id,
              meta.sanitizedName,
              meta.mimeType,
              newVersion.id,
              meta.sizeBytes,
              Number(fileStatsRes.rows[0].total_size),
              nextVersionNumber,
              fileStatsRes.rows[0].version_count,
              req.user.id,
              isPdf ? 'pending' : 'not_applicable',
              Boolean(existingFile && isPdf),
            ]
          );

          // Recompute & persist exact tenant usage
          const newTotalRes = await client.query(
            'SELECT COALESCE(SUM(size_bytes), 0)::bigint AS total_used FROM file_versions WHERE tenant_id = $1',
            [tenantId]
          );
          const newTenantUsedBytes = Number(newTotalRes.rows[0].total_used);

          await client.query(
            'UPDATE tenants SET used_bytes = $2 WHERE id = $1',
            [tenantId, newTenantUsedBytes]
          );

          await logActivity(client, {
            tenantId,
            userId: req.user.id,
            fileId: fileRow.id,
            fileName: meta.sanitizedName,
            action: ACTIVITY_ACTIONS.UPLOAD,
            metadata: {
              versionNumber: nextVersionNumber,
              sizeBytes: meta.sizeBytes,
              isNewVersion: Boolean(existingFile),
              prunedVersions: versionsToPrune.map((v) => v.version_number),
            },
          });

          await recordUsageSnapshot(client, tenantId, newTenantUsedBytes);

          return {
            file: updatedFileRes.rows[0],
            version: newVersion,
            isNewVersion: Boolean(existingFile),
            prunedVersionNumbers: versionsToPrune.map((v) => v.version_number),
            quota: buildQuotaPayload(quotaBytes, newTenantUsedBytes),
          };
        });
      } catch (err) {
        // Transaction rolled back -> immediately clean up the newly uploaded cloud object
        await storage.deleteObjects([objectPath]);
        throw err;
      }

      // 3. Delete pruned old version objects from Supabase Storage AFTER commit
      if (prunedPaths.length > 0) {
        await storage.deleteObjects(prunedPaths);
      }

      // 4. Fire-and-forget AI PDF intelligence (non-blocking)
      if (enableAi && meta.extension === 'pdf') {
        const bufferCopy = Buffer.from(req.file.buffer);
        const fileId = txResult.file.id;
        const filename = txResult.file.name;
        setImmediate(() => {
          processPdfIntelligence({ db, fileId, buffer: bufferCopy, filename });
        });
      }

      res.status(201).json({
        file: formatFile({ ...txResult.file, uploader_name: req.user.name }),
        version: {
          id: txResult.version.id,
          versionNumber: txResult.version.version_number,
          sizeBytes: Number(txResult.version.size_bytes),
          checksumSha256: txResult.version.checksum_sha256,
          createdAt: txResult.version.created_at,
        },
        isNewVersion: txResult.isNewVersion,
        prunedVersions: txResult.prunedVersionNumbers,
        quota: txResult.quota,
      });
    },

    async listFiles(req, res) {
      const tenantId = req.query.tenantId;
      if (!tenantId) {
        throw new AppError('Query parameter tenantId is required.', 400, 'TENANT_ID_REQUIRED');
      }
      const membership = await requireMembership(db, tenantId, req.user.id);

      const conditions = ['f.tenant_id = $1'];
      const params = [tenantId];

      const search = (req.query.search || '').trim();
      if (search) {
        params.push(`%${search.toLowerCase()}%`);
        conditions.push(`LOWER(f.name) LIKE $${params.length}`);
      }

      const typeFilter = (req.query.type || '').trim().toLowerCase();
      if (typeFilter && ['pdf', 'png', 'jpg', 'docx'].includes(typeFilter)) {
        params.push(typeFilter);
        conditions.push(`f.extension = $${params.length}`);
      }

      const sortColumn = SORT_COLUMNS[req.query.sortBy] || SORT_COLUMNS.updatedAt;
      const sortOrder = String(req.query.sortOrder || 'desc').toLowerCase() === 'asc' ? 'ASC' : 'DESC';

      const { rows } = await db.query(
        `SELECT f.*, u.name AS uploader_name
         FROM files f
         LEFT JOIN users u ON u.id = f.uploaded_by
         WHERE ${conditions.join(' AND ')}
         ORDER BY ${sortColumn} ${sortOrder}`,
        params
      );

      res.json({
        files: rows.map(formatFile),
        quota: buildQuotaPayload(membership.quota_bytes, membership.used_bytes),
      });
    },

    async getFile(req, res) {
      const file = await getFileWithAccess(db, req.params.id, req.user.id);
      const uploaderRes = file.uploaded_by
        ? await db.query('SELECT name FROM users WHERE id = $1', [file.uploaded_by])
        : { rows: [] };

      res.json({
        file: formatFile({
          ...file,
          uploader_name: uploaderRes.rows[0]?.name || null,
        }),
      });
    },

    async downloadFile(req, res) {
      const file = await getFileWithAccess(db, req.params.id, req.user.id);
      const requestedVersionId = req.query.versionId ? assertValidUuid(req.query.versionId, 'version ID') : file.current_version_id;

      const verRes = await db.query(
        `SELECT * FROM file_versions WHERE id = $1 AND file_id = $2`,
        [requestedVersionId, file.id]
      );
      if (verRes.rows.length === 0) {
        throw new AppError('Requested file version not found.', 404, 'VERSION_NOT_FOUND');
      }
      const version = verRes.rows[0];
      const isInline = req.query.mode === 'inline';

      const signedUrl = await storage.createSignedUrl(
        version.storage_path,
        undefined,
        isInline ? {} : { download: file.name }
      );

      await db.query(
        'UPDATE files SET download_count = download_count + 1 WHERE id = $1',
        [file.id]
      );

      await logActivity(db, {
        tenantId: file.tenant_id,
        userId: req.user.id,
        fileId: file.id,
        fileName: file.name,
        action: ACTIVITY_ACTIONS.DOWNLOAD,
        metadata: { versionNumber: version.version_number, mode: isInline ? 'preview' : 'download' },
      });

      if (req.query.redirect === 'true') {
        return res.redirect(302, signedUrl);
      }

      return res.json({
        downloadUrl: signedUrl,
        fileName: file.name,
        mimeType: version.mime_type,
        versionNumber: version.version_number,
        sizeBytes: Number(version.size_bytes),
      });
    },

    async deleteFile(req, res) {
      const file = await getFileWithAccess(db, req.params.id, req.user.id);

      const result = await db.withTransaction(async (client) => {
        await client.query('SELECT id FROM tenants WHERE id = $1 FOR UPDATE', [file.tenant_id]);

        const verRes = await client.query(
          'SELECT storage_path, size_bytes FROM file_versions WHERE file_id = $1',
          [file.id]
        );
        const pathsToDelete = verRes.rows.map((r) => r.storage_path);
        const freedBytes = verRes.rows.reduce((sum, r) => sum + Number(r.size_bytes), 0);

        // Log before deletion so file_id becomes NULL via ON DELETE SET NULL but file_name persists
        await logActivity(client, {
          tenantId: file.tenant_id,
          userId: req.user.id,
          fileId: file.id,
          fileName: file.name,
          action: ACTIVITY_ACTIONS.DELETE,
          metadata: { freedBytes, versionsDeleted: verRes.rows.length },
        });

        await client.query('DELETE FROM files WHERE id = $1', [file.id]);

        const usageRes = await client.query(
          'SELECT COALESCE(SUM(size_bytes), 0)::bigint AS total_used FROM file_versions WHERE tenant_id = $1',
          [file.tenant_id]
        );
        const newUsedBytes = Number(usageRes.rows[0].total_used);

        const tRes = await client.query(
          'UPDATE tenants SET used_bytes = $2 WHERE id = $1 RETURNING quota_bytes, used_bytes',
          [file.tenant_id, newUsedBytes]
        );

        await recordUsageSnapshot(client, file.tenant_id, newUsedBytes);

        return {
          pathsToDelete,
          freedBytes,
          quota: buildQuotaPayload(tRes.rows[0].quota_bytes, tRes.rows[0].used_bytes),
        };
      });

      if (result.pathsToDelete.length > 0) {
        await storage.deleteObjects(result.pathsToDelete);
      }

      res.json({
        message: 'File deleted and storage reclaimed immediately.',
        freedBytes: result.freedBytes,
        quota: result.quota,
      });
    },

    async listVersions(req, res) {
      const file = await getFileWithAccess(db, req.params.id, req.user.id);

      const { rows } = await db.query(
        `SELECT fv.id, fv.file_id, fv.version_number, fv.size_bytes, fv.mime_type,
                fv.checksum_sha256, fv.uploaded_by, fv.created_at,
                u.name AS uploader_name
         FROM file_versions fv
         LEFT JOIN users u ON u.id = fv.uploaded_by
         WHERE fv.file_id = $1
         ORDER BY fv.version_number DESC`,
        [file.id]
      );

      res.json({
        file: formatFile(file),
        maxVersions: MAX_FILE_VERSIONS,
        versions: rows.map((v) => ({
          id: v.id,
          fileId: v.file_id,
          versionNumber: v.version_number,
          sizeBytes: Number(v.size_bytes),
          mimeType: v.mime_type,
          checksumSha256: v.checksum_sha256,
          uploadedBy: v.uploaded_by,
          uploaderName: v.uploader_name,
          isCurrent: v.id === file.current_version_id,
          createdAt: v.created_at,
        })),
      });
    },

    /**
     * POST /api/files/:id/restore/:versionId
     * Restores a previous version as the NEW latest version by copying its
     * cloud storage object to a new immutable path, respecting the 15 MB quota
     * and the 3-version retention limit.
     */
    async restoreVersion(req, res) {
      const file = await getFileWithAccess(db, req.params.id, req.user.id);
      const targetVersionId = assertValidUuid(req.params.versionId, 'version ID');

      const targetRes = await db.query(
        'SELECT * FROM file_versions WHERE id = $1 AND file_id = $2',
        [targetVersionId, file.id]
      );
      if (targetRes.rows.length === 0) {
        throw new AppError('Version not found for this file.', 404, 'VERSION_NOT_FOUND');
      }
      const sourceVersion = targetRes.rows[0];

      if (sourceVersion.id === file.current_version_id) {
        throw new AppError('This version is already the current version.', 400, 'ALREADY_CURRENT_VERSION');
      }

      const newObjectPath = buildStorageObjectPath(
        file.tenant_id,
        file.id,
        Date.now() + '-restore',
        file.extension
      );

      // Copy storage object inside Supabase Storage (no disk, no re-upload)
      await storage.copyObject(sourceVersion.storage_path, newObjectPath);

      let prunedPaths = [];
      let txResult;

      try {
        txResult = await db.withTransaction(async (client) => {
          const tenantLock = await client.query(
            'SELECT quota_bytes FROM tenants WHERE id = $1 FOR UPDATE',
            [file.tenant_id]
          );
          const quotaBytes = Number(tenantLock.rows[0].quota_bytes);

          const usageRes = await client.query(
            'SELECT COALESCE(SUM(size_bytes), 0)::bigint AS total_used FROM file_versions WHERE tenant_id = $1',
            [file.tenant_id]
          );
          const currentUsedBytes = Number(usageRes.rows[0].total_used);

          const verRes = await client.query(
            `SELECT id, version_number, storage_path, size_bytes
             FROM file_versions WHERE file_id = $1 ORDER BY version_number DESC`,
            [file.id]
          );
          let versionsToPrune = [];
          let evictedBytes = 0;
          if (verRes.rows.length >= MAX_FILE_VERSIONS) {
            versionsToPrune = verRes.rows.slice(MAX_FILE_VERSIONS - 1);
            evictedBytes = versionsToPrune.reduce((sum, v) => sum + Number(v.size_bytes), 0);
          }

          const restoredBytes = Number(sourceVersion.size_bytes);
          if (currentUsedBytes - evictedBytes + restoredBytes > quotaBytes) {
            throw new AppError(
              'Insufficient workspace quota to restore this version.',
              413,
              'QUOTA_EXCEEDED',
              buildQuotaPayload(quotaBytes, currentUsedBytes)
            );
          }

          const latestRes = await client.query(
            'SELECT latest_version_number FROM files WHERE id = $1 FOR UPDATE',
            [file.id]
          );
          const nextVersionNumber = Number(latestRes.rows[0].latest_version_number) + 1;

          const newVerRes = await client.query(
            `INSERT INTO file_versions (
               file_id, tenant_id, version_number, storage_path, size_bytes,
               mime_type, checksum_sha256, uploaded_by
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING *`,
            [
              file.id,
              file.tenant_id,
              nextVersionNumber,
              newObjectPath,
              restoredBytes,
              sourceVersion.mime_type,
              sourceVersion.checksum_sha256,
              req.user.id,
            ]
          );

          if (versionsToPrune.length > 0) {
            await client.query(
              'DELETE FROM file_versions WHERE id = ANY($1::uuid[])',
              [versionsToPrune.map((v) => v.id)]
            );
            prunedPaths = versionsToPrune.map((v) => v.storage_path);
          }

          const fileStatsRes = await client.query(
            `SELECT COUNT(*)::int AS version_count, COALESCE(SUM(size_bytes), 0)::bigint AS total_size
             FROM file_versions WHERE file_id = $1`,
            [file.id]
          );

          const updatedFileRes = await client.query(
            `UPDATE files
             SET current_version_id = $2,
                 current_size_bytes = $3,
                 total_size_bytes = $4,
                 latest_version_number = $5,
                 version_count = $6,
                 uploaded_by = $7
             WHERE id = $1
             RETURNING *`,
            [
              file.id,
              newVerRes.rows[0].id,
              restoredBytes,
              Number(fileStatsRes.rows[0].total_size),
              nextVersionNumber,
              fileStatsRes.rows[0].version_count,
              req.user.id,
            ]
          );

          const newTenantTotalRes = await client.query(
            'SELECT COALESCE(SUM(size_bytes), 0)::bigint AS total_used FROM file_versions WHERE tenant_id = $1',
            [file.tenant_id]
          );
          const newTenantUsed = Number(newTenantTotalRes.rows[0].total_used);
          await client.query('UPDATE tenants SET used_bytes = $2 WHERE id = $1', [file.tenant_id, newTenantUsed]);

          await logActivity(client, {
            tenantId: file.tenant_id,
            userId: req.user.id,
            fileId: file.id,
            fileName: file.name,
            action: ACTIVITY_ACTIONS.RESTORE,
            metadata: {
              restoredFromVersion: sourceVersion.version_number,
              newVersionNumber: nextVersionNumber,
            },
          });

          await recordUsageSnapshot(client, file.tenant_id, newTenantUsed);

          return {
            file: updatedFileRes.rows[0],
            version: newVerRes.rows[0],
            restoredFromVersion: sourceVersion.version_number,
            quota: buildQuotaPayload(quotaBytes, newTenantUsed),
          };
        });
      } catch (err) {
        await storage.deleteObjects([newObjectPath]);
        throw err;
      }

      if (prunedPaths.length > 0) {
        await storage.deleteObjects(prunedPaths);
      }

      res.status(201).json({
        message: `Restored version v${txResult.restoredFromVersion} as v${txResult.version.version_number}.`,
        file: formatFile({ ...txResult.file, uploader_name: req.user.name }),
        version: {
          id: txResult.version.id,
          versionNumber: txResult.version.version_number,
          sizeBytes: Number(txResult.version.size_bytes),
          checksumSha256: txResult.version.checksum_sha256,
          createdAt: txResult.version.created_at,
        },
        quota: txResult.quota,
      });
    },
  };
}

module.exports = { createFileController, buildQuotaPayload };
