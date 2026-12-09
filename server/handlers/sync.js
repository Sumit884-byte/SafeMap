/**
 * Optional account sync for personal data (contacts, profile, trips, notes, saved routes/places).
 * Records are versioned. A change is accepted only if it was made on top of the current server version;
 * otherwise it is reported as a conflict and the server copy is kept (the client keeps its own as a copy).
 * Payloads are encrypted at rest with AES-256-GCM.
 */
import { HttpError, bad, encrypt, decrypt } from '../util.js';

export const SYNC_COLLECTIONS = ['contacts', 'profile', 'trips', 'notes', 'routes', 'places'];
const MAX_CHANGES = 200;
const MAX_RECORD_BYTES = 60_000;
const MAX_RECORDS_PER_USER = 3000;

const canonical = (v) => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x));

export function registerSync(router, { db, config }) {
  // The shared demo account must not store anyone's personal data where the next visitor could read it
  const noDemo = (user) => { if (config.demo && user.email === config.demo.email) throw new HttpError(403, 'Sync is off for the shared demo account. Create your own account to sync your data.'); };
  const readState = (userId) => {
    const out = Object.fromEntries(SYNC_COLLECTIONS.map(c => [c, []]));
    for (const r of db.prepare('SELECT * FROM user_data WHERE user_id = ?').all(userId)) {
      let data = null;
      if (!r.deleted) {
        try { data = JSON.parse(decrypt(config.encKey, r.payload)); } catch { continue; }
      }
      out[r.collection]?.push({ id: r.record_id, data, version: r.version, updatedAt: r.updated_at, deleted: !!r.deleted });
    }
    return out;
  };

  router.add('GET', '/api/sync', { role: 'user' }, ({ user }) => { noDemo(user); return { records: readState(user.id), serverTime: Date.now() }; });

  router.add('POST', '/api/sync', { role: 'user', limit: ['sync', 120, 3600_000], maxBody: 2_000_000 }, ({ body, user }) => {
    noDemo(user);
    const changes = body.changes && typeof body.changes === 'object' ? body.changes : {};
    const flat = [];
    for (const [collection, list] of Object.entries(changes)) {
      if (!SYNC_COLLECTIONS.includes(collection)) throw bad(`Unknown collection: ${collection}`);
      if (!Array.isArray(list)) throw bad('Changes must be lists');
      for (const item of list) flat.push({ collection, ...item });
    }
    if (flat.length > MAX_CHANGES) throw new HttpError(413, `Too many changes in one request (max ${MAX_CHANGES})`);

    const accepted = [];
    const conflicts = [];
    const now = Date.now();
    const count = db.prepare('SELECT COUNT(*) AS n FROM user_data WHERE user_id = ?').get(user.id).n;
    let total = count;

    db.exec('BEGIN');
    try {
      for (const ch of flat) {
        if (typeof ch.id !== 'string' || !/^[\w-]{1,64}$/.test(ch.id)) throw bad('Invalid record id');
        const deleted = ch.deleted === true;
        const existing = db.prepare('SELECT * FROM user_data WHERE user_id = ? AND collection = ? AND record_id = ?').get(user.id, ch.collection, ch.id);
        let payload = '';
        if (!deleted) {
          if (ch.data === null || typeof ch.data !== 'object' || Array.isArray(ch.data)) throw bad('Record data must be an object');
          const text = JSON.stringify(ch.data);
          if (Buffer.byteLength(text) > MAX_RECORD_BYTES) throw new HttpError(413, 'A record is too large');
          payload = encrypt(config.encKey, text);
        }
        if (!existing) {
          if (deleted) { accepted.push({ collection: ch.collection, id: ch.id, version: 0 }); continue; }
          if (++total > MAX_RECORDS_PER_USER) throw new HttpError(413, 'Storage limit reached for this account');
          db.prepare('INSERT INTO user_data (user_id, collection, record_id, payload, version, updated_at, deleted) VALUES (?,?,?,?,1,?,0)')
            .run(user.id, ch.collection, ch.id, payload, now);
          accepted.push({ collection: ch.collection, id: ch.id, version: 1 });
          continue;
        }
        const base = Number.isInteger(ch.baseVersion) ? ch.baseVersion : 0;
        if (base === existing.version) {
          db.prepare('UPDATE user_data SET payload = ?, version = version + 1, updated_at = ?, deleted = ? WHERE user_id = ? AND collection = ? AND record_id = ?')
            .run(deleted ? '' : payload, now, deleted ? 1 : 0, user.id, ch.collection, ch.id);
          accepted.push({ collection: ch.collection, id: ch.id, version: existing.version + 1 });
          continue;
        }
        // Based on an older version: harmless if both sides ended up identical
        let same = deleted && existing.deleted === 1;
        if (!same && !deleted && !existing.deleted) {
          try { same = canonical(JSON.parse(decrypt(config.encKey, existing.payload))) === canonical(ch.data); } catch { same = false; }
        }
        if (same) accepted.push({ collection: ch.collection, id: ch.id, version: existing.version });
        else conflicts.push({ collection: ch.collection, id: ch.id });
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    return { accepted, conflicts, records: readState(user.id), serverTime: Date.now() };
  });
}
