/**
 * Live location sharing (owner side). Position is only read after the user starts a share, only while the app
 * is open (browsers do not allow web pages to track location in the background), and stops when the share ends.
 */
import { store } from './store.js';
import { post } from './api.js';

const KEY = 'activeShare';
const MIN_INTERVAL_MS = 10_000;
const bus = new EventTarget();
export const onShareChange = (fn) => { bus.addEventListener('change', fn); return () => bus.removeEventListener('change', fn); };
const emit = () => bus.dispatchEvent(new Event('change'));

let watchId = null;
let lastSent = 0;
let lastError = '';

export const getShare = () => {
  const s = store.getValue(KEY, null);
  if (s && s.expiresAt < Date.now()) { stopWatching(); store.setValue(KEY, null); return null; }
  return s;
};
export const shareError = () => lastError;
export const viewerLink = (s) => `${location.origin}/#/track?t=${s.viewToken}`;

function stopWatching() {
  if (watchId != null) { navigator.geolocation.clearWatch(watchId); watchId = null; }
}

function watch() {
  if (watchId != null || !navigator.geolocation) return;
  watchId = navigator.geolocation.watchPosition(async (pos) => {
    const s = getShare();
    if (!s) { stopWatching(); return; }
    if (Date.now() - lastSent < MIN_INTERVAL_MS) return;
    lastSent = Date.now();
    try {
      await post('/api/share/location', { ownerKey: s.ownerKey, lat: +pos.coords.latitude.toFixed(5), lng: +pos.coords.longitude.toFixed(5), accuracy: Math.round(pos.coords.accuracy) });
      lastError = '';
    } catch (e) {
      lastError = e.status === 410 ? 'Sharing has ended.' : `Could not send your position: ${e.message}`;
      if (e.status === 410 || e.status === 404) { stopWatching(); store.setValue(KEY, null); }
    }
    emit();
  }, (err) => {
    lastError = err.code === 1 ? 'Location permission was denied, so nothing is being shared.' : 'Could not read your location.';
    emit();
  }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
}

export async function startShare(minutes, label) {
  if (!navigator.geolocation) throw new Error('This device cannot share its location from the browser');
  const r = await post('/api/share', { minutes, label });
  store.setValue(KEY, { viewToken: r.viewToken, ownerKey: r.ownerKey, expiresAt: r.expiresAt, label: label || '' });
  lastError = ''; lastSent = 0;
  watch(); emit();
}

export async function stopShare() {
  const s = store.getValue(KEY, null);
  stopWatching();
  store.setValue(KEY, null);
  emit();
  if (s) { try { await post('/api/share/stop', { ownerKey: s.ownerKey }); } catch { /* the share expires on its own */ } }
}

// Resume after a page reload while a share is still running
export function resumeShare() { if (getShare()) watch(); }
