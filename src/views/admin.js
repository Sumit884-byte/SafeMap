/**
 * Administration (moderators and admins). Reporter identities are never shown.
 */
import { html, raw, render } from '../core/html.js';
import { pageHeader, field, showFieldError, emptyState } from '../core/ui.js';
import { openDialog, confirmDialog } from '../core/dialog.js';
import { toast } from '../core/toast.js';
import { state, get, post, put, patch, del } from '../core/api.js';
import { categoryLabel, STATUS_INFO } from '../core/reportsData.js';
import { KIND_LABEL } from '../content/emergency.js';
import { fmtDateTime, timeAgo } from '../core/util.js';

const isAdmin = () => state.user?.role === 'admin';

export function mount(root) {
  if (!['moderator', 'admin'].includes(state.user?.role)) {
    render(root, html`<div class="card"><h1 class="page-title" tabindex="-1">Administration</h1><p>You need a moderator or administrator account to see this page. <a href="#/settings">Sign in</a></p></div>`);
    return;
  }
  let tab = 'reports'; let statusFilter = 'pending'; let data = {};
  const tabs = [['reports', 'Reports'], ['feedback', 'Feedback'], ['stats', 'Data quality and analytics'], ...(isAdmin() ? [['emergency', 'Emergency info'], ['people', 'Roles and audit']] : [])];

  async function load() {
    try {
      if (tab === 'reports') data.reports = (await get(`/api/admin/reports${statusFilter ? `?status=${statusFilter}` : ''}`)).reports;
      if (tab === 'feedback') data.feedback = (await get('/api/admin/feedback')).items;
      if (tab === 'stats') data.stats = await get('/api/admin/stats');
      if (tab === 'emergency') data.emergency = (await get('/api/emergency')).items;
      if (tab === 'people') data.audit = (await get('/api/admin/audit')).entries;
      data.error = '';
    } catch (e) { data.error = e.message; }
    draw();
  }

  function reportsPanel() {
    return html`<div class="row"><div class="field" style="margin:0"><label class="visually-hidden" for="stf">Status</label><select id="stf"><option value="">All statuses</option>${Object.keys(STATUS_INFO).map(s => html`<option value="${s}" ${s === statusFilter ? raw('selected') : ''}>${STATUS_INFO[s].label}</option>`)}</select></div></div>
      ${(data.reports || []).length ? html`<div class="grid cols-auto">${data.reports.map(r => html`<article class="card"><div class="row between"><h2 style="margin:0">${categoryLabel(r.category)}</h2><span class="q-badge q-${STATUS_INFO[r.status].tone}">${STATUS_INFO[r.status].label}</span></div>
        <p class="item-meta">Happened ${fmtDateTime(r.occurredAt)} · submitted ${timeAgo(r.createdAt)} · ${r.registered ? 'signed-in reporter' : 'anonymous'} · ${r.confirmations} merged · ${r.lat}, ${r.lng}</p>
        <p style="margin-top:8px">${r.description || 'No description.'}</p>
        ${r.imageUrl ? html`<img src="${r.imageUrl}" alt="Attached photo" loading="lazy" style="max-width:100%; max-height:200px; border-radius:8px; margin-top:8px">` : ''}
        ${r.publicNote ? html`<p class="small muted">Public note: ${r.publicNote}</p>` : ''}
        <div class="item-actions"><button type="button" class="btn btn-outline btn-sm" data-mod="${r.id}" data-to="verified">Mark reviewed</button><button type="button" class="btn btn-outline btn-sm" data-mod="${r.id}" data-to="resolved">Resolved</button>
        <button type="button" class="btn btn-danger-outline btn-sm" data-mod="${r.id}" data-to="rejected">Reject</button><button type="button" class="btn btn-outline btn-sm" data-mod="${r.id}" data-to="pending">Back to unverified</button></div></article>`)}</div>`
        : emptyState({ title: 'No reports in this view' })}`;
  }

  function feedbackPanel() {
    return (data.feedback || []).length ? html`<ul class="list card">${data.feedback.map(f => html`<li><div class="item-title"><span class="q-badge q-neutral">${f.kind}</span> <span class="q-badge q-${f.status === 'open' ? 'warn' : 'good'}">${f.status}</span></div>
      <p style="margin-top:6px">${f.message}</p><div class="item-meta">${timeAgo(f.createdAt)}${f.reportId ? ` · about report ${f.reportId}` : ''}${f.contact ? ` · reply to ${f.contact}` : ''}</div>
      <div class="item-actions"><button type="button" class="btn btn-outline btn-sm" data-fb="${f.id}" data-to="reviewed">Reviewed</button><button type="button" class="btn btn-outline btn-sm" data-fb="${f.id}" data-to="closed">Close</button></div></li>`)}</ul>` : emptyState({ title: 'No feedback yet' });
  }

  function statsPanel() {
    const s = data.stats; if (!s) return '';
    const row = (k, v) => html`<tr><td>${k}</td><td>${v}</td></tr>`;
    return html`<div class="grid cols-2"><section class="card"><h2>Reports</h2><table class="simple"><tbody>${row('Total', s.reports.total)}${row('Last 7 days', s.reports.last7Days)}${row('Last 30 days', s.reports.last30Days)}
      ${Object.entries(s.reports.byStatus).map(([k, v]) => row(`Status: ${k}`, v))}${Object.entries(s.reports.byCategory).map(([k, v]) => row(categoryLabel(k), v))}${row('Duplicates merged', s.reports.duplicatesMerged)}</tbody></table></section>
      <section class="card"><h2>Data quality</h2><table class="simple"><tbody>${row('Unverified reports waiting over 7 days', s.reports.pendingOlderThan7Days)}${row('Emergency records verified', s.emergencyInfo.byStatus.verified || 0)}${row('Emergency records unverified', s.emergencyInfo.byStatus.unverified || 0)}${row('Emergency records outdated', s.emergencyInfo.byStatus.outdated || 0)}${row('Verified records older than 12 months', s.emergencyInfo.verifiedOlderThan12Months)}${row('Open feedback', s.feedback.byStatus.open || 0)}${row('Registered accounts', s.users)}</tbody></table>
      <p class="small muted">Counts only. Generated ${timeAgo(s.generatedAt)}.</p></section></div>`;
  }

  function emergencyPanel() {
    const items = data.emergency || [];
    return html`<div class="row"><button type="button" class="btn btn-primary btn-sm" id="btnAddEm">Add record</button></div>
      <div class="card"><p class="small muted">A record can only be marked verified with a source and a verification date. Verified records replace SafeMap's built-in numbers for that country.</p>
      ${items.length ? html`<div class="table-wrap"><table class="simple"><thead><tr><th>Country</th><th>Type</th><th>Number</th><th>Status</th><th>Source</th><th>Verified</th><th></th></tr></thead><tbody>${items.map(i => html`<tr><td>${i.country}</td><td>${KIND_LABEL[i.category] || i.category}</td><td>${i.number}</td><td>${i.status}</td><td>${i.source || '-'}</td><td>${i.verifiedAt || '-'}</td>
        <td><button type="button" class="btn btn-outline btn-sm" data-emedit="${i.id}">Edit</button> <button type="button" class="btn btn-danger-outline btn-sm" data-emdel="${i.id}">Delete</button></td></tr>`)}</tbody></table></div>` : emptyState({ title: 'No server records', text: 'Built-in numbers are used until you add verified records.' })}</div>`;
  }

  function peoplePanel() {
    return html`<section class="card"><h2>Set a role</h2><form id="roleForm" class="row" novalidate>
      <div class="field" style="margin:0; flex:1; min-width:200px"><label class="visually-hidden" for="rEmail">Email</label><input type="email" id="rEmail" placeholder="account email"></div>
      <div class="field" style="margin:0"><label class="visually-hidden" for="rRole">Role</label><select id="rRole"><option>user</option><option>moderator</option><option>admin</option></select></div>
      <button class="btn btn-primary btn-sm" type="submit">Apply</button></form></section>
      <section class="card"><h2>Recent admin actions</h2>${(data.audit || []).length ? html`<ul class="list">${data.audit.map(a => html`<li><span class="item-title">${a.action}</span> <span class="item-meta">${a.target} · ${fmtDateTime(a.ts)}</span></li>`)}</ul>` : '<p class="muted">Nothing yet.</p>'}</section>`;
  }

  function emergencyDialog(rec) {
    const r = rec || { status: 'unverified', category: 'emergency' };
    openDialog({ title: rec ? 'Edit emergency record' : 'Add emergency record', wide: true, body: html`<form id="emForm" novalidate>
      <div class="form-row">${field({ id: 'eCountry', label: 'Country code (ISO 2 letters)', control: html`<input type="text" id="eCountry" maxlength="2" value="${r.country || ''}" autofocus>` })}
      ${field({ id: 'eCat', label: 'Type', control: html`<select id="eCat">${Object.entries(KIND_LABEL).map(([k, v]) => html`<option value="${k}" ${k === r.category ? raw('selected') : ''}>${v}</option>`)}</select>` })}</div>
      <div class="form-row">${field({ id: 'eNum', label: 'Number', control: html`<input type="text" id="eNum" maxlength="20" value="${r.number || ''}">` })}
      ${field({ id: 'eLabel', label: 'Name (optional)', control: html`<input type="text" id="eLabel" maxlength="100" value="${r.label || ''}">` })}</div>
      <div class="form-row">${field({ id: 'eStatus', label: 'Status', control: html`<select id="eStatus">${['verified', 'unverified', 'outdated'].map(s => html`<option ${s === r.status ? raw('selected') : ''}>${s}</option>`)}</select>` })}
      ${field({ id: 'eDate', label: 'Verification date', hint: 'YYYY-MM-DD. Required for verified.', control: html`<input type="text" id="eDate" maxlength="10" value="${r.verifiedAt || ''}" placeholder="2026-01-31">` })}</div>
      ${field({ id: 'eSrc', label: 'Source (required for verified)', control: html`<input type="text" id="eSrc" maxlength="200" value="${r.source || ''}">` })}
      ${field({ id: 'eUrl', label: 'Source link (https://)', control: html`<input type="url" id="eUrl" maxlength="300" value="${r.sourceUrl || ''}">` })}
      ${field({ id: 'eIns', label: 'Instructions (optional)', control: html`<textarea id="eIns" maxlength="500">${r.instructions || ''}</textarea>` })}
      <p class="form-status" id="eSt" role="status"></p><div class="form-actions"><button class="btn btn-primary" type="submit">Save</button></div></form>`,
      onMount: (el, dlg) => el.querySelector('#emForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const v = (id) => el.querySelector(id).value.trim();
        const body = { country: v('#eCountry'), category: v('#eCat'), number: v('#eNum'), label: v('#eLabel'), status: v('#eStatus'), verifiedAt: v('#eDate'), source: v('#eSrc'), sourceUrl: v('#eUrl'), instructions: v('#eIns') };
        try { await (rec ? put(`/api/admin/emergency/${rec.id}`, body) : post('/api/admin/emergency', body)); dlg.close(); toast('Saved'); load(); }
        catch (err) { const s = el.querySelector('#eSt'); s.className = 'form-status error'; s.textContent = err.message; }
      }) });
  }

  function draw() {
    render(root, html`
      ${pageHeader({ title: 'Administration', subtitle: `Signed in as ${state.user.email} (${state.user.role}). Reporter identities are never shown here.`, offline: 'none' })}
      <div class="tabs" role="tablist">${tabs.map(([id, label]) => html`<button type="button" class="tab" role="tab" aria-selected="${tab === id}" data-tab="${id}">${label}</button>`)}</div>
      ${data.error ? html`<div class="callout danger">${data.error}</div>` : ''}
      <div>${tab === 'reports' ? reportsPanel() : tab === 'feedback' ? feedbackPanel() : tab === 'stats' ? statsPanel() : tab === 'emergency' ? emergencyPanel() : peoplePanel()}</div>`);
    wire();
  }

  function wire() {
    root.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; load(); }));
    root.querySelector('#stf')?.addEventListener('change', (e) => { statusFilter = e.target.value; load(); });
    root.querySelectorAll('[data-mod]').forEach(b => b.addEventListener('click', async () => {
      const to = b.dataset.to;
      const note = to === 'rejected' || to === 'verified' ? (prompt('Optional note shown publicly with the status (leave empty for none):', '') ?? null) : '';
      if (note === null) return;
      try { await patch(`/api/admin/reports/${b.dataset.mod}`, { status: to, publicNote: note }); toast('Updated'); load(); } catch (e) { toast(e.message, { tone: 'error' }); }
    }));
    root.querySelectorAll('[data-fb]').forEach(b => b.addEventListener('click', async () => { try { await patch(`/api/admin/feedback/${b.dataset.fb}`, { status: b.dataset.to }); load(); } catch (e) { toast(e.message, { tone: 'error' }); } }));
    root.querySelector('#btnAddEm')?.addEventListener('click', () => emergencyDialog(null));
    root.querySelectorAll('[data-emedit]').forEach(b => b.addEventListener('click', () => emergencyDialog(data.emergency.find(i => i.id === b.dataset.emedit))));
    root.querySelectorAll('[data-emdel]').forEach(b => b.addEventListener('click', async () => {
      if (await confirmDialog({ title: 'Delete record', message: 'Delete this emergency record?', confirmLabel: 'Delete', danger: true })) { try { await del(`/api/admin/emergency/${b.dataset.emdel}`); load(); } catch (e) { toast(e.message, { tone: 'error' }); } }
    }));
    root.querySelector('#roleForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await post('/api/admin/role', { email: root.querySelector('#rEmail').value.trim(), role: root.querySelector('#rRole').value }); toast('Role updated'); load(); } catch (err) { toast(err.message, { tone: 'error' }); }
    });
  }

  load();
}
