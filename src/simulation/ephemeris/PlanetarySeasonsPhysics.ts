export type CameraFilterId =
  | 'true_rgb'
  | 'enhanced_contrast'
  | 'uv_365nm'
  | 'methane_889nm'
  | 'thermal_5um'
  | 'radar_sar';

export type ThematicMapModeId =
  | 'natural'
  | 'hypsometric'
  | 'bouguer_gravity'
  | 'crust_subsurface_ice';

export type MarsEpochId =
  | 'noachian'
  | 'hesperian'
  | 'amazonian'
  | 'ringed_future';

export const CAMERA_FILTER_INDEX: Record<CameraFilterId, number> = {
  true_rgb: 0,
  enhanced_contrast: 1,
  uv_365nm: 2,
  methane_889nm: 3,
  thermal_5um: 4,
  radar_sar: 5,
};

export const THEMATIC_MODE_INDEX: Record<ThematicMapModeId, number> = {
  natural: 0,
  hypsometric: 1,
  bouguer_gravity: 2,
  crust_subsurface_ice: 3,
};

export const MARS_EPOCH_INDEX: Record<MarsEpochId, number> = {
  noachian: 0,
  hesperian: 1,
  amazonian: 2,
  ringed_future: 3,
};

const DEG2RAD = Math.PI / 180;

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function wrap360(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  return ((deg % 360) + 360) % 360;
}

/**
 * Evaluates lunar Hapke-Lommel-Seeliger opposition surge multiplier as a function of
 * Sun-Target-Observer phase angle [0..180 deg]. Strictly monotonic decreasing from 0° to 180°.
 */
export function evaluateHapkeOppositionFactor(
  phaseAngleDeg: number,
  porosity = 0.42
): number {
  const gDeg = clamp(phaseAngleDeg, 0, 180);
  const gRad = gDeg * DEG2RAD;
  const safePorosity = clamp(porosity, 0.05, 0.95);
  const h = -Math.log(safePorosity) * 0.14;
  const tanHalf = Math.tan(Math.min(gRad * 0.5, 1.56));

  // Shadow-hiding opposition surge (SHOE) + coherent backscatter (CBOE)
  const b0 = 1.15;
  const shoe = b0 / (1.0 + tanHalf / Math.max(0.02, h));
  const cboe = 0.35 / (1.0 + Math.pow(tanHalf / 0.022, 2));

  // Lommel-Seeliger geometric backscatter envelope
  const lsEnvelope = 0.55 + 0.45 * Math.cos(gRad * 0.5);
  return lsEnvelope * (1.0 + shoe + cboe);
}

/**
 * Evaluates Earthshine ("Da Vinci glow") radiance on the Moon's unlit crescent hemisphere.
 * Peaks at high lunar phase angles (thin crescent seen from Earth => nearly full Earth seen from Moon).
 */
export function evaluateEarthshineIntensity(
  lunarPhaseAngleDeg: number,
  earthAlbedo = 0.306
): number {
  const alphaDeg = clamp(lunarPhaseAngleDeg, 0, 180);
  const earthPhaseRad = (180 - alphaDeg) * DEG2RAD;
  const lambertPhase =
    (Math.sin(earthPhaseRad) + (Math.PI - earthPhaseRad) * Math.cos(earthPhaseRad)) /
    Math.PI;
  const albedoNorm = clamp(earthAlbedo, 0.02, 0.98) / 0.306;
  // Subtle baseline atmospheric ring forward scatter even near full moon
  return Math.max(0.002, (0.002 + 0.135 * Math.max(0, lambertPhase)) * albedoNorm);
}

/**
 * Maps simulation time (in seconds) and optional epoch year to Mars solar longitude Ls [0..360 deg].
 */
export function evaluateMarsSolarLongitude(
  simTimeSeconds: number,
  epochYear = 2000
): number {
  const safeTime = Number.isFinite(simTimeSeconds) ? simTimeSeconds : 0;
  const safeYear = clamp(epochYear, 1900, 2100);
  // Mars sidereal year ~686.98 Earth days; visual sim advances ~1 Mars year per 180 sim seconds
  const epochOffsetDeg = ((safeYear - 2000) * (365.25 / 686.98)) * 360;
  const simDeltaDeg = (safeTime / 180) * 360;
  return wrap360(250.9 + epochOffsetDeg + simDeltaDeg);
}

export interface MarsPolarCapState {
  lsDeg: number;
  northCapLatDeg: number;
  southCapLatDeg: number;
  northExtentNorm: number;
  southExtentNorm: number;
  atmosphericPressureMbar: number;
  spiralChasmaStrength: number;
}

/**
 * Evaluates Mars seasonal CO2 sublimation cycle across Ls = 0°..360°.
 * At Ls = 90° (Northern Summer): North cap retreats to minimum residual (~81°N) while South cap expands (~57°S).
 * At Ls = 270° (Northern Winter): North cap expands (~57°N) while South cap retreats (~83°S).
 */
export function evaluateMarsPolarCapCoverage(lsDeg: number): MarsPolarCapState {
  const ls = wrap360(lsDeg);
  const lsRad = ls * DEG2RAD;

  // Monotonic reversal between Ls=90° (sin=+1) and Ls=270° (sin=-1)
  const northExtentNorm = clamp(0.56 - 0.34 * Math.sin(lsRad), 0.15, 0.95);
  const southExtentNorm = clamp(0.55 + 0.37 * Math.sin(lsRad), 0.15, 0.95);

  const northCapLatDeg = 89 - northExtentNorm * 35;
  const southCapLatDeg = -(89 - southExtentNorm * 35);

  // Viking surface pressure curve (~6.1 mbar mean, +/-24% seasonal CO2 condensation cycle)
  const atmosphericPressureMbar =
    6.1 * (1.0 - 0.16 * Math.sin(lsRad - 0.45) - 0.09 * Math.cos(2 * lsRad));

  // Chasma Boreale spiral troughs appear clearest as seasonal CO2 sublimates off the residual water-ice core
  const spiralChasmaStrength = clamp(0.35 + 0.65 * (1.0 - northExtentNorm), 0.25, 1.0);

  return {
    lsDeg: ls,
    northCapLatDeg,
    southCapLatDeg,
    northExtentNorm,
    southExtentNorm,
    atmosphericPressureMbar,
    spiralChasmaStrength,
  };
}

export interface MarsDustStormMask {
  dustOpacity: number;
  summitVisibility: number;
}

/**
 * Evaluates Mars global dust storm obscuration at a given MOLA elevation (km).
 * Lowlands (Vastitas Borealis -4 km, Hellas -7 km) are heavily veiled while Olympus Mons (+21.9 km)
 * and Tharsis Montes (+14..18 km) protrude above the dust top.
 */
export function evaluateMarsDustStormMask(
  elevationKm: number,
  dustStormLevel: number
): MarsDustStormMask {
  const level = clamp(dustStormLevel, 0, 1);
  const elev = clamp(elevationKm, -12, 25);
  // Dust optical ceiling tapers cleanly above ~7 km; Olympus Mons (+21.9 km) rises well clear
  const altitudeClear = clamp((elev - 4.0) / 14.0, 0, 1);
  const dustOpacity = clamp(level * (0.92 - 0.72 * altitudeClear), 0, 0.95);
  const summitVisibility = clamp(1.0 - dustOpacity, 0.05, 1.0);
  return { dustOpacity, summitVisibility };
}

export interface VenusCloudThermalState {
  cloudOpacity: number;
  metallicFrostFactor: number;
  nightThermalGlow: number;
}

/**
 * Evaluates Venus sulfuric cloud peel, high-elevation PbS/Bi2S3 metallic frost (>2.6 km),
 * and 1.0 um NIR nightside thermal emission (strongest in hot basaltic lowlands).
 */
export function evaluateVenusCloudAndThermalState(
  cloudPeel: number,
  elevationKm: number,
  sunDot: number
): VenusCloudThermalState {
  const peel = clamp(cloudPeel, 0, 1);
  const elev = clamp(elevationKm, -4, 12);
  const nightMask = clamp((-sunDot + 0.15) / 0.45, 0, 1);

  const cloudOpacity = 1.0 - peel;
  // PbS / Bi2S3 pyrite radar-bright frost precipitates above ~2.6 km (e.g. Maxwell Montes 11 km)
  const metallicFrostFactor = clamp((elev - 2.6) / 6.0, 0, 1);
  // Hotter lowlands (~737 K) glow brighter at 1.0 um than cooler Maxwell highlands (~650 K)
  const tempNorm = clamp(1.0 - (elev + 2.0) / 16.0, 0.2, 1.0);
  const nightThermalGlow = nightMask * tempNorm * (0.18 + 0.82 * peel);

  return { cloudOpacity, metallicFrostFactor, nightThermalGlow };
}

export interface MarsEpochState {
  epoch: MarsEpochId;
  epochIndex: number;
  oceanSeaLevelKm: number;
  atmosphericOpacity: number;
  dustBias: number;
  hasPhobosRing: boolean;
}

/**
 * Evaluates Mars 4-epoch geological timeline:
 * Noachian (Oceanus Borealis), Hesperian, Amazonian (present), Ringed Future (Phobos ring).
 */
export function evaluateMarsEpochState(epoch: MarsEpochId): MarsEpochState {
  switch (epoch) {
    case 'noachian':
      return {
        epoch,
        epochIndex: MARS_EPOCH_INDEX.noachian,
        oceanSeaLevelKm: -1.8,
        atmosphericOpacity: 1.45,
        dustBias: 0.05,
        hasPhobosRing: false,
      };
    case 'hesperian':
      return {
        epoch,
        epochIndex: MARS_EPOCH_INDEX.hesperian,
        oceanSeaLevelKm: -4.2,
        atmosphericOpacity: 1.15,
        dustBias: 0.18,
        hasPhobosRing: false,
      };
    case 'ringed_future':
      return {
        epoch,
        epochIndex: MARS_EPOCH_INDEX.ringed_future,
        oceanSeaLevelKm: -12.0,
        atmosphericOpacity: 0.65,
        dustBias: 0.25,
        hasPhobosRing: true,
      };
    case 'amazonian':
    default:
      return {
        epoch: 'amazonian',
        epochIndex: MARS_EPOCH_INDEX.amazonian,
        oceanSeaLevelKm: -12.0,
        atmosphericOpacity: 0.78,
        dustBias: 0.22,
        hasPhobosRing: false,
      };
  }
}

export interface EarthSeasonalState {
  month: number;
  seasonPhaseRad: number;
  northSnowLatDeg: number;
  southSnowLatDeg: number;
  northNdviBoost: number;
  southNdviBoost: number;
  noctilucentLatMinDeg: number;
  noctilucentIntensity: number;
}

/**
 * Evaluates Earth 12-month seasonal snowline, NDVI vegetation greening, and polar noctilucent clouds (82 km).
 * @param monthOrFraction Month 1..12 (or 0..1 fractional year if <= 1 and >= 0 when treated as Jan=1..Dec=12)
 */
export function evaluateEarthSeasonalState(month: number): EarthSeasonalState {
  const safeMonth = clamp(Number.isFinite(month) ? month : 6, 1, 12);
  // Month 1 (Jan) => peak Northern winter; Month 7 (Jul) => peak Northern summer
  const seasonPhaseRad = ((safeMonth - 1) / 12) * Math.PI * 2;
  const northSummer = -Math.cos(seasonPhaseRad); // -1 in Jan, +1 in Jul

  const northSnowLatDeg = 55 + 17 * northSummer; // 38°N in Jan -> 72°N in Jul
  const southSnowLatDeg = -(56 - 15 * northSummer); // -71°S in Jan -> -41°S in Jul
  const northNdviBoost = clamp(0.5 + 0.45 * northSummer, 0.05, 0.95);
  const southNdviBoost = clamp(0.5 - 0.45 * northSummer, 0.05, 0.95);

  const noctilucentIntensity = clamp(0.2 + 0.8 * Math.abs(northSummer), 0.15, 1.0);

  return {
    month: safeMonth,
    seasonPhaseRad,
    northSnowLatDeg,
    southSnowLatDeg,
    northNdviBoost,
    southNdviBoost,
    noctilucentLatMinDeg: 55,
    noctilucentIntensity,
  };
}

/**
 * Evaluates physical 1/r^2 solar irradiance (1361 W/m^2 at 1 AU).
 */
export function evaluateSolarIrradianceWm2(distanceAU: number): {
  irradianceWm2: number;
  normalizedIntensity: number;
} {
  const r = clamp(distanceAU, 0.05, 120);
  const normalizedIntensity = 1.0 / (r * r);
  return {
    irradianceWm2: 1361.0 * normalizedIntensity,
    normalizedIntensity,
  };
}

/**
 * Evaluates Uranus 84-year seasonal Polar Hood brightness factor.
 */
export function evaluateUranusPolarHood(seasonAngleRad: number): {
  northHoodStrength: number;
  southHoodStrength: number;
} {
  const a = Number.isFinite(seasonAngleRad) ? seasonAngleRad : 0;
  const s = Math.sin(a);
  return {
    northHoodStrength: clamp(0.5 + 0.5 * s, 0, 1),
    southHoodStrength: clamp(0.5 - 0.5 * s, 0, 1),
  };
}
