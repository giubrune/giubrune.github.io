// Shared TypeScript interfaces for the Crati Watershed Digital Twin static JSON/GeoJSON payloads.

export interface GaugeMetrics {
  n_days: number;
  KGE: number;
  logKGE: number;
  NSE: number;
  PBIAS_pct: number;
  r: number;
  obs_mean_m3s: number;
  sim_mean_m3s: number;
  obs_p10_m3s: number;
  sim_p10_m3s: number;
  obs_p95_m3s: number;
  sim_p95_m3s: number;
}

export interface ManifestGauge {
  gauge_id: string;
  station_name: string;
  swat_channel: string;
  drainage_area_km2: number;
  role: 'primary_outlet' | 'internal_diagnostic';
  metrics_run33_map_2020_2026: GaugeMetrics;
  metrics_top5_median_2020_2026: GaugeMetrics;
}

export interface CratiManifest {
  schema_version: string;
  exported_utc: string;
  watershed: string;
  region: string;
  basin_area_km2: number;
  n_subbasins: number;
  n_lsus: number;
  n_hrus: number;
  model: {
    name: string;
    engine: string;
    revision: string;
    simulation_period: {
      start: string;
      end: string;
      warmup_years: number;
      evaluation_start: string;
    };
    nostress: number;
  };
  ensemble: {
    size: number;
    run_ids: number[];
    map_run_id: number;
  };
  gauges: ManifestGauge[];
  water_balance_mean_2020_2025: {
    precip_mm: number;
    snofall_mm: number;
    et_mm: number;
    ecanopy_mm: number;
    ep_mm: number;
    es_mm: number;
    surq_gen_mm: number;
    latq_mm: number;
    perc_mm: number;
    gw_q_mm: number;
    revap_mm: number;
    rchrg_dp_mm: number;
    outlet_Q_mm: number;
    outlet_Q_m3s: number;
    modis_et_mm: number;
    obs_sibari_rr_mm: number;
    obs_sibari_rr_m3s: number;
  };
  satellite_validation_2020_2025: {
    MODIS_ET_MOD16A2GF_mm_yr: number;
    MAP_ET_mm_yr: number;
    MAP_ET_monthly_KGE: number;
    MAP_ET_monthly_r: number;
    MODIS_LAI_MCD15A2H: number;
    MAP_LAI_mean: number;
    MAP_LAI_monthly_KGE: number;
    MAP_LAI_monthly_r: number;
  };
  methodology_notes: Record<string, string>;
}

export interface ClimateIndexEntry {
  scenario_id: string;
  label: string;
  short_label: string;
  description: string;
  co2_ppm: number;
  dt_c: number;
  basin_water_yld_delta_pct_median: number;
  basin_perc_delta_pct_median: number;
  basin_jja_sw_delta_pct_median: number;
  file: string;
}

export interface ClimateIndex {
  scenarios: ClimateIndexEntry[];
}

export interface ClimateVarStat {
  baseline_median: number;
  delta_pct_median: number;
  delta_pct_min: number;
  delta_pct_max: number;
  delta_pct_map: number;
  sign_agreement?: number;
  scenario_median?: number;
}

export type ClimateVarKey = 'water_yld' | 'perc' | 'et' | 'jja_sw';

export interface ClimateScenarioData {
  scenario_id: string;
  label: string;
  short_label: string;
  description: string;
  forcing: Record<string, unknown>;
  basin_summary: Record<string, ClimateVarStat>;
  lsus: Record<string, Record<ClimateVarKey, ClimateVarStat>>;
}

export type PathwayClass =
  | 'Leaching-Dominated'
  | 'Wash-Off-Dominated'
  | 'Dual-Risk'
  | 'Low-Export';

export interface LsuVulnerability {
  leaching_g_ha: {
    median: number;
    min: number;
    max: number;
    map: number;
  };
  washoff_g_ha: {
    median: number;
    min: number;
    max: number;
    map: number;
    surq_median: number;
    sed_posthoc_median: number;
  };
  dominant_pathway: PathwayClass;
  pathway_agreement: number;
  applied_area_frac: number;
}

export interface IrrigationScenarioMeta {
  enabled: boolean;
  system_type: string;
  system_label: string;
  mask_rule: string;
  irrigated_area_km2: number;
  irrigated_area_pct_basin: number;
  irrigated_hrus: number;
  irrigated_lsus: number;
  config: {
    sw_fc_frac: number;
    amt_mm: number;
    max_apps: number;
    eff_frac: number;
    surq_frac: number;
    jday_start: number;
    jday_end: number;
  };
  mean_applied_irr_mm_yr_median: number;
  mean_applied_irr_mm_yr_range: [number, number];
}

export interface VulnerabilityData {
  framing: {
    unit_load_tracer: boolean;
    nominal_application_kg_ha_yr: number;
    schedule: string;
    applied_landuses: string;
    applied_area_pct: number;
    nostress: number;
    posthoc_particulate_method: string;
    disclaimer: string;
    irrigation_scenario?: IrrigationScenarioMeta;
  };
  thresholds_g_ha_yr: {
    leaching_median: number;
    washoff_median: number;
  };
  basin_summary_g_ha_yr: Record<
    string,
    { median: number; min: number; max: number; map: number }
  >;
  pathway_counts: Record<PathwayClass, number>;
  pathway_agreement_counts: Record<string, number>;
  lsus: Record<string, LsuVulnerability>;
}

export interface LsuFeatureProps {
  lsu_id: number;
  subbasin_id: number;
  area_km2: number;
  dominant_lu: string;
  ag_frac: number;
  municipality: string;
  municipalities: string[];
}

export interface GaugeFeatureProps {
  gauge_id: string;
  station_name: string;
  swat_channel: string;
  drainage_area_km2: number;
  role: 'primary_outlet' | 'internal_diagnostic';
  kge_map: number;
  logkge_map: number;
  nse_map: number;
  pbias_pct_map: number;
  r_map: number;
}

export type PerspectiveMode = 'scientific' | 'stakeholder';
export type ExplorerTab = 'climate' | 'vulnerability';
export type VulnerabilityLayer =
  | 'pathway'
  | 'leaching'
  | 'leaching_shift'
  | 'washoff'
  | 'agreement';
