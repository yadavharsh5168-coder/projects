const crypto = require('crypto');

/**
 * Lightweight transactional in-memory database adapter implementing
 * the exact SQL queries used by CampusDrive controllers so the full
 * Express API + business rules + race-condition locks can be verified
 * deterministically without live Supabase credentials.
 */
function createMockDb() {
  const tables = {
    users: [],
    tenants: [],
    tenant_members: [],
    invitations: [],
    files: [],
    file_versions: [],
    share_links: [],
    activity_logs: [],
    usage_history: [],
  };

  let txLock = Promise.resolve();
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

  function execute(sqlRaw, params = []) {
    const sql = sqlRaw.replace(/\s+/g, ' ').trim();
    const nowIso = () => new Date().toISOString();

    // --- USERS ---
    if (/^SELECT id FROM users WHERE LOWER\(email\) = LOWER\(\$1\)$/i.test(sql)) {
      const email = String(params[0]).toLowerCase();
      return { rows: tables.users.filter((u) => u.email.toLowerCase() === email).map((u) => ({ id: u.id })) };
    }
    if (/^INSERT INTO users \(name, email, password_hash, avatar_color\)/i.test(sql)) {
      const row = {
        id: crypto.randomUUID(),
        name: params[0],
        email: params[1],
        password_hash: params[2],
        avatar_color: params[3],
        created_at: nowIso(),
        updated_at: nowIso(),
      };
      tables.users.push(row);
      return { rows: [clone(row)] };
    }
    if (/^SELECT id, name, email, password_hash, avatar_color, created_at FROM users WHERE LOWER\(email\) = LOWER\(\$1\)$/i.test(sql)) {
      const email = String(params[0]).toLowerCase();
      return { rows: tables.users.filter((u) => u.email.toLowerCase() === email).map(clone) };
    }
    if (/^SELECT id, name, email, avatar_color, created_at FROM users WHERE id = \$1$/i.test(sql)) {
      return { rows: tables.users.filter((u) => u.id === params[0]).map(clone) };
    }
    if (/^UPDATE users SET name = \$2 WHERE id = \$1/i.test(sql)) {
      const u = tables.users.find((x) => x.id === params[0]);
      if (!u) return { rows: [] };
      u.name = params[1];
      u.updated_at = nowIso();
      return { rows: [clone(u)] };
    }
    if (/^SELECT name FROM users WHERE id = \$1$/i.test(sql)) {
      const u = tables.users.find((x) => x.id === params[0]);
      return { rows: u ? [{ name: u.name }] : [] };
    }

    // --- TENANTS ---
    if (/^INSERT INTO tenants /i.test(sql)) {
      const row = {
        id: crypto.randomUUID(),
        name: params[0],
        slug: params[1],
        description: params[2],
        department: params[3],
        owner_id: params[4],
        quota_bytes: Number(params[5]),
        used_bytes: 0,
        created_at: nowIso(),
        updated_at: nowIso(),
      };
      tables.tenants.push(row);
      return { rows: [clone(row)] };
    }
    if (/^SELECT id, quota_bytes, used_bytes FROM tenants WHERE id = \$1 FOR UPDATE$/i.test(sql)) {
      const t = tables.tenants.find((x) => x.id === params[0]);
      return { rows: t ? [{ id: t.id, quota_bytes: t.quota_bytes, used_bytes: t.used_bytes }] : [] };
    }
    if (/^SELECT quota_bytes FROM tenants WHERE id = \$1 FOR UPDATE$/i.test(sql)) {
      const t = tables.tenants.find((x) => x.id === params[0]);
      return { rows: t ? [{ quota_bytes: t.quota_bytes }] : [] };
    }
    if (/^SELECT id FROM tenants WHERE id = \$1 FOR UPDATE$/i.test(sql)) {
      const t = tables.tenants.find((x) => x.id === params[0]);
      return { rows: t ? [{ id: t.id }] : [] };
    }
    if (/^UPDATE tenants SET used_bytes = \$2 WHERE id = \$1 RETURNING quota_bytes, used_bytes$/i.test(sql)) {
      const t = tables.tenants.find((x) => x.id === params[0]);
      t.used_bytes = Number(params[1]);
      t.updated_at = nowIso();
      return { rows: [{ quota_bytes: t.quota_bytes, used_bytes: t.used_bytes }] };
    }
    if (/^UPDATE tenants SET used_bytes = \$2 WHERE id = \$1$/i.test(sql)) {
      const t = tables.tenants.find((x) => x.id === params[0]);
      t.used_bytes = Number(params[1]);
      t.updated_at = nowIso();
      return { rows: [] };
    }
    if (/^UPDATE tenants SET /i.test(sql) && /WHERE id = \$1 RETURNING \*$/i.test(sql)) {
      const t = tables.tenants.find((x) => x.id === params[0]);
      if (!t) return { rows: [] };
      const setMatch = sql.match(/SET (.+) WHERE id = \$1/i);
      const assignments = setMatch[1].split(',').map((s) => s.trim());
      for (const assign of assignments) {
        const m = assign.match(/^(\w+)\s*=\s*\$(\d+)$/);
        if (m) t[m[1]] = params[Number(m[2]) - 1];
      }
      t.updated_at = nowIso();
      return { rows: [clone(t)] };
    }
    if (/^DELETE FROM tenants WHERE id = \$1$/i.test(sql)) {
      const tid = params[0];
      tables.tenants = tables.tenants.filter((t) => t.id !== tid);
      tables.tenant_members = tables.tenant_members.filter((m) => m.tenant_id !== tid);
      tables.invitations = tables.invitations.filter((i) => i.tenant_id !== tid);
      tables.files = tables.files.filter((f) => f.tenant_id !== tid);
      tables.file_versions = tables.file_versions.filter((v) => v.tenant_id !== tid);
      tables.share_links = tables.share_links.filter((s) => s.tenant_id !== tid);
      tables.activity_logs = tables.activity_logs.filter((a) => a.tenant_id !== tid);
      tables.usage_history = tables.usage_history.filter((u) => u.tenant_id !== tid);
      return { rows: [] };
    }

    // --- TENANT MEMBERS ---
    if (/^INSERT INTO tenant_members /i.test(sql)) {
      const row = {
        id: crypto.randomUUID(),
        tenant_id: params[0],
        user_id: params[1],
        role: params[2],
        joined_at: nowIso(),
      };
      tables.tenant_members.push(row);
      return { rows: [clone(row)] };
    }
    if (/FROM tenant_members tm JOIN tenants t ON t\.id = tm\.tenant_id WHERE tm\.tenant_id = \$1 AND tm\.user_id = \$2/i.test(sql)) {
      const tm = tables.tenant_members.find((m) => m.tenant_id === params[0] && m.user_id === params[1]);
      if (!tm) return { rows: [] };
      const t = tables.tenants.find((x) => x.id === tm.tenant_id);
      return {
        rows: [
          {
            ...clone(tm),
            tenant_name: t.name,
            slug: t.slug,
            description: t.description,
            department: t.department,
            owner_id: t.owner_id,
            quota_bytes: t.quota_bytes,
            used_bytes: t.used_bytes,
            created_at: t.created_at,
            updated_at: t.updated_at,
          },
        ],
      };
    }
    if (/FROM tenant_members tm JOIN tenants t ON t\.id = tm\.tenant_id WHERE tm\.user_id = \$1/i.test(sql)) {
      const rows = tables.tenant_members
        .filter((m) => m.user_id === params[0])
        .map((m) => {
          const t = tables.tenants.find((x) => x.id === m.tenant_id);
          return {
            ...clone(t),
            role: m.role,
            file_count: tables.files.filter((f) => f.tenant_id === t.id).length,
            member_count: tables.tenant_members.filter((x) => x.tenant_id === t.id).length,
          };
        });
      return { rows };
    }
    if (/^SELECT id, role FROM tenant_members WHERE tenant_id = \$1 AND user_id = \$2$/i.test(sql)) {
      const m = tables.tenant_members.find((x) => x.tenant_id === params[0] && x.user_id === params[1]);
      return { rows: m ? [{ id: m.id, role: m.role }] : [] };
    }
    if (/FROM tenant_members tm JOIN users u ON u\.id = tm\.user_id WHERE tm\.tenant_id = \$1/i.test(sql)) {
      const rows = tables.tenant_members
        .filter((m) => m.tenant_id === params[0])
        .map((m) => {
          const u = tables.users.find((x) => x.id === m.user_id);
          return {
            user_id: m.user_id,
            role: m.role,
            joined_at: m.joined_at,
            name: u.name,
            email: u.email,
            avatar_color: u.avatar_color,
            uploaded_files: tables.files.filter((f) => f.tenant_id === m.tenant_id && f.uploaded_by === m.user_id).length,
          };
        });
      return { rows };
    }
    if (/^DELETE FROM tenant_members WHERE tenant_id = \$1 AND user_id = \$2 RETURNING user_id$/i.test(sql)) {
      const idx = tables.tenant_members.findIndex((m) => m.tenant_id === params[0] && m.user_id === params[1]);
      if (idx === -1) return { rows: [] };
      const [removed] = tables.tenant_members.splice(idx, 1);
      return { rows: [{ user_id: removed.user_id }] };
    }
    if (/^UPDATE tenant_members SET role = \$3 WHERE tenant_id = \$1 AND user_id = \$2 RETURNING user_id, role$/i.test(sql)) {
      const m = tables.tenant_members.find((x) => x.tenant_id === params[0] && x.user_id === params[1]);
      if (!m) return { rows: [] };
      m.role = params[2];
      return { rows: [{ user_id: m.user_id, role: m.role }] };
    }

    // --- INVITATIONS ---
    if (/^INSERT INTO invitations /i.test(sql)) {
      const hasExplicitExpiry = params.length >= 4 && !sql.includes("INTERVAL '30 days'");
      const row = {
        id: crypto.randomUUID(),
        tenant_id: params[0],
        code: params[1],
        created_by: params[2],
        expires_at: hasExplicitExpiry ? params[3] : new Date(Date.now() + 30 * 86400000).toISOString(),
        max_uses: hasExplicitExpiry ? params[4] ?? null : null,
        uses_count: 0,
        is_active: true,
        created_at: nowIso(),
      };
      tables.invitations.push(row);
      return { rows: [clone(row)] };
    }
    if (/FROM invitations i JOIN tenants t ON t\.id = i\.tenant_id WHERE UPPER\(i\.code\) = \$1/i.test(sql)) {
      const code = String(params[0]).toUpperCase();
      const inv = tables.invitations.find((i) => i.code.toUpperCase() === code);
      if (!inv) return { rows: [] };
      const t = tables.tenants.find((x) => x.id === inv.tenant_id);
      return {
        rows: [
          {
            ...clone(inv),
            tenant_name: t.name,
            slug: t.slug,
            description: t.description,
            department: t.department,
            owner_id: t.owner_id,
            quota_bytes: t.quota_bytes,
            used_bytes: t.used_bytes,
          },
        ],
      };
    }
    if (/FROM invitations WHERE tenant_id = \$1 AND is_active = TRUE/i.test(sql)) {
      const rows = tables.invitations.filter(
        (i) => i.tenant_id === params[0] && i.is_active && (!i.expires_at || new Date(i.expires_at) > new Date())
      );
      return { rows: rows.slice(-1).map(clone) };
    }
    if (/FROM invitations i LEFT JOIN users u/i.test(sql)) {
      return {
        rows: tables.invitations
          .filter((i) => i.tenant_id === params[0])
          .map((i) => ({ ...clone(i), created_by_name: tables.users.find((u) => u.id === i.created_by)?.name || null })),
      };
    }
    if (/^UPDATE invitations SET uses_count = uses_count \+ 1 WHERE id = \$1$/i.test(sql)) {
      const inv = tables.invitations.find((i) => i.id === params[0]);
      if (inv) inv.uses_count += 1;
      return { rows: [] };
    }
    if (/^UPDATE invitations SET is_active = FALSE WHERE id = \$1 AND tenant_id = \$2 RETURNING id$/i.test(sql)) {
      const inv = tables.invitations.find((i) => i.id === params[0] && i.tenant_id === params[1]);
      if (!inv) return { rows: [] };
      inv.is_active = false;
      return { rows: [{ id: inv.id }] };
    }

    // --- FILES ---
    if (/^SELECT \* FROM files WHERE tenant_id = \$1 AND normalized_name = \$2/i.test(sql)) {
      const f = tables.files.find((x) => x.tenant_id === params[0] && x.normalized_name === params[1]);
      return { rows: f ? [clone(f)] : [] };
    }
    if (/^SELECT latest_version_number FROM files WHERE id = \$1 FOR UPDATE$/i.test(sql)) {
      const f = tables.files.find((x) => x.id === params[0]);
      return { rows: f ? [{ latest_version_number: f.latest_version_number }] : [] };
    }
    if (/^INSERT INTO files /i.test(sql)) {
      const row = {
        id: params[0],
        tenant_id: params[1],
        name: params[2],
        normalized_name: params[3],
        mime_type: params[4],
        extension: params[5],
        current_version_id: null,
        current_size_bytes: Number(params[6]),
        total_size_bytes: Number(params[6]),
        latest_version_number: 0,
        version_count: 0,
        download_count: 0,
        uploaded_by: params[7],
        ai_summary: null,
        ai_tags: [],
        ai_status: params[8],
        ai_provider: null,
        created_at: nowIso(),
        updated_at: nowIso(),
      };
      tables.files.push(row);
      return { rows: [clone(row)] };
    }
    if (/^UPDATE files SET name = \$2, mime_type = \$3, current_version_id = \$4/i.test(sql)) {
      const f = tables.files.find((x) => x.id === params[0]);
      f.name = params[1];
      f.mime_type = params[2];
      f.current_version_id = params[3];
      f.current_size_bytes = Number(params[4]);
      f.total_size_bytes = Number(params[5]);
      f.latest_version_number = Number(params[6]);
      f.version_count = Number(params[7]);
      f.uploaded_by = params[8];
      f.ai_status = params[9];
      if (params[10]) {
        f.ai_summary = null;
        f.ai_tags = [];
      }
      f.updated_at = nowIso();
      return { rows: [clone(f)] };
    }
    if (/^UPDATE files SET current_version_id = \$2, current_size_bytes = \$3/i.test(sql)) {
      const f = tables.files.find((x) => x.id === params[0]);
      f.current_version_id = params[1];
      f.current_size_bytes = Number(params[2]);
      f.total_size_bytes = Number(params[3]);
      f.latest_version_number = Number(params[4]);
      f.version_count = Number(params[5]);
      f.uploaded_by = params[6];
      f.updated_at = nowIso();
      return { rows: [clone(f)] };
    }
    if (/^UPDATE files SET download_count = download_count \+ 1 WHERE id = \$1$/i.test(sql)) {
      const f = tables.files.find((x) => x.id === params[0]);
      if (f) f.download_count += 1;
      return { rows: [] };
    }
    if (/^UPDATE files SET ai_summary/i.test(sql)) {
      const f = tables.files.find((x) => x.id === params[0]);
      if (f) {
        f.ai_summary = params[1];
        f.ai_tags = params[2];
        f.ai_status = 'completed';
        f.ai_provider = params[3];
      }
      return { rows: [] };
    }
    if (/FROM files f JOIN tenant_members tm ON tm\.tenant_id = f\.tenant_id AND tm\.user_id = \$2/i.test(sql)) {
      const f = tables.files.find((x) => x.id === params[0]);
      if (!f) return { rows: [] };
      const tm = tables.tenant_members.find((m) => m.tenant_id === f.tenant_id && m.user_id === params[1]);
      if (!tm) return { rows: [] };
      const t = tables.tenants.find((x) => x.id === f.tenant_id);
      return {
        rows: [
          {
            ...clone(f),
            user_role: tm.role,
            quota_bytes: t.quota_bytes,
            used_bytes: t.used_bytes,
            tenant_name: t.name,
          },
        ],
      };
    }
    if (/FROM files f LEFT JOIN users u ON u\.id = f\.uploaded_by WHERE f\.tenant_id = \$1/i.test(sql)) {
      let rows = tables.files.filter((f) => f.tenant_id === params[0]);
      if (sql.includes('LOWER(f.name) LIKE')) {
        const needle = String(params[1]).replace(/%/g, '').toLowerCase();
        rows = rows.filter((f) => f.name.toLowerCase().includes(needle));
      }
      return {
        rows: rows.map((f) => ({
          ...clone(f),
          uploader_name: tables.users.find((u) => u.id === f.uploaded_by)?.name || null,
        })),
      };
    }
    if (/^DELETE FROM files WHERE id = \$1$/i.test(sql)) {
      const fid = params[0];
      tables.files = tables.files.filter((f) => f.id !== fid);
      tables.file_versions = tables.file_versions.filter((v) => v.file_id !== fid);
      tables.share_links = tables.share_links.filter((s) => s.file_id !== fid);
      return { rows: [] };
    }

    // --- FILE VERSIONS ---
    if (/^SELECT COALESCE\(SUM\(size_bytes\), 0\)::bigint AS total_used FROM file_versions WHERE tenant_id = \$1$/i.test(sql)) {
      const sum = tables.file_versions
        .filter((v) => v.tenant_id === params[0])
        .reduce((acc, v) => acc + Number(v.size_bytes), 0);
      return { rows: [{ total_used: sum }] };
    }
    if (/^SELECT COUNT\(\*\)::int AS version_count, COALESCE\(SUM\(size_bytes\), 0\)::bigint AS total_size FROM file_versions WHERE file_id = \$1$/i.test(sql)) {
      const vs = tables.file_versions.filter((v) => v.file_id === params[0]);
      return { rows: [{ version_count: vs.length, total_size: vs.reduce((a, v) => a + Number(v.size_bytes), 0) }] };
    }
    if (/^SELECT id, version_number, storage_path, size_bytes FROM file_versions WHERE file_id = \$1 ORDER BY version_number DESC$/i.test(sql)) {
      const vs = tables.file_versions
        .filter((v) => v.file_id === params[0])
        .sort((a, b) => b.version_number - a.version_number)
        .map(clone);
      return { rows: vs };
    }
    if (/^SELECT storage_path, size_bytes FROM file_versions WHERE file_id = \$1$/i.test(sql)) {
      return { rows: tables.file_versions.filter((v) => v.file_id === params[0]).map(clone) };
    }
    if (/^SELECT storage_path FROM file_versions WHERE tenant_id = \$1$/i.test(sql)) {
      return { rows: tables.file_versions.filter((v) => v.tenant_id === params[0]).map((v) => ({ storage_path: v.storage_path })) };
    }
    if (/^INSERT INTO file_versions /i.test(sql)) {
      const row = {
        id: crypto.randomUUID(),
        file_id: params[0],
        tenant_id: params[1],
        version_number: Number(params[2]),
        storage_path: params[3],
        size_bytes: Number(params[4]),
        mime_type: params[5],
        checksum_sha256: params[6],
        uploaded_by: params[7],
        created_at: nowIso(),
      };
      tables.file_versions.push(row);
      return { rows: [clone(row)] };
    }
    if (/^DELETE FROM file_versions WHERE id = ANY\(\$1::uuid\[\]\)$/i.test(sql)) {
      const idSet = new Set(params[0]);
      tables.file_versions = tables.file_versions.filter((v) => !idSet.has(v.id));
      return { rows: [] };
    }
    if (/^SELECT \* FROM file_versions WHERE id = \$1 AND file_id = \$2$/i.test(sql)) {
      const v = tables.file_versions.find((x) => x.id === params[0] && x.file_id === params[1]);
      return { rows: v ? [clone(v)] : [] };
    }
    if (/FROM file_versions fv LEFT JOIN users u ON u\.id = fv\.uploaded_by WHERE fv\.file_id = \$1/i.test(sql)) {
      const rows = tables.file_versions
        .filter((v) => v.file_id === params[0])
        .sort((a, b) => b.version_number - a.version_number)
        .map((v) => ({
          ...clone(v),
          uploader_name: tables.users.find((u) => u.id === v.uploaded_by)?.name || null,
        }));
      return { rows };
    }

    // --- SHARE LINKS ---
    if (/^INSERT INTO share_links /i.test(sql)) {
      const row = {
        id: crypto.randomUUID(),
        file_id: params[0],
        tenant_id: params[1],
        token_hash: params[2],
        created_by: params[3],
        expires_at: params[4],
        revoked_at: null,
        access_count: 0,
        last_accessed_at: null,
        created_at: nowIso(),
      };
      tables.share_links.push(row);
      return { rows: [clone(row)] };
    }
    if (/FROM share_links s JOIN files f ON f\.id = s\.file_id JOIN file_versions fv ON fv\.id = f\.current_version_id WHERE s\.token_hash = \$1/i.test(sql)) {
      const s = tables.share_links.find((x) => x.token_hash === params[0]);
      if (!s) return { rows: [] };
      const f = tables.files.find((x) => x.id === s.file_id);
      const fv = tables.file_versions.find((x) => x.id === f?.current_version_id);
      if (!f || !fv) return { rows: [] };
      return {
        rows: [
          {
            ...clone(s),
            file_name: f.name,
            mime_type: f.mime_type,
            current_version_id: f.current_version_id,
            storage_path: fv.storage_path,
            size_bytes: fv.size_bytes,
          },
        ],
      };
    }
    if (/FROM share_links s JOIN files f ON f\.id = s\.file_id LEFT JOIN users u ON u\.id = s\.created_by WHERE s\.tenant_id = \$1/i.test(sql)) {
      const rows = tables.share_links
        .filter((s) => s.tenant_id === params[0])
        .map((s) => {
          const f = tables.files.find((x) => x.id === s.file_id);
          const u = tables.users.find((x) => x.id === s.created_by);
          return {
            ...clone(s),
            file_name: f?.name,
            extension: f?.extension,
            current_size_bytes: f?.current_size_bytes,
            created_by_name: u?.name || null,
          };
        });
      return { rows };
    }
    if (/FROM share_links s JOIN files f ON f\.id = s\.file_id WHERE s\.id = \$1$/i.test(sql)) {
      const s = tables.share_links.find((x) => x.id === params[0]);
      if (!s) return { rows: [] };
      const f = tables.files.find((x) => x.id === s.file_id);
      return { rows: [{ ...clone(s), file_name: f?.name }] };
    }
    if (/^UPDATE share_links SET access_count = access_count \+ 1/i.test(sql)) {
      const s = tables.share_links.find((x) => x.id === params[0]);
      if (s) {
        s.access_count += 1;
        s.last_accessed_at = nowIso();
      }
      return { rows: [] };
    }
    if (/^UPDATE share_links SET revoked_at = NOW\(\)/i.test(sql)) {
      const s = tables.share_links.find((x) => x.id === params[0]);
      if (s && !s.revoked_at) s.revoked_at = nowIso();
      return { rows: [] };
    }

    // --- ACTIVITY LOGS & USAGE HISTORY ---
    if (/^INSERT INTO activity_logs /i.test(sql)) {
      const row = {
        id: crypto.randomUUID(),
        tenant_id: params[0],
        user_id: params[1],
        file_id: params[2],
        file_name: params[3],
        action: params[4],
        metadata: JSON.parse(params[5] || '{}'),
        created_at: nowIso(),
      };
      tables.activity_logs.push(row);
      return { rows: [clone(row)] };
    }
    if (/FROM activity_logs a LEFT JOIN users u/i.test(sql)) {
      let rows = tables.activity_logs.filter((a) => a.tenant_id === params[0]);
      if (sql.includes('a.action = $2')) {
        rows = rows.filter((a) => a.action === params[1]);
      }
      return {
        rows: rows
          .slice()
          .reverse()
          .map((a) => {
            const u = tables.users.find((x) => x.id === a.user_id);
            return {
              ...clone(a),
              user_name: u?.name || null,
              user_email: u?.email || null,
              avatar_color: u?.avatar_color || null,
            };
          }),
      };
    }
    if (/^INSERT INTO usage_history /i.test(sql)) {
      tables.usage_history.push({
        id: crypto.randomUUID(),
        tenant_id: params[0],
        used_bytes: Number(params[1]),
        file_count: Number(params[2]),
        version_count: Number(params[3]),
        recorded_at: nowIso(),
      });
      return { rows: [] };
    }
    if (/SELECT COUNT\(DISTINCT f\.id\)::int AS file_count/i.test(sql)) {
      return {
        rows: [
          {
            file_count: tables.files.filter((f) => f.tenant_id === params[0]).length,
            version_count: tables.file_versions.filter((v) => v.tenant_id === params[0]).length,
          },
        ],
      };
    }
    if (/AS computed_used_bytes/i.test(sql)) {
      const tid = params[0];
      return {
        rows: [
          {
            file_count: tables.files.filter((f) => f.tenant_id === tid).length,
            version_count: tables.file_versions.filter((v) => v.tenant_id === tid).length,
            computed_used_bytes: tables.file_versions.filter((v) => v.tenant_id === tid).reduce((a, v) => a + Number(v.size_bytes), 0),
            member_count: tables.tenant_members.filter((m) => m.tenant_id === tid).length,
          },
        ],
      };
    }
    if (/AS file_count,/i.test(sql) && /AS member_count/i.test(sql)) {
      const tid = params[0];
      return {
        rows: [
          {
            file_count: tables.files.filter((f) => f.tenant_id === tid).length,
            member_count: tables.tenant_members.filter((m) => m.tenant_id === tid).length,
            version_count: tables.file_versions.filter((v) => v.tenant_id === tid).length,
          },
        ],
      };
    }

    throw new Error(`MockDB unhandled SQL: ${sql}`);
  }

  return {
    tables,
    isConfigured: () => true,
    async query(sql, params) {
      return execute(sql, params);
    },
    async withTransaction(fn) {
      let release;
      const next = new Promise((res) => (release = res));
      const prev = txLock;
      txLock = prev.then(() => next);
      await prev;

      const snapshot = clone(tables);
      try {
        const result = await fn({ query: async (sql, params) => execute(sql, params) });
        return result;
      } catch (err) {
        for (const key of Object.keys(tables)) {
          tables[key] = snapshot[key];
        }
        throw err;
      } finally {
        release();
      }
    },
    async close() {},
  };
}

function createMockStorage() {
  const objects = new Map();
  return {
    objects,
    isConfigured: () => true,
    async uploadBuffer(objectPath, buffer, contentType) {
      objects.set(objectPath, { buffer: Buffer.from(buffer), contentType });
      return { path: objectPath };
    },
    async createSignedUrl(objectPath, expiresInSeconds = 120) {
      if (!objects.has(objectPath)) {
        throw new Error(`Object not found: ${objectPath}`);
      }
      return `https://mock.supabase.co/storage/v1/object/sign/campusdrive-files/${encodeURIComponent(objectPath)}?exp=${expiresInSeconds}`;
    },
    async copyObject(sourcePath, destinationPath) {
      const existing = objects.get(sourcePath);
      if (!existing) throw new Error(`Missing source object: ${sourcePath}`);
      objects.set(destinationPath, { buffer: Buffer.from(existing.buffer), contentType: existing.contentType });
      return { path: destinationPath };
    },
    async deleteObjects(paths) {
      for (const p of paths) objects.delete(p);
    },
  };
}

module.exports = { createMockDb, createMockStorage };
