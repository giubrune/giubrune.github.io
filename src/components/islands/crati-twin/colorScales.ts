import type { PathwayClass } from '../../../lib/crati-twin-types';

export type TwinLocale = 'en' | 'it';

const LANDUSE_LABELS: Record<TwinLocale, Record<string, string>> = {
  en: {
    frsd: 'Deciduous forest',
    frse: 'Evergreen forest',
    frst: 'Mixed forest',
    oliv: 'Olive groves',
    orcd: 'Orchards',
    grap: 'Vineyards',
    agrl: 'Arable / generic agriculture',
    agrr: 'Row crops',
    past: 'Pasture',
    rnge: 'Rangeland / grassland',
    rngb: 'Mediterranean shrubland',
    bsvg: 'Sparse vegetation / bare soil',
    wetw: 'Wetlands',
    urml: 'Low-density urban',
    urhd: 'High-density urban',
    uidu: 'Industrial / commercial',
  },
  it: {
    frsd: 'Bosco di latifoglie',
    frse: 'Bosco sempreverde',
    frst: 'Bosco misto',
    oliv: 'Oliveti',
    orcd: 'Frutteti',
    grap: 'Vigneti',
    agrl: 'Seminativi',
    agrr: 'Colture a filari',
    past: 'Pascoli',
    rnge: 'Praterie e pascoli naturali',
    rngb: 'Macchia mediterranea',
    bsvg: 'Vegetazione rada / suolo nudo',
    wetw: 'Zone umide',
    urml: 'Urbano a bassa densità',
    urhd: 'Urbano ad alta densità',
    uidu: 'Aree industriali e commerciali',
  },
};

export function formatLanduse(code: string, locale: TwinLocale = 'en'): string {
  return LANDUSE_LABELS[locale][code.toLowerCase()] ?? code;
}

/** Diverging RdBu color for climate delta % (negative = dry/red, positive = wet/blue). */
export function climateDeltaColor(val: number, limit = 65): string {
  const t = Math.max(-1, Math.min(1, val / limit));
  const stopsNeg = [
    [247, 244, 240],
    [244, 165, 130],
    [214, 96, 77],
    [146, 28, 39],
  ];
  const stopsPos = [
    [247, 244, 240],
    [146, 197, 222],
    [67, 147, 195],
    [25, 86, 142],
  ];
  return interpStops(t < 0 ? stopsNeg : stopsPos, Math.abs(t));
}

/** Diverging BrBG color for pure CO2 buffering (percentage points). */
export function co2BufferColor(pp: number, limit = 18): string {
  const t = Math.max(-1, Math.min(1, pp / limit));
  const stopsNeg = [
    [245, 245, 242],
    [223, 194, 125],
    [166, 97, 26],
  ];
  const stopsPos = [
    [245, 245, 242],
    [128, 205, 193],
    [1, 133, 113],
    [0, 82, 68],
  ];
  return interpStops(t < 0 ? stopsNeg : stopsPos, Math.abs(t));
}

/** Sequential YlGnBu for mobile subsurface leaching (0 to 95 g/ha/yr). */
export function leachingColor(gha: number): string {
  const t = Math.max(0, Math.min(1, gha / 95));
  return interpStops(
    [
      [255, 255, 217],
      [199, 233, 180],
      [65, 182, 196],
      [34, 94, 168],
      [8, 29, 88],
    ],
    t,
  );
}

/** Sequential palette for pressurized-irrigation leaching shift (% vs. rainfed, 0 to +300%). */
export function leachingShiftColor(pct: number | null): string {
  if (pct === null || pct <= 0.05) return '#e7e4dc';
  const t = Math.max(0, Math.min(1, pct / 300));
  return interpStops(
    [
      [224, 243, 248],
      [116, 173, 209],
      [43, 106, 140],
      [69, 60, 140],
      [63, 0, 125],
    ],
    t,
  );
}

/** Sequential YlOrRd for sorbed surface wash-off (0 to 22 g/ha/yr). */
export function washoffColor(gha: number): string {
  const t = Math.max(0, Math.min(1, gha / 22));
  return interpStops(
    [
      [255, 255, 204],
      [254, 217, 118],
      [253, 141, 60],
      [227, 26, 28],
      [128, 0, 38],
    ],
    t,
  );
}

export const PATHWAY_COLORS: Record<PathwayClass, string> = {
  'Leaching-Dominated': '#2b6a8c',
  'Wash-Off-Dominated': '#c45b33',
  'Dual-Risk': '#7b3294',
  'Low-Export': '#cfc9b8',
};

export const AGREEMENT_COLORS: Record<number, string> = {
  0: '#f5f5f5',
  1: '#eff3ff',
  2: '#bdd7e7',
  3: '#6baed6',
  4: '#3182bd',
  5: '#08519c',
};

export function pathwayDisplayName(cls: PathwayClass, locale: TwinLocale): string {
  if (locale === 'it') {
    const map: Record<PathwayClass, string> = {
      'Leaching-Dominated': 'Rischio Lisciviazione in Falda (es. Nitrati)',
      'Wash-Off-Dominated': 'Rischio Ruscellamento Superficiale (es. Rame e Sedimenti)',
      'Dual-Risk': 'Rischio Combinato (Falda + Superficie)',
      'Low-Export': 'Basso Trasporto Intrinseco',
    };
    return map[cls];
  }
  return cls;
}

export interface StakeholderClimateRisk {
  tier: string;
  label: string;
  color: string;
  guidance: string;
}

export function climateStakeholderRisk(
  deltaPct: number,
  locale: TwinLocale = 'en',
): StakeholderClimateRisk {
  if (deltaPct <= -40) {
    return locale === 'it'
      ? {
          tier: 'Critico',
          label: 'Rischio critico di deficit idrico',
          color: '#9e1f2c',
          guidance:
            'Forte riduzione della risorsa idrica rinnovabile (> 40% di perdita). Richiede potenziamento degli invasi, soglie di allerta siccità e conversione verso irrigazione deficitaria.',
        }
      : {
          tier: 'Critical',
          label: 'Critical supply deficit risk',
          color: '#9e1f2c',
          guidance:
            'Severe reduction in renewable water availability (> 40% loss). Requires structural storage upgrades, drought allocation triggers, and deficit-irrigation conversion.',
        };
  }
  if (deltaPct <= -20) {
    return locale === 'it'
      ? {
          tier: 'Elevato',
          label: 'Rischio elevato di deficit idrico',
          color: '#d96b38',
          guidance:
            'Pressione stagionale marcata (perdita del 20–40%). Priorità a riduzione delle perdite di rete, irrigazione guidata da sensori di umidità del suolo e gestione prudente delle riserve estive.',
        }
      : {
          tier: 'High',
          label: 'High supply deficit risk',
          color: '#d96b38',
          guidance:
            'Substantial seasonal squeeze (20–40% loss). Prioritize pressurized distribution leak repair, soil-moisture-scheduled irrigation, and dry-season reservoir rules.',
        };
  }
  if (deltaPct <= -5) {
    return locale === 'it'
      ? {
          tier: 'Moderato',
          label: 'Rischio moderato di deficit idrico',
          color: '#d9a441',
          guidance:
            'Tendenza apprezzabile all’inaridimento (perdita del 5–20%). Favorire inerbimenti, pacciamatura dei residui colturali e incentivi all’efficienza irrigua.',
        }
      : {
          tier: 'Moderate',
          label: 'Moderate supply deficit risk',
          color: '#d9a441',
          guidance:
            'Noticeable drying trend (5–20% loss). Support cover cropping, mulch retention, and voluntary irrigation efficiency incentives.',
        };
  }
  return locale === 'it'
    ? {
        tier: 'Basso',
        label: 'Rischio basso di deficit idrico',
        color: '#3f7d63',
        guidance:
          'Bilancio idrico vicino ai valori attuali o parzialmente tamponato (< 5% di perdita). Mantenere il monitoraggio ordinario e tutelare la capacità di ritenzione dei bacini montani.',
      }
    : {
        tier: 'Low',
        label: 'Low supply deficit risk',
        color: '#3f7d63',
        guidance:
          'Near-baseline or buffered water balance (< 5% loss or slight winter/CO₂ buffering). Maintain baseline monitoring and protect headwater retention.',
      };
}

export interface StakeholderActionZone {
  zone: string;
  shortLabel: string;
  color: string;
  summary: string;
  bmps: string[];
}

const ACTION_ZONES_EN: Record<PathwayClass, StakeholderActionZone> = {
  'Leaching-Dominated': {
    zone: 'Groundwater Nitrate & Solute Protection Zone',
    shortLabel: 'Groundwater Protection',
    color: '#2b6a8c',
    summary:
      'High subsurface percolation and lateral flow move mobile compounds rapidly toward shallow aquifers and baseflow.',
    bmps: [
      'Split-dose fertilization and slow-release nitrogen formulations timed to crop uptake.',
      'Avoid autumn pre-rain applications of mobile herbicides on permeable or steep hillslopes.',
      'Winter cover crops to capture residual soil solutes before wet-season recharge.',
    ],
  },
  'Wash-Off-Dominated': {
    zone: 'Soil Erosion & Wash-Off Buffer Strip Zone',
    shortLabel: 'Erosion & Buffer Strip',
    color: '#c45b33',
    summary:
      'Surface runoff and soil erosion dominate export of strongly sorbed agrochemicals toward stream channels.',
    bmps: [
      'Install 5–10 m vegetated riparian buffer strips along intermittent and perennial channels.',
      'Adopt contour tillage, grassed waterways, and permanent inter-row cover in olive groves and orchards.',
      'Maintain crop residue cover to curb sheet erosion during intense autumn storms.',
    ],
  },
  'Dual-Risk': {
    zone: 'Combined Priority Action Zone (Leaching + Wash-Off)',
    shortLabel: 'Combined Priority Zone',
    color: '#7b3294',
    summary:
      'Both subsurface leaching and surface sediment wash-off exceed basin medians — highest intrinsic sensitivity.',
    bmps: [
      'Combine vegetated edge-of-field filter strips with precision split-rate nutrient/pesticide scheduling.',
      'Prioritize agri-environmental subsidy targeting (CAP eco-schemes) and low-toxicity integrated pest management.',
      'Preserve terraced slopes and permanent herbaceous cover on steep agricultural parcels.',
    ],
  },
  'Low-Export': {
    zone: 'Low-Export Standard Practice Zone',
    shortLabel: 'Low-Export Zone',
    color: '#cfc9b8',
    summary:
      'Lower runoff and percolation fluxes limit intrinsic off-site transport relative to the rest of the Crati watershed.',
    bmps: [
      'Maintain standard Good Agricultural and Environmental Conditions (GAEC) and label compliance.',
      'Focus management on irrigation efficiency and salinity/drought resilience in valley-floor parcels.',
    ],
  },
};

const ACTION_ZONES_IT: Record<PathwayClass, StakeholderActionZone> = {
  'Leaching-Dominated': {
    zone: 'Zona di Tutela delle Falde (Lisciviazione, es. Nitrati)',
    shortLabel: 'Tutela Falda (Nitrati)',
    color: '#2b6a8c',
    summary:
      'Elevata percolazione profonda e deflusso sub-superficiale trasportano rapidamente i composti mobili verso le falde e i corsi d’acqua.',
    bmps: [
      'Frazionare le concimazioni azotate e privilegiare formulazioni a lento rilascio sincronizzate con l’assorbimento colturale.',
      'Evitare trattamenti autunnali con diserbanti mobili prima delle piogge intense su suoli permeabili o in pendenza.',
      'Adottare colture di copertura invernali (cover crops) per trattenere i soluti residui prima della ricarica di falda.',
    ],
  },
  'Wash-Off-Dominated': {
    zone: 'Zona Prioritaria per Fasce Tampone e Controllo Erosione',
    shortLabel: 'Fasce Tampone & Erosione',
    color: '#c45b33',
    summary:
      'Ruscellamento superficiale ed erosione idrica guidano il trasporto verso il reticolo idrografico dei composti adsorbiti al suolo (es. rame e sedimenti).',
    bmps: [
      'Realizzare fasce tampone inerbite (5–10 m) lungo impluvi, fossi e aste fluviali.',
      'Adottare lavorazioni a girapoggio e inerbimento permanente dell’interfila in oliveti e frutteti collinari.',
      'Mantenere residui colturali in superficie per contenere il dilavamento durante i nubifragi autunnali.',
    ],
  },
  'Dual-Risk': {
    zone: 'Zona Prioritaria Combinata (Falda + Superficie)',
    shortLabel: 'Rischio Combinato',
    color: '#7b3294',
    summary:
      'Sia la lisciviazione profonda sia il ruscellamento superficiale superano la mediana di bacino: area a massima vulnerabilità intrinseca.',
    bmps: [
      'Integrare fasce tampone vegetate a bordo campo con dosaggi frazionati e agricoltura di precisione.',
      'Concentrare qui gli eco-schemi PAC e le misure agro-ambientali per la difesa integrata a basso impatto.',
      'Preservare terrazzamenti, sistemazioni idraulico-agrarie e coperture erbacee permanenti sui versanti.',
    ],
  },
  'Low-Export': {
    zone: 'Zona a Basso Trasporto Intrinseco',
    shortLabel: 'Basso Trasporto',
    color: '#cfc9b8',
    summary:
      'Flussi di ruscellamento e percolazione più contenuti limitano il trasporto potenziale rispetto al resto del bacino del Crati.',
    bmps: [
      'Applicare le buone pratiche agricole ordinarie (BCAA) e il rispetto rigoroso delle dosi di etichetta.',
      'Concentrare gli investimenti sull’efficienza irrigua e sulla resilienza alla siccità nei fondovalle.',
    ],
  },
};

export function getStakeholderActionZone(
  cls: PathwayClass,
  locale: TwinLocale = 'en',
): StakeholderActionZone {
  return locale === 'it' ? ACTION_ZONES_IT[cls] : ACTION_ZONES_EN[cls];
}

function interpStops(stops: number[][], t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const frac = scaled - idx;
  const a = stops[idx];
  const b = stops[idx + 1];
  const r = Math.round(a[0] + (b[0] - a[0]) * frac);
  const g = Math.round(a[1] + (b[1] - a[1]) * frac);
  const bl = Math.round(a[2] + (b[2] - a[2]) * frac);
  return `rgb(${r}, ${g}, ${bl})`;
}
