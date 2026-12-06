/**
 * Small i18n layer: string lookup with {placeholders}, English fallback,
 * locale-aware numbers and dates, localized country names, and RTL support.
 *
 * Static HTML is translated through attributes:
 *   data-i18n="key"              → textContent
 *   data-i18n-placeholder="key"  → placeholder
 *   data-i18n-title="key"        → title and aria-label
 *
 * To add a language: create src/locales/<code>.js (copy en.js), then add it to LANGUAGES and DICTS.
 */

import en from './locales/en.js';
import hi from './locales/hi.js';
import es from './locales/es.js';
import fr from './locales/fr.js';
import ar from './locales/ar.js';
import pt from './locales/pt.js';

export const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'hi', name: 'हिन्दी' },
  { code: 'es', name: 'Español' },
  { code: 'fr', name: 'Français' },
  { code: 'ar', name: 'العربية', dir: 'rtl' },
  { code: 'pt', name: 'Português' }
];

const DICTS = { en, hi, es, fr, ar, pt };
const STORAGE_KEY = 'safemap_language';
export const LANGUAGE_EVENT = 'safemap:languagechange';

let current = 'en';

export function getLanguage() {
  return current;
}

export function detectLanguage() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored && DICTS[stored]) return stored;
  for (const tag of navigator.languages || [navigator.language]) {
    const base = String(tag).toLowerCase().split('-')[0];
    if (DICTS[base]) return base;
  }
  return 'en';
}

export function setLanguage(code, { persist = true } = {}) {
  if (!DICTS[code]) code = 'en';
  current = code;
  if (persist) localStorage.setItem(STORAGE_KEY, code);
  const meta = LANGUAGES.find(l => l.code === code);
  document.documentElement.lang = code;
  document.documentElement.dir = meta?.dir || 'ltr';
  applyTranslations();
  window.dispatchEvent(new CustomEvent(LANGUAGE_EVENT, { detail: { language: code } }));
}

export function t(key, vars = {}) {
  const template = DICTS[current]?.[key] ?? en[key];
  if (template == null) {
    if (import.meta.env?.DEV) console.warn(`[i18n] missing key: ${key}`);
    return key;
  }
  return template.replace(/\{(\w+)\}/g, (_, name) => (vars[name] ?? `{${name}}`));
}

// Locale-aware number formatting (Hindi uses lakh grouping, Arabic its own digits, etc.)
export function fmtNum(value, options) {
  if (value == null || Number.isNaN(Number(value))) return '';
  return new Intl.NumberFormat(current, options).format(value);
}

export function fmtDate(value) {
  return new Intl.DateTimeFormat(current, { dateStyle: 'medium' }).format(new Date(value));
}

let regionNames = null;
let regionNamesLang = null;
export function countryName(code) {
  if (!code) return '';
  try {
    if (regionNamesLang !== current) {
      regionNames = new Intl.DisplayNames([current], { type: 'region' });
      regionNamesLang = current;
    }
    return regionNames.of(code) || code;
  } catch (e) {
    return code;
  }
}

export function applyTranslations(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });
  root.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    el.setAttribute('placeholder', t(el.dataset.i18nPlaceholder));
  });
  root.querySelectorAll('[data-i18n-title]').forEach(el => {
    const text = t(el.dataset.i18nTitle);
    el.setAttribute('title', text);
    el.setAttribute('aria-label', text);
  });
  document.title = t('app.title');
}
