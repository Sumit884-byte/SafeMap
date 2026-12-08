/**
 * Application shell: hash router, navigation (top bar on desktop, bottom bar on phones), lazy-loaded views,
 * offline indicator and keyboard shortcuts. The map view is the original SafeMap map and stays mounted.
 */
import { html, render } from './core/html.js';
import { icon } from './core/ui.js';
import { state as apiState, onApiChange } from './core/api.js';
import { openDialog } from './core/dialog.js';
import { app } from './app.js';

export const VIEWS = {
  home: { label: 'Home', icon: 'home', title: 'Safety dashboard', load: () => import('./views/dashboard.js') },
  map: { label: 'Map', icon: 'map', title: 'Map' },
  plan: { label: 'Plan', icon: 'route', title: 'Trips and routes', load: () => import('./views/plan.js') },
  emergency: { label: 'Emergency', icon: 'alert', title: 'Emergency center', load: () => import('./views/emergency.js') },
  reports: { label: 'Reports', icon: 'flag', title: 'Community reports', load: () => import('./views/reports.js') },
  guides: { label: 'Guides', icon: 'book', title: 'Safety guides', load: () => import('./views/guides.js') },
  notes: { label: 'Notes', icon: 'note', title: 'Safety notebook', load: () => import('./views/notes.js') },
  assistant: { label: 'Assistant', icon: 'chat', title: 'Safety assistant', load: () => import('./views/assistant.js') },
  search: { label: 'Search', icon: 'search', title: 'Search', load: () => import('./views/search.js') },
  settings: { label: 'Settings', icon: 'settings', title: 'Settings, privacy and account', load: () => import('./views/settings.js') },
  feedback: { label: 'Feedback', icon: 'send', title: 'Feedback and guidelines', load: () => import('./views/feedback.js') },
  reset: { label: 'Reset password', icon: 'lock', title: 'Reset password', load: () => import('./views/emailLinks.js'), hidden: true },
  verify: { label: 'Verify email', icon: 'check', title: 'Verify email', load: () => import('./views/emailLinks.js'), hidden: true },
  track: { label: 'Live location', icon: 'pin', title: 'Live location', load: () => import('./views/track.js'), hidden: true },
  admin: { label: 'Admin', icon: 'admin', title: 'Administration', load: () => import('./views/admin.js'), staff: true }
};

const DESKTOP_NAV = ['home', 'map', 'plan', 'emergency', 'reports', 'guides', 'notes', 'assistant'];
const MOBILE_NAV = ['home', 'map', 'plan', 'emergency'];
const MORE_NAV = ['reports', 'guides', 'notes', 'assistant', 'search', 'feedback', 'settings', 'admin'];

let current = null;
let cleanup = null;
let renderToken = 0;

export const parseHash = () => {
  const raw = (location.hash || '#/home').replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  const [view, ...rest] = path.split('/').filter(Boolean);
  return { view: view || 'home', params: rest.map(decodeURIComponent), query: new URLSearchParams(query) };
};

export const go = (hash) => { location.hash = hash; };

const isStaff = () => ['moderator', 'admin'].includes(apiState.user?.role);

function navLink(id, { short = false } = {}) {
  const v = VIEWS[id];
  return html`<a href="#/${id}" data-nav="${id}" class="nav-link">${icon(v.icon, short ? 22 : 17)}<span>${v.label}</span></a>`;
}

function renderNav() {
  const main = document.getElementById('mainNav');
  render(main, html`${DESKTOP_NAV.map(id => navLink(id))}${isStaff() ? navLink('admin') : ''}`);
  const bottom = document.getElementById('bottomNav');
  render(bottom, html`${MOBILE_NAV.map(id => navLink(id, { short: true }))}
    <button type="button" class="nav-link" data-nav="more" id="btnMore" aria-haspopup="dialog">${icon('more', 22)}<span>More</span></button>`);
  document.getElementById('btnMore').addEventListener('click', openMore);
  markActive();
}

function markActive() {
  document.querySelectorAll('[data-nav]').forEach(a => {
    const on = a.dataset.nav === current || (a.dataset.nav === 'more' && !MOBILE_NAV.includes(current));
    a.classList.toggle('active', on);
    if (on && a.tagName === 'A') a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}

function openMore() {
  const items = MORE_NAV.filter(id => id !== 'admin' || isStaff());
  openDialog({
    title: 'More',
    body: html`<nav class="more-grid" aria-label="More pages">${items.map(id => html`<a class="more-item" href="#/${id}">${icon(VIEWS[id].icon, 22)}<span>${VIEWS[id].label}</span></a>`)}</nav>`,
    onMount: (el, dlg) => el.querySelectorAll('a').forEach(a => a.addEventListener('click', () => dlg.close()))
  });
}

async function showView() {
  const { view, params, query } = parseHash();
  const id = VIEWS[view] ? view : 'home';
  const token = ++renderToken;
  const viewRoot = document.getElementById('viewRoot');
  const mapEl = document.getElementById('viewMap');

  // Dialogs belong to the page they were opened on
  document.querySelectorAll('.dialog-backdrop .modal-close-btn').forEach(b => b.click());
  if (cleanup) { try { cleanup(); } catch { /* view cleanup must not block navigation */ } cleanup = null; }
  current = id;
  markActive();
  document.title = `${VIEWS[id].title} - SafeMap`;
  document.body.dataset.view = id;

  if (id === 'map') {
    viewRoot.hidden = true;
    setMapVisible(true);
    requestAnimationFrame(() => app.mapManager?.map.invalidateSize());
    return;
  }
  setMapVisible(false);
  viewRoot.hidden = false;
  // Each view renders into its own container. If a slow view finishes after the user has moved on,
  // it draws into a detached element instead of over the current page.
  const host = document.createElement('div');
  host.className = 'view-host';
  viewRoot.replaceChildren(host);
  render(host, html`<div class="view-loading" role="status">Loading...</div>`);
  try {
    const mod = await VIEWS[id].load();
    if (token !== renderToken) return; // user already navigated elsewhere
    render(viewRoot, html``);
    const result = await mod.mount(viewRoot, { params, query });
    if (token !== renderToken) { result?.(); return; }
    cleanup = typeof result === 'function' ? result : null;
    viewRoot.scrollTop = 0;
    // Move focus to the page heading unless the view already focused something (such as the search box)
    const active = document.activeElement;
    if (!active || active === document.body || !viewRoot.contains(active)) (host.querySelector('.page-title') || viewRoot).focus({ preventScroll: true });
  } catch (err) {
    console.error(err);
    render(host, html`<div class="card"><h1 class="page-title" tabindex="-1">This page could not load</h1>
      <p>${navigator.onLine ? 'Something went wrong while loading this page.' : 'You are offline and this page was not saved on your device yet. Open it once while online to make it available offline.'}</p>
      <a class="btn btn-outline" href="#/home">Back to Home</a></div>`);
  }
}

function setMapVisible(on) {
  const mapEl = document.getElementById('viewMap');
  mapEl.classList.toggle('is-hidden', !on);
  mapEl.toggleAttribute('inert', !on);
  mapEl.setAttribute('aria-hidden', String(!on));
}

// While the user taps a spot on the map for a report or route, show the map above whatever view is open
function setupPickView() {
  window.addEventListener('safemap:pick-view', (e) => {
    const on = e.detail.on;
    document.body.classList.toggle('picking', on);
    const viewRoot = document.getElementById('viewRoot');
    if (on) {
      viewRoot.hidden = true;
      setMapVisible(true);
      requestAnimationFrame(() => app.mapManager?.map.invalidateSize());
    } else if (current !== 'map') {
      viewRoot.hidden = false;
      setMapVisible(false);
    }
  });
}

function updateNetwork() {
  const online = navigator.onLine;
  const badge = document.getElementById('netBadge');
  const banner = document.getElementById('offlineBanner');
  badge.innerHTML = online ? '' : `${icon('wifioff', 14)}<span>Offline</span>`;
  badge.classList.toggle('is-offline', !online);
  let message = '';
  if (!online) message = 'You are offline. Saved contacts, guides, notes, trips and emergency numbers still work. Maps, live data, reports and the AI assistant need a connection.';
  else if (apiState.checked && apiState.serverUp === false) message = 'The SafeMap server is not reachable. Everything saved on this device still works. Community reports, accounts and sync are unavailable.';
  banner.textContent = message;
  banner.hidden = !message;
  document.body.classList.toggle('is-offline', !online);
}

function setupShortcuts() {
  document.addEventListener('keydown', (e) => {
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    const typing = ['input', 'textarea', 'select'].includes(tag) || document.activeElement?.isContentEditable;
    if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey) { e.preventDefault(); go('#/search'); }
  });
  document.getElementById('btnSearch').addEventListener('click', () => go('#/search'));
}

export function startShell() {
  renderNav();
  updateNetwork();
  setupShortcuts();
  setupPickView();
  window.addEventListener('hashchange', showView);
  window.addEventListener('online', updateNetwork);
  window.addEventListener('offline', updateNetwork);
  onApiChange(() => { renderNav(); updateNetwork(); });
  if (!location.hash) location.hash = '#/home';
  showView();
}
