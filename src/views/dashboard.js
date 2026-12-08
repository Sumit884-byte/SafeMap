/**
 * Safety dashboard. Only shows things that exist: your saved items, cached reports with their age,
 * emergency numbers with their source, and where each data set comes from.
 */
import { html, render } from '../core/html.js';
import { pageHeader, emptyState } from '../core/ui.js';
import { badge } from '../core/quality.js';
import { store } from '../core/store.js';
import { state } from '../core/api.js';
import { GUIDES, GUIDES_UPDATED } from '../content/guides.js';
import { emergencyFor, kindLabel } from '../content/emergency.js';
import { EMERGENCY_CHECKLIST } from '../content/checklists.js';
import { getContacts, getCountryCode } from '../core/safety.js';
import { cachedPublic, drafts, outbox, STATUS_INFO, categoryLabel, levelOf } from '../core/reportsData.js';
import { tripProgress } from './plan.js';
import { countryName } from '../i18n.js';
import { telLink, fmtDate, timeAgo } from '../core/util.js';
import { GLOBAL_META } from '../countries.js';

const SHORTCUTS = ['lost', 'followed', 'threat', 'medical', 'phone', 'night'];

export function mount(root) {
  const code = getCountryCode();
  const info = emergencyFor(code);
  const main = info.entries.find(e => e.kind === 'emergency') || info.entries.find(e => e.kind.startsWith('police')) || info.entries[0];
  const contacts = getContacts();
  const today = new Date().toISOString().slice(0, 10);
  const trips = store.list('trips').filter(t => !t.end || t.end >= today).sort((a, b) => (a.start || '9999').localeCompare(b.start || '9999'));
  const routes = store.list('routes');
  const cache = cachedPublic();
  const recent = cache.items.slice(0, 4);
  const done = new Set(store.getValue('emergencyChecklist', []));
  const auto = { 'em-contact': contacts.length > 0, 'em-primary': contacts.some(c => c.primary) };
  const ready = EMERGENCY_CHECKLIST.filter(i => done.has(i.id) || auto[i.id]).length;
  const readyPct = Math.round(100 * ready / EMERGENCY_CHECKLIST.length);
  const pending = outbox().length + drafts().length;

  render(root, html`
    ${pageHeader({ title: 'Safety dashboard', subtitle: 'Your emergency essentials, trips and the latest community reports in one place.', offline: 'partial' })}
    <div class="grid cols-2">
      <section class="card" aria-labelledby="d-em"><h2 id="d-em">Emergency essentials</h2>
        ${main ? html`<a class="number-tile primary" href="${telLink(main.number)}"><span class="num">${main.number}</span><span class="what">${kindLabel(main.kind)} · ${code ? countryName(code) : 'your location'}</span></a>
          <div class="q-line">${badge(main.level)}<span>${main.level === 'official' ? 'Verified source' : 'Confirm locally before relying on it'}</span></div>`
          : html`<div class="callout warn">No emergency number on file${code ? ` for ${countryName(code)}` : ''}. <a href="#/emergency">Check the Emergency Center</a>.</div>`}
        <p style="margin-top:10px">${contacts.length ? `${contacts.length} trusted contact${contacts.length === 1 ? '' : 's'} saved${contacts.some(c => c.primary) ? '' : ', no primary chosen'}.` : 'No trusted contacts yet.'}</p>
        <div class="progress" role="progressbar" aria-valuenow="${readyPct}" aria-valuemin="0" aria-valuemax="100" aria-label="Emergency readiness" style="margin-top:8px"><span style="width:${readyPct}%"></span></div>
        <p class="small muted">Emergency readiness: ${ready} of ${EMERGENCY_CHECKLIST.length} steps</p>
        <div class="row" style="margin-top:8px"><a class="btn btn-outline btn-sm" href="#/emergency">Open Emergency Center</a></div></section>
      <section class="card" aria-labelledby="d-trips"><h2 id="d-trips">Trips and saved routes</h2>
        ${trips.length ? html`<ul class="list">${trips.slice(0, 3).map(t => { const p = tripProgress(t); return html`<li><a class="item-title" href="#/plan/trip/${t.id}">${t.destination}</a>
          <div class="item-meta">${t.start ? fmtDate(t.start) : 'No dates'} · ${p.done} of ${p.total} preparation steps</div></li>`; })}</ul>`
          : emptyState({ title: 'No upcoming trips', text: 'Plan a trip for a checklist that works offline.', action: html`<a class="btn btn-primary btn-sm" href="#/plan/trip/new">Plan a trip</a>` })}
        <p class="small muted">${routes.length ? `${routes.length} saved route${routes.length === 1 ? '' : 's'}.` : 'No saved routes.'} <a href="#/plan/routes">Compare routes</a></p></section>
    </div>
    <section class="card" aria-labelledby="d-rep"><div class="card-head"><h2 id="d-rep">Recent community reports</h2><a href="#/reports" class="small">All reports</a></div>
      ${recent.length ? html`<ul class="list">${recent.map(r => html`<li><div class="item-title">${categoryLabel(r.category)} ${badge(levelOf(r))}</div>
        <div class="item-meta">${STATUS_INFO[r.status]?.label || 'Unverified'} · happened ${timeAgo(r.occurredAt)}</div></li>`)}</ul>
        <p class="small muted">Saved copy from ${timeAgo(cache.at)}. Reports are community-submitted and unverified unless marked reviewed.</p>`
        : html`<p class="muted">${state.serverUp === false ? 'The server is not reachable, so no reports are loaded.' : 'No reports loaded yet. Open Reports to load the latest.'}</p>`}
      ${pending ? html`<p class="small" style="margin-top:8px"><strong>${pending}</strong> report${pending === 1 ? '' : 's'} saved on this device and not yet sent.</p>` : ''}</section>
    <section class="card" aria-labelledby="d-guides"><div class="card-head"><h2 id="d-guides">Safety guides</h2><a href="#/guides" class="small">All ${GUIDES.length} guides</a></div>
      <div class="chips">${SHORTCUTS.map(id => GUIDES.find(g => g.id === id)).map(g => html`<a class="chip" href="#/guides/${g.id}">${g.title}</a>`)}</div></section>
    <section class="card" aria-labelledby="d-src"><h2 id="d-src">Where the information comes from</h2>
      <div class="table-wrap"><table class="simple"><thead><tr><th>Data</th><th>Source</th><th>Updated</th><th>Evidence</th></tr></thead><tbody>
        <tr><td>Emergency numbers</td><td>SafeMap curated list and ${GLOBAL_META.numbers}</td><td>No verification date${emergencyFor(code).serverFetchedAt ? `; server records refreshed ${timeAgo(emergencyFor(code).serverFetchedAt)}` : ''}</td><td>${badge('compiled')}</td></tr>
        <tr><td>Safety guides</td><td>Written for SafeMap</td><td>${fmtDate(GUIDES_UPDATED)}</td><td>${badge('guidance')}</td></tr>
        <tr><td>Community reports</td><td>SafeMap users</td><td>${cache.at ? timeAgo(cache.at) : 'Not loaded'}</td><td>${badge('community')}</td></tr>
        <tr><td>Street lighting, nearby help, routes</td><td>OpenStreetMap contributors</td><td>Fetched live when you ask</td><td>${badge('osm')}</td></tr>
        <tr><td>Women's safety survey data by country</td><td>${GLOBAL_META.wps}</td><td>2025 edition; some values estimated</td><td>${badge('official')}</td></tr>
        <tr><td>India city and state crime figures</td><td>NCRB, compiled in SafeMap</td><td>2023-24 as compiled</td><td>${badge('compiled')}</td></tr>
      </tbody></table></div></section>`);
}
