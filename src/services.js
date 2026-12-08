/**
 * Worldwide data from open services (no API keys):
 *  - Photon (komoot): place search that works anywhere and allows search-as-you-type
 *  - BigDataCloud client reverse geocoding: which country a coordinate is in
 *  - Overpass API (OpenStreetMap): police stations, hospitals, street lighting and a street safety audit near a point
 *  - Official open police data: data.police.uk (England, Wales, N. Ireland), Chicago, San Francisco
 * Map data © OpenStreetMap contributors (ODbL).
 */

const PHOTON_URL = 'https://photon.komoot.io/api/';
const REVERSE_URL = 'https://api.bigdatacloud.net/data/reverse-geocode-client';
// Public Overpass servers are often overloaded. The first two are asked at once and the first valid
// answer wins; the others are tried if both fail. Some return an error page with status 200, so the
// body is checked too.
const OVERPASS_PRIMARY = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const OVERPASS_BACKUP = ['https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];

async function overpassAt(url, query, signal) {
  const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: query }), signal });
  if (!res.ok) throw new Error(`Overpass ${res.status}`);
  const data = JSON.parse(await res.text()); // throws on an HTML/XML error page
  if (!Array.isArray(data.elements)) throw new Error('Overpass: no elements');
  if (data.remark && /runtime error/i.test(data.remark)) throw new Error(data.remark);
  return data;
}

export async function overpass(query) {
  const controllers = OVERPASS_PRIMARY.map(() => new AbortController());
  try {
    const data = await Promise.any(OVERPASS_PRIMARY.map((url, i) => overpassAt(url, query, controllers[i].signal)));
    controllers.forEach(c => c.abort()); // stop the slower request
    return data;
  } catch (e) {
    for (const url of OVERPASS_BACKUP) {
      try { return await overpassAt(url, query); } catch (err) { /* next */ }
    }
    throw new Error('All Overpass servers failed');
  }
}

// Photon only has labels in a few languages; others get the default (local names)
const PHOTON_LANGS = new Set(['en', 'de', 'fr', 'it']);

export async function searchPlaces(query, lang, signal) {
  const params = new URLSearchParams({ q: query, limit: '6' });
  if (PHOTON_LANGS.has(lang)) params.set('lang', lang);
  const res = await fetch(`${PHOTON_URL}?${params}`, { signal });
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  const data = await res.json();
  return (data.features || []).map(f => {
    const p = f.properties || {};
    const [lng, lat] = f.geometry.coordinates;
    const context = [p.city !== p.name ? p.city : null, p.state, p.country].filter(Boolean).join(', ');
    return {
      name: p.name || p.street || context,
      context,
      lat,
      lng,
      countryCode: (p.countrycode || '').toUpperCase() || null,
      kind: p.osm_value || p.type || 'place',
      extent: p.extent || null // [minLng, maxLat, maxLng, minLat]
    };
  });
}

// Country and IANA time zone of a coordinate
export async function reverseInfo(lat, lng) {
  const params = new URLSearchParams({ latitude: lat, longitude: lng, localityLanguage: 'en' });
  const res = await fetch(`${REVERSE_URL}?${params}`);
  if (!res.ok) throw new Error(`Reverse geocode failed (${res.status})`);
  const data = await res.json();
  const zone = (data.localityInfo?.informative || []).find(i => i.description === 'time zone' && /\//.test(i.name || ''));
  return {
    countryCode: data.countryCode ? data.countryCode.toUpperCase() : null,
    timeZone: zone ? zone.name : null
  };
}

export async function reverseCountry(lat, lng) {
  return (await reverseInfo(lat, lng)).countryCode;
}

export async function fetchNearbyHelp(lat, lng, radiusM = 5000) {
  const query = `
    [out:json][timeout:25];
    (
      nwr["amenity"="police"](around:${radiusM},${lat},${lng});
      nwr["amenity"="hospital"](around:${radiusM},${lat},${lng});
    );
    out center tags 80;
  `;
  const data = await overpass(query);
  return data.elements
    .map(el => {
      const tags = el.tags || {};
      const pLat = el.lat ?? el.center?.lat;
      const pLng = el.lon ?? el.center?.lon;
      if (pLat == null || pLng == null) return null;
      return {
        id: `${el.type}/${el.id}`,
        kind: tags.amenity === 'police' ? 'police' : 'hospital',
        name: tags.name || tags['name:en'] || null,
        phone: tags.phone || tags['contact:phone'] || null,
        address: [tags['addr:housenumber'], tags['addr:street'], tags['addr:city']].filter(Boolean).join(' ') || null,
        openingHours: tags.opening_hours || null,
        emergency: tags.emergency === 'yes',
        lat: pLat,
        lng: pLng
      };
    })
    .filter(Boolean);
}

// ---------------------------------------------------------------------------
// Street lighting (OpenStreetMap, worldwide)
// Roads and paths tagged lit=yes / lit=no, plus mapped street lamps. Untagged roads are unknown,
// not dark: coverage depends on local mappers.
// ---------------------------------------------------------------------------
const LIGHTING_HIGHWAYS = 'primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|footway|path|service|steps|cycleway|trunk';

export async function fetchLighting(lat, lng, radiusM = 1200) {
  const query = `
    [out:json][timeout:25];
    (
      way["highway"~"^(${LIGHTING_HIGHWAYS})$"]["lit"~"^(yes|no|24/7|automatic|limited|sunset-sunrise)$"](around:${radiusM},${lat},${lng});
    );
    out tags geom 1500;
    node["highway"="street_lamp"](around:${radiusM},${lat},${lng});
    out count;
  `;
  const data = await overpass(query);
  const ways = [];
  let lamps = 0;
  for (const el of data.elements || []) {
    if (el.type === 'count') {
      lamps = Number(el.tags?.nodes || el.tags?.total || 0);
    } else if (el.type === 'way' && el.geometry) {
      const lit = el.tags.lit;
      ways.push({
        lit: lit === 'no' ? 'no' : (lit === 'limited' ? 'limited' : 'yes'),
        name: el.tags.name || null,
        coords: el.geometry.map(p => [p.lat, p.lon])
      });
    }
  }
  return { ways, lamps };
}

// ---------------------------------------------------------------------------
// Street safety audit (OpenStreetMap, worldwide): what is around a point that matters on foot at night.
//  - places where you can get help or that keep the street busy, with opening hours
//  - CCTV cameras, transit stops and stations, taxi ranks, emergency phones
//  - pedestrian underpasses (not archways or indoor station passages), and footpaths/tracks away from roads
// Counts reflect what local mappers have added, not a full survey.
// ---------------------------------------------------------------------------
const HELP_AMENITIES = new Set(['police', 'hospital', 'clinic', 'pharmacy', 'fuel']);
const BUSY_AMENITIES = new Set(['cafe', 'fast_food', 'restaurant', 'bar', 'pub']);

function auditKind(tags) {
  if (tags.amenity === 'police') return 'police';
  if (tags.amenity === 'hospital' || tags.amenity === 'clinic') return 'hospital';
  if (tags.amenity === 'pharmacy') return 'pharmacy';
  if (tags.amenity === 'fuel') return 'fuel';
  if (tags.shop) return 'shop';
  if (BUSY_AMENITIES.has(tags.amenity)) return 'food';
  if (tags.man_made === 'surveillance') return 'cctv';
  if (tags.amenity === 'taxi') return 'taxi';
  if (tags.emergency === 'phone') return 'phone';
  if (tags.railway || tags.amenity === 'bus_station' || tags.highway === 'bus_stop' || tags.public_transport) return 'transit';
  return null;
}

export async function fetchStreetAudit(lat, lng, radiusM = 800) {
  const around = `(around:${radiusM},${lat},${lng})`;
  const query = `
    [out:json][timeout:25];
    (
      nwr["amenity"~"^(${[...HELP_AMENITIES, ...BUSY_AMENITIES].join('|')})$"]${around};
      nwr["shop"~"^(convenience|supermarket|kiosk)$"]${around};
    );
    out center tags 900;
    (
      node["man_made"="surveillance"]${around};
      node["highway"="bus_stop"]${around};
      nwr["railway"~"^(station|halt|tram_stop|subway_entrance)$"]${around};
      nwr["amenity"~"^(bus_station|taxi)$"]${around};
      node["emergency"="phone"]${around};
    );
    out center tags 900;
    way["highway"~"^(footway|path|cycleway|steps|pedestrian)$"]["tunnel"="yes"]["indoor"!~"."]["level"!~"."]${around};
    out tags geom 300;
    way["highway"~"^(path|track|bridleway)$"]["tunnel"!~"."]${around};
    out tags geom 400;
  `;
  const data = await overpass(query);
  const points = [];
  const underpasses = [];
  const paths = [];
  const seen = new Set();
  for (const el of data.elements || []) {
    const key = `${el.type}/${el.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const tags = el.tags || {};
    if (el.type === 'way' && el.geometry && tags.highway) {
      const line = {
        name: tags.name || null,
        lit: tags.lit || null,
        coords: el.geometry.map(p => [p.lat, p.lon])
      };
      if (tags.tunnel) underpasses.push(line);
      else paths.push({ ...line, kind: tags.highway });
      continue;
    }
    const kind = auditKind(tags);
    const pLat = el.lat ?? el.center?.lat;
    const pLng = el.lon ?? el.center?.lon;
    if (!kind || pLat == null || pLng == null) continue;
    points.push({
      kind,
      type: tags.amenity || tags.shop || tags.railway || tags.highway || tags.man_made || tags.emergency || null,
      name: tags.name || tags['name:en'] || null,
      openingHours: tags.opening_hours || null,
      phone: tags.phone || tags['contact:phone'] || null,
      shelter: tags.shelter === 'yes',
      lat: pLat,
      lng: pLng
    });
  }
  return { points, underpasses, paths, radiusM };
}

// ---------------------------------------------------------------------------
// Official street-level crime: only where governments publish open data
// ---------------------------------------------------------------------------
const VIOLENT = /assault|battery|rape|sex|robbery|homicide|stalk|kidnap|traffick|intimidation|offences against the family/i;

const RADIUS_M = 1000;
const inBox = ([minLat, maxLat, minLng, maxLng]) => (lat, lng) => lat > minLat && lat < maxLat && lng > minLng && lng < maxLng;
const sqlString = (v) => `'${String(v).replace(/'/g, "''")}'`;
const isViolent = (violent, value) => violent instanceof RegExp ? violent.test(value || '') : violent.includes(value);

// Box of about `m` metres around a point (for APIs without a radius filter)
function boxAround(lat, lng, m) {
  const dLat = m / 111320;
  const dLng = m / (111320 * Math.cos(lat * Math.PI / 180));
  return [lat - dLat, lat + dLat, lng - dLng, lng + dLng];
}

function nearEnough(lat, lng, pLat, pLng) {
  const dy = (pLat - lat) * 111320;
  const dx = (pLng - lng) * 111320 * Math.cos(lat * Math.PI / 180);
  return dx * dx + dy * dy <= RADIUS_M * RADIUS_M * 1.05;
}

function cleanText(s, tc) {
  const text = String(s ?? '').replace(/\\/g, '&').replace(/\s+/g, ' ').trim();
  return tc ? titleCase(text) : text;
}

function toDay(value) {
  if (value == null || value === '') return '';
  if (typeof value === 'number') return new Date(value).toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

// Socrata (SODA) datasets. `violent` is a list of exact category values (filtered on the server)
// or a RegExp (filtered here). Uses within_circle on a location column, or a lat/long box.
function socrata(cfg) {
  const { resource, dateField, categoryField, detailField, addressField, latField = 'latitude', lngField = 'longitude', violent } = cfg;
  return {
    id: cfg.id, city: cfg.city, name: cfg.name, url: cfg.portal,
    covers: inBox(cfg.bbox),
    async fetch(lat, lng, since) {
      const where = [];
      if (cfg.geoColumn) {
        where.push(`within_circle(${cfg.geoColumn},${lat},${lng},${RADIUS_M})`);
      } else {
        const [a, b, c, d] = boxAround(lat, lng, RADIUS_M);
        where.push(`${latField} between ${a.toFixed(6)} and ${b.toFixed(6)} AND ${lngField} between ${c.toFixed(6)} and ${d.toFixed(6)}`);
      }
      where.push(`${dateField} > '${since}'`);
      if (Array.isArray(violent)) where.push(`${categoryField} in (${violent.map(sqlString).join(',')})`);
      const params = new URLSearchParams({
        $select: [dateField, categoryField, detailField, addressField, latField, lngField].filter(Boolean).join(','),
        $where: where.join(' AND '),
        $limit: '5000'
      });
      const res = await fetch(`${resource}?${params}`);
      if (!res.ok) throw new Error(`${cfg.id} ${res.status}`);
      const rows = await res.json();
      return rows.map(r => ({ r, pLat: parseFloat(r[latField]), pLng: parseFloat(r[lngField]) }))
        .filter(({ r, pLat, pLng }) => pLat && pLng && isViolent(violent, r[categoryField]) && (cfg.geoColumn || nearEnough(lat, lng, pLat, pLng)))
        .map(({ r, pLat, pLng }) => ({
          lat: pLat,
          lng: pLng,
          category: cleanText(r[categoryField], cfg.titleCase),
          detail: detailField ? cleanText(r[detailField], cfg.titleCase) : '',
          when: toDay(r[dateField]),
          where: addressField ? cleanText(r[addressField], cfg.titleCase) : ''
        }));
    }
  };
}

// ArcGIS REST feature layers: radius query around the point, results in WGS84.
// `dateWhere(since)` returns the SQL date filter (date syntax differs between servers).
function arcgis(cfg) {
  const { layer, dateField, categoryField, detailField, addressField, violent } = cfg;
  return {
    id: cfg.id, city: cfg.city, name: cfg.name, url: cfg.portal,
    covers: inBox(cfg.bbox),
    async fetch(lat, lng, since) {
      let where = cfg.dateWhere(since.slice(0, 10));
      if (Array.isArray(violent)) where += ` AND ${categoryField} IN (${violent.map(sqlString).join(',')})`;
      const params = new URLSearchParams({
        where,
        geometry: `${lng},${lat}`,
        geometryType: 'esriGeometryPoint',
        inSR: '4326',
        spatialRel: 'esriSpatialRelIntersects',
        distance: String(RADIUS_M),
        units: 'esriSRUnit_Meter',
        outFields: [dateField, categoryField, detailField, addressField].filter(Boolean).join(','),
        returnGeometry: 'true',
        outSR: '4326',
        resultRecordCount: String(cfg.maxRecords || 2000),
        f: 'json'
      });
      const res = await fetch(`${layer}/query?${params}`);
      if (!res.ok) throw new Error(`${cfg.id} ${res.status}`);
      const data = await res.json();
      if (data.error) throw new Error(`${cfg.id}: ${data.error.message}`);
      return (data.features || [])
        .filter(f => f.geometry && f.geometry.x && isViolent(violent, f.attributes[categoryField]))
        .map(f => ({
          lat: f.geometry.y,
          lng: f.geometry.x,
          category: cleanText(f.attributes[categoryField], cfg.titleCase),
          detail: detailField ? cleanText(f.attributes[detailField], cfg.titleCase) : '',
          when: toDay(f.attributes[dateField]),
          where: addressField ? cleanText(f.attributes[addressField], cfg.titleCase) : ''
        }));
    }
  };
}

const CRIME_PROVIDERS = [
  {
    id: 'uk',
    name: 'data.police.uk',
    url: 'https://data.police.uk/',
    // England, Wales and Northern Ireland (Police Scotland does not publish here)
    covers: (lat, lng) =>
      (lat > 49.8 && lat < 55.85 && lng > -5.8 && lng < 1.8) || // England & Wales (southern Scotland returns nothing)
      (lat > 54.0 && lat < 55.35 && lng > -8.2 && lng < -5.4),  // Northern Ireland
    async fetch(lat, lng) {
      const res = await fetch(`https://data.police.uk/api/crimes-street/violent-crime?lat=${lat}&lng=${lng}`);
      if (res.status === 404) return [];
      if (!res.ok) throw new Error(`police.uk ${res.status}`);
      const rows = await res.json();
      return rows.map(r => ({
        lat: parseFloat(r.location.latitude),
        lng: parseFloat(r.location.longitude),
        category: 'Violence and sexual offences',
        when: r.month,
        where: r.location.street?.name || ''
      }));
    }
  },
  socrata({
    id: 'chicago', city: 'Chicago', name: 'City of Chicago Data Portal', portal: 'https://data.cityofchicago.org/',
    bbox: [41.64, 42.03, -87.95, -87.52],
    resource: 'https://data.cityofchicago.org/resource/ijzp-q8t2.json',
    geoColumn: 'location', dateField: 'date', categoryField: 'primary_type', detailField: 'description', addressField: 'block',
    violent: VIOLENT, titleCase: true
  }),
  socrata({
    id: 'sf', city: 'San Francisco', name: 'DataSF', portal: 'https://data.sf.gov/',
    bbox: [37.70, 37.84, -122.52, -122.35],
    resource: 'https://data.sf.gov/resource/wg3w-h783.json',
    geoColumn: 'point', dateField: 'incident_datetime', categoryField: 'incident_category', detailField: 'incident_description',
    addressField: 'intersection', violent: VIOLENT
  })
];

function titleCase(s) {
  return s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
}

export function crimeProviderFor(lat, lng) {
  return CRIME_PROVIDERS.find(p => p.covers(lat, lng)) || null;
}

// Violent and sexual crime reported near a point. Returns null when no open data covers the area.
export async function fetchCrime(lat, lng) {
  const provider = crimeProviderFor(lat, lng);
  if (!provider) return null;
  const since = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 19);
  const incidents = await provider.fetch(lat, lng, since);
  return { provider, incidents };
}

// Country outlines for the world safety-index map (built by scripts/build_global_data.py)
let worldGeoPromise = null;
export function loadWorldGeo() {
  if (!worldGeoPromise) {
    worldGeoPromise = fetch('/data/world.geojson').then(res => {
      if (!res.ok) throw new Error(`world.geojson ${res.status}`);
      return res.json();
    }).catch(err => {
      worldGeoPromise = null;
      throw err;
    });
  }
  return worldGeoPromise;
}

export function directionsUrl(lat, lng) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
}
