/**
 * Community report data layer: public reports (server), reports saved on this device, reports waiting to be
 * sent while offline, and the user's own submitted reports with their moderation status.
 */
import { store } from './store.js';
import { get, post, state, ApiError } from './api.js';

export const CATEGORIES = {
  lighting: 'Poorly lit location',
  suspicious: 'Suspicious activity',
  unsafe_area: 'Unsafe public area',
  road_hazard: 'Road hazard',
  harassment: 'Harassment concern',
  transport: 'Transport safety concern',
  other: 'Other public safety issue'
};

export const STATUS_INFO = {
  pending: { label: 'Unverified', tone: 'warn', text: 'Waiting for review. Shown on the map as an unverified report, not a confirmed incident.' },
  verified: { label: 'Reviewed', tone: 'info', text: 'A moderator reviewed this report. It is still one person\'s account.' },
  resolved: { label: 'Reported resolved', tone: 'good', text: 'The concern was reported as fixed or no longer present.' },
  rejected: { label: 'Not accepted', tone: 'bad', text: 'A moderator did not accept this report, so it is not shown publicly.' }
};

export const levelOf = (r) => (r.status === 'verified' || r.status === 'resolved' ? 'moderated' : 'community');
export const categoryLabel = (c) => CATEGORIES[c] || c;

// ---------- caches ----------
export const cachedPublic = () => store.getValue('reportsCache', { items: [], at: null });
export const drafts = () => store.getValue('draftReports', []);
export const outbox = () => store.getValue('reportOutbox', []);
export const mine = () => store.getValue('myReports', []);

export function removeDraft(id) { store.setValue('draftReports', drafts().filter(d => d.id !== id)); }

export async function fetchPublic(bbox) {
  if (!state.serverUp || !navigator.onLine) throw new ApiError('Reports are only available when the server can be reached', 0);
  const q = bbox ? `?bbox=${bbox.join(',')}` : '';
  const r = await get(`/api/reports${q}`);
  // Keep the newest items for offline viewing (cap the cache so storage stays small)
  const byId = new Map(cachedPublic().items.map(i => [i.id, i]));
  r.reports.forEach(i => byId.set(i.id, i));
  const items = [...byId.values()].sort((a, b) => b.createdAt - a.createdAt).slice(0, 300);
  store.setValue('reportsCache', { items, at: Date.now() });
  return r.reports;
}

// All reports to show on a map or near a route: public (cached or fresh) plus this device's drafts
export function allKnown() {
  return [
    ...cachedPublic().items.map(r => ({ ...r, categoryLabel: categoryLabel(r.category) })),
    ...drafts().map(r => ({ ...r, status: 'pending', local: true, categoryLabel: categoryLabel(r.category) }))
  ];
}

// ---------- submitting ----------
export function validateReport(r) {
  const errors = {};
  if (!CATEGORIES[r.category]) errors.category = 'Choose what kind of concern this is';
  if (!r.location || !Number.isFinite(r.location.lat) || !Number.isFinite(r.location.lng)) errors.location = 'Choose where this is';
  const d = String(r.description || '').trim();
  if (d.length > 600) errors.description = 'Description is too long (600 characters maximum)';
  if (r.category === 'other' && d.length < 10) errors.description = 'Please describe the concern (at least 10 characters)';
  const when = Date.parse(r.occurredAt);
  if (!Number.isFinite(when)) errors.occurredAt = 'Enter a valid date and time';
  else if (when > Date.now() + 5 * 60_000) errors.occurredAt = 'The date and time cannot be in the future';
  else if (when < Date.now() - 365 * 86400_000) errors.occurredAt = 'Reports older than a year are not accepted';
  return { ok: !Object.keys(errors).length, errors };
}

const toPayload = (r) => ({ category: r.category, lat: r.location.lat, lng: r.location.lng, description: r.description.trim(), occurredAt: new Date(r.occurredAt).toISOString(), ...(r.image ? { image: { data: r.image } } : {}) });

function remember(report) {
  const list = mine().filter(x => x.id !== report.id);
  list.unshift({ id: report.id, category: report.category, createdAt: report.createdAt, status: report.status, publicNote: report.publicNote || '', checkedAt: Date.now() });
  store.setValue('myReports', list.slice(0, 100));
}

export async function submitReport(r) {
  const payload = toPayload(r);
  try {
    if (!state.serverUp) throw new ApiError('offline', 0);
    const res = await post('/api/reports', payload, { timeoutMs: 30000 });
    remember(res.report);
    return { sent: true, ...res };
  } catch (e) {
    if (e instanceof ApiError && e.status === 0) {
      // No connection or no server: keep it safely on this device and try again later
      const q = outbox();
      if (q.length >= 5) throw new Error('Too many reports are waiting to be sent. Connect to the internet to send them first.');
      q.push({ id: `q-${Date.now()}`, payload, queuedAt: Date.now() });
      store.setValue('reportOutbox', q);
      return { sent: false, queued: true };
    }
    throw e;
  }
}

export async function flushOutbox() {
  if (!state.serverUp || !navigator.onLine) return 0;
  let sent = 0;
  for (const item of outbox()) {
    try {
      const res = await post('/api/reports', item.payload, { timeoutMs: 30000 });
      remember(res.report);
      store.setValue('reportOutbox', outbox().filter(x => x.id !== item.id));
      sent++;
    } catch (e) {
      // A rejected report (validation) will never succeed: drop it. Network problems keep it queued.
      if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 429) store.setValue('reportOutbox', outbox().filter(x => x.id !== item.id));
      else break;
    }
  }
  return sent;
}

export async function refreshMyStatuses() {
  if (!state.serverUp || !navigator.onLine) return;
  const list = mine();
  for (const item of list.slice(0, 20)) {
    try {
      const s = await get(`/api/reports/${item.id}/status`);
      Object.assign(item, { status: s.status, publicNote: s.publicNote, confirmations: s.confirmations, checkedAt: Date.now() });
    } catch (e) { if (e.status === 404) item.status = 'removed'; }
  }
  store.setValue('myReports', list);
}

// Downscale and re-encode as JPEG in the browser. Re-encoding drops EXIF data such as GPS position.
export function prepareImage(file, maxSide = 1280, quality = 0.8) {
  return new Promise((resolve, reject) => {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { reject(new Error('Choose a JPEG, PNG or WebP photo')); return; }
    if (file.size > 15_000_000) { reject(new Error('That photo is too large')); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      const b64 = dataUrl.split(',')[1];
      if (b64.length * 0.75 > 1_400_000) reject(new Error('The photo is still too large after shrinking. Try a smaller one.'));
      else resolve(b64);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file could not be read as an image')); };
    img.src = url;
  });
}

window.addEventListener('online', () => { flushOutbox().then(refreshMyStatuses).catch(() => {}); });
