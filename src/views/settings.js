/**
 * Settings: account and sync, location permission, offline and install, data export/import/deletion, privacy.
 */
import { html, render } from '../core/html.js';
import { pageHeader, field, showFieldError, withBusy } from '../core/ui.js';
import { confirmDialog, openDialog } from '../core/dialog.js';
import { toast } from '../core/toast.js';
import { store } from '../core/store.js';
import { state, login, register, logout, post, del, get, onApiChange, setUser } from '../core/api.js';
import { isSyncEnabled, setSyncEnabled, syncNow, getSyncStatus, canSync, onSyncChange, clearConflictCount } from '../core/sync.js';
import { downloadFile, fmtDateTime, timeAgo } from '../core/util.js';
import { LOCATION_PRIVACY } from '../core/location.js';

export const validEmail = (e) => /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/.test(String(e).trim());

const isDemoUser = () => !!state.demo && state.user?.email === state.demo.email;

function accountCard() {
  if (state.serverUp === false) return html`<section class="card"><h2>Account and sync</h2><div class="callout warn">The SafeMap server is not reachable (or this copy of SafeMap is hosted without one), so accounts and sync are unavailable. Everything you save still works on this device.</div></section>`;
  if (!state.user) return html`<section class="card"><h2>Account and sync</h2>
    <p>An account is optional. It lets you back up and sync contacts, notes, trips and your emergency profile between devices. Without an account, all of that stays only on this device.</p>
    <div class="tabs" role="tablist"><button type="button" class="tab" role="tab" aria-selected="true" data-auth="login">Sign in</button><button type="button" class="tab" role="tab" aria-selected="false" data-auth="register">Create account</button></div>
    ${state.demo ? html`<div class="callout info" style="margin-top:12px"><strong>Demo server.</strong> Sign in with the shared demo account to try accounts, or create your own.
      <div class="row" style="margin-top:8px"><span class="small">Email <code>${state.demo.email}</code> · Password <code>${state.demo.password}</code></span>
      <button type="button" class="btn btn-outline btn-sm" id="btnDemo">Use the demo account</button></div>
      <p class="small" style="margin-top:6px">Anyone can use the demo account, so do not save real personal details while signed in to it. Data on this server is reset whenever it restarts.</p></div>` : ''}
    <form id="authForm" novalidate style="margin-top:12px">      ${field({ id: 'aEmail', label: 'Email', control: html`<input type="email" id="aEmail" autocomplete="email" maxlength="254">` })}
      ${field({ id: 'aPass', label: 'Password', hint: 'At least 10 characters. Stored only as a salted scrypt hash.', control: html`<input type="password" id="aPass" autocomplete="current-password" maxlength="200">` })}
      <div id="aCodeWrap" hidden>${field({ id: 'aCode', label: 'Authenticator code', hint: 'The 6-digit code from your authenticator app.', control: html`<input type="text" id="aCode" inputmode="numeric" autocomplete="one-time-code" maxlength="7">` })}</div>
      <p class="form-status" id="aStatus" role="status"></p>
      <div class="form-actions"><button type="button" class="btn btn-link" id="btnForgot" style="margin-right:auto">Forgot password?</button><button type="submit" class="btn btn-primary" id="aSubmit">Sign in</button></div>
    </form></section>`;
  const sync = getSyncStatus();
  return html`<section class="card"><h2>Account and sync</h2>
    <p>Signed in as <strong>${state.user.email}</strong> ${isDemoUser() ? '' : state.user.emailVerified ? html`<span class="q-badge q-good">email verified</span>` : html`<span class="q-badge q-warn">email not verified</span> <button type="button" class="btn btn-outline btn-sm" id="btnVerify">Send verification email</button>`}${state.user.role !== 'user' ? html` <span class="q-badge q-info">${state.user.role}</span>` : ''}.</p>
    ${isDemoUser() ? html`<div class="callout warn">You are signed in to the <strong>shared demo account</strong>. Sync, password changes, two-factor sign-in and account deletion are turned off for it, so other visitors cannot see or change your data. <a href="#/settings" id="lnkOwn">Create your own account</a> to use them.</div>` : html`<label class="check"><input type="checkbox" id="syncOn" ${isSyncEnabled() ? html`checked` : ''}><span><strong>Sync my data to my account.</strong> Contacts, emergency profile, trips, notes, saved routes. Encrypted on the server (AES-256-GCM). Turn off to keep everything on this device only.</span></label>`}
    ${isDemoUser() ? html`<div class="row" style="margin-top:10px"><button type="button" class="btn btn-outline btn-sm" id="btnLogout">Sign out</button></div></section>` : html`<p class="small muted" id="syncInfo">${isSyncEnabled() ? (sync.lastSyncAt ? `Last synced ${timeAgo(sync.lastSyncAt)}.` : 'Not synced yet.') : 'Sync is off.'} ${store.dirtyCount() && isSyncEnabled() ? `${store.dirtyCount()} change(s) waiting.` : ''} ${sync.lastError ? `Last error: ${sync.lastError}` : ''}</p>
    ${sync.conflicts ? html`<div class="callout warn">${sync.conflicts} item(s) were edited in two places. The newer server version was kept and your local edit was saved as an item marked "(conflicted copy)". Review and delete whichever you do not need. <button type="button" class="btn btn-outline btn-sm" id="btnClearConf">Dismiss</button></div>` : ''}
    <p class="small" style="margin-top:10px"><strong>Two-factor sign-in:</strong> ${state.user.totpEnabled ? 'on' : 'off'}. ${state.user.totpEnabled ? '' : 'Recommended, especially for moderators and admins.'} <button type="button" class="btn btn-outline btn-sm" id="btn2fa">${state.user.totpEnabled ? 'Turn off' : 'Set up'}</button></p>
    <div class="row"><button type="button" class="btn btn-outline btn-sm" id="btnSyncNow">Sync now</button><button type="button" class="btn btn-outline btn-sm" id="btnPass">Change password</button><button type="button" class="btn btn-outline btn-sm" id="btnLogout">Sign out</button></div></section>`}`;
}

function dataCard() {
  return html`<section class="card"><h2>Your data</h2>
    <p>Contacts, profile, trips, notes, saved routes and settings are stored in this browser (localStorage). They are not encrypted on the device, so anyone who can open this browser profile can read them. Use a device lock, and avoid saving passwords in notes.</p>
    <div class="row" style="margin-top:10px"><button type="button" class="btn btn-outline btn-sm" id="btnExport">Export my data</button>
    <label class="btn btn-outline btn-sm" for="importFile" style="cursor:pointer">Import from file</label><input type="file" id="importFile" accept="application/json" class="visually-hidden">
    ${state.user && !isDemoUser() ? html`<button type="button" class="btn btn-outline btn-sm" id="btnExportAcct">Download my account data</button>` : ''}</div>
    <h3>Delete</h3>
    <div class="row"><button type="button" class="btn btn-danger-outline btn-sm" id="btnWipe">Delete all data on this device</button>
    ${state.user && !isDemoUser() ? html`<button type="button" class="btn btn-danger-outline btn-sm" id="btnDelAcct">Delete my account</button>` : ''}</div></section>`;
}

export function mount(root) {
  const mql = { loc: 'unknown', quota: null, sw: 'checking' };
  const draw = () => {
    render(root, html`
      ${pageHeader({ title: 'Settings, privacy and account', subtitle: 'Control what SafeMap stores, what leaves your device, and how it works offline.', offline: 'partial' })}
      ${accountCard()}
      <section class="card"><h2>Location and permissions</h2>
        <p>${LOCATION_PRIVACY}</p>
        <p class="small muted">Location permission: <strong id="locPerm">${mql.loc}</strong>. To change it, use your browser's site settings (the lock icon beside the address). You can always type a place instead.</p></section>
      <section class="card"><h2>Offline and install</h2>
        <p>Offline support: <strong>${mql.sw}</strong>. After SafeMap has loaded once, saved contacts, guides, emergency numbers, notes and trips open without a connection. Maps, route comparison, reports, nearby search and the AI answer need internet.</p>
        <p class="small muted">${mql.quota ? `Storage used on this device: ${mql.quota}.` : ''}</p>
        <div class="row">${window.__installPrompt ? html`<button type="button" class="btn btn-primary btn-sm" id="btnInstall">Install SafeMap</button>` : html`<span class="small muted">To install, use your browser's "Install app" or "Add to home screen" option.</span>`}</div></section>
      ${dataCard()}
      <section class="card"><h2>How your information is handled</h2><ul class="bullets">
        <li>On this device: everything you save. Nothing is sent anywhere unless you sign in and turn sync on, submit a report, or send feedback.</li>
        <li>Community reports: stored on the SafeMap server without your identity shown publicly. Coordinates are rounded to about 11 m, phone numbers and emails in text are removed, and photo location data is stripped.</li>
        <li>Lookups: place search, nearby help and routes send coordinates or place names to OpenStreetMap-based services (Photon, Overpass, routing.openstreetmap.de). Fonts load from Google Fonts. Map tiles load from Esri.</li>
        <li>Account: passwords are hashed with scrypt. Synced data is encrypted at rest. Sessions use HttpOnly cookies.</li>
        <li>You can export or delete your data at any time using the buttons above.</li></ul>
        <p class="small muted">Not available yet: end-to-end encryption (the server can decrypt synced data), local encryption on the device, and email-based password reset.</p></section>`);
    wire();
  };

  function wire() {
    let mode = 'login';
    root.querySelectorAll('[data-auth]').forEach(b => b.addEventListener('click', () => {
      mode = b.dataset.auth;
      root.querySelectorAll('[data-auth]').forEach(x => x.setAttribute('aria-selected', String(x === b)));
      root.querySelector('#aSubmit').textContent = mode === 'login' ? 'Sign in' : 'Create account';
      root.querySelector('#aPass').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
    }));
    root.querySelector('#authForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = root.querySelector('#aEmail').value.trim(); const pass = root.querySelector('#aPass').value;
      showFieldError(root, 'aEmail', validEmail(email) ? '' : 'Enter a valid email address');
      showFieldError(root, 'aPass', pass.length >= 10 ? '' : 'Use at least 10 characters');
      if (!validEmail(email) || pass.length < 10) return;
      const st = root.querySelector('#aStatus');
      await withBusy(root.querySelector('#aSubmit'), async () => {
        try { await (mode === 'login' ? login(email, pass, root.querySelector('#aCode')?.value.trim()) : register(email, pass)); toast(mode === 'login' ? 'Signed in' : 'Account created'); }
        catch (err) {
          st.className = 'form-status error'; st.textContent = err.message;
          if (err.data?.needsCode) { root.querySelector('#aCodeWrap').hidden = false; root.querySelector('#aCode').focus(); }
        }
      });
    });
    root.querySelector('#btnDemo')?.addEventListener('click', () => {
      // Fill in the published demo details and sign in through the normal form
      root.querySelector('[data-auth="login"]').click();
      root.querySelector('#aEmail').value = state.demo.email;
      root.querySelector('#aPass').value = state.demo.password;
      root.querySelector('#authForm').requestSubmit();
    });
    root.querySelector('#lnkOwn')?.addEventListener('click', async (e) => {
      e.preventDefault();
      await logout();
      root.querySelector('[data-auth="register"]')?.click();
      root.querySelector('#aEmail')?.focus();
    });
    root.querySelector('#btnForgot')?.addEventListener('click', forgotDialog);
    root.querySelector('#btnVerify')?.addEventListener('click', async (e) => { await withBusy(e.currentTarget, async () => { try { await post('/api/me/verify/send'); toast('Check your email for the verification link'); } catch (err) { toast(err.message, { tone: 'error' }); } }); });
    root.querySelector('#btnLogout')?.addEventListener('click', async () => { await logout(); toast('Signed out. Your data stays on this device.'); });
    root.querySelector('#syncOn')?.addEventListener('change', async (e) => {
      setSyncEnabled(e.target.checked);
      if (e.target.checked) { try { await syncNow(); toast('Synced'); } catch (err) { toast(err.message, { tone: 'error' }); } }
      draw();
    });
    root.querySelector('#btnSyncNow')?.addEventListener('click', async (e) => {
      if (!isSyncEnabled()) { toast('Turn on sync first'); return; }
      if (!canSync()) { toast('Cannot sync right now (offline or server unavailable)', { tone: 'warn' }); return; }
      await withBusy(e.currentTarget, async () => { try { await syncNow(); toast('Synced'); } catch (err) { toast(err.message, { tone: 'error' }); } });
      draw();
    });
    root.querySelector('#btnClearConf')?.addEventListener('click', () => { clearConflictCount(); draw(); });
    root.querySelector('#btnPass')?.addEventListener('click', passwordDialog);
    root.querySelector('#btn2fa')?.addEventListener('click', () => (state.user.totpEnabled ? totpOffDialog() : totpSetupDialog()));
    root.querySelector('#btnInstall')?.addEventListener('click', async () => { const p = window.__installPrompt; window.__installPrompt = null; await p.prompt(); draw(); });
    root.querySelector('#btnExport')?.addEventListener('click', () => { downloadFile(`safemap-export-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(store.exportAll(), null, 2)); toast('Exported. Keep this file private: it contains your contacts and notes.'); });
    root.querySelector('#importFile')?.addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { if (f.size > 5_000_000) throw new Error('That file is too large'); const n = store.importAll(JSON.parse(await f.text())); toast(n ? `Imported ${n} item(s)` : 'Nothing new to import'); }
      catch (err) { toast(err.message === 'That file is too large' || /SafeMap/.test(err.message) ? err.message : 'That file could not be read', { tone: 'error' }); }
      e.target.value = '';
    });
    root.querySelector('#btnExportAcct')?.addEventListener('click', async () => { try { downloadFile('safemap-account-data.json', JSON.stringify(await get('/api/me/export'), null, 2)); } catch (err) { toast(err.message, { tone: 'error' }); } });
    root.querySelector('#btnWipe')?.addEventListener('click', async () => {
      if (await confirmDialog({ title: 'Delete all data on this device', message: 'This removes your contacts, profile, trips, notes, saved routes, settings and drafts from this browser. Synced copies on your account are not touched. This cannot be undone. Export first if you may want it back.', confirmLabel: 'Delete everything', danger: true })) { store.clearAll(); toast('All SafeMap data on this device was deleted'); draw(); }
    });
    root.querySelector('#btnDelAcct')?.addEventListener('click', deleteAccountDialog);
  }

  async function totpSetupDialog() {
    let info;
    try { info = await post('/api/me/totp/setup'); } catch (err) { toast(err.message, { tone: 'error' }); return; }
    openDialog({ title: 'Set up two-factor sign-in', body: html`<form id="tfForm" novalidate>
      <p class="dlg-text">In an authenticator app (such as Aegis, Google Authenticator or 1Password), add an account using this key, then enter the 6-digit code it shows.</p>
      <p class="callout" style="word-break:break-all"><strong>Key:</strong> <code>${info.secret}</code><br><a href="${info.otpauth}">Open in authenticator app</a></p>
      ${field({ id: 'tfCode', label: '6-digit code', control: html`<input type="text" id="tfCode" inputmode="numeric" autocomplete="one-time-code" maxlength="7" autofocus>` })}
      <p class="form-status" id="tfSt" role="status"></p><div class="form-actions"><button class="btn btn-primary" type="submit">Turn on</button></div></form>`,
      onMount: (el, dlg) => el.querySelector('#tfForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        try { await post('/api/me/totp/enable', { code: el.querySelector('#tfCode').value }); const me = await get('/api/auth/me'); setUser(me.user); dlg.close(); toast('Two-factor sign-in is on'); }
        catch (err) { const s = el.querySelector('#tfSt'); s.className = 'form-status error'; s.textContent = err.message; }
      }) });
  }

  function totpOffDialog() {
    openDialog({ title: 'Turn off two-factor sign-in', body: html`<form id="toForm" novalidate>
      ${field({ id: 'toPw', label: 'Password', control: html`<input type="password" id="toPw" autocomplete="current-password" autofocus>` })}
      ${field({ id: 'toCode', label: '6-digit code', control: html`<input type="text" id="toCode" inputmode="numeric" autocomplete="one-time-code" maxlength="7">` })}
      <p class="form-status" id="toSt" role="status"></p><div class="form-actions"><button class="btn btn-emergency" type="submit">Turn off</button></div></form>`,
      onMount: (el, dlg) => el.querySelector('#toForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        try { await post('/api/me/totp/disable', { password: el.querySelector('#toPw').value, code: el.querySelector('#toCode').value }); const me = await get('/api/auth/me'); setUser(me.user); dlg.close(); toast('Two-factor sign-in is off'); }
        catch (err) { const s = el.querySelector('#toSt'); s.className = 'form-status error'; s.textContent = err.message; }
      }) });
  }
  function forgotDialog() {
    openDialog({ title: 'Reset your password', body: html`<form id="fgForm" novalidate>
      <p class="dlg-text">Enter your account email. If an account exists, we will send a link that works for one hour.</p>
      ${field({ id: 'fgEmail', label: 'Email', control: html`<input type="email" id="fgEmail" autocomplete="email" autofocus>` })}
      <p class="form-status" id="fgSt" role="status"></p><div class="form-actions"><button class="btn btn-primary" type="submit">Send reset link</button></div></form>`,
      onMount: (el, dlg) => el.querySelector('#fgForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = el.querySelector('#fgEmail').value.trim();
        showFieldError(el, 'fgEmail', validEmail(email) ? '' : 'Enter a valid email address'); if (!validEmail(email)) return;
        const st = el.querySelector('#fgSt');
        try { await post('/api/auth/forgot', { email }); st.className = 'form-status ok'; st.textContent = 'If an account exists for that email, a reset link is on its way.'; }
        catch (err) { st.className = 'form-status error'; st.textContent = err.message; }
      }) });
  }
  function passwordDialog() {
    openDialog({ title: 'Change password', body: html`<form id="pwForm" novalidate>${field({ id: 'pwCur', label: 'Current password', control: html`<input type="password" id="pwCur" autocomplete="current-password" autofocus>` })}
      ${field({ id: 'pwNew', label: 'New password', hint: 'At least 10 characters. Other devices are signed out.', control: html`<input type="password" id="pwNew" autocomplete="new-password">` })}<p class="form-status" id="pwSt" role="status"></p>
      <div class="form-actions"><button class="btn btn-primary" type="submit">Change password</button></div></form>`,
      onMount: (el, dlg) => el.querySelector('#pwForm').addEventListener('submit', async (e) => {
        e.preventDefault(); const n = el.querySelector('#pwNew').value;
        showFieldError(el, 'pwNew', n.length >= 10 ? '' : 'Use at least 10 characters'); if (n.length < 10) return;
        try { await post('/api/me/password', { current: el.querySelector('#pwCur').value, next: n }); dlg.close(); toast('Password changed'); }
        catch (err) { const s = el.querySelector('#pwSt'); s.className = 'form-status error'; s.textContent = err.message; }
      }) });
  }

  function deleteAccountDialog() {
    openDialog({ title: 'Delete my account', tone: 'danger', body: html`<form id="daForm" novalidate><p class="dlg-text">This permanently deletes your account, your synced data and your feedback from the server. Data on this device stays unless you delete it separately.</p>
      ${field({ id: 'daPw', label: 'Password', control: html`<input type="password" id="daPw" autocomplete="current-password" autofocus>` })}
      <label class="check"><input type="checkbox" id="daRep"><span>Also delete the community reports I submitted while signed in</span></label><p class="form-status" id="daSt" role="status"></p>
      <div class="form-actions"><button type="submit" class="btn btn-emergency">Delete account</button></div></form>`,
      onMount: (el, dlg) => el.querySelector('#daForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        try { await del('/api/me', { password: el.querySelector('#daPw').value, deleteReports: el.querySelector('#daRep').checked }); dlg.close(); setSyncEnabled(false); toast('Your account was deleted'); await logout(); }
        catch (err) { const s = el.querySelector('#daSt'); s.className = 'form-status error'; s.textContent = err.message; }
      }) });
  }

  (async () => {
    try { const p = await navigator.permissions?.query({ name: 'geolocation' }); mql.loc = p ? { granted: 'allowed', denied: 'blocked', prompt: 'not asked yet' }[p.state] : 'unknown'; } catch { mql.loc = 'unknown'; }
    try { const est = await navigator.storage?.estimate(); if (est) mql.quota = `${(est.usage / 1048576).toFixed(1)} MB`; } catch { /* unsupported */ }
    mql.sw = 'serviceWorker' in navigator ? ((await navigator.serviceWorker.getRegistration()) ? 'enabled' : (import.meta.env.PROD ? 'starting' : 'off in development builds')) : 'not supported by this browser';
    draw();
  })();
  const offs = [onApiChange(draw), onSyncChange(draw)];
  draw();
  return () => offs.forEach(o => o());
}
