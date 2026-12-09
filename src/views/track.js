/**
 * Viewer page for a shared live location: #/track?t=<token>. Needs internet.
 */
import L from 'leaflet';
import { html, render } from '../core/html.js';
import { pageHeader } from '../core/ui.js';
import { get } from '../core/api.js';
import { timeAgo, fmtDateTime } from '../core/util.js';

const TILE = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';

export function mount(root, { query }) {
  const token = query.get('t');
  if (!token) { render(root, html`${pageHeader({ title: 'Live location', subtitle: 'This link is missing its code. Ask the sender for the full link.' })}`); return; }
  render(root, html`${pageHeader({ title: 'Live location', subtitle: 'Someone shared their location with you through SafeMap.', offline: 'none' })}
    <div class="callout info">The position is only as fresh as the last update, and only while their phone has SafeMap open. If you are worried about them, contact them or call emergency services. SafeMap cannot tell whether someone is safe.</div>
    <section class="card"><p id="trStatus" role="status">Loading...</p><div class="route-map" id="trMap" role="application" aria-label="Map showing the shared position" hidden></div></section>`);
  const status = root.querySelector('#trStatus');
  const mapEl = root.querySelector('#trMap');
  let map = null; let marker = null; let circle = null; let timer = null; let stopped = false;

  async function poll() {
    try {
      const d = await get(`/api/share/view/${encodeURIComponent(token)}`);
      if (!d.active) { status.textContent = d.ended === 'stopped' ? 'The sender stopped sharing. The position has been erased.' : 'This share has expired. The position has been erased.'; mapEl.hidden = true; stopped = true; return; }
      if (!d.position) { status.textContent = `${d.label ? d.label + ': ' : ''}Waiting for the first position... Sharing ends at ${fmtDateTime(d.expiresAt)}.`; return; }
      status.textContent = `${d.label ? d.label + ': ' : ''}Last position ${timeAgo(d.updatedAt)} (accuracy about ${d.position.accuracy ?? '?'} m). Sharing ends at ${fmtDateTime(d.expiresAt)}.`;
      mapEl.hidden = false;
      const ll = [d.position.lat, d.position.lng];
      if (!map) {
        map = L.map(mapEl).setView(ll, 16);
        L.tileLayer(TILE, { maxZoom: 18, attribution: 'Esri, HERE, Garmin' }).addTo(map);
        marker = L.circleMarker(ll, { radius: 9, color: '#fff', weight: 2, fillColor: '#e11d48', fillOpacity: 1 }).addTo(map);
        circle = L.circle(ll, { radius: d.position.accuracy || 20, color: '#38bdf8', weight: 1, fillOpacity: 0.1 }).addTo(map);
      } else { marker.setLatLng(ll); circle.setLatLng(ll).setRadius(d.position.accuracy || 20); map.panTo(ll); }
    } catch (e) { status.textContent = e.status === 404 ? 'This link is not valid. Ask the sender for a new one.' : (navigator.onLine ? e.message : 'You are offline. The position will refresh when you reconnect.'); if (e.status === 404) stopped = true; }
  }
  const loop = async () => { await poll(); if (!stopped) timer = setTimeout(loop, 10_000); };
  loop();
  return () => { clearTimeout(timer); stopped = true; map?.remove(); };
}
