/**
 * Fills the quick SOS dialog with the user's trusted contacts. Everything here is a link the user taps;
 * nothing is sent by SafeMap.
 */
import { html, render } from './core/html.js';
import { getContacts, buildEmergencyMessage, getCountryCode } from './core/safety.js';
import { emergencyFor } from './content/emergency.js';
import { telLink, smsLink } from './core/util.js';
import { app } from './app.js';

function draw() {
  const el = document.getElementById('sosContacts');
  if (!el) return;
  const contacts = getContacts().slice(0, 3);
  if (!contacts.length) {
    render(el, html`<p class="small muted">No trusted contacts saved yet. <a href="#/emergency">Add one</a> so you can reach them in one tap.</p>`);
    return;
  }
  const numbers = emergencyFor(getCountryCode()).entries.slice(0, 2).map(e => e.number).join(' / ');
  const msg = buildEmergencyMessage({ location: app.userCurrentCoords, numbers });
  render(el, html`${contacts.map(c => html`<div class="contact-row"><strong>${c.name}</strong>
    <span class="row"><a class="btn btn-outline btn-sm" href="${telLink(c.phone)}">Call</a>
    <a class="btn btn-outline btn-sm" href="${smsLink(c.phone, msg)}">Text with location</a></span></div>`)}`);
}

export function startSosPanel() {
  window.addEventListener('safemap:sos-open', () => {
    draw();
    // The location arrives a moment later; refresh the prepared text once it does
    setTimeout(draw, 3000);
  });
  document.getElementById('sosOpenCenter')?.addEventListener('click', () => {
    document.getElementById('emergencySosModal').style.display = 'none';
  });
}
