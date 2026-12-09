/**
 * Accounts: registration, login (scrypt password hashes), sessions (hashed tokens in HttpOnly cookies),
 * password change, data export and account deletion.
 */
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { HttpError, bad, str, newId, sha256, cookie, EMAIL_RE, decrypt, encrypt, reply, base32Encode, verifyTotp } from '../util.js';
import { audit } from '../db.js';

const scrypt = promisify(crypto.scrypt);
const SESSION_DAYS = 30;
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p });
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
  const [, N, r, p, salt, hash] = String(stored).split('$');
  const expected = Buffer.from(hash, 'base64');
  const actual = await scrypt(password, Buffer.from(salt, 'base64'), expected.length, { N: +N, r: +r, p: +p });
  return crypto.timingSafeEqual(actual, expected);
}

// A throwaway hash so unknown emails take as long to reject as wrong passwords
const DUMMY = await hashPassword('safemap-dummy-password');

export function sessionUser(db, token) {
  const row = db.prepare(
    `SELECT u.id, u.email, u.role, u.totp_enabled, u.email_verified FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`
  ).get(sha256(token), Date.now());
  return row ? { id: row.id, email: row.email, role: row.role, totpEnabled: !!row.totp_enabled, emailVerified: !!row.email_verified } : null;
}

function startSession(db, userId, secure) {
  const token = crypto.randomBytes(32).toString('base64url');
  const now = Date.now();
  db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?,?,?,?)')
    .run(sha256(token), userId, now, now + SESSION_DAYS * 86400_000);
  // Opportunistic cleanup of expired sessions
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now);
  return cookie('sm_session', token, { maxAgeS: SESSION_DAYS * 86400, secure });
}

function checkEmail(raw) {
  const email = str(raw, 'Email', { required: true, max: 254 }).toLowerCase();
  if (!EMAIL_RE.test(email)) throw bad('Enter a valid email address');
  return email;
}

function checkPassword(raw, name = 'Password') {
  if (typeof raw !== 'string') throw bad(`${name} is required`);
  if (raw.length < 10) throw bad(`${name} must be at least 10 characters`);
  if (raw.length > 200) throw bad(`${name} is too long`);
  return raw;
}

// Demo mode: make sure the shared demo account exists with the published password
export async function seedDemo(db, config) {
  if (!config.demo) return;
  const { email, password } = config.demo;
  const hash = await hashPassword(password);
  const row = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (row) db.prepare("UPDATE users SET pass_hash = ?, role = 'user', totp_enabled = 0, totp_secret = NULL WHERE id = ?").run(hash, row.id);
  else db.prepare("INSERT INTO users (id, email, pass_hash, role, created_at, email_verified) VALUES (?,?,?,'user',?,1)").run(newId(), email, hash, Date.now());
}

const DEMO_BLOCKED = 'This is the shared demo account, so this is turned off. Create your own account to use it.';
const publicUser = (u) => ({ id: u.id, email: u.email, role: u.role, totpEnabled: !!(u.totp_enabled ?? u.totpEnabled), emailVerified: !!(u.email_verified ?? u.emailVerified) });

export function registerAuth(router, { db, config, limiter, mailer }) {
  const isDemo = (email) => !!config.demo && String(email).toLowerCase() === config.demo.email;
  const noDemo = (user) => { if (isDemo(user.email)) throw new HttpError(403, DEMO_BLOCKED); };
  router.add('POST', '/api/auth/register', { limit: ['register', 8, 3600_000] }, async ({ body, secureCookie }) => {
    const email = checkEmail(body.email);
    const password = checkPassword(body.password);
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) throw new HttpError(409, 'An account with this email already exists');
    const id = newId();
    const role = config.adminEmails.includes(email) ? 'admin' : 'user';
    db.prepare('INSERT INTO users (id, email, pass_hash, role, created_at) VALUES (?,?,?,?,?)')
      .run(id, email, await hashPassword(password), role, Date.now());
    return reply(201, { user: { id, email, role } }, { 'Set-Cookie': startSession(db, id, secureCookie) });
  });

  router.add('POST', '/api/auth/login', { limit: ['login', 20, 15 * 60_000] }, async ({ body, secureCookie }) => {
    const email = checkEmail(body.email);
    const password = typeof body.password === 'string' ? body.password.slice(0, 200) : '';
    // Also throttle per account so a distributed guess against one email is slowed
    if (!isDemo(email) && !limiter.check(`login-acct:${email}`, 10, 15 * 60_000)) throw new HttpError(429, 'Too many attempts. Please try again later.');
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    const ok = await verifyPassword(password, user ? user.pass_hash : DUMMY);
    if (!user || !ok) throw new HttpError(401, 'Incorrect email or password');
    if (user.totp_enabled) {
      const secret = decrypt(config.encKey, user.totp_secret);
      if (!body.code) throw new HttpError(401, 'Enter the 6-digit code from your authenticator app', { needsCode: true });
      if (!verifyTotp(secret, body.code)) throw new HttpError(401, 'That code is not correct or has expired', { needsCode: true });
    }
    return reply(200, { user: publicUser(user) }, { 'Set-Cookie': startSession(db, user.id, secureCookie) });
  });

  router.add('POST', '/api/auth/logout', { body: false }, ({ req, secureCookie }) => {
    const m = /(?:^|;\s*)sm_session=([^;]+)/.exec(req.headers.cookie || '');
    if (m) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(decodeURIComponent(m[1])));
    return reply(200, { ok: true }, { 'Set-Cookie': cookie('sm_session', '', { maxAgeS: 0, secure: secureCookie }) });
  });

  router.add('GET', '/api/auth/me', {}, ({ user }) => ({ user: user ? publicUser(user) : null }));

  router.add('POST', '/api/me/password', { role: 'user', limit: ['password', 10, 3600_000] }, async ({ body, user, req, secureCookie }) => {
    noDemo(user);
    const row = db.prepare('SELECT pass_hash FROM users WHERE id = ?').get(user.id);
    if (!(await verifyPassword(String(body.current || ''), row.pass_hash))) throw new HttpError(401, 'Current password is incorrect');
    const next = checkPassword(body.next, 'New password');
    db.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').run(await hashPassword(next), user.id);
    // Sign out everywhere, then keep this device signed in
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id);
    return reply(200, { ok: true }, { 'Set-Cookie': startSession(db, user.id, secureCookie) });
  });

  // Everything we hold about the user, in one file
  router.add('GET', '/api/me/export', { role: 'user' }, ({ user }) => {
    const records = db.prepare('SELECT collection, record_id, payload, version, updated_at, deleted FROM user_data WHERE user_id = ?').all(user.id)
      .map(r => {
        let data = null;
        try { data = JSON.parse(decrypt(config.encKey, r.payload)); } catch { /* unreadable record */ }
        return { collection: r.collection, id: r.record_id, version: r.version, updatedAt: r.updated_at, deleted: !!r.deleted, data };
      });
    const reports = db.prepare('SELECT id, category, description, lat, lng, occurred_at, created_at, status, public_note FROM reports WHERE user_id = ?').all(user.id);
    const feedback = db.prepare('SELECT id, kind, message, status, created_at FROM feedback WHERE user_id = ?').all(user.id);
    const account = db.prepare('SELECT id, email, role, created_at FROM users WHERE id = ?').get(user.id);
    return { exportedAt: new Date().toISOString(), account, syncedData: records, reports, feedback };
  });

  router.add('DELETE', '/api/me', { role: 'user', limit: ['delete', 5, 3600_000] }, async ({ body, user, secureCookie }) => {
    noDemo(user);
    const row = db.prepare('SELECT pass_hash FROM users WHERE id = ?').get(user.id);
    if (!(await verifyPassword(String(body.password || ''), row.pass_hash))) throw new HttpError(401, 'Password is incorrect');
    if (body.deleteReports === true) {
      const ids = db.prepare('SELECT image_id FROM reports WHERE user_id = ?').all(user.id);
      for (const r of ids) if (r.image_id) db.prepare('DELETE FROM report_images WHERE id = ?').run(r.image_id);
      db.prepare('DELETE FROM reports WHERE user_id = ?').run(user.id);
    }
    db.prepare('DELETE FROM feedback WHERE user_id = ?').run(user.id);
    db.prepare('DELETE FROM users WHERE id = ?').run(user.id); // cascades sessions and synced data
    audit(db, 'user', 'account.delete', '');
    return reply(200, { ok: true }, { 'Set-Cookie': cookie('sm_session', '', { maxAgeS: 0, secure: secureCookie }) });
  });

  // ----- Two-factor sign-in (authenticator app) -----
  router.add('POST', '/api/me/totp/setup', { role: 'user', limit: ['totp', 10, 3600_000] }, ({ user }) => {
    noDemo(user);
    if (user.totpEnabled) throw new HttpError(409, 'Two-factor sign-in is already on');
    const secret = base32Encode(crypto.randomBytes(20));
    // Stored encrypted but not enabled until the user proves their app works
    db.prepare('UPDATE users SET totp_secret = ?, totp_enabled = 0 WHERE id = ?').run(encrypt(config.encKey, secret), user.id);
    return { secret, otpauth: `otpauth://totp/SafeMap:${encodeURIComponent(user.email)}?secret=${secret}&issuer=SafeMap` };
  });

  router.add('POST', '/api/me/totp/enable', { role: 'user', limit: ['totp', 10, 3600_000] }, ({ body, user }) => {
    const row = db.prepare('SELECT totp_secret FROM users WHERE id = ?').get(user.id);
    if (!row?.totp_secret) throw bad('Start setup first');
    if (!verifyTotp(decrypt(config.encKey, row.totp_secret), body.code)) throw new HttpError(400, 'That code is not correct. Check the time on your phone and try again.');
    db.prepare('UPDATE users SET totp_enabled = 1 WHERE id = ?').run(user.id);
    audit(db, user.id, 'totp.enable', '');
    return { ok: true };
  });

  router.add('POST', '/api/me/totp/disable', { role: 'user', limit: ['totp', 10, 3600_000] }, async ({ body, user }) => {
    const row = db.prepare('SELECT pass_hash, totp_secret, totp_enabled FROM users WHERE id = ?').get(user.id);
    if (!(await verifyPassword(String(body.password || ''), row.pass_hash))) throw new HttpError(401, 'Password is incorrect');
    if (row.totp_enabled && !verifyTotp(decrypt(config.encKey, row.totp_secret), body.code)) throw new HttpError(401, 'That code is not correct');
    db.prepare('UPDATE users SET totp_enabled = 0, totp_secret = NULL WHERE id = ?').run(user.id);
    audit(db, user.id, 'totp.disable', '');
    return { ok: true };
  });
  // ----- Password reset and email verification (need a configured mailer) -----
  const baseUrl = (req) => {
    if (config.publicUrl) return config.publicUrl;
    if (config.isProd) return null; // never build links from the Host header in production
    return `http://${req.headers.host}`;
  };
  const makeToken = (userId, kind, ttlMs) => {
    db.prepare('DELETE FROM email_tokens WHERE user_id = ? AND kind = ?').run(userId, kind);
    const token = crypto.randomBytes(32).toString('base64url');
    db.prepare('INSERT INTO email_tokens (token_hash, user_id, kind, expires_at) VALUES (?,?,?,?)').run(sha256(token), userId, kind, Date.now() + ttlMs);
    return token;
  };
  const useToken = (token, kind) => {
    const row = db.prepare('SELECT * FROM email_tokens WHERE token_hash = ? AND kind = ?').get(sha256(String(token || '')), kind);
    if (!row || row.used_at || row.expires_at < Date.now()) throw new HttpError(400, 'This link is invalid or has expired. Request a new one.');
    db.prepare('UPDATE email_tokens SET used_at = ? WHERE token_hash = ?').run(Date.now(), row.token_hash);
    return row;
  };
  const needMailer = (req) => {
    if (!mailer || !baseUrl(req)) throw new HttpError(503, 'Email is not set up on this server, so this is unavailable. Ask the administrator.');
  };

  router.add('POST', '/api/auth/forgot', { limit: ['forgot', 5, 3600_000] }, async ({ body, req }) => {
    needMailer(req);
    const email = checkEmail(body.email);
    if (!limiter.check(`forgot-acct:${email}`, 3, 3600_000)) return { ok: true };
    const user = isDemo(email) ? null : db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (user) {
      const token = makeToken(user.id, 'reset', 3600_000);
      try {
        await mailer.send({ to: email, subject: 'Reset your SafeMap password', text: `Someone asked to reset the password for this SafeMap account.\n\nOpen this link within one hour to choose a new password:\n${baseUrl(req)}/#/reset?token=${token}\n\nIf you did not ask for this, ignore this email. Your password has not changed.\n` });
      } catch (e) { console.error('[mail error]', e.message); }
    }
    // Same answer whether or not the account exists
    return { ok: true };
  });

  router.add('POST', '/api/auth/reset', { limit: ['reset', 10, 3600_000] }, async ({ body }) => {
    const password = checkPassword(body.password, 'New password');
    const row = useToken(body.token, 'reset');
    db.prepare('UPDATE users SET pass_hash = ?, email_verified = 1 WHERE id = ?').run(await hashPassword(password), row.user_id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.user_id);
    audit(db, row.user_id, 'password.reset', '');
    return { ok: true };
  });

  router.add('POST', '/api/me/verify/send', { role: 'user', limit: ['verify', 5, 3600_000] }, async ({ user, req }) => {
    needMailer(req);
    if (user.emailVerified) throw new HttpError(409, 'Your email is already verified');
    const token = makeToken(user.id, 'verify', 24 * 3600_000);
    await mailer.send({ to: user.email, subject: 'Verify your SafeMap email', text: `Open this link to verify your email address for SafeMap:\n${baseUrl(req)}/#/verify?token=${token}\n\nIf you did not create a SafeMap account, ignore this email.\n` });
    return { ok: true };
  });

  router.add('POST', '/api/auth/verify', { limit: ['verify-token', 20, 3600_000] }, ({ body }) => {
    const row = useToken(body.token, 'verify');
    db.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(row.user_id);
    return { ok: true };
  });}
