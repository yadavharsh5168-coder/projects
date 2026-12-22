const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createApp } = require('../src/app');
const { createMockDb, createMockStorage } = require('./mockInfra');
const { TENANT_STORAGE_QUOTA_BYTES, SHARE_LINK_EXPIRY_MS, MAX_FILE_VERSIONS } = require('../src/config/constants');
const { hashToken } = require('../src/utils/crypto');

function makePdf(sizeBytes = 1024, tag = 'v1') {
  const header = Buffer.from(`%PDF-1.4\n%CampusDrive-${tag}\n`);
  const body = Buffer.alloc(Math.max(0, sizeBytes - header.length), 0x41);
  return Buffer.concat([header, body]);
}

function makePng(sizeBytes = 512) {
  const header = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([header, Buffer.alloc(Math.max(0, sizeBytes - header.length), 0x00)]);
}

describe('CampusDrive Complete API & Security Suite', () => {
  let db, storage, app;

  beforeEach(() => {
    db = createMockDb();
    storage = createMockStorage();
    app = createApp({ db, storage, enableRateLimit: false, enableAi: false });
  });

  async function registerUser(name, email, password = 'Password@123') {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name, email, password });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    return res.body;
  }

  async function createWorkspace(token, name = 'Robotics Club') {
    const res = await request(app)
      .post('/api/tenants')
      .set('Authorization', `Bearer ${token}`)
      .send({ name, department: 'CSE', description: 'Club files' });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    return res.body;
  }

  it('1. /health returns required roll_no, problem: 3, commit & /api/config returns fixed params', async () => {
    const health = await request(app).get('/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.problem, 3);
    assert.ok('roll_no' in health.body);
    assert.ok('commit' in health.body);

    const cfg = await request(app).get('/api/config');
    assert.equal(cfg.status, 200);
    assert.equal(cfg.body.tenantStorageQuotaMB, 15);
    assert.equal(cfg.body.shareLinkExpiryMinutes, 10);
    assert.equal(cfg.body.maxFileVersions, 3);
    assert.deepEqual(cfg.body.allowedFileTypes, ['PDF', 'PNG', 'JPG', 'DOCX']);
  });

  it('2. Registration, duplicate rejection, login, invalid credentials & /me', async () => {
    const reg = await registerUser('Alice', 'alice@abes.ac.in');
    assert.ok(reg.token);
    assert.equal(reg.user.email, 'alice@abes.ac.in');

    // Duplicate email rejected
    const dup = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Alice 2', email: 'alice@abes.ac.in', password: 'Password@123' });
    assert.equal(dup.status, 409);

    // Wrong password rejected
    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@abes.ac.in', password: 'WrongPassword' });
    assert.equal(badLogin.status, 401);

    // Valid login succeeds
    const goodLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@abes.ac.in', password: 'Password@123' });
    assert.equal(goodLogin.status, 200);
    assert.ok(goodLogin.body.token);

    // /me protected route
    const noAuth = await request(app).get('/api/auth/me');
    assert.equal(noAuth.status, 401);

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${goodLogin.body.token}`);
    assert.equal(me.status, 200);
    assert.equal(me.body.user.name, 'Alice');
  });

  it('3. Tenant creation, invitation join, and owner/member permissions', async () => {
    const owner = await registerUser('Owner', 'owner@abes.ac.in');
    const member = await registerUser('Member', 'member@abes.ac.in');
    const ws = await createWorkspace(owner.token, 'AI Society');

    // Invalid invite code returns 404
    const badJoin = await request(app)
      .post('/api/tenants/join')
      .set('Authorization', `Bearer ${member.token}`)
      .send({ code: 'CD-NOPE-0000' });
    assert.equal(badJoin.status, 404);

    // Valid invite joins as member
    const join = await request(app)
      .post('/api/tenants/join')
      .set('Authorization', `Bearer ${member.token}`)
      .send({ code: ws.invitation.code });
    assert.equal(join.status, 201);
    assert.equal(join.body.tenant.role, 'member');

    // Member cannot create invitation codes or delete workspace
    const memberInvite = await request(app)
      .post(`/api/tenants/${ws.tenant.id}/invitations`)
      .set('Authorization', `Bearer ${member.token}`)
      .send({});
    assert.equal(memberInvite.status, 403);

    const memberDelete = await request(app)
      .delete(`/api/tenants/${ws.tenant.id}`)
      .set('Authorization', `Bearer ${member.token}`);
    assert.equal(memberDelete.status, 403);

    // Members list shows both owner and member
    const members = await request(app)
      .get(`/api/tenants/${ws.tenant.id}/members`)
      .set('Authorization', `Bearer ${member.token}`);
    assert.equal(members.status, 200);
    assert.equal(members.body.members.length, 2);
  });

  it('4. File upload, unsupported/spoofed file rejection, download & deletion reclaiming quota', async () => {
    const owner = await registerUser('Uploader', 'up@abes.ac.in');
    const ws = await createWorkspace(owner.token);

    // Reject .exe extension
    const exeRes = await request(app)
      .post('/api/files')
      .set('Authorization', `Bearer ${owner.token}`)
      .field('tenantId', ws.tenant.id)
      .attach('file', Buffer.from('MZfakeexe'), { filename: 'malware.exe', contentType: 'application/octet-stream' });
    assert.equal(exeRes.status, 415);

    // Reject spoofed file signature (.pdf extension with HTML body)
    const spoofRes = await request(app)
      .post('/api/files')
      .set('Authorization', `Bearer ${owner.token}`)
      .field('tenantId', ws.tenant.id)
      .attach('file', Buffer.from('<script>alert(1)</script>'), { filename: 'evil.pdf', contentType: 'application/pdf' });
    assert.equal(spoofRes.status, 415);
    assert.equal(spoofRes.body.code, 'INVALID_FILE_SIGNATURE');

    // Upload valid PNG
    const pngBuf = makePng(2048);
    const up = await request(app)
      .post('/api/files')
      .set('Authorization', `Bearer ${owner.token}`)
      .field('tenantId', ws.tenant.id)
      .attach('file', pngBuf, { filename: 'poster.png', contentType: 'image/png' });
    assert.equal(up.status, 201);
    assert.equal(up.body.quota.usedBytes, 2048);
    assert.equal(up.body.quota.remainingBytes, TENANT_STORAGE_QUOTA_BYTES - 2048);
    assert.equal(storage.objects.size, 1);

    // Download returns signed URL
    const dl = await request(app)
      .get(`/api/files/${up.body.file.id}/download`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(dl.status, 200);
    assert.ok(dl.body.downloadUrl.includes('https://mock.supabase.co/'));

    // Delete frees storage & removes cloud object immediately
    const del = await request(app)
      .delete(`/api/files/${up.body.file.id}`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(del.status, 200);
    assert.equal(del.body.freedBytes, 2048);
    assert.equal(del.body.quota.usedBytes, 0);
    assert.equal(storage.objects.size, 0);
  });

  it('5. Strict 15 MB quota enforcement including concurrent upload race prevention', async () => {
    const owner = await registerUser('QuotaOwner', 'quota@abes.ac.in');
    const ws = await createWorkspace(owner.token);

    const nineMB = makePdf(9 * 1024 * 1024, '9mb');

    // First 9 MB succeeds
    const r1 = await request(app)
      .post('/api/files')
      .set('Authorization', `Bearer ${owner.token}`)
      .field('tenantId', ws.tenant.id)
      .attach('file', nineMB, { filename: 'big1.pdf', contentType: 'application/pdf' });
    assert.equal(r1.status, 201);

    // Fire TWO concurrent 4 MB uploads (9 + 4 = 13 <= 15 ok, 9 + 4 + 4 = 17 > 15 rejected)
    const fourMB1 = makePdf(4 * 1024 * 1024, '4mb-a');
    const fourMB2 = makePdf(4 * 1024 * 1024, '4mb-b');

    const [c1, c2] = await Promise.all([
      request(app)
        .post('/api/files')
        .set('Authorization', `Bearer ${owner.token}`)
        .field('tenantId', ws.tenant.id)
        .attach('file', fourMB1, { filename: 'part1.pdf', contentType: 'application/pdf' }),
      request(app)
        .post('/api/files')
        .set('Authorization', `Bearer ${owner.token}`)
        .field('tenantId', ws.tenant.id)
        .attach('file', fourMB2, { filename: 'part2.pdf', contentType: 'application/pdf' }),
    ]);

    const statuses = [c1.status, c2.status].sort();
    assert.deepEqual(statuses, [201, 413], `Expected [201, 413], got ${statuses}`);

    const usage = await request(app)
      .get(`/api/tenants/${ws.tenant.id}/usage`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(usage.body.usedBytes, 13 * 1024 * 1024);
    assert.ok(usage.body.usedBytes <= TENANT_STORAGE_QUOTA_BYTES);
    // Rejected upload must have cleaned up its object from storage
    assert.equal(storage.objects.size, 2);
  });

  it('6. Three-version limit auto-prunes oldest version & supports restoring previous version', async () => {
    const owner = await registerUser('VerOwner', 'ver@abes.ac.in');
    const ws = await createWorkspace(owner.token);

    let fileId;
    for (let v = 1; v <= 4; v++) {
      const res = await request(app)
        .post('/api/files')
        .set('Authorization', `Bearer ${owner.token}`)
        .field('tenantId', ws.tenant.id)
        .attach('file', makePdf(1024 * v, `v${v}`), { filename: 'handbook.pdf', contentType: 'application/pdf' });
      assert.equal(res.status, 201);
      fileId = res.body.file.id;
      if (v === 4) {
        assert.deepEqual(res.body.prunedVersions, [1]);
      }
    }

    const vers = await request(app)
      .get(`/api/files/${fileId}/versions`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(vers.status, 200);
    assert.equal(vers.body.versions.length, MAX_FILE_VERSIONS);
    assert.deepEqual(vers.body.versions.map((v) => v.versionNumber), [4, 3, 2]);
    // Only 3 objects remain in cloud storage
    assert.equal(storage.objects.size, 3);

    // Restore v2 -> becomes v5, prunes v2? No, existing [4,3,2] keeps [4,3] + new v5 = [5,4,3]
    const v2 = vers.body.versions.find((v) => v.versionNumber === 2);
    const restore = await request(app)
      .post(`/api/files/${fileId}/restore/${v2.id}`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(restore.status, 201);
    assert.equal(restore.body.version.versionNumber, 5);
    assert.equal(restore.body.version.sizeBytes, 2048);

    const after = await request(app)
      .get(`/api/files/${fileId}/versions`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.deepEqual(after.body.versions.map((v) => v.versionNumber), [5, 4, 3]);
    assert.equal(storage.objects.size, 3);
  });

  it('7. Ten-minute share link stores hashed token, works publicly, returns 404 invalid & 410 expired', async () => {
    const owner = await registerUser('Sharer', 'share@abes.ac.in');
    const ws = await createWorkspace(owner.token);

    const up = await request(app)
      .post('/api/files')
      .set('Authorization', `Bearer ${owner.token}`)
      .field('tenantId', ws.tenant.id)
      .attach('file', makePdf(2048, 'public'), { filename: 'syllabus.pdf', contentType: 'application/pdf' });

    const shareRes = await request(app)
      .post(`/api/files/${up.body.file.id}/share`)
      .set('Authorization', `Bearer ${owner.token}`);
    assert.equal(shareRes.status, 201);

    const rawToken = shareRes.body.share.shareUrl.split('/s/')[1];
    // Raw token is NOT stored in DB, only SHA-256 hash
    const dbLink = db.tables.share_links[0];
    assert.notEqual(dbLink.token_hash, rawToken);
    assert.equal(dbLink.token_hash, hashToken(rawToken));

    // TTL is ~10 minutes
    const ttlMs = new Date(dbLink.expires_at).getTime() - new Date(dbLink.created_at).getTime();
    assert.ok(Math.abs(ttlMs - SHARE_LINK_EXPIRY_MS) < 5000);

    // Invalid token -> HTTP 404
    const invalid = await request(app).get('/s/' + 'a'.repeat(64));
    assert.equal(invalid.status, 404);

    // Valid token -> public 302 redirect (no auth header!)
    const valid = await request(app).get(`/s/${rawToken}`);
    assert.equal(valid.status, 302);
    assert.ok(valid.headers.location.includes('https://mock.supabase.co/'));

    // Force expiry -> HTTP 410 Gone
    dbLink.expires_at = new Date(Date.now() - 1000).toISOString();
    const expired = await request(app).get(`/s/${rawToken}`);
    assert.equal(expired.status, 410);
    assert.equal(expired.body.code, 'SHARE_EXPIRED');
  });

  it('8. Strict cross-tenant isolation prevents IDOR across clubs & records activity logs', async () => {
    const alice = await registerUser('Alice', 'a@abes.ac.in');
    const bob = await registerUser('Bob', 'b@abes.ac.in');

    const clubA = await createWorkspace(alice.token, 'Club A');
    const clubB = await createWorkspace(bob.token, 'Club B');

    const fileA = await request(app)
      .post('/api/files')
      .set('Authorization', `Bearer ${alice.token}`)
      .field('tenantId', clubA.tenant.id)
      .attach('file', makePdf(1024, 'secret'), { filename: 'secret.pdf', contentType: 'application/pdf' });
    assert.equal(fileA.status, 201);

    // Bob cannot list Club A files, download, share, delete, or view activity
    assert.equal(
      (await request(app).get(`/api/files?tenantId=${clubA.tenant.id}`).set('Authorization', `Bearer ${bob.token}`)).status,
      403
    );
    assert.equal(
      (await request(app).get(`/api/files/${fileA.body.file.id}/download`).set('Authorization', `Bearer ${bob.token}`)).status,
      404
    );
    assert.equal(
      (await request(app).delete(`/api/files/${fileA.body.file.id}`).set('Authorization', `Bearer ${bob.token}`)).status,
      404
    );
    assert.equal(
      (await request(app).post(`/api/files/${fileA.body.file.id}/share`).set('Authorization', `Bearer ${bob.token}`)).status,
      404
    );
    assert.equal(
      (await request(app).get(`/api/tenants/${clubA.tenant.id}/activity`).set('Authorization', `Bearer ${bob.token}`)).status,
      403
    );

    // Bob cannot spoof tenantId upload into Club A
    assert.equal(
      (
        await request(app)
          .post('/api/files')
          .set('Authorization', `Bearer ${bob.token}`)
          .field('tenantId', clubA.tenant.id)
          .attach('file', makePdf(512, 'hack'), { filename: 'hack.pdf', contentType: 'application/pdf' })
      ).status,
      403
    );

    // Club B has zero files and zero activity from Club A
    const bobFiles = await request(app)
      .get(`/api/files?tenantId=${clubB.tenant.id}`)
      .set('Authorization', `Bearer ${bob.token}`);
    assert.equal(bobFiles.body.files.length, 0);

    // Alice's activity log tracks upload + tenant_create
    const acts = await request(app)
      .get(`/api/tenants/${clubA.tenant.id}/activity`)
      .set('Authorization', `Bearer ${alice.token}`);
    assert.equal(acts.status, 200);
    const actions = acts.body.activity.map((a) => a.action);
    assert.ok(actions.includes('tenant_create'));
    assert.ok(actions.includes('upload'));
  });
});
