/**
 * Live location sharing with a trusted person.
 * Privacy defaults: opt-in, expires (5 minutes to 8 hours), the server keeps only the latest point (no history),
 * coordinates are erased when sharing stops or expires, and the viewer link carries a secret token in the URL
 * fragment so it is not sent in Referer headers or server logs.
 */
import crypto from 'node:crypto';
import { HttpError, bad, num, str, sha256, newId } from '../util.js';

const MAX_MINUTES = 480;

export function registerShare(router, { db }) {
  const purge = () => {
    const now = Date.now();
    // Erase positions as soon as a share ends; drop the rows a day later
    db.prepare('UPDATE shares SET lat = NULL, lng = NULL, accuracy = NULL WHERE (expires_at < ? OR stopped = 1) AND lat IS NOT NULL').run(now);
    db.prepare('DELETE FROM shares WHERE expires_at < ?').run(now - 86400_000);
  };

  router.add('POST', '/api/share', { limit: ['share', 10, 3600_000] }, ({ body }) => {
    purge();
    const minutes = num(body.minutes, 'Duration', 5, MAX_MINUTES);
    const label = str(body.label, 'Label', { max: 60 });
    const viewToken = crypto.randomBytes(24).toString('base64url');
    const ownerKey = crypto.randomBytes(24).toString('base64url');
    const now = Date.now();
    db.prepare('INSERT INTO shares (id, owner_hash, label, created_at, expires_at, updated_at) VALUES (?,?,?,?,?,?)')
      .run(sha256(viewToken), sha256(ownerKey), label, now, now + Math.round(minutes) * 60_000, now);
    return { viewToken, ownerKey, expiresAt: now + Math.round(minutes) * 60_000 };
  });

  const owned = (ownerKey) => {
    const row = db.prepare('SELECT * FROM shares WHERE owner_hash = ?').get(sha256(String(ownerKey || '')));
    if (!row) throw new HttpError(404, 'Sharing session not found');
    return row;
  };

  router.add('POST', '/api/share/location', { limit: ['shareloc', 1200, 3600_000] }, ({ body }) => {
    const row = owned(body.ownerKey);
    if (row.stopped || row.expires_at < Date.now()) throw new HttpError(410, 'Sharing has ended');
    const lat = num(body.lat, 'Latitude', -90, 90);
    const lng = num(body.lng, 'Longitude', -180, 180);
    const accuracy = body.accuracy == null ? null : num(body.accuracy, 'Accuracy', 0, 100000);
    db.prepare('UPDATE shares SET lat = ?, lng = ?, accuracy = ?, updated_at = ? WHERE id = ?').run(lat, lng, accuracy, Date.now(), row.id);
    return { ok: true, expiresAt: row.expires_at };
  });

  router.add('POST', '/api/share/stop', {}, ({ body }) => {
    const row = owned(body.ownerKey);
    db.prepare('UPDATE shares SET stopped = 1, lat = NULL, lng = NULL, accuracy = NULL WHERE id = ?').run(row.id);
    return { ok: true };
  });

  router.add('GET', '/api/share/view/:token', { limit: ['shareview', 600, 3600_000] }, ({ params }) => {
    purge();
    const row = db.prepare('SELECT * FROM shares WHERE id = ?').get(sha256(params.token));
    if (!row) throw new HttpError(404, 'This link is not valid');
    const active = !row.stopped && row.expires_at >= Date.now();
    return {
      active, label: row.label, expiresAt: row.expires_at, updatedAt: row.updated_at,
      position: active && row.lat != null ? { lat: row.lat, lng: row.lng, accuracy: row.accuracy } : null,
      ended: row.stopped ? 'stopped' : (row.expires_at < Date.now() ? 'expired' : null)
    };
  });
}
