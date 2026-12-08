/**
 * Community reports: submission with validation, duplicate handling, safe image upload,
 * public listing (never includes reporter identity) and status lookup.
 */
import crypto from 'node:crypto';
import { HttpError, bad, str, num, oneOf, newId, redactPersonal, distanceM, sniffImage, reply, rawReply } from '../util.js';

export const REPORT_CATEGORIES = ['lighting', 'suspicious', 'unsafe_area', 'road_hazard', 'harassment', 'transport', 'other'];
const DUPLICATE_RADIUS_M = 60;
const DUPLICATE_WINDOW_MS = 21 * 86400_000;
const MAX_IMAGE_BYTES = 1_500_000;

// Coordinates are rounded to ~11 m so a published report never pinpoints a doorway
const roundCoord = (v) => Math.round(v * 10000) / 10000;

// Drop EXIF/XMP/IPTC metadata (GPS position, device, time) from a JPEG; returns null if it is not a valid JPEG
export function stripJpegMetadata(buf) {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  const out = [buf.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1];
    if (marker === 0xda) { out.push(buf.subarray(i)); return Buffer.concat(out); } // start of scan: rest is image data
    if (marker === 0xd9) { out.push(buf.subarray(i)); return Buffer.concat(out); }
    const len = buf.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > buf.length) return null;
    const isMetadata = marker === 0xe1 || marker === 0xed || marker === 0xfe || (marker >= 0xe2 && marker <= 0xef && marker !== 0xe2);
    if (!isMetadata) out.push(buf.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  return null;
}

function publicReport(r) {
  return {
    id: r.id, category: r.category, description: r.description,
    lat: r.lat, lng: r.lng, occurredAt: r.occurred_at, createdAt: r.created_at,
    status: r.status, publicNote: r.public_note, confirmations: r.confirmations,
    imageUrl: r.image_id ? `/api/images/${r.image_id}` : null
  };
}

export function registerReports(router, { db, config }) {
  const voterKey = (user, ip) => crypto.createHmac('sha256', config.encKey).update(user ? `u:${user.id}` : `ip:${ip}`).digest('hex').slice(0, 32);

  router.add('POST', '/api/reports', { limit: ['report', 10, 3600_000], maxBody: 3_000_000 }, ({ body, user, ip }) => {
    const category = oneOf(body.category, 'Category', REPORT_CATEGORIES);
    const lat = num(body.lat, 'Latitude', -90, 90);
    const lng = num(body.lng, 'Longitude', -180, 180);
    const raw = str(body.description, 'Description', { max: 600 });
    if (category === 'other' && raw.length < 10) throw bad('Please describe the concern (at least 10 characters)');
    const { text: description, redacted } = redactPersonal(raw);

    const now = Date.now();
    let occurredAt = body.occurredAt ? Date.parse(body.occurredAt) : now;
    if (!Number.isFinite(occurredAt)) throw bad('Date and time are not valid');
    if (occurredAt > now + 5 * 60_000) throw bad('The date and time cannot be in the future');
    if (occurredAt < now - 365 * 86400_000) throw bad('Reports older than a year are not accepted');

    // Duplicate handling: same kind of concern within ~60 m in the last 3 weeks counts as a confirmation
    const dLat = DUPLICATE_RADIUS_M / 111_000;
    const dLng = DUPLICATE_RADIUS_M / (111_000 * Math.max(0.1, Math.cos(lat * Math.PI / 180)));
    const near = db.prepare(
      `SELECT * FROM reports WHERE category = ? AND status IN ('pending','verified') AND created_at > ?
       AND lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?`
    ).all(category, now - DUPLICATE_WINDOW_MS, lat - dLat, lat + dLat, lng - dLng, lng + dLng)
      .filter(r => distanceM(lat, lng, r.lat, r.lng) <= DUPLICATE_RADIUS_M);

    if (near.length) {
      const original = near[0];
      const key = voterKey(user, ip);
      const inserted = db.prepare('INSERT OR IGNORE INTO report_confirmations (report_id, voter_key, created_at) VALUES (?,?,?)').run(original.id, key, now);
      if (inserted.changes) db.prepare('UPDATE reports SET confirmations = confirmations + 1, updated_at = ? WHERE id = ?').run(now, original.id);
      const fresh = db.prepare('SELECT * FROM reports WHERE id = ?').get(original.id);
      return reply(200, { duplicate: true, alreadyCounted: !inserted.changes, report: publicReport(fresh), redacted });
    }

    let imageId = null;
    if (body.image) {
      const data = typeof body.image.data === 'string' ? body.image.data : '';
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw bad('Image data is not valid');
      const buf = Buffer.from(data, 'base64');
      if (buf.length > MAX_IMAGE_BYTES) throw new HttpError(413, 'Image is too large (max 1.5 MB)');
      if (sniffImage(buf) !== 'image/jpeg') throw bad('Only JPEG images are accepted');
      const clean = stripJpegMetadata(buf);
      if (!clean) throw bad('Image file is damaged');
      imageId = newId();
      db.prepare('INSERT INTO report_images (id, mime, data) VALUES (?,?,?)').run(imageId, 'image/jpeg', clean);
    }

    const id = newId();
    db.prepare(
      `INSERT INTO reports (id, user_id, category, description, lat, lng, occurred_at, created_at, updated_at, status, image_id)
       VALUES (?,?,?,?,?,?,?,?,?,'pending',?)`
    ).run(id, user?.id ?? null, category, description, roundCoord(lat), roundCoord(lng), occurredAt, now, now, imageId);
    const row = db.prepare('SELECT * FROM reports WHERE id = ?').get(id);
    return reply(201, { duplicate: false, report: publicReport(row), redacted });
  });

  // Public map data. Rejected reports are never shown.
  router.add('GET', '/api/reports', {}, ({ url }) => {
    const bbox = (url.searchParams.get('bbox') || '').split(',').map(Number);
    const where = ["status != 'rejected'"];
    const args = [];
    if (bbox.length === 4 && bbox.every(Number.isFinite)) {
      const [minLng, minLat, maxLng, maxLat] = bbox;
      where.push('lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?');
      args.push(Math.min(minLat, maxLat), Math.max(minLat, maxLat), Math.min(minLng, maxLng), Math.max(minLng, maxLng));
    } else if (url.searchParams.has('bbox')) throw bad('bbox must be minLng,minLat,maxLng,maxLat');
    const category = url.searchParams.get('category');
    if (category) { oneOf(category, 'category', REPORT_CATEGORIES); where.push('category = ?'); args.push(category); }
    const rows = db.prepare(`SELECT * FROM reports WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT 300`).all(...args);
    return { reports: rows.map(publicReport), fetchedAt: Date.now() };
  });

  router.add('GET', '/api/reports/mine', { role: 'user' }, ({ user }) => ({
    reports: db.prepare('SELECT * FROM reports WHERE user_id = ? ORDER BY created_at DESC LIMIT 200').all(user.id).map(publicReport)
  }));

  // Status lookup by id, used by people who reported without an account (the id is unguessable)
  router.add('GET', '/api/reports/:id/status', {}, ({ params }) => {
    const r = db.prepare('SELECT id, status, public_note, confirmations, updated_at FROM reports WHERE id = ?').get(params.id);
    if (!r) throw new HttpError(404, 'Report not found');
    return { id: r.id, status: r.status, publicNote: r.public_note, confirmations: r.confirmations, updatedAt: r.updated_at };
  });

  // "I saw this too"
  router.add('POST', '/api/reports/:id/confirm', { limit: ['confirm', 30, 3600_000] }, ({ params, user, ip }) => {
    const r = db.prepare("SELECT id FROM reports WHERE id = ? AND status IN ('pending','verified')").get(params.id);
    if (!r) throw new HttpError(404, 'Report not found');
    const now = Date.now();
    const ins = db.prepare('INSERT OR IGNORE INTO report_confirmations (report_id, voter_key, created_at) VALUES (?,?,?)').run(r.id, voterKey(user, ip), now);
    if (ins.changes) db.prepare('UPDATE reports SET confirmations = confirmations + 1, updated_at = ? WHERE id = ?').run(now, r.id);
    return { counted: !!ins.changes, confirmations: db.prepare('SELECT confirmations FROM reports WHERE id = ?').get(r.id).confirmations };
  });

  router.add('GET', '/api/images/:id', {}, ({ params }) => {
    const img = db.prepare(
      `SELECT i.mime, i.data FROM report_images i JOIN reports r ON r.image_id = i.id WHERE i.id = ? AND r.status != 'rejected'`
    ).get(params.id);
    if (!img) throw new HttpError(404, 'Image not found');
    return rawReply(Buffer.from(img.data), {
        'Content-Type': img.mime, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=3600',
        'Content-Security-Policy': "default-src 'none'; sandbox", 'Cross-Origin-Resource-Policy': 'same-origin'
    });
  });
}
