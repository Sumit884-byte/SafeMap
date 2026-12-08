/**
 * Emergency information with provenance.
 * Static layer: SafeMap's curated list and the Wikipedia-derived list in countries.js (neither carries a
 * verification date, so neither is shown as "official").
 * Server layer: records entered by administrators with a source and verification date. These win.
 * The server layer is cached on the device so it is still available offline.
 */
import { COUNTRIES, FALLBACK_COUNTRY, GLOBAL_META } from '../countries.js';
import { store } from '../core/store.js';
import { get, state } from '../core/api.js';

const CACHE_KEY = 'emergencyServer';

export const KIND_LABEL = {
  emergency: 'General emergency', police: 'Police', ambulance: 'Ambulance', fire: 'Fire', women: 'Women\'s helpline',
  tourist: 'Tourist police', child: 'Child helpline', mental_health: 'Mental health', other: 'Other'
};

export const kindLabel = (kind) => String(kind).split('+').map(k => KIND_LABEL[k] || k).join(' / ');

export async function refreshServerEmergency() {
  if (!state.serverUp || !navigator.onLine) return;
  try {
    const r = await get('/api/emergency');
    store.setValue(CACHE_KEY, { items: r.items, fetchedAt: Date.now() });
  } catch { /* keep the cached copy */ }
}

export const serverCache = () => store.getValue(CACHE_KEY, { items: [], fetchedAt: null });

export function emergencyFor(code) {
  const country = code && COUNTRIES[code];
  const entries = [];
  if (country && country.numbers.length) {
    const curated = country.source === 'curated';
    for (const n of country.numbers) {
      entries.push({
        number: n.number, kind: n.kind, label: n.label || '',
        level: curated ? 'compiled' : 'listed',
        source: curated ? 'SafeMap curated list (cross-checked against public lists)' : 'Wikipedia: List of emergency telephone numbers (CC BY-SA 4.0)',
        sourceUrl: curated ? '' : GLOBAL_META.numbersUrl,
        verifiedAt: null, instructions: '', origin: 'static'
      });
    }
  }
  // Server-managed records replace static ones for the same number
  const cache = serverCache();
  for (const s of cache.items.filter(i => i.country === code)) {
    const i = entries.findIndex(e => e.number.replace(/\s/g, '') === s.number.replace(/\s/g, ''));
    if (i >= 0) entries.splice(i, 1);
    entries.push({
      number: s.number, kind: s.category, label: s.label,
      level: s.status === 'verified' ? 'official' : s.status === 'outdated' ? 'outdated' : 'compiled',
      source: s.source, sourceUrl: s.sourceUrl, verifiedAt: s.verifiedAt, instructions: s.instructions, origin: 'server'
    });
  }
  return { code, entries, missing: entries.length === 0, fallback: FALLBACK_COUNTRY.numbers[0].number, serverFetchedAt: cache.fetchedAt };
}

// All country codes SafeMap knows about
export const knownCountries = () => Object.keys(COUNTRIES);
