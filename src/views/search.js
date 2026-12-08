/**
 * Unified search across guides, emergency numbers, community reports, saved trips/routes and notes.
 * Everything searched here is already on the device, so search works offline.
 */
import { html, raw, render, esc } from '../core/html.js';
import { pageHeader } from '../core/ui.js';
import { GUIDES } from '../content/guides.js';
import { knownCountries, emergencyFor, kindLabel } from '../content/emergency.js';
import { allKnown, categoryLabel, STATUS_INFO } from '../core/reportsData.js';
import { store } from '../core/store.js';
import { setCountryCode } from '../core/safety.js';
import { countryName } from '../i18n.js';
import { fmtDate, timeAgo } from '../core/util.js';
import { debounce } from '../core/util.js';

export const TYPES = { guide: 'Guides', emergency: 'Emergency info', report: 'Community reports', trip: 'Trips and destinations', note: 'Notes' };

export function buildDocs() {
  const docs = [];
  for (const g of GUIDES) docs.push({ type: 'guide', title: g.title, text: `${g.summary} ${g.tags.join(' ')} ${g.immediate.join(' ')} ${g.steps.join(' ')}`, href: `#/guides/${g.id}`, meta: `Guide · ${g.group} · general guidance` });
  for (const c of knownCountries()) {
    const info = emergencyFor(c);
    if (!info.entries.length) continue;
    docs.push({ type: 'emergency', title: `Emergency numbers: ${countryName(c)}`, text: `${countryName(c)} ${info.entries.map(e => `${e.number} ${kindLabel(e.kind)} ${e.label}`).join(' ')}`, href: '#/emergency', country: c,
      meta: `${info.entries.map(e => e.number).slice(0, 4).join(', ')} · ${info.entries.every(e => e.level === 'official') ? 'official source' : 'public list, not verified'}` });
  }
  for (const r of allKnown()) docs.push({ type: 'report', title: categoryLabel(r.category), text: `${r.description || ''} ${categoryLabel(r.category)}`, href: '#/reports', meta: `${r.local ? 'Saved on this device' : (STATUS_INFO[r.status]?.label || 'Unverified')} community report · ${timeAgo(r.createdAt)}`, status: r.status });
  for (const t of store.list('trips')) docs.push({ type: 'trip', title: t.destination, text: `${t.stayName || ''} ${t.stayAddress || ''} ${t.itinerary || ''} ${t.outbound || ''} ${t.returnTrip || ''}`, href: `#/plan/trip/${t.id}`, meta: `Trip${t.start ? ` · ${fmtDate(t.start)}` : ''}` });
  for (const r of store.list('routes')) docs.push({ type: 'trip', title: r.name, text: `${r.from?.label || ''} ${r.to?.label || ''}`, href: '#/plan/routes', meta: 'Saved route' });
  for (const n of store.list('notes')) docs.push({ type: 'note', title: n.title, text: `${n.body} ${n.category}`, href: '#/notes', meta: `Note · ${n.category}` });
  return docs;
}

const words = (s) => String(s).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

export function searchDocs(docs, query, types = []) {
  const q = words(query);
  if (!q.length) return [];
  return docs
    .filter(d => !types.length || types.includes(d.type))
    .map(d => {
      const title = d.title.toLowerCase();
      const text = d.text.toLowerCase();
      let score = 0;
      for (const w of q) {
        if (title.includes(w)) score += 5;
        if (text.includes(w)) score += 1;
        else if (!title.includes(w)) return { d, score: 0, miss: true };
      }
      return { d, score };
    })
    .filter(r => r.score > 0 && !r.miss)
    .sort((a, b) => b.score - a.score);
}

export function highlight(text, query) {
  const ws = words(query).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const safe = esc(text);
  if (!ws.length) return raw(safe);
  return raw(safe.replace(new RegExp(`(${ws.join('|')})`, 'gi'), '<mark>$1</mark>'));
}

export function mount(root, { query }) {
  let q = query.get('q') || '';
  let types = [];
  const docs = buildDocs();
  const draw = () => {
    const results = searchDocs(docs, q, types).slice(0, 40);
    const suggestions = q.length >= 2 && results.length < 3 ? [] : [];
    render(root, html`
      ${pageHeader({ title: 'Search', subtitle: 'Search guides, emergency numbers, community reports, trips and notes. Press / anywhere to jump here.', offline: 'full' })}
      <div class="card">
        <div class="field" style="margin:0"><label for="sq">Search SafeMap</label><input type="search" id="sq" value="${q}" placeholder="For example: passport, Spain, dark street" autocomplete="off" autofocus></div>
        <div class="chips" role="group" aria-label="Filter by type" style="margin-top:10px">${Object.entries(TYPES).map(([k, v]) => html`<button type="button" class="chip" aria-pressed="${types.includes(k)}" data-type="${k}">${v}</button>`)}</div>
      </div>
      <div id="results" role="region" aria-live="polite" aria-label="Search results">
        ${!q ? html`<div class="card"><h2>Try searching for</h2><div class="chips">${['followed', 'passport', 'earthquake', 'taxi', 'lighting', 'checklist'].map(s => html`<button type="button" class="chip" data-s="${s}">${s}</button>`)}</div></div>`
          : results.length ? html`<div class="card"><p class="small muted">${results.length} result${results.length === 1 ? '' : 's'}</p>${results.map(({ d }) => html`<a class="search-hit" href="${d.href}" ${d.country ? raw(`data-country="${d.country}"`) : ''}>
              <div class="item-title">${highlight(d.title, q)}</div><div class="item-meta">${TYPES[d.type]} · ${d.meta}</div></a>`)}</div>`
          : html`<div class="card"><p>No results for "${q}". Try fewer or different words. Search only covers what is saved on this device and SafeMap's built-in content.</p></div>`}
      </div>`);
    wire();
  };
  const update = debounce(() => { const i = root.querySelector('#sq'); const pos = i.selectionStart; draw(); const n = root.querySelector('#sq'); n.focus(); n.setSelectionRange(pos, pos); }, 120);
  function wire() {
    root.querySelector('#sq').addEventListener('input', (e) => { q = e.target.value; update(); });
    root.querySelectorAll('[data-type]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.type; types = types.includes(k) ? types.filter(x => x !== k) : [...types, k]; draw(); }));
    root.querySelectorAll('[data-s]').forEach(b => b.addEventListener('click', () => { q = b.dataset.s; draw(); }));
    root.querySelectorAll('[data-country]').forEach(a => a.addEventListener('click', () => setCountryCode(a.dataset.country)));
  }
  draw();
  root.querySelector('#sq').focus();
}
