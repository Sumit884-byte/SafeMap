/**
 * Safe HTML templating. Every interpolated value is escaped unless it was produced by html`` or raw().
 * This is how all new views render user-provided text (notes, report descriptions, contact names).
 */
class Safe {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ESC[c]);

export const raw = (s) => new Safe(String(s));

const part = (v) => {
  if (v instanceof Safe) return v.value;
  if (Array.isArray(v)) return v.map(part).join('');
  if (v === false || v == null) return '';
  return esc(v);
};

export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((v, i) => { out += part(v) + strings[i + 1]; });
  return new Safe(out);
}

export function render(el, content) {
  el.innerHTML = content instanceof Safe ? content.value : esc(content);
}

// Only allow http(s)/tel/sms/mailto links built from data
export function safeUrl(url) {
  return /^(https?:|tel:|sms:|mailto:)/i.test(String(url)) ? String(url) : '#';
}
