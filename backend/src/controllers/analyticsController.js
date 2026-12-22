const { requireMembership } = require('../services/tenantAccessService');
const { buildQuotaPayload } = require('./fileController');

function createAnalyticsController({ db }) {
  return {
    async getUsage(req, res) {
      const tenantId = req.params.id;
      const membership = await requireMembership(db, tenantId, req.user.id);

      const resStats = await db.query(
        `SELECT
           (SELECT COUNT(*)::int FROM files WHERE tenant_id = $1) AS file_count,
           (SELECT COUNT(*)::int FROM file_versions WHERE tenant_id = $1) AS version_count,
           (SELECT COALESCE(SUM(size_bytes), 0)::bigint FROM file_versions WHERE tenant_id = $1) AS computed_used_bytes,
           (SELECT COUNT(*)::int FROM tenant_members WHERE tenant_id = $1) AS member_count`,
        [tenantId]
      );

      const stats = resStats.rows[0];
      const quota = buildQuotaPayload(membership.quota_bytes, stats.computed_used_bytes);

      res.json({
        tenantId,
        ...quota,
        fileCount: stats.file_count,
        versionCount: stats.version_count,
        memberCount: stats.member_count,
      });
    },

    async getActivity(req, res) {
      const tenantId = req.params.id;
      await requireMembership(db, tenantId, req.user.id);

      const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
      const actionFilter = (req.query.action || '').trim().toLowerCase();

      const conditions = ['a.tenant_id = $1'];
      const params = [tenantId];

      if (actionFilter && actionFilter !== 'all') {
        params.push(actionFilter);
        conditions.push(`a.action = $${params.length}`);
      }

      params.push(limit);
      const { rows } = await db.query(
        `SELECT a.id, a.tenant_id, a.user_id, a.file_id, a.file_name,
                a.action, a.metadata, a.created_at,
                u.name AS user_name, u.email AS user_email, u.avatar_color
         FROM activity_logs a
         LEFT JOIN users u ON u.id = a.user_id
         WHERE ${conditions.join(' AND ')}
         ORDER BY a.created_at DESC
         LIMIT $${params.length}`,
        params
      );

      res.json({
        activity: rows.map((r) => ({
          id: r.id,
          tenantId: r.tenant_id,
          userId: r.user_id,
          userName: r.user_name || (r.metadata?.viaShareLink ? 'Public Share Link' : 'System'),
          userEmail: r.user_email || null,
          avatarColor: r.avatar_color || '#64748b',
          fileId: r.file_id,
          fileName: r.file_name,
          action: r.action,
          metadata: r.metadata || {},
          createdAt: r.created_at,
        })),
      });
    },

    async getAnalytics(req, res) {
      const tenantId = req.params.id;
      const membership = await requireMembership(db, tenantId, req.user.id);

      const [
        summaryRes,
        typeDistRes,
        dailyActivityRes,
        usageHistoryRes,
        actionBreakdownRes,
      ] = await Promise.all([
        db.query(
          `SELECT
             (SELECT COUNT(*)::int FROM files WHERE tenant_id = $1) AS total_files,
             (SELECT COUNT(*)::int FROM file_versions WHERE tenant_id = $1) AS total_versions,
             (SELECT COALESCE(SUM(download_count), 0)::int FROM files WHERE tenant_id = $1) AS total_downloads,
             (SELECT COUNT(*)::int FROM activity_logs WHERE tenant_id = $1 AND action = 'upload') AS total_uploads,
             (SELECT COUNT(*)::int FROM activity_logs WHERE tenant_id = $1 AND action = 'share') AS total_shares,
             (SELECT COUNT(*)::int FROM tenant_members WHERE tenant_id = $1) AS total_members,
             (SELECT COALESCE(SUM(size_bytes), 0)::bigint FROM file_versions WHERE tenant_id = $1) AS used_bytes`,
          [tenantId]
        ),
        db.query(
          `SELECT UPPER(f.extension) AS type,
                  COUNT(*)::int AS count,
                  COALESCE(SUM(f.total_size_bytes), 0)::bigint AS bytes
           FROM files f
           WHERE f.tenant_id = $1
           GROUP BY UPPER(f.extension)
           ORDER BY bytes DESC`,
          [tenantId]
        ),
        db.query(
          `SELECT TO_CHAR(DATE_TRUNC('day', created_at), 'YYYY-MM-DD') AS day,
                  COUNT(*) FILTER (WHERE action = 'upload')::int AS uploads,
                  COUNT(*) FILTER (WHERE action = 'download')::int AS downloads,
                  COUNT(*) FILTER (WHERE action = 'share')::int AS shares
           FROM activity_logs
           WHERE tenant_id = $1
             AND created_at >= NOW() - INTERVAL '14 days'
           GROUP BY DATE_TRUNC('day', created_at)
           ORDER BY day ASC`,
          [tenantId]
        ),
        db.query(
          `SELECT used_bytes, file_count, version_count, recorded_at
           FROM usage_history
           WHERE tenant_id = $1
           ORDER BY recorded_at ASC
           LIMIT 60`,
          [tenantId]
        ),
        db.query(
          `SELECT action, COUNT(*)::int AS count
           FROM activity_logs
           WHERE tenant_id = $1
           GROUP BY action
           ORDER BY count DESC`,
          [tenantId]
        ),
      ]);

      const summary = summaryRes.rows[0];
      const quota = buildQuotaPayload(membership.quota_bytes, summary.used_bytes);

      res.json({
        summary: {
          ...quota,
          totalFiles: summary.total_files,
          totalVersions: summary.total_versions,
          totalDownloads: summary.total_downloads,
          totalUploads: summary.total_uploads,
          totalShares: summary.total_shares,
          totalMembers: summary.total_members,
        },
        fileTypeDistribution: typeDistRes.rows.map((r) => ({
          type: r.type,
          count: r.count,
          bytes: Number(r.bytes),
          mb: Number((Number(r.bytes) / (1024 * 1024)).toFixed(3)),
        })),
        dailyActivity: dailyActivityRes.rows,
        storageHistory: usageHistoryRes.rows.map((r) => ({
          recordedAt: r.recorded_at,
          usedBytes: Number(r.used_bytes),
          usedMB: Number((Number(r.used_bytes) / (1024 * 1024)).toFixed(3)),
          fileCount: r.file_count,
          versionCount: r.version_count,
        })),
        actionBreakdown: actionBreakdownRes.rows,
      });
    },
  };
}

module.exports = { createAnalyticsController };
