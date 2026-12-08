/**
 * Route comparison. Shows distance, estimated time and what OpenStreetMap records along each route.
 * It never says a route is safe or unsafe.
 */
import L from 'leaflet';
import { html, render, esc } from '../core/html.js';
import { emptyState, withBusy } from '../core/ui.js';
import { badge, sourceLine } from '../core/quality.js';
import { toast } from '../core/toast.js';
import { store } from '../core/store.js';
import { confirmDialog } from '../core/dialog.js';
import { fmtDistanceM, fmtDuration, timeAgo } from '../core/util.js';
import { mountLocationPicker } from '../core/location.js';
import { PROFILES, fetchRoutes, fetchRouteContext, boundsOf, summarizeRoute, classifyRoute } from '../routing.js';
import { allKnown, categoryLabel } from '../core/reportsData.js';

const TILE = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
const COLORS = { lit: '#22c55e', unlit: '#f43f5e', unknown: '#38bdf8' };

const pct = (n) => `${Math.round(n * 100)}%`;

function lightingBlock(s) {
  if (!s.lighting) return html`<p class="small muted">The route is too long for a lighting check (over about 30 km).</p>`;
  const sh = s.lighting.shares;
  const conf = { high: 'High', medium: 'Medium', low: 'Low' }[s.lightingConfidence];
  return html`<div>
    <div class="bar-split" role="img" aria-label="Recorded lighting: ${pct(sh.lit)} lit, ${pct(sh.unlit)} unlit, ${pct(sh.unknown)} no data">
      <span style="width:${sh.lit * 100}%; background:${COLORS.lit}"></span><span style="width:${sh.unlit * 100}%; background:${COLORS.unlit}"></span><span style="width:${sh.unknown * 100}%; background:${COLORS.unknown}"></span></div>
    <div class="legend-inline"><span><i style="background:${COLORS.lit}"></i>Recorded as lit ${pct(sh.lit)}</span><span><i style="background:${COLORS.unlit}"></i>Recorded as unlit ${pct(sh.unlit)}</span><span><i style="background:${COLORS.unknown}"></i>No lighting data ${pct(sh.unknown)}</span></div>
    <p class="small muted" style="margin-top:6px">Lighting confidence: <strong>${conf}</strong>. ${s.lightingConfidence === 'low' ? 'Most of this route has no lighting information in OpenStreetMap, so it says little about how well lit it really is.' : 'Based on streets that volunteers have tagged.'}</p></div>`;
}

function routeDetail(route, s, ctxLabel) {
  return html`<section class="card" aria-live="polite">
    <h2>Route ${route.index + 1}: ${fmtDistanceM(route.distance)}, about ${fmtDuration(route.duration)}</h2>
    <p class="small muted">Travel time is an estimate from the routing service. Real time depends on traffic, crossings and your pace.</p>
    <h3>Street lighting recorded along this route</h3>${lightingBlock(s)}
    <h3>Help and transport close to the route (as mapped)</h3>
    <ul class="bullets"><li>Hospitals or clinics within 400 m: <strong>${s.hospitals}</strong></li><li>Police stations within 400 m: <strong>${s.police}</strong></li><li>Public transport stops within 120 m: <strong>${s.transit}</strong></li></ul>
    <h3>Community reports within 100 m of the route</h3>
    ${s.reports.length ? html`<ul class="bullets">${s.reports.slice(0, 8).map(r => html`<li>${categoryLabel(r.category)} · ${r.status === 'verified' || r.status === 'resolved' ? 'reviewed by a moderator' : 'unverified'}${r.local ? ' (saved on this device only)' : ''}</li>`)}</ul>
      <p class="small muted">These are community-submitted and may be old or unverified. They are not confirmed incidents.</p>` : html`<p class="small muted">None known. SafeMap only knows about reports it has loaded, so this does not mean nothing has happened.</p>`}
    ${sourceLine({ level: 'osm', source: 'OpenStreetMap contributors via Overpass API; routing by routing.openstreetmap.de', sourceUrl: 'https://www.openstreetmap.org/copyright', date: Date.now(), dateLabel: 'Fetched' })}
    <p class="small muted" style="margin-top:8px">SafeMap does not rate routes as safe or unsafe. Use this with local knowledge, daylight and your own judgement.</p>
  </section>`;
}

export function mountRoutes(panel, query) {
  let from = null; let to = null; let map = null; let layer = null;
  let result = null; let selected = 0; let running = false;

  render(panel, html`
    <div class="callout info">Route data and lighting come from OpenStreetMap and need an internet connection. Saved routes below keep their last results so you can read them offline.</div>
    <form class="card" id="routeForm" novalidate>
      <div class="form-row"><div id="fromPicker"></div><div id="toPicker"></div></div>
      <div class="row">
        <div class="field" style="margin:0"><label for="profile">Travel mode</label><select id="profile">${Object.entries(PROFILES).map(([k, v]) => html`<option value="${k}">${v.label}</option>`)}</select></div>
        <button type="submit" class="btn btn-primary" id="btnCompare">Compare routes</button>
      </div>
      <p class="form-status" id="routeStatus" role="status"></p>
    </form>
    <div id="routeOut"></div>
    <section class="card" id="savedRoutes"></section>`);

  const status = panel.querySelector('#routeStatus');
  const fp = mountLocationPicker(panel.querySelector('#fromPicker'), { label: 'Start', onChange: (l) => { from = l; }, allowMap: true, mapHint: 'Tap the map to set the start' });
  const tp = mountLocationPicker(panel.querySelector('#toPicker'), { label: 'Destination', onChange: (l) => { to = l; }, allowMap: true, allowGps: false, mapHint: 'Tap the map to set the destination' });

  function drawSaved() {
    const saved = store.list('routes');
    render(panel.querySelector('#savedRoutes'), html`<h2>Saved routes</h2>${saved.length ? html`<ul class="list">${saved.map(r => html`<li>
      <div class="item-title">${r.name}</div>
      <div class="item-meta">${PROFILES[r.profile]?.label || 'Walking'}${r.last ? ` · last checked ${timeAgo(r.last.at)}: ${fmtDistanceM(r.last.distance)}, about ${fmtDuration(r.last.duration)}${r.last.shares ? `, recorded lighting ${pct(r.last.shares.lit)} lit / ${pct(r.last.shares.unlit)} unlit / ${pct(r.last.shares.unknown)} no data` : ''}. Conditions may have changed since.` : ''}</div>
      <div class="item-actions"><button type="button" class="btn btn-outline btn-sm" data-run="${r.id}">Check again</button><button type="button" class="btn btn-danger-outline btn-sm" data-delr="${r.id}" aria-label="Delete saved route ${r.name}">Delete</button></div></li>`)}</ul>`
      : emptyState({ title: 'No saved routes', text: 'After comparing, save a route you use often and read its last result here, even offline.' })}`);
    panel.querySelectorAll('[data-run]').forEach(b => b.addEventListener('click', () => {
      const r = store.get('routes', b.dataset.run);
      from = r.from; to = r.to; fp.set(from, { silent: true }); tp.set(to, { silent: true }); panel.querySelector('#profile').value = r.profile; compare();
    }));
    panel.querySelectorAll('[data-delr]').forEach(b => b.addEventListener('click', async () => {
      if (await confirmDialog({ title: 'Delete saved route', message: 'Delete this saved route?', confirmLabel: 'Delete', danger: true })) { store.remove('routes', b.dataset.delr); drawSaved(); }
    }));
  }

  function drawMap() {
    const out = panel.querySelector('#routeOut');
    out.innerHTML = '<div class="route-map" id="routeMap" role="application" aria-label="Map of the compared routes"></div><div id="routeCards" class="stack" style="margin-top:12px"></div>';
    map = L.map(out.querySelector('#routeMap'), { zoomControl: true, attributionControl: true }).setView([from.lat, from.lng], 13);
    L.tileLayer(TILE, { maxZoom: 18, attribution: 'Esri, HERE, Garmin · OpenStreetMap contributors' }).addTo(map);
    layer = L.layerGroup().addTo(map);
  }

  function paint() {
    layer.clearLayers();
    result.routes.forEach((r, i) => { if (i !== selected) L.polyline(r.coords, { color: '#71717a', weight: 6, opacity: 0.7 }).on('click', () => { selected = i; paint(); }).addTo(layer); });
    const sel = result.routes[selected]; const s = result.summaries[selected];
    L.polyline(sel.coords, { color: '#0ea5e9', weight: 12, opacity: 0.25, interactive: false }).addTo(layer);
    (s.lighting?.segments || [{ status: 'unknown', coords: sel.coords }]).forEach(seg => L.polyline(seg.coords, { color: COLORS[seg.status], weight: 6, opacity: 0.95, interactive: false }).addTo(layer));
    const pin = (p, letter, cls, tip) => L.marker([p.lat, p.lng], { icon: L.divIcon({ className: 'route-terminal-pin', html: `<div class="term-pin ${cls}"><span>${letter}</span></div>`, iconSize: [26, 26], iconAnchor: [13, 13] }) }).bindTooltip(tip).addTo(layer);
    pin(from, 'A', 'green', 'Start'); pin(to, 'B', 'crimson', 'Destination');
    map.fitBounds(L.polyline(sel.coords).getBounds(), { padding: [30, 30] });
    const cards = panel.querySelector('#routeCards');
    render(cards, html`<div class="grid cols-auto">${result.routes.map((r, i) => html`<button type="button" class="route-option" aria-pressed="${i === selected}" data-pick="${i}">
      <strong>Route ${i + 1}</strong> ${i === 0 ? html`<span class="q-badge q-neutral">Suggested by routing service</span>` : ''}<br>${fmtDistanceM(r.distance)} · about ${fmtDuration(r.duration)}<br>
      <span class="small muted">${result.summaries[i].lighting ? `Recorded lit ${pct(result.summaries[i].lighting.shares.lit)}, unlit ${pct(result.summaries[i].lighting.shares.unlit)}, no data ${pct(result.summaries[i].lighting.shares.unknown)}` : 'Lighting not checked'}</span></button>`)}</div>
      ${routeDetail(sel, s)}<div class="row"><button type="button" class="btn btn-outline" id="btnSaveRoute">Save this route</button></div>`);
    cards.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => { selected = Number(b.dataset.pick); paint(); }));
    cards.querySelector('#btnSaveRoute').addEventListener('click', () => {
      const name = `${(from.label || 'Start').split(',')[0]} to ${(to.label || 'Destination').split(',')[0]}`;
      store.put('routes', { name, from, to, profile: result.profile, last: { at: Date.now(), distance: sel.distance, duration: sel.duration, shares: s.lighting?.shares || null } });
      toast('Route saved on this device'); drawSaved();
    });
  }

  async function compare() {
    if (running) return;
    from = from || fp.get(); to = to || tp.get();
    if (!from || !to) { status.className = 'form-status error'; status.textContent = 'Choose both a start and a destination from the suggestions, your location, or the map.'; return; }
    if (!navigator.onLine) { status.className = 'form-status error'; status.textContent = 'You are offline. Route comparison needs internet. Saved routes show their last results below.'; return; }
    running = true; status.className = 'form-status'; status.textContent = 'Finding routes...';
    await withBusy(panel.querySelector('#btnCompare'), async () => {
      try {
        const profile = panel.querySelector('#profile').value;
        const routes = await fetchRoutes(from, to, profile);
        status.textContent = 'Checking street lighting and nearby help...';
        const all = routes.flatMap(r => r.coords);
        let context = { tooLong: false, ways: [], facilities: [] };
        let partial = false;
        try { context = await fetchRouteContext(boundsOf(all)); } catch { partial = true; context = { tooLong: true, ways: [], facilities: [] }; }
        const known = allKnown();
        result = { routes, profile, summaries: routes.map(r => summarizeRoute(r, context, known)) };
        selected = 0;
        if (map) map.remove();
        drawMap(); paint();
        status.textContent = partial ? 'Routes found, but lighting and nearby-help data could not be loaded right now.' : `${routes.length} route${routes.length === 1 ? '' : 's'} found.`;
      } catch (err) { status.className = 'form-status error'; status.textContent = err.message; }
      finally { running = false; }
    });
  }

  panel.querySelector('#routeForm').addEventListener('submit', (e) => { e.preventDefault(); compare(); });
  drawSaved();
  return () => { if (map) map.remove(); };
}
