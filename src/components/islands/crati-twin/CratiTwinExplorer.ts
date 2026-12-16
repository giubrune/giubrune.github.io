import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './crati-twin.css';
import type {
  ClimateIndex,
  ClimateScenarioData,
  ClimateVarKey,
  CratiManifest,
  ExplorerTab,
  GaugeFeatureProps,
  LsuFeatureProps,
  PathwayClass,
  PerspectiveMode,
  VulnerabilityData,
  VulnerabilityLayer,
} from '../../../lib/crati-twin-types';
import {
  AGREEMENT_COLORS,
  PATHWAY_COLORS,
  STAKEHOLDER_ACTION_ZONES,
  climateDeltaColor,
  climateStakeholderRisk,
  co2BufferColor,
  formatLanduse,
  leachingColor,
  washoffColor,
} from './colorScales';

const CLIMATE_VAR_LABELS: Record<ClimateVarKey, string> = {
  water_yld: 'Total Water Availability',
  perc: 'Groundwater Recharge',
  jja_sw: 'Summer Soil Moisture (Jun–Aug)',
  et: 'Evapotranspiration (Land & Crop Water Use)',
};

const SCENARIO_LABELS: Record<string, string> = {
  moderate_ssp245: 'Moderate Warming (+2 °C, −10% rain)',
  severe_ssp585: 'Severe Warming (+4 °C, −20% rain)',
  severe_no_co2: 'Severe Warming without CO₂ Buffer',
  med_seasonal: 'Seasonal Shift (Wetter Winters, −25% Summer Rain)',
  compound_drought: 'Extreme Multi-Year Drought (+3 °C, −30% rain)',
};

const SCENARIO_DESCRIPTIONS: Record<string, string> = {
  moderate_ssp245:
    'Moderate mid-century warming (+2.0 °C) with 10% less rainfall across the year and moderately elevated atmospheric CO₂.',
  severe_ssp585:
    'High-end warming (+4.0 °C) with 20% less rainfall across the year, including the partial water-saving effect of elevated CO₂ on plant leaves.',
  severe_no_co2:
    'Same severe warming (+4.0 °C) and 20% rainfall drop, but without plant CO₂ water-saving — showing the full physical drying pressure.',
  med_seasonal:
    'Warmer year-round (+2.5 °C) with 10% wetter winters (Dec–Feb) and 25% drier summers (Jun–Aug), sharpening seasonal water stress.',
  compound_drought:
    'Severe multi-year drought stress (+3.0 °C warming combined with 30% less annual rainfall) testing basin resilience.',
};

const VULN_LAYER_LABELS: Record<VulnerabilityLayer, string> = {
  pathway: 'Dominant Risk Pathway',
  leaching: 'Groundwater Leaching Risk (Mobile Compounds, e.g. Nitrates)',
  washoff: 'Surface Wash-Off Risk (Soil-Bound Compounds, e.g. Copper & Sediment)',
  agreement: 'Model Agreement',
};

function confidenceLabel(agree: number): string {
  if (agree >= 5) return 'High confidence (5/5 models agree)';
  if (agree === 4) return 'Good confidence (4/5 models agree)';
  if (agree === 3) return 'Moderate confidence (3/5 models agree)';
  return `Uncertain (${agree}/5 models agree)`;
}

export class CratiTwinExplorer {
  private root: HTMLElement;
  private dataBase: string;

  /** Default to Stakeholder Impact for immediate clarity to citizens and decision-makers. */
  private perspective: PerspectiveMode = 'stakeholder';
  private tab: ExplorerTab = 'climate';
  private scenarioId = 'severe_ssp585';
  private co2CompareMode = false;
  private climateVar: ClimateVarKey = 'water_yld';
  private vulnLayer: VulnerabilityLayer = 'pathway';
  private selectedLsuId: number | null = null;

  private manifest!: CratiManifest;
  private climateIndex!: ClimateIndex;
  private climateCache = new Map<string, ClimateScenarioData>();
  private vulnData!: VulnerabilityData;
  private lsusGeo!: GeoJSON.FeatureCollection<GeoJSON.Geometry, LsuFeatureProps>;
  private channelsGeo!: GeoJSON.FeatureCollection;
  private gaugesGeo!: GeoJSON.FeatureCollection<GeoJSON.Point, GaugeFeatureProps>;

  private map!: L.Map;
  private basemapLayer: L.TileLayer | null = null;
  private lsuLayer: L.GeoJSON | null = null;
  private channelLayer: L.GeoJSON | null = null;
  private gaugeLayer: L.LayerGroup | null = null;
  private lsuPropsById = new Map<number, LsuFeatureProps>();

  constructor(root: HTMLElement) {
    this.root = root;
    this.dataBase = (root.dataset.base ?? '/data/crati-twin').replace(/\/$/, '');
    this.boot();
  }

  private async fetchJson<T>(relPath: string): Promise<T> {
    const res = await fetch(`${this.dataBase}/${relPath}`);
    if (!res.ok) throw new Error(`Failed to load ${relPath} (${res.status})`);
    return (await res.json()) as T;
  }

  private async ensureScenario(sid: string): Promise<ClimateScenarioData> {
    const cached = this.climateCache.get(sid);
    if (cached) return cached;
    const data = await this.fetchJson<ClimateScenarioData>(`climate/${sid}.json`);
    this.climateCache.set(sid, data);
    return data;
  }

  private async boot(): Promise<void> {
    this.root.innerHTML = `<div class="ct-status">Loading Crati River Basin map (278 sub-catchments)…</div>`;
    try {
      const [manifest, climateIndex, lsusGeo, channelsGeo, gaugesGeo, initScen, vulnData] =
        await Promise.all([
          this.fetchJson<CratiManifest>('manifest.json'),
          this.fetchJson<ClimateIndex>('climate/index.json'),
          this.fetchJson<GeoJSON.FeatureCollection<GeoJSON.Geometry, LsuFeatureProps>>(
            'geo/lsus.geojson',
          ),
          this.fetchJson<GeoJSON.FeatureCollection>('geo/channels.geojson'),
          this.fetchJson<GeoJSON.FeatureCollection<GeoJSON.Point, GaugeFeatureProps>>(
            'geo/gauges.geojson',
          ),
          this.ensureScenario(this.scenarioId),
          this.fetchJson<VulnerabilityData>('vulnerability/unit_load.json'),
        ]);

      this.manifest = manifest;
      this.climateIndex = climateIndex;
      this.lsusGeo = lsusGeo;
      this.channelsGeo = channelsGeo;
      this.gaugesGeo = gaugesGeo;
      this.climateCache.set(this.scenarioId, initScen);
      this.vulnData = vulnData;

      for (const f of lsusGeo.features) {
        this.lsuPropsById.set(f.properties.lsu_id, f.properties);
      }

      this.renderShell();
      this.initMap();
      this.renderControls();
      this.renderKpis();
      this.updateMapStyles();
      this.renderLegend();
      this.renderDrawer();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.root.innerHTML = `<div class="ct-status">Could not load map data: ${escapeHtml(msg)}</div>`;
    }
  }

  private renderShell(): void {
    this.root.innerHTML = `
      <div class="ct-shell">
        <div class="ct-toolbar" role="region" aria-label="Explorer navigation and perspective">
          <div class="ct-tabs" role="tablist" aria-label="Digital Twin themes">
            <button type="button" class="ct-btn" role="tab" data-tab="climate" aria-selected="true">
              Future Water Availability
            </button>
            <button type="button" class="ct-btn" role="tab" data-tab="vulnerability" aria-selected="false">
              Agricultural Pollution Risk
            </button>
          </div>
          <div class="ct-perspective" role="group" aria-label="View mode">
            <span class="ct-perspective-label">View:</span>
            <button type="button" class="ct-btn" data-perspective="stakeholder" aria-pressed="true">
              Stakeholder Impact
            </button>
            <button type="button" class="ct-btn" data-perspective="scientific" aria-pressed="false">
              Scientific Metrics
            </button>
          </div>
        </div>

        <div class="ct-subcontrols" data-slot="subcontrols"></div>
        <div class="ct-kpis" data-slot="kpis"></div>

        <div class="ct-workspace">
          <div class="ct-map-wrap">
            <label class="ct-basemap-toggle">
              <input type="checkbox" data-slot="basemap-toggle" />
              <span>Show base map</span>
            </label>
            <div class="ct-map" data-slot="map" aria-label="Interactive map of the Crati River Basin"></div>
            <div class="ct-legend" data-slot="legend"></div>
          </div>
          <aside class="ct-drawer" data-slot="drawer" aria-live="polite"></aside>
        </div>
      </div>
    `;

    this.root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.tab as ExplorerTab;
        if (next === this.tab) return;
        this.tab = next;
        this.root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => {
          b.setAttribute('aria-selected', String(b.dataset.tab === this.tab));
        });
        this.renderControls();
        this.renderKpis();
        this.updateMapStyles();
        this.renderLegend();
        this.renderDrawer();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-perspective]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.perspective as PerspectiveMode;
        if (next === this.perspective) return;
        this.perspective = next;
        this.root.querySelectorAll<HTMLButtonElement>('[data-perspective]').forEach((b) => {
          b.setAttribute('aria-pressed', String(b.dataset.perspective === this.perspective));
        });
        this.renderKpis();
        this.updateMapStyles();
        this.renderLegend();
        this.renderDrawer();
      });
    });
  }

  private initMap(): void {
    const mapEl = this.root.querySelector<HTMLElement>('[data-slot="map"]');
    if (!mapEl) return;

    this.map = L.map(mapEl, {
      scrollWheelZoom: false,
      attributionControl: true,
    });

    // Clean solid surface by default (zero external tiles / zero watermark).
    // Optional key-free Esri World Light/Dark Gray Base toggled by the user.
    const isDark =
      document.documentElement.classList.contains('dark') ||
      (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const esriUrl = isDark
      ? 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}'
      : 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}';

    this.basemapLayer = L.tileLayer(esriUrl, {
      attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
      maxZoom: 16,
      opacity: 0.78,
    });

    const toggleEl = this.root.querySelector<HTMLInputElement>('[data-slot="basemap-toggle"]');
    toggleEl?.addEventListener('change', () => {
      if (!this.basemapLayer) return;
      if (toggleEl.checked) {
        this.basemapLayer.addTo(this.map);
        this.basemapLayer.bringToBack();
      } else {
        this.map.removeLayer(this.basemapLayer);
      }
    });

    this.lsuLayer = L.geoJSON(this.lsusGeo, {
      style: (feat) => this.styleForFeature(feat as GeoJSON.Feature<GeoJSON.Geometry, LsuFeatureProps>),
      onEachFeature: (feat, layer) => {
        const props = (feat as GeoJSON.Feature<GeoJSON.Geometry, LsuFeatureProps>).properties;
        layer.on({
          mouseover: (e) => {
            const target = e.target as L.Path;
            target.setStyle({ weight: 2, color: '#111111' });
            target.bringToFront();
            this.channelLayer?.bringToFront();
            layer.bindTooltip(this.buildTooltip(props), { sticky: true }).openTooltip();
          },
          mouseout: (e) => {
            const target = e.target as L.Path;
            const isSel = this.selectedLsuId === props.lsu_id;
            target.setStyle({
              weight: isSel ? 2.4 : 0.6,
              color: isSel ? '#000000' : '#4a5250',
            });
          },
          click: () => {
            this.selectedLsuId = props.lsu_id;
            this.updateMapStyles();
            this.renderDrawer();
          },
        });
      },
    }).addTo(this.map);

    this.channelLayer = L.geoJSON(this.channelsGeo, {
      style: { color: '#1c4f78', weight: 1.6, opacity: 0.85 },
      interactive: false,
    }).addTo(this.map);

    this.gaugeLayer = L.layerGroup().addTo(this.map);
    for (const f of this.gaugesGeo.features) {
      const [lng, lat] = f.geometry.coordinates;
      const p = f.properties;
      const isPrimary = p.role === 'primary_outlet';
      const marker = L.circleMarker([lat, lng], {
        radius: isPrimary ? 7.5 : 5.5,
        fillColor: isPrimary ? '#2b6a8c' : '#7d6340',
        color: '#ffffff',
        weight: 2,
        fillOpacity: 0.95,
      });
      const cleanName = p.station_name.replace(/\s*\([^)]*\)/g, '');
      const roleNote = isPrimary
        ? 'Primary basin outlet station (2020–2026 accuracy: KGE 0.76, long-term flow volume within 8%).'
        : 'Internal river monitoring station used to verify storm and recession timing (local water withdrawals affect total volume).';
      marker.bindPopup(
        `<strong>${escapeHtml(cleanName)}</strong><br/>` +
          `Draining area: ${p.drainage_area_km2.toFixed(0)} km²<br/>` +
          `<span style="color:var(--color-text-muted)">${roleNote}</span>`,
      );
      marker.addTo(this.gaugeLayer);
    }

    this.map.fitBounds(this.lsuLayer.getBounds(), { padding: [16, 16] });
  }

  private renderControls(): void {
    const slot = this.root.querySelector<HTMLElement>('[data-slot="subcontrols"]');
    if (!slot) return;

    if (this.tab === 'climate') {
      const scenBtns = this.climateIndex.scenarios
        .map(
          (s) =>
            `<button type="button" class="ct-pill" data-scenario="${s.scenario_id}" aria-pressed="${!this.co2CompareMode && this.scenarioId === s.scenario_id}">${escapeHtml(SCENARIO_LABELS[s.scenario_id] ?? s.label)}</button>`,
        )
        .join('');

      const varBtns = (Object.keys(CLIMATE_VAR_LABELS) as ClimateVarKey[])
        .map(
          (k) =>
            `<button type="button" class="ct-pill" data-cvar="${k}" aria-pressed="${this.climateVar === k}">${escapeHtml(CLIMATE_VAR_LABELS[k])}</button>`,
        )
        .join('');

      const activeDesc = this.co2CompareMode
        ? 'Shows how much plant water-saving under higher atmospheric CO₂ softens severe warming losses (in percentage points).'
        : (SCENARIO_DESCRIPTIONS[this.scenarioId] ?? '');

      slot.innerHTML = `
        <div class="ct-control-row">
          <span class="ct-control-label">Scenario:</span>
          ${scenBtns}
          <button type="button" class="ct-pill ct-pill-co2" data-co2-compare="true" aria-pressed="${this.co2CompareMode}">
            Plant CO₂ Water-Saving Effect
          </button>
        </div>
        <div class="ct-control-row">
          <span class="ct-control-label">Indicator:</span>
          ${varBtns}
        </div>
        <p class="ct-scenario-desc">${escapeHtml(activeDesc)}</p>
      `;

      slot.querySelectorAll<HTMLButtonElement>('[data-scenario]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          this.co2CompareMode = false;
          this.scenarioId = btn.dataset.scenario!;
          await this.ensureScenario(this.scenarioId);
          this.renderControls();
          this.renderKpis();
          this.updateMapStyles();
          this.renderLegend();
          this.renderDrawer();
        });
      });

      slot.querySelector<HTMLButtonElement>('[data-co2-compare]')?.addEventListener('click', async () => {
        this.co2CompareMode = !this.co2CompareMode;
        if (this.co2CompareMode) {
          await Promise.all([
            this.ensureScenario('severe_ssp585'),
            this.ensureScenario('severe_no_co2'),
          ]);
        }
        this.renderControls();
        this.renderKpis();
        this.updateMapStyles();
        this.renderLegend();
        this.renderDrawer();
      });

      slot.querySelectorAll<HTMLButtonElement>('[data-cvar]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.climateVar = btn.dataset.cvar as ClimateVarKey;
          this.renderControls();
          this.renderKpis();
          this.updateMapStyles();
          this.renderLegend();
          this.renderDrawer();
        });
      });
    } else {
      const layerBtns = (Object.keys(VULN_LAYER_LABELS) as VulnerabilityLayer[])
        .map(
          (k) =>
            `<button type="button" class="ct-pill" data-vlayer="${k}" aria-pressed="${this.vulnLayer === k}">${escapeHtml(VULN_LAYER_LABELS[k])}</button>`,
        )
        .join('');

      slot.innerHTML = `
        <div class="ct-control-row">
          <span class="ct-control-label">Map layer:</span>
          ${layerBtns}
        </div>
        <p class="ct-scenario-desc">Shows intrinsic natural vulnerability of each sub-catchment under a standardized reference load (not live measured chemical concentrations).</p>
      `;

      slot.querySelectorAll<HTMLButtonElement>('[data-vlayer]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.vulnLayer = btn.dataset.vlayer as VulnerabilityLayer;
          this.renderControls();
          this.renderKpis();
          this.updateMapStyles();
          this.renderLegend();
          this.renderDrawer();
        });
      });
    }
  }

  private getLsuClimateDelta(lsuId: number): number {
    const key = String(lsuId);
    if (this.co2CompareMode) {
      const s850 = this.climateCache.get('severe_ssp585');
      const s400 = this.climateCache.get('severe_no_co2');
      if (!s850 || !s400) return 0;
      return (
        s850.lsus[key][this.climateVar].delta_pct_median -
        s400.lsus[key][this.climateVar].delta_pct_median
      );
    }
    const sc = this.climateCache.get(this.scenarioId);
    return sc ? sc.lsus[key][this.climateVar].delta_pct_median : 0;
  }

  private styleForFeature(
    feat: GeoJSON.Feature<GeoJSON.Geometry, LsuFeatureProps>,
  ): L.PathOptions {
    const id = feat.properties.lsu_id;
    let fillColor = '#d8d5cc';

    if (this.tab === 'climate') {
      const val = this.getLsuClimateDelta(id);
      if (this.co2CompareMode) {
        fillColor = co2BufferColor(val);
      } else if (this.perspective === 'stakeholder') {
        fillColor = climateStakeholderRisk(val).color;
      } else {
        const lim = this.climateVar === 'et' ? 30 : this.climateVar === 'jja_sw' ? 50 : 75;
        fillColor = climateDeltaColor(val, lim);
      }
    } else {
      const v = this.vulnData.lsus[String(id)];
      if (v) {
        if (this.vulnLayer === 'pathway') {
          fillColor =
            this.perspective === 'stakeholder'
              ? STAKEHOLDER_ACTION_ZONES[v.dominant_pathway].color
              : PATHWAY_COLORS[v.dominant_pathway];
        } else if (this.vulnLayer === 'leaching') {
          fillColor = leachingColor(v.leaching_g_ha.median);
        } else if (this.vulnLayer === 'washoff') {
          fillColor = washoffColor(v.washoff_g_ha.median);
        } else {
          fillColor = AGREEMENT_COLORS[v.pathway_agreement] ?? '#f5f5f5';
        }
      }
    }

    const isSelected = this.selectedLsuId === id;
    return {
      fillColor,
      fillOpacity: 0.84,
      color: isSelected ? '#000000' : '#4a5250',
      weight: isSelected ? 2.4 : 0.6,
    };
  }

  private updateMapStyles(): void {
    if (!this.lsuLayer) return;
    this.lsuLayer.setStyle((feat) =>
      this.styleForFeature(feat as GeoJSON.Feature<GeoJSON.Geometry, LsuFeatureProps>),
    );
  }

  private buildTooltip(props: LsuFeatureProps): string {
    const id = props.lsu_id;
    const title = `<strong>${escapeHtml(props.municipality)}</strong> (Sub-catchment ${id})`;
    if (this.tab === 'climate') {
      const val = this.getLsuClimateDelta(id);
      if (this.co2CompareMode) {
        return `${title}: CO₂ buffer <strong>${val >= 0 ? '+' : ''}${val.toFixed(1)} pp</strong>`;
      }
      if (this.perspective === 'stakeholder') {
        const risk = climateStakeholderRisk(val);
        return `${title}: ${risk.label} (${val >= 0 ? '+' : ''}${val.toFixed(1)}%)`;
      }
      return `${title}: ${CLIMATE_VAR_LABELS[this.climateVar]} <strong>${val >= 0 ? '+' : ''}${val.toFixed(1)}%</strong>`;
    }
    const v = this.vulnData.lsus[String(id)];
    if (!v) return title;
    if (this.perspective === 'stakeholder') {
      const az = STAKEHOLDER_ACTION_ZONES[v.dominant_pathway];
      return `${title}: ${az.shortLabel} — ${confidenceLabel(v.pathway_agreement)}`;
    }
    return `${title}: ${v.dominant_pathway} (Leaching ${v.leaching_g_ha.median.toFixed(1)} | Wash-off ${v.washoff_g_ha.median.toFixed(2)} g/ha/yr)`;
  }

  private renderKpis(): void {
    const slot = this.root.querySelector<HTMLElement>('[data-slot="kpis"]');
    if (!slot) return;

    if (this.tab === 'climate') {
      if (this.co2CompareMode) {
        const s850 = this.climateCache.get('severe_ssp585')!;
        const s400 = this.climateCache.get('severe_no_co2')!;
        const wyDiff =
          s850.basin_summary.water_yld.delta_pct_median -
          s400.basin_summary.water_yld.delta_pct_median;
        const percDiff =
          s850.basin_summary.perc.delta_pct_median - s400.basin_summary.perc.delta_pct_median;
        const etDiff =
          s850.basin_summary.et.delta_pct_median - s400.basin_summary.et.delta_pct_median;
        const swDiff =
          s850.basin_summary.jja_sw.delta_pct_median - s400.basin_summary.jja_sw.delta_pct_median;
        slot.innerHTML = `
          ${kpiCard('Water Availability Buffer', `${wyDiff >= 0 ? '+' : ''}${wyDiff.toFixed(1)} pp`, 'Relief from plant CO₂ water-saving')}
          ${kpiCard('Groundwater Recharge Buffer', `${percDiff >= 0 ? '+' : ''}${percDiff.toFixed(1)} pp`, 'Extra deep-soil replenishment retained')}
          ${kpiCard('Crop & Forest Water Use', `${etDiff >= 0 ? '+' : ''}${etDiff.toFixed(1)} pp`, 'Reduced leaf water loss under higher CO₂')}
          ${kpiCard('Summer Soil-Moisture Buffer', `${swDiff >= 0 ? '+' : ''}${swDiff.toFixed(1)} pp`, 'Jun–Aug root-zone moisture retained')}
        `;
        return;
      }

      const sc = this.climateCache.get(this.scenarioId)!;
      const b = sc.basin_summary;
      if (this.perspective === 'stakeholder') {
        const wyRisk = climateStakeholderRisk(b.water_yld.delta_pct_median);
        const percRisk = climateStakeholderRisk(b.perc.delta_pct_median);
        const swRisk = climateStakeholderRisk(b.jja_sw.delta_pct_median);
        slot.innerHTML = `
          ${kpiCard('River Supply Stress', wyRisk.tier, `${b.water_yld.delta_pct_median >= 0 ? '+' : ''}${b.water_yld.delta_pct_median.toFixed(1)}% total water availability`)}
          ${kpiCard('Groundwater Recharge Risk', percRisk.tier, `${b.perc.delta_pct_median >= 0 ? '+' : ''}${b.perc.delta_pct_median.toFixed(1)}% aquifer replenishment`)}
          ${kpiCard('Summer Crop Drought Risk', swRisk.tier, `${b.jja_sw.delta_pct_median >= 0 ? '+' : ''}${b.jja_sw.delta_pct_median.toFixed(1)}% summer soil moisture`)}
          ${kpiCard('Mountain Snowpack Change', `${b.snofall.delta_pct_median.toFixed(0)}%`, `${b.snofall.baseline_median.toFixed(0)} → ${b.snofall.scenario_median?.toFixed(0) ?? '—'} mm/yr snowfall`)}
        `;
      } else {
        slot.innerHTML = `
          ${kpiCard('Total Water Availability', fmtDelta(b.water_yld), `5-model range [${b.water_yld.delta_pct_min.toFixed(1)}%, ${b.water_yld.delta_pct_max.toFixed(1)}%]`)}
          ${kpiCard('Groundwater Recharge', fmtDelta(b.perc), `5-model range [${b.perc.delta_pct_min.toFixed(1)}%, ${b.perc.delta_pct_max.toFixed(1)}%]`)}
          ${kpiCard('Evapotranspiration', fmtDelta(b.et), `5-model range [${b.et.delta_pct_min.toFixed(1)}%, ${b.et.delta_pct_max.toFixed(1)}%]`)}
          ${kpiCard('Summer Soil Moisture (Jun–Aug)', fmtDelta(b.jja_sw), `5-model range [${b.jja_sw.delta_pct_min.toFixed(1)}%, ${b.jja_sw.delta_pct_max.toFixed(1)}%]`)}
        `;
      }
    } else {
      const bs = this.vulnData.basin_summary_g_ha_yr;
      const ag = this.vulnData.pathway_agreement_counts;
      const highAgree = (ag['5'] ?? 0) + (ag['4'] ?? 0);
      const pc = this.vulnData.pathway_counts;
      if (this.perspective === 'stakeholder') {
        slot.innerHTML = `
          ${kpiCard('Combined Priority Zones', `${pc['Dual-Risk']} / 278`, 'Sub-catchments with both leaching & wash-off risk')}
          ${kpiCard('Groundwater Protection Zones', `${pc['Leaching-Dominated']} / 278`, 'Subsurface leaching dominated')}
          ${kpiCard('Erosion Buffer Zones', `${pc['Wash-Off-Dominated']} / 278`, 'Surface runoff & sediment wash-off dominated')}
          ${kpiCard('High Model Confidence', `${highAgree} / 278 (${((100 * highAgree) / 278).toFixed(0)}%)`, 'At least 4 of 5 models agree')}
        `;
      } else {
        slot.innerHTML = `
          ${kpiCard('Groundwater Leaching (Basin)', `${bs.mob_subsurf.median.toFixed(1)} g/ha/yr`, `5-model range [${bs.mob_subsurf.min.toFixed(1)}, ${bs.mob_subsurf.max.toFixed(1)}]`)}
          ${kpiCard('Surface Wash-Off (Basin)', `${bs.sorb_washoff_total.median.toFixed(2)} g/ha/yr`, `Dissolved ${bs.sorb_surq.median.toFixed(2)} + Soil-bound ${bs.sorb_sed_posthoc.median.toFixed(2)}`)}
          ${kpiCard('Basin Median Thresholds', `${this.vulnData.thresholds_g_ha_yr.leaching_median.toFixed(1)} / ${this.vulnData.thresholds_g_ha_yr.washoff_median.toFixed(2)}`, 'Leaching / Wash-off (g/ha/yr)')}
          ${kpiCard('Model Agreement', `${highAgree} / 278 ≥ 4/5`, `High confidence (5/5) in ${ag['5'] ?? 0} sub-catchments`)}
        `;
      }
    }
  }

  private renderLegend(): void {
    const slot = this.root.querySelector<HTMLElement>('[data-slot="legend"]');
    if (!slot) return;

    if (this.tab === 'climate') {
      if (this.co2CompareMode) {
        slot.innerHTML = `
          <div class="ct-legend-title">Plant CO₂ Water-Saving Effect — ${escapeHtml(CLIMATE_VAR_LABELS[this.climateVar])} (percentage points)</div>
          <div class="ct-legend-bar" style="background:linear-gradient(90deg, rgb(166,97,26), rgb(245,245,242) 50%, rgb(1,133,113), rgb(0,82,68));"></div>
          <div class="ct-legend-ticks"><span>−18 pp</span><span>0 pp</span><span>+9 pp</span><span>+18 pp (stronger buffer)</span></div>
        `;
        return;
      }
      if (this.perspective === 'stakeholder') {
        const tiers: Array<[string, string]> = [
          ['Critical (> 40% loss)', '#9e1f2c'],
          ['High (20–40% loss)', '#d96b38'],
          ['Moderate (5–20% loss)', '#d9a441'],
          ['Low (< 5% loss or stable)', '#3f7d63'],
        ];
        slot.innerHTML = `
          <div class="ct-legend-title">Water Supply Stress Risk — ${escapeHtml(CLIMATE_VAR_LABELS[this.climateVar])}</div>
          <div class="ct-legend-swatches">
            ${tiers.map(([lbl, col]) => `<span class="ct-swatch-item"><span class="ct-swatch" style="background:${col}"></span>${lbl}</span>`).join('')}
          </div>
        `;
        return;
      }
      const lim = this.climateVar === 'et' ? 30 : this.climateVar === 'jja_sw' ? 50 : 75;
      slot.innerHTML = `
        <div class="ct-legend-title">Projected Change (%) — ${escapeHtml(CLIMATE_VAR_LABELS[this.climateVar])}</div>
        <div class="ct-legend-bar" style="background:linear-gradient(90deg, rgb(146,28,39), rgb(214,96,77), rgb(247,244,240) 50%, rgb(67,147,195), rgb(25,86,142));"></div>
        <div class="ct-legend-ticks"><span>−${lim}%</span><span>−${Math.round(lim / 2)}%</span><span>0%</span><span>+${Math.round(lim / 2)}%</span><span>+${lim}%</span></div>
      `;
    } else {
      if (this.vulnLayer === 'pathway') {
        const classes: PathwayClass[] = [
          'Dual-Risk',
          'Leaching-Dominated',
          'Wash-Off-Dominated',
          'Low-Export',
        ];
        slot.innerHTML = `
          <div class="ct-legend-title">${this.perspective === 'stakeholder' ? 'Recommended Action Zone' : 'Dominant Risk Pathway'}</div>
          <div class="ct-legend-swatches">
            ${classes
              .map((cls) => {
                const lbl =
                  this.perspective === 'stakeholder'
                    ? STAKEHOLDER_ACTION_ZONES[cls].shortLabel
                    : cls;
                return `<span class="ct-swatch-item"><span class="ct-swatch" style="background:${PATHWAY_COLORS[cls]}"></span>${escapeHtml(lbl)}</span>`;
              })
              .join('')}
          </div>
        `;
      } else if (this.vulnLayer === 'leaching') {
        slot.innerHTML = `
          <div class="ct-legend-title">Groundwater Leaching Risk — Mobile Compounds (g/ha/yr per 1 kg/ha/yr reference load)</div>
          <div class="ct-legend-bar" style="background:linear-gradient(90deg, rgb(255,255,217), rgb(199,233,180), rgb(65,182,196), rgb(34,94,168), rgb(8,29,88));"></div>
          <div class="ct-legend-ticks"><span>0</span><span>25</span><span>50</span><span>75</span><span>≥ 95 g/ha/yr</span></div>
        `;
      } else if (this.vulnLayer === 'washoff') {
        slot.innerHTML = `
          <div class="ct-legend-title">Surface Wash-Off Risk — Soil-Bound Compounds (g/ha/yr per 1 kg/ha/yr reference load)</div>
          <div class="ct-legend-bar" style="background:linear-gradient(90deg, rgb(255,255,204), rgb(254,217,118), rgb(253,141,60), rgb(227,26,28), rgb(128,0,38));"></div>
          <div class="ct-legend-ticks"><span>0</span><span>5</span><span>11</span><span>17</span><span>≥ 22 g/ha/yr</span></div>
        `;
      } else {
        slot.innerHTML = `
          <div class="ct-legend-title">Model Agreement across 5 independent calibrated configurations</div>
          <div class="ct-legend-swatches">
            ${[
              [5, 'High confidence (5/5)'],
              [4, 'Good confidence (4/5)'],
              [3, 'Moderate (3/5)'],
              [2, 'Low (2/5)'],
              [1, 'Uncertain (≤ 1/5)'],
            ]
              .map(
                ([k, lbl]) =>
                  `<span class="ct-swatch-item"><span class="ct-swatch" style="background:${AGREEMENT_COLORS[Number(k)]}"></span>${lbl}</span>`,
              )
              .join('')}
          </div>
        `;
      }
    }
  }

  private renderDrawer(): void {
    const slot = this.root.querySelector<HTMLElement>('[data-slot="drawer"]');
    if (!slot) return;

    if (this.selectedLsuId === null) {
      slot.innerHTML = `
        <h3>Click any sub-catchment</h3>
        <p style="font-family:var(--font-body);font-size:0.94rem;color:var(--color-text-muted);">
          Select any of the <strong>${this.manifest.n_lsus} sub-catchments</strong> on the map to inspect
          local water-supply stress, agricultural pollution pathways, and recommended management actions.
        </p>
        <p style="font-family:var(--font-body);font-size:0.9rem;color:var(--color-text-muted);">
          You can also click any of the <strong>4 river monitoring stations</strong> to see how the model
          was checked against real observations.
        </p>
        <div class="ct-disclaimer">
          Every map summarizes <strong>${this.manifest.ensemble.size} independent calibrated model configurations</strong>
          so you can see both the central projection and how strongly the models agree.
        </div>
      `;
      return;
    }

    const props = this.lsuPropsById.get(this.selectedLsuId);
    if (!props) return;
    const key = String(props.lsu_id);

    const otherMunis = (props.municipalities ?? []).filter((m) => m !== props.municipality);
    const alsoCoversHtml =
      otherMunis.length > 0
        ? `<div class="ct-drawer-meta-wide"><dt>Also covers</dt><dd>${escapeHtml(otherMunis.join(', '))}</dd></div>`
        : '';

    const headerHtml = `
      <h3>${escapeHtml(props.municipality)}</h3>
      <p class="ct-drawer-sub">Sub-catchment ${props.lsu_id}</p>
      <dl class="ct-drawer-meta">
        <div><dt>Watershed zone</dt><dd>Zone #${props.subbasin_id}</dd></div>
        <div><dt>Area</dt><dd>${props.area_km2.toFixed(2)} km²</dd></div>
        <div><dt>Dominant land cover</dt><dd>${escapeHtml(formatLanduse(props.dominant_lu))}</dd></div>
        <div><dt>Agricultural share</dt><dd>${(props.ag_frac * 100).toFixed(0)}%</dd></div>
        ${alsoCoversHtml}
      </dl>
    `;

    if (this.tab === 'climate') {
      const sc = this.climateCache.get(this.scenarioId)!;
      const rec = sc.lsus[key];

      if (this.co2CompareMode) {
        const s850 = this.climateCache.get('severe_ssp585')!.lsus[key];
        const s400 = this.climateCache.get('severe_no_co2')!.lsus[key];
        const rows = (Object.keys(CLIMATE_VAR_LABELS) as ClimateVarKey[])
          .map((k) => {
            const diff = s850[k].delta_pct_median - s400[k].delta_pct_median;
            return `<li class="ct-metric-row">
              <span>${escapeHtml(CLIMATE_VAR_LABELS[k])}<span class="ct-metric-sub">With CO₂ buffer: ${s850[k].delta_pct_median.toFixed(1)}% vs. without: ${s400[k].delta_pct_median.toFixed(1)}%</span></span>
              <strong>${diff >= 0 ? '+' : ''}${diff.toFixed(1)} pp</strong>
            </li>`;
          })
          .join('');
        slot.innerHTML = `${headerHtml}<ul class="ct-metric-list">${rows}</ul>`;
        return;
      }

      if (this.perspective === 'stakeholder') {
        const val = rec[this.climateVar].delta_pct_median;
        const risk = climateStakeholderRisk(val);
        slot.innerHTML = `
          ${headerHtml}
          <span class="ct-badge" style="background:${risk.color}">${escapeHtml(risk.label)}</span>
          <ul class="ct-metric-list">
            <li class="ct-metric-row"><span>Total Water Availability</span><strong>${fmtDelta(rec.water_yld)}</strong></li>
            <li class="ct-metric-row"><span>Groundwater Recharge</span><strong>${fmtDelta(rec.perc)}</strong></li>
            <li class="ct-metric-row"><span>Summer Soil Moisture (Jun–Aug)</span><strong>${fmtDelta(rec.jja_sw)}</strong></li>
          </ul>
          <div class="ct-bmp-card">
            <h4>Local Adaptation Guidance</h4>
            <p>${escapeHtml(risk.guidance)}</p>
          </div>
        `;
      } else {
        const rows = (Object.keys(CLIMATE_VAR_LABELS) as ClimateVarKey[])
          .map((k) => {
            const d = rec[k];
            return `<li class="ct-metric-row">
              <span>${escapeHtml(CLIMATE_VAR_LABELS[k])}<span class="ct-metric-sub">Baseline ${d.baseline_median.toFixed(0)} mm/yr · Range [${d.delta_pct_min.toFixed(1)}%, ${d.delta_pct_max.toFixed(1)}%] · ${d.sign_agreement ?? 5}/5 agree on direction</span></span>
              <strong>${fmtDelta(d)}</strong>
            </li>`;
          })
          .join('');
        slot.innerHTML = `${headerHtml}<ul class="ct-metric-list">${rows}</ul>`;
      }
    } else {
      const v = this.vulnData.lsus[key];
      if (!v) return;
      const az = STAKEHOLDER_ACTION_ZONES[v.dominant_pathway];
      const badgeClass = v.dominant_pathway === 'Low-Export' ? 'ct-badge ct-badge-light' : 'ct-badge';

      if (this.perspective === 'stakeholder') {
        slot.innerHTML = `
          ${headerHtml}
          <span class="${badgeClass}" style="background:${az.color}">${escapeHtml(az.zone)}</span>
          <p style="font-family:var(--font-body);font-size:0.9rem;margin:0 0 var(--space-xs);">${escapeHtml(az.summary)}</p>
          <div class="ct-bmp-card">
            <h4>Recommended Best Management Practices</h4>
            <ul>${az.bmps.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>
          </div>
          <div class="ct-disclaimer">
            <strong>${escapeHtml(confidenceLabel(v.pathway_agreement))}</strong> across the 5 calibrated model configurations.
          </div>
        `;
      } else {
        slot.innerHTML = `
          ${headerHtml}
          <span class="${badgeClass}" style="background:${PATHWAY_COLORS[v.dominant_pathway]}">${escapeHtml(v.dominant_pathway)} · ${escapeHtml(confidenceLabel(v.pathway_agreement))}</span>
          <ul class="ct-metric-list">
            <li class="ct-metric-row">
              <span>Groundwater Leaching (Mobile)<span class="ct-metric-sub">5-model range [${v.leaching_g_ha.min.toFixed(2)}, ${v.leaching_g_ha.max.toFixed(2)}]</span></span>
              <strong>${v.leaching_g_ha.median.toFixed(2)} g/ha/yr</strong>
            </li>
            <li class="ct-metric-row">
              <span>Surface Wash-Off (Soil-Bound)<span class="ct-metric-sub">5-model range [${v.washoff_g_ha.min.toFixed(2)}, ${v.washoff_g_ha.max.toFixed(2)}]</span></span>
              <strong>${v.washoff_g_ha.median.toFixed(2)} g/ha/yr</strong>
            </li>
            <li class="ct-metric-row">
              <span>— Dissolved in surface runoff</span>
              <strong>${v.washoff_g_ha.surq_median.toFixed(2)} g/ha/yr</strong>
            </li>
            <li class="ct-metric-row">
              <span>— Attached to eroded soil</span>
              <strong>${v.washoff_g_ha.sed_posthoc_median.toFixed(2)} g/ha/yr</strong>
            </li>
          </ul>
          <div class="ct-disclaimer">
            Relative transport potential under a standardized 1 kg/ha/yr reference load (non-urban terrestrial area: ${(v.applied_area_frac * 100).toFixed(0)}% of sub-catchment).
          </div>
        `;
      }
    }
  }
}

function fmtDelta(d: { delta_pct_median: number }): string {
  return `${d.delta_pct_median >= 0 ? '+' : ''}${d.delta_pct_median.toFixed(1)}%`;
}

function kpiCard(label: string, value: string, sub: string): string {
  return `
    <div class="ct-kpi">
      <div class="ct-kpi-label">${escapeHtml(label)}</div>
      <div class="ct-kpi-value">${escapeHtml(value)}</div>
      <div class="ct-kpi-sub">${escapeHtml(sub)}</div>
    </div>
  `;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function mountCratiTwin(): void {
  const el = document.getElementById('crati-twin-root');
  if (el && !el.dataset.mounted) {
    el.dataset.mounted = 'true';
    new CratiTwinExplorer(el);
  }
}
