/**
 * Information-quality vocabulary used everywhere in SafeMap.
 * Every safety record is labelled with where it came from and how much to trust it.
 */
import { html, raw, esc } from './html.js';
import { fmtDate } from './util.js';

export const LEVELS = {
  official: { label: 'Official source', tone: 'good', confidence: 'High', help: 'Taken from a named official source and checked on the date shown.' },
  moderated: { label: 'Community report, reviewed', tone: 'info', confidence: 'Medium', help: 'Submitted by a community member and reviewed by a moderator. Still one person\'s account, not a confirmed incident.' },
  community: { label: 'Community report, unverified', tone: 'warn', confidence: 'Low', help: 'Submitted by a community member and not yet reviewed. Treat as a lead, not a fact.' },
  compiled: { label: 'Compiled list, not independently verified', tone: 'warn', confidence: 'Medium', help: 'Collected from public lists and cross-checked by hand, but with no recorded verification date. Confirm locally before relying on it.' },
  listed: { label: 'Public list, not verified', tone: 'warn', confidence: 'Low', help: 'Copied from a public list (such as Wikipedia). Not checked against an official source.' },
  osm: { label: 'OpenStreetMap (volunteer-mapped)', tone: 'info', confidence: 'Medium', help: 'Mapped by volunteers. Missing data does not mean something is absent, and tags may be out of date.' },
  guidance: { label: 'General guidance', tone: 'neutral', confidence: null, help: 'Common-sense advice written for SafeMap. It is not tailored to a place and not an official instruction.' },
  estimate: { label: 'Estimate', tone: 'warn', confidence: 'Low', help: 'Calculated from other data. Real conditions may differ.' },
  outdated: { label: 'Outdated', tone: 'bad', confidence: 'Low', help: 'Marked as outdated. Do not rely on it.' },
  unknown: { label: 'No information', tone: 'neutral', confidence: null, help: 'SafeMap has no data for this.' }
};

export const badge = (level) => {
  const l = LEVELS[level] || LEVELS.unknown;
  return html`<span class="q-badge q-${l.tone}" title="${l.help}">${l.label}</span>`;
};

// Age of a verification date, with a flag when it is old enough that it should be re-checked
export function freshness(date) {
  if (!date) return { text: 'No verification date', stale: true };
  const t = typeof date === 'number' ? date : Date.parse(date);
  if (!Number.isFinite(t)) return { text: 'No verification date', stale: true };
  const days = Math.floor((Date.now() - t) / 86400_000);
  const stale = days > 365;
  const when = days < 1 ? 'today' : days < 31 ? `${days} day${days === 1 ? '' : 's'} ago` : `${fmtDate(t)}`;
  return { text: `${stale ? 'Last verified' : 'Verified'} ${when}`, stale };
}

// "Source · Updated · Confidence" line shown under important records
export function sourceLine({ level, source, sourceUrl, date, dateLabel = 'Updated' }) {
  const l = LEVELS[level] || LEVELS.unknown;
  const src = source
    ? (sourceUrl && /^https:\/\//i.test(sourceUrl) ? html`<a href="${sourceUrl}" target="_blank" rel="noopener noreferrer">${source}</a>` : esc(source))
    : 'No source recorded';
  return html`<div class="q-line">
    ${badge(level)}
    <span>Source: ${raw(typeof src === 'string' ? src : src.toString())}</span>
    ${date ? html`<span>${dateLabel}: ${fmtDate(date)}</span>` : ''}
    ${l.confidence ? html`<span>Confidence: ${l.confidence}</span>` : ''}
  </div>`;
}
