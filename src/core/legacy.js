/**
 * Earlier versions saved "community" reports in the browser only (key suraksha_community_hazards).
 * They are kept as device-only drafts the user can review and submit; nothing is sent automatically.
 */
import { store } from './store.js';

const OLD_KEY = 'suraksha_community_hazards';
const CATEGORY_MAP = { lighting: 'lighting', harassment: 'harassment', deserted: 'unsafe_area', transit: 'transport', other: 'other' };

export function migrateLegacyReports() {
  let old = [];
  try { old = JSON.parse(localStorage.getItem(OLD_KEY) || '[]'); } catch { old = []; }
  if (!Array.isArray(old) || !old.length) return;
  const drafts = store.getValue('draftReports', []);
  const known = new Set(drafts.map(d => d.id));
  for (const r of old) {
    if (!r || typeof r.lat !== 'number' || typeof r.lng !== 'number' || known.has(r.id)) continue;
    drafts.push({
      id: String(r.id || `legacy-${r.timestamp}`), lat: r.lat, lng: r.lng,
      category: CATEGORY_MAP[r.category] || 'other', description: String(r.description || '').slice(0, 600),
      occurredAt: Date.parse(r.timestamp) || Date.now(), createdAt: Date.parse(r.timestamp) || Date.now(), local: true
    });
  }
  store.setValue('draftReports', drafts);
  localStorage.removeItem(OLD_KEY);
}
