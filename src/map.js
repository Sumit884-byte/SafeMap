/**
 * SafeMap - Map Manager
 * Leaflet initialization, layer management, markers, routes and level-of-detail.
 * Global layers: nearby police/hospitals (OpenStreetMap), community reports, user location.
 * India layers: metros, road hotspots, safety infrastructure, dark spots, states (NCRB / MHA data).
 */

import L from 'leaflet';
import {
  METRO_CITIES_DATA,
  ALL_STATES_DATA,
  ROAD_VULNERABILITY_HOTSPOTS,
  SAFETY_INFRASTRUCTURE,
  DARK_SPOTS_AUDIT
} from './data.js';
import { getCountry, WORLD_VIEW } from './countries.js';
import { t, fmtNum, fmtDate, countryName as countryNameFor } from './i18n.js';
import { escapeHtml } from './services.js';

export const REPORTS_STORAGE_KEY = 'suraksha_community_hazards';

// Tier strings in data.js are English; map them to translation keys
export const TIER_KEYS = {
  'High Vigilance': 'tier.high',
  'Moderate Caution': 'tier.moderate',
  'Relatively Safer': 'tier.safer'
};
export const tierLabel = (tier) => (TIER_KEYS[tier] ? t(TIER_KEYS[tier]) : tier);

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
      hotspots: L.layerGroup(),
      corridors: L.layerGroup(),
      infrastructure: L.layerGroup(),
      darkspots: L.layerGroup(),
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
      hotspots: true,
      corridors: true,
      infrastructure: true,
      darkspots: true,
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
      prefix: 'SafeMap · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · NCRB &amp; MHA (India)'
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
    this.renderRoadHotspotsAndCorridors();
    this.renderSafetyInfrastructure();
    this.renderDarkSpots();
    this.renderStateChoroplethBubbles();
    this.loadCrowdsourcedHazards();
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
      let badgeColor = '#10b981'; // Green / Safer
      let glowColor = 'rgba(16, 185, 129, 0.4)';

      if (metro.riskTier === 'High Vigilance') {
        badgeColor = '#ef4444'; // Red, matching the legend
        glowColor = 'rgba(239, 68, 68, 0.45)';
      } else if (metro.riskTier === 'Moderate Caution') {
        badgeColor = '#f59e0b'; // Amber
        glowColor = 'rgba(245, 158, 11, 0.45)';
      }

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
                ${fmtNum(metro.safetyScore)}/100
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
          <div>${t('metric.safetyScore')} <b style="color:${badgeColor}">${fmtNum(metro.safetyScore)}/100</b> · ${tierLabel(metro.riskTier)}</div>
          <div>${t('metric.crimeRate')} <b>${fmtNum(metro.crimeRate)}</b> ${t('metric.perLakhWomenShort')}</div>
          <div>${t('metric.assault')} <b>${fmtNum(metro.sec354StreetAssault)}</b> · ${t('metric.stalking')} <b>${fmtNum(metro.sec354DStalking)}</b></div>
        </div>
      `, { offset: [0, -12] });

      this.markers.set(`metro-${metro.id}`, marker);
      this.layers.metros.addLayer(marker);
    });
  }

  // Render Specific Road Hotspots & Highlighted Road Corridors (India)
  renderRoadHotspotsAndCorridors() {
    this.layers.hotspots.clearLayers();
    this.layers.corridors.clearLayers();

    ROAD_VULNERABILITY_HOTSPOTS.forEach(hotspot => {
      const isHigh = hotspot.vulnerabilityGrade === 'High Vigilance';
      const color = isHigh ? '#ef4444' : '#f59e0b';

      // 1. Road Stretch Polyline
      const polyline = L.polyline(hotspot.coords, {
        color: color,
        weight: 5,
        opacity: 0.9,
        lineCap: 'round',
        lineJoin: 'round',
        dashArray: isHigh ? '8, 6' : null
      });

      const glowLine = L.polyline(hotspot.coords, {
        color: color,
        weight: 12,
        opacity: 0.28,
        lineCap: 'round'
      });

      // 2. Central Hazard Warning Pin
      const icon = L.divIcon({
        className: 'corridor-hazard-pin-wrapper',
        html: `
          <div class="corridor-hazard-pin" style="--hazard-color: ${color};">
            <div class="hazard-badge">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                <line x1="12" y1="9" x2="12" y2="13"/>
                <line x1="12" y1="17" x2="12.01" y2="17"/>
              </svg>
            </div>
          </div>
        `,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });

      const centerMarker = L.marker([hotspot.lat, hotspot.lng], { icon, zIndexOffset: 900 });

      const selectHotspot = () => {
        this.onSelectEntity({ type: 'hotspot', data: hotspot });
        this.flyToEntity(hotspot.lat, hotspot.lng, 13);
      };

      polyline.on('click', selectHotspot);
      glowLine.on('click', selectHotspot);
      centerMarker.on('click', selectHotspot);

      const tooltipContent = `
        <div class="map-tooltip">
          <div class="tt-title">${hotspot.name}</div>
          <div>${hotspot.city} · <span style="color:${color}">${tierLabel(hotspot.vulnerabilityGrade)}</span></div>
          <div>${t('metric.lighting')} <b>${fmtNum(hotspot.luxLevel)} lux</b> · ${t('metric.pastAssault')} <b>${fmtNum(hotspot.pastSec354Incidents)}</b> · ${t('metric.stalking')} <b>${fmtNum(hotspot.reportedStalkingCount)}</b></div>
          <div class="tt-note">${hotspot.primaryRiskFactors[0]}</div>
        </div>
      `;

      polyline.bindTooltip(tooltipContent);
      centerMarker.bindTooltip(tooltipContent);

      this.layers.corridors.addLayer(glowLine);
      this.layers.corridors.addLayer(polyline);
      this.layers.hotspots.addLayer(centerMarker);
      this.markers.set(`hotspot-${hotspot.id}`, centerMarker);
    });
  }

  // Render State-Level Bubble Choropleths (India)
  renderStateChoroplethBubbles() {
    this.layers.states.clearLayers();

    ALL_STATES_DATA.forEach(state => {
      let color = '#10b981';
      if (state.rate > 100) {
        color = '#ef4444';
      } else if (state.rate > 60) {
        color = '#f59e0b';
      }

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

  // Render Pink Booths, 112 SOS Call Poles & Police Outposts (India)
  renderSafetyInfrastructure() {
    this.layers.infrastructure.clearLayers();

    SAFETY_INFRASTRUCTURE.forEach(item => {
      const isPinkBooth = item.type.includes('Pink');
      const isSOS = item.type.includes('SOS') || item.type.includes('Island');
      const color = isPinkBooth ? '#ec4899' : (isSOS ? '#06b6d4' : '#3b82f6');

      const icon = L.divIcon({
        className: 'infra-pin-container',
        html: `
          <div class="infra-pin" style="--infra-color: ${color};">
            <div class="infra-dot">
              ${isPinkBooth ? `
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                  <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
                </svg>
              ` : (isSOS ? `
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                  <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
                </svg>
              ` : `
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                </svg>
              `)}
            </div>
          </div>
        `,
        iconSize: [26, 26],
        iconAnchor: [13, 13]
      });

      const marker = L.marker([item.lat, item.lng], { icon, zIndexOffset: 700 });

      marker.on('click', () => {
        this.onSelectEntity({ type: 'infrastructure', data: item });
      });

      marker.bindTooltip(`
        <div class="map-tooltip">
          <div class="tt-title">${item.name}</div>
          <div>${item.type} · ${item.city}</div>
          <div>${t('common.phone')} <b>${item.phone}</b></div>
        </div>
      `);

      this.layers.infrastructure.addLayer(marker);
    });
  }

  // Render Dark Spots and Illumination Audit Deficiencies (India)
  renderDarkSpots() {
    this.layers.darkspots.clearLayers();

    DARK_SPOTS_AUDIT.forEach(spot => {
      const icon = L.divIcon({
        className: 'darkspot-pin-container',
        html: `
          <div class="darkspot-pin">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2.5">
              <path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2v1"/><path d="M12 15a4 4 0 1 0-4-4"/><line x1="2" y1="2" x2="22" y2="22"/>
            </svg>
          </div>
        `,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });

      const marker = L.marker([spot.lat, spot.lng], { icon, zIndexOffset: 600 });

      marker.on('click', () => {
        this.onSelectEntity({ type: 'darkspot', data: spot });
      });

      marker.bindTooltip(`
        <div class="map-tooltip">
          <div class="tt-title">${spot.name}</div>
          <div>${t('entity.darkSpot')} · <b>${fmtNum(spot.lux)} lux</b></div>
          <div>${spot.issue}</div>
          <div class="tt-note">${spot.status}</div>
        </div>
      `);

      this.layers.darkspots.addLayer(marker);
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

  // Load and Render Community-Reported Unsafe Spots (stored on this device)
  loadCrowdsourcedHazards() {
    this.layers.crowdsourced.clearLayers();
    let stored = [];
    try {
      stored = JSON.parse(localStorage.getItem(REPORTS_STORAGE_KEY) || '[]');
    } catch (e) {
      stored = [];
    }

    stored.forEach(hazard => {
      const icon = L.divIcon({
        className: 'crowdsource-pin-container',
        html: `
          <div class="crowdsource-pin">
            <div class="cs-dot"></div>
          </div>
        `,
        iconSize: [22, 22],
        iconAnchor: [11, 11]
      });

      const marker = L.marker([hazard.lat, hazard.lng], { icon });
      const categoryKey = `report.cat.${hazard.category}`;
      const category = t(categoryKey) === categoryKey ? escapeHtml(hazard.category) : t(categoryKey);

      marker.bindTooltip(`
        <div class="map-tooltip">
          <div class="tt-title">${t('legend.report')}</div>
          <div>${category}${hazard.locationName ? ` · ${escapeHtml(hazard.locationName)}` : ''}</div>
          ${hazard.description ? `<div>${escapeHtml(hazard.description)}</div>` : ''}
          <div class="tt-note">${t('report.reportedOn', { date: fmtDate(hazard.timestamp) })}</div>
        </div>
      `);

      this.layers.crowdsourced.addLayer(marker);
    });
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

  // Render an Active Commute Route Polyline (India presets)
  drawCommuteRoute(route) {
    this.layers.activeRoute.clearLayers();

    const polyline = L.polyline(route.pathCoords, {
      color: '#38bdf8',
      weight: 6,
      opacity: 0.95,
      dashArray: '10, 5'
    });

    const glow = L.polyline(route.pathCoords, {
      color: '#0ea5e9',
      weight: 14,
      opacity: 0.35
    });

    const startPoint = route.pathCoords[0];
    const endPoint = route.pathCoords[route.pathCoords.length - 1];

    const startIcon = L.divIcon({
      className: 'route-terminal-pin start',
      html: `<div class="term-pin green"><span>A</span></div>`,
      iconSize: [26, 26],
      iconAnchor: [13, 13]
    });

    const endIcon = L.divIcon({
      className: 'route-terminal-pin end',
      html: `<div class="term-pin crimson"><span>B</span></div>`,
      iconSize: [26, 26],
      iconAnchor: [13, 13]
    });

    const startMarker = L.marker(startPoint, { icon: startIcon }).bindTooltip(`<b>${t('routes.start')}</b> ${route.from}`);
    const endMarker = L.marker(endPoint, { icon: endIcon }).bindTooltip(`<b>${t('routes.destination')}</b> ${route.to}`);

    this.layers.activeRoute.addLayer(glow);
    this.layers.activeRoute.addLayer(polyline);
    this.layers.activeRoute.addLayer(startMarker);
    this.layers.activeRoute.addLayer(endMarker);

    const { left, bottom } = this.getInsets();
    this.map.fitBounds(polyline.getBounds(), {
      paddingTopLeft: [50 + left, 50],
      paddingBottomRight: [50, 50 + bottom],
      maxZoom: 14
    });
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
