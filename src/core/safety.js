/**
 * Shared personal-safety data: trusted contacts, emergency profile, current country, message building.
 * All of it lives on the device (see core/store.js); it only leaves if the user turns sync on.
 */
import { store } from './store.js';
import { validPhone } from './util.js';
import { app } from '../app.js';
import { COUNTRIES } from '../countries.js';

export const RELATIONSHIPS = ['Family', 'Partner', 'Friend', 'Housemate', 'Colleague', 'Neighbour', 'Doctor', 'Other'];

export function getCountryCode() {
  return app.country || null;
}

export function setCountryCode(code) {
  app.setCountry(code && COUNTRIES[code] ? code : null, { fly: false });
}

export function getContacts() {
  return store.list('contacts').sort((a, b) => (b.primary === true) - (a.primary === true) || a.name.localeCompare(b.name));
}

// Returns { ok, errors{field:msg}, value }
export function validateContact(input) {
  const errors = {};
  const name = String(input.name || '').trim();
  const phone = String(input.phone || '').trim();
  if (!name) errors.name = 'Enter a name';
  else if (name.length > 80) errors.name = 'Name is too long (80 characters maximum)';
  if (!phone) errors.phone = 'Enter a phone number';
  else if (!validPhone(phone)) errors.phone = 'Use digits, spaces, + ( ) and - only (3 to 20 digits)';
  const relationship = RELATIONSHIPS.includes(input.relationship) ? input.relationship : 'Other';
  const notes = String(input.notes || '').trim().slice(0, 200);
  return { ok: Object.keys(errors).length === 0, errors, value: { name, phone, relationship, notes, primary: !!input.primary } };
}

export function saveContact(id, input) {
  const v = validateContact(input);
  if (!v.ok) return v;
  const all = store.list('contacts');
  if (v.value.primary) all.filter(c => c.primary && c.id !== id).forEach(c => store.put('contacts', { ...c, primary: false }));
  // The first contact becomes primary so there is always someone to reach quickly
  if (!all.some(c => c.id !== id && c.primary) && !v.value.primary && all.filter(c => c.id !== id).length === 0) v.value.primary = true;
  const saved = store.put('contacts', { ...(id ? store.get('contacts', id) : {}), ...v.value, id });
  return { ...v, saved };
}

export function deleteContact(id) {
  const wasPrimary = store.get('contacts', id)?.primary;
  store.remove('contacts', id);
  if (wasPrimary) {
    const next = getContacts()[0];
    if (next) store.put('contacts', { ...next, primary: true });
  }
}

export const PROFILE_ID = 'me';
export const getProfile = () => store.get('profile', PROFILE_ID) || { name: '', notes: '', medical: '', accessibility: '', travel: '', include: { name: true, medical: false, accessibility: false, notes: false } };
export function saveProfile(p) {
  return store.put('profile', { ...p, id: PROFILE_ID });
}

/**
 * Builds the text a person can send themselves. Only fields the user chose to include are added.
 * location: { lat, lng } or null. Nothing here is sent by SafeMap.
 */
export function buildEmergencyMessage({ location = null, numbers = '', extra = '' } = {}) {
  const profile = getProfile();
  const inc = profile.include || {};
  const lines = [];
  lines.push(profile.name && inc.name ? `This is ${profile.name}. I need help.` : 'I need help.');
  lines.push(location ? `My location: https://www.openstreetmap.org/?mlat=${location.lat}&mlon=${location.lng}#map=18/${location.lat}/${location.lng} (${location.lat}, ${location.lng})` : 'My location: I could not get my location. I will tell you where I am.');
  if (extra) lines.push(extra);
  if (inc.medical && profile.medical) lines.push(`Medical: ${profile.medical}`);
  if (inc.accessibility && profile.accessibility) lines.push(`Access needs: ${profile.accessibility}`);
  if (inc.notes && profile.notes) lines.push(profile.notes);
  lines.push(`Please call me. If you cannot reach me, contact local emergency services${numbers ? ` (${numbers})` : ''}.`);
  return lines.join('\n');
}
