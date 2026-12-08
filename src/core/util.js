export const uid = () => (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 20) : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`);

export const debounce = (fn, ms) => {
  let timer;
  return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
};

export function distanceM(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

export const fmtDistanceM = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`);

export function fmtDuration(seconds) {
  const min = Math.round(seconds / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return `${h} h ${min % 60} min`;
}

export function fmtDate(value, opts = { dateStyle: 'medium' }) {
  if (!value) return '';
  const d = typeof value === 'number' || /^\d{4}-\d{2}-\d{2}/.test(value) ? new Date(value) : new Date(value);
  return Number.isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat(undefined, opts).format(d);
}

export const fmtDateTime = (v) => fmtDate(v, { dateStyle: 'medium', timeStyle: 'short' });

export function timeAgo(ts) {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  return d < 60 ? `${d} day${d === 1 ? '' : 's'} ago` : fmtDate(ts);
}

// <input type="datetime-local"> wants local time without a zone
export function toLocalInput(ts = Date.now()) {
  const d = new Date(ts);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

// Phone numbers: digits, spaces, + ( ) - and # * ; 5 to 20 digits
export function validPhone(value) {
  const v = String(value || '').trim();
  if (!/^\+?[\d\s().#*-]+$/.test(v)) return false;
  const digits = v.replace(/\D/g, '');
  return digits.length >= 3 && digits.length <= 20;
}

export const telLink = (number) => `tel:${String(number).replace(/[^\d+#*]/g, '')}`;
export const smsLink = (number, body) => `sms:${String(number).replace(/[^\d+]/g, '')}?&body=${encodeURIComponent(body)}`;

export function downloadFile(filename, text, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const mapsLink = (lat, lng) => `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`;

export function getPosition(options = {}) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject(new Error('Location is not supported on this device')); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5), accuracy: Math.round(p.coords.accuracy) }),
      (e) => reject(new Error(e.code === 1 ? 'Location permission was denied' : 'Could not get your location')),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000, ...options }
    );
  });
}
