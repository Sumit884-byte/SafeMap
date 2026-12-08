/**
 * Built-in safety assistant. It works offline and never makes anything up: every answer is assembled from
 * SafeMap's own guides, the emergency-number records (with their source and verification status) and
 * checklist templates. It says so when it has nothing, and it never rates a place as safe or unsafe.
 *
 * answerQuestion(question, ctx) -> { sections, actions, urgent, matchedGuides, kind }
 *   ctx = { country, trip, lookupEmergency(code), countryName(code) }
 */
import { GUIDES, getGuide } from '../content/guides.js';
import { buildChecklist, TRIP_QUESTIONS } from '../content/checklists.js';
import { COUNTRIES } from '../countries.js';

const STOP = new Set('a an the i me my we our you your is are was were am be been do does did to of in on at for with and or but if it its this that these those what how when where who why can could should would will shall please tell about need want get have has had there here from into out up down any some as by not no so than then too very just really help'.split(' '));

const SYNONYMS = {
  stalked: 'followed', following: 'followed', follow: 'followed', tailing: 'followed', creep: 'followed',
  mugged: 'threat', robbed: 'threat', robbery: 'threat', attacked: 'threat', attack: 'threat', assaulted: 'threat', assault: 'threat', threatened: 'threat', threat: 'threat', harassed: 'harassment',
  lost: 'lost', stranded: 'lost', directions: 'lost',
  stolen: 'stolen', theft: 'stolen', pickpocket: 'stolen',
  passport: 'passport', visa: 'passport',
  hurt: 'injury', injured: 'injury', bleeding: 'bleeding', unconscious: 'unconscious', sick: 'ill', ill: 'ill', faint: 'ill',
  quake: 'earthquake', flooding: 'flood', hurricane: 'storm', cyclone: 'storm', typhoon: 'storm', tsunami: 'tsunami', wildfire: 'wildfire',
  airbnb: 'accommodation', hotel: 'accommodation', hostel: 'accommodation', lodging: 'accommodation',
  uber: 'taxi', cab: 'taxi', rideshare: 'taxi', metro: 'transport', subway: 'transport', bus: 'transport', train: 'transport',
  dark: 'night', evening: 'night', midnight: 'night',
  scammed: 'scam', fraud: 'scam', phishing: 'scam', conned: 'scam',
  hacked: 'digital', password: 'digital', privacy: 'digital', wifi: 'digital',
  cancelled: 'disruption', canceled: 'disruption', delayed: 'disruption', delay: 'disruption', strike: 'disruption'
};

const ALIASES = { uk: 'GB', 'united kingdom': 'GB', england: 'GB', scotland: 'GB', wales: 'GB', usa: 'US', america: 'US', 'united states': 'US', uae: 'AE', emirates: 'AE', korea: 'KR', 'south korea': 'KR', russia: 'RU', vietnam: 'VN', 'czech republic': 'CZ', holland: 'NL' };

export function tokenize(text) {
  return String(text).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/)
    .filter(w => w && !STOP.has(w))
    .map(w => SYNONYMS[w] || SYNONYMS[stem(w)] || stem(w));
}

function stem(w) {
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith('ed')) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('es')) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s')) return w.slice(0, -1);
  return w;
}

// ----- Retrieval over guides -----
const index = GUIDES.map(g => ({
  guide: g,
  title: new Set(tokenize(g.title)),
  tags: new Set(g.tags.flatMap(tokenize)),
  body: new Set(tokenize([g.summary, ...g.immediate, ...g.steps, ...g.avoid, ...g.emergency].join(' ')))
}));

export function searchGuides(question, limit = 3) {
  const q = tokenize(question);
  if (!q.length) return [];
  return index
    .map(({ guide, title, tags, body }) => {
      let score = 0;
      for (const w of q) {
        if (title.has(w)) score += 5;
        if (tags.has(w)) score += 4;
        if (body.has(w)) score += 1;
      }
      return { guide, score };
    })
    .filter(r => r.score >= 4)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

// ----- Country detection -----
let nameMap = null;
function countryNames() {
  if (nameMap) return nameMap;
  nameMap = new Map(Object.entries(ALIASES));
  try {
    const dn = new Intl.DisplayNames(['en'], { type: 'region' });
    for (const code of Object.keys(COUNTRIES)) {
      const name = dn.of(code);
      if (name && name !== code) nameMap.set(name.toLowerCase(), code);
    }
  } catch { /* names unavailable: aliases only */ }
  return nameMap;
}

export function detectCountry(text) {
  const lower = ` ${String(text).toLowerCase().replace(/[^\p{L}\s]/gu, ' ')} `;
  let best = null;
  for (const [name, code] of countryNames()) {
    if (lower.includes(` ${name} `) && (!best || name.length > best.name.length)) best = { name, code };
  }
  return best ? best.code : null;
}

const URGENT_RE = /\b(right now|happening now|being (followed|attacked|chased|threatened)|attacking me|someone is (following|chasing|attacking)|can'?t breathe|not breathing|unconscious|bleeding (heavily|badly)|heart attack|chest pain|overdose|kidnap|trapped|weapon|gun|knife|raped|assault(ed)? me|in danger)\b/i;

const isEmergencyNumberQuestion = (q) => /\b(emergency|police|ambulance|fire|helpline|hotline)\b.*\b(number|phone|call|dial|contact)\b|\b(number|dial|call)\b.*\b(police|ambulance|emergency|fire|helpline)\b|\bwhat('?s| is) the (emergency|police)\b|\b911\b|\b112\b|\b999\b/i.test(q);
const isChecklistQuestion = (q) => /\b(checklist|check list|pack|packing|prepare|preparing|preparation|before (my|the|a) (trip|journey|travel)|what (should|do) i (bring|take))\b/i.test(q);
const isPlaceSafetyQuestion = (q) => /\b(is|are)\b.*\b(safe|dangerous|unsafe|risky)\b/i.test(q) && !/\bsafe (to|for) (drink|eat|swim)/i.test(q);
const isLiveQuestion = (q) => /\b(today|tonight|right now|currently|latest|recent|news|live|current)\b.*\b(incident|crime|attack|protest|situation|safety|alert|warning|risk)\b|\b(incidents?|crime|protests?|alerts?|warnings?)\b.*\b(today|tonight|now|currently|latest|recent)\b/i.test(q);

function emergencySection(code, ctx) {
  const info = ctx.lookupEmergency(code);
  const name = ctx.countryName(code) || code;
  if (info.missing) {
    return {
      kind: 'fact', title: `Emergency numbers: ${name}`,
      items: [`SafeMap has no verified number for ${name}. Many mobile networks connect 112 or 911 to local emergency services, but this is not guaranteed. Check with your accommodation, your government's travel advice or the local police website.`],
      level: 'unknown'
    };
  }
  return {
    kind: 'fact', title: `Emergency numbers: ${name}`, numbers: info.entries, level: info.entries.every(e => e.level === 'official') ? 'official' : 'compiled',
    items: [info.entries.some(e => e.level !== 'official')
      ? 'These numbers come from public lists and have not been confirmed against an official source with a date. Confirm locally if you can.'
      : 'Confirmed against the sources shown.']
  };
}

const DISCLAIMER = 'SafeMap cannot call emergency services or alert anyone for you. If you are in immediate danger, call your local emergency number now.';

export function answerQuestion(question, ctx) {
  const q = String(question || '').trim();
  const res = { sections: [], actions: [], urgent: false, matchedGuides: [], kind: 'guide', disclaimer: true };
  if (!q) return { ...res, kind: 'empty', sections: [{ kind: 'note', title: 'Ask a question', items: ['Try: "I think I am being followed", "emergency number in Spain", or "make a checklist for a solo trip abroad".'] }] };

  const country = detectCountry(q) || ctx.country || null;

  if (URGENT_RE.test(q)) {
    res.urgent = true;
    const num = country ? ctx.lookupEmergency(country).entries.find(e => e.kind === 'emergency' || e.kind.startsWith('police')) : null;
    res.sections.push({
      kind: 'alert', title: 'If you are in danger right now',
      items: [num ? `Call ${num.number} (${ctx.countryName(country)}) now. Tell them where you are first.` : 'Call your local emergency number now. If you are not sure of it, try 112 or 911: many networks connect them to local emergency services.',
        'Move towards people and light. Do not wait to be certain.', DISCLAIMER]
    });
  }

  // 1. Emergency numbers
  if (isEmergencyNumberQuestion(q) && (country || ctx.country)) {
    res.kind = 'emergency';
    res.sections.push(emergencySection(country || ctx.country, ctx));
    res.actions.push({ label: 'Open Emergency Center', hash: '#/emergency' });
    return res;
  }
  if (isEmergencyNumberQuestion(q)) {
    res.kind = 'emergency';
    res.sections.push({ kind: 'note', title: 'Which country?', items: ['Tell me the country (for example "emergency number in Spain") or choose your country in the Emergency Center.'] });
    res.actions.push({ label: 'Open Emergency Center', hash: '#/emergency' });
    return res;
  }

  // 2. Checklist
  if (isChecklistQuestion(q)) {
    res.kind = 'checklist';
    const lower = q.toLowerCase();
    const opts = {
      international: /\b(abroad|international|overseas|foreign|another country|visa)\b/.test(lower) || (ctx.trip?.international ?? false) || (detectCountry(q) && detectCountry(q) !== ctx.country),
      solo: /\b(solo|alone|by myself|on my own)\b/.test(lower) || !!ctx.trip?.solo,
      nightArrival: /\b(night|late|after dark|midnight|red.?eye)\b/.test(lower) || !!ctx.trip?.nightArrival,
      medication: /\b(medic|medicine|prescription|condition|insulin)\b/.test(lower) || !!ctx.trip?.medication,
      driving: /\b(driv|rental car|rent a car|road trip)\b/.test(lower) || !!ctx.trip?.driving,
      children: /\b(kid|child|children|baby|family)\b/.test(lower) || !!ctx.trip?.children
    };
    const items = buildChecklist(opts);
    const active = TRIP_QUESTIONS.filter(x => opts[x.key]).map(x => x.label.toLowerCase());
    res.sections.push({
      kind: 'guidance', title: 'Your checklist', level: 'guidance',
      items: [active.length ? `Built for a trip where you are: ${active.join('; ')}.` : 'A general checklist. Say if you are travelling solo, abroad, at night, with medication, driving or with children and I will add items.'],
      checklist: items
    });
    res.actions.push({ label: 'Save as a trip plan', action: 'saveChecklist', payload: opts });
    return res;
  }

  // 3. Questions about the safety of a place
  if (isPlaceSafetyQuestion(q) && !URGENT_RE.test(q)) {
    res.kind = 'place';
    res.sections.push({
      kind: 'note', title: 'I can\'t rate how safe a place is',
      items: ['SafeMap has no reliable way to score a city, neighbourhood or route, and a score would give false confidence.',
        'What it can show: emergency numbers, nearby hospitals and police stations and street lighting recorded in OpenStreetMap on the Map page, official police crime data where a city publishes it, and community reports (which are unverified unless marked reviewed).',
        'For official advice about a country, check your own government\'s travel advisory page.']
    });
    const named = detectCountry(q); // only a country the user actually named, never a guess from their own location
    const wps = named && COUNTRIES[named]?.wps;
    if (wps?.feelSafeAtNight != null) {
      res.sections.push({
        kind: 'fact', level: 'official', title: `Survey data: ${ctx.countryName(named)}`,
        items: [`In the WPS Index 2025 (Gallup data), ${Math.round(wps.feelSafeAtNight)}% of women in this country say they feel safe walking alone at night${(wps.imputed || []).includes('feelSafeAtNight') ? ' (this value is estimated from regional averages, not surveyed)' : ''}. This is a national survey result, not a measure of any particular place.`]
      });
    }
    res.actions.push({ label: 'Open the map', hash: '#/map' });
    return res;
  }

  // 4. Live information
  if (isLiveQuestion(q)) {
    res.kind = 'live';
    res.sections.push({
      kind: 'note', title: 'No live safety information',
      items: ['SafeMap does not have live incident, crime or news feeds, so I can\'t tell you what is happening right now.', 'For current conditions use local news, your government\'s travel advice and your accommodation or local contacts.', 'Community reports on the Reports page are submitted by people and may be unverified or old. Check the date on each one.']
    });
    res.actions.push({ label: 'Open Reports', hash: '#/reports' });
    return res;
  }

  // 5. Guide retrieval
  const hits = searchGuides(q);
  if (hits.length) {
    const top = hits[0].guide;
    res.matchedGuides = hits.map(h => h.guide.id);
    res.sections.push({ kind: 'guidance', level: 'guidance', title: top.title, items: top.immediate, heading: 'Immediate priorities' });
    res.sections.push({ kind: 'guidance', level: 'guidance', title: 'Next steps', items: top.steps.slice(0, 4) });
    res.sections.push({ kind: 'guidance', level: 'guidance', title: 'Call emergency services if', items: top.emergency });
    if (country || ctx.country) res.sections.push(emergencySection(country || ctx.country, ctx));
    res.actions.push({ label: `Read the full guide: ${top.title}`, hash: `#/guides/${top.id}` });
    for (const h of hits.slice(1)) res.actions.push({ label: `Related: ${h.guide.title}`, hash: `#/guides/${h.guide.id}` });
    return res;
  }

  // 6. Nothing matched
  res.kind = 'none';
  res.sections.push({
    kind: 'note', title: 'I don\'t have a guide for that',
    items: ['I can answer from SafeMap\'s guides (getting lost, being followed, threats, medical emergencies, natural disasters, scams and more), look up emergency numbers by country, and build a travel checklist.', 'I would rather say I don\'t know than guess. Try rephrasing, or browse the guides.']
  });
  res.actions.push({ label: 'Browse safety guides', hash: '#/guides' });
  return res;
}

// Reference snippets for the optional generative assistant on the server
export function retrieveSources(question, ctx) {
  const out = [];
  for (const { guide } of searchGuides(question, 2)) {
    out.push({ kind: 'guide (general guidance)', title: guide.title, text: `${guide.summary} Immediate: ${guide.immediate.join(' ')} Steps: ${guide.steps.slice(0, 4).join(' ')} Call emergency services if: ${guide.emergency.join(' ')}`.slice(0, 1200) });
  }
  const code = detectCountry(question) || ctx.country;
  if (code) {
    const info = ctx.lookupEmergency(code);
    out.push({
      kind: 'emergency numbers', title: `Emergency numbers: ${ctx.countryName(code)}`,
      text: info.missing ? 'No number on file.' : info.entries.map(e => `${e.number} (${e.kind}${e.label ? `, ${e.label}` : ''}; ${e.level === 'official' ? 'official source' : 'unverified list'})`).join('; ')
    });
  }
  return out;
}

export { getGuide };
