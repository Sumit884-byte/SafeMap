/**
 * Location input used by the emergency, route and report screens.
 * Location is never read until the user presses "Use my location". Typing a place is always available.
 */
import { html, esc } from './html.js';
import { getPosition, debounce } from './util.js';
import { searchPlaces } from '../services.js';
import { app } from '../app.js';

let uidCount = 0;

export const LOCATION_PRIVACY = 'SafeMap asks your browser for your position only when you press the button. Your position stays in your browser. If you look up nearby places or routes, the coordinates are sent to the OpenStreetMap services that answer the request, not to SafeMap.';

/**
 * Mounts a location field into `root`. Returns { get(), set(loc), clear() }.
 * options: { label, onChange(loc|null), allowMap, mapHint, placeholder }
 */
export function mountLocationPicker(root, { label = 'Location', onChange, allowMap = false, mapHint, placeholder = 'Type a place or address', allowGps = true } = {}) {
  const id = `loc${++uidCount}`;
  let value = null;
  let abort = null;

  root.innerHTML = html`<div class="field">
    <label for="${id}">${label}</label>
    <div class="row" style="gap:8px; align-items:stretch">
      <input type="search" id="${id}" autocomplete="off" placeholder="${placeholder}" style="flex:1; min-width:180px" aria-autocomplete="list" aria-controls="${id}-list">
      ${allowGps ? html`<button type="button" class="btn btn-outline btn-sm" data-act="gps">Use my location</button>` : ''}
      ${allowMap ? html`<button type="button" class="btn btn-outline btn-sm" data-act="map">Pick on map</button>` : ''}
    </div>
    <ul class="suggest-list" id="${id}-list" role="listbox" hidden></ul>
    <p class="field-hint" id="${id}-status" role="status"></p>
  </div>`.toString();

  const input = root.querySelector(`#${id}`);
  const list = root.querySelector(`#${id}-list`);
  const status = root.querySelector(`#${id}-status`);

  const setStatus = (text, error = false) => { status.textContent = text; status.style.color = error ? '#fca5a5' : ''; };
  const hideList = () => { list.hidden = true; list.innerHTML = ''; };

  const set = (loc, { silent = false } = {}) => {
    value = loc;
    if (loc) {
      input.value = loc.label || `${loc.lat.toFixed(5)}, ${loc.lng.toFixed(5)}`;
      setStatus(`Selected: ${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)}`);
    } else setStatus('');
    hideList();
    if (!silent) onChange?.(value);
  };

  const search = debounce(async (q) => {
    abort?.abort();
    if (q.length < 3) { hideList(); return; }
    abort = new AbortController();
    try {
      setStatus('Searching...');
      const places = await searchPlaces(q, 'en', abort.signal);
      setStatus(places.length ? '' : 'No matching places. Try a different spelling or add the city.');
      list.innerHTML = places.map((p, i) => `<li role="option"><button type="button" data-i="${i}">${esc(p.name)}<span class="muted small"> ${esc(p.context)}</span></button></li>`).join('');
      list.hidden = !places.length;
      list.onclick = (e) => {
        const b = e.target.closest('button[data-i]');
        if (!b) return;
        const p = places[Number(b.dataset.i)];
        set({ lat: +p.lat.toFixed(5), lng: +p.lng.toFixed(5), label: [p.name, p.context].filter(Boolean).join(', '), countryCode: p.countryCode });
      };
    } catch (e) {
      if (e.name !== 'AbortError') setStatus(navigator.onLine ? 'Place search is not available right now.' : 'You are offline, so places cannot be searched. Use your location instead.', true);
    }
  }, 350);

  input.addEventListener('input', () => { value = null; onChange?.(null); search(input.value.trim()); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideList(); });

  root.querySelector('[data-act="gps"]')?.addEventListener('click', async () => {
    setStatus('Finding your location. Your browser may ask for permission...');
    try {
      const pos = await getPosition();
      set({ lat: pos.lat, lng: pos.lng, label: 'My location', accuracy: pos.accuracy });
      setStatus(`Using your location (accuracy about ${pos.accuracy} m).`);
    } catch (e) {
      setStatus(`${e.message}. You can type a place instead.`, true);
    }
  });

  root.querySelector('[data-act="map"]')?.addEventListener('click', async () => {
    const picked = await app.pickLocation(mapHint);
    if (picked) set({ ...picked, label: 'Point on map' });
  });

  return { get: () => value, set, clear: () => { input.value = ''; set(null); } };
}
