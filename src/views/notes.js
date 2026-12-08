/**
 * Safety notebook: addresses, accommodation, travel and emergency notes. Stored on the device, searchable offline.
 */
import { html, raw, render } from '../core/html.js';
import { pageHeader, field, showFieldError, emptyState } from '../core/ui.js';
import { openDialog, confirmDialog } from '../core/dialog.js';
import { toast } from '../core/toast.js';
import { store } from '../core/store.js';
import { fmtDateTime } from '../core/util.js';

export const NOTE_CATEGORIES = ['Addresses', 'Accommodation', 'Travel', 'Transport', 'Emergency instructions', 'Other'];

export function validateNote(n) {
  const errors = {};
  const title = String(n.title || '').trim();
  const body = String(n.body || '').trim();
  if (!title) errors.title = 'Give the note a title';
  else if (title.length > 120) errors.title = 'Title is too long (120 characters maximum)';
  if (body.length > 5000) errors.body = 'Note is too long (5000 characters maximum)';
  if (!title && !body) errors.title = 'Write something first';
  return { ok: !Object.keys(errors).length, errors, value: { title, body, category: NOTE_CATEGORIES.includes(n.category) ? n.category : 'Other' } };
}

export function searchNotes(notes, query, category) {
  const q = String(query || '').toLowerCase().trim();
  return notes
    .filter(n => (!category || n.category === category) && (!q || `${n.title} ${n.body} ${n.category}`.toLowerCase().includes(q)))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

function noteDialog(existing, onSaved) {
  const n = existing || { category: 'Addresses' };
  openDialog({
    title: existing ? 'Edit note' : 'New note', wide: true,
    body: html`<form id="nForm" novalidate>
      ${field({ id: 'nTitle', label: 'Title', control: html`<input type="text" id="nTitle" maxlength="120" value="${n.title || ''}" autofocus>` })}
      ${field({ id: 'nCat', label: 'Category', control: html`<select id="nCat">${NOTE_CATEGORIES.map(c => html`<option ${c === n.category ? raw('selected') : ''}>${c}</option>`)}</select>` })}
      ${field({ id: 'nBody', label: 'Note', hint: 'Saved on this device and available offline. Avoid storing passwords here.', control: html`<textarea id="nBody" rows="8" maxlength="5000">${n.body || ''}</textarea>` })}
      <div class="form-actions"><button type="submit" class="btn btn-primary">Save note</button></div>
    </form>`,
    onMount: (el, dlg) => el.querySelector('#nForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = validateNote({ title: el.querySelector('#nTitle').value, body: el.querySelector('#nBody').value, category: el.querySelector('#nCat').value });
      showFieldError(el, 'nTitle', v.errors.title); showFieldError(el, 'nBody', v.errors.body);
      if (!v.ok) return;
      try { store.put('notes', { ...(existing || {}), ...v.value }); } catch (err) { toast(err.message, { tone: 'error' }); return; }
      dlg.close(); onSaved(); toast('Note saved');
    })
  });
}

export function mount(root) {
  let query = '';
  let category = '';
  const draw = () => {
    const all = store.list('notes');
    const shown = searchNotes(all, query, category);
    render(root, html`
      ${pageHeader({ title: 'Safety notebook', subtitle: 'Keep addresses, booking details and emergency instructions where you can read them without a signal.', offline: 'full',
        actions: html`<button type="button" class="btn btn-primary" id="btnNewNote">New note</button>` })}
      <div class="card">
        <div class="row">
          <div class="field" style="flex:1; min-width:200px; margin:0"><label class="visually-hidden" for="nq">Search notes</label>
            <input type="search" id="nq" placeholder="Search notes" value="${query}"></div>
          <div class="field" style="margin:0"><label class="visually-hidden" for="ncat">Category</label>
            <select id="ncat"><option value="">All categories</option>${NOTE_CATEGORIES.map(c => html`<option ${c === category ? raw('selected') : ''}>${c}</option>`)}</select></div>
        </div>
      </div>
      <div id="noteList">${shown.length ? html`<div class="grid cols-auto">${shown.map(n => html`<article class="card">
        <div class="row between"><h2 style="margin:0">${n.title}</h2><span class="q-badge q-neutral">${n.category}</span></div>
        <p style="white-space:pre-wrap; margin-top:8px">${n.body}</p>
        <p class="item-meta">Updated ${fmtDateTime(n.updatedAt)}${n.conflict ? ' · Conflicted copy from sync. Compare with the other version and delete one.' : ''}</p>
        <div class="item-actions"><button type="button" class="btn btn-outline btn-sm" data-edit="${n.id}">Edit</button>
        <button type="button" class="btn btn-danger-outline btn-sm" data-del="${n.id}" aria-label="Delete ${n.title}">Delete</button></div></article>`)}</div>`
        : emptyState({ title: all.length ? 'No notes match your search' : 'No notes yet', text: all.length ? 'Try a different word or category.' : 'Save your hotel address, flight details or an emergency instruction. Notes stay on this device.',
          action: all.length ? '' : html`<button type="button" class="btn btn-primary btn-sm" id="btnNewNote2">Write your first note</button>` })}</div>`);
    wire();
  };
  function wire() {
    const q = root.querySelector('#nq');
    q.addEventListener('input', () => { query = q.value; draw(); const n = root.querySelector('#nq'); n.focus(); n.setSelectionRange(query.length, query.length); });
    root.querySelector('#ncat').addEventListener('change', (e) => { category = e.target.value; draw(); });
    root.querySelectorAll('#btnNewNote, #btnNewNote2').forEach(b => b.addEventListener('click', () => noteDialog(null, draw)));
    root.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => noteDialog(store.get('notes', b.dataset.edit), draw)));
    root.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
      if (await confirmDialog({ title: 'Delete note', message: 'Delete this note? This cannot be undone.', confirmLabel: 'Delete', danger: true })) { store.remove('notes', b.dataset.del); draw(); toast('Note deleted'); }
    }));
  }
  draw();
}
