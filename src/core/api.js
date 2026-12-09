/**
 * Talks to the optional SafeMap server. If the page is hosted without the server (or the device is offline),
 * `state.serverUp` is false and every feature that needs it explains that instead of failing silently.
 */
export const state = { serverUp: null, user: null, generative: false, checked: false, demo: null };
const bus = new EventTarget();
export const onApiChange = (fn) => { bus.addEventListener('change', fn); return () => bus.removeEventListener('change', fn); };
const emit = () => bus.dispatchEvent(new Event('change'));

export class ApiError extends Error {
  constructor(message, status, data = null) { super(message); this.status = status; this.data = data; }
}

export async function request(method, url, body, { timeoutMs = 15000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(url, {
      method,
      credentials: 'same-origin',
      headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), 'X-SafeMap-Client': '1' },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: ctrl.signal
    });
  } catch (e) {
    throw new ApiError(navigator.onLine ? 'Could not reach the SafeMap server' : 'You are offline', 0);
  } finally {
    clearTimeout(timer);
  }
  const isJson = (res.headers.get('content-type') || '').includes('json');
  const data = isJson ? await res.json().catch(() => ({})) : null;
  if (!res.ok) throw new ApiError(data?.error || `Request failed (${res.status})`, res.status, data);
  if (!isJson) throw new ApiError('The server did not return data', res.status); // e.g. static host returning index.html
  return data;
}

export const get = (url, o) => request('GET', url, undefined, o);
export const post = (url, body = {}, o) => request('POST', url, body, o);
export const put = (url, body, o) => request('PUT', url, body, o);
export const patch = (url, body, o) => request('PATCH', url, body, o);
export const del = (url, body = {}, o) => request('DELETE', url, body, o);

export async function init() {
  try {
    const cfg = await get('/api/config', { timeoutMs: 5000 });
    state.serverUp = true;
    state.generative = !!cfg.assistant?.generative;
    state.demo = cfg.demo || null;
    const me = await get('/api/auth/me').catch(() => ({ user: null }));
    state.user = me.user;
  } catch {
    state.serverUp = false;
    state.generative = false;
  }
  state.checked = true;
  emit();
}

export async function login(email, password, code) {
  const r = await post('/api/auth/login', { email, password, ...(code ? { code } : {}) });
  state.user = r.user;
  emit();
  return r.user;
}

export async function register(email, password) {
  const r = await post('/api/auth/register', { email, password });
  state.user = r.user;
  emit();
  return r.user;
}

export async function logout() {
  await post('/api/auth/logout').catch(() => {});
  state.user = null;
  emit();
}

export function setUser(user) { state.user = user; emit(); }

window.addEventListener('online', () => { if (!state.serverUp) init(); });
