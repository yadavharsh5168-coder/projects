const { AppError } = require('../utils/errors');
const {
  TENANT_STORAGE_QUOTA_BYTES,
  ROLES,
  ACTIVITY_ACTIONS,
} = require('../config/constants');
const { generateInviteCode, generateSlug } = require('../utils/crypto');
const {
  createTenantSchema,
  updateTenantSchema,
  joinTenantSchema,
  createInviteSchema,
  updateRoleSchema,
} = require('../validators/schemas');
const {
  assertValidUuid,
  requireMembership,
  requireOwner,
  logActivity,
  recordUsageSnapshot,
} = require('../services/tenantAccessService');

function formatTenant(row) {
  const quotaBytes = Number(row.quota_bytes || TENANT_STORAGE_QUOTA_BYTES);
  const usedBytes = Number(row.used_bytes || 0);
  const remainingBytes = Math.max(0, quotaBytes - usedBytes);
  return {
    id: row.id || row.tenant_id,
    name: row.name || row.tenant_name,
    slug: row.slug,
    description: row.description || '',
    department: row.department || 'ABES Engineering College',
    ownerId: row.owner_id,
    role: row.role,
    quotaBytes,
    usedBytes,
    remainingBytes,
    usagePercent: Math.min(100, Number(((usedBytes / quotaBytes) * 100).toFixed(2))),
    fileCount: Number(row.file_count ?? 0),
    memberCount: Number(row.member_count ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function createTenantController({ db, storage }) {
  return {
    async createTenant(req, res) {
      const data = createTenantSchema.parse(req.body);
      const slug = generateSlug(data.name);
      const inviteCode = generateInviteCode();

      const result = await db.withTransaction(async (client) => {
        const tenantRes = await client.query(
          `INSERT INTO tenants (name, slug, description, department, owner_id, quota_bytes, used_bytes)
           VALUES ($1, $2, $3, $4, $5, $6, 0)
           RETURNING *`,
          [data.name, slug, data.description, data.department, req.user.id, TENANT_STORAGE_QUOTA_BYTES]
        );
        const tenant = tenantRes.rows[0];

        await client.query(
          `INSERT INTO tenant_members (tenant_id, user_id, role)
           VALUES ($1, $2, $3)`,
          [tenant.id, req.user.id, ROLES.OWNER]
        );

        const inviteRes = await client.query(
          `INSERT INTO invitations (tenant_id, code, created_by, expires_at)
           VALUES ($1, $2, $3, NOW() + INTERVAL '30 days')
           RETURNING id, code, expires_at, max_uses, uses_count, is_active, created_at`,
          [tenant.id, inviteCode, req.user.id]
        );

        await logActivity(client, {
          tenantId: tenant.id,
          userId: req.user.id,
          action: ACTIVITY_ACTIONS.TENANT_CREATE,
          metadata: { workspaceName: tenant.name },
        });

        await recordUsageSnapshot(client, tenant.id, 0);

        return { tenant, invite: inviteRes.rows[0] };
      });

      res.status(201).json({
        tenant: formatTenant({
          ...result.tenant,
          role: ROLES.OWNER,
          file_count: 0,
          member_count: 1,
        }),
        invitation: {
          id: result.invite.id,
          code: result.invite.code,
          expiresAt: result.invite.expires_at,
          maxUses: result.invite.max_uses,
          usesCount: result.invite.uses_count,
          isActive: result.invite.is_active,
          createdAt: result.invite.created_at,
        },
      });
    },

    async listTenants(req, res) {
      const { rows } = await db.query(
        `SELECT t.*, tm.role,
                (SELECT COUNT(*)::int FROM files f WHERE f.tenant_id = t.id) AS file_count,
                (SELECT COUNT(*)::int FROM tenant_members tm2 WHERE tm2.tenant_id = t.id) AS member_count
         FROM tenant_members tm
         JOIN tenants t ON t.id = tm.tenant_id
         WHERE tm.user_id = $1
         ORDER BY tm.joined_at DESC`,
        [req.user.id]
      );

      res.json({ tenants: rows.map(formatTenant) });
    },

    async getTenant(req, res) {
      const tenantId = req.params.id;
      const membership = await requireMembership(db, tenantId, req.user.id);

      const statsRes = await db.query(
        `SELECT
           (SELECT COUNT(*)::int FROM files f WHERE f.tenant_id = $1) AS file_count,
           (SELECT COUNT(*)::int FROM tenant_members tm WHERE tm.tenant_id = $1) AS member_count,
           (SELECT COUNT(*)::int FROM file_versions fv WHERE fv.tenant_id = $1) AS version_count`,
        [tenantId]
      );

      let activeInvite = null;
      if (membership.role === ROLES.OWNER) {
        const invRes = await db.query(
          `SELECT id, code, expires_at, max_uses, uses_count, is_active, created_at
           FROM invitations
           WHERE tenant_id = $1 AND is_active = TRUE
             AND (expires_at IS NULL OR expires_at > NOW())
           ORDER BY created_at DESC LIMIT 1`,
          [tenantId]
        );
        if (invRes.rows[0]) {
          activeInvite = {
            id: invRes.rows[0].id,
            code: invRes.rows[0].code,
            expiresAt: invRes.rows[0].expires_at,
            maxUses: invRes.rows[0].max_uses,
            usesCount: invRes.rows[0].uses_count,
            isActive: invRes.rows[0].is_active,
          };
        }
      }

      res.json({
        tenant: {
          ...formatTenant({
            ...membership,
            id: membership.tenant_id,
            name: membership.tenant_name,
            file_count: statsRes.rows[0].file_count,
            member_count: statsRes.rows[0].member_count,
          }),
          versionCount: statsRes.rows[0].version_count,
        },
        activeInvitation: activeInvite,
      });
    },

    async updateTenant(req, res) {
      const tenantId = req.params.id;
      await requireOwner(db, tenantId, req.user.id);
      const data = updateTenantSchema.parse(req.body);

      const fields = [];
      const values = [tenantId];
      if (data.name !== undefined) {
        values.push(data.name);
        fields.push(`name = $${values.length}`);
      }
      if (data.description !== undefined) {
        values.push(data.description);
        fields.push(`description = $${values.length}`);
      }
      if (data.department !== undefined) {
        values.push(data.department);
        fields.push(`department = $${values.length}`);
      }

      if (fields.length === 0) {
        throw new AppError('No fields provided to update.', 400, 'EMPTY_UPDATE');
      }

      const { rows } = await db.query(
        `UPDATE tenants SET ${fields.join(', ')} WHERE id = $1 RETURNING *`,
        values
      );

      res.json({ tenant: formatTenant({ ...rows[0], role: ROLES.OWNER }) });
    },

    async deleteTenant(req, res) {
      const tenantId = req.params.id;
      await requireOwner(db, tenantId, req.user.id);

      const storagePaths = await db.withTransaction(async (client) => {
        const versionsRes = await client.query(
          'SELECT storage_path FROM file_versions WHERE tenant_id = $1',
          [tenantId]
        );
        await client.query('DELETE FROM tenants WHERE id = $1', [tenantId]);
        return versionsRes.rows.map((r) => r.storage_path);
      });

      if (storagePaths.length > 0) {
        await storage.deleteObjects(storagePaths);
      }

      res.json({ message: 'Workspace deleted successfully.', deletedObjects: storagePaths.length });
    },

    async joinTenant(req, res) {
      const data = joinTenantSchema.parse(req.body);
      const normalizedCode = data.code.trim().toUpperCase();

      const result = await db.withTransaction(async (client) => {
        const invRes = await client.query(
          `SELECT i.*, t.name AS tenant_name, t.slug, t.description, t.department,
                  t.owner_id, t.quota_bytes, t.used_bytes, t.created_at AS tenant_created_at
           FROM invitations i
           JOIN tenants t ON t.id = i.tenant_id
           WHERE UPPER(i.code) = $1
           FOR UPDATE`,
          [normalizedCode]
        );

        if (invRes.rows.length === 0) {
          throw new AppError('Invalid invitation code.', 404, 'INVALID_INVITE');
        }

        const inv = invRes.rows[0];
        if (!inv.is_active) {
          throw new AppError('This invitation code has been revoked.', 410, 'INVITE_REVOKED');
        }
        if (inv.expires_at && new Date(inv.expires_at) <= new Date()) {
          throw new AppError('This invitation code has expired.', 410, 'INVITE_EXPIRED');
        }
        if (inv.max_uses !== null && inv.uses_count >= inv.max_uses) {
          throw new AppError('This invitation code has reached its usage limit.', 410, 'INVITE_EXHAUSTED');
        }

        const memberCheck = await client.query(
          'SELECT id, role FROM tenant_members WHERE tenant_id = $1 AND user_id = $2',
          [inv.tenant_id, req.user.id]
        );
        if (memberCheck.rows.length > 0) {
          return {
            alreadyMember: true,
            tenant: formatTenant({
              ...inv,
              id: inv.tenant_id,
              name: inv.tenant_name,
              role: memberCheck.rows[0].role,
            }),
          };
        }

        await client.query(
          `INSERT INTO tenant_members (tenant_id, user_id, role)
           VALUES ($1, $2, $3)`,
          [inv.tenant_id, req.user.id, ROLES.MEMBER]
        );

        await client.query(
          'UPDATE invitations SET uses_count = uses_count + 1 WHERE id = $1',
          [inv.id]
        );

        await logActivity(client, {
          tenantId: inv.tenant_id,
          userId: req.user.id,
          action: ACTIVITY_ACTIONS.MEMBER_JOIN,
          metadata: { inviteCode: inv.code, userName: req.user.name },
        });

        return {
          alreadyMember: false,
          tenant: formatTenant({
            ...inv,
            id: inv.tenant_id,
            name: inv.tenant_name,
            role: ROLES.MEMBER,
          }),
        };
      });

      res.status(result.alreadyMember ? 200 : 201).json(result);
    },

    async listMembers(req, res) {
      const tenantId = req.params.id;
      await requireMembership(db, tenantId, req.user.id);

      const { rows } = await db.query(
        `SELECT tm.user_id, tm.role, tm.joined_at,
                u.name, u.email, u.avatar_color,
                (SELECT COUNT(*)::int FROM files f WHERE f.tenant_id = tm.tenant_id AND f.uploaded_by = tm.user_id) AS uploaded_files
         FROM tenant_members tm
         JOIN users u ON u.id = tm.user_id
         WHERE tm.tenant_id = $1
         ORDER BY CASE WHEN tm.role = 'owner' THEN 0 ELSE 1 END, tm.joined_at ASC`,
        [tenantId]
      );

      res.json({
        members: rows.map((r) => ({
          id: r.user_id,
          name: r.name,
          email: r.email,
          avatarColor: r.avatar_color,
          role: r.role,
          joinedAt: r.joined_at,
          uploadedFiles: r.uploaded_files,
        })),
      });
    },

    async removeMember(req, res) {
      const tenantId = req.params.id;
      const targetUserId = assertValidUuid(req.params.userId, 'user ID');
      const requester = await requireMembership(db, tenantId, req.user.id);

      const isSelfLeave = targetUserId === req.user.id;
      if (!isSelfLeave && requester.role !== ROLES.OWNER) {
        throw new AppError('Only workspace owners can remove members.', 403, 'OWNER_REQUIRED');
      }

      if (targetUserId === requester.owner_id) {
        throw new AppError('Workspace owner cannot be removed or leave without deleting the workspace.', 400, 'CANNOT_REMOVE_OWNER');
      }

      const deleted = await db.query(
        `DELETE FROM tenant_members
         WHERE tenant_id = $1 AND user_id = $2
         RETURNING user_id`,
        [tenantId, targetUserId]
      );
      if (deleted.rows.length === 0) {
        throw new AppError('Member not found in this workspace.', 404, 'MEMBER_NOT_FOUND');
      }

      await logActivity(db, {
        tenantId,
        userId: req.user.id,
        action: ACTIVITY_ACTIONS.MEMBER_REMOVE,
        metadata: { removedUserId: targetUserId, selfLeave: isSelfLeave },
      });

      res.json({ message: isSelfLeave ? 'Left workspace successfully.' : 'Member removed successfully.' });
    },

    async updateMemberRole(req, res) {
      const tenantId = req.params.id;
      const targetUserId = assertValidUuid(req.params.userId, 'user ID');
      const requester = await requireOwner(db, tenantId, req.user.id);
      const data = updateRoleSchema.parse(req.body);

      if (targetUserId === requester.owner_id && data.role !== ROLES.OWNER) {
        throw new AppError('Primary workspace owner role cannot be downgraded.', 400, 'CANNOT_DEMOTE_OWNER');
      }

      const { rows } = await db.query(
        `UPDATE tenant_members SET role = $3
         WHERE tenant_id = $1 AND user_id = $2
         RETURNING user_id, role`,
        [tenantId, targetUserId, data.role]
      );
      if (rows.length === 0) {
        throw new AppError('Member not found.', 404, 'MEMBER_NOT_FOUND');
      }

      await logActivity(db, {
        tenantId,
        userId: req.user.id,
        action: ACTIVITY_ACTIONS.ROLE_UPDATE,
        metadata: { targetUserId, newRole: data.role },
      });

      res.json({ member: { id: rows[0].user_id, role: rows[0].role } });
    },

    async listInvitations(req, res) {
      const tenantId = req.params.id;
      await requireOwner(db, tenantId, req.user.id);

      const { rows } = await db.query(
        `SELECT i.id, i.code, i.expires_at, i.max_uses, i.uses_count, i.is_active, i.created_at,
                u.name AS created_by_name
         FROM invitations i
         LEFT JOIN users u ON u.id = i.created_by
         WHERE i.tenant_id = $1
         ORDER BY i.created_at DESC`,
        [tenantId]
      );

      res.json({
        invitations: rows.map((i) => ({
          id: i.id,
          code: i.code,
          expiresAt: i.expires_at,
          maxUses: i.max_uses,
          usesCount: i.uses_count,
          isActive: i.is_active,
          createdAt: i.created_at,
          createdByName: i.created_by_name,
        })),
      });
    },

    async createInvitation(req, res) {
      const tenantId = req.params.id;
      await requireOwner(db, tenantId, req.user.id);
      const data = createInviteSchema.parse(req.body || {});
      const code = generateInviteCode();
      const expiresAt = data.expiresInDays
        ? new Date(Date.now() + data.expiresInDays * 24 * 60 * 60 * 1000).toISOString()
        : null;

      const { rows } = await db.query(
        `INSERT INTO invitations (tenant_id, code, created_by, expires_at, max_uses)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, code, expires_at, max_uses, uses_count, is_active, created_at`,
        [tenantId, code, req.user.id, expiresAt, data.maxUses]
      );

      await logActivity(db, {
        tenantId,
        userId: req.user.id,
        action: ACTIVITY_ACTIONS.INVITE_CREATE,
        metadata: { code },
      });

      const inv = rows[0];
      res.status(201).json({
        invitation: {
          id: inv.id,
          code: inv.code,
          expiresAt: inv.expires_at,
          maxUses: inv.max_uses,
          usesCount: inv.uses_count,
          isActive: inv.is_active,
          createdAt: inv.created_at,
        },
      });
    },

    async revokeInvitation(req, res) {
      const tenantId = req.params.id;
      const inviteId = assertValidUuid(req.params.inviteId, 'invitation ID');
      await requireOwner(db, tenantId, req.user.id);

      const { rows } = await db.query(
        `UPDATE invitations SET is_active = FALSE
         WHERE id = $1 AND tenant_id = $2
         RETURNING id`,
        [inviteId, tenantId]
      );
      if (rows.length === 0) {
        throw new AppError('Invitation not found.', 404, 'INVITE_NOT_FOUND');
      }
      res.json({ message: 'Invitation revoked.' });
    },
  };
}

module.exports = { createTenantController };
