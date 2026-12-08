/**
 * Accessible modal dialogs: role=dialog, focus moved in and restored, Tab trapped, Escape closes.
 */
import { esc, raw, render } from './html.js';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
let counter = 0;

export function openDialog({ title, subtitle = '', body, onMount, onClose, wide = false, tone = '' }) {
  const opener = document.activeElement;
  const id = `dlg${++counter}`;
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop dialog-backdrop';
  backdrop.style.display = 'flex';
  backdrop.innerHTML = `
    <div class="modal-card dialog-card ${wide ? 'wide' : ''} ${esc(tone)}" role="dialog" aria-modal="true" aria-labelledby="${id}-title">
      <div class="modal-header">
        <div>
          <h2 class="modal-title" id="${id}-title">${esc(title)}</h2>
          ${subtitle ? `<p class="modal-subtitle">${esc(subtitle)}</p>` : ''}
        </div>
        <button class="modal-close-btn" type="button" aria-label="Close">&times;</button>
      </div>
      <div class="modal-body" data-dialog-body></div>
    </div>`;
  document.body.appendChild(backdrop);
  const card = backdrop.querySelector('.modal-card');
  const bodyEl = backdrop.querySelector('[data-dialog-body]');
  render(bodyEl, body);

  let closed = false;
  const api = {
    el: bodyEl,
    close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey, true);
      backdrop.remove();
      if (opener && document.contains(opener)) opener.focus();
      onClose?.();
    },
    setBody(content) { render(bodyEl, content); }
  };

  function onKey(e) {
    if (e.key === 'Escape') {
      // Let a pending map-pick handle Escape first
      if (document.body.classList.contains('picking')) return;
      e.stopPropagation();
      api.close();
    } else if (e.key === 'Tab') {
      const items = [...card.querySelectorAll(FOCUSABLE)].filter(el => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }
  document.addEventListener('keydown', onKey, true);
  backdrop.addEventListener('mousedown', (e) => { if (e.target === backdrop) api.close(); });
  backdrop.querySelector('.modal-close-btn').addEventListener('click', () => api.close());

  onMount?.(bodyEl, api);
  (bodyEl.querySelector('[autofocus]') || bodyEl.querySelector(FOCUSABLE) || card.querySelector('.modal-close-btn')).focus();
  return api;
}

export function confirmDialog({ title, message, confirmLabel = 'Confirm', danger = false }) {
  return new Promise((resolve) => {
    let answered = false;
    const done = (v) => { if (!answered) { answered = true; resolve(v); } };
    openDialog({
      title,
      body: raw(`<p class="dlg-text">${esc(message)}</p>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" data-act="no">Cancel</button>
          <button type="button" class="btn ${danger ? 'btn-emergency' : 'btn-primary'}" data-act="yes">${esc(confirmLabel)}</button>
        </div>`),
      onMount: (el, dlg) => {
        el.querySelector('[data-act="no"]').addEventListener('click', () => { done(false); dlg.close(); });
        el.querySelector('[data-act="yes"]').addEventListener('click', () => { done(true); dlg.close(); });
      },
      onClose: () => done(false)
    });
  });
}
