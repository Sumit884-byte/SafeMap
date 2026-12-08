/**
 * Global emergency numbers by country (ISO 3166-1 alpha-2).
 *
 * Two layers:
 *  - CURATED: hand-checked numbers including women's helplines, cross-checked against Wikipedia.
 *  - Everything else: generated from Wikipedia's "List of emergency telephone numbers" (each row cites
 *    its source) by scripts/build_global_data.py, together with WPS Index indicators.
 * A country with no numbers at all falls back to FALLBACK_COUNTRY, which tells the user to check locally.
 *
 * Each number has a `kind` that is translated in the UI:
 *   emergency | police | ambulance | fire | women | tourist, or several joined by '+' (e.g. 'ambulance+fire')
 * `label` is an optional proper name (not translated), e.g. a helpline's brand name.
 *
 * `center` / `zoom` frame the country on the map.
 * Country names are not stored: they come from Intl.DisplayNames in the user's language.
 *
 * Please verify before relying on these, and keep them up to date:
 * https://en.wikipedia.org/wiki/List_of_emergency_telephone_numbers
 */

import GLOBAL from './data/global-countries.json' with { type: 'json' };

const n = (number, kind, label) => (label ? { number, kind, label } : { number, kind });

// Hand-checked entries. These win over the generated data because they carry women's helplines and labels.
const CURATED = {
  // ---------- South Asia ----------
  IN: { center: [22.5, 80.0], zoom: 5, deep: true, numbers: [
    n('112', 'emergency', 'ERSS'), n('1091', 'women', 'Women Helpline'), n('181', 'women', 'Women in Distress (WCD)')
  ] },
  PK: { center: [30.4, 69.3], zoom: 5, numbers: [n('15', 'police'), n('1122', 'ambulance', 'Rescue 1122')] },
  BD: { center: [23.7, 90.4], zoom: 6, numbers: [n('999', 'emergency'), n('109', 'women', 'Violence against women & children')] },
  NP: { center: [28.4, 84.1], zoom: 6, numbers: [n('100', 'police'), n('102', 'ambulance'), n('1145', 'women', 'National Women Commission')] },
  LK: { center: [7.9, 80.8], zoom: 7, numbers: [n('119', 'police'), n('1990', 'ambulance', 'Suwa Seriya'), n('110', 'ambulance+fire'), n('1938', 'women', 'Women Helpline')] },

  // ---------- East & South-East Asia ----------
  CN: { center: [35.9, 104.2], zoom: 4, numbers: [n('110', 'police'), n('120', 'ambulance'), n('119', 'fire')] },
  JP: { center: [36.2, 138.3], zoom: 5, numbers: [n('110', 'police'), n('119', 'ambulance'), n('#8008', 'women', 'Women’s consultation')] },
  KR: { center: [36.5, 127.9], zoom: 7, numbers: [n('112', 'police'), n('119', 'ambulance'), n('1366', 'women', 'Women Emergency Line')] },
  TW: { center: [23.7, 121.0], zoom: 7, numbers: [n('110', 'police'), n('119', 'ambulance'), n('113', 'women', 'Protection Hotline')] },
  HK: { center: [22.35, 114.15], zoom: 10, numbers: [n('999', 'emergency')] },
  SG: { center: [1.35, 103.82], zoom: 11, numbers: [n('999', 'police'), n('995', 'ambulance')] },
  MY: { center: [4.2, 102.0], zoom: 6, numbers: [n('999', 'emergency'), n('15999', 'women', 'Talian Kasih')] },
  TH: { center: [15.9, 101.0], zoom: 5, numbers: [n('191', 'police'), n('1669', 'ambulance'), n('1155', 'tourist'), n('1300', 'women', 'Prachabodi Center')] },
  ID: { center: [-2.5, 118.0], zoom: 4, numbers: [n('112', 'emergency'), n('110', 'police'), n('129', 'women', 'SAPA')] },
  PH: { center: [12.9, 121.8], zoom: 5, numbers: [n('911', 'emergency')] },
  VN: { center: [16.0, 106.3], zoom: 5, numbers: [n('113', 'police'), n('115', 'ambulance'), n('114', 'fire')] },

  // ---------- Oceania ----------
  AU: { center: [-25.3, 133.8], zoom: 4, numbers: [n('000', 'emergency'), n('1800 737 732', 'women', '1800RESPECT')] },
  NZ: { center: [-41.0, 174.9], zoom: 5, numbers: [n('111', 'emergency')] },

  // ---------- Middle East & North Africa ----------
  AE: { center: [24.0, 54.0], zoom: 7, numbers: [n('999', 'police'), n('998', 'ambulance'), n('997', 'fire')] },
  SA: { center: [24.0, 45.0], zoom: 5, numbers: [n('911', 'emergency'), n('999', 'police'), n('997', 'ambulance')] },
  QA: { center: [25.3, 51.2], zoom: 8, numbers: [n('999', 'emergency')] },
  KW: { center: [29.3, 47.6], zoom: 8, numbers: [n('112', 'emergency')] },
  IL: { center: [31.4, 35.0], zoom: 7, numbers: [n('100', 'police'), n('101', 'ambulance'), n('102', 'fire')] },
  TR: { center: [39.0, 35.2], zoom: 5, numbers: [n('112', 'emergency')] },
  EG: { center: [26.8, 30.8], zoom: 5, numbers: [n('122', 'police'), n('123', 'ambulance'), n('180', 'fire'), n('15115', 'women', 'National Council for Women')] },
  MA: { center: [31.8, -7.1], zoom: 5, numbers: [n('19', 'police'), n('177', 'police', 'Gendarmerie'), n('15', 'ambulance')] },

  // ---------- Sub-Saharan Africa ----------
  ZA: { center: [-29.0, 24.7], zoom: 5, numbers: [n('10111', 'police'), n('10177', 'ambulance'), n('112', 'emergency'), n('0800 428 428', 'women', 'GBV Command Centre')] },
  NG: { center: [9.1, 8.7], zoom: 6, numbers: [n('112', 'emergency')] },
  KE: { center: [0.2, 37.9], zoom: 6, numbers: [n('999', 'emergency'), n('112', 'emergency'), n('1195', 'women', 'GBV Helpline')] },
  GH: { center: [7.9, -1.0], zoom: 6, numbers: [n('112', 'emergency'), n('191', 'police'), n('193', 'ambulance')] },
  ET: { center: [9.1, 40.5], zoom: 5, numbers: [n('911', 'emergency'), n('991', 'police'), n('907', 'ambulance')] },

  // ---------- Europe ----------
  GB: { center: [54.0, -2.5], zoom: 5, numbers: [n('999', 'emergency'), n('112', 'emergency'), n('0808 2000 247', 'women', 'National Domestic Abuse Helpline')] },
  IE: { center: [53.4, -8.2], zoom: 6, numbers: [n('112', 'emergency'), n('999', 'emergency'), n('1800 341 900', 'women', 'Women’s Aid')] },
  FR: { center: [46.6, 2.2], zoom: 5, numbers: [n('112', 'emergency'), n('17', 'police'), n('15', 'ambulance'), n('3919', 'women', 'Violences Femmes Info')] },
  DE: { center: [51.2, 10.4], zoom: 5, numbers: [n('110', 'police'), n('112', 'ambulance'), n('116 016', 'women', 'Hilfetelefon')] },
  ES: { center: [40.2, -3.7], zoom: 5, numbers: [n('112', 'emergency'), n('091', 'police'), n('016', 'women')] },
  PT: { center: [39.6, -8.0], zoom: 6, numbers: [n('112', 'emergency')] },
  IT: { center: [42.8, 12.5], zoom: 5, numbers: [n('112', 'emergency'), n('113', 'police'), n('118', 'ambulance'), n('1522', 'women')] },
  NL: { center: [52.1, 5.3], zoom: 7, numbers: [n('112', 'emergency')] },
  BE: { center: [50.6, 4.6], zoom: 7, numbers: [n('112', 'emergency'), n('101', 'police')] },
  CH: { center: [46.8, 8.2], zoom: 7, numbers: [n('112', 'emergency'), n('117', 'police'), n('144', 'ambulance')] },
  AT: { center: [47.6, 14.1], zoom: 7, numbers: [n('112', 'emergency'), n('133', 'police'), n('144', 'ambulance'), n('0800 222 555', 'women', 'Frauenhelpline')] },
  SE: { center: [62.0, 15.0], zoom: 4, numbers: [n('112', 'emergency')] },
  NO: { center: [64.5, 11.0], zoom: 4, numbers: [n('112', 'police'), n('113', 'ambulance'), n('110', 'fire')] },
  DK: { center: [56.0, 10.0], zoom: 6, numbers: [n('112', 'emergency')] },
  FI: { center: [64.0, 26.0], zoom: 4, numbers: [n('112', 'emergency')] },
  PL: { center: [52.0, 19.1], zoom: 6, numbers: [n('112', 'emergency'), n('997', 'police')] },
  CZ: { center: [49.8, 15.5], zoom: 7, numbers: [n('112', 'emergency'), n('158', 'police'), n('155', 'ambulance')] },
  GR: { center: [39.0, 22.0], zoom: 6, numbers: [n('112', 'emergency'), n('100', 'police'), n('166', 'ambulance'), n('15900', 'women')] },
  RO: { center: [45.9, 24.9], zoom: 6, numbers: [n('112', 'emergency')] },
  HU: { center: [47.2, 19.5], zoom: 7, numbers: [n('112', 'emergency')] },
  UA: { center: [48.4, 31.2], zoom: 5, numbers: [n('112', 'emergency'), n('102', 'police'), n('103', 'ambulance'), n('1547', 'women', 'Government hotline')] },
  RU: { center: [61.5, 105.0], zoom: 3, numbers: [n('112', 'emergency'), n('102', 'police'), n('103', 'ambulance')] },

  // ---------- Americas ----------
  US: { center: [39.8, -98.6], zoom: 4, numbers: [n('911', 'emergency'), n('1-800-799-7233', 'women', 'National Domestic Violence Hotline')] },
  CA: { center: [56.0, -96.0], zoom: 3, numbers: [n('911', 'emergency')] },
  MX: { center: [23.6, -102.5], zoom: 5, numbers: [n('911', 'emergency')] },
  BR: { center: [-14.2, -51.9], zoom: 4, numbers: [n('190', 'police'), n('192', 'ambulance'), n('193', 'fire'), n('180', 'women', 'Central de Atendimento à Mulher')] },
  AR: { center: [-38.4, -63.6], zoom: 4, numbers: [n('911', 'emergency'), n('107', 'ambulance'), n('144', 'women', 'Línea 144')] },
  CL: { center: [-35.7, -71.5], zoom: 4, numbers: [n('133', 'police'), n('131', 'ambulance'), n('1455', 'women')] },
  CO: { center: [4.6, -74.1], zoom: 5, numbers: [n('123', 'emergency'), n('155', 'women', 'Línea 155')] },
  PE: { center: [-9.2, -75.0], zoom: 5, numbers: [n('911', 'emergency'), n('105', 'police'), n('106', 'ambulance', 'SAMU'), n('116', 'fire'), n('100', 'women', 'Línea 100')] },
  VE: { center: [6.4, -66.6], zoom: 5, numbers: [n('911', 'emergency')] },
  EC: { center: [-1.8, -78.2], zoom: 6, numbers: [n('911', 'emergency')] },
  UY: { center: [-32.5, -55.8], zoom: 6, numbers: [n('911', 'emergency')] }
};

// Every country: hand-checked entries first, then numbers from Wikipedia's sourced list and
// framing from Natural Earth (built by scripts/build_global_data.py).
export const GLOBAL_META = GLOBAL.meta;
export const COUNTRIES = {};
for (const [code, g] of Object.entries(GLOBAL.countries)) {
  if (code === 'AQ' || !(g.numbers?.length || g.wps)) continue;
  COUNTRIES[code] = {
    center: g.center || null,
    zoom: g.zoom || 5,
    numbers: g.numbers || [],
    wps: g.wps || null,
    source: 'wikipedia'
  };
}
for (const [code, c] of Object.entries(CURATED)) {
  COUNTRIES[code] = { ...COUNTRIES[code], ...c, wps: COUNTRIES[code]?.wps || null, source: 'curated' };
}

// Vetted global directory of helplines (domestic violence, sexual assault and more), kept up to date by its owners
export function helplineDirectoryUrl(code) {
  return code ? `https://findahelpline.com/countries/${code.toLowerCase()}` : 'https://findahelpline.com/';
}

// Used when we have no numbers for the user's country
export const FALLBACK_COUNTRY = {
  center: [20, 10],
  zoom: 2,
  fallback: true,
  numbers: [n('112', 'emergency')]
};

export const WORLD_VIEW = { center: [20, 10], zoom: 2 };

export function getCountry(code) {
  const c = code && COUNTRIES[code];
  if (!c) return FALLBACK_COUNTRY;
  if (!c.numbers.length) return { ...c, numbers: FALLBACK_COUNTRY.numbers, fallback: true };
  return c;
}

export function primaryNumber(code) {
  const c = getCountry(code);
  const first = c.numbers.find(x => x.kind === 'emergency') || c.numbers.find(x => x.kind.startsWith('police')) || c.numbers[0];
  return first.number;
}

export function womenNumber(code) {
  const w = getCountry(code).numbers.find(x => x.kind === 'women');
  return w ? w.number : null;
}

// IANA time zone → country, for a first guess before the user shares their location.
// Time zone beats browser language: many people run an en-US browser outside the US.
const TIMEZONE_COUNTRY = {
  'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Karachi': 'PK', 'Asia/Dhaka': 'BD', 'Asia/Kathmandu': 'NP',
  'Asia/Katmandu': 'NP', 'Asia/Colombo': 'LK', 'Asia/Shanghai': 'CN', 'Asia/Chongqing': 'CN', 'Asia/Urumqi': 'CN',
  'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR', 'Asia/Taipei': 'TW', 'Asia/Hong_Kong': 'HK', 'Asia/Singapore': 'SG',
  'Asia/Kuala_Lumpur': 'MY', 'Asia/Kuching': 'MY', 'Asia/Bangkok': 'TH', 'Asia/Jakarta': 'ID', 'Asia/Makassar': 'ID',
  'Asia/Jayapura': 'ID', 'Asia/Pontianak': 'ID', 'Asia/Manila': 'PH', 'Asia/Ho_Chi_Minh': 'VN', 'Asia/Saigon': 'VN',
  'Asia/Dubai': 'AE', 'Asia/Riyadh': 'SA', 'Asia/Qatar': 'QA', 'Asia/Kuwait': 'KW', 'Asia/Jerusalem': 'IL',
  'Asia/Tel_Aviv': 'IL', 'Europe/Istanbul': 'TR', 'Africa/Cairo': 'EG', 'Africa/Casablanca': 'MA',
  'Africa/Johannesburg': 'ZA', 'Africa/Lagos': 'NG', 'Africa/Nairobi': 'KE', 'Africa/Accra': 'GH', 'Africa/Addis_Ababa': 'ET',
  'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU', 'Australia/Brisbane': 'AU', 'Australia/Perth': 'AU',
  'Australia/Adelaide': 'AU', 'Australia/Hobart': 'AU', 'Australia/Darwin': 'AU', 'Pacific/Auckland': 'NZ',
  'Europe/London': 'GB', 'Europe/Dublin': 'IE', 'Europe/Paris': 'FR', 'Europe/Berlin': 'DE', 'Europe/Madrid': 'ES',
  'Atlantic/Canary': 'ES', 'Europe/Lisbon': 'PT', 'Europe/Rome': 'IT', 'Europe/Amsterdam': 'NL', 'Europe/Brussels': 'BE',
  'Europe/Zurich': 'CH', 'Europe/Vienna': 'AT', 'Europe/Stockholm': 'SE', 'Europe/Oslo': 'NO', 'Europe/Copenhagen': 'DK',
  'Europe/Helsinki': 'FI', 'Europe/Warsaw': 'PL', 'Europe/Prague': 'CZ', 'Europe/Athens': 'GR', 'Europe/Bucharest': 'RO',
  'Europe/Budapest': 'HU', 'Europe/Kyiv': 'UA', 'Europe/Kiev': 'UA', 'Europe/Moscow': 'RU',
  'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US', 'America/Los_Angeles': 'US',
  'America/Phoenix': 'US', 'America/Anchorage': 'US', 'Pacific/Honolulu': 'US', 'America/Detroit': 'US',
  'America/Toronto': 'CA', 'America/Vancouver': 'CA', 'America/Edmonton': 'CA', 'America/Winnipeg': 'CA',
  'America/Halifax': 'CA', 'America/St_Johns': 'CA', 'America/Mexico_City': 'MX', 'America/Monterrey': 'MX',
  'America/Tijuana': 'MX', 'America/Cancun': 'MX', 'America/Sao_Paulo': 'BR', 'America/Manaus': 'BR',
  'America/Fortaleza': 'BR', 'America/Recife': 'BR', 'America/Bahia': 'BR', 'America/Argentina/Buenos_Aires': 'AR',
  'America/Buenos_Aires': 'AR', 'America/Santiago': 'CL', 'America/Bogota': 'CO', 'America/Lima': 'PE',
  'America/Caracas': 'VE', 'America/Guayaquil': 'EC', 'America/Montevideo': 'UY'
};

// Best guess at the user's country without asking for location
export function guessCountry() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (TIMEZONE_COUNTRY[tz]) return TIMEZONE_COUNTRY[tz];
  } catch (e) { /* fall through */ }
  for (const lang of navigator.languages || [navigator.language]) {
    try {
      const region = new Intl.Locale(lang).maximize().region;
      if (region && COUNTRIES[region]) return region;
    } catch (e) { /* ignore malformed tags */ }
  }
  return null;
}
