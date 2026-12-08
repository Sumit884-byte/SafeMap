/**
 * Check-in timer. The user says "remind me at 11 pm". If they do not confirm in time, SafeMap shows a prompt
 * and offers to open the prepared emergency message. It cannot alert anyone by itself, and reminders only run
 * while the app is open or the browser keeps the page alive. This limit is shown to the user.
 */
import { store } from './store.js';
import { openDialog } from './dialog.js';
import { html } from './html.js';
import { toast } from './toast.js';

const KEY = 'checkin';
const bus = new EventTarget();
export const onCheckinChange = (fn) => { bus.addEventListener('change', fn); return () => bus.removeEventListener('change', fn); };
const emit = () => bus.dispatchEvent(new Event('change'));

export const getCheckin = () => store.getValue(KEY, null);
export const isOverdue = () => { const c = getCheckin(); return !!c && Date.now() >= c.dueAt; };

export function startCheckin(minutes, note = '') {
  const m = Math.round(Number(minutes));
  if (!Number.isFinite(m) || m < 1 || m > 24 * 60) throw new Error('Choose between 1 minute and 24 hours');
  store.setValue(KEY, { dueAt: Date.now() + m * 60_000, startedAt: Date.now(), note: String(note).slice(0, 200) });
  emit();
}

export function confirmSafe() { store.setValue(KEY, null); emit(); }
export function snooze(minutes = 10) {
  const c = getCheckin();
  if (c) { store.setValue(KEY, { ...c, dueAt: Date.now() + minutes * 60_000 }); emit(); }
}

let dialog = null;
let shownFor = null; // due time already prompted in this page session; a reload prompts again if still unanswered

function prompt() {
  const c = getCheckin();
  if (!c || shownFor === c.dueAt || dialog) return;
  shownFor = c.dueAt;
  if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
    try { new Notification('SafeMap check-in', { body: 'Please confirm you are safe.', tag: 'safemap-checkin' }); } catch { /* not allowed here */ }
  }
  if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
  dialog = openDialog({
    title: 'Check-in time', tone: 'danger',
    body: html`<p class="dlg-text">You asked SafeMap to remind you to check in${c.note ? ` (${c.note})` : ''}. Are you safe?</p>
      <p class="small muted">SafeMap cannot contact anyone for you. If you are not safe, call your local emergency number or send your prepared message.</p>
      <div class="form-actions" style="justify-content:flex-start">
        <button type="button" class="btn btn-primary" data-a="safe">I am safe</button>
        <button type="button" class="btn btn-outline" data-a="snooze">Remind me in 10 minutes</button>
        <button type="button" class="btn btn-emergency" data-a="help">I need help</button></div>`,
    onMount: (el, dlg) => {
      el.querySelector('[data-a=safe]').addEventListener('click', () => { confirmSafe(); dlg.close(); toast('Check-in cleared'); });
      el.querySelector('[data-a=snooze]').addEventListener('click', () => { snooze(10); dlg.close(); toast('Reminder in 10 minutes'); });
      el.querySelector('[data-a=help]').addEventListener('click', () => { dlg.close(); location.hash = '#/emergency'; });
    },
    onClose: () => { dialog = null; }
  });
}

export function startCheckinWatcher() {
  const tick = () => { if (isOverdue()) prompt(); };
  setInterval(tick, 5000);
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('focus', tick);
  tick();
}
