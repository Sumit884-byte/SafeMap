/**
 * Fake incoming call: a believable excuse to leave an uncomfortable situation. Works offline.
 * It plays a ringtone through the speaker and shows a call screen. No real call is made.
 */
import { html, esc } from './html.js';

let ringCtx = null;
let ringTimer = null;

function startRing() {
  try {
    ringCtx = new (window.AudioContext || window.webkitAudioContext)();
    const beep = () => {
      const o = ringCtx.createOscillator(); const g = ringCtx.createGain();
      o.type = 'sine'; o.frequency.value = 440; g.gain.value = 0.15;
      o.connect(g); g.connect(ringCtx.destination);
      o.start(); o.stop(ringCtx.currentTime + 0.8);
    };
    beep();
    ringTimer = setInterval(() => { beep(); if (navigator.vibrate) navigator.vibrate([500, 300, 500]); }, 2500);
  } catch { /* audio blocked: the screen still shows */ }
}

function stopRing() {
  clearInterval(ringTimer); ringTimer = null;
  try { ringCtx?.close(); } catch { /* already closed */ }
  ringCtx = null;
  if (navigator.vibrate) navigator.vibrate(0);
}

export function startFakeCall({ name = 'Mum', delaySeconds = 0 } = {}) {
  const cleanName = String(name).trim().slice(0, 40) || 'Mum';
  const show = () => {
    const el = document.createElement('div');
    el.className = 'fakecall';
    el.setAttribute('role', 'alertdialog');
    el.setAttribute('aria-label', `Incoming call from ${cleanName}`);
    el.innerHTML = `<div class="fc-top"><p class="fc-label">mobile</p><h2 class="fc-name">${esc(cleanName)}</h2><p class="fc-status" id="fcStatus">Incoming call...</p></div>
      <div class="fc-actions"><button type="button" class="fc-btn decline" id="fcDecline" aria-label="Decline">Decline</button>
      <button type="button" class="fc-btn accept" id="fcAccept" aria-label="Accept">Accept</button></div>
      <p class="fc-note">This is a simulated call made by SafeMap. No call is placed. Tap Decline or End to close.</p>`;
    document.body.appendChild(el);
    startRing();
    let timer = null;
    const close = () => { stopRing(); clearInterval(timer); el.remove(); };
    el.querySelector('#fcDecline').addEventListener('click', close);
    el.querySelector('#fcAccept').addEventListener('click', () => {
      stopRing();
      let s = 0;
      el.querySelector('.fc-actions').innerHTML = '<button type="button" class="fc-btn decline" id="fcEnd" aria-label="End call">End</button>';
      el.querySelector('#fcEnd').addEventListener('click', close);
      const status = el.querySelector('#fcStatus');
      timer = setInterval(() => { s++; status.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }, 1000);
      status.textContent = '00:00';
    });
    el.querySelector('#fcAccept').focus();
  };
  if (delaySeconds > 0) return setTimeout(show, delaySeconds * 1000);
  show();
  return null;
}
