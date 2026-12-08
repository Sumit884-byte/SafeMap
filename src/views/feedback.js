/**
 * Feedback, safety-information suggestions and correction requests (all go to the moderation team).
 */
import { html, raw, render } from '../core/html.js';
import { pageHeader, field, showFieldError, withBusy } from '../core/ui.js';
import { openDialog } from '../core/dialog.js';
import { toast } from '../core/toast.js';
import { post, state } from '../core/api.js';
import { GUIDELINES, HOW_IT_WORKS } from './reports.js';

const KINDS = {
  feedback: 'General feedback',
  suggestion: 'Suggest safety information (a number, a guide, a fix)',
  correction: 'Request a correction to a report or record',
  bug: 'Report a problem with the app'
};

export function validateFeedback({ kind, message, contact }) {
  const errors = {};
  if (!KINDS[kind]) errors.kind = 'Choose a type';
  const m = String(message || '').trim();
  if (m.length < 10) errors.message = 'Please write at least 10 characters';
  else if (m.length > 2000) errors.message = 'Message is too long (2000 characters maximum)';
  if (contact && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.trim())) errors.contact = 'Enter a valid email address, or leave this empty';
  return { ok: !Object.keys(errors).length, errors };
}

function formBody({ kind = 'feedback', reportId = '' }) {
  return html`<form id="fbForm" novalidate>
    ${field({ id: 'fbKind', label: 'Type', control: html`<select id="fbKind">${Object.entries(KINDS).map(([k, v]) => html`<option value="${k}" ${k === kind ? raw('selected') : ''}>${v}</option>`)}</select>` })}
    ${reportId ? html`<p class="small muted">About report: <code>${reportId}</code></p>` : ''}
    ${field({ id: 'fbMsg', label: 'Your message', hint: 'For a correction, say what is wrong and what it should say. Do not include private details about other people.', control: html`<textarea id="fbMsg" rows="5" maxlength="2000" autofocus></textarea>` })}
    ${field({ id: 'fbContact', label: 'Email for a reply (optional)', hint: 'Only used to reply about this message.', control: html`<input type="email" id="fbContact" maxlength="254" autocomplete="email">` })}
    <p class="form-status" id="fbStatus" role="status"></p>
    <div class="form-actions"><button type="submit" class="btn btn-primary">Send</button></div>
  </form>`;
}

function wireForm(el, reportId, done) {
  el.querySelector('#fbForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = { kind: el.querySelector('#fbKind').value, message: el.querySelector('#fbMsg').value, contact: el.querySelector('#fbContact').value };
    const v = validateFeedback(data);
    showFieldError(el, 'fbMsg', v.errors.message); showFieldError(el, 'fbContact', v.errors.contact);
    if (!v.ok) return;
    const status = el.querySelector('#fbStatus');
    await withBusy(el.querySelector('button[type=submit]'), async () => {
      try {
        if (state.serverUp === false || !navigator.onLine) throw new Error('Feedback needs a connection to the SafeMap server. Please try again when you are online.');
        await post('/api/feedback', { ...data, message: data.message.trim(), contact: data.contact.trim(), ...(reportId ? { reportId } : {}) });
        toast('Thank you. Your message was sent to the SafeMap team.');
        done();
      } catch (err) { status.className = 'form-status error'; status.textContent = err.message; }
    });
  });
}

export function feedbackDialog({ kind = 'feedback', reportId = '' } = {}) {
  openDialog({ title: kind === 'correction' ? 'Request a correction' : 'Send feedback', body: formBody({ kind, reportId }), onMount: (el, dlg) => wireForm(el, reportId, () => dlg.close()) });
}

export function mount(root) {
  render(root, html`
    ${pageHeader({ title: 'Feedback and community guidelines', subtitle: 'Help keep SafeMap accurate and responsible.', offline: 'none' })}
    <section class="card"><h2>Send a message</h2>${formBody({})}</section>
    <section class="card"><h2>Community guidelines</h2><ul class="bullets">${GUIDELINES.map(g => html`<li>${g}</li>`)}</ul></section>
    <section class="card"><h2>How community reports are handled</h2><dl class="stack">${HOW_IT_WORKS.map(([k, v]) => html`<div><dt class="item-title">${k}</dt><dd class="muted">${v}</dd></div>`)}</dl></section>`);
  wireForm(root, '', () => root.querySelector('#fbForm').reset());
}
