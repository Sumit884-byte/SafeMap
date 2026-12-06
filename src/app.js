/**
 * SafeMap - Main Application Controller
 * Global core: country-aware emergency numbers, SOS alarm and location sharing, nearby police and
 * hospitals (OpenStreetMap), worldwide place search, community reports, multi-language UI.
 * India in depth: NCRB "Crime in India" and MHA Safe City data, commute routes and city comparison.
 */

import { SafeMapManager, REPORTS_STORAGE_KEY, tierLabel } from './map.js';
import {
  NATIONAL_STATS,
  METRO_CITIES_DATA,
  ALL_STATES_DATA,
  ROAD_VULNERABILITY_HOTSPOTS,
  SAFETY_INFRASTRUCTURE,
  DARK_SPOTS_AUDIT,
  POPULAR_COMMUTE_ROUTES,
  HELPLINES_DATA
} from './data.js';
import {
  COUNTRIES, GLOBAL_META, getCountry, primaryNumber, womenNumber, guessCountry, helplineDirectoryUrl
} from './countries.js';
import {
  LANGUAGES, LANGUAGE_EVENT, t, fmtNum, countryName, detectLanguage, setLanguage, getLanguage
} from './i18n.js';
import {
  searchPlaces, reverseCountry, reverseInfo, fetchNearbyHelp, fetchLighting, fetchStreetAudit, fetchCrime, crimeProviderFor, loadWorldGeo,
  directionsUrl, escapeHtml
} from './services.js';
import { parseOpeningHours, localClock, isOpenAt } from './openingHours.js';

const COUNTRY_STORAGE_KEY = 'safemap_country';
const NEARBY_RADIUS_M = 5000;
const AUDIT_RADIUS_M = 800;

// Straight-line distance in metres
const distanceM = (a, b) => {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
};
const fmtDistance = (m) => m < 1000
  ? t('unit.m', { n: fmtNum(Math.round(m / 10) * 10) })
  : t('unit.km', { n: fmtNum(m / 1000, { maximumFractionDigits: 1 }) });

const SEARCH_KIND_KEYS = {
  metro: 'search.kind.city',
  state: 'search.kind.state',
  hotspot: 'search.kind.road',
  infrastructure: 'search.kind.police',
  darkspot: 'search.kind.darkspot',
  place: 'search.kind.place'
};

const telHref = (number) => `tel:${String(number).replace(/[^\d+#*]/g, '')}`;

// 'ambulance+fire' -> 'Ambulance / Fire'
const kindLabel = (kind) => kind.split('+').map(k => t(`kind.${k}`)).join(' / ');

// World median of "feel safe walking alone at night", for context on each country card
const WORLD_SAFE_MEDIAN = (() => {
  const v = Object.values(COUNTRIES).map(c => c.wps?.feelSafeAtNight).filter(x => x != null).sort((a, b) => a - b);
  return v.length ? v[Math.floor(v.length / 2)] : null;
})();
const RANKED_TOTAL = Object.values(COUNTRIES).filter(c => c.wps?.rank).length;

class SafeMapApp {
  constructor() {
    this.mapManager = null;
    this.selectedEntity = null;
    this.audioContext = null;
    this.sirenOscillator = null;
    this.isSirenPlaying = false;
    this.userCurrentCoords = null; // set only once the browser reports a real position
    this.locationAccuracy = null;
    this.analyticsTab = 'metros';
    this.analyticsSort = 'safety-desc';
    this.country = null;           // ISO code that drives SOS numbers; null = unknown / other
    this.exploringIndia = false;   // viewing India's detailed data from another country
    this.reportCoords = null;
    this.searchAbort = null;
    this.searchTimer = null;
    this.currentRoute = null;
  }

  init() {
    // 1. Language first, so everything renders translated
    setLanguage(detectLanguage(), { persist: false });

    // 2. Country: saved choice, else a guess from time zone / browser locale
    const saved = localStorage.getItem(COUNTRY_STORAGE_KEY);
    this.country = saved !== null ? (saved || null) : guessCountry();

    // 3. Map
    this.mapManager = new SafeMapManager('map', (entity) => this.displayEntityDetails(entity), () => this.getMapInsets());
    this.mapManager.init(this.country);

    // 4. DOM events
    this.setupLanguageSelect();
    this.setupCountrySelects();
    this.setupHeaderActions();
    this.setupSearchAndFilter();
    this.setupCountryActions();
    this.setupCityJumpButtons();
    this.setupMapThemeControls();
    this.setupEmergencySOSModal();
    this.setupReportModal();
    this.setupRouteInspectorModal();
    this.setupAnalyticsModal();

    this.renderCountry();
    this.renderIndiaOverview();
    this.updateNightVigilanceStatus();

    window.addEventListener(LANGUAGE_EVENT, () => this.onLanguageChange());

    // World safety-index map (country outlines load in the background)
    loadWorldGeo()
      .then(geo => this.mapManager.renderWorldIndex(geo, COUNTRIES, (code) => this.showCountryDetails(code)))
      .catch(() => { /* map still works without the outlines */ });

    // Query parameters: ?modal=sos|route|analytics|report, ?city=<india metro id>, ?country=<ISO>
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('country')) {
      const code = urlParams.get('country').toUpperCase();
      this.setCountry(COUNTRIES[code] ? code : null);
    }
    if (urlParams.has('modal')) {
      const m = urlParams.get('modal');
      if (m === 'sos') this.openSOS();
      else if (m === 'route') this.openModal('routeInspectorModal');
      else if (m === 'analytics') { this.openModal('analyticsModal'); this.renderAnalyticsTable(); }
      else if (m === 'report') this.openReport();
    }
    if (urlParams.has('city')) {
      const metro = METRO_CITIES_DATA.find(m => m.id === urlParams.get('city'));
      if (metro) {
        this.displayEntityDetails({ type: 'metro', data: metro });
        this.mapManager.flyToEntity(metro.lat, metro.lng, 11);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Language
  // ---------------------------------------------------------------------------
  setupLanguageSelect() {
    const select = document.getElementById('languageSelect');
    if (!select) return;
    select.innerHTML = LANGUAGES.map(l => `<option value="${l.code}">${l.name}</option>`).join('');
    select.value = getLanguage();
    select.addEventListener('change', (e) => setLanguage(e.target.value));
  }

  onLanguageChange() {
    const select = document.getElementById('languageSelect');
    if (select) select.value = getLanguage();
    this.populateCountrySelects();
    this.renderCountry();
    this.renderIndiaOverview();
    this.renderHelplines();
    this.updateNightVigilanceStatus();
    this.populateRouteSelect();
    this.renderComparison();
    this.renderAnalyticsTable(document.getElementById('tableFilterInput')?.value.toLowerCase() || '');
    this.mapManager.renderAll();
    this.updateSirenButton();
    if (this.userCurrentCoords) this.renderGpsDisplay();
    this.renderReportLocation();
    if (this.selectedEntity && document.getElementById('activeEntityView').style.display !== 'none') {
      this.displayEntityDetails(this.selectedEntity);
    }
  }

  // ---------------------------------------------------------------------------
  // Country
  // ---------------------------------------------------------------------------
  setupCountrySelects() {
    this.populateCountrySelects();
    ['countrySelect', 'sosCountrySelect'].forEach(id => {
      const sel = document.getElementById(id);
      if (sel) sel.addEventListener('change', (e) => this.setCountry(e.target.value || null, { fly: id === 'countrySelect' }));
    });
  }

  populateCountrySelects() {
    const codes = Object.keys(COUNTRIES).sort((a, b) => countryName(a).localeCompare(countryName(b), getLanguage()));
    const options = codes.map(c => `<option value="${c}">${escapeHtml(countryName(c))}</option>`).join('')
      + `<option value="">${t('country.other')}</option>`;
    ['countrySelect', 'sosCountrySelect'].forEach(id => {
      const sel = document.getElementById(id);
      if (!sel) return;
      sel.innerHTML = options;
      sel.value = this.country || '';
    });
  }

  setCountry(code, { fly = true, persist = true } = {}) {
    this.country = code && COUNTRIES[code] ? code : null;
    if (persist) localStorage.setItem(COUNTRY_STORAGE_KEY, this.country || '');
    if (this.country === 'IN') this.exploringIndia = false;
    this.renderCountry();
    this.renderHelplines();
    if (fly) this.mapManager.showCountry(this.country);
  }

  // Country from a real position; switches SOS numbers to where the user actually is
  async syncCountryFromPosition(lat, lng) {
    try {
      const detected = await reverseCountry(lat, lng);
      if (!detected || detected === this.country) return;
      this.setCountry(COUNTRIES[detected] ? detected : null, { fly: false });
      this.showToast(t('country.switched', { country: countryName(detected) }));
    } catch (e) {
      // Offline or blocked: keep the current country
    }
  }

  isIndiaVisible() {
    return this.country === 'IN' || this.exploringIndia;
  }

  renderCountry() {
    const code = this.country;
    const country = getCountry(code);

    const nameLabel = document.getElementById('countryNameLabel');
    if (nameLabel) nameLabel.textContent = code ? countryName(code) : t('country.other');

    ['countrySelect', 'sosCountrySelect'].forEach(id => {
      const sel = document.getElementById(id);
      if (sel) sel.value = code || '';
    });

    const numbersEl = document.getElementById('countryNumbers');
    if (numbersEl) numbersEl.innerHTML = this.renderNumberChips(country.numbers);

    const note = this.numbersNote(country);
    ['countryNumbersNote', 'sosNumbersNote'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = note;
    });

    const profile = document.getElementById('countryProfile');
    if (profile) profile.innerHTML = code ? this.renderWpsProfile(code) : '';

    const sosLabel = document.getElementById('sosBtnLabel');
    if (sosLabel) sosLabel.textContent = `SOS ${primaryNumber(code)}`;

    // India's detailed sections
    const indiaVisible = this.isIndiaVisible();
    document.body.classList.toggle('india-visible', indiaVisible);
    const teaser = document.getElementById('btnExploreIndia');
    if (teaser) teaser.style.display = indiaVisible ? 'none' : '';
    const deep = document.getElementById('indiaDeepSection');
    if (deep) deep.style.display = indiaVisible ? '' : 'none';

    const legal = document.getElementById('indiaLegalRights');
    const tips = document.getElementById('generalSafetyTips');
    if (legal) legal.style.display = code === 'IN' ? '' : 'none';
    if (tips) tips.style.display = code === 'IN' ? 'none' : '';
  }

  // Source note under a country's numbers, with a link to a vetted helpline directory for that country
  numbersNote(country, code = this.country) {
    const base = country.fallback
      ? t('country.fallbackNote')
      : (country.source === 'wikipedia' ? t('country.wikiNote') : t('country.verifyNote'));
    const link = `<a href="${helplineDirectoryUrl(code)}" target="_blank" rel="noopener">${t('country.moreHelplines')}</a>`;
    return `${escapeHtml(base)} ${link}`;
  }

  // Women's safety indicators from the WPS Index 2025
  renderWpsProfile(code) {
    const wps = COUNTRIES[code]?.wps;
    if (!wps) return `<div class="wps-card"><div class="card-heading">${t('wps.title')}</div><p class="numbers-note">${t('wps.noData')}</p></div>`;
    const est = (field) => (wps.imputed || []).includes(field) ? ` <span class="wps-est" title="${t('wps.estimatedHint')}">${t('wps.estimated')}</span>` : '';
    const row = (field, label, value) => wps[field] == null ? '' : `
      <div class="criteria-row">
        <span class="criteria-label">${label}</span>
        <span class="criteria-val">${value}${est(field)}</span>
      </div>`;
    const safe = wps.feelSafeAtNight;
    const color = safe >= 80 ? 'var(--status-safe)' : safe >= 65 ? '#84cc16' : safe >= 50 ? 'var(--status-warn)' : 'var(--status-danger)';
    return `
      <div class="wps-card">
        <div class="svi-header">
          <span class="card-heading">${t('wps.title')}</span>
          <span class="report-year">${wps.rank ? t('wps.rank', { rank: fmtNum(wps.rank), total: fmtNum(RANKED_TOTAL) }) : t('wps.unranked')}</span>
        </div>
        ${safe != null ? `
          <div class="wps-headline">
            <span class="wps-big" style="color:${color}">${fmtNum(Math.round(safe))}%</span>
            <span class="wps-big-label">${t('wps.feelSafe')}${est('feelSafeAtNight')}</span>
          </div>
          <div class="svi-bar-container"><div class="svi-bar-fill" style="width:${Math.min(100, safe)}%; background:${color};"></div></div>
          ${WORLD_SAFE_MEDIAN != null ? `<div class="numbers-note">${t('wps.worldMedian', { pct: fmtNum(Math.round(WORLD_SAFE_MEDIAN)) })}</div>` : ''}
        ` : ''}
        <div class="svi-criteria-list">
          ${row('partnerViolence', t('wps.partnerViolence'), `${fmtNum(wps.partnerViolence)}%`)}
          ${row('legalEquality', t('wps.legalEquality'), `${fmtNum(Math.round(wps.legalEquality))}/100`)}
          ${row('justiceAccess', t('wps.justiceAccess'), `${fmtNum(wps.justiceAccess, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}/4`)}
          ${row('parliament', t('wps.parliament'), `${fmtNum(wps.parliament)}%`)}
          ${row('maternalMortality', t('wps.maternalMortality'), fmtNum(Math.round(wps.maternalMortality)))}
          ${row('politicalViolence', t('wps.politicalViolence'), fmtNum(wps.politicalViolence, { maximumFractionDigits: 2 }))}
        </div>
        <p class="numbers-note">${t('wps.source')} <a href="${GLOBAL_META.wpsUrl}" target="_blank" rel="noopener">WPS Index 2025</a></p>
      </div>
    `;
  }

  // Country picked on the world map
  showCountryDetails(code) {
    this.displayEntityDetails({ type: 'country', data: { code } });
    this.mapManager.showCountry(code);
  }

  renderNumberChips(numbers) {
    return numbers.map(n => `
      <a class="emergency-number ${n.kind.split('+')[0]}" href="${telHref(n.number)}">
        <span class="en-num">${escapeHtml(n.number)}</span>
        <span class="en-kind">${kindLabel(n.kind)}</span>
        ${n.label ? `<span class="en-label">${escapeHtml(n.label)}</span>` : ''}
      </a>
    `).join('');
  }

  renderIndiaOverview() {
    const set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    set('ovCrimeRate', `${fmtNum(NATIONAL_STATS.nationalCrimeRate)} <small>${t('unit.perLakh')}</small>`);
    set('ovAssault', fmtNum(NATIONAL_STATS.section354Cases));
    set('ovStalking', fmtNum(NATIONAL_STATS.section354DCases));
    set('ovChargesheet', `${fmtNum(NATIONAL_STATS.chargesheetingRate)}%`);
  }

  setupCountryActions() {
    document.getElementById('btnLocateMe')?.addEventListener('click', () => this.locateMe());
    document.getElementById('btnNearbyHelp')?.addEventListener('click', () => this.findNearbyHelp());
    document.getElementById('btnLighting')?.addEventListener('click', () => this.showLighting());
    document.getElementById('btnCrime')?.addEventListener('click', () => this.showCrime());
    document.getElementById('btnAudit')?.addEventListener('click', () => this.showAudit());
    document.getElementById('btnReportSpot')?.addEventListener('click', () => this.openReport());
    document.getElementById('btnExploreIndia')?.addEventListener('click', () => {
      this.exploringIndia = true;
      this.renderCountry();
      this.mapManager.showCountry('IN');
    });
  }

  // ---------------------------------------------------------------------------
  // Location
  // ---------------------------------------------------------------------------
  getPosition() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('unsupported'));
        return;
      }
      navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 });
    });
  }

  rememberPosition(pos) {
    this.userCurrentCoords = {
      lat: parseFloat(pos.coords.latitude.toFixed(5)),
      lng: parseFloat(pos.coords.longitude.toFixed(5))
    };
    this.locationAccuracy = Math.round(pos.coords.accuracy);
    this.mapManager.showUserLocation(this.userCurrentCoords.lat, this.userCurrentCoords.lng, this.locationAccuracy);
    return this.userCurrentCoords;
  }

  async locateMe() {
    this.showToast(t('location.finding'));
    try {
      const pos = await this.getPosition();
      const { lat, lng } = this.rememberPosition(pos);
      this.mapManager.flyToEntity(lat, lng, 15);
      this.syncCountryFromPosition(lat, lng);
    } catch (e) {
      this.showToast(t('location.unavailable'));
    }
  }

  // Where to look: the map centre when zoomed in on an area, else the user's position
  async pickPoint(minZoom) {
    const map = this.mapManager.map;
    if (map.getZoom() >= minZoom) {
      const c = map.getCenter();
      return { lat: c.lat, lng: c.lng };
    }
    if (this.userCurrentCoords) return this.userCurrentCoords;
    try {
      return this.rememberPosition(await this.getPosition());
    } catch (e) {
      this.showToast(t('nearby.needLocation'));
      return null;
    }
  }

  // Street lighting (OpenStreetMap) within 1.2 km
  async showLighting(at) {
    const point = at || await this.pickPoint(13);
    if (!point) return;
    this.showToast(t('lighting.loading'));
    try {
      const data = await fetchLighting(point.lat, point.lng, 1200);
      this.mapManager.renderLighting(data);
      this.mapManager.toggleLayer('lighting', true);
      this.mapManager.flyToEntity(point.lat, point.lng, 15);
      const lit = data.ways.filter(w => w.lit !== 'no').length;
      const unlit = data.ways.length - lit;
      this.showToast(data.ways.length || data.lamps
        ? t('lighting.summary', { lit: fmtNum(lit), unlit: fmtNum(unlit), lamps: fmtNum(data.lamps) })
        : t('lighting.none'));
    } catch (e) {
      this.showToast(t('nearby.error'));
    }
  }

  // Street safety audit within 800 m: open places, CCTV, transit, underpasses, paths, plus lighting
  async showAudit(at) {
    const point = at || await this.pickPoint(13);
    if (!point) return;
    this.showToast(t('audit.loading'));
    const [audit, lighting, info] = await Promise.allSettled([
      fetchStreetAudit(point.lat, point.lng, AUDIT_RADIUS_M),
      fetchLighting(point.lat, point.lng, AUDIT_RADIUS_M),
      reverseInfo(point.lat, point.lng)
    ]);
    if (audit.status !== 'fulfilled') {
      this.showToast(t('audit.error'));
      return;
    }
    // Opening hours are judged by the clock where the place is, not where the phone is
    const timeZone = info.status === 'fulfilled' ? info.value.timeZone : null;
    const clock = localClock(timeZone);
    audit.value.points.forEach(pt => {
      const schedule = parseOpeningHours(pt.openingHours);
      pt.open = isOpenAt(schedule, clock);
      pt.always = !!schedule?.always;
      pt.distance = distanceM(point, pt);
    });
    const data = { ...audit.value, lat: point.lat, lng: point.lng, timeZone };
    this.mapManager.renderAudit(data);
    this.mapManager.toggleLayer('audit', true);
    if (lighting.status === 'fulfilled') {
      this.mapManager.renderLighting(lighting.value);
      this.mapManager.toggleLayer('lighting', true);
    }
    this.mapManager.flyToEntity(point.lat, point.lng, 15);
    this.displayEntityDetails({
      type: 'audit',
      data: { ...data, lighting: lighting.status === 'fulfilled' ? lighting.value : null }
    });
  }

  renderAudit(a) {
    const PLACES = ['police', 'hospital', 'pharmacy', 'fuel', 'shop'];
    const count = (fn) => a.points.filter(fn).length;
    const places = a.points.filter(p => PLACES.includes(p.kind) || p.kind === 'food');
    const openHelp = count(p => PLACES.includes(p.kind) && p.open === true);
    const openFood = count(p => p.kind === 'food' && p.open === true);
    const always = count(p => p.always);
    const noHours = places.filter(p => p.open == null).length;
    const nearest = (kind) => a.points.filter(p => p.kind === kind).sort((x, y) => x.distance - y.distance)[0];
    const police = nearest('police');
    const transit = a.points.filter(p => p.kind === 'transit');
    const sheltered = transit.filter(p => p.shelter).length;
    const unlitPaths = a.paths.filter(p => p.lit === 'no').length;
    const lit = a.lighting ? a.lighting.ways.filter(w => w.lit !== 'no').length : 0;
    const unlit = a.lighting ? a.lighting.ways.length - lit : 0;

    const none = `<span class="audit-none">${t('audit.none')}</span>`;
    const num = (n) => n ? fmtNum(n) : none;
    const row = (label, value, tone = '') => `
      <div class="criteria-row">
        <span class="criteria-label">${label}</span>
        <span class="criteria-val ${tone}">${value}</span>
      </div>`;
    const group = (title, rows) => `<div class="audit-group"><div class="audit-group-title">${title}</div>${rows}</div>`;

    let timeLabel = '';
    try {
      timeLabel = new Intl.DateTimeFormat(getLanguage(), { timeZone: a.timeZone || undefined, hour: '2-digit', minute: '2-digit' }).format(new Date());
    } catch (e) { /* unknown zone */ }

    const openList = places.filter(p => p.open === true).sort((x, y) => x.distance - y.distance).slice(0, 5);

    return `
      <div class="entity-top-card">
        <div class="entity-title-row">
          <div>
            <h2 class="entity-title">${t('audit.title')}</h2>
            <span class="entity-subtitle">${t('audit.subtitle', { radius: fmtNum(a.radiusM), time: timeLabel })}</span>
          </div>
        </div>
      </div>

      <div class="wps-card audit-card">
        ${group(t('audit.openNowHeading'), `
          ${row(t('audit.row.openHelp'), num(openHelp), openHelp ? 'good' : '')}
          ${row(t('audit.row.openFood'), num(openFood), openFood ? 'good' : '')}
          ${row(t('audit.row.always'), num(always))}
          ${row(t('audit.row.noHours'), fmtNum(noHours))}
        `)}
        ${group(t('audit.helpHeading'), `
          ${row(t('audit.row.police'), num(count(p => p.kind === 'police')))}
          ${police ? row(t('audit.row.nearestPolice'), fmtDistance(police.distance)) : ''}
          ${row(t('audit.row.hospital'), num(count(p => p.kind === 'hospital')))}
          ${count(p => p.kind === 'phone') ? row(t('audit.row.phone'), fmtNum(count(p => p.kind === 'phone'))) : ''}
        `)}
        ${group(t('audit.streetHeading'), `
          ${a.lighting ? row(t('audit.row.lighting'), `${fmtNum(lit)} / ${fmtNum(unlit)}`, unlit > lit ? 'warn' : '') : row(t('audit.row.lighting'), `<span class="audit-none">${t('audit.lightingFailed')}</span>`)}
          ${a.lighting ? row(t('audit.row.lamps'), num(a.lighting.lamps)) : ''}
          ${row(t('audit.row.cctv'), num(count(p => p.kind === 'cctv')))}
          ${row(t('audit.row.underpass'), num(a.underpasses.length), a.underpasses.length ? 'warn' : '')}
          ${row(t('audit.row.paths'), a.paths.length ? `${fmtNum(a.paths.length)}${unlitPaths ? ` · ${t('audit.unlitCount', { count: fmtNum(unlitPaths) })}` : ''}` : none, unlitPaths ? 'warn' : '')}
        `)}
        ${group(t('audit.transitHeading'), `
          ${row(t('audit.row.transit'), transit.length ? `${fmtNum(transit.length)}${sheltered ? ` · ${t('audit.sheltered', { count: fmtNum(sheltered) })}` : ''}` : none)}
          ${row(t('audit.row.taxi'), num(count(p => p.kind === 'taxi')))}
        `)}
      </div>

      <div class="wps-card">
        <div class="card-heading">${t('audit.nearestOpen')}</div>
        ${openList.length ? `<div class="audit-open-list">${openList.map(p => `
          <a class="audit-open-item" href="${directionsUrl(p.lat, p.lng)}" target="_blank" rel="noopener">
            <span class="audit-open-name">${escapeHtml(p.name || t(`audit.kind.${p.kind}`))}</span>
            <span class="audit-open-meta">${p.name ? `${t(`audit.kind.${p.kind}`)} · ` : ''}${p.always ? `${t('audit.open247')} · ` : ''}${fmtDistance(p.distance)}</span>
          </a>`).join('')}</div>` : `<p class="numbers-note">${t('audit.noneOpen')}</p>`}
      </div>

      <div class="quick-actions-row">
        <button class="btn btn-outline" id="btnAuditNearby">${t('place.nearbyHere')}</button>
        ${crimeProviderFor(a.lat, a.lng) ? `<button class="btn btn-outline" id="btnAuditCrime">${t('actions.crime')}</button>` : ''}
      </div>

      <div class="instruction-guide">${t('audit.note')}</div>
    `;
  }

  // Official reported violent & sexual crime within about 1 km, where open data exists
  async showCrime(at) {
    const point = at || await this.pickPoint(13);
    if (!point) return;
    if (!crimeProviderFor(point.lat, point.lng)) {
      this.showToast(t('crime.notAvailable'));
      return;
    }
    this.showToast(t('crime.loading'));
    try {
      const result = await fetchCrime(point.lat, point.lng);
      this.mapManager.renderCrime(result);
      this.mapManager.toggleLayer('crime', true);
      this.mapManager.flyToEntity(point.lat, point.lng, 15);
      this.showToast(result.incidents.length
        ? t('crime.found', { count: fmtNum(result.incidents.length), source: result.provider.name })
        : t('crime.none', { source: result.provider.name }));
    } catch (e) {
      this.showToast(t('crime.error'));
    }
  }

  // Police stations and hospitals around the user, or around the map centre when zoomed in
  async findNearbyHelp(at) {
    const point = at || await this.pickPoint(11);
    if (!point) return;

    this.showToast(t('nearby.searching'));
    try {
      const places = await fetchNearbyHelp(point.lat, point.lng, NEARBY_RADIUS_M);
      this.mapManager.renderNearbyPlaces(places);
      this.mapManager.toggleLayer('nearby', true);
      if (places.length === 0) {
        this.showToast(t('nearby.none'));
      } else {
        const police = places.filter(p => p.kind === 'police').length;
        this.showToast(t('nearby.found', { police: fmtNum(police), hospitals: fmtNum(places.length - police) }));
        this.mapManager.flyToEntity(point.lat, point.lng, 14);
      }
    } catch (e) {
      this.showToast(t('nearby.error'));
    }
  }

  // ---------------------------------------------------------------------------
  // Header, modals, sidebar
  // ---------------------------------------------------------------------------
  setupHeaderActions() {
    document.getElementById('btnEmergencySOS')?.addEventListener('click', () => this.openSOS());
    document.getElementById('btnEmergencySOSMobile')?.addEventListener('click', () => this.openSOS());
    document.getElementById('btnOpenReport')?.addEventListener('click', () => this.openReport());
    document.getElementById('btnOpenRouteInspector')?.addEventListener('click', () => this.openModal('routeInspectorModal'));
    document.getElementById('btnOpenAnalytics')?.addEventListener('click', () => {
      this.openModal('analyticsModal');
      this.renderAnalyticsTable();
    });

    // Close buttons on all modals
    document.querySelectorAll('.modal-close-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const modal = e.target.closest('.modal-backdrop');
        if (modal) modal.style.display = 'none';
        if (this.isSirenPlaying) this.stopSiren();
      });
    });

    // Close modal on clicking outside card
    document.querySelectorAll('.modal-backdrop').forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          modal.style.display = 'none';
          if (this.isSirenPlaying) this.stopSiren();
        }
      });
    });

    // Escape closes whichever modal is open, or cancels picking a spot
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (this.mapManager.pickCallback) {
        this.cancelPick();
        return;
      }
      document.querySelectorAll('.modal-backdrop').forEach(modal => { modal.style.display = 'none'; });
      if (this.isSirenPlaying) this.stopSiren();
    });

    // Sidebar Toggle & Expand
    document.getElementById('sidebarToggleBtn')?.addEventListener('click', () => this.setSidebarOpen(false));
    document.getElementById('sidebarExpandBtn')?.addEventListener('click', () => this.setSidebarOpen(true));
  }

  // Area of the map hidden behind the control panel: left sidebar on desktop/tablet, bottom sheet on phones
  getMapInsets() {
    const sidebar = document.getElementById('sidebarPanel');
    if (!sidebar || sidebar.classList.contains('collapsed')) return { left: 0, bottom: 0 };
    const rect = sidebar.getBoundingClientRect();
    return window.matchMedia('(max-width: 640px)').matches
      ? { left: 0, bottom: rect.height }
      : { left: rect.right, bottom: 0 };
  }

  setSidebarOpen(isOpen) {
    const sidebar = document.getElementById('sidebarPanel');
    const expandBtn = document.getElementById('sidebarExpandBtn');
    if (sidebar) sidebar.classList.toggle('collapsed', !isOpen);
    if (expandBtn) expandBtn.style.display = isOpen ? 'none' : 'flex';
  }

  openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.style.display = 'flex';
  }

  closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.style.display = 'none';
  }

  // ---------------------------------------------------------------------------
  // Search: India datasets locally + any place worldwide (Photon)
  // ---------------------------------------------------------------------------
  setupSearchAndFilter() {
    const searchInput = document.getElementById('searchInput');
    const dropdown = document.getElementById('searchResultsDropdown');
    const clearBtn = document.getElementById('clearSearchBtn');

    const catalog = [
      ...METRO_CITIES_DATA.map(m => ({ name: m.name, context: m.state, type: 'metro', entity: m, searchStr: `${m.name} ${m.state} metro` })),
      ...ALL_STATES_DATA.map(s => ({ name: s.name, context: 'India', type: 'state', entity: s, searchStr: `${s.name} state india` })),
      ...ROAD_VULNERABILITY_HOTSPOTS.map(h => ({ name: h.name, context: `${h.city}, ${h.state}`, type: 'hotspot', entity: h, searchStr: `${h.name} ${h.city} road corridor hotspot` })),
      ...SAFETY_INFRASTRUCTURE.map(i => ({ name: i.name, context: i.city, type: 'infrastructure', entity: i, searchStr: `${i.name} ${i.city} pink booth police` })),
      ...DARK_SPOTS_AUDIT.map(d => ({ name: d.name, context: d.city, type: 'darkspot', entity: d, searchStr: `${d.name} ${d.city} dark spot light` }))
    ];

    let results = [];

    const renderResults = (loading) => {
      if (results.length === 0) {
        dropdown.innerHTML = `<div class="search-result-empty">${loading ? t('search.searching') : t('search.noMatches')}</div>`;
      } else {
        dropdown.innerHTML = results.map((item, idx) => `
          <div class="search-result-item" data-idx="${idx}">
            <div>
              <div class="search-result-name">${escapeHtml(item.name)}</div>
              <div class="search-result-type">${escapeHtml(item.context)}</div>
            </div>
            <span class="search-result-kind">${t(SEARCH_KIND_KEYS[item.type])}</span>
          </div>
        `).join('') + (loading ? `<div class="search-result-empty">${t('search.searching')}</div>` : '');
      }
      dropdown.style.display = 'block';
    };

    dropdown.addEventListener('click', (e) => {
      const el = e.target.closest('.search-result-item');
      if (!el) return;
      const item = results[Number(el.dataset.idx)];
      if (!item) return;
      dropdown.style.display = 'none';
      searchInput.value = item.name;
      if (item.type === 'place') {
        this.displayEntityDetails({ type: 'searchPlace', data: item });
        if (item.extent) this.mapManager.flyToExtent(item.extent);
        else this.mapManager.flyToEntity(item.lat, item.lng, 14);
      } else {
        this.displayEntityDetails({ type: item.type, data: item.entity });
        this.mapManager.flyToEntity(item.entity.lat, item.entity.lng, item.type === 'state' ? 6 : (item.type === 'metro' ? 11 : 14));
      }
    });

    searchInput?.addEventListener('input', (e) => {
      const query = e.target.value.trim();
      clearTimeout(this.searchTimer);
      if (this.searchAbort) this.searchAbort.abort();

      if (!query) {
        dropdown.style.display = 'none';
        clearBtn.style.display = 'none';
        return;
      }
      clearBtn.style.display = 'block';

      const q = query.toLowerCase();
      const local = catalog.filter(item => item.searchStr.toLowerCase().includes(q)).slice(0, 4);
      results = local;
      const searchRemote = query.length >= 3;
      renderResults(searchRemote);
      if (!searchRemote) return;

      this.searchTimer = setTimeout(async () => {
        const controller = new AbortController();
        this.searchAbort = controller;
        try {
          const places = await searchPlaces(query, getLanguage(), controller.signal);
          results = [...local, ...places.map(p => ({ ...p, type: 'place' }))];
          renderResults(false);
        } catch (err) {
          if (err.name === 'AbortError') return;
          results = local;
          renderResults(false);
        }
      }, 350);
    });

    clearBtn?.addEventListener('click', () => {
      searchInput.value = '';
      clearBtn.style.display = 'none';
      dropdown.style.display = 'none';
      this.resetOverviewToDefault();
    });

    // Filter Chips
    document.querySelectorAll('.filter-chip[data-filter]').forEach(chip => {
      chip.addEventListener('click', (e) => {
        document.querySelectorAll('.filter-chip[data-filter]').forEach(c => c.classList.remove('active'));
        e.currentTarget.classList.add('active');
        this.applyLayerFilter(e.currentTarget.getAttribute('data-filter'));
      });
    });
  }

  applyLayerFilter(filter) {
    const fixed = new Set(['activeRoute', 'userLocation']);
    Object.keys(this.mapManager.layers).forEach(k => {
      if (fixed.has(k)) return;
      if (filter === 'all') {
        this.mapManager.toggleLayer(k, true);
        return;
      }
      const isTarget = (filter === k) || (filter === 'hotspots' && k === 'corridors');
      this.mapManager.toggleLayer(k, isTarget);
    });
  }

  setupCityJumpButtons() {
    document.querySelectorAll('.city-jump-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const metro = METRO_CITIES_DATA.find(m => m.id === e.currentTarget.getAttribute('data-city-id'));
        if (metro) {
          this.displayEntityDetails({ type: 'metro', data: metro });
          this.mapManager.flyToEntity(metro.lat, metro.lng, 11);
        }
      });
    });
  }

  setupMapThemeControls() {
    const buttons = {
      dark: document.getElementById('btnThemeDark'),
      voyager: document.getElementById('btnThemeVoyager'),
      satellite: document.getElementById('btnThemeSatellite')
    };
    Object.entries(buttons).forEach(([theme, btn]) => {
      btn?.addEventListener('click', () => {
        this.mapManager.setTileTheme(theme);
        Object.values(buttons).forEach(b => b?.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    document.getElementById('btnResetView')?.addEventListener('click', () => {
      this.resetOverviewToDefault();
      this.mapManager.showCountry(this.isIndiaVisible() && this.exploringIndia ? 'IN' : this.country);
    });
  }

  resetOverviewToDefault() {
    this.selectedEntity = null;
    document.getElementById('defaultOverviewCard').style.display = 'flex';
    document.getElementById('activeEntityView').style.display = 'none';
  }

  // ---------------------------------------------------------------------------
  // Entity details (sidebar)
  // ---------------------------------------------------------------------------
  displayEntityDetails(entity) {
    const defaultCard = document.getElementById('defaultOverviewCard');
    const activeView = document.getElementById('activeEntityView');

    this.selectedEntity = entity;
    defaultCard.style.display = 'none';
    activeView.style.display = 'flex';
    this.setSidebarOpen(true); // a pin tapped while the panel is hidden should reveal its details

    const india112 = `
      <a class="btn-helpline-action" href="tel:112">${t('action.call', { number: '112' })}</a>
    `;

    if (entity.type === 'metro') {
      const m = entity.data;
      const tierClass = m.riskTier === 'High Vigilance' ? 'danger' : (m.riskTier === 'Moderate Caution' ? 'warning' : 'safe');

      activeView.innerHTML = `
        <div class="entity-top-card">
          <div class="entity-title-row">
            <div>
              <h2 class="entity-title">${m.name}</h2>
              <span class="entity-subtitle">${m.state} · ${t('entity.metroCity')}</span>
            </div>
            <span class="tier-badge ${tierClass}">${tierLabel(m.riskTier)}</span>
          </div>

          <div class="metric-grid-compact" style="margin-top: 8px;">
            <div class="metric-box">
              <span class="metric-label">${t('metric.safetyScore')}</span>
              <span class="metric-value highlight-${tierClass}">${fmtNum(m.safetyScore)}<small>/100</small></span>
              <span class="metric-note">${t('metric.amongMetros')}</span>
            </div>
            <div class="metric-box">
              <span class="metric-label">${t('metric.crimeRate')}</span>
              <span class="metric-value">${fmtNum(m.crimeRate)}<small>${t('unit.perLakh')}</small></span>
              <span class="metric-note">${t('metric.perLakhWomen')}</span>
            </div>
            <div class="metric-box">
              <span class="metric-label">${t('metric.assault')}</span>
              <span class="metric-value">${fmtNum(m.sec354StreetAssault)}</span>
              <span class="metric-note">Sec 354 IPC / BNS 74</span>
            </div>
            <div class="metric-box">
              <span class="metric-label">${t('metric.stalking')}</span>
              <span class="metric-value">${fmtNum(m.sec354DStalking)}</span>
              <span class="metric-note">Sec 354D IPC / BNS 78</span>
            </div>
          </div>
        </div>

        <div class="svi-meter-card">
          <div class="svi-header">
            <span class="svi-title">${t('metric.darkSpotsFixed')}</span>
            <span class="svi-score-badge">${fmtNum(m.darkSpotsRemediatedPct)}%</span>
          </div>
          <div class="svi-bar-container">
            <div class="svi-bar-fill" style="width: ${m.darkSpotsRemediatedPct}%; background: var(--status-safe);"></div>
          </div>
          <div class="svi-criteria-list">
            <div class="criteria-row">
              <span class="criteria-label">${t('metric.avgResponse')}</span>
              <span class="criteria-val">~${fmtNum(m.avgPoliceResponseTimeMin)} ${t('unit.min')}</span>
            </div>
            <div class="criteria-row">
              <span class="criteria-label">${t('metric.pinkBooths')}</span>
              <span class="criteria-val">${fmtNum(m.pinkBoothsActive)}</span>
            </div>
            <div class="criteria-row">
              <span class="criteria-label">${t('metric.darkSpotsSurveyed')}</span>
              <span class="criteria-val">${fmtNum(m.darkSpotsSurveyed)}</span>
            </div>
            <div class="criteria-row">
              <span class="criteria-label">${t('metric.safeCityFunding')}</span>
              <span class="criteria-val">${t('unit.crore', { amount: fmtNum(m.safeCityBudgetCr) })}</span>
            </div>
          </div>
        </div>

        <div class="corridor-risks-card">
          <div class="card-heading">${t('entity.roadsCare')}</div>
          <ul>
            ${m.keyVulnerableCorridors.map(c => `<li>${c}</li>`).join('')}
          </ul>
        </div>

        <div class="safe-alternative-box">
          <div class="safe-alt-title">${t('entity.travelAdvice')}</div>
          <p>${m.recommendedTransitTips}</p>
        </div>

        ${india112}
      `;
    } else if (entity.type === 'hotspot') {
      const h = entity.data;
      const tierClass = h.vulnerabilityGrade === 'High Vigilance' ? 'danger' : 'warning';

      activeView.innerHTML = `
        <div class="entity-top-card">
          <div class="entity-title-row">
            <div>
              <h2 class="entity-title">${h.name}</h2>
              <span class="entity-subtitle">${h.city}, ${h.state} · ${h.roadType}</span>
            </div>
            <span class="tier-badge ${tierClass}">${tierLabel(h.vulnerabilityGrade)}</span>
          </div>

          <div class="metric-grid-compact" style="margin-top: 8px;">
            <div class="metric-box">
              <span class="metric-label">${t('metric.streetLighting')}</span>
              <span class="metric-value">${fmtNum(h.luxLevel)} <small>lux</small></span>
              <span class="metric-note">${t('metric.luxNote')}</span>
            </div>
            <div class="metric-box">
              <span class="metric-label">${t('metric.pastAssault')}</span>
              <span class="metric-value">${fmtNum(h.pastSec354Incidents)}</span>
              <span class="metric-note">Sec 354 IPC / BNS 74</span>
            </div>
          </div>
        </div>

        <div class="corridor-risks-card">
          <div class="card-heading">${t('entity.riskFactors')}</div>
          <ul>
            ${h.primaryRiskFactors.map(r => `<li>${r}</li>`).join('')}
          </ul>
        </div>

        <div class="svi-meter-card">
          <div class="svi-title">${t('entity.policePresence')}</div>
          <p class="card-text">${h.policeSafeguards}</p>
        </div>

        <div class="safe-alternative-box">
          <div class="safe-alt-title">${t('entity.saferAlternative')}</div>
          <p>${h.safeAlternatives}</p>
        </div>

        ${india112}
      `;
    } else if (entity.type === 'state') {
      const s = entity.data;
      const tierClass = s.rate > 100 ? 'danger' : (s.rate > 60 ? 'warning' : 'safe');

      activeView.innerHTML = `
        <div class="entity-top-card">
          <div class="entity-title-row">
            <div>
              <h2 class="entity-title">${s.name}</h2>
              <span class="entity-subtitle">${t('entity.stateNcrb')}</span>
            </div>
            <span class="tier-badge ${tierClass}">${tierLabel(s.tier)}</span>
          </div>

          <div class="metric-grid-compact" style="margin-top: 8px;">
            <div class="metric-box">
              <span class="metric-label">${t('metric.crimeRate')}</span>
              <span class="metric-value highlight-${tierClass}">${fmtNum(s.rate)}<small>${t('unit.perLakh')}</small></span>
              <span class="metric-note">${t('metric.perLakhWomen')}</span>
            </div>
            <div class="metric-box">
              <span class="metric-label">${t('metric.casesRegistered')}</span>
              <span class="metric-value">${fmtNum(s.cases)}</span>
              <span class="metric-note">${t('metric.inTheYear')}</span>
            </div>
            <div class="metric-box">
              <span class="metric-label">${t('metric.assault')}</span>
              <span class="metric-value">${fmtNum(s.sec354)}</span>
              <span class="metric-note">Sec 354 IPC / BNS 74</span>
            </div>
            <div class="metric-box">
              <span class="metric-label">${t('metric.chargesheet')}</span>
              <span class="metric-value">${fmtNum(s.chargesheetPct)}%</span>
              <span class="metric-note">${t('metric.chargesheetNote')}</span>
            </div>
          </div>
        </div>

        <div class="instruction-guide">
          ${t('entity.stateNote', { rate: fmtNum(NATIONAL_STATS.nationalCrimeRate) })}
        </div>

        <a class="btn-helpline-action" href="tel:181">${t('action.call181')}</a>
      `;
    } else if (entity.type === 'infrastructure') {
      const inf = entity.data;
      activeView.innerHTML = `
        <div class="entity-top-card">
          <div class="entity-title-row">
            <div>
              <h2 class="entity-title">${inf.name}</h2>
              <span class="entity-subtitle">${inf.city} · ${inf.type}</span>
            </div>
          </div>
          <p class="card-text">${inf.details}</p>
        </div>

        <div class="svi-meter-card">
          <div class="svi-title">${t('entity.services')}</div>
          <div style="display:flex; flex-wrap:wrap; gap:5px; margin-top:4px;">
            ${inf.features.map(f => `<span class="filter-chip" style="font-size:10px;">${f}</span>`).join('')}
          </div>
          <div class="card-text" style="margin-top:6px;">
            ${t('common.phone')}: <b>${inf.phone}</b>
          </div>
        </div>

        <a class="btn-helpline-action" href="${telHref(inf.phone.split('/')[0].trim())}">${t('action.callStation')}</a>
      `;
    } else if (entity.type === 'darkspot') {
      const d = entity.data;
      activeView.innerHTML = `
        <div class="entity-top-card">
          <div class="entity-title-row">
            <div>
              <h2 class="entity-title">${d.name}</h2>
              <span class="entity-subtitle">${d.city} · ${t('entity.darkSpot')}</span>
            </div>
            <span class="tier-badge danger">${fmtNum(d.lux)} lux</span>
          </div>
          <p class="card-text">${d.issue}</p>
        </div>

        <div class="svi-meter-card">
          <div class="svi-title">${t('entity.repairStatus')}</div>
          <p class="card-text">${d.status}</p>
        </div>

        <div class="instruction-guide">${t('entity.darkSpotNote')}</div>
      `;
    } else if (entity.type === 'place') {
      // Police station or hospital from OpenStreetMap
      const p = entity.data;
      const kindLabel = p.kind === 'police' ? t('legend.police') : t('legend.hospital');
      activeView.innerHTML = `
        <div class="entity-top-card">
          <div class="entity-title-row">
            <div>
              <h2 class="entity-title">${escapeHtml(p.name || kindLabel)}</h2>
              <span class="entity-subtitle">${kindLabel}${p.address ? ` · ${escapeHtml(p.address)}` : ''}</span>
            </div>
            ${p.emergency ? `<span class="tier-badge safe">${t('place.emergencyDept')}</span>` : ''}
          </div>
          ${p.openingHours ? `<p class="card-text">${t('place.hours')}: ${escapeHtml(p.openingHours)}</p>` : ''}
        </div>

        <div class="quick-actions-row">
          ${p.phone ? `<a class="btn btn-outline" href="${telHref(p.phone.split(';')[0])}">${t('action.call', { number: escapeHtml(p.phone.split(';')[0]) })}</a>` : ''}
          <a class="btn btn-outline" href="${directionsUrl(p.lat, p.lng)}" target="_blank" rel="noopener">${t('place.directions')}</a>
        </div>

        <div class="instruction-guide">${t('place.osmNote')}</div>
      `;
    } else if (entity.type === 'audit') {
      const a = entity.data;
      activeView.innerHTML = this.renderAudit(a);
      activeView.querySelector('#btnAuditNearby')?.addEventListener('click', () => this.findNearbyHelp({ lat: a.lat, lng: a.lng }));
      activeView.querySelector('#btnAuditCrime')?.addEventListener('click', () => this.showCrime({ lat: a.lat, lng: a.lng }));
    } else if (entity.type === 'searchPlace') {
      // Any place in the world from search: show that country's numbers and offer nearby help
      const p = entity.data;
      const known = p.countryCode && COUNTRIES[p.countryCode];
      const country = getCountry(known ? p.countryCode : null);
      activeView.innerHTML = `
        <div class="entity-top-card">
          <div class="entity-title-row">
            <div>
              <h2 class="entity-title">${escapeHtml(p.name)}</h2>
              <span class="entity-subtitle">${escapeHtml(p.context)}</span>
            </div>
          </div>
        </div>

        <div class="country-card">
          <div class="card-heading">${t('place.numbersIn', { country: p.countryCode ? escapeHtml(countryName(p.countryCode)) : t('country.other') })}</div>
          <div class="emergency-numbers">${this.renderNumberChips(country.numbers)}</div>
          <p class="numbers-note">${this.numbersNote(country, known ? p.countryCode : null)}</p>
        </div>

        <div class="quick-actions-row">
          <button class="btn btn-outline" id="btnNearbyHere">${t('place.nearbyHere')}</button>
          <button class="btn btn-outline" id="btnAuditHere">${t('actions.audit')}</button>
          <button class="btn btn-outline" id="btnLightingHere">${t('actions.lighting')}</button>
          ${crimeProviderFor(p.lat, p.lng) ? `<button class="btn btn-outline" id="btnCrimeHere">${t('actions.crime')}</button>` : ''}
          ${p.countryCode === 'IN' && !this.isIndiaVisible() ? `<button class="btn btn-outline" id="btnIndiaHere">${t('india.teaserTitle')}</button>` : ''}
        </div>
      `;
      if (known) activeView.insertAdjacentHTML('beforeend', this.renderWpsProfile(p.countryCode));
      activeView.querySelector('#btnNearbyHere')?.addEventListener('click', () => this.findNearbyHelp({ lat: p.lat, lng: p.lng }));
      activeView.querySelector('#btnAuditHere')?.addEventListener('click', () => this.showAudit({ lat: p.lat, lng: p.lng }));
      activeView.querySelector('#btnLightingHere')?.addEventListener('click', () => this.showLighting({ lat: p.lat, lng: p.lng }));
      activeView.querySelector('#btnCrimeHere')?.addEventListener('click', () => this.showCrime({ lat: p.lat, lng: p.lng }));
    } else if (entity.type === 'country') {
      // Country clicked on the world safety map
      const code = entity.data.code;
      const country = getCountry(code);
      activeView.innerHTML = `
        <div class="entity-top-card">
          <div class="entity-title-row">
            <div>
              <h2 class="entity-title">${escapeHtml(countryName(code))}</h2>
              <span class="entity-subtitle">${t('country.profile')}</span>
            </div>
          </div>
        </div>
        <div class="country-card">
          <div class="card-heading">${t('place.numbersIn', { country: escapeHtml(countryName(code)) })}</div>
          <div class="emergency-numbers">${this.renderNumberChips(country.numbers)}</div>
          <p class="numbers-note">${this.numbersNote(country, code)}</p>
        </div>
        ${this.renderWpsProfile(code)}
        ${code !== this.country && COUNTRIES[code] ? `<button class="btn btn-outline" id="btnUseCountry">${t('country.useThis')}</button>` : ''}
        ${code === 'IN' && !this.isIndiaVisible() ? `<button class="btn btn-outline" id="btnIndiaHere">${t('india.teaserTitle')}</button>` : ''}
      `;
      activeView.querySelector('#btnUseCountry')?.addEventListener('click', () => {
        this.setCountry(code, { fly: false });
        this.showToast(t('country.switched', { country: countryName(code) }));
        this.displayEntityDetails(entity);
      });
      activeView.querySelector('#btnIndiaHere')?.addEventListener('click', () => {
        this.exploringIndia = true;
        this.renderCountry();
        this.resetOverviewToDefault();
      });
      activeView.querySelector('#btnIndiaHere')?.addEventListener('click', () => {
        this.exploringIndia = true;
        this.renderCountry();
        this.resetOverviewToDefault();
      });
    }

    activeView.insertAdjacentHTML('afterbegin', `
      <button class="entity-back-btn" type="button">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="15 18 9 12 15 6"/>
        </svg>
        ${t('entity.back')}
      </button>
    `);
    activeView.querySelector('.entity-back-btn').addEventListener('click', () => this.resetOverviewToDefault());
    document.getElementById('entityDetailContainer').scrollTop = 0;
  }

  // ---------------------------------------------------------------------------
  // Emergency SOS
  // ---------------------------------------------------------------------------
  openSOS() {
    this.openModal('emergencySosModal');
    this.detectUserLocation();
  }

  setupEmergencySOSModal() {
    document.getElementById('btnToggleAudioSiren')?.addEventListener('click', () => {
      if (this.isSirenPlaying) this.stopSiren();
      else this.startSiren();
      this.updateSirenButton();
    });

    document.getElementById('btnRefreshGPS')?.addEventListener('click', () => this.detectUserLocation());

    document.getElementById('btnShareWhatsApp')?.addEventListener('click', () => {
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(this.buildSOSMessage())}`, '_blank');
    });

    document.getElementById('btnShareSMS')?.addEventListener('click', () => {
      window.location.href = `sms:?&body=${encodeURIComponent(this.buildSOSMessage())}`;
    });

    document.getElementById('btnCopySOSMessage')?.addEventListener('click', () => {
      navigator.clipboard.writeText(this.buildSOSMessage()).then(() => this.showToast(t('sos.copied')));
    });

    this.renderHelplines();
  }

  updateSirenButton() {
    const btn = document.getElementById('btnToggleAudioSiren');
    const text = document.getElementById('sirenBtnText');
    if (btn) btn.classList.toggle('active', this.isSirenPlaying);
    if (text) text.textContent = this.isSirenPlaying ? t('sos.stopAlarm') : t('sos.soundAlarm');
  }

  renderHelplines() {
    const container = document.getElementById('helplinesGrid');
    if (!container) return;

    if (this.country === 'IN') {
      // India: detailed national and state helplines
      container.innerHTML = HELPLINES_DATA.map(h => `
        <div class="helpline-card">
          <div class="helpline-top">
            <span class="helpline-num">${h.number}</span>
            <span class="helpline-badge">${h.badge}</span>
          </div>
          <div class="helpline-name">${h.name}</div>
          <div class="helpline-desc">${h.desc}</div>
          <a href="${telHref(h.number)}" class="btn-call-helpline">${t('action.call', { number: h.number })}</a>
        </div>
      `).join('');
      return;
    }

    container.innerHTML = getCountry(this.country).numbers.map(n => `
      <div class="helpline-card">
        <div class="helpline-top">
          <span class="helpline-num">${escapeHtml(n.number)}</span>
          <span class="helpline-badge">${kindLabel(n.kind)}</span>
        </div>
        <div class="helpline-name">${escapeHtml(n.label || kindLabel(n.kind))}</div>
        <a href="${telHref(n.number)}" class="btn-call-helpline">${t('action.call', { number: escapeHtml(n.number) })}</a>
      </div>
    `).join('') + `
      <div class="helpline-card">
        <div class="helpline-name">${t('country.directoryTitle')}</div>
        <div class="helpline-desc">${t('country.directoryDesc')}</div>
        <a href="${helplineDirectoryUrl(this.country)}" target="_blank" rel="noopener" class="btn-call-helpline">${t('country.moreHelplines')}</a>
      </div>`;
  }

  renderGpsDisplay() {
    const display = document.getElementById('gpsCoordsDisplay');
    if (!display) return;
    display.textContent = this.userCurrentCoords
      ? t('location.coords', { lat: this.userCurrentCoords.lat, lng: this.userCurrentCoords.lng, accuracy: fmtNum(this.locationAccuracy) })
      : t('location.unavailable');
  }

  async detectUserLocation() {
    const display = document.getElementById('gpsCoordsDisplay');
    if (display) display.textContent = t('location.finding');
    try {
      const pos = await this.getPosition();
      const { lat, lng } = this.rememberPosition(pos);
      this.renderGpsDisplay();
      this.syncCountryFromPosition(lat, lng);
    } catch (e) {
      // Never fall back to a made-up position: an SOS message with the wrong place is worse than one with none
      this.userCurrentCoords = null;
      this.renderGpsDisplay();
    }
  }

  buildSOSMessage() {
    const where = this.userCurrentCoords
      ? t('sos.msgLocation', { url: `https://maps.google.com/?q=${this.userCurrentCoords.lat},${this.userCurrentCoords.lng}` })
      : t('sos.msgNoLocation');
    const women = womenNumber(this.country);
    const call = women
      ? t('sos.msgCallBoth', { emergency: primaryNumber(this.country), women })
      : t('sos.msgCall', { emergency: primaryNumber(this.country) });
    return `${t('sos.msgHeader')}\n${where}\n${call}`;
  }

  // Siren synthesised with the Web Audio API
  startSiren() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.audioContext = new AudioCtx();
      this.isSirenPlaying = true;

      const osc = this.audioContext.createOscillator();
      const gain = this.audioContext.createGain();

      osc.type = 'sawtooth';
      gain.gain.setValueAtTime(0.3, this.audioContext.currentTime);

      osc.connect(gain);
      gain.connect(this.audioContext.destination);

      const now = this.audioContext.currentTime;
      for (let i = 0; i < 40; i++) {
        osc.frequency.setValueAtTime(750, now + i * 0.5);
        osc.frequency.linearRampToValueAtTime(1300, now + i * 0.5 + 0.25);
        osc.frequency.linearRampToValueAtTime(750, now + i * 0.5 + 0.5);
      }

      osc.start();
      this.sirenOscillator = osc;
    } catch (e) {
      console.warn('Audio synthesis not supported or blocked:', e);
    }
  }

  stopSiren() {
    if (this.sirenOscillator) {
      try {
        this.sirenOscillator.stop();
        this.sirenOscillator.disconnect();
      } catch (e) {}
      this.sirenOscillator = null;
    }
    if (this.audioContext) {
      try { this.audioContext.close(); } catch (e) {}
      this.audioContext = null;
    }
    this.isSirenPlaying = false;
    this.updateSirenButton();
  }

  // ---------------------------------------------------------------------------
  // Community reports (saved on this device)
  // ---------------------------------------------------------------------------
  setupReportModal() {
    document.getElementById('btnPickOnMap')?.addEventListener('click', () => {
      this.closeModal('reportModal');
      document.getElementById('pickModeBanner').style.display = 'flex';
      this.sidebarWasOpen = !document.getElementById('sidebarPanel').classList.contains('collapsed');
      this.setSidebarOpen(false); // give the whole map to the pick
      this.mapManager.setPickMode((lat, lng) => {
        document.getElementById('pickModeBanner').style.display = 'none';
        if (this.sidebarWasOpen) this.setSidebarOpen(true);
        this.reportCoords = { lat: parseFloat(lat.toFixed(5)), lng: parseFloat(lng.toFixed(5)) };
        this.renderReportLocation();
        this.openModal('reportModal');
      });
    });

    document.getElementById('btnCancelPick')?.addEventListener('click', () => this.cancelPick());

    document.getElementById('btnReportUseGPS')?.addEventListener('click', async () => {
      const display = document.getElementById('reportLocationDisplay');
      if (display) display.textContent = t('location.finding');
      try {
        this.reportCoords = { ...this.rememberPosition(await this.getPosition()) };
      } catch (e) {
        this.showToast(t('location.unavailable'));
      }
      this.renderReportLocation();
    });

    document.getElementById('btnSaveReport')?.addEventListener('click', () => {
      if (!this.reportCoords) {
        this.showToast(t('report.needLocation'));
        return;
      }
      const report = {
        id: `r-${Date.now()}`,
        lat: this.reportCoords.lat,
        lng: this.reportCoords.lng,
        category: document.getElementById('reportCategory').value,
        description: document.getElementById('reportDescription').value.trim().slice(0, 500),
        timestamp: new Date().toISOString()
      };
      let stored = [];
      try { stored = JSON.parse(localStorage.getItem(REPORTS_STORAGE_KEY) || '[]'); } catch (e) { stored = []; }
      stored.push(report);
      localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(stored));
      this.mapManager.loadCrowdsourcedHazards();
      this.mapManager.toggleLayer('crowdsourced', true);
      this.closeModal('reportModal');
      this.showToast(t('report.saved'));
    });
  }

  openReport() {
    this.reportCoords = null;
    const desc = document.getElementById('reportDescription');
    if (desc) desc.value = '';
    this.renderReportLocation();
    this.openModal('reportModal');
  }

  cancelPick() {
    this.mapManager.setPickMode(null);
    document.getElementById('pickModeBanner').style.display = 'none';
    if (this.sidebarWasOpen) this.setSidebarOpen(true);
    this.openModal('reportModal');
  }

  renderReportLocation() {
    const display = document.getElementById('reportLocationDisplay');
    if (!display) return;
    display.textContent = this.reportCoords
      ? `${this.reportCoords.lat}, ${this.reportCoords.lng}`
      : t('report.noLocation');
  }

  // ---------------------------------------------------------------------------
  // India: commute route inspector
  // ---------------------------------------------------------------------------
  populateRouteSelect() {
    const select = document.getElementById('routePresetSelect');
    if (!select) return;
    const value = select.value;
    select.innerHTML = `<option value="">${t('routes.choose')}</option>` +
      POPULAR_COMMUTE_ROUTES.map(r => `<option value="${r.id}">${r.city}: ${r.name}</option>`).join('');
    select.value = value;
    if (this.currentRoute) this.renderRouteAssessment();
  }

  renderRouteAssessment() {
    const r = this.currentRoute;
    const card = document.getElementById('routeAssessmentCard');
    if (!r) {
      if (card) card.style.display = 'none';
      return;
    }
    const segmentKey = { Safe: 'segment.safe', Caution: 'segment.caution' };
    document.getElementById('rNameDisplay').textContent = r.name;
    document.getElementById('rMetaDisplay').textContent = t('routes.meta', { km: fmtNum(r.distanceKm), min: fmtNum(r.estimatedMin) });
    const scoreEl = document.getElementById('rScoreNum');
    scoreEl.textContent = `${fmtNum(r.safetyScore)}/100`;
    scoreEl.style.color = r.safetyScore >= 75 ? 'var(--status-safe)' : (r.safetyScore >= 60 ? 'var(--status-warn)' : 'var(--status-danger)');
    document.getElementById('rVerdictBanner').textContent = r.verdict;
    document.getElementById('rSegmentsContainer').innerHTML = r.segments.map(s => {
      const badgeClass = s.status === 'Safe' ? 'safe' : (s.status === 'Caution' ? 'caution' : 'danger');
      return `
        <div class="segment-item">
          <div>
            <span class="segment-name">${s.name}</span>
            <div class="segment-meta">${t('routes.segmentMeta', { lighting: s.lighting, pickets: fmtNum(s.policePickets) })}</div>
          </div>
          <span class="segment-badge ${badgeClass}">${segmentKey[s.status] ? t(segmentKey[s.status]) : s.status}</span>
        </div>
      `;
    }).join('');
    document.getElementById('rAdvisoryText').innerHTML = `<b>${t('routes.riskiestHours')}</b> ${r.peakVulnerabilityHours}<br/>${r.safetyTips}`;
    if (card) card.style.display = 'flex';
  }

  setupRouteInspectorModal() {
    const select = document.getElementById('routePresetSelect');
    if (!select) return;

    this.populateRouteSelect();
    select.addEventListener('change', (e) => {
      this.currentRoute = POPULAR_COMMUTE_ROUTES.find(r => r.id === e.target.value) || null;
      this.renderRouteAssessment();
    });

    if (POPULAR_COMMUTE_ROUTES.length > 0) {
      select.value = POPULAR_COMMUTE_ROUTES[0].id;
      select.dispatchEvent(new Event('change'));
    }

    document.getElementById('btnPlotRouteOnMap')?.addEventListener('click', () => {
      if (!this.currentRoute) return;
      this.mapManager.drawCommuteRoute(this.currentRoute);
      this.closeModal('routeInspectorModal');
      this.showToast(t('routes.showing', { name: this.currentRoute.name }));
    });

    document.getElementById('btnClearRouteMap')?.addEventListener('click', () => {
      this.mapManager.clearActiveRoute();
      this.showToast(t('routes.cleared'));
    });
  }

  // ---------------------------------------------------------------------------
  // India: analytics and city comparison
  // ---------------------------------------------------------------------------
  setupAnalyticsModal() {
    const selA = document.getElementById('selectCityA');
    const selB = document.getElementById('selectCityB');

    if (selA && selB) {
      const options = METRO_CITIES_DATA.map(m => `<option value="${m.id}">${m.name} (${m.state})</option>`).join('');
      selA.innerHTML = options;
      selB.innerHTML = options;
      selA.value = 'delhi';
      selB.value = 'mumbai';
      selA.addEventListener('change', () => this.renderComparison());
      selB.addEventListener('change', () => this.renderComparison());
      this.renderComparison();
    }

    const tabMetros = document.getElementById('tabMetros');
    const tabStates = document.getElementById('tabStates');
    const filterInput = document.getElementById('tableFilterInput');
    const currentFilter = () => (filterInput ? filterInput.value.toLowerCase() : '');

    if (tabMetros && tabStates) {
      tabMetros.addEventListener('click', () => {
        this.analyticsTab = 'metros';
        tabMetros.classList.add('active');
        tabStates.classList.remove('active');
        this.renderAnalyticsTable(currentFilter());
      });

      tabStates.addEventListener('click', () => {
        this.analyticsTab = 'states';
        tabStates.classList.add('active');
        tabMetros.classList.remove('active');
        this.renderAnalyticsTable(currentFilter());
      });
    }

    document.getElementById('tableSortSelect')?.addEventListener('change', (e) => {
      this.analyticsSort = e.target.value;
      this.renderAnalyticsTable(currentFilter());
    });

    filterInput?.addEventListener('input', (e) => this.renderAnalyticsTable(e.target.value.toLowerCase()));
  }

  renderComparison() {
    const selA = document.getElementById('selectCityA');
    const selB = document.getElementById('selectCityB');
    const compGrid = document.getElementById('compareResultsGrid');
    if (!selA || !selB || !compGrid) return;

    const cA = METRO_CITIES_DATA.find(m => m.id === selA.value);
    const cB = METRO_CITIES_DATA.find(m => m.id === selB.value);
    if (!cA || !cB) return;

    const sortedMetros = [...METRO_CITIES_DATA].sort((a, b) => b.safetyScore - a.safetyScore);
    const rankA = sortedMetros.findIndex(m => m.id === cA.id) + 1;
    const rankB = sortedMetros.findIndex(m => m.id === cB.id) + 1;

    const renderCityCard = (c, rank, dotClass) => {
      const badgeClass = c.riskTier === 'High Vigilance' ? 'danger' : (c.riskTier === 'Moderate Caution' ? 'caution' : 'safe');
      const scoreColor = c.safetyScore >= 75 ? '#10b981' : (c.safetyScore >= 60 ? '#f59e0b' : '#f43f5e');
      return `
        <div class="comp-result-card">
          <div class="comp-card-header">
            <div>
              <div style="display:flex; align-items:center; gap:7px;">
                <span class="comp-dot ${dotClass}"></span>
                <h4 class="comp-city-title">${c.name}</h4>
              </div>
              <span class="comp-city-sub">${c.state} · ${t('analytics.rank', { rank: fmtNum(rank), total: fmtNum(METRO_CITIES_DATA.length) })}</span>
            </div>
            <span class="segment-badge ${badgeClass}">${tierLabel(c.riskTier)}</span>
          </div>

          <div class="meter-bar-track">
            <div class="meter-bar-fill" style="width: ${c.safetyScore}%; background: ${scoreColor};"></div>
          </div>

          <div class="comp-metrics-grid">
            <div class="comp-metric-box">
              <span class="c-label">${t('metric.safetyScore')}</span>
              <span class="c-value" style="color:${scoreColor}">${fmtNum(c.safetyScore)}<small style="font-size:10px; opacity:0.7;">/100</small></span>
            </div>
            <div class="comp-metric-box">
              <span class="c-label">${t('metric.crimeRate')}</span>
              <span class="c-value">${fmtNum(c.crimeRate)}<small style="font-size:10px; opacity:0.7;">${t('unit.perLakh')}</small></span>
            </div>
            <div class="comp-metric-box">
              <span class="c-label">${t('metric.assault')}</span>
              <span class="c-value">${fmtNum(c.sec354StreetAssault)}</span>
            </div>
            <div class="comp-metric-box">
              <span class="c-label">${t('metric.stalking')}</span>
              <span class="c-value">${fmtNum(c.sec354DStalking)}</span>
            </div>
          </div>

          <div class="comp-card-footer">
            <span>${t('metric.avgResponse')}: <b>~${fmtNum(c.avgPoliceResponseTimeMin)} ${t('unit.min')}</b></span>
            <span>${t('metric.pinkBooths')}: <b>${fmtNum(c.pinkBoothsActive)}</b></span>
          </div>
        </div>
      `;
    };

    compGrid.innerHTML = renderCityCard(cA, rankA, 'dot-a') + renderCityCard(cB, rankB, 'dot-b');

    const banner = document.getElementById('compareDeltaBanner');
    if (banner) {
      const scoreDiff = Math.abs(cA.safetyScore - cB.safetyScore);
      const rateDiff = Math.abs(cA.crimeRate - cB.crimeRate);
      const saferCity = cA.safetyScore >= cB.safetyScore ? cA : cB;
      const otherCity = saferCity === cA ? cB : cA;
      const rateKey = saferCity.crimeRate <= otherCity.crimeRate ? 'analytics.rateLower' : 'analytics.rateHigher';

      banner.innerHTML = cA.id === cB.id ? '' : `
        <div class="delta-text">
          ${scoreDiff === 0
            ? t('analytics.sameScore', { a: `<b>${cA.name}</b>`, b: `<b>${cB.name}</b>` })
            : t('analytics.scoresHigher', { safer: `<b>${saferCity.name}</b>`, points: `<b>${fmtNum(scoreDiff)}</b>`, other: otherCity.name })}
          ${t(rateKey, { diff: `<b>${fmtNum(rateDiff, { maximumFractionDigits: 1 })}</b>` })}
          ${t('analytics.responseCompare', { a: cA.name, aMin: fmtNum(cA.avgPoliceResponseTimeMin), b: cB.name, bMin: fmtNum(cB.avgPoliceResponseTimeMin) })}
        </div>
      `;
    }
  }

  renderAnalyticsTable(searchFilter = '') {
    const tbody = document.getElementById('metrosTableBody');
    const thead = document.getElementById('analyticsTableHead');
    if (!tbody || !thead) return;

    if (this.analyticsTab === 'metros') {
      thead.innerHTML = `
        <tr>
          <th>#</th>
          <th>${t('table.city')}</th>
          <th>${t('table.state')}</th>
          <th>${t('metric.safetyScore')}</th>
          <th>${t('metric.cases')}</th>
          <th>${t('table.ratePerLakh')}</th>
          <th>${t('table.sec354')}</th>
          <th>${t('table.sec354d')}</th>
          <th>${t('table.safeCity')}</th>
        </tr>
      `;

      const list = [...METRO_CITIES_DATA];
      if (this.analyticsSort === 'safety-desc') list.sort((a, b) => b.safetyScore - a.safetyScore);
      else if (this.analyticsSort === 'safety-asc') list.sort((a, b) => a.safetyScore - b.safetyScore);
      else if (this.analyticsSort === 'rate-desc') list.sort((a, b) => b.crimeRate - a.crimeRate);
      else if (this.analyticsSort === 'assault-desc') list.sort((a, b) => b.sec354StreetAssault - a.sec354StreetAssault);
      else if (this.analyticsSort === 'name-asc') list.sort((a, b) => a.name.localeCompare(b.name));

      const filtered = list.filter(m =>
        m.name.toLowerCase().includes(searchFilter) || m.state.toLowerCase().includes(searchFilter)
      );

      tbody.innerHTML = filtered.map((m, idx) => {
        const scoreColor = m.safetyScore >= 75 ? 'var(--status-safe)' : (m.safetyScore >= 60 ? 'var(--status-warn)' : 'var(--status-danger)');
        return `
          <tr>
            <td class="rank-cell">${fmtNum(idx + 1)}</td>
            <td><b>${m.name}</b></td>
            <td>${m.state}</td>
            <td><b style="color:${scoreColor}">${fmtNum(m.safetyScore)}</b></td>
            <td>${fmtNum(m.totalCases)}</td>
            <td>${fmtNum(m.crimeRate)}</td>
            <td>${fmtNum(m.sec354StreetAssault)}</td>
            <td>${fmtNum(m.sec354DStalking)}</td>
            <td class="status-cell" title="${m.safeCityStatus}"><span>${m.safeCityStatus}</span></td>
          </tr>
        `;
      }).join('') || `<tr class="table-empty-row"><td colspan="9">${t('table.noCities')}</td></tr>`;
    } else {
      thead.innerHTML = `
        <tr>
          <th>#</th>
          <th>${t('table.stateUt')}</th>
          <th>${t('table.code')}</th>
          <th>${t('table.ratePerLakh')}</th>
          <th>${t('metric.cases')}</th>
          <th>${t('table.sec354')}</th>
          <th>${t('metric.chargesheet')}</th>
          <th>${t('table.tier')}</th>
        </tr>
      `;

      const list = [...ALL_STATES_DATA];
      if (this.analyticsSort === 'safety-desc') list.sort((a, b) => a.rate - b.rate);
      else if (this.analyticsSort === 'safety-asc') list.sort((a, b) => b.rate - a.rate);
      else if (this.analyticsSort === 'rate-desc') list.sort((a, b) => b.rate - a.rate);
      else if (this.analyticsSort === 'assault-desc') list.sort((a, b) => b.sec354 - a.sec354);
      else if (this.analyticsSort === 'name-asc') list.sort((a, b) => a.name.localeCompare(b.name));

      const filtered = list.filter(s =>
        s.name.toLowerCase().includes(searchFilter) || s.code.toLowerCase().includes(searchFilter)
      );

      tbody.innerHTML = filtered.map((s, idx) => {
        const tierBadgeClass = s.tier === 'High Vigilance' ? 'danger' : (s.tier === 'Moderate Caution' ? 'caution' : 'safe');
        const rateColor = s.rate > 100 ? '#f43f5e' : (s.rate > 60 ? '#f59e0b' : '#10b981');
        return `
          <tr>
            <td class="rank-cell">${fmtNum(idx + 1)}</td>
            <td><b>${s.name}</b></td>
            <td><span class="filter-chip" style="font-size:10px; padding:2px 8px; min-height:auto;">${s.code}</span></td>
            <td><b style="color:${rateColor}">${fmtNum(s.rate)}</b></td>
            <td>${fmtNum(s.cases)}</td>
            <td>${fmtNum(s.sec354)}</td>
            <td>${fmtNum(s.chargesheetPct)}%</td>
            <td><span class="segment-badge ${tierBadgeClass}">${tierLabel(s.tier)}</span></td>
          </tr>
        `;
      }).join('') || `<tr class="table-empty-row"><td colspan="8">${t('table.noStates')}</td></tr>`;
    }
  }

  // ---------------------------------------------------------------------------
  // Misc
  // ---------------------------------------------------------------------------
  // The header pill only appears during night hours (20:00–05:00); in the day there is nothing to say
  updateNightVigilanceStatus() {
    const hours = new Date().getHours();
    const isNight = hours >= 20 || hours < 5;
    const label = document.getElementById('statusTimeLabel');
    const mobileLabel = document.getElementById('mobileStatusTimeLabel');

    if (label) label.textContent = t('night.long');
    if (mobileLabel) mobileLabel.textContent = t('night.short');
    ['vigilanceStatusPill', 'mobileVigilancePill'].forEach(id => {
      const pill = document.getElementById(id);
      if (pill) pill.style.display = isNight ? '' : 'none';
    });
  }

  showToast(message) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  }
}

// Start application when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  const app = new SafeMapApp();
  app.init();
});
