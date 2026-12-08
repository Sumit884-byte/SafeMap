/**
 * Safety guides: a list grouped by situation and a detail page with the same five sections every time.
 */
import { html, render } from '../core/html.js';
import { pageHeader, icon } from '../core/ui.js';
import { badge } from '../core/quality.js';
import { GUIDES, GUIDE_GROUPS, GUIDES_UPDATED, getGuide } from '../content/guides.js';
import { emergencyFor } from '../content/emergency.js';
import { getCountryCode } from '../core/safety.js';
import { telLink, fmtDate } from '../core/util.js';
import { countryName } from '../i18n.js';

function list(root) {
  render(root, html`
    ${pageHeader({ title: 'Safety guides', subtitle: 'Clear steps for situations that are hard to think through under stress. Every guide has the same sections: priorities, steps, what to avoid, and when to call for help.', offline: 'full' })}
    <div class="callout warn"><strong>General guidance, not official instructions.</strong> Written for SafeMap in ${fmtDate(GUIDES_UPDATED, { year: 'numeric', month: 'long' })}. Laws and services differ by country. If you or someone else is in danger, call your local emergency number first.</div>
    ${GUIDE_GROUPS.map(g => html`<section aria-label="${g}"><h2 class="page-sub" style="font-weight:600; color:#e4e4e7; margin-bottom:8px">${g}</h2>
      <div class="grid cols-auto">${GUIDES.filter(x => x.group === g).map(x => html`<a class="card link-card" href="#/guides/${x.id}">
        <h2 style="margin-bottom:6px">${x.title}</h2><p>${x.summary}</p></a>`)}</div></section>`)}`);
}

function detail(root, guide) {
  const info = emergencyFor(getCountryCode());
  const main = info.entries.find(e => e.kind === 'emergency') || info.entries.find(e => e.kind.startsWith('police')) || info.entries[0];
  const idx = GUIDES.indexOf(guide);
  render(root, html`
    <p><a href="#/guides">&larr; All guides</a></p>
    ${pageHeader({ title: guide.title, subtitle: guide.summary, offline: 'full' })}
    <div class="row">${badge('guidance')}<span class="small muted">Reviewed ${fmtDate(GUIDES_UPDATED)}</span></div>
    <section class="guide-section priority" aria-labelledby="g-imm"><h2 id="g-imm">Immediate priorities</h2><ul class="bullets">${guide.immediate.map(i => html`<li>${i}</li>`)}</ul></section>
    <section class="guide-section" aria-labelledby="g-steps"><h2 id="g-steps">Step by step</h2><ol class="steps">${guide.steps.map(i => html`<li>${i}</li>`)}</ol></section>
    <section class="guide-section avoid" aria-labelledby="g-avoid"><h2 id="g-avoid">Things to avoid</h2><ul class="bullets">${guide.avoid.map(i => html`<li>${i}</li>`)}</ul></section>
    <section class="guide-section call" aria-labelledby="g-call"><h2 id="g-call">Contact emergency services if</h2><ul class="bullets">${guide.emergency.map(i => html`<li>${i}</li>`)}</ul>
      ${main ? html`<p style="margin-top:10px"><a class="btn btn-emergency btn-sm" href="${telLink(main.number)}">Call ${main.number}</a> <span class="small muted">${countryName(getCountryCode())}: from a ${main.level === 'official' ? 'verified' : 'public, unverified'} list. Confirm locally.</span></p>`
        : html`<p class="small" style="margin-top:10px">SafeMap has no number on file for your country. <a href="#/emergency">Check the Emergency Center</a>.</p>`}</section>
    <section class="guide-section" aria-labelledby="g-rem"><h2 id="g-rem">Safety reminders</h2><ul class="bullets">${guide.reminders.map(i => html`<li>${i}</li>`)}</ul></section>
    <div class="row between no-print">
      ${idx > 0 ? html`<a class="btn btn-outline btn-sm" href="#/guides/${GUIDES[idx - 1].id}">&larr; ${GUIDES[idx - 1].title}</a>` : html`<span></span>`}
      <button type="button" class="btn btn-outline btn-sm" id="btnPrint">Print</button>
      ${idx < GUIDES.length - 1 ? html`<a class="btn btn-outline btn-sm" href="#/guides/${GUIDES[idx + 1].id}">${GUIDES[idx + 1].title} &rarr;</a>` : html`<span></span>`}
    </div>`);
  root.querySelector('#btnPrint')?.addEventListener('click', () => window.print());
}

export function mount(root, { params }) {
  const guide = params[0] && getGuide(params[0]);
  if (guide) detail(root, guide);
  else if (params[0]) render(root, html`<div class="card"><h1 class="page-title" tabindex="-1">Guide not found</h1><p><a href="#/guides">See all guides</a></p></div>`);
  else list(root);
}
