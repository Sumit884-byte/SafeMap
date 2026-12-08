/**
 * Administration: moderation queue, feedback, emergency information, platform statistics, roles.
 * Roles: moderator (reports, feedback, stats) and admin (everything, including emergency data and roles).
 * Reporter identities are never returned.
 */
import { HttpError, bad, str, oneOf, newId, EMAIL_RE, reply } from '../util.js';
import { audit } from '../db.js';

const REPORT_STATUSES = ['pending', 'verified', 'rejected', 'resolved'];
const DAY = 86400_000;

export function registerAdmin(router, { db }) {
  router.add('GET', '/api/admin/reports', { role: 'moderator' }, ({ url }) => {
    const status = url.searchParams.get('status');
    const where = status ? 'WHERE r.status = ?' : '';
    const rows = db.prepare(
      `SELECT r.*, (r.user_id IS NOT NULL) AS registered FROM reports r ${where} ORDER BY r.created_at DESC LIMIT 200`
    ).all(...(status ? [oneOf(status, 'status', REPORT_STATUSES)] : []));
    return {
      reports: rows.map(r => ({
        id: r.id, category: r.category, description: r.description, lat: r.lat, lng: r.lng,
        occurredAt: r.occurred_at, createdAt: r.created_at, status: r.status, publicNote: r.public_note,
        confirmations: r.confirmations, imageUrl: r.image_id ? `/api/images/${r.image_id}` : null, registered: !!r.registered
      }))
    };
  });

  router.add('PATCH', '/api/admin/reports/:id', { role: 'moderator' }, ({ params, body, user }) => {
    const r = db.prepare('SELECT id FROM reports WHERE id = ?').get(params.id);
    if (!r) throw new HttpError(404, 'Report not found');
    const status = oneOf(body.status, 'status', REPORT_STATUSES);
    const note = str(body.publicNote, 'Note', { max: 300 });
    db.prepare('UPDATE reports SET status = ?, public_note = ?, updated_at = ? WHERE id = ?').run(status, note, Date.now(), r.id);
    audit(db, user.id, `report.${status}`, r.id);
    return { ok: true };
  });

  router.add('GET', '/api/admin/feedback', { role: 'moderator' }, () => ({
    items: db.prepare('SELECT id, kind, report_id AS reportId, message, contact, status, created_at AS createdAt FROM feedback ORDER BY created_at DESC LIMIT 200').all()
  }));

  router.add('PATCH', '/api/admin/feedback/:id', { role: 'moderator' }, ({ params, body, user }) => {
    const status = oneOf(body.status, 'status', ['open', 'reviewed', 'closed']);
    const res = db.prepare('UPDATE feedback SET status = ? WHERE id = ?').run(status, params.id);
    if (!res.changes) throw new HttpError(404, 'Feedback not found');
    audit(db, user.id, `feedback.${status}`, params.id);
    return { ok: true };
  });

  // ----- Emergency information -----
  const emergencyFields = (body) => {
    const country = str(body.country, 'Country', { required: true, max: 2 }).toUpperCase();
    if (!/^[A-Z]{2}$/.test(country)) throw bad('Country must be a two-letter ISO code');
    const number = str(body.number, 'Number', { required: true, max: 20 });
    if (!/^[#*+\d][\d\s#*+-]{0,19}$/.test(number)) throw bad('Number may only contain digits, spaces, + # * and -');
    const sourceUrl = str(body.sourceUrl, 'Source link', { max: 300 });
    if (sourceUrl && !/^https:\/\//i.test(sourceUrl)) throw bad('Source link must start with https://');
    const status = oneOf(body.status || 'unverified', 'status', ['verified', 'unverified', 'outdated']);
    const verifiedAt = str(body.verifiedAt, 'Verification date', { max: 10 });
    if (verifiedAt && !/^\d{4}-\d{2}-\d{2}$/.test(verifiedAt)) throw bad('Verification date must look like 2026-01-31');
    const source = str(body.source, 'Source', { max: 200 });
    // A "verified" record without a source or date would be a claim nobody can check
    if (status === 'verified' && (!source || !verifiedAt)) throw bad('Verified records need a source and a verification date');
    return {
      country, number, status, source, sourceUrl, verifiedAt: verifiedAt || null,
      category: oneOf(body.category, 'Category', ['emergency', 'police', 'ambulance', 'fire', 'women', 'tourist', 'child', 'mental_health', 'other']),
      label: str(body.label, 'Label', { max: 100 }),
      instructions: str(body.instructions, 'Instructions', { max: 500 })
    };
  };

  router.add('POST', '/api/admin/emergency', { role: 'admin' }, ({ body, user }) => {
    const f = emergencyFields(body);
    if (db.prepare('SELECT 1 FROM emergency_info WHERE country = ? AND category = ? AND number = ?').get(f.country, f.category, f.number)) {
      throw new HttpError(409, 'That number is already recorded for this country and category');
    }
    const id = newId();
    db.prepare('INSERT INTO emergency_info (id, country, category, number, label, source, source_url, verified_at, instructions, status, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .run(id, f.country, f.category, f.number, f.label, f.source, f.sourceUrl, f.verifiedAt, f.instructions, f.status, Date.now());
    audit(db, user.id, 'emergency.create', `${f.country}:${f.number}`);
    return reply(201, { id });
  });

  router.add('PUT', '/api/admin/emergency/:id', { role: 'admin' }, ({ params, body, user }) => {
    const f = emergencyFields(body);
    const res = db.prepare('UPDATE emergency_info SET country=?, category=?, number=?, label=?, source=?, source_url=?, verified_at=?, instructions=?, status=?, updated_at=? WHERE id=?')
      .run(f.country, f.category, f.number, f.label, f.source, f.sourceUrl, f.verifiedAt, f.instructions, f.status, Date.now(), params.id);
    if (!res.changes) throw new HttpError(404, 'Record not found');
    audit(db, user.id, 'emergency.update', params.id);
    return { ok: true };
  });

  router.add('DELETE', '/api/admin/emergency/:id', { role: 'admin' }, ({ params, user }) => {
    const res = db.prepare('DELETE FROM emergency_info WHERE id = ?').run(params.id);
    if (!res.changes) throw new HttpError(404, 'Record not found');
    audit(db, user.id, 'emergency.delete', params.id);
    return { ok: true };
  });

  // ----- Roles -----
  router.add('POST', '/api/admin/role', { role: 'admin' }, ({ body, user }) => {
    const email = str(body.email, 'Email', { required: true, max: 254 }).toLowerCase();
    if (!EMAIL_RE.test(email)) throw bad('Enter a valid email address');
    const role = oneOf(body.role, 'role', ['user', 'moderator', 'admin']);
    const target = db.prepare('SELECT id, role FROM users WHERE email = ?').get(email);
    if (!target) throw new HttpError(404, 'No account with that email');
    if (target.id === user.id && role !== 'admin') throw bad('You cannot remove your own admin role');
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, target.id);
    audit(db, user.id, `role.${role}`, target.id);
    return { ok: true };
  });

  // ----- Statistics (counts only, no personal data) -----
  router.add('GET', '/api/admin/stats', { role: 'moderator' }, () => {
    const now = Date.now();
    const one = (sql, ...a) => db.prepare(sql).get(...a).n;
    const group = (sql, ...a) => Object.fromEntries(db.prepare(sql).all(...a).map(r => [r.k, r.n]));
    return {
      generatedAt: now,
      users: one('SELECT COUNT(*) AS n FROM users'),
      reports: {
        total: one('SELECT COUNT(*) AS n FROM reports'),
        byStatus: group('SELECT status AS k, COUNT(*) AS n FROM reports GROUP BY status'),
        byCategory: group('SELECT category AS k, COUNT(*) AS n FROM reports GROUP BY category'),
        last7Days: one('SELECT COUNT(*) AS n FROM reports WHERE created_at > ?', now - 7 * DAY),
        last30Days: one('SELECT COUNT(*) AS n FROM reports WHERE created_at > ?', now - 30 * DAY),
        pendingOlderThan7Days: one("SELECT COUNT(*) AS n FROM reports WHERE status = 'pending' AND created_at < ?", now - 7 * DAY),
        duplicatesMerged: one('SELECT COALESCE(SUM(confirmations),0) AS n FROM reports')
      },
      feedback: { byStatus: group('SELECT status AS k, COUNT(*) AS n FROM feedback GROUP BY status') },
      emergencyInfo: {
        byStatus: group('SELECT status AS k, COUNT(*) AS n FROM emergency_info GROUP BY status'),
        verifiedOlderThan12Months: one("SELECT COUNT(*) AS n FROM emergency_info WHERE status = 'verified' AND verified_at < ?", new Date(now - 365 * DAY).toISOString().slice(0, 10))
      }
    };
  });

  router.add('GET', '/api/admin/audit', { role: 'admin' }, () => ({
    entries: db.prepare('SELECT ts, actor, action, target FROM audit_log ORDER BY id DESC LIMIT 100').all()
  }));
}
