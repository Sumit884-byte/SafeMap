/**
 * Route comparison. Routes come from the public OpenStreetMap routing service (routing.openstreetmap.de).
 * Safety-related context is computed from what OpenStreetMap volunteers have recorded along each route.
 * Nothing here produces a "safe" or "unsafe" label: it reports lengths, counts and how much is unknown.
 */
import { overpass } from './services.js';
import { distanceM } from './core/util.js';

export const PROFILES = {
  foot: { label: 'Walking', path: 'routed-foot/route/v1/foot' },
  car: { label: 'Driving', path: 'routed-car/route/v1/driving' },
  bike: { label: 'Cycling', path: 'routed-bike/route/v1/bike' }
};

const ROUTING_BASE = 'https://routing.openstreetmap.de';
const SAMPLE_STEP_M = 40;
const LIGHT_MATCH_M = 18;
const MAX_ANALYSIS_SPAN_DEG = 0.3;

export async function fetchRoutes(from, to, profile = 'foot', signal) {
  const p = PROFILES[profile] || PROFILES.foot;
  const url = `${ROUTING_BASE}/${p.path}/${from.lng},${from.lat};${to.lng},${to.lat}?alternatives=true&overview=full&geometries=geojson&steps=false`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`The routing service returned an error (${res.status})`);
  const data = await res.json();
  if (data.code === 'NoRoute' || !data.routes?.length) throw new Error('No route was found between these two places for this travel mode');
  if (data.code !== 'Ok') throw new Error(`The routing service could not plan this trip (${data.code})`);
  return data.routes.slice(0, 3).map((r, i) => ({
    index: i,
    distance: r.distance,
    duration: r.duration,
    coords: r.geometry.coordinates.map(([lng, lat]) => [lat, lng])
  }));
}

// ---------- Geometry helpers (pure) ----------

// Points along a path every `step` metres
export function samplePath(coords, step = SAMPLE_STEP_M) {
  const out = [];
  if (!coords.length) return out;
  out.push({ lat: coords[0][0], lng: coords[0][1], dist: 0 });
  let total = 0;
  let next = step;
  for (let i = 1; i < coords.length; i++) {
    const a = { lat: coords[i - 1][0], lng: coords[i - 1][1] };
    const b = { lat: coords[i][0], lng: coords[i][1] };
    const len = distanceM(a, b);
    if (len === 0) continue;
    while (next <= total + len) {
      const f = (next - total) / len;
      out.push({ lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f, dist: next });
      next += step;
    }
    total += len;
  }
  // Always include the end so short routes and the last stretch are classified
  const end = coords[coords.length - 1];
  if (out.length === 1 || out[out.length - 1].dist < total) out.push({ lat: end[0], lng: end[1], dist: total });
  return out;
}
// Distance in metres from point p to segment a-b (local flat approximation, fine at street scale)
export function pointToSegmentM(p, a, b) {
  const k = Math.cos(p.lat * Math.PI / 180);
  const px = p.lng * k * 111320, py = p.lat * 110540;
  const ax = a[1] * k * 111320, ay = a[0] * 110540;
  const bx = b[1] * k * 111320, by = b[0] * 110540;
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// Grid index over way segments so sampling stays fast for thousands of segments
function buildIndex(ways, cell = 0.0005) {
  const grid = new Map();
  const key = (lat, lng) => `${Math.floor(lat / cell)}:${Math.floor(lng / cell)}`;
  for (const way of ways) {
    for (let i = 1; i < way.coords.length; i++) {
      const seg = { a: way.coords[i - 1], b: way.coords[i], lit: way.lit };
      const minLat = Math.min(seg.a[0], seg.b[0]), maxLat = Math.max(seg.a[0], seg.b[0]);
      const minLng = Math.min(seg.a[1], seg.b[1]), maxLng = Math.max(seg.a[1], seg.b[1]);
      for (let la = Math.floor(minLat / cell); la <= Math.floor(maxLat / cell); la++) {
        for (let ln = Math.floor(minLng / cell); ln <= Math.floor(maxLng / cell); ln++) {
          const k = `${la}:${ln}`;
          if (!grid.has(k)) grid.set(k, []);
          grid.get(k).push(seg);
        }
      }
    }
  }
  return { grid, cell, key };
}

/**
 * Classify each stretch of a route as lit / unlit / unknown from OpenStreetMap ways tagged with `lit`.
 * ways: [{ lit: 'yes'|'no'|'limited', coords: [[lat,lng],...] }]
 * Returns lengths in metres, shares, grouped segments for drawing, and how much has no data at all.
 */
export function classifyRoute(coords, ways) {
  const samples = samplePath(coords);
  const idx = buildIndex(ways);
  const status = samples.map((s) => {
    const la = Math.floor(s.lat / idx.cell), ln = Math.floor(s.lng / idx.cell);
    let best = null;
    for (let dla = -1; dla <= 1; dla++) {
      for (let dln = -1; dln <= 1; dln++) {
        for (const seg of idx.grid.get(`${la + dla}:${ln + dln}`) || []) {
          const d = pointToSegmentM(s, seg.a, seg.b);
          if (d <= LIGHT_MATCH_M && (!best || d < best.d)) best = { d, lit: seg.lit };
        }
      }
    }
    if (!best) return 'unknown';
    return best.lit === 'no' ? 'unlit' : 'lit';
  });

  const lengths = { lit: 0, unlit: 0, unknown: 0 };
  const segments = [];
  for (let i = 1; i < samples.length; i++) {
    const len = samples[i].dist - samples[i - 1].dist;
    const st = status[i];
    lengths[st] += len;
    const last = segments[segments.length - 1];
    const pt = [samples[i].lat, samples[i].lng];
    if (last && last.status === st) last.coords.push(pt);
    else segments.push({ status: st, coords: [[samples[i - 1].lat, samples[i - 1].lng], pt] });
  }
  const total = lengths.lit + lengths.unlit + lengths.unknown;
  const share = (n) => (total ? n / total : 0);
  return {
    lengths, total, segments,
    shares: { lit: share(lengths.lit), unlit: share(lengths.unlit), unknown: share(lengths.unknown) }
  };
}

// Minimum distance from a point to a polyline, using sampled points for speed
export function distanceToPath(point, samples) {
  let min = Infinity;
  for (const s of samples) {
    const d = distanceM(point, s);
    if (d < min) min = d;
  }
  return min;
}

export function boundsOf(coords, padDeg = 0.002) {
  let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
  for (const [la, ln] of coords) {
    if (la < minLat) minLat = la; if (la > maxLat) maxLat = la;
    if (ln < minLng) minLng = ln; if (ln > maxLng) maxLng = ln;
  }
  return { minLat: minLat - padDeg, maxLat: maxLat + padDeg, minLng: minLng - padDeg, maxLng: maxLng + padDeg };
}

// Lighting ways, police, hospitals and transit stops inside a box
export async function fetchRouteContext(bounds) {
  const span = Math.max(bounds.maxLat - bounds.minLat, bounds.maxLng - bounds.minLng);
  if (span > MAX_ANALYSIS_SPAN_DEG) return { tooLong: true, ways: [], facilities: [] };
  const box = `${bounds.minLat},${bounds.minLng},${bounds.maxLat},${bounds.maxLng}`;
  const query = `
    [out:json][timeout:25];
    (
      way["highway"]["lit"](${box});
      nwr["amenity"~"^(police|hospital|clinic)$"](${box});
      node["highway"="bus_stop"](${box});
      node["railway"~"^(station|halt|tram_stop|subway_entrance)$"](${box});
      node["public_transport"="stop_position"](${box});
    );
    out tags geom 4000;
  `;
  const data = await overpass(query);
  const ways = [];
  const facilities = [];
  for (const el of data.elements || []) {
    const tags = el.tags || {};
    if (el.type === 'way' && tags.lit && el.geometry && tags.highway) {
      ways.push({ lit: tags.lit === 'no' ? 'no' : tags.lit === 'limited' ? 'limited' : 'yes', coords: el.geometry.map(p => [p.lat, p.lon]) });
      continue;
    }
    const lat = el.lat ?? (el.geometry ? el.geometry.reduce((s, p) => s + p.lat, 0) / el.geometry.length : el.bounds && (el.bounds.minlat + el.bounds.maxlat) / 2);
    const lng = el.lon ?? (el.geometry ? el.geometry.reduce((s, p) => s + p.lon, 0) / el.geometry.length : el.bounds && (el.bounds.minlon + el.bounds.maxlon) / 2);
    if (lat == null || lng == null) continue;
    let kind = null;
    if (tags.amenity === 'police') kind = 'police';
    else if (tags.amenity === 'hospital' || tags.amenity === 'clinic') kind = 'hospital';
    else if (tags.highway === 'bus_stop' || tags.railway || tags.public_transport) kind = 'transit';
    if (kind) facilities.push({ kind, name: tags.name || null, lat, lng });
  }
  return { tooLong: false, ways, facilities };
}

/**
 * Build the evidence summary for one route.
 * reports: [{lat, lng, status, category, local?}] community reports (any status)
 */
export function summarizeRoute(route, context, reports = []) {
  const samples = samplePath(route.coords, 60);
  const lighting = context.tooLong ? null : classifyRoute(route.coords, context.ways);
  const near = (f, m) => distanceToPath(f, samples) <= m;
  const hospitals = context.facilities.filter(f => f.kind === 'hospital' && near(f, 400));
  const police = context.facilities.filter(f => f.kind === 'police' && near(f, 400));
  const transit = context.facilities.filter(f => f.kind === 'transit' && near(f, 120));
  const nearReports = reports.filter(r => near(r, 100));
  let lightingConfidence = 'none';
  if (lighting) lightingConfidence = lighting.shares.unknown > 0.6 ? 'low' : lighting.shares.unknown > 0.3 ? 'medium' : 'high';
  return { lighting, lightingConfidence, hospitals: hospitals.length, police: police.length, transit: transit.length, reports: nearReports, facilities: { hospitals, police } };
}
