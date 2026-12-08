/**
 * Pages opened from links in emails: #/reset?token=... and #/verify?token=...
 */
import { html, render } from '../core/html.js';
import { pageHeader, field, showFieldError, withBusy } from '../core/ui.js';
import { post, get, setUser } from '../core/api.js';

export function mount(root, { query }) {
  const token = query.get('token') || '';
  const isReset = location.hash.startsWith('#/reset');
  if (!token) {
    render(root, html`${pageHeader({ title: isReset ? 'Reset password' : 'Verify email', subtitle: 'This link is missing its code. Open the link from your email again.' })}<a class="btn btn-outline" href="#/settings">Go to settings</a>`);
    return;
  }
  if (!isReset) {
    render(root, html`${pageHeader({ title: 'Verify email', subtitle: 'Checking your link...' })}<p id="vSt" role="status"></p>`);
    post('/api/auth/verify', { token })
      .then(async () => { root.querySelector('#vSt').textContent = 'Your email address is verified. Thank you.'; try { setUser((await get('/api/auth/me')).user); } catch { /* not signed in */ } })
      .catch(e => { root.querySelector('#vSt').textContent = e.message; });
    return;
  }
  render(root, html`${pageHeader({ title: 'Choose a new password', subtitle: 'You will be signed out everywhere else. If two-factor sign-in is on, you will still need your authenticator code to sign in.' })}
    <form class="card" id="rsForm" novalidate>
      ${field({ id: 'rsPw', label: 'New password', hint: 'At least 10 characters.', control: html`<input type="password" id="rsPw" autocomplete="new-password" autofocus>` })}
      <p class="form-status" id="rsSt" role="status"></p>
      <div class="form-actions"><button type="submit" class="btn btn-primary">Set new password</button></div></form>`);
  root.querySelector('#rsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pw = root.querySelector('#rsPw').value;
    showFieldError(root, 'rsPw', pw.length >= 10 ? '' : 'Use at least 10 characters');
    if (pw.length < 10) return;
    const st = root.querySelector('#rsSt');
    await withBusy(e.submitter, async () => {
      try { await post('/api/auth/reset', { token, password: pw }); st.className = 'form-status ok'; st.innerHTML = 'Password changed. <a href="#/settings">Sign in</a>.'; }
      catch (err) { st.className = 'form-status error'; st.textContent = err.message; }
    });
  });
}
