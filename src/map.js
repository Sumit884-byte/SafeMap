/**
 * SafeMap - Map Manager
 * Leaflet initialization, layer management, markers, routes and level-of-detail.
 * Global layers: nearby police/hospitals (OpenStreetMap), community reports, user location.
 * India layers: metros and states (compiled NCRB figures, shown without any rating).
 */

import L from 'leaflet';
import { METRO_CITIES_DATA, ALL_STATES_DATA } from './data.js';
import { getCountry, WORLD_VIEW } from './countries.js';
import { t, fmtNum, fmtDate, countryName as countryNameFor } from './i18n.js';
import { escapeHtml } from './services.js';


export class SafeMapManager {
  constructor(containerId, onSelectEntity, getInsets = () => ({ left: 0, bottom: 0 })) {
    this.containerId = containerId;
    this.onSelectEntity = onSelectEntity;
    // How much of the map the sidebar (desktop) or bottom sheet (mobile) currently covers
    this.getInsets = getInsets;
    this.map = null;
    this.pickCallback = null;

    // Layer Groups
    this.layers = {
      states: L.layerGroup(),
      metros: L.layerGroup(),
      worldIndex: L.layerGroup(),
      lighting: L.layerGroup(),
      crime: L.layerGroup(),
      audit: L.layerGroup(),
      nearby: L.layerGroup(),
      crowdsourced: L.layerGroup(),
      userLocation: L.layerGroup(),
      activeRoute: L.layerGroup()
    };

    // Active Layer Toggles
    this.activeLayers = {
      states: false, // Off by default to avoid clutter, can be toggled via filter chip
      metros: true,
      worldIndex: true,
      lighting: true,
      crime: true,
      audit: true,
      nearby: true,
      crowdsourced: true
    };
    this.worldGeo = null;
    this.onSelectCountry = null;

    this.currentTileTheme = 'dark';
    this.tileLayers = {};
    this.markers = new Map();
    this.nearbyPlaces = [];
    this.reports = [];
    this.onSelectReport = null;
  }

  init(countryCode) {
    this.map = L.map(this.containerId, {
      center: WORLD_VIEW.center,
      zoom: WORLD_VIEW.zoom,
      minZoom: 2,
      maxZoom: 18,
      zoomControl: false,
      attributionControl: false,
      worldCopyJump: true
    });

    this.showCountry(countryCode, false);

    // Custom Zoom Control at bottom right
    L.control.zoom({ position: 'bottomright' }).addTo(this.map);

    // Attribution
    L.control.attribution({
      position: 'bottomright',
      prefix: 'SafeMap · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · NCRB (India, compiled)'
    }).addTo(this.map);

    // Watermark-Free Tile Sets
    // 1. Sleek Dark Canvas (Base + Street Labels Reference)
    const darkBase = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 18,
      attribution: 'Esri, DeLorme, NAVTEQ'
    });
    const darkRef = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 18,
      opacity: 0.85
    });
    this.tileLayers.dark = L.layerGroup([darkBase, darkRef]);

    // 2. High-Contrast World Street Map
    this.tileLayers.voyager = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 18,
      attribution: 'Esri, HERE, Garmin'
    });

    // 3. High-Res Satellite Imagery
    const satBase = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 18,
      attribution: 'Esri, Maxar, Earthstar'
    });
    this.tileLayers.satellite = L.layerGroup([satBase, darkRef]);

    // Add dark layer as default
    this.tileLayers.dark.addTo(this.map);

    // Add layers to map (states layer is kept inactive initially to prevent clutter)
    Object.entries(this.layers).forEach(([key, layer]) => {
      if (this.activeLayers[key] !== false && key !== 'worldIndex') {
        layer.addTo(this.map);
      }
    });
    this.updateWorldIndexVisibility();

    this.renderAll();

    // Map click: used while the user is picking a spot for a report
    this.map.on('click', (e) => {
      if (this.pickCallback) {
        const cb = this.pickCallback;
        this.setPickMode(null);
        cb(e.latlng.lat, e.latlng.lng);
      }
    });

    // Dynamic level-of-detail adjustments
    this.updatePinDensity();
    this.map.on('zoomend', () => {
      const zoom = this.map.getZoom();
      this.updatePinDensity();
      this.updateWorldIndexVisibility();
      if (zoom >= 10 && this.activeLayers.states) {
        if (this.map.hasLayer(this.layers.states)) {
          this.map.removeLayer(this.layers.states);
        }
      } else if (this.activeLayers.states) {
        if (!this.map.hasLayer(this.layers.states)) {
          this.map.addLayer(this.layers.states);
        }
      }
    });
  }

  // Re-render every data layer (on start and when the language changes, so tooltips are translated)
  renderAll() {
    this.renderMetroCities();
    this.renderStateChoroplethBubbles();
    this.renderReports(this.reports);
    this.renderNearbyPlaces(this.nearbyPlaces);
    if (this.worldGeo) this.renderWorldIndex(this.worldGeo, this.countryData, this.onSelectCountry);
    if (this.lightingData) this.renderLighting(this.lightingData);
    if (this.crimeData) this.renderCrime(this.crimeData);
    if (this.auditData) this.renderAudit(this.auditData);
  }

  // ---------------------------------------------------------------------------
  // World safety index (WPS Index 2025): countries coloured by the share of women
  // who feel safe walking alone at night. Shown when zoomed out to continent level.
  // ---------------------------------------------------------------------------
  static safetyColor(pct) {
    if (pct == null) return '#52525b';
    if (pct >= 80) return '#10b981';
    if (pct >= 65) return '#84cc16';
    if (pct >= 50) return '#f59e0b';
    return '#ef4444';
  }

  renderWorldIndex(geojson, countries, onSelectCountry) {
    this.worldGeo = geojson;
    this.countryData = countries;
    this.onSelectCountry = onSelectCountry;
    this.layers.worldIndex.clearLayers();

    const layer = L.geoJSON(geojson, {
      style: (f) => {
        const wps = countries[f.properties.iso2]?.wps;
        const color = SafeMapManager.safetyColor(wps?.feelSafeAtNight);
        return { color: '#09090b', weight: 0.6, fillColor: color, fillOpacity: wps ? 0.38 : 0.12 };
      },
      onEachFeature: (f, lyr) => {
        const code = f.properties.iso2;
        const wps = countries[code]?.wps;
        lyr.bindTooltip(`
          <div class="map-tooltip">
            <div class="tt-title">${escapeHtml(countryNameFor(code))}</div>
            ${wps ? `
              <div>${t('wps.feelSafe')} <b>${fmtNum(Math.round(wps.feelSafeAtNight))}%</b></div>
              ${wps.rank ? `<div>${t('wps.rankShort', { rank: fmtNum(wps.rank) })}</div>` : ''}
            ` : `<div>${t('wps.noData')}</div>`}
          </div>
        `, { sticky: true });
        lyr.on('click', () => onSelectCountry && onSelectCountry(code));
        lyr.on('mouseover', () => lyr.setStyle({ weight: 1.6, color: '#fafafa' }));
        lyr.on('mouseout', () => lyr.setStyle({ weight: 0.6, color: '#09090b' }));
      }
    });
    this.layers.worldIndex.addLayer(layer);
    this.updateWorldIndexVisibility();
  }

  updateWorldIndexVisibility() {
    if (!this.map) return;
    const show = this.activeLayers.worldIndex && this.map.getZoom() <= 5;
    const has = this.map.hasLayer(this.layers.worldIndex);
    if (show && !has) this.map.addLayer(this.layers.worldIndex);
    if (!show && has) this.map.removeLayer(this.layers.worldIndex);
    this.layers.worldIndex.eachLayer(l => l.bringToBack && l.bringToBack());
  }

  // ---------------------------------------------------------------------------
  // Street lighting from OpenStreetMap (lit=yes / lit=no)
  // ---------------------------------------------------------------------------
  renderLighting(data) {
    this.lightingData = data;
    this.layers.lighting.clearLayers();
    const styles = {
      yes: { color: '#facc15', weight: 3, opacity: 0.85 },
      limited: { color: '#fb923c', weight: 3, opacity: 0.85, dashArray: '2, 5' },
      no: { color: '#ef4444', weight: 3.5, opacity: 0.95, dashArray: '6, 5' }
    };
    const labels = { yes: t('lighting.lit'), limited: t('lighting.limited'), no: t('lighting.unlit') };
    data.ways.forEach(w => {
      const line = L.polyline(w.coords, { ...styles[w.lit], lineCap: 'round' });
      line.bindTooltip(`<div class="map-tooltip"><div class="tt-title">${w.name ? escapeHtml(w.name) : labels[w.lit]}</div>${w.name ? `<div>${labels[w.lit]}</div>` : ''}<div class="tt-note">OpenStreetMap</div></div>`, { sticky: true });
      this.layers.lighting.addLayer(line);
    });
  }

  clearLighting() {
    this.lightingData = null;
    this.layers.lighting.clearLayers();
  }

  // ---------------------------------------------------------------------------
  // Street safety audit (OpenStreetMap). Each point carries `open` (true/false/null) set by the app.
  // ---------------------------------------------------------------------------
  renderAudit(data) {
    this.auditData = data;
    const layer = this.layers.audit;
    layer.clearLayers();
    layer.addLayer(L.circle([data.lat, data.lng], {
      radius: data.radiusM, color: '#a1a1aa', weight: 1, dashArray: '4, 6', fill: false, interactive: false
    }));

    const lineTip = (name, label) => `<div class="map-tooltip"><div class="tt-title">${name ? escapeHtml(name) : label}</div>${name ? `<div>${label}</div>` : ''}<div class="tt-note">OpenStreetMap</div></div>`;
    data.paths.forEach(w => {
      layer.addLayer(L.polyline(w.coords, { color: '#a78bfa', weight: 2.5, opacity: 0.8, dashArray: '1, 6', lineCap: 'round' })
        .bindTooltip(lineTip(w.name, t(w.lit === 'yes' ? 'audit.pathLit' : 'audit.path')), { sticky: true }));
    });
    data.underpasses.forEach(w => {
      layer.addLayer(L.polyline(w.coords, { color: '#f97316', weight: 5, opacity: 0.95, lineCap: 'round' })
        .bindTooltip(lineTip(w.name, t('audit.underpass')), { sticky: true }));
    });

    const PLACE_KINDS = new Set(['police', 'hospital', 'pharmacy', 'fuel', 'shop', 'food']);
    const STYLES = {
      cctv: { radius: 3, fillColor: '#38bdf8' },
      transit: { radius: 4.5, fillColor: '#818cf8' },
      taxi: { radius: 5, fillColor: '#fde047' },
      phone: { radius: 5, fillColor: '#f43f5e' }
    };
    data.points.forEach(pt => {
      let style;
      let status = '';
      if (PLACE_KINDS.has(pt.kind)) {
        const openColor = pt.kind === 'food' ? '#2dd4bf' : '#10b981';
        style = pt.open === true
          ? { radius: 5.5, fillColor: openColor, fillOpacity: 0.95, color: '#ecfdf5', weight: pt.always ? 2 : 1 }
          : { radius: 4, fillColor: pt.open === false ? '#52525b' : '#a1a1aa', fillOpacity: pt.open === false ? 0.8 : 0.35, color: '#09090b', weight: 1 };
        status = pt.always ? t('audit.open247') : (pt.open === true ? t('audit.openNow') : (pt.open === false ? t('audit.closedNow') : t('audit.hoursUnknown')));
      } else {
        style = { ...STYLES[pt.kind], fillOpacity: 0.9, color: '#09090b', weight: 1 };
      }
      const label = t(`audit.kind.${pt.kind}`);
      const marker = L.circleMarker([pt.lat, pt.lng], style);
      marker.bindTooltip(`
        <div class="map-tooltip">
          <div class="tt-title">${pt.name ? escapeHtml(pt.name) : label}</div>
          ${pt.name ? `<div>${label}</div>` : ''}
          ${status ? `<div><b>${status}</b></div>` : ''}
          ${pt.openingHours ? `<div class="tt-note">${escapeHtml(pt.openingHours)}</div>` : ''}
          ${pt.shelter ? `<div>${t('audit.shelter')}</div>` : ''}
        </div>
      `);
      layer.addLayer(marker);
    });
  }

  clearAudit() {
    this.auditData = null;
    this.layers.audit.clearLayers();
  }

  // ---------------------------------------------------------------------------
  // Official reported crime (violent & sexual offences), grouped by location
  // ---------------------------------------------------------------------------
  renderCrime(data) {
    this.crimeData = data;
    this.layers.crime.clearLayers();
    const groups = new Map();
    data.incidents.forEach(i => {
      const key = `${i.lat.toFixed(4)},${i.lng.toFixed(4)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(i);
    });
    groups.forEach(list => {
      const { lat, lng } = list[0];
      const count = list.length;
      const marker = L.circleMarker([lat, lng], {
        radius: Math.min(4 + Math.sqrt(count) * 2.2, 16),
        color: '#09090b',
        weight: 1,
        fillColor: '#e879f9',
        fillOpacity: 0.75
      });
      const cats = {};
      list.forEach(i => { cats[i.category] = (cats[i.category] || 0) + 1; });
      const catLines = Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 4)
        .map(([c, n]) => `<div>${escapeHtml(c)}: <b>${fmtNum(n)}</b></div>`).join('');
      const dates = list.map(i => i.when).sort();
      marker.bindTooltip(`
        <div class="map-tooltip">
          <div class="tt-title">${t('crime.incidents', { count: fmtNum(count) })}</div>
          ${list[0].where ? `<div>${escapeHtml(list[0].where)}</div>` : ''}
          ${catLines}
          <div class="tt-note">${escapeHtml(dates[0])}${dates.length > 1 && dates[0] !== dates[dates.length - 1] ? ` – ${escapeHtml(dates[dates.length - 1])}` : ''} · ${escapeHtml(data.provider.name)}</div>
        </div>
      `);
      this.layers.crime.addLayer(marker);
    });
  }

  clearCrime() {
    this.crimeData = null;
    this.layers.crime.clearLayers();
  }

  setTileTheme(theme) {
    if (this.currentTileTheme === theme) return;
    this.map.removeLayer(this.tileLayers[this.currentTileTheme]);
    this.tileLayers[theme].addTo(this.map);
    this.currentTileTheme = theme;
  }

  // While picking, clicks on the map call `callback(lat, lng)` once; pass null to cancel
  setPickMode(callback) {
    this.pickCallback = callback;
    this.map.getContainer().classList.toggle('pick-mode', !!callback);
  }

  // At country zoom the street-level pins stack on top of the metro badges, so hide them while metros are shown
  updatePinDensity() {
    const isFar = this.map.getZoom() < 8 && this.activeLayers.metros;
    this.map.getContainer().classList.toggle('lod-far', isFar);
    // At world zoom India's metro badges collapse into one blob; the safety-index map covers it instead
    this.map.getContainer().classList.toggle('lod-world', this.map.getZoom() < 4);
  }

  toggleLayer(layerKey, isVisible) {
    this.activeLayers[layerKey] = isVisible;
    this.updatePinDensity();
    if (layerKey === 'worldIndex') {
      this.updateWorldIndexVisibility();
      return;
    }
    if (isVisible) {
      if (!this.map.hasLayer(this.layers[layerKey])) {
        this.map.addLayer(this.layers[layerKey]);
      }
    } else {
      if (this.map.hasLayer(this.layers[layerKey])) {
        this.map.removeLayer(this.layers[layerKey]);
      }
    }
  }

  // Render 19 Major Metropolitan Cities (India) with Tactical Glowing Radar Badges
  renderMetroCities() {
    this.layers.metros.clearLayers();

    METRO_CITIES_DATA.forEach(metro => {
      const badgeColor = '#38bdf8'; // one neutral colour: SafeMap does not rate cities
      const glowColor = 'rgba(56, 189, 248, 0.35)';

      const icon = L.divIcon({
        className: 'metro-tactical-pin-wrapper',
        html: `
          <div class="metro-tactical-pin" style="--pin-color: ${badgeColor}; --pin-glow: ${glowColor};">
            <div class="metro-core-dot">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
              </svg>
            </div>
            <div class="metro-tag-pill">
              <span class="m-city-name">${metro.name}</span>
              <span class="m-score-tag" style="background: ${badgeColor}22; color: ${badgeColor}; border: 1px solid ${badgeColor}66;">
                ${fmtNum(metro.crimeRate)}
              </span>
            </div>
          </div>
        `,
        iconSize: [44, 44],
        iconAnchor: [22, 22]
      });

      const marker = L.marker([metro.lat, metro.lng], { icon, zIndexOffset: 800 });

      marker.on('click', () => {
        this.onSelectEntity({ type: 'metro', data: metro });
        this.flyToEntity(metro.lat, metro.lng, 11);
      });

      marker.bindTooltip(`
        <div class="map-tooltip">
          <div class="tt-title">${metro.name}</div>
          <div>${t('metric.crimeRate')} <b>${fmtNum(metro.crimeRate)}</b> ${t('metric.perLakhWomenShort')}</div>
          <div>${t('metric.assault')} <b>${fmtNum(metro.sec354StreetAssault)}</b> · ${t('metric.stalking')} <b>${fmtNum(metro.sec354DStalking)}</b></div>
        </div>
      `, { offset: [0, -12] });

      this.markers.set(`metro-${metro.id}`, marker);
      this.layers.metros.addLayer(marker);
    });
  }

  // Render State-Level Bubble Choropleths (India)
  renderStateChoroplethBubbles() {
    this.layers.states.clearLayers();

    ALL_STATES_DATA.forEach(state => {
      const color = '#38bdf8';

      const radius = Math.min(Math.max(state.rate * 320, 16000), 65000);

      const circle = L.circle([state.lat, state.lng], {
        radius: radius,
        fillColor: color,
        fillOpacity: 0.16,
        color: color,
        weight: 1.5,
        dashArray: '4, 4'
      });

      const dotIcon = L.divIcon({
        className: 'state-tactical-dot',
        html: `
          <div class="state-dot-node" style="--state-color: ${color};">
            <span class="state-dot-label">${state.code}</span>
          </div>
        `,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });

      const dotMarker = L.marker([state.lat, state.lng], { icon: dotIcon });

      const clickHandler = () => {
        this.onSelectEntity({ type: 'state', data: state });
        this.flyToEntity(state.lat, state.lng, 7);
      };

      circle.on('click', clickHandler);
      dotMarker.on('click', clickHandler);

      const tooltip = `
        <div class="map-tooltip">
          <div class="tt-title">${state.name}</div>
          <div>${t('metric.crimeRate')} <b style="color:${color}">${fmtNum(state.rate)}</b> ${t('metric.perLakhWomenShort')}</div>
          <div>${t('metric.cases')} <b>${fmtNum(state.cases)}</b> · ${t('metric.assault')} <b>${fmtNum(state.sec354)}</b></div>
          <div>${t('metric.chargesheet')} <b>${fmtNum(state.chargesheetPct)}%</b></div>
        </div>
      `;

      circle.bindTooltip(tooltip, { sticky: true });
      dotMarker.bindTooltip(tooltip, { sticky: true });

      this.layers.states.addLayer(circle);
      this.layers.states.addLayer(dotMarker);
    });
  }

  // Police stations and hospitals near a point, from OpenStreetMap (works worldwide)
  renderNearbyPlaces(places) {
    this.nearbyPlaces = places || [];
    this.layers.nearby.clearLayers();

    this.nearbyPlaces.forEach(place => {
      const isPolice = place.kind === 'police';
      const icon = L.divIcon({
        className: 'nearby-pin-container',
        html: `
          <div class="nearby-pin ${isPolice ? 'police' : 'hospital'}">
            ${isPolice ? `
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
              </svg>
            ` : `
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                <path d="M12 5v14M5 12h14"/>
              </svg>
            `}
          </div>
        `,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });

      const marker = L.marker([place.lat, place.lng], { icon, zIndexOffset: 750 });
      const kindLabel = isPolice ? t('legend.police') : t('legend.hospital');
      const name = place.name ? escapeHtml(place.name) : kindLabel;

      marker.on('click', () => this.onSelectEntity({ type: 'place', data: place }));
      marker.bindTooltip(`
        <div class="map-tooltip">
          <div class="tt-title">${name}</div>
          <div>${kindLabel}${place.phone ? ` · <b>${escapeHtml(place.phone)}</b>` : ''}</div>
        </div>
      `);

      this.layers.nearby.addLayer(marker);
    });
  }

  // Community reports (from the server and from this device). Each carries a status so it is never
  // presented as a confirmed incident unless a moderator has reviewed it.
  renderReports(reports) {
    this.reports = reports || [];
    this.layers.crowdsourced.clearLayers();
    for (const r of this.reports) {
      const reviewed = r.status === 'verified' || r.status === 'resolved';
      const local = r.local === true;
      const cls = local ? 'local' : (reviewed ? 'reviewed' : 'unverified');
      const icon = L.divIcon({
        className: 'crowdsource-pin-container',
        html: `<div class="crowdsource-pin ${cls}"><div class="cs-dot"></div></div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11]
      });
      const marker = L.marker([r.lat, r.lng], { icon });
      const label = local ? 'Saved on this device only' : (r.status === 'verified' ? 'Community report, reviewed' : r.status === 'resolved' ? 'Reported as resolved' : 'Community report, unverified');
      marker.bindTooltip(`
        <div class="map-tooltip">
          <div class="tt-title">${escapeHtml(label)}</div>
          <div>${escapeHtml(r.categoryLabel || r.category)}</div>
          ${r.description ? `<div>${escapeHtml(r.description.slice(0, 140))}</div>` : ''}
          <div class="tt-note">${escapeHtml(fmtDate(r.occurredAt || r.timestamp))}</div>
        </div>`);
      marker.on('click', () => this.onSelectReport?.(r));
      this.layers.crowdsourced.addLayer(marker);
    }
  }

  showUserLocation(lat, lng, accuracyM) {
    this.layers.userLocation.clearLayers();
    if (accuracyM) {
      this.layers.userLocation.addLayer(L.circle([lat, lng], {
        radius: accuracyM,
        color: '#38bdf8',
        weight: 1,
        fillColor: '#38bdf8',
        fillOpacity: 0.1,
        interactive: false
      }));
    }
    const icon = L.divIcon({
      className: 'user-location-pin-container',
      html: '<div class="user-location-pin"></div>',
      iconSize: [18, 18],
      iconAnchor: [9, 9]
    });
    this.layers.userLocation.addLayer(L.marker([lat, lng], { icon, zIndexOffset: 1000 }).bindTooltip(t('map.youAreHere')));
  }

  // Draw real routes. routes: [{ coords: [[lat,lng],...], segments?: [{coords, status}] }]
  // The selected route is drawn on top; its segments are coloured by recorded street lighting when known.
  drawRoutes(routes, selected, { from, to, onPick } = {}) {
    this.layers.activeRoute.clearLayers();
    const bounds = [];
    routes.forEach((r, i) => {
      if (i === selected) return;
      const line = L.polyline(r.coords, { color: '#71717a', weight: 6, opacity: 0.7 });
      line.on('click', () => onPick?.(i));
      line.bindTooltip(`Alternative ${i + 1}`, { sticky: true });
      this.layers.activeRoute.addLayer(line);
    });
    const sel = routes[selected];
    if (sel) {
      this.layers.activeRoute.addLayer(L.polyline(sel.coords, { color: '#0ea5e9', weight: 12, opacity: 0.3, interactive: false }));
      const colours = { lit: '#22c55e', unlit: '#f43f5e', unknown: '#38bdf8' };
      if (sel.segments?.length) {
        for (const seg of sel.segments) {
          this.layers.activeRoute.addLayer(L.polyline(seg.coords, { color: colours[seg.status] || colours.unknown, weight: 6, opacity: 0.95, lineCap: 'butt', interactive: false }));
        }
      } else {
        this.layers.activeRoute.addLayer(L.polyline(sel.coords, { color: colours.unknown, weight: 6, opacity: 0.95, interactive: false }));
      }
      bounds.push(...sel.coords);
    }
    const mk = (pt, letter, cls, label) => L.marker(pt, {
      icon: L.divIcon({ className: 'route-terminal-pin', html: `<div class="term-pin ${cls}"><span>${letter}</span></div>`, iconSize: [26, 26], iconAnchor: [13, 13] })
    }).bindTooltip(escapeHtml(label || ''));
    if (from) this.layers.activeRoute.addLayer(mk(from.point, 'A', 'green', from.label));
    if (to) this.layers.activeRoute.addLayer(mk(to.point, 'B', 'crimson', to.label));
    if (bounds.length) {
      const { left, bottom } = this.getInsets();
      this.map.fitBounds(L.latLngBounds(bounds), { paddingTopLeft: [40 + left, 40], paddingBottomRight: [40, 40 + bottom], maxZoom: 16 });
    }
  }

  clearActiveRoute() {
    this.layers.activeRoute.clearLayers();
  }

  // Shift the map centre so the target lands in the middle of the part of the map not covered by the panel
  offsetCenter(lat, lng, zoom) {
    const { left, bottom } = this.getInsets();
    const point = this.map.project([lat, lng], zoom).add([-left / 2, bottom / 2]);
    return this.map.unproject(point, zoom);
  }

  flyToEntity(lat, lng, zoom = 12) {
    this.map.flyTo(this.offsetCenter(lat, lng, zoom), zoom, { duration: 1.2 });
  }

  // Fit a search result's bounding box ([minLng, maxLat, maxLng, minLat] from Photon)
  flyToExtent(extent) {
    const [minLng, maxLat, maxLng, minLat] = extent;
    const { left, bottom } = this.getInsets();
    this.map.flyToBounds([[minLat, minLng], [maxLat, maxLng]], {
      paddingTopLeft: [30 + left, 30],
      paddingBottomRight: [30, 30 + bottom],
      maxZoom: 15,
      duration: 1.2
    });
  }

  // Frame a whole country (or the world if we have no data for it).
  // Steps out one zoom level when the uncovered map area is small (phones, narrow windows).
  showCountry(code, animate = true) {
    const found = code ? getCountry(code) : null;
    const country = found && found.center ? found : WORLD_VIEW;
    const { left, bottom } = this.getInsets();
    const size = this.map.getSize();
    const cramped = size.x - left < 480 || size.y - bottom < 380;
    const zoom = Math.max(2, country.zoom - (cramped ? 1 : 0));
    const center = this.offsetCenter(country.center[0], country.center[1], zoom);
    if (animate) this.map.flyTo(center, zoom, { duration: 1.2 });
    else this.map.setView(center, zoom, { animate: false });
  }
}
