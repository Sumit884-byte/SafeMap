import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import net from 'node:net';
import { sendSmtp } from '../server/mailer.js';
import crypto from 'node:crypto';
import { loadConfig } from '../server/config.js';
import { createServer } from '../server/app.js';
import { totpCode, verifyTotp } from '../server/util.js';

let srv, base, tmp, mockLlm, mockLlmBody;
const KEY = crypto.randomBytes(32).toString('base64');

// Minimal cookie-aware client
function client() {
  let cookie = '';
  const call = async (method, url, body, headers = {}) => {
    const res = await fetch(base + url, {
      method,
      headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), 'X-SafeMap-Client': '1', ...(cookie ? { Cookie: cookie } : {}), ...headers },
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0];
    const type = res.headers.get('content-type') || '';
    const data = type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
    return { status: res.status, data, headers: res.headers };
  };
  return { get: (u) => call('GET', u), post: (u, b = {}) => call('POST', u, b), put: (u, b) => call('PUT', u, b), patch: (u, b) => call('PATCH', u, b), del: (u, b) => call('DELETE', u, b ?? {}), call };
}

const PASSWORD = 'correct horse battery';
let counter = 0;
async function newUser(c = client(), email = `user${++counter}@example.com`) {
  const r = await c.post('/api/auth/register', { email, password: PASSWORD });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return { c, email };
}

// A tiny JPEG with an EXIF segment containing a fake GPS marker
function jpegWithExif() {
  const exif = Buffer.concat([Buffer.from([0xff, 0xe1, 0x00, 0x18]), Buffer.from('Exif\0\0GPSLATITUDE12345', 'latin1')]);
  const jfif = Buffer.from([0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00]);
  const sos = Buffer.from([0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0xaa, 0xbb, 0xff, 0xd9]);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), exif, jfif, sos]);
}

before(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'safemap-test-'));
  fs.mkdirSync(path.join(tmp, 'dist', 'assets'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'dist', 'index.html'), '<!doctype html><title>t</title>');
  fs.writeFileSync(path.join(tmp, 'secret.txt'), 'top secret');

  mockLlm = http.createServer((req, res) => {
    let body = '';
    req.on('data', d => { body += d; });
    req.on('end', () => {
      mockLlmBody = JSON.parse(body);
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ choices: [{ message: { content: 'Move to a lit public place and call local emergency services.' } }] }));
    });
  });
  await new Promise(r => mockLlm.listen(0, r));

  const config = loadConfig({
    DATA_DIR: path.join(tmp, 'data'), DIST_DIR: path.join(tmp, 'dist'), DATA_ENCRYPTION_KEY: KEY,
    ADMIN_EMAILS: 'boss@example.com', LLM_API_KEY: 'test-key', LLM_API_URL: `http://127.0.0.1:${mockLlm.address().port}`
  }, tmp);
  srv = createServer(config);
  await new Promise(r => srv.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.server.address().port}`;
});

beforeEach(() => srv?.ctx.limiter.clear());

after(async () => {
  srv.ctx.limiter.clear();
  await new Promise(r => srv.server.close(r));
  await new Promise(r => mockLlm.close(r));
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('security headers and CSP on the app shell', async () => {
  const res = await fetch(base + '/');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
});

test('static server blocks path traversal and serves SPA fallback', async () => {
  const trav = await fetch(base + '/..%2fsecret.txt');
  assert.notEqual(trav.status, 200);
  assert.ok(!(await trav.text()).includes('top secret'));
  const spa = await fetch(base + '/some/route');
  assert.equal(spa.status, 200);
  assert.match(await spa.text(), /<title>t<\/title>/);
  const missing = await fetch(base + '/missing.js');
  assert.equal(missing.status, 404);
});

test('config endpoint reports capabilities without secrets', async () => {
  const r = await client().get('/api/config');
  assert.equal(r.status, 200);
  assert.equal(r.data.assistant.generative, true);
  assert.ok(!JSON.stringify(r.data).includes('test-key'));
});

test('auth: register, validation, duplicate, login, me, logout', async () => {
  const c = client();
  assert.equal((await c.post('/api/auth/register', { email: 'bad', password: PASSWORD })).status, 400);
  assert.equal((await c.post('/api/auth/register', { email: 'a@example.com', password: 'short' })).status, 400);
  const ok = await c.post('/api/auth/register', { email: 'Auth@Example.com', password: PASSWORD });
  assert.equal(ok.status, 201);
  assert.equal(ok.data.user.email, 'auth@example.com');
  assert.equal(ok.data.user.role, 'user');
  assert.ok(!('pass_hash' in ok.data.user));
  assert.match(ok.headers.get('set-cookie'), /HttpOnly/);
  assert.match(ok.headers.get('set-cookie'), /SameSite=Lax/);
  assert.equal((await c.get('/api/auth/me')).data.user.email, 'auth@example.com');
  assert.equal((await client().post('/api/auth/register', { email: 'auth@example.com', password: PASSWORD })).status, 409);

  await c.post('/api/auth/logout');
  assert.equal((await c.get('/api/auth/me')).data.user, null);
  const wrong = await client().post('/api/auth/login', { email: 'auth@example.com', password: 'nope-nope-nope' });
  assert.equal(wrong.status, 401);
  const unknown = await client().post('/api/auth/login', { email: 'nobody@example.com', password: PASSWORD });
  assert.equal(unknown.status, 401);
  assert.equal(unknown.data.error, wrong.data.error); // no account enumeration through login
  const login = await client().post('/api/auth/login', { email: 'auth@example.com', password: PASSWORD });
  assert.equal(login.status, 200);
});

test('passwords are stored as scrypt hashes, sessions as hashes', () => {
  const u = srv.db.prepare("SELECT pass_hash FROM users WHERE email = 'auth@example.com'").get();
  assert.match(u.pass_hash, /^scrypt\$/);
  assert.ok(!u.pass_hash.includes(PASSWORD));
  for (const s of srv.db.prepare('SELECT token_hash FROM sessions').all()) assert.equal(s.token_hash.length, 64);
});

test('CSRF: mutating requests without the client header are rejected', async () => {
  const res = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(res.status, 403);
  const cross = await fetch(base + '/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-SafeMap-Client': '1', Origin: 'https://evil.example' }, body: '{}' });
  assert.equal(cross.status, 403);
  const form = await fetch(base + '/api/feedback', { method: 'POST', headers: { 'Content-Type': 'text/plain', 'X-SafeMap-Client': '1' }, body: '{}' });
  assert.equal(form.status, 415);
});

test('login rate limiting kicks in', async () => {
  srv.ctx.limiter.clear();
  const c = client();
  let last;
  for (let i = 0; i < 12; i++) last = await c.post('/api/auth/login', { email: 'auth@example.com', password: 'wrong-password-1' });
  assert.equal(last.status, 429);
  srv.ctx.limiter.clear();
});

test('reports: validation', async () => {
  const c = client();
  const base1 = { category: 'lighting', lat: 51.5, lng: -0.12 };
  assert.equal((await c.post('/api/reports', { ...base1, category: 'nonsense' })).status, 400);
  assert.equal((await c.post('/api/reports', { ...base1, lat: 120 })).status, 400);
  assert.equal((await c.post('/api/reports', { ...base1, lat: 'abc' })).status, 400);
  assert.equal((await c.post('/api/reports', { ...base1, occurredAt: new Date(Date.now() + 86400_000).toISOString() })).status, 400);
  assert.equal((await c.post('/api/reports', { ...base1, category: 'other', description: 'short' })).status, 400);
  assert.equal((await c.post('/api/reports', { ...base1, description: 'x'.repeat(601) })).status, 400);
});

test('reports: create, redact personal details, round coordinates, merge duplicates', async () => {
  const c = client();
  const r = await c.post('/api/reports', {
    category: 'harassment', lat: 40.712812, lng: -74.006015,
    description: 'Group shouting here. Call me on +1 (555) 123-4567 or me@example.com'
  });
  assert.equal(r.status, 201);
  assert.equal(r.data.duplicate, false);
  assert.equal(r.data.redacted, true);
  assert.equal(r.data.report.status, 'pending');
  assert.ok(!r.data.report.description.includes('555'));
  assert.ok(!r.data.report.description.includes('@'));
  assert.equal(r.data.report.lat, 40.7128);
  assert.equal(r.data.report.lng, -74.006);

  // Same concern ~20 m away from a different client becomes a confirmation
  const dup = await client().post('/api/reports', { category: 'harassment', lat: 40.71295, lng: -74.006015, description: 'Same place' });
  assert.equal(dup.status, 200);
  assert.equal(dup.data.duplicate, true);
  assert.equal(dup.data.report.id, r.data.report.id);
  assert.equal(dup.data.report.confirmations, 1);

  // The same person cannot inflate the count
  const again = await client().post('/api/reports', { category: 'harassment', lat: 40.71295, lng: -74.006015 });
  assert.equal(again.data.alreadyCounted, true);
  assert.equal(again.data.report.confirmations, 1);

  // A different category at the same spot is a separate report
  const other = await c.post('/api/reports', { category: 'lighting', lat: 40.7128, lng: -74.006, description: 'Street lamp out' });
  assert.equal(other.data.duplicate, false);
});

test('reports: public list never exposes reporter identity, supports bbox, hides rejected', async () => {
  const { c } = await newUser();
  const made = await c.post('/api/reports', { category: 'road_hazard', lat: 10.001, lng: 20.001, description: 'Open manhole near the crossing' });
  assert.equal(made.status, 201);
  const list = await client().get('/api/reports?bbox=19.9,9.9,20.1,10.1');
  assert.equal(list.data.reports.length, 1);
  assert.deepEqual(Object.keys(list.data.reports[0]).filter(k => /user|email|owner/i.test(k)), []);
  assert.equal((await client().get('/api/reports?bbox=1,2,3')).status, 400);
  assert.equal((await client().get('/api/reports?bbox=50,50,51,51')).data.reports.length, 0);
  const mine = await c.get('/api/reports/mine');
  assert.equal(mine.data.reports.length, 1);
  assert.equal((await client().get('/api/reports/mine')).status, 401);
  const st = await client().get(`/api/reports/${made.data.report.id}/status`);
  assert.equal(st.data.status, 'pending');
  assert.equal((await client().get('/api/reports/doesnotexist/status')).status, 404);
});

test('reports: image upload strips metadata and rejects non-JPEG / bad data', async () => {
  const c = client();
  const b64 = jpegWithExif().toString('base64');
  const r = await c.post('/api/reports', { category: 'lighting', lat: -33.8, lng: 151.2, description: 'Dark lane', image: { data: b64 } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.ok(r.data.report.imageUrl);
  const img = await client().get(r.data.report.imageUrl);
  assert.equal(img.status, 200);
  assert.equal(img.headers.get('content-type'), 'image/jpeg');
  assert.equal(img.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(!img.data.includes('Exif') && !img.data.includes('GPSLATITUDE'), 'EXIF must be removed');
  assert.ok(img.data.includes(Buffer.from([0xff, 0xda])), 'image data kept');

  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40)]).toString('base64');
  assert.equal((await c.post('/api/reports', { category: 'lighting', lat: 1, lng: 1, image: { data: png } })).status, 400);
  const script = Buffer.from('<script>alert(1)</script>').toString('base64');
  assert.equal((await c.post('/api/reports', { category: 'lighting', lat: 2, lng: 2, image: { data: script } })).status, 400);
  assert.equal((await c.post('/api/reports', { category: 'lighting', lat: 3, lng: 3, image: { data: 'not base64 !!' } })).status, 400);
  const big = Buffer.concat([jpegWithExif(), Buffer.alloc(1_600_000)]).toString('base64');
  assert.equal((await c.post('/api/reports', { category: 'lighting', lat: 4, lng: 4, image: { data: big } })).status, 413);
});

test('admin: authorization and moderation workflow', async () => {
  const anon = client();
  assert.equal((await anon.get('/api/admin/reports')).status, 401);
  const { c: user } = await newUser();
  assert.equal((await user.get('/api/admin/reports')).status, 403);
  assert.equal((await user.get('/api/admin/stats')).status, 403);
  assert.equal((await user.post('/api/admin/emergency', {})).status, 403);

  const { c: admin } = await newUser(client(), 'boss@example.com');
  const me = await admin.get('/api/auth/me');
  assert.equal(me.data.user.role, 'admin');

  const made = await client().post('/api/reports', { category: 'suspicious', lat: 5.5, lng: 5.5, description: 'Someone loitering by the ATM at night' });
  const queue = await admin.get('/api/admin/reports?status=pending');
  const item = queue.data.reports.find(r => r.id === made.data.report.id);
  assert.ok(item);
  assert.equal(item.registered, false);
  assert.ok(!('userId' in item) && !('user_id' in item));

  assert.equal((await admin.patch(`/api/admin/reports/${item.id}`, { status: 'bogus' })).status, 400);
  assert.equal((await admin.patch(`/api/admin/reports/${item.id}`, { status: 'rejected', publicNote: 'Could not be corroborated' })).status, 200);
  const st = await client().get(`/api/reports/${item.id}/status`);
  assert.equal(st.data.status, 'rejected');
  assert.equal(st.data.publicNote, 'Could not be corroborated');
  const list = await client().get('/api/reports?bbox=5,5,6,6');
  assert.equal(list.data.reports.length, 0, 'rejected reports are hidden');

  const stats = await admin.get('/api/admin/stats');
  assert.equal(stats.status, 200);
  assert.ok(stats.data.reports.total >= 1);
  assert.ok(!JSON.stringify(stats.data).includes('@'));

  // Role management
  const { email } = await newUser();
  assert.equal((await admin.post('/api/admin/role', { email, role: 'moderator' })).status, 200);
  const modClient = client();
  await modClient.post('/api/auth/login', { email, password: PASSWORD });
  assert.equal((await modClient.get('/api/admin/reports')).status, 200);
  assert.equal((await modClient.post('/api/admin/emergency', {})).status, 403, 'moderators cannot manage emergency data');
  assert.equal((await admin.post('/api/admin/role', { email: 'boss@example.com', role: 'user' })).status, 400);
});

test('admin: emergency information requires source and date to be "verified"', async () => {
  const admin = client();
  await admin.post('/api/auth/login', { email: 'boss@example.com', password: PASSWORD });
  const f = { country: 'zz', category: 'emergency', number: '999' };
  assert.equal((await admin.post('/api/admin/emergency', { ...f, status: 'verified' })).status, 400);
  assert.equal((await admin.post('/api/admin/emergency', { ...f, number: '9; DROP TABLE users' })).status, 400);
  assert.equal((await admin.post('/api/admin/emergency', { ...f, sourceUrl: 'javascript:alert(1)' })).status, 400);
  const ok = await admin.post('/api/admin/emergency', { ...f, status: 'verified', source: 'Ministry of Testing', sourceUrl: 'https://example.org/numbers', verifiedAt: '2026-01-15' });
  assert.equal(ok.status, 201, JSON.stringify(ok.data));
  assert.equal((await admin.post('/api/admin/emergency', { ...f, status: 'unverified' })).status, 409);
  const list = await client().get('/api/emergency');
  const rec = list.data.items.find(i => i.country === 'ZZ');
  assert.equal(rec.status, 'verified');
  assert.equal(rec.verifiedAt, '2026-01-15');
  assert.equal((await admin.put(`/api/admin/emergency/${rec.id}`, { ...f, status: 'outdated', source: 'x' })).status, 200);
  assert.equal((await admin.del(`/api/admin/emergency/${rec.id}`)).status, 200);
  assert.equal((await client().get('/api/emergency')).data.items.length, 0);
});

test('feedback: validation and moderation', async () => {
  const c = client();
  assert.equal((await c.post('/api/feedback', { kind: 'feedback', message: 'short' })).status, 400);
  assert.equal((await c.post('/api/feedback', { kind: 'weird', message: 'This is a long enough message' })).status, 400);
  assert.equal((await c.post('/api/feedback', { kind: 'correction', message: 'This is a long enough message', reportId: 'nope' })).status, 400);
  assert.equal((await c.post('/api/feedback', { kind: 'suggestion', message: 'Please add the number for my region', contact: 'not-an-email' })).status, 400);
  const ok = await c.post('/api/feedback', { kind: 'suggestion', message: 'Please add the number for my region', contact: 'me@example.com' });
  assert.equal(ok.status, 201);
  const admin = client();
  await admin.post('/api/auth/login', { email: 'boss@example.com', password: PASSWORD });
  const list = await admin.get('/api/admin/feedback');
  assert.ok(list.data.items.some(i => i.id === ok.data.id));
  assert.equal((await admin.patch(`/api/admin/feedback/${ok.data.id}`, { status: 'closed' })).status, 200);
});

test('sync: requires auth, versions records, detects conflicts, encrypts at rest', async () => {
  assert.equal((await client().get('/api/sync')).status, 401);
  const { c: a } = await newUser();
  const first = await a.post('/api/sync', { changes: { contacts: [{ id: 'c1', data: { name: 'Mum', phone: '+441234567890' }, baseVersion: 0 }] } });
  assert.equal(first.status, 200);
  assert.deepEqual(first.data.accepted, [{ collection: 'contacts', id: 'c1', version: 1 }]);

  // Plaintext never reaches the database
  const raw = srv.db.prepare("SELECT payload FROM user_data WHERE record_id = 'c1'").get().payload;
  assert.ok(!raw.includes('Mum') && !raw.includes('441234567890'));
  assert.match(raw, /^v1\./);

  // Update on top of current version succeeds
  const upd = await a.post('/api/sync', { changes: { contacts: [{ id: 'c1', data: { name: 'Mum', phone: '+441111111111' }, baseVersion: 1 }] } });
  assert.equal(upd.data.accepted[0].version, 2);
  // A stale write from another device conflicts and the server copy is kept
  const stale = await a.post('/api/sync', { changes: { contacts: [{ id: 'c1', data: { name: 'Mother', phone: '+442222222222' }, baseVersion: 1 }] } });
  assert.equal(stale.data.conflicts.length, 1);
  assert.equal(stale.data.records.contacts[0].data.phone, '+441111111111');
  // An identical stale write is not a conflict
  const same = await a.post('/api/sync', { changes: { contacts: [{ id: 'c1', data: { name: 'Mum', phone: '+441111111111' }, baseVersion: 1 }] } });
  assert.equal(same.data.conflicts.length, 0);
  // Delete leaves a tombstone
  const del = await a.post('/api/sync', { changes: { contacts: [{ id: 'c1', deleted: true, baseVersion: 2 }] } });
  assert.equal(del.data.accepted[0].version, 3);
  assert.equal(del.data.records.contacts[0].deleted, true);

  assert.equal((await a.post('/api/sync', { changes: { hackers: [] } })).status, 400);
  assert.equal((await a.post('/api/sync', { changes: { notes: [{ id: '../x', data: {} }] } })).status, 400);
  assert.equal((await a.post('/api/sync', { changes: { notes: [{ id: 'n1', data: 'string' }] } })).status, 400);

  // Another user never sees it
  const { c: b } = await newUser();
  await a.post('/api/sync', { changes: { notes: [{ id: 'n1', data: { title: 'private' }, baseVersion: 0 }] } });
  assert.equal((await b.get('/api/sync')).data.records.notes.length, 0);
});

test('privacy: export includes own data; account deletion removes it', async () => {
  const { c, email } = await newUser();
  await c.post('/api/sync', { changes: { notes: [{ id: 'n9', data: { title: 'Hotel address' }, baseVersion: 0 }] } });
  await c.post('/api/reports', { category: 'lighting', lat: 60, lng: 60, description: 'Dark path' });
  const exp = await c.get('/api/me/export');
  assert.equal(exp.status, 200);
  assert.equal(exp.data.account.email, email);
  assert.equal(exp.data.syncedData[0].data.title, 'Hotel address');
  assert.equal(exp.data.reports.length, 1);
  assert.ok(!JSON.stringify(exp.data).includes('pass_hash'));

  assert.equal((await c.del('/api/me', { password: 'wrong-password-1' })).status, 401);
  assert.equal((await c.del('/api/me', { password: PASSWORD, deleteReports: true })).status, 200);
  assert.equal(srv.db.prepare('SELECT COUNT(*) AS n FROM users WHERE email = ?').get(email).n, 0);
  assert.equal(srv.db.prepare("SELECT COUNT(*) AS n FROM user_data WHERE record_id = 'n9'").get().n, 0);
  assert.equal(srv.db.prepare('SELECT COUNT(*) AS n FROM reports WHERE lat = 60').get().n, 0);
  assert.equal((await c.get('/api/auth/me')).data.user, null);
});

test('password change signs out other sessions', async () => {
  const { c, email } = await newUser();
  const other = client();
  await other.post('/api/auth/login', { email, password: PASSWORD });
  assert.equal((await c.post('/api/me/password', { current: 'wrong-password-1', next: 'another long password' })).status, 401);
  assert.equal((await c.post('/api/me/password', { current: PASSWORD, next: 'another long password' })).status, 200);
  assert.equal((await other.get('/api/auth/me')).data.user, null);
  assert.equal((await c.get('/api/auth/me')).data.user.email, email);
});

test('assistant: proxies to the configured model with reference material, validates input', async () => {
  const c = client();
  assert.equal((await c.post('/api/assistant', { question: '' })).status, 400);
  const r = await c.post('/api/assistant', {
    question: 'I am being followed',
    sources: [{ title: 'Feeling followed', kind: 'guide', text: 'Go to a busy lit place.' }],
    context: 'Country: GB'
  });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.match(r.data.answer, /emergency services/);
  assert.match(mockLlmBody.messages[0].content, /Never invent emergency numbers/);
  assert.match(mockLlmBody.messages[0].content, /Go to a busy lit place/);
  assert.equal(mockLlmBody.messages.at(-1).content, 'I am being followed');
  assert.ok(!JSON.stringify(r.data).includes('test-key'));
});

test('totp: matches the RFC 6238 test vector and tolerates one step of drift only', () => {
  const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'; // ASCII "12345678901234567890"
  assert.equal(totpCode(secret, 59_000), '287082');
  assert.equal(totpCode(secret, 1111111109_000), '081804');
  assert.ok(verifyTotp(secret, '287082', 59_000));
  assert.ok(verifyTotp(secret, '287082', 59_000 + 30_000));
  assert.ok(!verifyTotp(secret, '287082', 59_000 + 90_000));
  assert.ok(!verifyTotp(secret, 'abcdef', 59_000));
});

test('two-factor sign-in: setup, enable with a valid code, login needs the code, disable', async () => {
  const { c, email } = await newUser();
  const setup = await c.post('/api/me/totp/setup');
  assert.equal(setup.status, 200);
  assert.match(setup.data.otpauth, /^otpauth:\/\/totp\//);
  // Secret is encrypted in the database
  const stored = srv.db.prepare('SELECT totp_secret, totp_enabled FROM users WHERE email = ?').get(email);
  assert.ok(!stored.totp_secret.includes(setup.data.secret));
  assert.equal(stored.totp_enabled, 0);
  assert.equal((await c.post('/api/me/totp/enable', { code: '000000' })).status, 400);
  assert.equal((await c.post('/api/me/totp/enable', { code: totpCode(setup.data.secret) })).status, 200);
  assert.equal((await c.get('/api/auth/me')).data.user.totpEnabled, true);

  const d = client();
  const noCode = await d.post('/api/auth/login', { email, password: PASSWORD });
  assert.equal(noCode.status, 401);
  assert.equal(noCode.data.needsCode, true);
  assert.equal((await d.get('/api/auth/me')).data.user, null);
  assert.equal((await d.post('/api/auth/login', { email, password: PASSWORD, code: '123456' })).status, 401);
  assert.equal((await d.post('/api/auth/login', { email, password: 'wrong-password-1', code: totpCode(setup.data.secret) })).status, 401);
  assert.equal((await d.post('/api/auth/login', { email, password: PASSWORD, code: totpCode(setup.data.secret) })).status, 200);

  assert.equal((await c.post('/api/me/totp/disable', { password: PASSWORD, code: '000000' })).status, 401);
  assert.equal((await c.post('/api/me/totp/disable', { password: PASSWORD, code: totpCode(setup.data.secret) })).status, 200);
  assert.equal((await client().post('/api/auth/login', { email, password: PASSWORD })).status, 200);
});
const lastMailLink = () => srv.ctx.mailer.sent.at(-1).text.match(/#\/(?:reset|verify)\?token=([\w-]+)/)[1];

test('password reset: generic answer, one-time link, new password works, old sessions end', async () => {
  const { c, email } = await newUser();
  const before = srv.ctx.mailer.sent.length;
  const unknown = await client().post('/api/auth/forgot', { email: 'ghost@example.com' });
  assert.equal(unknown.status, 200);
  assert.equal(srv.ctx.mailer.sent.length, before, 'no email for unknown accounts');
  const known = await client().post('/api/auth/forgot', { email });
  assert.deepEqual(known.data, unknown.data, 'same answer for known and unknown accounts');
  assert.equal(srv.ctx.mailer.sent.length, before + 1);
  assert.equal(srv.ctx.mailer.sent.at(-1).to, email);
  const token = lastMailLink();
  const stored = srv.db.prepare('SELECT token_hash FROM email_tokens').all().map(r => r.token_hash);
  assert.ok(!stored.includes(token), 'token is stored hashed');

  assert.equal((await client().post('/api/auth/reset', { token: 'bogus', password: 'a brand new password' })).status, 400);
  assert.equal((await client().post('/api/auth/reset', { token, password: 'short' })).status, 400);
  assert.equal((await client().post('/api/auth/reset', { token, password: 'a brand new password' })).status, 200);
  assert.equal((await client().post('/api/auth/reset', { token, password: 'another new password' })).status, 400, 'link works once');
  assert.equal((await c.get('/api/auth/me')).data.user, null, 'old sessions are signed out');
  assert.equal((await client().post('/api/auth/login', { email, password: PASSWORD })).status, 401);
  assert.equal((await client().post('/api/auth/login', { email, password: 'a brand new password' })).status, 200);
});

test('password reset: expired links are refused', async () => {
  const { email } = await newUser();
  await client().post('/api/auth/forgot', { email });
  const token = lastMailLink();
  srv.db.prepare('UPDATE email_tokens SET expires_at = ?').run(Date.now() - 1000);
  assert.equal((await client().post('/api/auth/reset', { token, password: 'a brand new password' })).status, 400);
});

test('email verification: send link, verify once', async () => {
  const { c } = await newUser();
  assert.equal((await c.get('/api/auth/me')).data.user.emailVerified, false);
  assert.equal((await c.post('/api/me/verify/send')).status, 200);
  const token = lastMailLink();
  assert.equal((await client().post('/api/auth/verify', { token })).status, 200);
  assert.equal((await c.get('/api/auth/me')).data.user.emailVerified, true);
  assert.equal((await client().post('/api/auth/verify', { token })).status, 400);
  assert.equal((await c.post('/api/me/verify/send')).status, 409);
});

test('email is reported as unavailable in production without SMTP', () => {
  const cfg = loadConfig({ NODE_ENV: 'production', DATA_DIR: path.join(tmp, 'prod'), DATA_ENCRYPTION_KEY: KEY }, tmp);
  const s = createServer(cfg);
  assert.equal(s.ctx.mailer, null);
  s.server.close();
});

test('smtp client: speaks the protocol, escapes headers and leading dots, refuses plaintext credentials', async () => {
  const received = [];
  const server = net.createServer((sock) => {
    let data = ''; let inData = false;
    sock.write('220 mock ESMTP\r\n');
    sock.on('data', (d) => {
      data += d.toString();
      while (data.includes('\r\n')) {
        if (inData) {
          const end = data.indexOf('\r\n.\r\n');
          if (end < 0) return;
          received.push(data.slice(0, end)); data = data.slice(end + 5); inData = false; sock.write('250 queued\r\n'); continue;
        }
        const i = data.indexOf('\r\n'); const line = data.slice(0, i); data = data.slice(i + 2); received.push(line);
        if (/^EHLO/.test(line)) sock.write('250-mock\r\n250 AUTH PLAIN\r\n');
        else if (/^AUTH/.test(line)) sock.write('235 ok\r\n');
        else if (/^DATA/.test(line)) { inData = true; sock.write('354 go\r\n'); }
        else if (/^QUIT/.test(line)) sock.end('221 bye\r\n');
        else sock.write('250 ok\r\n');
      }
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const cfg = { host: '127.0.0.1', port: server.address().port, secure: false, user: '', pass: '', from: 'no-reply@safemap.test' };
  await sendSmtp(cfg, { to: 'a@example.com\r\nBcc: evil@example.com', subject: 'Hi\r\nBcc: evil@example.com', text: 'line one\n.starts with a dot\nend' });
  const all = received.join('\n');
  assert.ok(all.includes('MAIL FROM:<no-reply@safemap.test>'));
  assert.ok(!/^Bcc:/m.test(all), 'header injection blocked');
  assert.ok(all.includes('\r\n..starts with a dot') || all.includes('..starts with a dot'), 'dot stuffing');
  await assert.rejects(sendSmtp({ ...cfg, user: 'u', pass: 'p' }, { to: 'a@example.com', subject: 's', text: 't' }), /unencrypted/);
  server.close();
});
test('live sharing: create, update, view, stop erases the position, expiry erases it, bad input and keys rejected', async () => {
  const c = client();
  assert.equal((await c.post('/api/share', { minutes: 1 })).status, 400);
  assert.equal((await c.post('/api/share', { minutes: 9999 })).status, 400);
  const s = await c.post('/api/share', { minutes: 30, label: 'Walking home' });
  assert.equal(s.status, 200);
  const { viewToken, ownerKey } = s.data;
  const stored = srv.db.prepare('SELECT id, owner_hash FROM shares').all().map(r => r.id + r.owner_hash).join();
  assert.ok(!stored.includes(viewToken) && !stored.includes(ownerKey), 'tokens are stored hashed');

  let v = await client().get(`/api/share/view/${viewToken}`);
  assert.equal(v.data.active, true);
  assert.equal(v.data.position, null, 'no position until the owner sends one');
  assert.equal((await client().get('/api/share/view/not-a-token')).status, 404);

  assert.equal((await c.post('/api/share/location', { ownerKey: 'wrong', lat: 1, lng: 1 })).status, 404);
  assert.equal((await c.post('/api/share/location', { ownerKey, lat: 123, lng: 1 })).status, 400);
  assert.equal((await c.post('/api/share/location', { ownerKey, lat: 51.5, lng: -0.12, accuracy: 12 })).status, 200);
  v = await client().get(`/api/share/view/${viewToken}`);
  assert.deepEqual(v.data.position, { lat: 51.5, lng: -0.12, accuracy: 12 });
  assert.equal(v.data.label, 'Walking home');
  assert.ok(!JSON.stringify(v.data).includes(ownerKey));

  // Only the latest point is kept
  await c.post('/api/share/location', { ownerKey, lat: 51.6, lng: -0.13 });
  assert.equal(srv.db.prepare('SELECT COUNT(*) AS n FROM shares').get().n, 1);

  assert.equal((await c.post('/api/share/stop', { ownerKey })).status, 200);
  v = await client().get(`/api/share/view/${viewToken}`);
  assert.equal(v.data.active, false);
  assert.equal(v.data.position, null);
  assert.equal(v.data.ended, 'stopped');
  assert.equal(srv.db.prepare('SELECT lat FROM shares').get().lat, null, 'coordinates erased in the database');
  assert.equal((await c.post('/api/share/location', { ownerKey, lat: 1, lng: 1 })).status, 410);

  // Expiry erases coordinates too
  const s2 = await c.post('/api/share', { minutes: 5 });
  await c.post('/api/share/location', { ownerKey: s2.data.ownerKey, lat: 10, lng: 10 });
  srv.db.prepare('UPDATE shares SET expires_at = ? WHERE lat IS NOT NULL').run(Date.now() - 1000);
  const v2 = await client().get(`/api/share/view/${s2.data.viewToken}`);
  assert.equal(v2.data.active, false);
  assert.equal(v2.data.position, null);
  assert.equal(v2.data.ended, 'expired');
  assert.equal(srv.db.prepare('SELECT COUNT(*) AS n FROM shares WHERE lat IS NOT NULL').get().n, 0);
});
test('demo mode: shared account exists, is published in config, and cannot be locked or used to store data', async () => {
  const cfg = loadConfig({ DATA_DIR: path.join(tmp, 'demo'), DATA_ENCRYPTION_KEY: KEY, DIST_DIR: path.join(tmp, 'dist'), DEMO_MODE: '1' }, tmp);
  const demo = createServer(cfg);
  await demo.ctx.ready;
  await new Promise(r => demo.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${demo.server.address().port}`;
  const call = async (method, p, body, cookie) => {
    const res = await fetch(url + p, { method, headers: { 'Content-Type': 'application/json', 'X-SafeMap-Client': '1', ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, data: await res.json(), cookie: (res.headers.get('set-cookie') || '').split(';')[0] };
  };
  try {
    const config = await call('GET', '/api/config');
    assert.deepEqual(config.data.demo, { email: 'demo@safemap.app', password: 'safemap-demo-2026' });

    const login = await call('POST', '/api/auth/login', { email: 'demo@safemap.app', password: 'safemap-demo-2026' });
    assert.equal(login.status, 200);
    const ck = login.cookie;
    assert.equal((await call('GET', '/api/sync', null, ck)).status, 403);
    assert.equal((await call('POST', '/api/sync', { changes: {} }, ck)).status, 403);
    assert.equal((await call('POST', '/api/me/password', { current: 'safemap-demo-2026', next: 'hijacked password!' }, ck)).status, 403);
    assert.equal((await call('POST', '/api/me/totp/setup', {}, ck)).status, 403);
    assert.equal((await call('DELETE', '/api/me', { password: 'safemap-demo-2026' }, ck)).status, 403);

    // Wrong-password guesses cannot lock other visitors out of the shared account
    for (let i = 0; i < 12; i++) await call('POST', '/api/auth/login', { email: 'demo@safemap.app', password: 'wrong-password-1' });
    demo.ctx.limiter.clear(); // the per-IP limit is separate and still applies
    assert.equal((await call('POST', '/api/auth/login', { email: 'demo@safemap.app', password: 'safemap-demo-2026' })).status, 200);

    // No reset email is ever sent for the demo account
    const before = demo.ctx.mailer.sent.length;
    assert.equal((await call('POST', '/api/auth/forgot', { email: 'demo@safemap.app' })).status, 200);
    assert.equal(demo.ctx.mailer.sent.length, before);

    // Normal sign-up still works and those accounts have every feature
    const reg = await call('POST', '/api/auth/register', { email: 'visitor@example.com', password: 'correct horse battery' });
    assert.equal(reg.status, 201);
    assert.equal((await call('GET', '/api/sync', null, reg.cookie)).status, 200);

    // Restarting re-seeds the published password even if it was changed in the database
    demo.db.prepare("UPDATE users SET pass_hash = 'x' WHERE email = 'demo@safemap.app'").run();
    await (await import('../server/handlers/auth.js')).seedDemo(demo.db, cfg);
    assert.equal((await call('POST', '/api/auth/login', { email: 'demo@safemap.app', password: 'safemap-demo-2026' })).status, 200);
  } finally {
    await new Promise(r => demo.server.close(r));
  }
});

test('config: PUBLIC_URL falls back to the Render URL; demo is off unless asked for', () => {
  const a = loadConfig({ DATA_DIR: path.join(tmp, 'c1'), DATA_ENCRYPTION_KEY: KEY, RENDER_EXTERNAL_URL: 'https://safemap.onrender.com/' }, tmp);
  assert.equal(a.publicUrl, 'https://safemap.onrender.com');
  assert.equal(a.demo, null);
});