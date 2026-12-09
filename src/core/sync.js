/**
 * Optional sync of personal data to the user's account.
 * - Off until the user signs in AND turns it on in Settings.
 * - Local edits mark records dirty; sync sends them with the version they were based on.
 * - If the server has a newer version, the server copy wins and the local edit is kept as a
 *   "conflicted copy" so nothing is lost. The user can merge or delete it.
 */
import { store, SYNCED } from './store.js';
import { state, post, get } from './api.js';
import { uid } from './util.js';

const STATUS_KEY = 'syncStatus';
const bus = new EventTarget();
export const onSyncChange = (fn) => { bus.addEventListener('change', fn); return () => bus.removeEventListener('change', fn); };

export const isSyncEnabled = () => !!store.getValue('syncEnabled', false);
export const getSyncStatus = () => store.getValue(STATUS_KEY, { lastSyncAt: null, lastError: null, conflicts: 0 });
const setStatus = (patch) => { store.setValue(STATUS_KEY, { ...getSyncStatus(), ...patch }); bus.dispatchEvent(new Event('change')); };

export function setSyncEnabled(on) {
  store.setValue('syncEnabled', !!on);
  if (on) store.markAllDirty(); // first sync uploads everything on this device
  bus.dispatchEvent(new Event('change'));
}

let running = false;
let timer = null;

export function canSync() {
  // Never upload personal data to the shared demo account
  const demoUser = !!state.demo && state.user?.email === state.demo.email;
  return isSyncEnabled() && state.serverUp && !!state.user && !demoUser && navigator.onLine;
}

export function scheduleSync(delayMs = 2500) {
  if (!isSyncEnabled()) return;
  clearTimeout(timer);
  timer = setTimeout(() => { syncNow().catch(() => {}); }, delayMs);
}

const noConflictCopy = new Set(['profile']);

export async function syncNow() {
  if (running) return { skipped: true };
  if (!canSync()) return { skipped: true };
  running = true;
  try {
    // 1. Collect local changes
    const changes = {};
    for (const c of SYNCED) {
      const dirty = store.rawRecords(c).filter(r => r.dirty);
      if (dirty.length) changes[c] = dirty.map(r => ({ id: r.id, data: r.deleted ? undefined : r.data, deleted: !!r.deleted, baseVersion: r.version }));
    }
    const result = Object.keys(changes).length ? await post('/api/sync', { changes }) : await get('/api/sync');

    const accepted = new Map((result.accepted || []).map(a => [`${a.collection}/${a.id}`, a.version]));
    const conflicted = new Set((result.conflicts || []).map(c => `${c.collection}/${c.id}`));
    let conflictCount = 0;

    // 2. Apply the server's view
    for (const c of SYNCED) {
      const local = store.rawRecords(c);
      const byId = new Map(local.map(r => [r.id, r]));
      const serverList = result.records?.[c] || [];

      for (const s of serverList) {
        const key = `${c}/${s.id}`;
        const mine = byId.get(s.id);
        if (mine && mine.dirty && !conflicted.has(key) && !accepted.has(key)) continue; // still waiting to upload
        if (conflicted.has(key) && mine && !mine.deleted && !noConflictCopy.has(c)) {
          // Keep the local edit as a separate copy so it can be reviewed
          const copyId = uid();
          local.push({ id: copyId, version: 0, dirty: true, deleted: false, updatedAt: Date.now(), data: markConflict(mine.data) });
          conflictCount++;
        } else if (conflicted.has(key)) conflictCount++;
        if (s.deleted) {
          const i = local.findIndex(r => r.id === s.id);
          if (i >= 0) local.splice(i, 1);
        } else {
          const target = mine || { id: s.id };
          target.data = s.data;
          target.version = s.version;
          target.updatedAt = s.updatedAt;
          target.dirty = false;
          target.deleted = false;
          if (!mine) local.push(target);
        }
      }

      // Records we deleted and the server confirmed: drop the tombstones; accepted edits: record new version
      for (let i = local.length - 1; i >= 0; i--) {
        const r = local[i];
        const key = `${c}/${r.id}`;
        if (accepted.has(key)) {
          if (r.deleted) { local.splice(i, 1); continue; }
          r.version = accepted.get(key) || r.version;
          r.dirty = false;
        }
      }
      store.writeRaw(c, local);
    }

    setStatus({ lastSyncAt: Date.now(), lastError: null, conflicts: conflictCount ? getSyncStatus().conflicts + conflictCount : getSyncStatus().conflicts });
    return { conflicts: conflictCount };
  } catch (e) {
    setStatus({ lastError: e.message });
    throw e;
  } finally {
    running = false;
  }
}

function markConflict(data) {
  const label = data.title || data.name || data.destination || 'Item';
  const key = data.title !== undefined ? 'title' : (data.name !== undefined ? 'name' : (data.destination !== undefined ? 'destination' : 'title'));
  return { ...data, [key]: `${label} (conflicted copy)`, conflict: true };
}

export function clearConflictCount() { setStatus({ conflicts: 0 }); }

// Sync on reconnect, sign-in and local edits
export function startAutoSync(onApiChange) {
  window.addEventListener('online', () => scheduleSync(500));
  onApiChange(() => scheduleSync(500));
  store.subscribe((c) => { if (SYNCED.includes(c) && store.dirtyCount() > 0) scheduleSync(); });
}
