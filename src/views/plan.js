/**
 * Plan: travel safety planner (trips with checklists, saved offline) and route comparison.
 */
import { html, raw, render } from '../core/html.js';
import { pageHeader, field, showFieldError, emptyState } from '../core/ui.js';
import { confirmDialog } from '../core/dialog.js';
import { toast } from '../core/toast.js';
import { store } from '../core/store.js';
import { fmtDate } from '../core/util.js';
import { buildChecklist, TRIP_QUESTIONS, CHECKLIST_GROUP_ORDER } from '../content/checklists.js';
import { getContacts } from '../core/safety.js';
import { mountRoutes } from './routes.js';

export function validateTrip(t) {
  const errors = {};
  const destination = String(t.destination || '').trim();
  if (!destination) errors.destination = 'Enter a destination';
  else if (destination.length > 120) errors.destination = 'Destination is too long';
  if (t.start && t.end && t.end < t.start) errors.end = 'The end date cannot be before the start date';
  return { ok: !Object.keys(errors).length, errors };
}

export function tripProgress(trip) {
  const items = buildChecklist(trip.options || {}).concat(trip.custom || []);
  const done = new Set(trip.checks || []);
  const n = items.filter(i => done.has(i.id)).length;
  return { done: n, total: items.length, pct: items.length ? Math.round(100 * n / items.length) : 0 };
}

function tripList(root) {
  const trips = store.list('trips').sort((a, b) => (a.start || '9999').localeCompare(b.start || '9999'));
  return html`${trips.length ? html`<div class="grid cols-auto">${trips.map(t => { const p = tripProgress(t); return html`<a class="card link-card" href="#/plan/trip/${t.id}">
      <h2 style="margin-bottom:4px">${t.destination}${t.conflict ? ' ' : ''}</h2>
      <p class="item-meta">${t.start ? fmtDate(t.start) : 'No dates yet'}${t.end ? ` to ${fmtDate(t.end)}` : ''}</p>
      <div class="progress" style="margin:10px 0 4px" role="progressbar" aria-valuenow="${p.pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Preparation progress"><span style="width:${p.pct}%"></span></div>
      <p class="small muted">${p.done} of ${p.total} preparation steps done</p></a>`; })}</div>`
    : emptyState({ title: 'No trips yet', text: 'Plan a trip to get a checklist for documents, accommodation, arrival and the way home. Trips are saved on this device and open offline.',
      action: html`<a class="btn btn-primary btn-sm" href="#/plan/trip/new">Plan a trip</a>` })}`;
}

function tripEditor(root, id) {
  const existing = id !== 'new' ? store.get('trips', id) : null;
  if (id !== 'new' && !existing) { render(root, html`<div class="card"><h1 class="page-title" tabindex="-1">Trip not found</h1><p><a href="#/plan">Back to trips</a></p></div>`); return; }
  const t = existing || { options: {}, checks: [], custom: [] };
  const draw = () => {
    const cur = store.get('trips', t.id) || t;
    const items = buildChecklist(cur.options || {}).concat(cur.custom || []);
    const checks = new Set(cur.checks || []);
    const groups = [...CHECKLIST_GROUP_ORDER, 'Custom'].map(g => [g, items.filter(i => (i.group || 'Custom') === g)]).filter(([, l]) => l.length);
    const p = existing ? tripProgress(cur) : null;
    const contacts = getContacts();
    render(root, html`
      <p><a href="#/plan">&larr; All trips</a></p>
      ${pageHeader({ title: existing ? cur.destination : 'Plan a trip', subtitle: 'Saved on this device. Open it offline whenever you need it.', offline: 'full',
        actions: existing ? html`<button type="button" class="btn btn-outline btn-sm" id="btnPrintTrip">Print</button><button type="button" class="btn btn-danger-outline btn-sm" id="btnDelTrip">Delete trip</button>` : '' })}
      <form class="card" id="tripForm" novalidate>
        <h2>Trip details</h2>
        <div class="form-row">
          ${field({ id: 'tDest', label: 'Destination', control: html`<input type="text" id="tDest" maxlength="120" value="${cur.destination || ''}" autofocus>` })}
          <div class="form-row" style="margin:0">
            ${field({ id: 'tStart', label: 'Start date', control: html`<input type="date" id="tStart" value="${cur.start || ''}">` })}
            ${field({ id: 'tEnd', label: 'End date', control: html`<input type="date" id="tEnd" value="${cur.end || ''}">` })}</div>
        </div>
        <div class="form-row">
          ${field({ id: 'tStay', label: 'Accommodation name', control: html`<input type="text" id="tStay" maxlength="120" value="${cur.stayName || ''}">` })}
          ${field({ id: 'tAddr', label: 'Accommodation address and host contact', control: html`<input type="text" id="tAddr" maxlength="250" value="${cur.stayAddress || ''}">` })}
        </div>
        <div class="form-row">
          ${field({ id: 'tOut', label: 'Outbound transport', hint: 'Flight, train or bus details, times, booking reference.', control: html`<textarea id="tOut" rows="2" maxlength="400">${cur.outbound || ''}</textarea>` })}
          ${field({ id: 'tRet', label: 'Return transport', control: html`<textarea id="tRet" rows="2" maxlength="400">${cur.returnTrip || ''}</textarea>` })}
        </div>
        ${field({ id: 'tPlan', label: 'Itinerary', control: html`<textarea id="tPlan" rows="4" maxlength="3000">${cur.itinerary || ''}</textarea>` })}
        <h3>About this trip</h3><p class="small muted">These answers tailor the checklist.</p>
        ${TRIP_QUESTIONS.map(q => html`<label class="check"><input type="checkbox" data-opt="${q.key}" ${cur.options?.[q.key] ? raw('checked') : ''}><span>${q.label}</span></label>`)}
        <p class="form-note" style="margin-top:10px">${contacts.length ? `Trusted contacts to tell about this trip: ${contacts.map(c => c.name).join(', ')}.` : 'You have no trusted contacts yet. Add one in the Emergency Center so someone knows your plans.'}</p>
        <div class="form-actions"><button type="submit" class="btn btn-primary">${existing ? 'Save changes' : 'Save trip'}</button></div>
      </form>
      ${existing ? html`<section class="card"><div class="card-head"><h2>Preparation checklist</h2><span class="small muted">${p.done} of ${p.total}</span></div>
        <div class="progress" role="progressbar" aria-valuenow="${p.pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Progress"><span style="width:${p.pct}%"></span></div>
        ${groups.map(([g, list]) => html`<h3>${g}</h3>${list.map(i => html`<label class="check ${checks.has(i.id) ? 'done' : ''}"><input type="checkbox" data-check="${i.id}" ${checks.has(i.id) ? raw('checked') : ''}><span>${i.text}</span></label>`)}`)}
        <div class="row" style="margin-top:12px"><input type="text" class="input" id="customItem" placeholder="Add your own item" maxlength="120" aria-label="Add your own checklist item" style="flex:1"><button type="button" class="btn btn-outline btn-sm" id="btnAddItem">Add</button></div>
      </section>` : ''}`);
    wire(cur);
  };
  function wire(cur) {
    const form = root.querySelector('#tripForm');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = (id) => root.querySelector(id).value.trim();
      const options = {};
      root.querySelectorAll('[data-opt]').forEach(c => { options[c.dataset.opt] = c.checked; });
      const next = { ...cur, destination: val('#tDest'), start: val('#tStart'), end: val('#tEnd'), stayName: val('#tStay'), stayAddress: val('#tAddr'), outbound: val('#tOut'), returnTrip: val('#tRet'), itinerary: val('#tPlan'), options };
      const v = validateTrip(next);
      showFieldError(root, 'tDest', v.errors.destination); showFieldError(root, 'tEnd', v.errors.end);
      if (!v.ok) return;
      try { const saved = store.put('trips', next); toast('Trip saved on this device'); if (!existing) location.hash = `#/plan/trip/${saved.id}`; else draw(); }
      catch (err) { toast(err.message, { tone: 'error' }); }
    });
    root.querySelector('#btnPrintTrip')?.addEventListener('click', () => window.print());
    root.querySelector('#btnDelTrip')?.addEventListener('click', async () => {
      if (await confirmDialog({ title: 'Delete trip', message: `Delete the trip to ${cur.destination}?`, confirmLabel: 'Delete', danger: true })) { store.remove('trips', cur.id); location.hash = '#/plan'; }
    });
    root.querySelectorAll('[data-check]').forEach(c => c.addEventListener('change', () => {
      const s = new Set(cur.checks || []);
      if (c.checked) s.add(c.dataset.check); else s.delete(c.dataset.check);
      store.put('trips', { ...store.get('trips', cur.id), checks: [...s] }); draw();
    }));
    const add = () => {
      const text = root.querySelector('#customItem').value.trim();
      if (!text) return;
      const latest = store.get('trips', cur.id);
      store.put('trips', { ...latest, custom: [...(latest.custom || []), { id: `c${Date.now()}`, text, group: 'Custom' }] }); draw();
    };
    root.querySelector('#btnAddItem')?.addEventListener('click', add);
    root.querySelector('#customItem')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
  }
  draw();
}

export function mount(root, { params, query }) {
  if (params[0] === 'trip') return tripEditor(root, params[1] || 'new');
  const tab = params[0] === 'routes' ? 'routes' : 'trips';
  render(root, html`
    ${pageHeader({ title: 'Plan', subtitle: 'Prepare a trip and compare routes with the safety-related information that is actually recorded.', offline: 'partial',
      actions: tab === 'trips' ? html`<a class="btn btn-primary" href="#/plan/trip/new">Plan a trip</a>` : '' })}
    <div class="tabs" role="tablist"><a class="tab" role="tab" aria-selected="${tab === 'trips'}" href="#/plan">Trips (works offline)</a><a class="tab" role="tab" aria-selected="${tab === 'routes'}" href="#/plan/routes">Compare routes (needs internet)</a></div>
    <div id="planPanel">${tab === 'trips' ? tripList(root) : ''}</div>`);
  if (tab === 'routes') return mountRoutes(root.querySelector('#planPanel'), query);
}
