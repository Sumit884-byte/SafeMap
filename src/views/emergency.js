/**
 * Emergency Center: numbers with provenance, a prepared message you send yourself, trusted contacts,
 * personal emergency profile, readiness checklist and nearby help. Everything except "nearby help"
 * works offline.
 */
import { html, raw, render } from '../core/html.js';
import { pageHeader, offlineTag, field, showFieldError, emptyState, withBusy } from '../core/ui.js';
import { sourceLine } from '../core/quality.js';
import { openDialog, confirmDialog } from '../core/dialog.js';
import { toast } from '../core/toast.js';
import { store } from '../core/store.js';
import { telLink, smsLink, getPosition, fmtDistanceM, distanceM, timeAgo } from '../core/util.js';
import { emergencyFor, kindLabel, knownCountries } from '../content/emergency.js';
import { EMERGENCY_CHECKLIST } from '../content/checklists.js';
import { helplineDirectoryUrl } from '../countries.js';
import { countryName } from '../i18n.js';
import {
  getContacts, saveContact, deleteContact, RELATIONSHIPS, getProfile, saveProfile,
  buildEmergencyMessage, getCountryCode, setCountryCode
} from '../core/safety.js';
import { mountLocationPicker, LOCATION_PRIVACY } from '../core/location.js';
import { fetchNearbyHelp, directionsUrl } from '../services.js';
import { getCheckin, startCheckin, confirmSafe, isOverdue, onCheckinChange } from '../core/checkin.js';
import { startFakeCall } from '../core/fakecall.js';
import { getShare, startShare, stopShare, viewerLink, shareError, onShareChange } from '../core/share.js';
import { state as apiState } from '../core/api.js';

const CHECK_KEY = 'emergencyChecklist';

function numbersCard() {
  const code = getCountryCode();
  const info = emergencyFor(code);
  const codes = knownCountries().sort((a, b) => countryName(a).localeCompare(countryName(b)));
  const primary = info.entries.find(e => e.kind === 'emergency') || info.entries.find(e => e.kind.startsWith('police')) || info.entries[0];
  return html`<section class="card" aria-labelledby="h-numbers">
    <div class="card-head">
      <h2 id="h-numbers">Emergency numbers</h2>
      <div class="field" style="margin:0">
        <label class="visually-hidden" for="countrySel">Country</label>
        <select id="countrySel">${codes.map(c => html`<option value="${c}" ${c === code ? raw('selected') : ''}>${countryName(c)}</option>`)}<option value="" ${!code ? raw('selected') : ''}>Other / not listed</option></select>
      </div>
    </div>
    ${info.missing ? html`<div class="callout warn"><strong>SafeMap has no number on file${code ? ` for ${countryName(code)}` : ''}.</strong>
      Many mobile networks forward 112 or 911 to local emergency services, but that is not guaranteed.
      Ask your accommodation or check the country's official emergency services website.
      <a href="${helplineDirectoryUrl(code)}" target="_blank" rel="noopener noreferrer">Find a helpline directory</a>.</div>` : html`
      <div class="grid cols-auto">
        ${info.entries.map(e => html`<div>
          <a class="number-tile ${e === primary ? 'primary' : ''}" href="${telLink(e.number)}">
            <span class="num">${e.number}</span>
            <span class="what">${kindLabel(e.kind)}${e.label ? ` · ${e.label}` : ''}</span>
          </a>
          ${sourceLine({ level: e.level, source: e.source, sourceUrl: e.sourceUrl, date: e.verifiedAt, dateLabel: 'Verified' })}
          ${e.instructions ? html`<p class="small muted" style="margin-top:6px">${e.instructions}</p>` : ''}
        </div>`)}
      </div>`}
    <p class="small muted" style="margin-top:12px">Tapping a number opens your phone's dialler. SafeMap does not place the call. Numbers can change. If one fails, try 112 or 911, which many networks route to local services.
    ${info.serverFetchedAt ? `Server records refreshed ${timeAgo(info.serverFetchedAt)}.` : ''}</p>
  </section>`;
}

const S = { location: null, text: '', edited: false, nearby: null };

function messageCard() {
  const contacts = getContacts();
  const info = emergencyFor(getCountryCode());
  const numbers = info.entries.slice(0, 2).map(e => e.number).join(' / ');
  const extra = isOverdue() ? `I set a check-in for ${new Date(getCheckin().dueAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} and have not confirmed I am safe.` : '';
  if (!S.edited) S.text = buildEmergencyMessage({ location: S.location, numbers, extra });
  const withPhone = contacts.slice(0, 5);
  return html`<section class="card" aria-labelledby="h-msg">
    <h2 id="h-msg">Prepare an emergency message</h2>
    <p>Adjust the text, then send it yourself. SafeMap never sends anything for you. These buttons open your own messaging app with the text filled in, and nothing is sent until you press send there.</p>
    <div class="field" style="margin-top:12px">
      <label for="msgText">Message</label>
      <textarea id="msgText" class="message-box" rows="6">${S.text}</textarea>
    </div>
    <div class="row">
      <button type="button" class="btn btn-outline btn-sm" id="btnAddLoc">${S.location ? 'Update my location' : 'Add my location'}</button>
      <button type="button" class="btn btn-outline btn-sm" id="btnCopyMsg">Copy message</button>
      ${navigator.share ? html`<button type="button" class="btn btn-outline btn-sm" id="btnShareMsg">Share...</button>` : ''}
      <a class="btn btn-outline btn-sm" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(S.text)}">WhatsApp</a>
    </div>
    <p class="field-hint" id="locStatus" role="status">${S.location ? `Location added (accuracy about ${S.location.accuracy ?? '?'} m).` : 'Your location is only read when you press "Add my location". ' + LOCATION_PRIVACY}</p>
    ${withPhone.length ? html`<h3>Send to</h3><div class="stack">${withPhone.map(c => html`<div class="contact-row">
      <span><strong>${c.name}</strong> ${c.primary ? html`<span class="q-badge q-info">Primary</span>` : ''}</span>
      <span class="row"><a class="btn btn-outline btn-sm" href="${smsLink(c.phone, S.text)}">Text ${c.name.split(' ')[0]}</a>
      <a class="btn btn-outline btn-sm" href="${telLink(c.phone)}">Call</a></span></div>`)}</div>`
      : html`<p class="small muted" style="margin-top:10px">Add a trusted contact below to get one-tap text and call buttons.</p>`}
  </section>`;
}

function contactsCard() {
  const contacts = getContacts();
  return html`<section class="card" aria-labelledby="h-contacts">
    <div class="card-head"><h2 id="h-contacts">Trusted contacts</h2>
      <button type="button" class="btn btn-primary btn-sm" id="btnAddContact">Add contact</button></div>
    ${contacts.length ? html`<ul class="list">${contacts.map(c => html`<li>
      <div class="row between"><div><div class="item-title">${c.name} ${c.primary ? html`<span class="q-badge q-info">Primary</span>` : ''}</div>
        <div class="item-meta">${c.relationship} · ${c.phone}${c.notes ? ` · ${c.notes}` : ''}</div></div>
        <div class="item-actions" style="margin:0">
          <a class="btn btn-outline btn-sm" href="${telLink(c.phone)}" aria-label="Call ${c.name}">Call</a>
          <button type="button" class="btn btn-outline btn-sm" data-edit="${c.id}">Edit</button>
          <button type="button" class="btn btn-danger-outline btn-sm" data-del="${c.id}" aria-label="Delete ${c.name}">Delete</button>
        </div></div></li>`)}</ul>`
      : emptyState({ title: 'No trusted contacts yet', text: 'Add someone who should hear from you first in an emergency. They are stored on this device and work offline.' })}
    <p class="small muted" style="margin-top:10px">Contacts are saved only on this device unless you sign in and turn on sync in Settings.</p>
  </section>`;
}

function contactDialog(existing, redraw) {
  const c = existing || { relationship: 'Family' };
  openDialog({
    title: existing ? 'Edit contact' : 'Add a trusted contact',
    body: html`<form id="cForm" novalidate>
      ${field({ id: 'cName', label: 'Name', control: html`<input type="text" id="cName" maxlength="80" value="${c.name || ''}" autocomplete="off" autofocus>` })}
      ${field({ id: 'cPhone', label: 'Phone number', hint: 'Include the country code if they are abroad, for example +44 7700 900123.', control: html`<input type="tel" id="cPhone" maxlength="30" value="${c.phone || ''}" autocomplete="off">` })}
      ${field({ id: 'cRel', label: 'Relationship', control: html`<select id="cRel">${RELATIONSHIPS.map(r => html`<option ${r === c.relationship ? raw('selected') : ''}>${r}</option>`)}</select>` })}
      ${field({ id: 'cNotes', label: 'Note (optional)', control: html`<input type="text" id="cNotes" maxlength="200" value="${c.notes || ''}">` })}
      <label class="check"><input type="checkbox" id="cPrimary" ${c.primary ? raw('checked') : ''}><span>Primary emergency contact</span></label>
      <div class="form-actions"><button type="submit" class="btn btn-primary">Save contact</button></div>
    </form>`,
    onMount: (el, dlg) => {
      el.querySelector('#cForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const r = saveContact(existing?.id, {
          name: el.querySelector('#cName').value, phone: el.querySelector('#cPhone').value,
          relationship: el.querySelector('#cRel').value, notes: el.querySelector('#cNotes').value, primary: el.querySelector('#cPrimary').checked
        });
        ['cName', 'cPhone'].forEach(id => showFieldError(el, id, r.errors?.[id === 'cName' ? 'name' : 'phone']));
        if (!r.ok) return;
        dlg.close(); redraw(); toast('Contact saved on this device');
      });
    }
  });
}

function profileCard() {
  const p = getProfile();
  const has = p.name || p.notes || p.medical || p.accessibility || p.travel;
  const inc = p.include || {};
  return html`<section class="card" aria-labelledby="h-profile">
    <div class="card-head"><h2 id="h-profile">Emergency profile (optional)</h2>
      <button type="button" class="btn btn-outline btn-sm" id="btnEditProfile">${has ? 'Edit' : 'Add details'}</button></div>
    ${has ? html`<dl class="stack small">
      ${p.name ? html`<div><strong>Name:</strong> ${p.name}</div>` : ''}
      ${p.medical ? html`<div><strong>Medical:</strong> ${p.medical} ${inc.medical ? html`<span class="q-badge q-warn">in message</span>` : ''}</div>` : ''}
      ${p.accessibility ? html`<div><strong>Access needs:</strong> ${p.accessibility}</div>` : ''}
      ${p.notes ? html`<div><strong>Notes:</strong> ${p.notes}</div>` : ''}
      ${p.travel ? html`<div><strong>Travel:</strong> ${p.travel}</div>` : ''}</dl>`
      : html`<p>Add only what would help someone assisting you. Every field is optional.</p>`}
    <p class="small muted" style="margin-top:10px">Stored on this device only unless you turn on sync in Settings, where it is encrypted on the server. It is included in the prepared message only for the items you tick.</p>
  </section>`;
}

function profileDialog(redraw) {
  const p = getProfile();
  const inc = p.include || {};
  const box = (k, label) => html`<label class="check"><input type="checkbox" data-inc="${k}" ${inc[k] ? raw('checked') : ''}><span>${label}</span></label>`;
  openDialog({
    title: 'Emergency profile', subtitle: 'Optional. Share only what you are comfortable with.',
    body: html`<form id="pForm">
      ${field({ id: 'pName', label: 'Name', control: html`<input type="text" id="pName" maxlength="80" value="${p.name}">` })}
      ${field({ id: 'pMed', label: 'Medical information (optional)', hint: 'For example allergies or conditions a responder should know.', control: html`<textarea id="pMed" maxlength="400">${p.medical}</textarea>` })}
      ${field({ id: 'pAcc', label: 'Accessibility needs (optional)', control: html`<textarea id="pAcc" maxlength="300">${p.accessibility}</textarea>` })}
      ${field({ id: 'pNotes', label: 'Important notes (optional)', control: html`<textarea id="pNotes" maxlength="400">${p.notes}</textarea>` })}
      ${field({ id: 'pTravel', label: 'Travel information (optional)', hint: 'Hotel name, flight number, anything useful.', control: html`<textarea id="pTravel" maxlength="400">${p.travel}</textarea>` })}
      <h3>Include in my prepared message</h3>
      ${box('name', 'My name')}${box('medical', 'Medical information')}${box('accessibility', 'Accessibility needs')}${box('notes', 'Important notes')}
      <div class="form-actions"><button type="submit" class="btn btn-primary">Save</button></div>
    </form>`,
    onMount: (el, dlg) => el.querySelector('#pForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = (id) => el.querySelector(id).value.trim();
      const include = {};
      el.querySelectorAll('[data-inc]').forEach(b => { include[b.dataset.inc] = b.checked; });
      saveProfile({ name: v('#pName'), medical: v('#pMed'), accessibility: v('#pAcc'), notes: v('#pNotes'), travel: v('#pTravel'), include });
      S.edited = false; dlg.close(); redraw(); toast('Profile saved on this device');
    })
  });
}

function checklistCard() {
  const done = new Set(store.getValue(CHECK_KEY, []));
  const auto = { 'em-contact': getContacts().length > 0, 'em-primary': getContacts().some(c => c.primary) };
  const isDone = (i) => done.has(i.id) || auto[i.id];
  const n = EMERGENCY_CHECKLIST.filter(isDone).length;
  const pct = Math.round(100 * n / EMERGENCY_CHECKLIST.length);
  return html`<section class="card" aria-labelledby="h-check">
    <div class="card-head"><h2 id="h-check">Emergency readiness</h2><span class="small muted">${n} of ${EMERGENCY_CHECKLIST.length} done</span></div>
    <div class="progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Readiness"><span style="width:${pct}%"></span></div>
    <div style="margin-top:10px">${EMERGENCY_CHECKLIST.map(i => html`<label class="check ${isDone(i) ? 'done' : ''}"><input type="checkbox" data-check="${i.id}" ${isDone(i) ? raw('checked') : ''} ${auto[i.id] !== undefined ? raw('disabled') : ''}><span>${i.text}</span></label>`)}</div>
  </section>`;
}

function nearbyCard() {
  const r = S.nearby;
  return html`<section class="card" aria-labelledby="h-near">
    <div class="card-head"><h2 id="h-near">Nearby hospitals and police</h2>${offlineTag('none')}</div>
    <p>Looks up police stations and hospitals within 5 km from OpenStreetMap. Volunteers map these places, so a missing entry does not mean nothing is nearby. Always call the emergency number in a real emergency.</p>
    <div id="nearPicker" style="margin-top:10px"></div>
    <div class="row"><button type="button" class="btn btn-primary btn-sm" id="btnNearby">Find nearby help</button></div>
    <div id="nearResults" role="status" aria-live="polite">${r ? nearbyList(r) : ''}</div>
  </section>`;
}

function nearbyList(r) {
  if (!r.places.length) return html`<p style="margin-top:12px">No police stations or hospitals are recorded within 5 km of this point in OpenStreetMap.</p>`;
  return html`<p class="small muted" style="margin-top:12px">Source: OpenStreetMap (volunteer-mapped) · fetched ${timeAgo(r.at)} · near ${r.label}</p>
  <ul class="list">${r.places.slice(0, 12).map(p => html`<li><div class="row between"><div>
    <div class="item-title">${p.name || (p.kind === 'police' ? 'Police station' : 'Hospital')}</div>
    <div class="item-meta">${p.kind === 'police' ? 'Police' : 'Hospital'} · ${fmtDistanceM(p.distance)} away${p.address ? ` · ${p.address}` : ''}${p.openingHours ? ` · Hours (as mapped): ${p.openingHours}` : ''}</div></div>
    <div class="item-actions" style="margin:0">${p.phone ? html`<a class="btn btn-outline btn-sm" href="${telLink(p.phone.split(';')[0])}">Call</a>` : ''}
    <a class="btn btn-outline btn-sm" target="_blank" rel="noopener noreferrer" href="${directionsUrl(p.lat, p.lng)}">Directions</a></div></div></li>`)}</ul>`;
}

function checkinCard() {
  const c = getCheckin();
  const due = c ? new Date(c.dueAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  return html`<section class="card" aria-labelledby="h-checkin">
    <h2 id="h-checkin">Check-in timer</h2>
    ${c ? html`<p><strong>${isOverdue() ? 'Overdue' : 'Active'}:</strong> SafeMap will ask you to check in at <strong>${due}</strong>${c.note ? ` (${c.note})` : ''}.</p>
      <div class="row"><button type="button" class="btn btn-primary btn-sm" id="btnSafe">I am safe, clear it</button></div>`
      : html`<p>Heading somewhere alone? Set a time. If you do not confirm you are safe, SafeMap prompts you and opens your prepared message for you to send.</p>
      <div class="row" style="align-items:flex-end">
        <div class="field" style="margin:0"><label for="ciMin">Remind me in</label><select id="ciMin"><option value="15">15 minutes</option><option value="30" selected>30 minutes</option><option value="60">1 hour</option><option value="120">2 hours</option><option value="240">4 hours</option></select></div>
        <div class="field" style="margin:0; flex:1; min-width:160px"><label for="ciNote">Note (optional)</label><input type="text" id="ciNote" maxlength="100" placeholder="Walking home from the station"></div>
        <button type="button" class="btn btn-primary btn-sm" id="btnCheckin">Start timer</button></div>`}
    <p class="small muted" style="margin-top:10px">Limits: the prompt appears on this device only while SafeMap is open or your browser keeps the page running. SafeMap cannot contact anyone for you. Browser notifications are used only if you allow them when you start a timer.</p>
  </section>`;
}

function shareCard() {
  const s = getShare();
  const err = shareError();
  return html`<section class="card" aria-labelledby="h-share">
    <div class="card-head"><h2 id="h-share">Share my live location</h2>${offlineTag('none')}</div>
    ${apiState.serverUp === false ? html`<div class="callout warn">Live sharing needs the SafeMap server, which is not reachable right now.</div>` : s ? html`
      <p><strong>Sharing is on</strong> until ${new Date(s.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. Anyone with the link below can see your latest position.</p>
      <div class="field"><label for="shLink">Link for your trusted person</label><input type="text" id="shLink" readonly value="${viewerLink(s)}"></div>
      ${err ? html`<p class="field-error" role="alert">${err}</p>` : ''}
      <div class="row"><button type="button" class="btn btn-outline btn-sm" id="btnCopyShare">Copy link</button>
        ${getContacts().slice(0, 3).map(c => html`<a class="btn btn-outline btn-sm" href="${smsLink(c.phone, `Follow my live location: ${viewerLink(s)}`)}">Text ${c.name.split(' ')[0]}</a>`)}
        <button type="button" class="btn btn-danger-outline btn-sm" id="btnStopShare">Stop sharing</button></div>`
      : html`<p>Let one person follow your position for a limited time. It is off until you start it.</p>
      <div class="row" style="align-items:flex-end"><div class="field" style="margin:0"><label for="shMin">For</label><select id="shMin"><option value="30">30 minutes</option><option value="60" selected>1 hour</option><option value="180">3 hours</option><option value="480">8 hours</option></select></div>
        <div class="field" style="margin:0; flex:1; min-width:160px"><label for="shLabel">Label (optional)</label><input type="text" id="shLabel" maxlength="60" placeholder="Walking home"></div>
        <button type="button" class="btn btn-primary btn-sm" id="btnStartShare">Start sharing</button></div>
      <p class="field-error" id="shErr" role="alert" hidden></p>`}
    <p class="small muted" style="margin-top:10px"><strong>What this does:</strong> your browser sends your position to the SafeMap server about every 10 seconds, but only while SafeMap is open on your phone. The server keeps only your latest point (no history) and erases it when you stop or the time ends. Anyone who has the link can see it, so send it only to someone you trust. SafeMap cannot track you in the background and cannot tell whether you are safe.</p>
  </section>`;
}
function toolsCard() {
  return html`<section class="card" aria-labelledby="h-fake">
    <h2 id="h-fake">Fake incoming call</h2>
    <p>A believable reason to leave a situation. It rings through your speaker and shows a call screen. No real call is made.</p>
    <div class="row" style="align-items:flex-end">
      <div class="field" style="margin:0"><label for="fcName">Caller name</label><input type="text" id="fcName" maxlength="40" value="Mum"></div>
      <div class="field" style="margin:0"><label for="fcDelay">Ring</label><select id="fcDelay"><option value="0">Now</option><option value="10">In 10 seconds</option><option value="30">In 30 seconds</option><option value="60">In 1 minute</option></select></div>
      <button type="button" class="btn btn-outline btn-sm" id="btnFake">Start fake call</button></div>
  </section>`;
}
export function mount(root) {
  let nearPicker = null;
  let nearLoc = null;
  const draw = () => {
    const scroller = document.getElementById('viewRoot');
    const keepScroll = scroller.scrollTop;
    render(root, html`
      ${pageHeader({ title: 'Emergency center', subtitle: 'Numbers, contacts and a ready message for when something goes wrong.', offline: 'partial', })}
      <div class="callout info"><strong>What SafeMap can and cannot do.</strong> It shows the right numbers, opens your phone's dialler or messaging app, and prepares text for you. It cannot call or alert anyone by itself, and it cannot know if you are in danger. In an emergency, call your local emergency number first.</div>
      ${numbersCard()}${messageCard()}${checkinCard()}${shareCard()}${toolsCard()}${contactsCard()}${profileCard()}${checklistCard()}${nearbyCard()}`);
    scroller.scrollTop = keepScroll;
    wire();
  };

  function wire() {
    root.querySelector('#countrySel').addEventListener('change', (e) => { setCountryCode(e.target.value || null); S.edited = false; draw(); });
    const msg = root.querySelector('#msgText');
    msg.addEventListener('input', () => { S.text = msg.value; S.edited = true; });
    root.querySelector('#btnCopyMsg').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(msg.value); toast('Message copied. Paste it into any app and send it.'); }
      catch { msg.select(); toast('Select and copy the text manually', { tone: 'warn' }); }
    });
    root.querySelector('#btnShareMsg')?.addEventListener('click', () => navigator.share({ text: msg.value }).catch(() => {}));
    root.querySelector('#btnAddLoc').addEventListener('click', async (e) => {
      const status = root.querySelector('#locStatus');
      status.textContent = 'Finding your location. Your browser may ask for permission...';
      await withBusy(e.currentTarget, async () => {
        try { S.location = await getPosition(); S.edited = false; draw(); }
        catch (err) { status.textContent = `${err.message}. You can still send the message and say where you are.`; }
      });
    });
    root.querySelector('#btnStartShare')?.addEventListener('click', async (e) => {
      const err = root.querySelector('#shErr');
      await withBusy(e.currentTarget, async () => {
        try { await startShare(Number(root.querySelector('#shMin').value), root.querySelector('#shLabel').value.trim()); toast('Sharing started'); draw(); }
        catch (ex) { err.textContent = ex.message; err.hidden = false; }
      });
    });
    root.querySelector('#btnStopShare')?.addEventListener('click', async () => { await stopShare(); toast('Sharing stopped and your position was erased'); draw(); });
    root.querySelector('#btnCopyShare')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(root.querySelector('#shLink').value); toast('Link copied'); } catch { root.querySelector('#shLink').select(); } });    root.querySelector('#btnCheckin')?.addEventListener('click', async () => {
      try {
        startCheckin(root.querySelector('#ciMin').value, root.querySelector('#ciNote').value);
        if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
        toast('Timer started'); draw();
      } catch (err) { toast(err.message, { tone: 'error' }); }
    });
    root.querySelector('#btnSafe')?.addEventListener('click', () => { confirmSafe(); S.edited = false; draw(); toast('Check-in cleared'); });
    root.querySelector('#btnFake')?.addEventListener('click', () => startFakeCall({ name: root.querySelector('#fcName').value, delaySeconds: Number(root.querySelector('#fcDelay').value) }));    root.querySelector('#btnAddContact').addEventListener('click', () => contactDialog(null, draw));
    root.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => contactDialog(getContacts().find(c => c.id === b.dataset.edit), draw)));
    root.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
      const c = getContacts().find(x => x.id === b.dataset.del);
      if (await confirmDialog({ title: 'Delete contact', message: `Delete ${c.name} from your trusted contacts?`, confirmLabel: 'Delete', danger: true })) { deleteContact(c.id); draw(); }
    }));
    root.querySelector('#btnEditProfile').addEventListener('click', () => profileDialog(draw));
    root.querySelectorAll('[data-check]').forEach(b => b.addEventListener('change', () => {
      const set = new Set(store.getValue(CHECK_KEY, []));
      if (b.checked) set.add(b.dataset.check); else set.delete(b.dataset.check);
      store.setValue(CHECK_KEY, [...set]); draw();
    }));
    nearPicker = mountLocationPicker(root.querySelector('#nearPicker'), { label: 'Where to look', onChange: (l) => { nearLoc = l; }, allowMap: true, mapHint: 'Tap the map where you want to look for help' });
    if (nearLoc) nearPicker.set(nearLoc, { silent: true });
    root.querySelector('#btnNearby').addEventListener('click', async (e) => {
      const loc = nearLoc || nearPicker.get();
      const out = root.querySelector('#nearResults');
      if (!loc) { out.textContent = 'Choose a place or use your location first.'; return; }
      if (!navigator.onLine) { out.textContent = 'You are offline. Nearby search needs internet. Your saved numbers above still work.'; return; }
      await withBusy(e.currentTarget, async () => {
        try {
          const places = (await fetchNearbyHelp(loc.lat, loc.lng, 5000)).map(p => ({ ...p, distance: distanceM(loc, p) })).sort((a, b) => a.distance - b.distance);
          S.nearby = { places, at: Date.now(), label: loc.label || 'chosen point' };
          out.innerHTML = nearbyList(S.nearby).toString();
        } catch { out.textContent = 'Could not load nearby places right now. Try again, or call the emergency number.'; }
      });
    });
  }

  const offCheckin = onCheckinChange(() => { S.edited = false; draw(); });
  const offShare = onShareChange(() => { if (document.activeElement?.tagName !== 'INPUT') draw(); });
  const unsub = store.subscribe((c) => { if (c === 'contacts' || c === 'profile') { S.edited = S.edited && c !== 'profile'; } });
  draw();
  return () => { unsub(); offCheckin(); offShare(); };
}
