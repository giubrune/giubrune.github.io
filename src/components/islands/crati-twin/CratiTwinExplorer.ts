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
  type TwinLocale,
  climateDeltaColor,
  climateStakeholderRisk,
  co2BufferColor,
  formatLanduse,
  getStakeholderActionZone,
  leachingColor,
  leachingShiftColor,
  pathwayDisplayName,
  washoffColor,
} from './colorScales';

interface ExplorerStrings {
  loading: string;
  loadError: string;
  tabClimate: string;
  tabVuln: string;
  viewLabel: string;
  viewStakeholder: string;
  viewScientific: string;
  showBasemap: string;
  scenarioLabel: string;
  indicatorLabel: string;
  layerLabel: string;
  managementLabel: string;
  co2Button: string;
  co2Desc: string;
  irrButton: string;
  irrDesc: string;
  vulnDesc: string;
  leachingShiftLabel: string;
  leachingShiftShort: string;
  outsideIrrFootprint: string;
  irrFootprintSub: string;
  flippedNote: (from: string, to: string) => string;
  rainfedVsIrrSub: (rf: string, ir: string) => string;
  legendLeachingShift: string;
  legendLeachingShiftNone: string;
  subcatchment: string;
  climateVars: Record<ClimateVarKey, string>;
  scenarios: Record<string, { label: string; desc: string }>;
  vulnLayers: Record<VulnerabilityLayer, string>;
  primaryGaugeNote: string;
  diagGaugeNote: string;
  drainingArea: string;
  drawerEmptyTitle: string;
  drawerEmptyP1: (n: number) => string;
  drawerEmptyP2: string;
  drawerEmptyNote: (size: number) => string;
  zoneLabel: string;
  zoneValue: (id: number) => string;
  areaLabel: string;
  landCoverLabel: string;
  agShareLabel: string;
  alsoCoversLabel: string;
  adaptationTitle: string;
  bmpTitle: string;
  withCo2: string;
  withoutCo2: string;
  baselineLabel: string;
  rangeLabel: string;
  directionAgree: (n: number) => string;
  leachingMobile: string;
  washoffSorbed: string;
  dissolvedRunoff: string;
  attachedSoil: string;
  unitLoadNote: (pct: string) => string;
  confidenceNote: (lbl: string) => string;
  confidence: (n: number) => string;
  legendCo2Title: (v: string) => string;
  legendCo2High: string;
  legendRiskTitle: (v: string) => string;
  legendRiskTiers: Array<[string, string]>;
  legendSciClimateTitle: (v: string) => string;
  legendActionZone: string;
  legendDominantPathway: string;
  legendLeaching: string;
  legendWashoff: string;
  legendAgreement: string;
  legendAgreementTiers: Array<[number, string]>;
  kpiCo2: [string, string, string, string, string, string, string, string];
  kpiClimStake: [string, string, string, string, string, string, string, string];
  kpiVulnStake: [string, string, string, string, string, string, string, string];
  kpiVulnSci: [string, string, string, string, string, string, string];
}

const STRINGS: Record<TwinLocale, ExplorerStrings> = {
  en: {
    loading: 'Loading Crati River Basin map (278 sub-catchments)…',
    loadError: 'Could not load map data',
    tabClimate: 'Future Water Availability',
    tabVuln: 'Agricultural Pollution Risk',
    viewLabel: 'View:',
    viewStakeholder: 'Stakeholder Impact',
    viewScientific: 'Scientific Metrics',
    showBasemap: 'Show base map',
    scenarioLabel: 'Scenario:',
    indicatorLabel: 'Indicator:',
    layerLabel: 'Map layer:',
    managementLabel: 'Management:',
    co2Button: 'Plant CO₂ Water-Saving Effect',
    co2Desc:
      'Shows how much plant water-saving under higher atmospheric CO₂ softens severe warming losses (in percentage points).',
    irrButton: 'Include Sibari Plain Irrigation (Sprinkler / Drip)',
    irrDesc:
      'Pressurized irrigation (~326 mm/yr, May–Sep, eff = 0.85, zero tailwater runoff) applied to the 166 km² flat Sibari Plain agricultural footprint (102 sub-catchments).',
    vulnDesc:
      'Shows intrinsic natural vulnerability of each sub-catchment under a standardized reference load (not live measured chemical concentrations).',
    leachingShiftLabel: 'Mobile Leaching Shift vs. Rainfed',
    leachingShiftShort: 'Leaching vs. rainfed',
    outsideIrrFootprint: 'Outside Sibari irrigated footprint (0%)',
    irrFootprintSub: 'Sibari Plain pressurized irrigation footprint (~326 mm/yr)',
    flippedNote: (from, to) => `Risk class shifted: ${from} → ${to}`,
    rainfedVsIrrSub: (rf, ir) => `Rainfed ${rf} → Irrigated ${ir} g/ha/yr`,
    legendLeachingShift: 'Mobile Leaching Shift under Sibari Pressurized Irrigation (% vs. Rainfed)',
    legendLeachingShiftNone: '0% (non-irrigated)',
    subcatchment: 'Sub-catchment',
    climateVars: {
      water_yld: 'Total Water Availability',
      perc: 'Groundwater Recharge',
      jja_sw: 'Summer Soil Moisture (Jun–Aug)',
      et: 'Evapotranspiration (Land & Crop Water Use)',
    },
    scenarios: {
      moderate_ssp245: {
        label: 'Moderate Warming (+2 °C, −10% rain)',
        desc: 'Moderate mid-century warming (+2.0 °C) with 10% less rainfall across the year and moderately elevated atmospheric CO₂.',
      },
      severe_ssp585: {
        label: 'Severe Warming (+4 °C, −20% rain)',
        desc: 'High-end warming (+4.0 °C) with 20% less rainfall across the year, including the partial water-saving effect of elevated CO₂ on plant leaves.',
      },
      severe_no_co2: {
        label: 'Severe Warming without CO₂ Buffer',
        desc: 'Same severe warming (+4.0 °C) and 20% rainfall drop, but without plant CO₂ water-saving — showing the full physical drying pressure.',
      },
      med_seasonal: {
        label: 'Seasonal Shift (Wetter Winters, −25% Summer Rain)',
        desc: 'Warmer year-round (+2.5 °C) with 10% wetter winters (Dec–Feb) and 25% drier summers (Jun–Aug), sharpening seasonal water stress.',
      },
      compound_drought: {
        label: 'Extreme Multi-Year Drought (+3 °C, −30% rain)',
        desc: 'Severe multi-year drought stress (+3.0 °C warming combined with 30% less annual rainfall) testing basin resilience.',
      },
    },
    vulnLayers: {
      pathway: 'Dominant Risk Pathway',
      leaching: 'Groundwater Leaching Risk (Mobile Compounds, e.g. Nitrates)',
      leaching_shift: 'Leaching Shift (% vs. Rainfed)',
      washoff: 'Surface Wash-Off Risk (Soil-Bound Compounds, e.g. Copper & Sediment)',
      agreement: 'Model Agreement',
    },
    primaryGaugeNote:
      'Primary basin outlet station (2020–2026 accuracy: KGE 0.76, long-term flow volume within 8%).',
    diagGaugeNote:
      'Internal river monitoring station used to verify storm and recession timing (local water withdrawals affect total volume).',
    drainingArea: 'Draining area',
    drawerEmptyTitle: 'Click any sub-catchment',
    drawerEmptyP1: (n) =>
      `Select any of the <strong>${n} sub-catchments</strong> on the map to inspect local water-supply stress, agricultural pollution pathways, and recommended management actions.`,
    drawerEmptyP2:
      'You can also click any of the <strong>4 river monitoring stations</strong> to see how the model was checked against real observations.',
    drawerEmptyNote: (size) =>
      `Every map summarizes <strong>${size} independent calibrated model configurations</strong> so you can see both the central projection and how strongly the models agree.`,
    zoneLabel: 'Watershed zone',
    zoneValue: (id) => `Zone #${id}`,
    areaLabel: 'Area',
    landCoverLabel: 'Dominant land cover',
    agShareLabel: 'Agricultural share',
    alsoCoversLabel: 'Also covers',
    adaptationTitle: 'Local Adaptation Guidance',
    bmpTitle: 'Recommended Best Management Practices',
    withCo2: 'With CO₂ buffer',
    withoutCo2: 'without',
    baselineLabel: 'Baseline',
    rangeLabel: '5-model range',
    directionAgree: (n) => `${n}/5 agree on direction`,
    leachingMobile: 'Groundwater Leaching (Mobile)',
    washoffSorbed: 'Surface Wash-Off (Soil-Bound)',
    dissolvedRunoff: '— Dissolved in surface runoff',
    attachedSoil: '— Attached to eroded soil',
    unitLoadNote: (pct) =>
      `Relative transport potential under a standardized 1 kg/ha/yr reference load (non-urban terrestrial area: ${pct}% of sub-catchment).`,
    confidenceNote: (lbl) =>
      `<strong>${lbl}</strong> across the 5 calibrated model configurations.`,
    confidence: (agree) => {
      if (agree >= 5) return 'High confidence (5/5 models agree)';
      if (agree === 4) return 'Good confidence (4/5 models agree)';
      if (agree === 3) return 'Moderate confidence (3/5 models agree)';
      return `Uncertain (${agree}/5 models agree)`;
    },
    legendCo2Title: (v) => `Plant CO₂ Water-Saving Effect — ${v} (percentage points)`,
    legendCo2High: '+18 pp (stronger buffer)',
    legendRiskTitle: (v) => `Water Supply Stress Risk — ${v}`,
    legendRiskTiers: [
      ['Critical (> 40% loss)', '#9e1f2c'],
      ['High (20–40% loss)', '#d96b38'],
      ['Moderate (5–20% loss)', '#d9a441'],
      ['Low (< 5% loss or stable)', '#3f7d63'],
    ],
    legendSciClimateTitle: (v) => `Projected Change (%) — ${v}`,
    legendActionZone: 'Recommended Action Zone',
    legendDominantPathway: 'Dominant Risk Pathway',
    legendLeaching: 'Groundwater Leaching Risk — Mobile Compounds (g/ha/yr per 1 kg/ha/yr reference load)',
    legendWashoff: 'Surface Wash-Off Risk — Soil-Bound Compounds (g/ha/yr per 1 kg/ha/yr reference load)',
    legendAgreement: 'Model Agreement across 5 independent calibrated configurations',
    legendAgreementTiers: [
      [5, 'High confidence (5/5)'],
      [4, 'Good confidence (4/5)'],
      [3, 'Moderate (3/5)'],
      [2, 'Low (2/5)'],
      [1, 'Uncertain (≤ 1/5)'],
    ],
    kpiCo2: [
      'Water Availability Buffer',
      'Relief from plant CO₂ water-saving',
      'Groundwater Recharge Buffer',
      'Extra deep-soil replenishment retained',
      'Crop & Forest Water Use',
      'Reduced leaf water loss under higher CO₂',
      'Summer Soil-Moisture Buffer',
      'Jun–Aug root-zone moisture retained',
    ],
    kpiClimStake: [
      'River Supply Stress',
      'total water availability',
      'Groundwater Recharge Risk',
      'aquifer replenishment',
      'Summer Crop Drought Risk',
      'summer soil moisture',
      'Mountain Snowpack Change',
      'mm/yr snowfall',
    ],
    kpiVulnStake: [
      'Combined Priority Zones',
      'Sub-catchments with both leaching & wash-off risk',
      'Groundwater Protection Zones',
      'Subsurface leaching dominated',
      'Erosion Buffer Zones',
      'Surface runoff & sediment wash-off dominated',
      'High Model Confidence',
      'At least 4 of 5 models agree',
    ],
    kpiVulnSci: [
      'Groundwater Leaching (Basin)',
      'Surface Wash-Off (Basin)',
      'Dissolved',
      'Soil-bound',
      'Basin Median Thresholds',
      'Leaching / Wash-off (g/ha/yr)',
      'Model Agreement',
    ],
  },
  it: {
    loading: 'Caricamento della mappa del Bacino del Fiume Crati (278 sottobacini)…',
    loadError: 'Impossibile caricare i dati della mappa',
    tabClimate: 'Disponibilità Idrica Futura',
    tabVuln: 'Rischio Inquinamento Agricolo',
    viewLabel: 'Vista:',
    viewStakeholder: 'Impatto sul Territorio',
    viewScientific: 'Metriche Scientifiche',
    showBasemap: 'Mostra mappa di sfondo',
    scenarioLabel: 'Scenario:',
    indicatorLabel: 'Indicatore:',
    layerLabel: 'Livello mappa:',
    managementLabel: 'Gestione:',
    co2Button: 'Effetto Risparmio Idrico della CO₂',
    co2Desc:
      'Mostra quanto l’alterato comportamento traspirativo delle piante (chiusura stomatica) con CO₂ più alta attenui le perdite idriche dello scenario severo (in punti percentuali).',
    irrButton: 'Includi Irrigazione Piana di Sibari (Pioggia / Goccia)',
    irrDesc:
      'Irrigazione in pressione (~326 mm/anno, mag–set, efficienza 85%, nessun ruscellamento superficiale) sui 166 km² agricoli pianeggianti della Piana di Sibari (102 sottobacini).',
    vulnDesc:
      'Mostra la vulnerabilità naturale intrinseca di ogni sottobacino a parità di carico unitario di riferimento (non concentrazioni chimiche misurate in campo).',
    leachingShiftLabel: 'Variazione Lisciviazione vs. Non Irriguo',
    leachingShiftShort: 'Lisciviazione vs. non irriguo',
    outsideIrrFootprint: 'Fuori dal perimetro irriguo di Sibari (0%)',
    irrFootprintSub: 'Perimetro irriguo in pressione Piana di Sibari (~326 mm/anno)',
    flippedNote: (from, to) => `Classe di rischio variata: ${from} → ${to}`,
    rainfedVsIrrSub: (rf, ir) => `Non irriguo ${rf} → Irriguo ${ir} g/ha/anno`,
    legendLeachingShift: 'Variazione Lisciviazione con Irrigazione in Pressione a Sibari (% vs. Non Irriguo)',
    legendLeachingShiftNone: '0% (non irriguo)',
    subcatchment: 'Sottobacino',
    climateVars: {
      water_yld: 'Disponibilità Idrica Totale',
      perc: 'Ricarica della Falda',
      jja_sw: 'Umidità del Suolo Estiva (Giu–Ago)',
      et: 'Evapotraspirazione (Consumo Idrico di Suolo e Colture)',
    },
    scenarios: {
      moderate_ssp245: {
        label: 'Riscaldamento moderato (+2 °C, −10% piogge)',
        desc: 'Riscaldamento moderato (+2,0 °C) con il 10% di piogge in meno sull’anno e CO₂ moderatamente più alta.',
      },
      severe_ssp585: {
        label: 'Riscaldamento severo (+4 °C, −20% piogge)',
        desc: 'Riscaldamento marcato (+4,0 °C) e 20% di piogge in meno, includendo il parziale risparmio idrico fogliare legato alla CO₂.',
      },
      severe_no_co2: {
        label: 'Riscaldamento severo senza effetto CO₂',
        desc: 'Stesso riscaldamento (+4,0 °C) e −20% di piogge, ma senza chiusura stomatica da CO₂: è il riferimento cautelativo.',
      },
      med_seasonal: {
        label: 'Shift stagionale (inverni +10%, estati −25%)',
        desc: 'Clima più caldo tutto l’anno (+2,5 °C), con inverni più piovosi (+10% dic–feb) ed estati molto più secche (−25% giu–ago).',
      },
      compound_drought: {
        label: 'Siccità pluriennale estrema (+3 °C, −30% piogge)',
        desc: 'Siccità prolungata (+3,0 °C e −30% di piogge annue) per verificare la tenuta idrica del bacino in condizioni estreme.',
      },
    },
    vulnLayers: {
      pathway: 'Percorso di Rischio Dominante',
      leaching: 'Rischio Lisciviazione in Falda (es. Nitrati)',
      leaching_shift: 'Variazione Lisciviazione (% vs. Non Irriguo)',
      washoff: 'Rischio Ruscellamento Superficiale (es. Rame e Sedimenti)',
      agreement: 'Accordo tra i Modelli',
    },
    primaryGaugeNote:
      'Stazione principale alla sezione di chiusura del bacino (accuratezza 2020–2026: KGE 0,76, volume di lungo periodo entro l’8%).',
    diagGaugeNote:
      'Stazione idrometrica interna usata per verificare i tempi di piena e di esaurimento (prelievi locali influenzano i volumi totali).',
    drainingArea: 'Superficie sottesa',
    drawerEmptyTitle: 'Seleziona un sottobacino',
    drawerEmptyP1: (n) =>
      `Clicca su uno dei <strong>${n} sottobacini</strong> sulla mappa per leggere lo stress idrico locale, i percorsi di trasporto degli inquinanti agricoli e le pratiche consigliate.`,
    drawerEmptyP2:
      'Puoi anche cliccare sulle <strong>4 stazioni idrometriche</strong> per vedere il confronto con le portate misurate.',
    drawerEmptyNote: (size) =>
      `Ogni mappa riassume <strong>${size} parametrizzazioni calibrate indipendenti</strong>: così vedi sia la mediana sia quanto i modelli concordano.`,
    zoneLabel: 'Area di bacino',
    zoneValue: (id) => `Zona #${id}`,
    areaLabel: 'Superficie',
    landCoverLabel: 'Uso del suolo prevalente',
    agShareLabel: 'Quota agricola',
    alsoCoversLabel: 'Comprende anche',
    adaptationTitle: 'Indirizzi Locali di Adattamento',
    bmpTitle: 'Buone Pratiche Agricole Consigliate',
    withCo2: 'Con effetto CO₂',
    withoutCo2: 'senza',
    baselineLabel: 'Riferimento',
    rangeLabel: 'Intervallo 5 modelli',
    directionAgree: (n) => `${n}/5 concordano sul segno`,
    leachingMobile: 'Lisciviazione in Falda (Composti Mobili)',
    washoffSorbed: 'Ruscellamento Superficiale (Composti Adsorbiti)',
    dissolvedRunoff: '— Quota disciolta nel ruscellamento',
    attachedSoil: '— Quota legata ai sedimenti erosi',
    unitLoadNote: (pct) =>
      `Potenziale di trasporto relativo con carico unitario di riferimento da 1 kg/ha/anno (superficie terrestre non urbana: ${pct}% del sottobacino).`,
    confidenceNote: (lbl) =>
      `<strong>${lbl}</strong> tra le 5 parametrizzazioni calibrate del modello.`,
    confidence: (agree) => {
      if (agree >= 5) return 'Alta affidabilità (5/5 modelli concordi)';
      if (agree === 4) return 'Buona affidabilità (4/5 modelli concordi)';
      if (agree === 3) return 'Affidabilità moderata (3/5 modelli concordi)';
      return `Incerto (${agree}/5 modelli concordi)`;
    },
    legendCo2Title: (v) => `Effetto Risparmio Idrico della CO₂ — ${v} (punti percentuali)`,
    legendCo2High: '+18 pp (maggiore attenuazione)',
    legendRiskTitle: (v) => `Rischio di Deficit Idrico — ${v}`,
    legendRiskTiers: [
      ['Critico (> 40% di perdita)', '#9e1f2c'],
      ['Elevato (20–40% di perdita)', '#d96b38'],
      ['Moderato (5–20% di perdita)', '#d9a441'],
      ['Basso (< 5% o stabile)', '#3f7d63'],
    ],
    legendSciClimateTitle: (v) => `Variazione prevista (%) — ${v}`,
    legendActionZone: 'Zona d’Intervento Consigliata',
    legendDominantPathway: 'Percorso di Rischio Dominante',
    legendLeaching: 'Rischio Lisciviazione in Falda — Composti Mobili (g/ha/anno per 1 kg/ha/anno applicato)',
    legendWashoff: 'Rischio Ruscellamento Superficiale — Composti Adsorbiti (g/ha/anno per 1 kg/ha/anno applicato)',
    legendAgreement: 'Accordo tra le 5 parametrizzazioni calibrate indipendenti',
    legendAgreementTiers: [
      [5, 'Alta affidabilità (5/5)'],
      [4, 'Buona affidabilità (4/5)'],
      [3, 'Moderata (3/5)'],
      [2, 'Bassa (2/5)'],
      [1, 'Incerto (≤ 1/5)'],
    ],
    kpiCo2: [
      'Attenuazione Disponibilità Idrica',
      'Beneficio del risparmio idrico fogliare da CO₂',
      'Attenuazione Ricarica di Falda',
      'Percolazione profonda preservata',
      'Consumo Idrico della Vegetazione',
      'Minore traspirazione con CO₂ elevata',
      'Attenuazione Umidità Estiva',
      'Umidità del suolo Giu–Ago preservata',
    ],
    kpiClimStake: [
      'Stress Idrico Fluviale',
      'disponibilità idrica totale',
      'Rischio Ricarica Falda',
      'ricarica degli acquiferi',
      'Rischio Siccità Estiva',
      'umidità del suolo estiva',
      'Variazione Neve in Montagna',
      'mm/anno di precipitazione nevosa',
    ],
    kpiVulnStake: [
      'Zone a Rischio Combinato',
      'Sottobacini esposti sia in falda sia in superficie',
      'Zone di Tutela delle Falde',
      'Prevalenza di lisciviazione profonda',
      'Zone Fasce Tampone & Erosione',
      'Prevalenza di ruscellamento e sedimenti',
      'Alta Affidabilità del Modello',
      'Almeno 4 modelli su 5 concordi',
    ],
    kpiVulnSci: [
      'Lisciviazione in Falda (Bacino)',
      'Ruscellamento Superficiale (Bacino)',
      'Disciolto',
      'Legato al suolo',
      'Soglie Mediane di Bacino',
      'Lisciviazione / Ruscellamento (g/ha/anno)',
      'Accordo tra i Modelli',
    ],
  },
};

export class CratiTwinExplorer {
  private root: HTMLElement;
  private dataBase: string;
  private locale: TwinLocale;
  private s: ExplorerStrings;

  private perspective: PerspectiveMode = 'stakeholder';
  private tab: ExplorerTab = 'climate';
  private scenarioId = 'severe_ssp585';
  private co2CompareMode = false;
  private climateVar: ClimateVarKey = 'water_yld';
  private vulnLayer: VulnerabilityLayer = 'pathway';
  private irrEnabled = false;
  private selectedLsuId: number | null = null;

  private manifest!: CratiManifest;
  private climateIndex!: ClimateIndex;
  private climateCache = new Map<string, ClimateScenarioData>();
  private vulnData!: VulnerabilityData;
  private vulnIrrData: VulnerabilityData | null = null;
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
    this.locale = root.dataset.locale === 'it' ? 'it' : 'en';
    this.s = STRINGS[this.locale];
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

  private async ensureIrrigatedVuln(): Promise<VulnerabilityData> {
    if (this.vulnIrrData) return this.vulnIrrData;
    const data = await this.fetchJson<VulnerabilityData>('vulnerability/unit_load_irrigated.json');
    this.vulnIrrData = data;
    return data;
  }

  private get activeVuln(): VulnerabilityData {
    return this.irrEnabled && this.vulnIrrData ? this.vulnIrrData : this.vulnData;
  }

  private getLeachingShiftPct(lsuId: number): number | null {
    if (!this.irrEnabled || !this.vulnIrrData) return null;
    const key = String(lsuId);
    const rf = this.vulnData.lsus[key]?.leaching_g_ha.median ?? 0;
    const ir = this.vulnIrrData.lsus[key]?.leaching_g_ha.median ?? 0;
    if (rf <= 0 || Math.abs(ir - rf) <= 1e-6) return null;
    return ((ir - rf) / rf) * 100;
  }

  private async boot(): Promise<void> {
    this.root.innerHTML = `<div class="ct-status">${escapeHtml(this.s.loading)}</div>`;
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
      this.root.innerHTML = `<div class="ct-status">${escapeHtml(this.s.loadError)}: ${escapeHtml(msg)}</div>`;
    }
  }

  private renderShell(): void {
    this.root.innerHTML = `
      <div class="ct-shell">
        <div class="ct-toolbar" role="region" aria-label="Explorer navigation and perspective">
          <div class="ct-tabs" role="tablist" aria-label="Digital Twin themes">
            <button type="button" class="ct-btn" role="tab" data-tab="climate" aria-selected="true">
              ${escapeHtml(this.s.tabClimate)}
            </button>
            <button type="button" class="ct-btn" role="tab" data-tab="vulnerability" aria-selected="false">
              ${escapeHtml(this.s.tabVuln)}
            </button>
          </div>
          <div class="ct-perspective" role="group" aria-label="View mode">
            <span class="ct-perspective-label">${escapeHtml(this.s.viewLabel)}</span>
            <button type="button" class="ct-btn" data-perspective="stakeholder" aria-pressed="true">
              ${escapeHtml(this.s.viewStakeholder)}
            </button>
            <button type="button" class="ct-btn" data-perspective="scientific" aria-pressed="false">
              ${escapeHtml(this.s.viewScientific)}
            </button>
          </div>
        </div>

        <div class="ct-subcontrols" data-slot="subcontrols"></div>
        <div class="ct-kpis" data-slot="kpis"></div>

        <div class="ct-workspace">
          <div class="ct-map-wrap">
            <label class="ct-basemap-toggle">
              <input type="checkbox" data-slot="basemap-toggle" />
              <span>${escapeHtml(this.s.showBasemap)}</span>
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
        window.dispatchEvent(new CustomEvent('crati-twin:tab-change', { detail: { tab: this.tab } }));
        this.renderControls();
        this.renderKpis();
        this.updateMapStyles();
        this.renderLegend();
        this.renderDrawer();
      });
    });

    window.dispatchEvent(new CustomEvent('crati-twin:tab-change', { detail: { tab: this.tab } }));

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
      const roleNote = isPrimary ? this.s.primaryGaugeNote : this.s.diagGaugeNote;
      marker.bindPopup(
        `<strong>${escapeHtml(cleanName)}</strong><br/>` +
          `${escapeHtml(this.s.drainingArea)}: ${p.drainage_area_km2.toFixed(0)} km²<br/>` +
          `<span style="color:var(--color-text-muted)">${escapeHtml(roleNote)}</span>`,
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
            `<button type="button" class="ct-pill" data-scenario="${s.scenario_id}" aria-pressed="${!this.co2CompareMode && this.scenarioId === s.scenario_id}">${escapeHtml(this.s.scenarios[s.scenario_id]?.label ?? s.label)}</button>`,
        )
        .join('');

      const varBtns = (Object.keys(this.s.climateVars) as ClimateVarKey[])
        .map(
          (k) =>
            `<button type="button" class="ct-pill" data-cvar="${k}" aria-pressed="${this.climateVar === k}">${escapeHtml(this.s.climateVars[k])}</button>`,
        )
        .join('');

      const activeDesc = this.co2CompareMode
        ? this.s.co2Desc
        : (this.s.scenarios[this.scenarioId]?.desc ?? '');

      slot.innerHTML = `
        <div class="ct-control-row">
          <span class="ct-control-label">${escapeHtml(this.s.scenarioLabel)}</span>
          ${scenBtns}
          <button type="button" class="ct-pill ct-pill-co2" data-co2-compare="true" aria-pressed="${this.co2CompareMode}">
            ${escapeHtml(this.s.co2Button)}
          </button>
        </div>
        <div class="ct-control-row">
          <span class="ct-control-label">${escapeHtml(this.s.indicatorLabel)}</span>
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
      const visibleLayers: VulnerabilityLayer[] = this.irrEnabled
        ? ['pathway', 'leaching', 'leaching_shift', 'washoff', 'agreement']
        : ['pathway', 'leaching', 'washoff', 'agreement'];
      const layerBtns = visibleLayers
        .map(
          (k) =>
            `<button type="button" class="ct-pill" data-vlayer="${k}" aria-pressed="${this.vulnLayer === k}">${escapeHtml(this.s.vulnLayers[k])}</button>`,
        )
        .join('');

      const activeDesc = this.irrEnabled ? this.s.irrDesc : this.s.vulnDesc;

      slot.innerHTML = `
        <div class="ct-control-row">
          <span class="ct-control-label">${escapeHtml(this.s.layerLabel)}</span>
          ${layerBtns}
        </div>
        <div class="ct-control-row">
          <span class="ct-control-label">${escapeHtml(this.s.managementLabel)}</span>
          <button type="button" class="ct-pill ct-pill-irr" data-irr-toggle="true" aria-pressed="${this.irrEnabled}">
            ${escapeHtml(this.s.irrButton)}
          </button>
        </div>
        <p class="ct-scenario-desc">${escapeHtml(activeDesc)}</p>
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

      slot.querySelector<HTMLButtonElement>('[data-irr-toggle]')?.addEventListener('click', async () => {
        const next = !this.irrEnabled;
        if (next) {
          await this.ensureIrrigatedVuln();
        } else if (this.vulnLayer === 'leaching_shift') {
          this.vulnLayer = 'pathway';
        }
        this.irrEnabled = next;
        this.renderControls();
        this.renderKpis();
        this.updateMapStyles();
        this.renderLegend();
        this.renderDrawer();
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
        fillColor = climateStakeholderRisk(val, this.locale).color;
      } else {
        const lim = this.climateVar === 'et' ? 30 : this.climateVar === 'jja_sw' ? 50 : 75;
        fillColor = climateDeltaColor(val, lim);
      }
    } else {
      const v = this.activeVuln.lsus[String(id)];
      if (v) {
        if (this.vulnLayer === 'pathway') {
          fillColor =
            this.perspective === 'stakeholder'
              ? getStakeholderActionZone(v.dominant_pathway, this.locale).color
              : PATHWAY_COLORS[v.dominant_pathway];
        } else if (this.vulnLayer === 'leaching') {
          fillColor = leachingColor(v.leaching_g_ha.median);
        } else if (this.vulnLayer === 'leaching_shift') {
          fillColor = leachingShiftColor(this.getLeachingShiftPct(id));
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
    const title = `<strong>${escapeHtml(props.municipality)}</strong> (${escapeHtml(this.s.subcatchment)} ${id})`;
    if (this.tab === 'climate') {
      const val = this.getLsuClimateDelta(id);
      if (this.co2CompareMode) {
        return `${title}: CO₂ <strong>${val >= 0 ? '+' : ''}${val.toFixed(1)} pp</strong>`;
      }
      if (this.perspective === 'stakeholder') {
        const risk = climateStakeholderRisk(val, this.locale);
        return `${title}: ${escapeHtml(risk.label)} (${val >= 0 ? '+' : ''}${val.toFixed(1)}%)`;
      }
      return `${title}: ${escapeHtml(this.s.climateVars[this.climateVar])} <strong>${val >= 0 ? '+' : ''}${val.toFixed(1)}%</strong>`;
    }
    const v = this.activeVuln.lsus[String(id)];
    if (!v) return title;
    const shift = this.getLeachingShiftPct(id);
    if (this.vulnLayer === 'leaching_shift' && this.irrEnabled) {
      if (shift === null) {
        return `${title}: ${escapeHtml(this.s.outsideIrrFootprint)}`;
      }
      return `${title}: ${escapeHtml(this.s.leachingShiftShort)} <strong>+${shift.toFixed(1)}%</strong>`;
    }
    const shiftSuffix =
      shift !== null
        ? ` · ${escapeHtml(this.s.leachingShiftShort)}: <strong>+${shift.toFixed(1)}%</strong>`
        : '';
    if (this.perspective === 'stakeholder') {
      const az = getStakeholderActionZone(v.dominant_pathway, this.locale);
      return `${title}: ${escapeHtml(az.shortLabel)} — ${escapeHtml(this.s.confidence(v.pathway_agreement))}${shiftSuffix}`;
    }
    return `${title}: ${escapeHtml(pathwayDisplayName(v.dominant_pathway, this.locale))} (${v.leaching_g_ha.median.toFixed(1)} | ${v.washoff_g_ha.median.toFixed(2)} g/ha/yr)${shiftSuffix}`;
  }

  private renderKpis(): void {
    const slot = this.root.querySelector<HTMLElement>('[data-slot="kpis"]');
    if (!slot) return;

    if (this.tab === 'climate') {
      if (this.co2CompareMode) {
        const s850 = this.climateCache.get('severe_ssp585')!;
        const s400 = this.climateCache.get('severe_no_co2')!;
        const wyDiff = s850.basin_summary.water_yld.delta_pct_median - s400.basin_summary.water_yld.delta_pct_median;
        const percDiff = s850.basin_summary.perc.delta_pct_median - s400.basin_summary.perc.delta_pct_median;
        const etDiff = s850.basin_summary.et.delta_pct_median - s400.basin_summary.et.delta_pct_median;
        const swDiff = s850.basin_summary.jja_sw.delta_pct_median - s400.basin_summary.jja_sw.delta_pct_median;
        const k = this.s.kpiCo2;
        slot.innerHTML = `
          ${kpiCard(k[0], `${wyDiff >= 0 ? '+' : ''}${wyDiff.toFixed(1)} pp`, k[1])}
          ${kpiCard(k[2], `${percDiff >= 0 ? '+' : ''}${percDiff.toFixed(1)} pp`, k[3])}
          ${kpiCard(k[4], `${etDiff >= 0 ? '+' : ''}${etDiff.toFixed(1)} pp`, k[5])}
          ${kpiCard(k[6], `${swDiff >= 0 ? '+' : ''}${swDiff.toFixed(1)} pp`, k[7])}
        `;
        return;
      }

      const sc = this.climateCache.get(this.scenarioId)!;
      const b = sc.basin_summary;
      if (this.perspective === 'stakeholder') {
        const wyRisk = climateStakeholderRisk(b.water_yld.delta_pct_median, this.locale);
        const percRisk = climateStakeholderRisk(b.perc.delta_pct_median, this.locale);
        const swRisk = climateStakeholderRisk(b.jja_sw.delta_pct_median, this.locale);
        const k = this.s.kpiClimStake;
        slot.innerHTML = `
          ${kpiCard(k[0], wyRisk.tier, `${fmtDelta(b.water_yld)} ${k[1]}`)}
          ${kpiCard(k[2], percRisk.tier, `${fmtDelta(b.perc)} ${k[3]}`)}
          ${kpiCard(k[4], swRisk.tier, `${fmtDelta(b.jja_sw)} ${k[5]}`)}
          ${kpiCard(k[6], `${b.snofall.delta_pct_median.toFixed(0)}%`, `${b.snofall.baseline_median.toFixed(0)} → ${b.snofall.scenario_median?.toFixed(0) ?? '—'} ${k[7]}`)}
        `;
      } else {
        const rl = this.s.rangeLabel;
        slot.innerHTML = `
          ${kpiCard(this.s.climateVars.water_yld, fmtDelta(b.water_yld), `${rl} [${b.water_yld.delta_pct_min.toFixed(1)}%, ${b.water_yld.delta_pct_max.toFixed(1)}%]`)}
          ${kpiCard(this.s.climateVars.perc, fmtDelta(b.perc), `${rl} [${b.perc.delta_pct_min.toFixed(1)}%, ${b.perc.delta_pct_max.toFixed(1)}%]`)}
          ${kpiCard(this.s.climateVars.et, fmtDelta(b.et), `${rl} [${b.et.delta_pct_min.toFixed(1)}%, ${b.et.delta_pct_max.toFixed(1)}%]`)}
          ${kpiCard(this.s.climateVars.jja_sw, fmtDelta(b.jja_sw), `${rl} [${b.jja_sw.delta_pct_min.toFixed(1)}%, ${b.jja_sw.delta_pct_max.toFixed(1)}%]`)}
        `;
      }
    } else {
      const av = this.activeVuln;
      const bs = av.basin_summary_g_ha_yr;
      const ag = av.pathway_agreement_counts;
      const highAgree = (ag['5'] ?? 0) + (ag['4'] ?? 0);
      const pc = av.pathway_counts;
      if (this.perspective === 'stakeholder') {
        const k = this.s.kpiVulnStake;
        slot.innerHTML = `
          ${kpiCard(k[0], `${pc['Dual-Risk']} / 278`, k[1])}
          ${kpiCard(k[2], `${pc['Leaching-Dominated']} / 278`, k[3])}
          ${kpiCard(k[4], `${pc['Wash-Off-Dominated']} / 278`, k[5])}
          ${kpiCard(k[6], `${highAgree} / 278 (${((100 * highAgree) / 278).toFixed(0)}%)`, `${k[7]} · ${getStakeholderActionZone('Low-Export', this.locale).shortLabel}: ${pc['Low-Export']}`)}
        `;
      } else {
        const k = this.s.kpiVulnSci;
        slot.innerHTML = `
          ${kpiCard(k[0], `${bs.mob_subsurf.median.toFixed(1)} g/ha/yr`, `${this.s.rangeLabel} [${bs.mob_subsurf.min.toFixed(1)}, ${bs.mob_subsurf.max.toFixed(1)}]`)}
          ${kpiCard(k[1], `${bs.sorb_washoff_total.median.toFixed(2)} g/ha/yr`, `${k[2]} ${bs.sorb_surq.median.toFixed(2)} + ${k[3]} ${bs.sorb_sed_posthoc.median.toFixed(2)}`)}
          ${kpiCard(k[4], `${av.thresholds_g_ha_yr.leaching_median.toFixed(1)} / ${av.thresholds_g_ha_yr.washoff_median.toFixed(2)}`, k[5])}
          ${kpiCard(k[6], `${highAgree} / 278 ≥ 4/5`, `5/5: ${ag['5'] ?? 0} / 278`)}
        `;
      }
    }
  }

  private renderLegend(): void {
    const slot = this.root.querySelector<HTMLElement>('[data-slot="legend"]');
    if (!slot) return;

    if (this.tab === 'climate') {
      const varLabel = this.s.climateVars[this.climateVar];
      if (this.co2CompareMode) {
        slot.innerHTML = `
          <div class="ct-legend-title">${escapeHtml(this.s.legendCo2Title(varLabel))}</div>
          <div class="ct-legend-bar" style="background:linear-gradient(90deg, rgb(166,97,26), rgb(245,245,242) 50%, rgb(1,133,113), rgb(0,82,68));"></div>
          <div class="ct-legend-ticks"><span>−18 pp</span><span>0 pp</span><span>+9 pp</span><span>${escapeHtml(this.s.legendCo2High)}</span></div>
        `;
        return;
      }
      if (this.perspective === 'stakeholder') {
        slot.innerHTML = `
          <div class="ct-legend-title">${escapeHtml(this.s.legendRiskTitle(varLabel))}</div>
          <div class="ct-legend-swatches">
            ${this.s.legendRiskTiers.map(([lbl, col]) => `<span class="ct-swatch-item"><span class="ct-swatch" style="background:${col}"></span>${escapeHtml(lbl)}</span>`).join('')}
          </div>
        `;
        return;
      }
      const lim = this.climateVar === 'et' ? 30 : this.climateVar === 'jja_sw' ? 50 : 75;
      slot.innerHTML = `
        <div class="ct-legend-title">${escapeHtml(this.s.legendSciClimateTitle(varLabel))}</div>
        <div class="ct-legend-bar" style="background:linear-gradient(90deg, rgb(146,28,39), rgb(214,96,77), rgb(247,244,240) 50%, rgb(67,147,195), rgb(25,86,142));"></div>
        <div class="ct-legend-ticks"><span>−${lim}%</span><span>−${Math.round(lim / 2)}%</span><span>0%</span><span>+${Math.round(lim / 2)}%</span><span>+${lim}%</span></div>
      `;
    } else {
      const irrNoteHtml = this.irrEnabled
        ? `<div class="ct-irr-note">${escapeHtml(this.s.irrDesc)}</div>`
        : '';
      if (this.vulnLayer === 'pathway') {
        const classes: PathwayClass[] = [
          'Dual-Risk',
          'Leaching-Dominated',
          'Wash-Off-Dominated',
          'Low-Export',
        ];
        slot.innerHTML = `
          <div class="ct-legend-title">${escapeHtml(this.perspective === 'stakeholder' ? this.s.legendActionZone : this.s.legendDominantPathway)}</div>
          <div class="ct-legend-swatches">
            ${classes
              .map((cls) => {
                const lbl =
                  this.perspective === 'stakeholder'
                    ? getStakeholderActionZone(cls, this.locale).shortLabel
                    : pathwayDisplayName(cls, this.locale);
                return `<span class="ct-swatch-item"><span class="ct-swatch" style="background:${PATHWAY_COLORS[cls]}"></span>${escapeHtml(lbl)}</span>`;
              })
              .join('')}
          </div>
          ${irrNoteHtml}
        `;
      } else if (this.vulnLayer === 'leaching') {
        slot.innerHTML = `
          <div class="ct-legend-title">${escapeHtml(this.s.legendLeaching)}</div>
          <div class="ct-legend-bar" style="background:linear-gradient(90deg, rgb(255,255,217), rgb(199,233,180), rgb(65,182,196), rgb(34,94,168), rgb(8,29,88));"></div>
          <div class="ct-legend-ticks"><span>0</span><span>25</span><span>50</span><span>75</span><span>≥ 95 g/ha/yr</span></div>
          ${irrNoteHtml}
        `;
      } else if (this.vulnLayer === 'leaching_shift') {
        slot.innerHTML = `
          <div class="ct-legend-title">${escapeHtml(this.s.legendLeachingShift)}</div>
          <div class="ct-legend-bar" style="background:linear-gradient(90deg, #e7e4dc 0%, rgb(224,243,248) 8%, rgb(116,173,209) 30%, rgb(43,106,140) 55%, rgb(69,60,140) 78%, rgb(63,0,125) 100%);"></div>
          <div class="ct-legend-ticks"><span>${escapeHtml(this.s.legendLeachingShiftNone)}</span><span>+75%</span><span>+150%</span><span>+225%</span><span>≥ +300%</span></div>
          ${irrNoteHtml}
        `;
      } else if (this.vulnLayer === 'washoff') {
        slot.innerHTML = `
          <div class="ct-legend-title">${escapeHtml(this.s.legendWashoff)}</div>
          <div class="ct-legend-bar" style="background:linear-gradient(90deg, rgb(255,255,204), rgb(254,217,118), rgb(253,141,60), rgb(227,26,28), rgb(128,0,38));"></div>
          <div class="ct-legend-ticks"><span>0</span><span>5</span><span>11</span><span>17</span><span>≥ 22 g/ha/yr</span></div>
          ${irrNoteHtml}
        `;
      } else {
        slot.innerHTML = `
          <div class="ct-legend-title">${escapeHtml(this.s.legendAgreement)}</div>
          <div class="ct-legend-swatches">
            ${this.s.legendAgreementTiers
              .map(
                ([k, lbl]) =>
                  `<span class="ct-swatch-item"><span class="ct-swatch" style="background:${AGREEMENT_COLORS[k]}"></span>${escapeHtml(lbl)}</span>`,
              )
              .join('')}
          </div>
          ${irrNoteHtml}
        `;
      }
    }
  }

  private renderDrawer(): void {
    const slot = this.root.querySelector<HTMLElement>('[data-slot="drawer"]');
    if (!slot) return;

    if (this.selectedLsuId === null) {
      slot.innerHTML = `
        <h3>${escapeHtml(this.s.drawerEmptyTitle)}</h3>
        <p style="font-family:var(--font-body);font-size:0.94rem;color:var(--color-text-muted);">
          ${this.s.drawerEmptyP1(this.manifest.n_lsus)}
        </p>
        <p style="font-family:var(--font-body);font-size:0.9rem;color:var(--color-text-muted);">
          ${this.s.drawerEmptyP2}
        </p>
        <div class="ct-disclaimer">
          ${this.s.drawerEmptyNote(this.manifest.ensemble.size)}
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
        ? `<div class="ct-drawer-meta-wide"><dt>${escapeHtml(this.s.alsoCoversLabel)}</dt><dd>${escapeHtml(otherMunis.join(', '))}</dd></div>`
        : '';

    const headerHtml = `
      <h3>${escapeHtml(props.municipality)}</h3>
      <p class="ct-drawer-sub">${escapeHtml(this.s.subcatchment)} ${props.lsu_id}</p>
      <dl class="ct-drawer-meta">
        <div><dt>${escapeHtml(this.s.zoneLabel)}</dt><dd>${escapeHtml(this.s.zoneValue(props.subbasin_id))}</dd></div>
        <div><dt>${escapeHtml(this.s.areaLabel)}</dt><dd>${props.area_km2.toFixed(2)} km²</dd></div>
        <div><dt>${escapeHtml(this.s.landCoverLabel)}</dt><dd>${escapeHtml(formatLanduse(props.dominant_lu, this.locale))}</dd></div>
        <div><dt>${escapeHtml(this.s.agShareLabel)}</dt><dd>${(props.ag_frac * 100).toFixed(0)}%</dd></div>
        ${alsoCoversHtml}
      </dl>
    `;

    if (this.tab === 'climate') {
      const sc = this.climateCache.get(this.scenarioId)!;
      const rec = sc.lsus[key];

      if (this.co2CompareMode) {
        const s850 = this.climateCache.get('severe_ssp585')!.lsus[key];
        const s400 = this.climateCache.get('severe_no_co2')!.lsus[key];
        const rows = (Object.keys(this.s.climateVars) as ClimateVarKey[])
          .map((k) => {
            const diff = s850[k].delta_pct_median - s400[k].delta_pct_median;
            return `<li class="ct-metric-row">
              <span>${escapeHtml(this.s.climateVars[k])}<span class="ct-metric-sub">${escapeHtml(this.s.withCo2)}: ${s850[k].delta_pct_median.toFixed(1)}% vs. ${escapeHtml(this.s.withoutCo2)}: ${s400[k].delta_pct_median.toFixed(1)}%</span></span>
              <strong>${diff >= 0 ? '+' : ''}${diff.toFixed(1)} pp</strong>
            </li>`;
          })
          .join('');
        slot.innerHTML = `${headerHtml}<ul class="ct-metric-list">${rows}</ul>`;
        return;
      }

      if (this.perspective === 'stakeholder') {
        const val = rec[this.climateVar].delta_pct_median;
        const risk = climateStakeholderRisk(val, this.locale);
        slot.innerHTML = `
          ${headerHtml}
          <span class="ct-badge" style="background:${risk.color}">${escapeHtml(risk.label)}</span>
          <ul class="ct-metric-list">
            <li class="ct-metric-row"><span>${escapeHtml(this.s.climateVars.water_yld)}</span><strong>${fmtDelta(rec.water_yld)}</strong></li>
            <li class="ct-metric-row"><span>${escapeHtml(this.s.climateVars.perc)}</span><strong>${fmtDelta(rec.perc)}</strong></li>
            <li class="ct-metric-row"><span>${escapeHtml(this.s.climateVars.jja_sw)}</span><strong>${fmtDelta(rec.jja_sw)}</strong></li>
          </ul>
          <div class="ct-bmp-card">
            <h4>${escapeHtml(this.s.adaptationTitle)}</h4>
            <p>${escapeHtml(risk.guidance)}</p>
          </div>
        `;
      } else {
        const rows = (Object.keys(this.s.climateVars) as ClimateVarKey[])
          .map((k) => {
            const d = rec[k];
            return `<li class="ct-metric-row">
              <span>${escapeHtml(this.s.climateVars[k])}<span class="ct-metric-sub">${escapeHtml(this.s.baselineLabel)} ${d.baseline_median.toFixed(0)} mm/yr · [${d.delta_pct_min.toFixed(1)}%, ${d.delta_pct_max.toFixed(1)}%] · ${escapeHtml(this.s.directionAgree(d.sign_agreement ?? 5))}</span></span>
              <strong>${fmtDelta(d)}</strong>
            </li>`;
          })
          .join('');
        slot.innerHTML = `${headerHtml}<ul class="ct-metric-list">${rows}</ul>`;
      }
    } else {
      const v = this.activeVuln.lsus[key];
      const vRainfed = this.vulnData.lsus[key];
      if (!v) return;
      const az = getStakeholderActionZone(v.dominant_pathway, this.locale);
      const badgeClass = v.dominant_pathway === 'Low-Export' ? 'ct-badge ct-badge-light' : 'ct-badge';
      const shift = this.getLeachingShiftPct(props.lsu_id);
      const flipped =
        this.irrEnabled && vRainfed && vRainfed.dominant_pathway !== v.dominant_pathway;

      if (this.perspective === 'stakeholder') {
        const shiftHtml =
          shift !== null
            ? `<div class="ct-shift-callout">
                <span>${escapeHtml(this.s.leachingShiftLabel)}<span class="ct-metric-sub">${
                  flipped
                    ? escapeHtml(
                        this.s.flippedNote(
                          getStakeholderActionZone(vRainfed.dominant_pathway, this.locale).shortLabel,
                          az.shortLabel,
                        ),
                      )
                    : escapeHtml(this.s.irrFootprintSub)
                }</span></span>
                <strong>+${shift.toFixed(1)}%</strong>
              </div>`
            : '';

        slot.innerHTML = `
          ${headerHtml}
          <span class="${badgeClass}" style="background:${az.color}">${escapeHtml(az.zone)}</span>
          ${shiftHtml}
          <p style="font-family:var(--font-body);font-size:0.9rem;margin:0 0 var(--space-xs);">${escapeHtml(az.summary)}</p>
          <div class="ct-bmp-card">
            <h4>${escapeHtml(this.s.bmpTitle)}</h4>
            <ul>${az.bmps.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>
          </div>
          <div class="ct-disclaimer">
            ${this.s.confidenceNote(escapeHtml(this.s.confidence(v.pathway_agreement)))}
          </div>
        `;
      } else {
        const shiftRowHtml =
          shift !== null && vRainfed
            ? `<li class="ct-metric-row">
                <span>${escapeHtml(this.s.leachingShiftLabel)}<span class="ct-metric-sub">${escapeHtml(
                  this.s.rainfedVsIrrSub(
                    vRainfed.leaching_g_ha.median.toFixed(2),
                    v.leaching_g_ha.median.toFixed(2),
                  ),
                )}</span></span>
                <strong>+${shift.toFixed(1)}%</strong>
              </li>`
            : '';

        slot.innerHTML = `
          ${headerHtml}
          <span class="${badgeClass}" style="background:${PATHWAY_COLORS[v.dominant_pathway]}">${escapeHtml(pathwayDisplayName(v.dominant_pathway, this.locale))} · ${escapeHtml(this.s.confidence(v.pathway_agreement))}</span>
          <ul class="ct-metric-list">
            ${shiftRowHtml}
            <li class="ct-metric-row">
              <span>${escapeHtml(this.s.leachingMobile)}<span class="ct-metric-sub">${escapeHtml(this.s.rangeLabel)} [${v.leaching_g_ha.min.toFixed(2)}, ${v.leaching_g_ha.max.toFixed(2)}]</span></span>
              <strong>${v.leaching_g_ha.median.toFixed(2)} g/ha/yr</strong>
            </li>
            <li class="ct-metric-row">
              <span>${escapeHtml(this.s.washoffSorbed)}<span class="ct-metric-sub">${escapeHtml(this.s.rangeLabel)} [${v.washoff_g_ha.min.toFixed(2)}, ${v.washoff_g_ha.max.toFixed(2)}]</span></span>
              <strong>${v.washoff_g_ha.median.toFixed(2)} g/ha/yr</strong>
            </li>
            <li class="ct-metric-row">
              <span>${escapeHtml(this.s.dissolvedRunoff)}</span>
              <strong>${v.washoff_g_ha.surq_median.toFixed(2)} g/ha/yr</strong>
            </li>
            <li class="ct-metric-row">
              <span>${escapeHtml(this.s.attachedSoil)}</span>
              <strong>${v.washoff_g_ha.sed_posthoc_median.toFixed(2)} g/ha/yr</strong>
            </li>
          </ul>
          <div class="ct-disclaimer">
            ${escapeHtml(this.s.unitLoadNote((v.applied_area_frac * 100).toFixed(0)))}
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
