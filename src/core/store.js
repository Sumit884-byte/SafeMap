/**
 * Local-first storage. Records live in localStorage under safemap:v2:<collection>.
 * Synced collections keep sync metadata (version, dirty flag, tombstones) next to each record.
 * Nothing leaves the device unless the user signs in and turns sync on.
 */
import { uid } from './util.js';

const PREFIX = 'safemap:v2:';
export const SYNCED = ['contacts', 'profile', 'trips', 'notes', 'routes', 'places'];
const listeners = new Set();

const read = (key, fallback) => {
  try {
    const v = JSON.parse(localStorage.getItem(PREFIX + key));
    return v ?? fallback;
  } catch { return fallback; }
};

function write(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    throw new Error('This device is out of storage space. Export your data and delete something, then try again.');
  }
}

const emit = (collection) => listeners.forEach(fn => fn(collection));

export const store = {
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  // ----- Records -----
  list(collection) {
    return read(collection, []).filter(r => !r.deleted).map(r => ({ ...r.data, id: r.id, updatedAt: r.updatedAt }));
  },

  get(collection, id) {
    const r = read(collection, []).find(x => x.id === id && !x.deleted);
    return r ? { ...r.data, id: r.id, updatedAt: r.updatedAt } : null;
  },

  put(collection, data, { fromSync = false } = {}) {
    const all = read(collection, []);
    const id = data.id || uid();
    const { id: _id, updatedAt: _u, ...clean } = data;
    const existing = all.find(r => r.id === id);
    const record = existing || { id, version: 0, dirty: false, deleted: false };
    record.data = clean;
    record.deleted = false;
    record.updatedAt = Date.now();
    record.dirty = !fromSync;
    if (!existing) all.push(record);
    write(collection, all);
    emit(collection);
    return { ...clean, id, updatedAt: record.updatedAt };
  },

  remove(collection, id) {
    const all = read(collection, []);
    const rec = all.find(r => r.id === id);
    if (!rec) return;
    if (rec.version > 0) {
      // Known to the server: keep a tombstone so the deletion syncs
      rec.deleted = true;
      rec.dirty = true;
      rec.data = {};
      rec.updatedAt = Date.now();
      write(collection, all);
    } else {
      write(collection, all.filter(r => r.id !== id));
    }
    emit(collection);
  },

  // ----- Sync support -----
  rawRecords: (collection) => read(collection, []),
  writeRaw(collection, records) { write(collection, records); emit(collection); },
  dirtyCount: () => SYNCED.reduce((n, c) => n + read(c, []).filter(r => r.dirty).length, 0),
  markAllDirty() {
    for (const c of SYNCED) {
      const all = read(c, []);
      all.forEach(r => { r.dirty = true; });
      write(c, all);
    }
  },

  // ----- Plain key/value (never synced) -----
  getValue: (key, fallback = null) => read(`kv:${key}`, fallback),
  setValue(key, value) { write(`kv:${key}`, value); emit(`kv:${key}`); },

  // ----- Export / wipe -----
  exportAll() {
    const out = { app: 'SafeMap', exportedAt: new Date().toISOString(), version: 2, collections: {}, values: {} };
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k.startsWith(PREFIX)) continue;
      const name = k.slice(PREFIX.length);
      const value = read(name, null);
      if (name.startsWith('kv:')) out.values[name.slice(3)] = value;
      else out.collections[name] = value.filter?.(r => !r.deleted).map(r => ({ id: r.id, updatedAt: r.updatedAt, ...r.data })) ?? value;
    }
    return out;
  },

  // Restore from an export file (adds records, never overwrites existing ones with the same id)
  importAll(json) {
    if (!json || json.app !== 'SafeMap' || typeof json.collections !== 'object') throw new Error('This is not a SafeMap export file');
    let added = 0;
    for (const [collection, items] of Object.entries(json.collections)) {
      if (!SYNCED.includes(collection) || !Array.isArray(items)) continue;
      for (const item of items) {
        if (!item || typeof item !== 'object' || !item.id || this.get(collection, String(item.id))) continue;
        this.put(collection, { ...item, id: String(item.id) });
        added++;
      }
    }
    return added;
  },

  clearAll() {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k.startsWith(PREFIX) || k.startsWith('safemap_') || k === 'suraksha_community_hazards') keys.push(k);
    }
    keys.forEach(k => localStorage.removeItem(k));
    emit('*');
  }
};
