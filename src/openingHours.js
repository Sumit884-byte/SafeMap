/**
 * A small reader for OpenStreetMap opening_hours values, enough for the common forms:
 *   "24/7", "Mo-Fr 08:00-20:00; Sa 09:00-14:00", "Mo-Su 07:00-01:00", "Mo,We 10:00-12:00,14:00-18:00", "Su off".
 * Anything it doesn't understand (months, week numbers, sunrise, holidays-only rules, comments) gives
 * `null`, meaning "unknown". It never guesses that a place is open.
 */

const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const TIME_RANGE = /^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/;

function parseDays(token) {
  const days = new Set();
  for (const part of token.split(',')) {
    if (part === 'PH' || part === 'SH') continue; // holidays: not known here, ignore the mention
    const range = part.split('-');
    if (range.length === 1) {
      const i = DAYS.indexOf(part);
      if (i < 0) return null;
      days.add(i);
    } else if (range.length === 2) {
      const a = DAYS.indexOf(range[0]);
      const b = DAYS.indexOf(range[1]);
      if (a < 0 || b < 0) return null;
      for (let i = a; ; i = (i + 1) % 7) {
        days.add(i);
        if (i === b) break;
      }
    } else {
      return null;
    }
  }
  return days;
}

function parseTimes(token) {
  if (token === 'off' || token === 'closed') return [];
  const out = [];
  for (const part of token.split(',')) {
    const m = TIME_RANGE.exec(part);
    if (!m) return null;
    const start = Number(m[1]) * 60 + Number(m[2]);
    let end = Number(m[3]) * 60 + Number(m[4]);
    if (start > 1440 || end > 48 * 60) return null;
    if (end <= start) end += 1440; // runs past midnight
    out.push([start, end]);
  }
  return out;
}

// Returns a week schedule: 7 lists of [startMinute, endMinute] (end may pass 1440), or null.
export function parseOpeningHours(value) {
  if (!value) return null;
  const text = value.trim();
  if (text === '24/7') return { always: true, week: DAYS.map(() => [[0, 1440]]) };
  if (/["]|sunrise|sunset|dawn|dusk|week|\+|\[/.test(text)) return null;

  const week = DAYS.map(() => []);
  let anyRule = false;
  for (const raw of text.split(/;|\|\|/)) {
    const rule = raw.trim();
    if (!rule) continue;
    const parts = rule.split(/\s+/);
    let days;
    let timeToken;
    if (parts.length === 1) {
      days = new Set([0, 1, 2, 3, 4, 5, 6]);
      timeToken = parts[0];
    } else if (parts.length === 2) {
      if (/^(PH|SH)$/.test(parts[0])) continue; // holiday-only rule
      days = parseDays(parts[0]);
      timeToken = parts[1];
    } else {
      return null;
    }
    // "Mo-Fr" alone is not valid; "08:00-18:00" alone means every day
    if (!days) return null;
    const times = parseTimes(timeToken);
    if (!times) return null;
    days.forEach(d => { week[d] = times; }); // later rules replace earlier ones for their days
    anyRule = true;
  }
  if (!anyRule) return null;
  const always = week.every(list => list.some(([s, e]) => s === 0 && e >= 1440));
  return { always, week };
}

// The weekday (0 = Monday) and minute of day right now in a time zone (or the device's own)
export function localClock(timeZone, now = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timeZone || undefined, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(now);
    const get = type => parts.find(p => p.type === type)?.value;
    const day = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(get('weekday'));
    return { day, minute: Number(get('hour')) % 24 * 60 + Number(get('minute')) };
  } catch (e) {
    return localClock(null, now);
  }
}

// true / false, or null when the hours are missing or not understood
export function isOpenAt(schedule, clock) {
  if (!schedule) return null;
  if (schedule.always) return true;
  const { day, minute } = clock;
  if (schedule.week[day].some(([s, e]) => minute >= s && minute < e)) return true;
  const prev = (day + 6) % 7;
  return schedule.week[prev].some(([, e]) => e > 1440 && minute < e - 1440);
}
