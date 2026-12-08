/**
 * Community reports: browse, submit, track your own, guidelines. Reports are user-submitted and are never
 * presented as confirmed incidents unless a moderator has reviewed them.
 */
import { html, raw, render } from '../core/html.js';
import { pageHeader, field, showFieldError, emptyState, withBusy, offlineTag } from '../core/ui.js';
import { badge } from '../core/quality.js';
import { openDialog } from '../core/dialog.js';
import { toast } from '../core/toast.js';
import { state, post } from '../core/api.js';
import { timeAgo, fmtDateTime, toLocalInput } from '../core/util.js';
import { mountLocationPicker } from '../core/location.js';
import {
  CATEGORIES, STATUS_INFO, levelOf, categoryLabel, cachedPublic, fetchPublic, drafts, removeDraft, outbox, mine,
  validateReport, submitReport, flushOutbox, refreshMyStatuses, prepareImage
} from '../core/reportsData.js';
import { app } from '../app.js';
import { feedbackDialog } from './feedback.js';

export const GUIDELINES = [
  'Report what you saw or experienced at a place: poor lighting, hazards, harassment, suspicious behaviour, unsafe transport.',
  'Describe the situation, not the person. Do not name, describe or photograph identifiable people, and do not include phone numbers, addresses of homes or other private details. SafeMap removes obvious phone numbers and emails automatically.',
  'Stay factual. Say what you observed and when. Do not guess motives or accuse anyone.',
  'Do not report emergencies here. If someone is in danger, call your local emergency number. Reports are not monitored in real time.',
  'Photos are optional. Pictures of locations (a broken light, a hazard) are welcome. SafeMap removes embedded location data from photos, but take care not to include faces or number plates.',
  'False or abusive reports can be removed. Reports are reviewed by moderators and may be rejected without a detailed explanation.'
];

export const HOW_IT_WORKS = [
  ['Submitted', 'Your report appears on the map as an unverified community report. It is not a confirmed incident.'],
  ['Reviewed', 'A moderator may mark it Reviewed (it looks credible and follows the guidelines) or Not accepted (it is hidden).'],
  ['Duplicates', 'If a similar report of the same kind exists within about 60 m from the last 3 weeks, yours is counted as a confirmation of it rather than a new report.'],
  ['Resolved', 'Moderators can mark a concern as reported resolved, for example when a light is fixed.'],
  ['Privacy', 'Anonymous reports are allowed. Reported coordinates are rounded to about 11 m. Reporter identity is never shown publicly or to moderators.']
];

function reportCard(r, { allowActions = true } = {}) {
  const st = STATUS_INFO[r.status] || STATUS_INFO.pending;
  return html`<article class="card">
    <div class="row between"><h2 style="margin:0">${categoryLabel(r.category)}</h2>
      <span class="row" style="gap:6px">${r.local ? html`<span class="q-badge q-neutral">Saved on this device only</span>` : badge(levelOf(r))}</span></div>
    <p class="item-meta">Happened ${fmtDateTime(r.occurredAt)} · Submitted ${timeAgo(r.createdAt)}${r.confirmations ? ` · ${r.confirmations} similar report${r.confirmations === 1 ? '' : 's'} merged` : ''}</p>
    ${r.description ? html`<p style="margin-top:8px">${r.description}</p>` : html`<p class="muted" style="margin-top:8px">No description.</p>`}
    ${r.imageUrl ? html`<img src="${r.imageUrl}" alt="Photo attached to the report" loading="lazy" style="max-width:100%; max-height:220px; border-radius:8px; margin-top:8px">` : ''}
    <p class="small muted" style="margin-top:8px"><strong>${st.label}:</strong> ${st.text}${r.publicNote ? ` Moderator note: ${r.publicNote}` : ''}</p>
    ${allowActions && !r.local ? html`<div class="item-actions">
      <button type="button" class="btn btn-outline btn-sm" data-confirm="${r.id}">I saw this too</button>
      <button type="button" class="btn btn-outline btn-sm" data-correct="${r.id}">Request a correction</button>
      <button type="button" class="btn btn-outline btn-sm" data-show="${r.id}">Show on map</button></div>` : ''}
  </article>`;
}

export function openReportForm({ onDone, preset = {} } = {}) {
  let loc = preset.location || null;
  let image = null;
  openDialog({
    title: 'Report a safety concern', subtitle: 'Reports are community-submitted and unverified until reviewed.', wide: true,
    body: html`<form id="rForm" novalidate>
      <div class="callout warn" style="margin-bottom:12px"><strong>In an emergency, call your local emergency number.</strong> Reports are not watched in real time.</div>
      ${field({ id: 'rCat', label: 'What kind of concern is it?', control: html`<select id="rCat" autofocus><option value="">Choose...</option>${Object.entries(CATEGORIES).map(([k, v]) => html`<option value="${k}" ${k === preset.category ? raw('selected') : ''}>${v}</option>`)}</select>` })}
      <div id="rLoc"></div><p class="field-error" id="rLoc-err" role="alert" hidden></p>
      ${field({ id: 'rWhen', label: 'When did it happen?', control: html`<input type="datetime-local" id="rWhen" value="${toLocalInput()}" max="${toLocalInput()}">` })}
      ${field({ id: 'rDesc', label: 'What did you notice?', hint: 'Describe the place and what happened. No names, phone numbers or home addresses. Max 600 characters.', control: html`<textarea id="rDesc" maxlength="600" rows="4"></textarea>` })}
      ${field({ id: 'rImg', label: 'Photo of the place (optional)', hint: 'Avoid faces and number plates. The photo is shrunk and its hidden location data is removed before upload.', control: html`<input type="file" id="rImg" accept="image/jpeg,image/png,image/webp">` })}
      <label class="check"><input type="checkbox" id="rAgree"><span>I have read the <a href="#/reports/guidelines" target="_blank">reporting guidelines</a> and this report contains no private personal details.</span></label>
      <p class="field-error" id="rAgree-err" role="alert" hidden></p>
      <p class="form-status" id="rStatus" role="status"></p>
      <div class="form-actions"><button type="submit" class="btn btn-primary">Submit report</button></div>
    </form>`,
    onMount: (el, dlg) => {
      const picker = mountLocationPicker(el.querySelector('#rLoc'), { label: 'Where is it?', allowMap: true, mapHint: 'Tap the map where the problem is', onChange: (l) => { loc = l; } });
      if (loc) picker.set(loc, { silent: true });
      el.querySelector('#rImg').addEventListener('change', async (e) => {
        const f = e.target.files[0]; image = null; showFieldError(el, 'rImg', '');
        if (!f) return;
        try { image = await prepareImage(f); } catch (err) { showFieldError(el, 'rImg', err.message); e.target.value = ''; }
      });
      el.querySelector('#rForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const rep = { category: el.querySelector('#rCat').value, location: loc || picker.get(), description: el.querySelector('#rDesc').value, occurredAt: el.querySelector('#rWhen').value, image };
        const v = validateReport(rep);
        showFieldError(el, 'rCat', v.errors.category); showFieldError(el, 'rDesc', v.errors.description); showFieldError(el, 'rWhen', v.errors.occurredAt);
        const le = el.querySelector('#rLoc-err'); le.textContent = v.errors.location || ''; le.hidden = !v.errors.location;
        const agree = el.querySelector('#rAgree').checked;
        const ae = el.querySelector('#rAgree-err'); ae.textContent = agree ? '' : 'Please confirm before submitting'; ae.hidden = agree;
        if (!v.ok || !agree) return;
        const status = el.querySelector('#rStatus'); status.className = 'form-status'; status.textContent = 'Sending...';
        await withBusy(e.submitter || el.querySelector('button[type=submit]'), async () => {
          try {
            const res = await submitReport(rep);
            dlg.close();
            if (res.queued) toast('You are offline. The report is saved on this device and will be sent when you reconnect.', { ms: 7000 });
            else if (res.duplicate) toast('A similar report already exists nearby. Yours was counted as a confirmation.', { ms: 7000 });
            else toast('Report submitted. It is shown as unverified until a moderator reviews it.', { ms: 7000 });
            if (res.redacted) toast('Phone numbers or emails in your text were removed to protect privacy.', { ms: 7000 });
            onDone?.();
          } catch (err) { status.className = 'form-status error'; status.textContent = err.message; }
        });
      });
    }
  });
}

export function mount(root, { params }) {
  let tab = params[0] === 'mine' ? 'mine' : params[0] === 'guidelines' ? 'guidelines' : 'browse';
  let filterCat = '';
  let items = cachedPublic().items;
  let note = '';
  let loading = false;

  async function load() {
    loading = true; draw();
    try { items = await fetchPublic(); note = ''; }
    catch { const at = cachedPublic().at; note = at ? `Could not reach the server. Showing a saved copy from ${timeAgo(at)}.` : 'Community reports need a connection to the SafeMap server and none have been saved on this device yet.'; }
    loading = false; app.setReports([...items.map(r => ({ ...r, categoryLabel: categoryLabel(r.category) })), ...drafts().map(r => ({ ...r, status: 'pending', local: true }))]);
    draw();
  }

  function tabs() {
    const t = (id, label) => html`<button type="button" class="tab" role="tab" aria-selected="${tab === id}" data-tab="${id}">${label}</button>`;
    return html`<div class="tabs" role="tablist">${t('browse', 'Recent reports')}${t('mine', 'My reports')}${t('guidelines', 'Guidelines and how it works')}</div>`;
  }

  function browse() {
    const shown = items.filter(r => !filterCat || r.category === filterCat);
    const dr = drafts();
    return html`
      <div class="callout info">Reports are submitted by community members. <strong>Unverified reports are leads, not confirmed incidents.</strong> Check the date and status on each one.</div>
      <div class="row"><div class="field" style="margin:0"><label class="visually-hidden" for="fcat">Category</label>
        <select id="fcat"><option value="">All categories</option>${Object.entries(CATEGORIES).map(([k, v]) => html`<option value="${k}" ${k === filterCat ? raw('selected') : ''}>${v}</option>`)}</select></div>
        <button type="button" class="btn btn-outline btn-sm" id="btnReload">Refresh</button></div>
      ${note ? html`<div class="callout warn">${note}</div>` : ''}
      ${loading ? html`<p class="muted" role="status">Loading reports...</p>` : ''}
      ${dr.length ? html`<h2 class="page-sub" style="color:#e4e4e7">Saved on this device only (${dr.length})</h2>
        ${dr.map(d => html`<div>${reportCard({ ...d, status: 'pending' }, { allowActions: false })}
          <div class="item-actions"><button type="button" class="btn btn-primary btn-sm" data-submit-draft="${d.id}">Review and submit</button>
          <button type="button" class="btn btn-danger-outline btn-sm" data-del-draft="${d.id}">Delete</button></div></div>`)}` : ''}
      ${shown.length ? html`<div class="grid cols-auto">${shown.map(r => reportCard(r))}</div>`
        : (!loading ? emptyState({ title: 'No reports to show', text: state.serverUp === false ? 'The server is not reachable, so no community reports can be loaded.' : 'No reports match this filter. You can be the first to report a concern.' }) : '')}`;
  }

  function minePanel() {
    const q = outbox();
    const list = mine();
    return html`
      ${q.length ? html`<div class="callout warn"><strong>${q.length} report${q.length === 1 ? ' is' : 's are'} waiting to be sent.</strong> They are saved on this device and will be sent when you are online.
        <button type="button" class="btn btn-outline btn-sm" id="btnFlush" style="margin-left:8px">Try now</button></div>` : ''}
      ${list.length ? html`<ul class="list card">${list.map(r => { const st = STATUS_INFO[r.status]; return html`<li>
        <div class="item-title">${categoryLabel(r.category)} <span class="q-badge q-${st?.tone || 'neutral'}">${st?.label || (r.status === 'removed' ? 'No longer available' : r.status)}</span></div>
        <div class="item-meta">Submitted ${timeAgo(r.createdAt)} · status checked ${timeAgo(r.checkedAt)}${r.publicNote ? ` · Moderator note: ${r.publicNote}` : ''}</div></li>`; })}</ul>
        <button type="button" class="btn btn-outline btn-sm" id="btnStatus">Check status updates</button>`
        : emptyState({ title: 'You have not submitted any reports from this device', text: 'Reports you submit appear here with their review status, even if you did not sign in.' })}`;
  }

  function guidelines() {
    return html`<section class="card"><h2>Community guidelines</h2><ul class="bullets">${GUIDELINES.map(g => html`<li>${g}</li>`)}</ul></section>
      <section class="card"><h2>How reports are handled</h2><dl class="stack">${HOW_IT_WORKS.map(([k, v]) => html`<div><dt class="item-title">${k}</dt><dd class="muted">${v}</dd></div>`)}</dl>
      <p style="margin-top:12px">Think a report is wrong or sensitive? Use "Request a correction" on it, or <a href="#/feedback">send feedback</a>.</p></section>`;
  }

  function draw() {
    render(root, html`
      ${pageHeader({ title: 'Community reports', subtitle: 'Share concerns about places and see what others have flagged.', offline: 'partial', actions: html`<button type="button" class="btn btn-primary" id="btnNewReport">Report a concern</button>` })}
      ${tabs()}
      <div id="panel">${tab === 'browse' ? browse() : tab === 'mine' ? minePanel() : guidelines()}</div>`);
    wire();
  }

  function wire() {
    root.querySelector('#btnNewReport').addEventListener('click', () => openReportForm({ onDone: () => { refreshMyStatuses(); load(); } }));
    root.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; if (tab === 'mine') refreshMyStatuses().then(draw); draw(); }));
    root.querySelector('#fcat')?.addEventListener('change', (e) => { filterCat = e.target.value; draw(); });
    root.querySelector('#btnReload')?.addEventListener('click', load);
    root.querySelector('#btnFlush')?.addEventListener('click', async () => { const n = await flushOutbox(); toast(n ? `${n} report${n === 1 ? '' : 's'} sent` : 'Could not send yet. Check your connection.'); draw(); });
    root.querySelector('#btnStatus')?.addEventListener('click', async () => { await refreshMyStatuses(); draw(); toast('Statuses updated'); });
    root.querySelectorAll('[data-del-draft]').forEach(b => b.addEventListener('click', () => { removeDraft(b.dataset.delDraft); draw(); }));
    root.querySelectorAll('[data-submit-draft]').forEach(b => b.addEventListener('click', () => {
      const d = drafts().find(x => x.id === b.dataset.submitDraft);
      openReportForm({ preset: { category: d.category, location: { lat: d.lat, lng: d.lng, label: 'Saved location' } }, onDone: () => { removeDraft(d.id); load(); } });
    }));
    root.querySelectorAll('[data-confirm]').forEach(b => b.addEventListener('click', async () => {
      try { const r = await post(`/api/reports/${b.dataset.confirm}/confirm`); toast(r.counted ? 'Thanks, your confirmation was counted' : 'You already confirmed this report'); load(); }
      catch (e) { toast(e.message, { tone: 'error' }); }
    }));
    root.querySelectorAll('[data-correct]').forEach(b => b.addEventListener('click', () => feedbackDialog({ kind: 'correction', reportId: b.dataset.correct })));
    root.querySelectorAll('[data-show]').forEach(b => b.addEventListener('click', () => {
      const r = items.find(x => x.id === b.dataset.show);
      location.hash = '#/map';
      setTimeout(() => app.mapManager.flyToEntity(r.lat, r.lng, 17), 150);
    }));
  }

  if (params[0] === 'new') { draw(); openReportForm({ onDone: () => { location.hash = '#/reports'; } }); }
  else draw();
  load();
}
